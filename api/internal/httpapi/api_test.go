package httpapi

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"github.com/pixelpatches/elevate-beta/api/internal/auth"
	"github.com/pixelpatches/elevate-beta/api/internal/money"
	"github.com/pixelpatches/elevate-beta/api/internal/store/storetest"
)

const (
	testSupabase = "http://supabase.test"
	testSecret   = "test-secret-that-is-at-least-32-characters"
)

// client is one signed-in phone talking to the API.
type client struct {
	t     *testing.T
	h     http.Handler
	token string
}

func newUserID(t *testing.T) string {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		t.Fatal(err)
	}
	b[6] = (b[6] & 0x0f) | 0x40
	b[8] = (b[8] & 0x3f) | 0x80
	h := hex.EncodeToString(b)
	return h[:8] + "-" + h[8:12] + "-" + h[12:16] + "-" + h[16:20] + "-" + h[20:]
}

func (c client) do(method, path string, body any, wantStatus int, out any) {
	c.t.Helper()
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			c.t.Fatal(err)
		}
	}
	req := httptest.NewRequest(method, path, &buf)
	if c.token != "" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}
	rec := httptest.NewRecorder()
	c.h.ServeHTTP(rec, req)
	if rec.Code != wantStatus {
		c.t.Fatalf("%s %s: status %d, want %d; body %s", method, path, rec.Code, wantStatus, rec.Body)
	}
	if out != nil {
		if err := json.Unmarshal(rec.Body.Bytes(), out); err != nil {
			c.t.Fatalf("%s %s: decode %s: %v", method, path, rec.Body, err)
		}
	}
}

func signIn(t *testing.T, h http.Handler, s interface{ EnsureUser(string) error }) client {
	t.Helper()
	id := newUserID(t)
	if err := s.EnsureUser(id); err != nil {
		t.Fatal(err)
	}
	tok, err := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"sub": id, "aud": "authenticated", "iss": testSupabase + "/auth/v1",
		"exp": time.Now().Add(time.Hour).Unix(),
	}).SignedString([]byte(testSecret))
	if err != nil {
		t.Fatal(err)
	}
	return client{t: t, h: h, token: tok}
}

type errBody struct {
	Error struct {
		Code    string `json:"code"`
		Message string `json:"message"`
	} `json:"error"`
}

// TestMoneyFlow walks the first-run setup and the money flows end to end
// against a real Postgres, on Sunday Dec 6 2026 in New York.
func TestMoneyFlow(t *testing.T) {
	db := storetest.Open(t, "httpapi")
	v, err := auth.NewVerifier(auth.Config{SupabaseURL: testSupabase, HMACSecret: testSecret})
	if err != nil {
		t.Fatal(err)
	}
	now := time.Date(2026, time.December, 6, 15, 0, 0, 0, time.UTC)
	h := NewServer(Config{Store: db, Auth: v, Now: func() time.Time { return now }})
	users := storetest.Users{Store: db}
	a := signIn(t, h, users)

	// No token, no entry.
	client{t: t, h: h}.do("GET", "/api/home", nil, http.StatusUnauthorized, nil)

	// First run: no household yet.
	var e errBody
	a.do("GET", "/api/household", nil, http.StatusNotFound, &e)
	if e.Error.Code != "no_household" {
		t.Fatalf("code %q", e.Error.Code)
	}
	a.do("POST", "/api/household", map[string]string{"name": "Home", "time_zone": "Mars/Base"}, http.StatusUnprocessableEntity, nil)
	a.do("POST", "/api/household", map[string]string{"name": "Home", "time_zone": "America/New_York"}, http.StatusCreated, nil)
	a.do("POST", "/api/household", map[string]string{"name": "Again", "time_zone": "America/New_York"}, http.StatusConflict, nil)

	// The first win shows once per household (D113).
	var hh struct {
		FirstWinSeen bool `json:"first_win_seen"`
	}
	a.do("GET", "/api/household", nil, http.StatusOK, &hh)
	if hh.FirstWinSeen {
		t.Fatal("first win seen before it happened")
	}
	a.do("POST", "/api/household/first-win-seen", nil, http.StatusNoContent, nil)
	a.do("POST", "/api/household/first-win-seen", nil, http.StatusNoContent, nil)
	a.do("GET", "/api/household", nil, http.StatusOK, &hh)
	if !hh.FirstWinSeen {
		t.Fatal("first win not remembered")
	}
	var setup struct {
		SetupDone bool `json:"setup_done"`
	}
	a.do("GET", "/api/household", nil, http.StatusOK, &setup)
	if setup.SetupDone {
		t.Fatal("setup done before Take me Home")
	}
	a.do("POST", "/api/household/setup-done", nil, http.StatusNoContent, nil)
	a.do("GET", "/api/household", nil, http.StatusOK, &setup)
	if !setup.SetupDone {
		t.Fatal("setup done not remembered")
	}

	var acct struct{ ID string }
	a.do("POST", "/api/accounts", map[string]string{"name": "Checking A"}, http.StatusCreated, &acct)
	a.do("POST", "/api/accounts", map[string]string{"name": "checking a"}, http.StatusConflict, nil)

	// Split preview: $1,000 due Sat Dec 26 -> three Saturday slices, with
	// $400 already set aside filling slice 1 and rolling into slice 2.
	rent := map[string]any{
		"account_id": acct.ID, "name": "Rent", "amount_cents": 100000, "due_on": "2026-12-26",
		"repeats": map[string]any{"unit": "month", "every": 1}, "starting_cents": 40000,
	}
	var preview BillPreview
	a.do("POST", "/api/bills/preview", rent, http.StatusOK, &preview)
	if !preview.Split || len(preview.Slices) != 3 || preview.Slices[0].DueOn.String() != "2026-12-12" ||
		preview.Slices[2].Goal != 33334 || preview.Slices[1].Credited != 6667 ||
		len(preview.HeadStarts) != 2 || preview.HeadStarts[1].Cents != 66700 {
		t.Fatalf("preview = %+v", preview)
	}
	a.do("POST", "/api/bills/preview", map[string]any{"amount_cents": 50000, "due_on": "2026-12-09"}, http.StatusOK, &preview)
	if !preview.ShortRunway || preview.Split {
		t.Fatalf("short runway preview = %+v", preview)
	}
	a.do("POST", "/api/bills/preview", map[string]any{"amount_cents": 50000}, http.StatusUnprocessableEntity, &e)
	if e.Error.Message != "due date is required" {
		t.Fatalf("message %q", e.Error.Message)
	}

	var bill struct {
		BillID          string   `json:"bill_id"`
		TargetIDs       []string `json:"target_ids"`
		StartingEntryID string   `json:"starting_entry_id"`
	}
	a.do("POST", "/api/bills", rent, http.StatusCreated, &bill)
	if len(bill.TargetIDs) != 3 || bill.StartingEntryID == "" {
		t.Fatalf("bill = %+v", bill)
	}
	var phone struct {
		TargetIDs []string `json:"target_ids"`
	}
	a.do("POST", "/api/bills", map[string]any{
		"account_id": acct.ID, "name": "T-Mobile", "amount_cents": 9000, "due_on": "2026-12-08",
	}, http.StatusCreated, &phone)
	if len(phone.TargetIDs) != 1 {
		t.Fatalf("phone = %+v", phone)
	}
	tmo, slice2 := phone.TargetIDs[0], bill.TargetIDs[1]

	var src struct{ ID string }
	a.do("POST", "/api/income-sources", map[string]string{"name": "Paycheck"}, http.StatusCreated, &src)

	// Add funds: every dollar must land on a target.
	add := map[string]any{
		"amount_cents": 12000, "income_source_id": src.ID, "note": "Friday pay",
		"allocations": []map[string]any{{"target_id": slice2, "amount_cents": 10000}, {"target_id": tmo, "amount_cents": 2000}},
	}
	a.do("POST", "/api/entries/add", map[string]any{
		"amount_cents": 12000, "allocations": []map[string]any{{"target_id": tmo, "amount_cents": 2000}},
	}, http.StatusUnprocessableEntity, nil)
	a.do("POST", "/api/entries/add", map[string]any{
		"amount_cents": 100, "allocations": []map[string]any{{"target_id": newUserID(t), "amount_cents": 100}},
	}, http.StatusUnprocessableEntity, nil)
	a.do("POST", "/api/entries/add", map[string]any{
		"amount_cents": 100, "allocations": []map[string]any{{"target_id": "not-a-uuid", "amount_cents": 100}},
	}, http.StatusUnprocessableEntity, nil)
	var added struct{ ID string }
	a.do("POST", "/api/entries/add", add, http.StatusCreated, &added)

	var home money.Home
	a.do("GET", "/api/home", nil, http.StatusOK, &home)
	if home.Today.String() != "2026-12-06" || home.Week.StartsOn.String() != "2026-12-06" {
		t.Fatalf("today %s week %s", home.Today, home.Week.StartsOn)
	}
	if len(home.ComingUp) != 2 || home.ComingUp[0].Name != "T-Mobile" || home.ComingUp[1].Status != money.SliceFunded {
		t.Fatalf("coming up = %+v", home.ComingUp)
	}
	// Slice 1 was covered by the starting amount only (no win); T-Mobile got
	// logged money.
	if !home.ComingUp[0].Logged || home.ComingUp[1].Logged {
		t.Fatalf("logged = %v, %v", home.ComingUp[0].Logged, home.ComingUp[1].Logged)
	}
	if len(home.Shelf) != 1 || home.Shelf[0].TargetID != slice2 || home.Shelf[0].Credited != 16667 {
		t.Fatalf("shelf = %+v", home.Shelf)
	}
	if home.Week.Needed != 9000+33333 || home.Week.Made != 2000+33333 {
		t.Fatalf("week = %+v", home.Week)
	}
	// Only deposits count, and these rows are stamped by the database's clock,
	// after this test's pinned day (TestCoverFlow checks the pace itself).
	if home.Pace.ActualPerDay != 0 || home.Pace.Days != 28 {
		t.Fatalf("pace = %+v", home.Pace)
	}

	// "Last added" chip: the Friday pay, not the starting amount.
	var hr HomeResponse
	a.do("GET", "/api/home", nil, http.StatusOK, &hr)
	if hr.LastAddCents == nil || *hr.LastAddCents != 12000 {
		t.Fatalf("last_add_cents = %v", hr.LastAddCents)
	}

	// Picker lists, suggest and preview.
	var picks []money.PickTarget
	a.do("GET", "/api/entries/targets?kind=nope", nil, http.StatusUnprocessableEntity, nil)
	a.do("GET", "/api/entries/targets?kind=add", nil, http.StatusOK, &picks)
	if len(picks) != 2 || picks[0].TargetID != tmo || picks[1].TargetID != slice2 {
		t.Fatalf("add picks = %+v", picks)
	}
	a.do("GET", "/api/entries/targets?kind=deduct", nil, http.StatusOK, &picks)
	if len(picks) != 3 || picks[0].TargetID != tmo || picks[0].Deductible != 2000 {
		t.Fatalf("deduct picks = %+v", picks)
	}
	var sug money.Suggestion
	a.do("POST", "/api/entries/suggest", map[string]any{"kind": "add", "amount_cents": 10000}, http.StatusOK, &sug)
	if len(sug.Allocations) != 2 || sug.Allocations[0] != (money.Allocation{TargetID: tmo, Amount: 7000}) || sug.Left != 0 {
		t.Fatalf("suggest = %+v", sug)
	}
	a.do("POST", "/api/entries/suggest", map[string]any{"kind": "add", "amount_cents": 10000, "account_id": newUserID(t)}, http.StatusOK, &sug)
	if len(sug.Allocations) != 0 || sug.Left != 10000 {
		t.Fatalf("suggest other account = %+v", sug)
	}
	var pv money.EntryPreview
	a.do("POST", "/api/entries/preview", map[string]any{
		"kind": "deduct", "amount_cents": 2001, "allocations": []map[string]any{{"target_id": tmo, "amount_cents": 2001}},
	}, http.StatusUnprocessableEntity, nil)
	a.do("POST", "/api/entries/preview", map[string]any{
		"kind": "add", "amount_cents": 7000, "allocations": []map[string]any{{"target_id": tmo, "amount_cents": 7000}},
	}, http.StatusOK, &pv)
	// Unfinished split: no amount_cents, the lines are previewed as they stand.
	var partial money.EntryPreview
	a.do("POST", "/api/entries/preview", map[string]any{
		"kind": "add", "allocations": []map[string]any{{"target_id": tmo, "amount_cents": 100}},
	}, http.StatusOK, &partial)
	if partial.Amount != 100 || partial.Targets[0].After.Credited != partial.Targets[0].Before.Credited+100 {
		t.Fatalf("partial preview = %+v", partial)
	}
	a.do("POST", "/api/entries/preview", map[string]any{
		"kind": "add", "amount_cents": 7001, "allocations": []map[string]any{{"target_id": tmo, "amount_cents": 7000}},
	}, http.StatusUnprocessableEntity, nil)
	if len(pv.Targets) != 1 || pv.Targets[0].After.Status != money.SliceFunded || pv.Week.After.Made != pv.Week.Before.Made+7000 || pv.AccountID != acct.ID {
		t.Fatalf("preview = %+v", pv)
	}

	// Deduct: can't take more than a target holds.
	a.do("POST", "/api/entries/deduct", map[string]any{
		"amount_cents": 2001, "allocations": []map[string]any{{"target_id": tmo, "amount_cents": 2001}},
	}, http.StatusUnprocessableEntity, &e)
	if e.Error.Message != "can't deduct $20.01 from a target holding $20.00" {
		t.Fatalf("message %q", e.Error.Message)
	}
	var deducted struct{ ID string }
	a.do("POST", "/api/entries/deduct", map[string]any{
		"amount_cents": 5000, "note": "vet visit",
		"allocations": []map[string]any{{"target_id": slice2, "amount_cents": 5000}},
	}, http.StatusCreated, &deducted)

	// Undo the add now would leave slice 2 below $0, so it is refused
	// until the deduct is undone first.
	a.do("POST", "/api/entries/"+added.ID+"/undo", nil, http.StatusConflict, nil)
	a.do("POST", "/api/entries/"+deducted.ID+"/undo", nil, http.StatusNoContent, nil)
	a.do("POST", "/api/entries/"+deducted.ID+"/undo", nil, http.StatusConflict, nil)
	a.do("POST", "/api/entries/"+added.ID+"/undo", nil, http.StatusNoContent, nil)

	var details TargetDetails
	a.do("GET", "/api/targets/"+slice2, nil, http.StatusOK, &details)
	if details.Slice.Number != 2 || details.Slice.Credited != 6667 || details.Plan.Funded != 40000 ||
		len(details.Plan.Slices) != 3 || details.Plan.Pace.NeededPerDay != 2858 { // $600 over 21 days
		t.Fatalf("details = %+v", details)
	}

	// Its progress is the slice's own; ?view=bill covers all three slices.
	// The $400 starting amount filled slice 1 and rolled forward.
	if details.View != "target" || details.Progress.Credited != 6667 || details.Progress.CarriedIn != 6667 ||
		len(details.History) != 0 || details.FundedOn != nil || details.AddTargetID != slice2 {
		t.Fatalf("slice details = %+v", details)
	}
	a.do("GET", "/api/targets/"+slice2+"?view=bill", nil, http.StatusOK, &details)
	if details.View != "bill" || details.Progress.Credited != 40000 || details.Progress.Remaining != 60000 ||
		len(details.History) != 1 || !details.History[0].Starting || details.History[0].Change != 40000 {
		t.Fatalf("bill details = %+v", details)
	}

	// Remove an entry from its target's history, then put it back.
	a.do("POST", "/api/entries/add", map[string]any{
		"amount_cents": 3000, "allocations": []map[string]any{{"target_id": slice2, "amount_cents": 3000}},
	}, http.StatusCreated, &added)
	var entry EntryDetails
	a.do("GET", "/api/entries/"+added.ID, nil, http.StatusOK, &entry)
	if !entry.Removable || entry.Amount != 3000 || len(entry.Removal.Targets) != 1 ||
		entry.Removal.Targets[0].Before.Credited != 9667 || entry.Removal.Targets[0].After.Credited != 6667 {
		t.Fatalf("entry = %+v", entry)
	}
	a.do("POST", "/api/entries/"+added.ID+"/restore", nil, http.StatusConflict, nil)
	a.do("POST", "/api/entries/"+added.ID+"/undo", nil, http.StatusNoContent, nil)
	a.do("GET", "/api/entries/"+added.ID, nil, http.StatusNotFound, nil)
	a.do("POST", "/api/entries/"+added.ID+"/restore", nil, http.StatusNoContent, nil)
	a.do("GET", "/api/targets/"+slice2, nil, http.StatusOK, &details)
	if details.Progress.Credited != 9667 || len(details.History) != 1 {
		t.Fatalf("restored details = %+v", details)
	}
	a.do("POST", "/api/entries/"+added.ID+"/undo", nil, http.StatusNoContent, nil)
	a.do("GET", "/api/entries/nope", nil, http.StatusNotFound, nil)

	a.do("PATCH", "/api/targets/"+slice2, map[string]bool{"user_priority": true}, http.StatusNoContent, nil)
	a.do("GET", "/api/home", nil, http.StatusOK, &home)
	if len(home.ComingUp) != 3 || home.ComingUp[2].Priority != money.PriorityFlagged || len(home.Shelf) != 0 {
		t.Fatalf("flagged home = %+v / shelf %+v", home.ComingUp, home.Shelf)
	}

	var accounts []struct {
		Name         string
		BalanceCents int64 `json:"balance_cents"`
		TargetCount  int   `json:"target_count"`
	}
	a.do("GET", "/api/accounts", nil, http.StatusOK, &accounts)
	if len(accounts) != 1 || accounts[0].BalanceCents != 40000 || accounts[0].TargetCount != 4 {
		t.Fatalf("accounts = %+v", accounts)
	}

	// Another household can't see or touch these targets.
	b := signIn(t, h, users)
	b.do("GET", "/api/home", nil, http.StatusNotFound, nil)
	b.do("POST", "/api/household", map[string]string{"name": "Other", "time_zone": "UTC"}, http.StatusCreated, nil)
	b.do("GET", "/api/targets/"+slice2, nil, http.StatusNotFound, nil)
	b.do("GET", "/api/entries/"+bill.StartingEntryID, nil, http.StatusNotFound, nil)
	b.do("POST", "/api/entries/"+added.ID+"/restore", nil, http.StatusNotFound, nil)
	b.do("POST", "/api/entries/add", map[string]any{
		"amount_cents": 100, "allocations": []map[string]any{{"target_id": tmo, "amount_cents": 100}},
	}, http.StatusUnprocessableEntity, nil)
	b.do("POST", "/api/entries/"+bill.StartingEntryID+"/undo", nil, http.StatusNotFound, nil)

	// Month view: this month by default, each name once; the Rent repeats in
	// January, and no month past the switcher's range is served.
	var mo money.Month
	a.do("GET", "/api/month", nil, http.StatusOK, &mo)
	if mo.Month != "2026-12" || mo.When != money.MonthCurrent || mo.FirstMonth != "2026-12" || len(mo.Items) != 2 ||
		mo.Needed != 109000 || mo.Made != 40000 || mo.Pace.ActualPerDay != 0 || mo.Items[1].TargetID != slice2 {
		t.Fatalf("month = %+v", mo)
	}
	a.do("GET", "/api/month?month=2027-01", nil, http.StatusOK, &mo)
	if mo.When != money.MonthFuture || len(mo.Items) != 1 || mo.Items[0].Name != "Rent" || mo.Items[0].Status != money.MonthItemPlanned {
		t.Fatalf("next month = %+v", mo)
	}
	for _, bad := range []string{"2026-11", "2028-01", "January", "2026-13"} {
		a.do("GET", "/api/month?month="+bad, nil, http.StatusUnprocessableEntity, nil)
	}
	b.do("GET", "/api/month", nil, http.StatusOK, &mo)
	if len(mo.Items) != 0 {
		t.Fatalf("another household's month = %+v", mo)
	}
	// In January, December is a look back: what it got, and when.
	now = time.Date(2027, time.January, 5, 15, 0, 0, 0, time.UTC)
	mo = money.Month{}
	a.do("GET", "/api/month?month=2026-12", nil, http.StatusOK, &mo)
	if mo.When != money.MonthPast || mo.Made != 40000 || mo.Items[0].Status != money.MonthItemMoved || mo.MovedTo != "2027-01" || mo.Pace.Days != 26 {
		t.Fatalf("last month = %+v", mo)
	}
	now = time.Date(2026, time.December, 6, 15, 0, 0, 0, time.UTC)

	// Household settings: time zone is household-wide.
	a.do("PATCH", "/api/household", map[string]string{"time_zone": "Pacific/Auckland"}, http.StatusOK, nil)
	a.do("GET", "/api/home", nil, http.StatusOK, &home)
	if home.Today.String() != "2026-12-07" {
		t.Fatalf("Auckland today = %s", home.Today)
	}
}
