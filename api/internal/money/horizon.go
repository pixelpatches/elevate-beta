package money

import (
	"cmp"
	"math"
	"slices"
)

// The pace that looks past one target: how much per day covers everything due
// through the end of a month (D165). Only money in targets counts.

// PaceWindow is how many days "Your pace, last 4 weeks" looks back over.
const PaceWindow = 28

// paceMinDays is the fewest days it divides by, so one deposit doesn't make
// the pace jump.
const paceMinDays = 7

// lookAheadDays: once a month has this many days left or fewer, today
// included, the pace counts the next month too, so a bill due on the 1st is
// never a surprise.
const lookAheadDays = 14

// due is money that still has to be there by a day.
type due struct {
	on     Date
	left   Cents
	target string // empty for a repeat that hasn't started
	// month is the one it counts in: where the whole bill is due, or today's
	// month once that's behind us.
	month Date
}

// duesOf lists what every plan still needs, and what repeats that haven't
// started will. This month's own repeats are left out: they can't take money
// until they start, and the Month view lists them apart too.
func duesOf(plans []HomePlan, today Date) []due {
	this := today.MonthStart()
	var out []due
	until := this.AddMonths(MonthsAhead).MonthEnd()
	for _, p := range plans {
		v := Resolve(p.settled(today), today)
		until = max(until, v.FinalDue.MonthEnd())
		for _, s := range v.Slices {
			if s.Remaining > 0 && (s.Status == SliceOpen || s.Status == SliceLate) {
				out = append(out, due{on: s.DueOn, left: s.Remaining, target: s.ID, month: max(this, v.FinalDue.MonthStart())})
			}
		}
	}
	// They have no weekly targets yet, so each counts whole on its due date.
	for _, r := range plannedRepeats(plans, until, math.MaxInt64) {
		if m := r.billDue.MonthStart(); m > this {
			out = append(out, due{on: r.slice.DueOn, left: r.slice.Goal, month: m})
		}
	}
	slices.SortStableFunc(out, func(a, b due) int { return cmp.Compare(a.on, b.on) })
	return out
}

// steadyPace is the lowest amount per day, from today, that meets every due
// date: by each one, everything due so far has to be there, and the steepest
// of those paces covers them all. dues are soonest first.
func steadyPace(dues []due, today Date) Cents {
	var sum, pace Cents
	for _, d := range dues {
		sum += d.left
		pace = max(pace, neededPerDay(sum, d.on, today))
	}
	return pace
}

// through keeps the dues that count in a month or an earlier one.
func through(dues []due, month Date) []due {
	var out []due
	for _, d := range dues {
		if d.month <= month {
			out = append(out, d)
		}
	}
	return out
}

// firstShort is the first month that still needs money.
func firstShort(dues []due) (Date, bool) {
	if len(dues) == 0 {
		return 0, false
	}
	first := dues[0].month
	for _, d := range dues {
		first = min(first, d.month)
	}
	return first, true
}

// paceMonth is the month the pace covers: the first one that still needs
// money, or the next month in a month's last two weeks if that needs money too.
//
// A picked month wins over both until it's over, also when it's covered
// already. 0 is Automatic.
func paceMonth(dues []due, picked, today Date) (Date, bool) {
	if monthPicked(picked, today) {
		return picked, true
	}
	month, ok := firstShort(dues)
	if !ok {
		return 0, false
	}
	next := today.MonthStart().AddMonths(1)
	if today.DaysUntil(today.MonthEnd())+1 <= lookAheadDays && month < next &&
		slices.ContainsFunc(dues, func(d due) bool { return d.month == next }) {
		month = next
	}
	return month, true
}

// monthPicked says a household's pick still counts: from the month after it,
// the pace is Automatic again.
func monthPicked(picked, today Date) bool { return picked >= today.MonthStart() }

// MonthPace is the pace needed to cover everything due through the end of a
// month.
type MonthPace struct {
	// Through is the month ("2027-02"); empty when nothing needs money and
	// nobody picked a month.
	Through      string `json:"through,omitempty"`
	NeededPerDay Cents  `json:"needed_per_day_cents"`
	Dollars      struct {
		NeededPerDay int64 `json:"needed_per_day"`
	} `json:"dollars"`
	// Funded are the months from today's up to Through that had something due
	// and need nothing more ("January is fully funded.").
	Funded []string `json:"funded_months"`
}

func monthPaceThrough(dues []due, month, today Date) MonthPace {
	p := MonthPace{Through: monthKey(month), NeededPerDay: steadyPace(through(dues, month), today), Funded: []string{}}
	p.Dollars.NeededPerDay = RoundUpDollars(p.NeededPerDay)
	return p
}

// homeMonthPace is the month pace on Home.
func homeMonthPace(plans []HomePlan, dues []due, picked, today Date) MonthPace {
	month, ok := paceMonth(dues, picked, today)
	if !ok {
		return MonthPace{Funded: []string{}}
	}
	p := monthPaceThrough(dues, month, today)
	until := month.AddMonths(1)
	if short, ok := firstShort(dues); ok {
		until = min(until, short)
	}
	for m := today.MonthStart(); m < until; m = m.AddMonths(1) {
		if slices.ContainsFunc(plans, func(p HomePlan) bool {
			return len(p.Plan.Slices) > 0 && Resolve(p.Plan, today).FinalDue.MonthStart() == m
		}) {
			p.Funded = append(p.Funded, monthKey(m))
		}
	}
	return p
}

// PaceChange is the pace needed before and after a change. Both numbers cover
// the same months, so they can be compared.
type PaceChange struct {
	// Through is the month both cover ("2027-02"), the later of the two Home
	// would show; empty when nothing needs money either way.
	Through string `json:"through,omitempty"`
	Before  Cents  `json:"before_per_day_cents"`
	After   Cents  `json:"after_per_day_cents"`
	Dollars struct {
		Before int64 `json:"before_per_day"`
		After  int64 `json:"after_per_day"`
	} `json:"dollars"`
}

// ComparePace works out the pace needed with the plans as they are and as
// they would be.
func ComparePace(before, after []HomePlan, picked, today Date) PaceChange {
	var c PaceChange
	db, da := duesOf(before, today), duesOf(after, today)
	mb, okb := paceMonth(db, picked, today)
	ma, oka := paceMonth(da, picked, today)
	month := max(mb, ma)
	// A picked month that's covered before and after has no pace to compare.
	if (okb || oka) && len(through(db, month))+len(through(da, month)) > 0 {
		c.Through = monthKey(month)
		c.Before = steadyPace(through(db, month), today)
		c.After = steadyPace(through(da, month), today)
	}
	c.Dollars.Before, c.Dollars.After = RoundUpDollars(c.Before), RoundUpDollars(c.After)
	return c
}

// recentPace is "Your pace, last 4 weeks": what was deposited in the last
// PaceWindow days, today included, per day. Until the first deposit is that
// old, only the days since it count, and never fewer than paceMinDays.
func recentPace(deposits Cents, first, today Date) Pace {
	since := min(max(RecentFrom(today), first), today.AddDays(1-paceMinDays))
	p := Pace{Since: since}
	p.ActualPerDay, p.Days = actualPerDay(deposits, p.Since, today)
	return p
}

// RecentFrom is the first day recentPace counts.
func RecentFrom(today Date) Date { return today.AddDays(1 - PaceWindow) }
