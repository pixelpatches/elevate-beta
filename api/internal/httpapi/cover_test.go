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

// TestCoverFlow puts money no target has on this month's bills, kept in two
// accounts, and takes it back. Rows are stamped by the database clock, so
// "today" is real and every bill is due today.
func TestCoverFlow(t *testing.T) {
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
	today := money.DateFromTime(now.UTC())
	month := today.String()[:7]

	var checking, savings store.Account
	a.do("POST", "/api/accounts", map[string]string{"name": "Checking"}, http.StatusCreated, &checking)
	a.do("POST", "/api/accounts", map[string]string{"name": "Savings"}, http.StatusCreated, &savings)
	bill := func(account, name string, amount, starting int) string {
		var out store.CreatedBill
		a.do("POST", "/api/bills", map[string]any{
			"account_id": account, "name": name, "amount_cents": amount, "starting_cents": starting, "due_on": today.String(),
		}, http.StatusCreated, &out)
		return out.TargetIDs[0]
	}
	phone := bill(checking.ID, "Phone", 12000, 2000)
	bill(savings.ID, "Water", 5000, 0)

	account := func(id string, balance, inTargets, adjusted money.Cents) money.AccountDetails {
		t.Helper()
		var d money.AccountDetails
		a.do("GET", "/api/accounts/"+id, nil, http.StatusOK, &d)
		if d.Balance != balance || d.InTargets != inTargets || d.Adjusted != adjusted {
			t.Fatalf("%s = %d, %d in targets, adjusted by %d; want %d, %d, %d", d.Name, d.Balance, d.InTargets, d.Adjusted, balance, inTargets, adjusted)
		}
		return d
	}
	getHome := func() (h HomeResponse) {
		t.Helper()
		a.do("GET", "/api/home", nil, http.StatusOK, &h)
		return h
	}

	// Only deposits make "your pace": not the starting amount.
	if h := getHome(); h.Cover != nil || h.Pace.ActualPerDay != 0 || h.Pace.NeededPerDay != 15000 || h.PaceFor != money.PaceForWeek {
		t.Fatalf("home = %+v, cover %+v", h.Pace, h.Cover)
	}
	a.do("POST", "/api/entries/add", map[string]any{
		"amount_cents": 2800, "allocations": []map[string]any{{"target_id": phone, "amount_cents": 2800}},
	}, http.StatusCreated, nil)

	// $300 turns up in Savings. Home offers what the month needs, and the pace
	// doesn't change by itself.
	var adjusted AdjustResponse
	a.do("POST", "/api/accounts/"+savings.ID+"/adjustments", map[string]any{"balance_cents": 30000}, http.StatusCreated, &adjusted)
	// One deposit today counts over a week, not four.
	home := getHome()
	if home.Pace.ActualPerDay != 400 || home.Pace.NeededPerDay != 12200 {
		t.Fatalf("pace = %+v", home.Pace)
	}
	if c := home.Cover; c == nil || c.Month != month || c.Amount != 12200 || c.Free != 30000 || len(c.Accounts) != 1 || !c.Accounts[0].CoversAll {
		t.Fatalf("offer = %+v", home.Cover)
	}

	var p money.CoverPreview
	a.do("GET", "/api/cover/preview?account_id="+savings.ID, nil, http.StatusOK, &p)
	if p.Amount != 12200 || p.Left != 0 || p.FreeAfter != 17800 || len(p.Targets) != 2 ||
		len(p.Moves) != 1 || p.Moves[0].Name != "Checking" || p.Moves[0].Amount != 7200 {
		t.Fatalf("preview = %+v", p)
	}
	a.do("GET", "/api/cover/preview?account_id="+checking.ID, nil, http.StatusConflict, nil)
	a.do("GET", "/api/cover/preview?account_id=nope", nil, http.StatusNotFound, nil)
	other.do("GET", "/api/cover/preview?account_id="+savings.ID, nil, http.StatusNotFound, nil)
	other.do("POST", "/api/cover", map[string]any{"account_id": savings.ID, "month": month, "amount_cents": 12200}, http.StatusNotFound, nil)

	// What was on screen no longer matches: nothing is saved.
	a.do("POST", "/api/cover", map[string]any{"account_id": savings.ID, "month": month, "amount_cents": 12201}, http.StatusConflict, nil)
	account(savings.ID, 30000, 0, 30000)

	var saved store.Entry
	a.do("POST", "/api/cover", map[string]any{"account_id": savings.ID, "month": month, "amount_cents": 12200}, http.StatusCreated, &saved)
	covered := func() {
		t.Helper()
		// $50 stays for Water, $72 went to Phone in Checking.
		s := account(savings.ID, 22800, 5000, 17800)
		c := account(checking.ID, 12000, 12000, 0)
		var move *money.AccountRow
		for i, r := range s.History {
			if r.Kind == money.EventMove {
				move = &s.History[i]
			}
		}
		if move == nil || move.Change != -7200 || move.ID != saved.ID || len(move.ToAccounts) != 1 || move.ToAccounts[0] != "Checking" || move.Names[0] != "Phone" {
			t.Fatalf("move = %+v", move)
		}
		if r := c.History[0]; r.Change != 7200 || r.FromAccount == nil || *r.FromAccount != "Savings" {
			t.Fatalf("checking's row = %+v", r)
		}
		h := getHome()
		if h.Cover != nil || h.Pace.NeededPerDay != 0 || !h.AllFunded || h.Pace.ActualPerDay != 400 || h.MonthPace.Through != "" {
			t.Fatalf("home after = %+v, cover %+v", h.Pace, h.Cover)
		}
	}
	covered()

	// The money it came from can't be taken away under it.
	a.do("POST", "/api/adjustments/"+adjusted.AdjustmentID+"/undo", nil, http.StatusConflict, nil)

	var entry EntryDetails
	a.do("GET", "/api/entries/"+saved.ID, nil, http.StatusOK, &entry)
	if !entry.Removable || entry.FromAccount == nil || *entry.FromAccount != "Savings" || len(entry.Removal.Targets) != 2 {
		t.Fatalf("entry = %+v", entry)
	}

	// One Undo takes all of it back.
	a.do("POST", "/api/entries/"+saved.ID+"/undo", nil, http.StatusNoContent, nil)
	account(savings.ID, 30000, 0, 30000)
	account(checking.ID, 4800, 4800, 0)
	if getHome().Cover == nil {
		t.Fatal("the offer didn't come back")
	}
	a.do("POST", "/api/entries/"+saved.ID+"/restore", nil, http.StatusNoContent, nil)
	covered()

	// Undone, then the money is gone: it can't come back.
	a.do("POST", "/api/entries/"+saved.ID+"/undo", nil, http.StatusNoContent, nil)
	a.do("POST", "/api/adjustments/"+adjusted.AdjustmentID+"/undo", nil, http.StatusNoContent, nil)
	a.do("POST", "/api/entries/"+saved.ID+"/restore", nil, http.StatusConflict, nil)
	account(savings.ID, 0, 0, 0)
}
