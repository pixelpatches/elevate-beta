package money

import (
	"reflect"
	"testing"
	"time"
)

func dec(day int) Date { return DateOf(2026, time.December, day) }

// insightsHousehold is the signed-off mock: Dec 28, $250 in no target, $896
// deposited in four weeks, and a big rent on Feb 1.
func insightsHousehold() InsightsInput {
	return InsightsInput{
		HomeInput: HomeInput{
			Today: dec(28), Deposits: 89600, FirstDeposit: dec(1),
			Plans: []HomePlan{
				single("dec", "Water", 4000, 4000, dec(1), dec(20)),
				single("a", "Car", 9000, 0, dec(1), jan(14)), single("b", "Phone", 12000, 0, dec(1), jan(20)),
				single("c", "Rent", 110000, 0, dec(1), feb(1)), single("d", "Gym", 8000, 0, dec(1), feb(10)),
				single("e", "Power", 16000, 0, dec(1), feb(12)), single("f", "Net", 15000, 0, dec(1), feb(20)),
				single("g", "Trip", 200000, 0, dec(1), mar(18)),
			},
		},
		HasDeposits: true, Show: Deposits4Weeks,
		Accounts: []FreeAccount{{ID: "chk", Name: "Checking", Free: 15000}, {ID: "sav", Name: "Savings", Free: 10000}, {ID: "box", Name: "Cash box"}},
	}
}

func options(in Insights) map[string][2]int64 {
	out := map[string][2]int64{}
	for _, m := range in.Months {
		out[m.Month] = [2]int64{m.Dollars.ToGo, m.Dollars.NeededPerDay}
	}
	return out
}

func TestInsights(t *testing.T) {
	in := insightsHousehold()
	in.PickedMonth = feb(1)
	got := BuildInsights(in)
	if got.Month != "2027-02" || !got.Picked || got.AutomaticOn == nil || *got.AutomaticOn != mar(1) {
		t.Fatalf("month = %s, picked %v, automatic on %v", got.Month, got.Picked, got.AutomaticOn)
	}
	// December's water is funded and nothing else is due, so it isn't offered.
	if want := map[string][2]int64{"2027-01": {210, 9}, "2027-02": {1700, 37}, "2027-03": {3700, 46}}; !reflect.DeepEqual(options(got), want) {
		t.Fatalf("months = %v, want %v", options(got), want)
	}
	if got.Pace.Dollars != (PaceDollars{NeededPerDay: 37, ActualPerDay: 32}) {
		t.Fatalf("pace = %+v", got.Pace.Dollars)
	}
	if !reflect.DeepEqual(got.Funded, []string{"2026-12"}) {
		t.Fatalf("funded = %v", got.Funded)
	}
	// $210 of the $250 covers January, leaving $1,100 over 36 days.
	if got.Cover == nil || got.Cover.Month != "2027-01" || got.Cover.Amount != 21000 || got.CoverPace == nil || *got.CoverPace != 31 {
		t.Fatalf("cover = %+v, pace after %v", got.Cover, got.CoverPace)
	}
	f := got.Forecast
	// $250 now against $1,700: it pays Jan 14 and Jan 20, not Feb 1's rent.
	if f.Status != ForecastShort || f.EndsOn != feb(28) || f.Free != 25000 || f.Have != 25000 || f.Bills != 170000 || f.Spare != -145000 || f.ShortDollars != 1450 || f.RunsOutOn == nil || *f.RunsOutOn != feb(1) {
		t.Fatalf("forecast = %+v", f)
	}
	// 62 days of $32 keep every date covered: $60 to spare on Feb 1, $534 at the end.
	if w := f.WithIncome; w == nil || !w.InTime || w.On != feb(28) || w.Expected != 62*3200 || w.Due != 170000 || w.Spare != 53400 || w.SpareDollars != 534 || w.ShortDollars != 0 {
		t.Fatalf("with income = %+v", w)
	}
	if f.HaveAtEnd != 25000+62*3200 {
		t.Fatalf("at the end = %d", f.HaveAtEnd)
	}
	if len(f.Points) != 6 || f.Points[2] != (ForecastStep{On: feb(1), Due: 131000}) {
		t.Fatalf("points = %+v", f.Points)
	}
}

func TestInsightsAutomatic(t *testing.T) {
	in := insightsHousehold()
	// Four days left in December: the next month counts, which is January.
	got := BuildInsights(in)
	if got.Month != "2027-01" || got.Picked || got.AutomaticOn != nil || got.Pace.Dollars.NeededPerDay != 9 {
		t.Fatalf("got %s, picked %v, pace %+v", got.Month, got.Picked, got.Pace.Dollars)
	}
	// A pick that's over is Automatic again, and so is Home.
	in.PickedMonth = DateOf(2026, time.November, 1)
	if got := BuildInsights(in); got.Month != "2027-01" || got.Picked {
		t.Fatalf("after its month: %s, picked %v", got.Month, got.Picked)
	}
	if h := BuildHome(in.HomeInput); h.MonthPace.Through != "2027-01" {
		t.Fatalf("home = %+v", h.MonthPace)
	}
}

func TestPickedMonthOnHome(t *testing.T) {
	in := insightsHousehold().HomeInput
	in.PickedMonth = feb(1)
	h := BuildHome(in)
	if h.PaceFor != PaceForMonth || h.MonthPace.Through != "2027-02" || h.Pace.Dollars.NeededPerDay != 37 {
		t.Fatalf("home = %+v %+v", h.MonthPace, h.Pace)
	}
	// Picking a month never hides this week's targets.
	in.Plans = append(in.Plans, single("w", "Late fee", 6000, 0, dec(20), dec(30)))
	if h := BuildHome(in); h.PaceFor != PaceForWeek || h.Pace.NeededPerDay != 2000 || h.MonthPace.Through != "2027-02" {
		t.Fatalf("home with a week = %+v %+v", h.MonthPace, h.Pace)
	}
	// Previews compare the picked month too.
	p := PreviewEntry(in, KindAdd, 110000, []Allocation{{TargetID: "c", Amount: 110000}})
	if p.PaceThrough != "2027-02" || p.Pace.After.NeededPerDay >= p.Pace.Before.NeededPerDay {
		t.Fatalf("preview = %s %+v", p.PaceThrough, p.Pace)
	}
	// Covered before and after: nothing to compare.
	in.Plans = []HomePlan{single("g", "Trip", 200000, 0, dec(1), mar(18))}
	if p := PreviewEntry(in, KindAdd, 100, []Allocation{{TargetID: "g", Amount: 100}}); p.PaceThrough != "" {
		t.Fatalf("covered preview = %s %+v", p.PaceThrough, p.Pace)
	}
}

// Only money that's already there makes a month covered (D122).
func TestForecastCovered(t *testing.T) {
	in := insightsHousehold()
	in.PickedMonth, in.Accounts[1].Free = feb(1), 155000
	f := BuildInsights(in).Forecast
	if f.Status != ForecastCovered || f.Spare != 0 || f.RunsOutOn != nil || f.WithIncome != nil {
		t.Fatalf("exactly enough = %+v", f)
	}
	// It needs no deposits to say so.
	in.HasDeposits, in.Deposits = false, 0
	if f := BuildInsights(in).Forecast; f.Status != ForecastCovered {
		t.Fatalf("no deposits = %+v", f)
	}
	// A cent less isn't, however fast your pace is.
	in = insightsHousehold()
	in.PickedMonth, in.Deposits, in.Accounts[1].Free = feb(1), 28000000, 154999
	if f := BuildInsights(in).Forecast; f.Status != ForecastShort || f.ShortDollars != 1 || *f.RunsOutOn != feb(20) || !f.WithIncome.InTime {
		t.Fatalf("a cent short = %+v, with income %+v", f, f.WithIncome)
	}
}

func TestForecastShortWithIncome(t *testing.T) {
	in := insightsHousehold()
	in.PickedMonth, in.Deposits = feb(1), 56000 // $20 a day
	f := BuildInsights(in).Forecast
	// $250 + 35 days of $20 - $1,310 due by then.
	if w := f.WithIncome; f.ShortDollars != 1450 || w.InTime || w.On != feb(1) || w.Expected != 70000 || w.Due != 131000 || w.Spare != -36000 || w.ShortDollars != 360 {
		t.Fatalf("forecast = %+v, with income %+v", f, w)
	}

	// Leaving Savings out takes its free money, not its bills.
	in.LeftOut = []string{"sav", "gone"}
	f = BuildInsights(in).Forecast
	if f.Free != 15000 || f.ShortDollars != 1550 || f.WithIncome.ShortDollars != 460 || f.Accounts[1].Counted || !f.Accounts[0].Counted || f.Bills != 170000 {
		t.Fatalf("without savings = %+v, with income %+v", f, f.WithIncome)
	}

	// Money missing from an account counts, left out or not.
	in.Accounts[1] = FreeAccount{ID: "sav", Name: "Savings", Short: 4000}
	f = BuildInsights(in).Forecast
	if f.Missing != 4000 || f.Have != 11000 || f.WithIncome.ShortDollars != 500 {
		t.Fatalf("with an account short = %+v, with income %+v", f, f.WithIncome)
	}
}

// The first date still short leads, even when a later one is shorter.
func TestForecastFirstShort(t *testing.T) {
	in := insightsHousehold()
	in.PickedMonth, in.Deposits, in.Accounts = feb(1), 2800, nil // $1 a day
	f := BuildInsights(in).Forecast
	// 17 days at $1 against $90.
	if w := f.WithIncome; w.On != jan(14) || w.ShortDollars != 73 || *f.RunsOutOn != jan(14) {
		t.Fatalf("with income %+v, runs out %v", w, f.RunsOutOn)
	}
}

func TestInsightsLateBill(t *testing.T) {
	in := insightsHousehold()
	in.Plans = []HomePlan{single("l", "Fine", 30000, 0, dec(1), dec(20))}
	got := BuildInsights(in)
	if got.Month != "2026-12" {
		t.Fatalf("got %s", got.Month)
	}
	// Needed today, so nothing that comes in later helps.
	if w := got.Forecast.WithIncome; w.InTime || w.On != dec(28) || w.Expected != 0 || w.Spare != -5000 || *got.Forecast.RunsOutOn != dec(28) {
		t.Fatalf("with income = %+v", w)
	}
}

func TestInsightsNothingToCover(t *testing.T) {
	in := insightsHousehold()
	in.PickedMonth = jan(1)
	in.Plans = []HomePlan{single("a", "Car", 9000, 9000, dec(1), jan(14)), single("g", "Trip", 200000, 0, dec(1), mar(18))}
	got := BuildInsights(in)
	if got.Pace.NeededPerDay != 0 || got.Cover != nil || got.Forecast.Status != ForecastFunded || !reflect.DeepEqual(got.Funded, []string{"2027-01"}) {
		t.Fatalf("funded = %+v", got)
	}
	// The picked month stays in the menu, funded.
	if len(got.Months) != 2 || got.Months[0].Month != "2027-01" || got.Months[0].ToGo != 0 {
		t.Fatalf("months = %+v", got.Months)
	}

	in.PickedMonth, in.Plans = 0, nil
	if got := BuildInsights(in); got.Month != "2026-12" || got.Picked || got.Forecast.Status != ForecastFunded || got.Forecast.RunsOutOn != nil {
		t.Fatalf("empty = %+v", got)
	}

	in = insightsHousehold()
	in.HasDeposits, in.Deposits, in.FirstDeposit = false, 0, dec(1)
	if f := BuildInsights(in).Forecast; f.Status != ForecastCovered || f.SpareDollars != 40 || f.WithIncome != nil {
		t.Fatalf("no deposits = %+v", f)
	}
}

func TestDepositHistory(t *testing.T) {
	in := insightsHousehold()
	in.History = []Deposit{
		{On: dec(1), SourceID: "pay", Source: "Paycheck", Amount: 10000}, {On: dec(7), SourceID: "dog", Source: "Dog walking", Amount: 4000},
		{On: dec(8), Amount: 700}, {On: dec(28), SourceID: "pay", Source: "Paycheck", Amount: 31500},
	}
	h := BuildInsights(in).Deposits
	if h.Total != 46200 || h.AllSources != 46200 || len(h.Bars) != 4 {
		t.Fatalf("history = %+v", h)
	}
	if b := h.Bars[0]; b.From != dec(1) || b.To != dec(7) || b.Total != 14000 || b.PerDayDollars != 20 {
		t.Fatalf("first week = %+v", b)
	}
	if b := h.Bars[3]; b.From != dec(22) || b.To != dec(28) || b.PerDay != 4500 {
		t.Fatalf("this week = %+v", b)
	}
	want := []SourceTotal{{"pay", "Paycheck", 41500}, {"dog", "Dog walking", 4000}, {NoSource, "", 700}}
	if !reflect.DeepEqual(h.Sources, want) {
		t.Fatalf("sources = %+v", h.Sources)
	}
	in.Source = "dog"
	if h := BuildInsights(in).Deposits; h.Source != "dog" || h.Total != 4000 || h.AllSources != 46200 || h.Bars[3].Total != 0 {
		t.Fatalf("one source = %+v", h)
	}
	in.Source = "gone"
	if h := BuildInsights(in).Deposits; h.Source != "" || h.Total != 46200 {
		t.Fatalf("a source with nothing = %+v", h)
	}
	// Months: this one divides by the days so far.
	in.Source, in.Show = "", Deposits3Months
	h = BuildInsights(in).Deposits
	if len(h.Bars) != 3 || h.Bars[0].From != DateOf(2026, time.October, 1) || h.Bars[2].To != dec(28) || h.Bars[2].PerDay != 46200/28 {
		t.Fatalf("months = %+v", h.Bars)
	}
	in.Show = DepositsYear
	if h := BuildInsights(in).Deposits; len(h.Bars) != 12 {
		t.Fatalf("year = %d bars", len(h.Bars))
	}
}
