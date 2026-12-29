package httpapi

import (
	"net/http"
	"reflect"
	"testing"

	"github.com/pixelpatches/elevate-beta/api/internal/money"
	"github.com/pixelpatches/elevate-beta/api/internal/store"
)

func (c client) target(id, view string) TargetDetails {
	var d TargetDetails
	c.do("GET", "/api/targets/"+id+"?view="+view, nil, http.StatusOK, &d)
	return d
}

func (c client) addTo(target string, cents int) string {
	var e struct{ ID string }
	c.do("POST", "/api/entries/add", map[string]any{"amount_cents": cents, "allocations": []map[string]any{{"target_id": target, "amount_cents": cents}}}, http.StatusCreated, &e)
	return e.ID
}

func sliceGoals(v money.PlanView) []money.Cents {
	var out []money.Cents
	for _, s := range v.Slices {
		out = append(out, s.Goal)
	}
	return out
}

func with(m map[string]any, k string, v any) map[string]any {
	out := map[string]any{k: v}
	for key, val := range m {
		if key != k {
			out[key] = val
		}
	}
	return out
}

func TestEditTarget(t *testing.T) {
	a, acct := newHousehold(t) // Sunday Dec 6
	rent := map[string]any{"account_id": acct, "name": "Rent", "amount_cents": 100000, "due_on": "2026-12-27", "repeats": map[string]any{"unit": "month", "every": 1}}
	var bill createdBill
	a.do("POST", "/api/bills", rent, http.StatusCreated, &bill)
	ids := bill.TargetIDs // Dec 6, 13, 20, 27: $250 each
	a.addTo(ids[0], 25000)
	entry := a.addTo(ids[1], 5000)
	was := a.target(ids[3], "bill")

	// The preview saves nothing.
	var p EditPreview
	more := with(rent, "amount_cents", 120000)
	a.do("POST", "/api/targets/"+ids[2]+"/edit/preview", more, http.StatusOK, &p)
	if p.Before.Total != 100000 || p.After.Total != 120000 || p.After.Remaining != 90000 || p.After.Slices[0].Goal != 30000 ||
		p.After.Current != 1 || !p.CurrentThisWeek || p.PaceChange.After <= p.PaceChange.Before || p.Slice != nil {
		t.Fatalf("preview = %+v", p)
	}
	if got := a.target(ids[3], "bill"); !reflect.DeepEqual(got, was) {
		t.Fatal("a preview changed the target")
	}

	var saved store.SavedEdit
	undo := func(status int) {
		t.Helper()
		a.do("POST", "/api/edits/"+saved.EditID+"/undo", nil, status, nil)
	}
	backToStart := func() {
		t.Helper()
		if got := a.target(ids[3], "bill"); !reflect.DeepEqual(got, was) {
			t.Fatalf("after undo:\n got %+v\nwant %+v", got, was)
		}
	}
	edit := func(b map[string]any) TargetDetails {
		t.Helper()
		a.do("POST", "/api/targets/"+ids[0]+"/edit", b, http.StatusOK, &saved)
		return a.target(saved.TargetID, "bill")
	}

	// New amount: even slices, money stays where it is.
	d := edit(more)
	if d.Plan.Total != 120000 || d.Plan.Slices[0].Funded != 25000 || d.Plan.Slices[1].Funded != 5000 {
		t.Fatalf("new amount = %+v", d.Plan)
	}
	undo(http.StatusNoContent)
	undo(http.StatusConflict)
	backToStart()

	// At $400 it's one target with all of the money and history.
	d = edit(with(rent, "amount_cents", 40000))
	if len(d.Plan.Slices) != 1 || d.Plan.Slices[0].Funded != 30000 || len(d.History) != 2 {
		t.Fatalf("one target = %+v", d)
	}
	a.do("GET", "/api/targets/"+ids[3], nil, http.StatusNotFound, nil)
	undo(http.StatusNoContent)
	backToStart()

	// A later due date makes a sixth slice; money fills from the first one.
	d = edit(with(rent, "due_on", "2027-01-10"))
	if len(d.Plan.Slices) != 6 || d.Plan.Slices[0].Funded != 30000 || d.Plan.Slices[0].DueOn.String() != "2026-12-06" || d.Progress.DueOn.String() != "2027-01-10" {
		t.Fatalf("new due date = %+v", d.Plan)
	}
	undo(http.StatusNoContent)
	backToStart()

	// Name and repeats leave the money alone.
	d = edit(with(with(rent, "name", "Home rent"), "repeats", nil))
	if d.Name != "Home rent" || d.Repeats != nil || d.Plan.Funded != 30000 {
		t.Fatalf("name and repeats = %+v", d)
	}
	undo(http.StatusNoContent)
	backToStart()

	// An entry can still be removed after an edit, but then it's too late to undo.
	edit(with(rent, "amount_cents", 40000))
	a.do("POST", "/api/entries/"+entry+"/undo", nil, http.StatusNoContent, nil)
	undo(http.StatusConflict)
	a.do("POST", "/api/entries/"+entry+"/restore", nil, http.StatusNoContent, nil)
	// Growing back again reuses nothing it shouldn't.
	if d = edit(rent); len(d.Plan.Slices) != 4 || d.Plan.Funded != 30000 {
		t.Fatalf("split again = %+v", d.Plan)
	}

	// Refused.
	a.do("POST", "/api/targets/"+saved.TargetID+"/edit", rent, http.StatusUnprocessableEntity, nil)
	a.do("POST", "/api/targets/"+saved.TargetID+"/edit", with(rent, "due_on", "2026-12-01"), http.StatusUnprocessableEntity, nil)
	a.do("POST", "/api/targets/"+saved.TargetID+"/edit", with(rent, "account_id", "nope"), http.StatusUnprocessableEntity, nil)
	a.do("POST", "/api/targets/"+saved.TargetID+"/edit/preview", with(rent, "name", ""), http.StatusUnprocessableEntity, nil)
	other, otherAcct := newHousehold(t)
	other.do("POST", "/api/targets/"+saved.TargetID+"/edit", more, http.StatusNotFound, nil)
	other.do("POST", "/api/targets/"+saved.TargetID+"/slice", map[string]any{"goal_cents": 1}, http.StatusNotFound, nil)
	a.do("POST", "/api/targets/"+saved.TargetID+"/edit", with(rent, "account_id", otherAcct), http.StatusUnprocessableEntity, nil)
	edit(more)
	other.do("POST", "/api/edits/"+saved.EditID+"/undo", nil, http.StatusNotFound, nil)
	a.do("POST", "/api/edits/not-an-id/undo", nil, http.StatusNotFound, nil)
	a.do("POST", "/api/targets/"+saved.TargetID+"/paid", map[string]any{}, http.StatusCreated, nil)
	a.do("POST", "/api/targets/"+saved.TargetID+"/edit", rent, http.StatusConflict, nil)
	undo(http.StatusConflict)
}

func TestEditSlice(t *testing.T) {
	a, acct := newHousehold(t)
	var bill createdBill
	a.do("POST", "/api/bills", map[string]any{"account_id": acct, "name": "Rent", "amount_cents": 100000, "due_on": "2026-12-27"}, http.StatusCreated, &bill)
	ids := bill.TargetIDs

	var p EditPreview
	a.do("POST", "/api/targets/"+ids[3]+"/slice/preview", map[string]any{"goal_cents": 20000}, http.StatusOK, &p)
	if p.Slice.Block != money.SliceLastShrinks || p.Slice.Difference != 5000 {
		t.Fatalf("last slice = %+v", p.Slice)
	}
	a.do("POST", "/api/targets/"+ids[3]+"/slice", map[string]any{"goal_cents": 20000}, http.StatusUnprocessableEntity, nil)

	var saved store.SavedEdit
	a.do("POST", "/api/targets/"+ids[1]+"/slice", map[string]any{"goal_cents": 20000}, http.StatusOK, &saved)
	want := []money.Cents{25000, 20000, 27500, 27500}
	if got := sliceGoals(a.target(ids[1], "target").Plan); saved.TargetID != ids[1] || !reflect.DeepEqual(got, want) {
		t.Fatalf("goals = %v", got)
	}
	// Renaming the bill keeps the custom slices.
	a.do("POST", "/api/targets/"+ids[1]+"/edit", map[string]any{"account_id": acct, "name": "Home", "amount_cents": 100000, "due_on": "2026-12-27"}, http.StatusOK, nil)
	if got := sliceGoals(a.target(ids[1], "target").Plan); !reflect.DeepEqual(got, want) {
		t.Fatalf("after renaming = %v", got)
	}
	a.do("POST", "/api/edits/"+saved.EditID+"/undo", nil, http.StatusConflict, nil) // edited again since
}

// TestEditKeepsTheWin: asking for more un-funds a target, but the entry that
// had funded it still says so.
func TestEditKeepsTheWin(t *testing.T) {
	a, acct := newHousehold(t)
	phone := map[string]any{"account_id": acct, "name": "Phone", "amount_cents": 10000, "due_on": "2026-12-15"}
	var bill createdBill
	a.do("POST", "/api/bills", phone, http.StatusCreated, &bill)
	id := bill.TargetIDs[0]
	a.addTo(id, 10000)
	a.do("POST", "/api/targets/"+id+"/edit", with(phone, "amount_cents", 12000), http.StatusOK, nil)
	d := a.target(id, "target")
	if d.Progress.Status != money.SliceOpen || d.FundedOn != nil || !d.History[0].FundedIt {
		t.Fatalf("target = %+v", d)
	}
}

// TestEditAccount moves a target to another account. No money appears or goes
// missing, also when an account's balance was stated in between.
func TestEditAccount(t *testing.T) {
	a, checking := newHousehold(t)
	var savings struct{ ID string }
	a.do("POST", "/api/accounts", map[string]any{"name": "Savings", "balance_cents": 5000}, http.StatusCreated, &savings)
	phone := map[string]any{"account_id": checking, "name": "Phone", "amount_cents": 10000, "due_on": "2026-12-15"}
	var bill createdBill
	a.do("POST", "/api/bills", phone, http.StatusCreated, &bill)
	id := bill.TargetIDs[0]
	first := a.addTo(id, 4000)
	a.do("POST", "/api/accounts/"+checking+"/adjustments", map[string]any{"balance_cents": 9000}, http.StatusCreated, nil)
	balances := func(c, s money.Cents) {
		t.Helper()
		if gc, gs := a.balance(checking), a.balance(savings.ID); gc != c || gs != s {
			t.Fatalf("balances = %d and %d, want %d and %d", gc, gs, c, s)
		}
	}
	balances(9000, 5000)

	var saved store.SavedEdit
	a.do("POST", "/api/targets/"+id+"/edit", with(phone, "account_id", savings.ID), http.StatusOK, &saved)
	balances(5000, 9000)
	var page money.AccountDetails
	a.do("GET", "/api/accounts/"+savings.ID, nil, http.StatusOK, &page)
	if r := page.History[0]; r.Kind != money.EventRehome || r.Change != 4000 || r.FromAccount == nil || *r.FromAccount != "Checking" || r.Names[0] != "Phone" || page.InTargets != 4000 {
		t.Fatalf("savings = %+v", page)
	}
	a.do("GET", "/api/accounts/"+checking, nil, http.StatusOK, &page)
	if r := page.History[0]; r.Kind != money.EventRehome || r.Change != -4000 || r.ToAccounts[0] != "Savings" || page.InTargets != 0 || len(page.Targets) != 0 {
		t.Fatalf("checking = %+v", page)
	}

	a.do("POST", "/api/edits/"+saved.EditID+"/undo", nil, http.StatusNoContent, nil)
	balances(9000, 5000)

	// Later money lands in the new account, and removing old money takes it
	// off both sides of the move.
	a.do("POST", "/api/targets/"+id+"/edit", with(phone, "account_id", savings.ID), http.StatusOK, &saved)
	a.addTo(id, 1000)
	balances(5000, 10000)
	a.do("POST", "/api/entries/"+first+"/undo", nil, http.StatusNoContent, nil)
	balances(9000, 6000)
	a.do("POST", "/api/targets/"+id+"/paid", map[string]any{}, http.StatusCreated, nil)
	balances(9000, 5000)
}
