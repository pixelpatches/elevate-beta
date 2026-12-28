package money

import (
	"cmp"
	"slices"
)

// The Insights page: one month to look through, the pace it takes, a forecast
// of whether the money will be there in time, and the deposits behind it.

// insightsMonths is how many months after this one the month menu offers.
const insightsMonths = 6

// Insights is everything the Insights page shows.
type Insights struct {
	Today Date `json:"today"`
	// Month is what the pace and the forecast look through ("2027-02"): the
	// picked month, or the one Automatic chose. This month when nothing needs
	// money.
	Month string `json:"month"`
	// Picked: the household chose Month. It goes back to Automatic on
	// AutomaticOn.
	Picked      bool          `json:"picked"`
	AutomaticOn *Date         `json:"automatic_on"`
	Months      []MonthOption `json:"months"`
	// HasDeposits: something came in at least once, so there's a pace.
	HasDeposits bool `json:"has_deposits"`
	// Pace is the same "Your pace" as Home's, and the pace needed through
	// Month (never the week's).
	Pace Pace `json:"pace"`
	// GapDollars is needed minus actual, in the whole dollars shown: positive
	// is "$5 a day to go", negative is ahead.
	GapDollars int64 `json:"gap_dollars"`
	// SetBy is the bill whose due date asks for the needed pace; nil when
	// nothing needs money.
	SetBy *PaceMark `json:"set_by"`
	// Funded are the months through Month that had something due and need
	// nothing more.
	Funded []string `json:"funded_months"`
	// Cover is Home's offer; nil too when Month needs nothing.
	Cover *CoverOffer `json:"cover"`
	// CoverPace is the needed pace once Cover is taken, in whole dollars; nil
	// when it wouldn't drop.
	CoverPace *int64         `json:"cover_pace_dollars"`
	Forecast  Forecast       `json:"forecast"`
	Deposits  DepositHistory `json:"deposits"`
}

// MonthOption is one month to look through.
type MonthOption struct {
	Month string `json:"month"`
	// ToGo is everything still needed through the end of it, earlier months
	// included.
	ToGo         Cents `json:"to_go_cents"`
	NeededPerDay Cents `json:"needed_per_day_cents"`
	Dollars      struct {
		ToGo         int64 `json:"to_go"`
		NeededPerDay int64 `json:"needed_per_day"`
	} `json:"dollars"`
}

// PaceMark is a bill on a day: "Rent on Feb 1".
type PaceMark struct {
	Name string `json:"name"`
	On   Date   `json:"on"`
	Late bool   `json:"late"`
}

// InsightsInput is what BuildInsights needs.
type InsightsInput struct {
	HomeInput
	// HasDeposits: something came in at least once.
	HasDeposits bool
	Accounts    []FreeAccount
	// LeftOut are accounts whose free money the forecast doesn't count.
	LeftOut []string
	Show    DepositPeriod
	// Source is an income source's ID, NoSource, or empty for all of them.
	Source string
	// History is what came in from Show.From(Today) through today.
	History []Deposit
}

// BuildInsights works out the whole page.
func BuildInsights(in InsightsInput) Insights {
	today := in.Today
	dues := duesOf(in.Plans, today)
	mp := homeMonthPace(in.Plans, dues, in.PickedMonth, today)
	month, ok := paceMonth(dues, in.PickedMonth, today)
	if !ok {
		month = today.MonthStart()
	}
	picked := monthPicked(in.PickedMonth, today)
	due := through(dues, month)

	out := Insights{
		Today: today, Month: monthKey(month), Picked: picked, HasDeposits: in.HasDeposits,
		Months: monthOptions(dues, month, today),
		Pace:   recentPace(in.Deposits, in.FirstDeposit, today),
		SetBy:  paceMark(due, today), Funded: mp.Funded,
		Forecast: forecast(in, due, month), Deposits: depositHistory(in),
	}
	if picked {
		on := month.AddMonths(1)
		out.AutomaticOn = &on
	}
	out.Pace.NeededPerDay = mp.NeededPerDay
	out.Pace = out.Pace.withDollars()
	out.GapDollars = out.Pace.Dollars.NeededPerDay - out.Pace.Dollars.ActualPerDay

	if len(due) == 0 {
		return out
	}
	if out.Cover = Cover(in.Plans, in.Accounts, today); out.Cover != nil {
		// What every account can give together, since that's what it offers.
		if p, ok := PreviewCover(in.HomeInput, FreeAccount{Free: out.Cover.Free}); ok {
			after := monthPaceThrough(duesOf(ApplyEntry(in.Plans, KindAdd, p.Allocations), today), month, today)
			if d := after.Dollars.NeededPerDay; d < out.Pace.Dollars.NeededPerDay {
				out.CoverPace = &d
			}
		}
	}
	return out
}

// monthOptions lists the months worth picking: from the first one that needs
// money to the last one with something due, plus the one showing.
func monthOptions(dues []due, showing, today Date) []MonthOption {
	out := []MonthOption{}
	last := showing
	for _, d := range dues {
		last = max(last, min(d.month, today.MonthStart().AddMonths(insightsMonths)))
	}
	for m := today.MonthStart(); m <= last; m = m.AddMonths(1) {
		due := through(dues, m)
		if len(due) == 0 && m != showing {
			continue
		}
		o := MonthOption{Month: monthKey(m), NeededPerDay: steadyPace(due, today)}
		for _, d := range due {
			o.ToGo += d.left
		}
		o.Dollars.ToGo, o.Dollars.NeededPerDay = RoundUpDollars(o.ToGo), RoundUpDollars(o.NeededPerDay)
		out = append(out, o)
	}
	return out
}

// dueDay is one day something is due, named after the bill that needs the most
// on it.
type dueDay struct {
	on    Date
	total Cents // everything due through this day
	mark  PaceMark
}

// byDay adds dues up per day, soonest first. Late ones count on today.
func byDay(dues []due, today Date) []dueDay {
	var out []dueDay
	var most, total Cents
	for _, d := range dues {
		on := max(d.on, today)
		total += d.left
		if len(out) == 0 || out[len(out)-1].on != on {
			out, most = append(out, dueDay{on: on}), 0
		}
		day := &out[len(out)-1]
		day.total = total
		if d.left > most {
			most = d.left
			day.mark = PaceMark{Name: d.name, On: d.on, Late: d.on < today}
		}
	}
	return out
}

// paceMark is the due date that steadyPace comes from, the soonest if two tie.
func paceMark(dues []due, today Date) *PaceMark {
	var out *PaceMark
	var pace Cents
	for _, d := range byDay(dues, today) {
		if p := neededPerDay(d.total, d.on, today); p > pace {
			pace = p
			out = &d.mark
		}
	}
	return out
}

// ForecastStatus says which forecast there is to show.
type ForecastStatus string

const (
	// ForecastFunded: nothing through the month needs money.
	ForecastFunded ForecastStatus = "funded"
	// ForecastNone: nothing came in yet, so there's nothing to estimate from.
	ForecastNone    ForecastStatus = "no_deposits"
	ForecastCovered ForecastStatus = "covered"
	ForecastShort   ForecastStatus = "short"
)

// Forecast is whether the money will be there by every due date: what no
// target has yet, plus what should come in at your pace, less what's due.
type Forecast struct {
	Status ForecastStatus `json:"status"`
	EndsOn Date           `json:"ends_on"` // the month's last day
	// Free is money no target has in the accounts that count; Missing is how
	// much accounts hold less than their targets count on.
	Free     Cents             `json:"free_cents"`
	Missing  Cents             `json:"missing_cents"`
	Accounts []ForecastAccount `json:"accounts"`
	Bills    Cents             `json:"bills_cents"` // everything due through the month
	// HaveAtEnd is Free less Missing plus what's expected by EndsOn.
	HaveAtEnd Cents          `json:"have_at_end_cents"`
	Points    []ForecastStep `json:"points"`
	// Closest is the first due date that comes up short, or the one with the
	// least to spare when none does.
	Closest *ForecastDay `json:"closest"`
	// ShortAfter: due dates past Closest come up short too.
	ShortAfter bool `json:"short_after"`
}

// ForecastAccount is an account to count or leave out.
type ForecastAccount struct {
	AccountID string `json:"account_id"`
	Name      string `json:"name"`
	Free      Cents  `json:"free_cents"`
	Counted   bool   `json:"counted"`
}

// ForecastStep is everything due through a day.
type ForecastStep struct {
	On  Date  `json:"on"`
	Due Cents `json:"due_cents"`
}

// ForecastDay is how one due date adds up:
// Free - Missing + Expected - Due = Spare.
type ForecastDay struct {
	PaceMark
	// On is the day it's worked out for: today for a late bill.
	On       Date  `json:"on"`
	Expected Cents `json:"expected_cents"`
	Due      Cents `json:"due_cents"`
	Have     Cents `json:"have_cents"`
	Spare    Cents `json:"spare_cents"` // negative is short
	// ShortDollars is what's missing, rounded up; 0 when it's covered.
	ShortDollars int64 `json:"short_dollars"`
	SpareDollars int64 `json:"spare_dollars"` // rounded down
}

// expected is what should come in from tomorrow through a day at your pace,
// in whole dollars, because it's an estimate.
func expected(deposits Cents, pace Pace, on, today Date) Cents {
	days := today.DaysUntil(on)
	if days <= 0 || deposits <= 0 {
		return 0
	}
	return Cents(RoundDownDollars(deposits*Cents(days)/Cents(pace.Days))) * 100
}

func forecast(in InsightsInput, dues []due, month Date) Forecast {
	today := in.Today
	f := Forecast{EndsOn: month.MonthEnd(), Accounts: []ForecastAccount{}, Points: []ForecastStep{}}
	for _, a := range in.Accounts {
		counted := !slices.Contains(in.LeftOut, a.ID)
		f.Accounts = append(f.Accounts, ForecastAccount{AccountID: a.ID, Name: a.Name, Free: a.Free, Counted: counted})
		// An account that's short needs the money back either way.
		f.Missing += a.Short
		if counted {
			f.Free += a.Free
		}
	}
	pace := recentPace(in.Deposits, in.FirstDeposit, today)
	have := f.Free - f.Missing
	f.HaveAtEnd = have + expected(in.Deposits, pace, f.EndsOn, today)

	for _, d := range byDay(dues, today) {
		f.Bills = d.total
		f.Points = append(f.Points, ForecastStep{On: d.on, Due: d.total})
		at := ForecastDay{PaceMark: d.mark, On: d.on, Due: d.total, Expected: expected(in.Deposits, pace, d.on, today)}
		at.Have = have + at.Expected
		at.Spare = at.Have - at.Due
		if at.Spare < 0 {
			at.ShortDollars = RoundUpDollars(-at.Spare)
		} else {
			at.SpareDollars = RoundDownDollars(at.Spare)
		}
		if f.Closest != nil && f.Closest.Spare < 0 {
			f.ShortAfter = f.ShortAfter || at.Spare < 0
		} else if f.Closest == nil || at.Spare < f.Closest.Spare {
			f.Closest = &at
		}
	}
	switch {
	case len(dues) == 0:
		f.Status = ForecastFunded
	case !in.HasDeposits:
		f.Status = ForecastNone
	case f.Closest.Spare < 0:
		f.Status = ForecastShort
	default:
		f.Status = ForecastCovered
	}
	return f
}

// DepositPeriod is how far back the deposits go.
type DepositPeriod string

const (
	Deposits4Weeks  DepositPeriod = "4w" // by week
	Deposits3Months DepositPeriod = "3m" // by month, this one included
	Deposits6Months DepositPeriod = "6m"
	DepositsYear    DepositPeriod = "year" // by month, since January
)

// From is the first day the period counts; ok is false for an unknown one.
func (p DepositPeriod) From(today Date) (from Date, ok bool) {
	switch p {
	case Deposits4Weeks:
		return RecentFrom(today), true
	case Deposits3Months:
		return today.MonthStart().AddMonths(-2), true
	case Deposits6Months:
		return today.MonthStart().AddMonths(-5), true
	case DepositsYear:
		return DateOf(today.Time().Year(), 1, 1), true
	}
	return 0, false
}

// Deposit is what came in on a day from one source.
type Deposit struct {
	On       Date
	SourceID string // empty when none was given
	Source   string
	Amount   Cents
}

// NoSource stands for deposits logged without a source.
const NoSource = "none"

// DepositHistory is "Your deposits".
type DepositHistory struct {
	Show DepositPeriod `json:"show"`
	// Source is the one shown; empty for all. One with nothing in the period
	// falls back to all.
	Source string `json:"source"`
	Total  Cents  `json:"total_cents"`
	// AllSources is the period's total whichever source is shown.
	AllSources Cents          `json:"all_sources_cents"`
	Sources    []SourceTotal  `json:"sources"` // the most first
	Bars       []DepositsSpan `json:"bars"`    // oldest first
}

// SourceTotal is one source's deposits in the period.
type SourceTotal struct {
	ID    string `json:"id"` // NoSource when none was given
	Name  string `json:"name"`
	Total Cents  `json:"total_cents"`
}

// DepositsSpan is one bar: a week, or a month so far.
type DepositsSpan struct {
	From          Date  `json:"from"`
	To            Date  `json:"to"`
	Total         Cents `json:"total_cents"`
	PerDay        Cents `json:"per_day_cents"`
	PerDayDollars int64 `json:"per_day_dollars"` // rounded down
}

func depositHistory(in InsightsInput) DepositHistory {
	from, _ := in.Show.From(in.Today)
	out := DepositHistory{Show: in.Show, Sources: []SourceTotal{}, Bars: []DepositsSpan{}}
	at := map[string]int{}
	for _, d := range in.History {
		id := cmp.Or(d.SourceID, NoSource)
		i, ok := at[id]
		if !ok {
			i = len(out.Sources)
			at[id] = i
			out.Sources = append(out.Sources, SourceTotal{ID: id, Name: d.Source})
		}
		out.Sources[i].Total += d.Amount
		out.AllSources += d.Amount
	}
	if _, ok := at[in.Source]; ok {
		out.Source = in.Source
	}
	slices.SortStableFunc(out.Sources, func(a, b SourceTotal) int {
		return cmp.Or(cmp.Compare(b.Total, a.Total), cmp.Compare(a.Name, b.Name))
	})
	for start := from; start <= in.Today; {
		next := start.AddMonths(1)
		if in.Show == Deposits4Weeks {
			next = start.AddDays(7)
		}
		b := DepositsSpan{From: start, To: min(next.AddDays(-1), in.Today)}
		for _, d := range in.History {
			if d.On >= b.From && d.On <= b.To && (out.Source == "" || cmp.Or(d.SourceID, NoSource) == out.Source) {
				b.Total += d.Amount
			}
		}
		b.PerDay, _ = actualPerDay(b.Total, b.From, b.To)
		b.PerDayDollars = RoundDownDollars(b.PerDay)
		out.Total += b.Total
		out.Bars = append(out.Bars, b)
		start = next
	}
	return out
}
