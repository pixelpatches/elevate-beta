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

// TestInsights picks a month for the household, and reads the page with every
// filter. Rows are stamped by the database clock, so "today" is real.
func TestInsights(t *testing.T) {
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
	key := func(d money.Date) string { return d.String()[:7] }
	next := today.MonthStart().AddMonths(1)

	var checking store.Account
	a.do("POST", "/api/accounts", map[string]string{"name": "Checking"}, http.StatusCreated, &checking)
	var made store.CreatedBill
	a.do("POST", "/api/bills", map[string]any{
		"account_id": checking.ID, "name": "Rent", "amount_cents": 30000, "starting_cents": 1000, "due_on": next.AddDays(9).String(),
	}, http.StatusCreated, &made)

	get := func(query string) (out money.Insights) {
		t.Helper()
		a.do("GET", "/api/insights"+query, nil, http.StatusOK, &out)
		return out
	}
	// A starting amount isn't a deposit.
	if got := get(""); got.Picked || got.Month != key(next) || got.Forecast.Status != money.ForecastShort || got.Forecast.WithIncome != nil || got.Deposits.Total != 0 || len(got.Deposits.Bars) != 4 {
		t.Fatalf("before a deposit = %+v", got)
	}

	var source store.IncomeSource
	a.do("POST", "/api/income-sources", map[string]string{"name": "Paycheck"}, http.StatusCreated, &source)
	for _, e := range []map[string]any{
		{"amount_cents": 1400, "income_source_id": source.ID}, {"amount_cents": 700},
	} {
		e["allocations"] = []map[string]any{{"target_id": made.TargetIDs[0], "amount_cents": e["amount_cents"]}}
		a.do("POST", "/api/entries/add", e, http.StatusCreated, nil)
	}
	a.do("POST", "/api/accounts/"+checking.ID+"/adjustments", map[string]any{"balance_cents": 5100}, http.StatusCreated, nil)

	got := get("")
	if got.Pace.ActualPerDay != 300 || got.Forecast.Free != 2000 || got.Forecast.Bills != 26900 || got.Cover == nil || got.Forecast.Spare != -24900 || got.Forecast.WithIncome == nil {
		t.Fatalf("insights = %+v", got)
	}
	if d := got.Deposits; d.Total != 2100 || len(d.Sources) != 2 || d.Sources[0].Name != "Paycheck" || d.Sources[1].ID != money.NoSource {
		t.Fatalf("deposits = %+v", d)
	}
	if got := get("?show=3m&source=" + source.ID + "&without=" + checking.ID); got.Deposits.Total != 1400 || len(got.Deposits.Bars) != 3 || got.Forecast.Free != 0 || got.Forecast.Accounts[0].Counted {
		t.Fatalf("filtered = %+v", got)
	}
	a.do("GET", "/api/insights?show=week", nil, http.StatusUnprocessableEntity, nil)

	// The pick is the household's, and Home follows it.
	later := next.AddMonths(1)
	pick := func(month any, status int) {
		t.Helper()
		a.do("PUT", "/api/household/pace-through", map[string]any{"month": month}, status, nil)
	}
	pick(key(later), http.StatusNoContent)
	if got := get(""); !got.Picked || got.Month != key(later) || *got.AutomaticOn != later.AddMonths(1) {
		t.Fatalf("picked = %+v", got)
	}
	var home HomeResponse
	a.do("GET", "/api/home", nil, http.StatusOK, &home)
	if home.MonthPace.Through != key(later) {
		t.Fatalf("home = %+v", home.MonthPace)
	}
	var theirs money.Insights
	other.do("GET", "/api/insights", nil, http.StatusOK, &theirs)
	if theirs.Picked || len(theirs.Forecast.Accounts) != 0 || theirs.Deposits.Total != 0 {
		t.Fatalf("another household = %+v", theirs)
	}
	for _, bad := range []any{"2027", key(today.MonthStart().AddMonths(-1)), key(today.MonthStart().AddMonths(13))} {
		pick(bad, http.StatusUnprocessableEntity)
	}
	pick(nil, http.StatusNoContent)
	if got := get(""); got.Picked || got.Month != key(next) {
		t.Fatalf("automatic again = %+v", got)
	}
}
