package httpapi

import (
	"net/http"
	"testing"
	"time"

	"github.com/pixelpatches/elevate-beta/api/internal/auth"
	"github.com/pixelpatches/elevate-beta/api/internal/money"
	"github.com/pixelpatches/elevate-beta/api/internal/store"
	"github.com/pixelpatches/elevate-beta/api/internal/store/storetest"
)

// TestAccountFlow adjusts an account, sorts out the gap and marks bills paid,
// end to end. Rows are stamped by the database clock, so "today" is real.
func TestAccountFlow(t *testing.T) {
	db := storetest.Open(t, "httpapi")
	v, err := auth.NewVerifier(auth.Config{SupabaseURL: testSupabase, HMACSecret: testSecret})
	if err != nil {
		t.Fatal(err)
	}
	now := time.Now()
	h := NewServer(Config{Store: db, Auth: v, Now: func() time.Time { return now }})
	a := signIn(t, h, storetest.Users{Store: db})
	other := signIn(t, h, storetest.Users{Store: db})
	for _, c := range []client{a, other} {
		c.do("POST", "/api/household", map[string]string{"name": "Home", "time_zone": "UTC"}, http.StatusCreated, nil)
	}

	var checking store.Account
	a.do("POST", "/api/accounts", map[string]string{"name": "Checking"}, http.StatusCreated, &checking)
	today := money.DateFromTime(now.UTC())
	bill := func(name string, amount, starting int, due money.Date) string {
		var out store.CreatedBill
		a.do("POST", "/api/bills", map[string]any{
			"account_id": checking.ID, "name": name, "amount_cents": amount, "starting_cents": starting, "due_on": due.String(),
		}, http.StatusCreated, &out)
		return out.TargetIDs[0]
	}
	phone := bill("Phone", 26000, 26000, today)
	internet := bill("Internet", 9000, 1750, today.AddDays(5))
	page := "/api/accounts/" + checking.ID
	account := func(balance, inTargets, adjusted money.Cents) money.AccountDetails {
		t.Helper()
		var d money.AccountDetails
		a.do("GET", page, nil, http.StatusOK, &d)
		if d.Balance != balance || d.InTargets != inTargets || d.Adjusted != adjusted {
			t.Fatalf("account = %d, %d in targets, adjusted by %d; want %d, %d, %d", d.Balance, d.InTargets, d.Adjusted, balance, inTargets, adjusted)
		}
		return d
	}
	account(27750, 27750, 0)

	// Nobody else can see or adjust it.
	other.do("GET", page, nil, http.StatusNotFound, nil)
	other.do("POST", page+"/adjustments", map[string]any{"balance_cents": 1}, http.StatusNotFound, nil)
	other.do("POST", page+"/adjustments/preview", map[string]any{"balance_cents": 1}, http.StatusNotFound, nil)
	other.do("POST", "/api/targets/"+phone+"/paid", map[string]any{}, http.StatusNotFound, nil)

	// What it would do, then what it can't.
	var pre money.AdjustmentPreview
	a.do("POST", page+"/adjustments/preview", map[string]any{"balance_cents": 26250}, http.StatusOK, &pre)
	if pre.Adjustment != -1500 || pre.Short != 1500 || pre.Current != 27750 {
		t.Fatalf("preview = %+v", pre)
	}
	a.do("POST", page+"/adjustments", map[string]any{"balance_cents": -1}, http.StatusUnprocessableEntity, nil)
	a.do("POST", page+"/adjustments", map[string]any{}, http.StatusUnprocessableEntity, nil)
	a.do("POST", page+"/adjustments", map[string]any{"balance_cents": 27750}, http.StatusUnprocessableEntity, nil)

	var adj AdjustResponse
	a.do("POST", page+"/adjustments", map[string]any{"balance_cents": 26250, "note": "groceries I didn't log"}, http.StatusCreated, &adj)
	if g := adj.Account.Gap; g == nil || g.Kind != money.GapShort || g.Amount != 1500 || g.Note == nil {
		t.Fatalf("gap = %+v", adj.Account.Gap)
	}

	// Undo and back.
	a.do("POST", "/api/adjustments/"+adj.AdjustmentID+"/undo", nil, http.StatusNoContent, nil)
	a.do("POST", "/api/adjustments/"+adj.AdjustmentID+"/undo", nil, http.StatusConflict, nil)
	account(27750, 27750, 0)
	a.do("POST", "/api/adjustments/"+adj.AdjustmentID+"/restore", nil, http.StatusNoContent, nil)
	account(26250, 27750, -1500)
	other.do("POST", "/api/adjustments/"+adj.AdjustmentID+"/undo", nil, http.StatusNotFound, nil)

	// Take the gap off a target: the balance stays as entered.
	assign := func(kind string, amount int, tie string, status int) string {
		t.Helper()
		var e store.Entry
		body := map[string]any{"amount_cents": amount, "adjustment_id": tie, "allocations": []map[string]any{{"target_id": internet, "amount_cents": amount}}}
		if status != http.StatusCreated {
			a.do("POST", "/api/entries/"+kind, body, status, nil)
			return ""
		}
		a.do("POST", "/api/entries/"+kind, body, status, &e)
		return e.ID
	}
	assign("deduct", 1600, adj.AdjustmentID, http.StatusUnprocessableEntity) // more than the gap
	assign("add", 100, adj.AdjustmentID, http.StatusUnprocessableEntity)     // the wrong way
	entry := assign("deduct", 1500, adj.AdjustmentID, http.StatusCreated)
	if d := account(26250, 26250, 0); d.Gap != nil || !d.History[0].FromAdjustment {
		t.Fatalf("after assigning: %+v", d)
	}
	a.do("POST", "/api/entries/"+entry+"/undo", nil, http.StatusNoContent, nil)
	account(26250, 27750, -1500)

	// A newer adjustment takes over.
	var more AdjustResponse
	a.do("POST", page+"/adjustments", map[string]any{"balance_cents": 30000}, http.StatusCreated, &more)
	assign("deduct", 100, adj.AdjustmentID, http.StatusConflict)
	assign("add", 2250, more.AdjustmentID, http.StatusCreated)
	account(30000, 30000, 0)
	var home struct {
		LastAdd   *int64               `json:"last_add_cents"`
		ComingUp  []money.Card         `json:"coming_up"`
		Questions []money.PaidQuestion `json:"paid_questions"`
	}
	a.do("GET", "/api/home", nil, http.StatusOK, &home)
	if home.LastAdd != nil {
		t.Fatal("money found by an adjustment isn't the last amount that came in")
	}

	// Mark the phone paid: it leaves the account, the target stays funded.
	var pay store.Payment
	a.do("POST", "/api/targets/"+phone+"/paid", map[string]any{}, http.StatusCreated, &pay)
	if pay.Left != 26000 || pay.AccountName != "Checking" || pay.AlreadyOut {
		t.Fatalf("payment = %+v", pay)
	}
	a.do("POST", "/api/targets/"+phone+"/paid", map[string]any{}, http.StatusConflict, nil)
	if d := account(4000, 4000, 0); len(d.Targets) != 1 || d.History[0].Kind != money.EventPaid {
		t.Fatalf("after paying: %+v", d)
	}
	var details TargetDetails
	a.do("GET", "/api/targets/"+phone, nil, http.StatusOK, &details)
	if details.Paid == nil || details.CanMarkPaid || details.Progress.Status != money.SliceFunded || details.History[0].Kind != "paid" {
		t.Fatalf("details = %+v", details)
	}
	a.do("POST", "/api/entries/deduct", map[string]any{"amount_cents": 100, "allocations": []map[string]any{{"target_id": phone, "amount_cents": 100}}}, http.StatusConflict, nil)

	a.do("POST", "/api/payments/"+pay.ID+"/undo", nil, http.StatusNoContent, nil)
	account(30000, 30000, 0)
	a.do("POST", "/api/payments/"+pay.ID+"/restore", nil, http.StatusNoContent, nil)
	account(4000, 4000, 0)
	a.do("POST", "/api/payments/"+pay.ID+"/undo", nil, http.StatusNoContent, nil)

	// The day after: Home asks, unless someone already said not yet today.
	now = now.AddDate(0, 0, 1)
	a.do("GET", "/api/home", nil, http.StatusOK, &home)
	if len(home.Questions) != 1 || home.Questions[0].Name != "Phone" || home.Questions[0].AdjustedOn == nil {
		t.Fatalf("questions = %+v", home.Questions)
	}
	a.do("POST", "/api/targets/"+phone+"/not-yet-paid", nil, http.StatusNoContent, nil)
	a.do("GET", "/api/home", nil, http.StatusOK, &home)
	if len(home.Questions) != 0 {
		t.Fatal("still asking after Not yet")
	}
	now = now.AddDate(0, 0, 1)
	a.do("GET", "/api/home", nil, http.StatusOK, &home)
	if len(home.Questions) != 1 {
		t.Fatal("not asking again the next day")
	}

	// It was already out when the account was adjusted: the balance stays.
	a.do("POST", "/api/targets/"+phone+"/paid", map[string]any{"already_out": true}, http.StatusCreated, &pay)
	if !pay.AlreadyOut || pay.Left != 26000 {
		t.Fatalf("payment = %+v", pay)
	}
	account(30000, 4000, 26000)

	var list []store.Account
	a.do("GET", "/api/accounts", nil, http.StatusOK, &list)
	if len(list) != 1 || list[0].Balance != 30000 || list[0].InTargets != 4000 {
		t.Fatalf("accounts = %+v", list)
	}
}

// TestEditBalances states several balances at once: one adjustment each, all
// or none, and one undo for all of them.
func TestEditBalances(t *testing.T) {
	db := storetest.Open(t, "httpapi")
	v, err := auth.NewVerifier(auth.Config{SupabaseURL: testSupabase, HMACSecret: testSecret})
	if err != nil {
		t.Fatal(err)
	}
	now := time.Now()
	h := NewServer(Config{Store: db, Auth: v, Now: func() time.Time { return now }})
	a := signIn(t, h, storetest.Users{Store: db})
	other := signIn(t, h, storetest.Users{Store: db})
	for _, c := range []client{a, other} {
		c.do("POST", "/api/household", map[string]string{"name": "Home", "time_zone": "UTC"}, http.StatusCreated, nil)
	}
	add := func(name string, balance int, status int) store.Account {
		t.Helper()
		var out store.Account
		if status != http.StatusCreated {
			a.do("POST", "/api/accounts", map[string]any{"name": name, "balance_cents": balance}, status, nil)
			return out
		}
		a.do("POST", "/api/accounts", map[string]any{"name": name, "balance_cents": balance}, status, &out)
		return out
	}
	checking := add("Checking", 124000, http.StatusCreated)
	cash := add("Cash box", 0, http.StatusCreated)
	if checking.Balance != 124000 || cash.Balance != 0 {
		t.Fatalf("added %+v and %+v", checking, cash)
	}
	add("Checking", 100, http.StatusConflict)
	add("Below zero", -1, http.StatusUnprocessableEntity)
	a.do("POST", "/api/bills", map[string]any{
		"account_id": cash.ID, "name": "Gym", "amount_cents": 6000, "starting_cents": 5000,
		"due_on": money.DateFromTime(now.UTC()).AddDays(5).String(),
	}, http.StatusCreated, nil)

	type row map[string]any
	list := func(rows ...row) map[string]any { return map[string]any{"accounts": rows} }
	expect := func(wantChecking, wantCash money.Cents) map[string]store.Account {
		t.Helper()
		var all []store.Account
		a.do("GET", "/api/accounts", nil, http.StatusOK, &all)
		by := map[string]store.Account{}
		for _, x := range all {
			by[x.ID] = x
		}
		if len(all) != 2 || by[checking.ID].Balance != wantChecking || by[cash.ID].Balance != wantCash {
			t.Fatalf("accounts = %+v; want %d and %d", all, wantChecking, wantCash)
		}
		return by
	}
	expect(124000, 5000)

	both := list(row{"account_id": checking.ID, "balance_cents": 127550}, row{"account_id": cash.ID, "balance_cents": 4000})
	var pre []store.BalancePreview
	a.do("POST", "/api/adjustments/preview", both, http.StatusOK, &pre)
	if len(pre) != 2 || pre[0].AccountID != checking.ID || pre[0].Adjustment != 3550 || pre[1].Adjustment != -1000 || pre[1].Short != 1000 {
		t.Fatalf("preview = %+v", pre)
	}
	other.do("POST", "/api/adjustments/preview", both, http.StatusNotFound, nil)
	other.do("POST", "/api/adjustments", both, http.StatusNotFound, nil)

	// One bad row and nothing is saved.
	a.do("POST", "/api/adjustments", list(), http.StatusUnprocessableEntity, nil)
	a.do("POST", "/api/adjustments", list(row{"account_id": checking.ID, "balance_cents": 1}, row{"account_id": cash.ID}), http.StatusUnprocessableEntity, nil)
	a.do("POST", "/api/adjustments", list(row{"account_id": checking.ID, "balance_cents": 1}, row{"account_id": cash.ID, "balance_cents": -1}), http.StatusUnprocessableEntity, nil)
	a.do("POST", "/api/adjustments", list(row{"account_id": checking.ID, "balance_cents": 1}, row{"account_id": checking.ID, "balance_cents": 2}), http.StatusUnprocessableEntity, nil)
	a.do("POST", "/api/adjustments", list(row{"account_id": checking.ID, "balance_cents": 1}, row{"account_id": "nope", "balance_cents": 2}), http.StatusNotFound, nil)
	a.do("POST", "/api/adjustments", list(row{"account_id": checking.ID, "balance_cents": 124000}), http.StatusUnprocessableEntity, nil)
	expect(124000, 5000)

	var saved AdjustmentIDs
	a.do("POST", "/api/adjustments", both, http.StatusCreated, &saved)
	if len(saved.IDs) != 2 {
		t.Fatalf("saved = %+v", saved)
	}
	by := expect(127550, 4000)
	if g := by[cash.ID].Gap; g == nil || g.Kind != money.GapShort || g.Amount != 1000 {
		t.Fatalf("cash box gap = %+v", g)
	}
	if by[cash.ID].InTargets != 5000 {
		t.Fatal("adjusting must not change targets")
	}
	other.do("POST", "/api/adjustments/undo", saved, http.StatusNotFound, nil)
	a.do("POST", "/api/adjustments/undo", AdjustmentIDs{}, http.StatusUnprocessableEntity, nil)
	a.do("POST", "/api/adjustments/undo", saved, http.StatusNoContent, nil)
	expect(124000, 5000)
	a.do("POST", "/api/adjustments/undo", saved, http.StatusConflict, nil)

	// The one that already matches is left alone.
	a.do("POST", "/api/adjustments", list(row{"account_id": checking.ID, "balance_cents": 124000}, row{"account_id": cash.ID, "balance_cents": 0}), http.StatusCreated, &saved)
	if len(saved.IDs) != 1 {
		t.Fatalf("saved = %+v", saved)
	}
	expect(124000, 0)
}
