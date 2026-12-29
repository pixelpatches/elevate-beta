package httpapi

import (
	"net/http"
	"testing"
	"time"

	"github.com/pixelpatches/elevate-beta/api/internal/auth"
	"github.com/pixelpatches/elevate-beta/api/internal/money"
	"github.com/pixelpatches/elevate-beta/api/internal/store/storetest"
)

// newHousehold signs someone in with a household and one account, on Sunday
// Dec 6 2026 in New York.
func newHousehold(t *testing.T) (client, string) {
	db := storetest.Open(t, "httpapi")
	v, err := auth.NewVerifier(auth.Config{SupabaseURL: testSupabase, HMACSecret: testSecret})
	if err != nil {
		t.Fatal(err)
	}
	now := time.Date(2026, time.December, 6, 15, 0, 0, 0, time.UTC)
	h := NewServer(Config{Store: db, Auth: v, Now: func() time.Time { return now }})
	a := signIn(t, h, storetest.Users{Store: db})
	a.do("POST", "/api/household", map[string]string{"name": "Home", "time_zone": "America/New_York"}, http.StatusCreated, nil)
	var acct struct{ ID string }
	a.do("POST", "/api/accounts", map[string]string{"name": "Checking"}, http.StatusCreated, &acct)
	return a, acct.ID
}

type createdBill struct {
	BillID    string   `json:"bill_id"`
	TargetIDs []string `json:"target_ids"`
}

func (c client) balance(id string) money.Cents {
	var a struct {
		Balance money.Cents `json:"balance_cents"`
	}
	c.do("GET", "/api/accounts/"+id, nil, http.StatusOK, &a)
	return a.Balance
}

// TestAddTarget previews what a new target does to the pace, saves it, and
// takes it back.
func TestAddTarget(t *testing.T) {
	a, acct := newHousehold(t)
	phone := map[string]any{"account_id": acct, "name": "Phone", "amount_cents": 10000, "due_on": "2026-12-15"}
	a.do("POST", "/api/bills", phone, http.StatusCreated, nil)

	// $100 by Dec 15 is $10 a day; $100 more by then doubles it.
	gym := map[string]any{"account_id": acct, "name": "Gym", "amount_cents": 15000, "due_on": "2026-12-15", "starting_cents": 5000}
	var p BillPreview
	a.do("POST", "/api/bills/preview", gym, http.StatusOK, &p)
	if c := p.PaceChange; c.Through != "2026-12" || c.Before <= 0 || c.After != 2*c.Before || c.Dollars.After < c.Dollars.Before {
		t.Fatalf("pace change = %+v", c)
	}

	var bill createdBill
	a.do("POST", "/api/bills", gym, http.StatusCreated, &bill)
	if b := a.balance(acct); b != 5000 {
		t.Fatalf("balance = %d", b)
	}
	other, _ := newHousehold(t)
	other.do("POST", "/api/bills/"+bill.BillID+"/undo", nil, http.StatusNotFound, nil)
	a.do("POST", "/api/bills/"+bill.BillID+"/undo", nil, http.StatusNoContent, nil)
	a.do("POST", "/api/bills/"+bill.BillID+"/undo", nil, http.StatusConflict, nil)
	a.do("POST", "/api/bills/not-an-id/undo", nil, http.StatusNotFound, nil)
	a.do("GET", "/api/targets/"+bill.TargetIDs[0], nil, http.StatusNotFound, nil)
	if b := a.balance(acct); b != 0 {
		t.Fatalf("balance after undo = %d", b)
	}

	// Once money was logged to it, or it was paid, it stays.
	a.do("POST", "/api/bills", gym, http.StatusCreated, &bill)
	add := map[string]any{"amount_cents": 1000, "allocations": []map[string]any{{"target_id": bill.TargetIDs[0], "amount_cents": 1000}}}
	a.do("POST", "/api/entries/add", add, http.StatusCreated, nil)
	a.do("POST", "/api/bills/"+bill.BillID+"/undo", nil, http.StatusConflict, nil)
	a.do("POST", "/api/bills", phone, http.StatusCreated, &bill)
	a.do("POST", "/api/targets/"+bill.TargetIDs[0]+"/paid", map[string]any{}, http.StatusCreated, nil)
	a.do("POST", "/api/bills/"+bill.BillID+"/undo", nil, http.StatusConflict, nil)
}
