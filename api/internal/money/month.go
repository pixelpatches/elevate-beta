package money

import (
	"cmp"
	"errors"
	"slices"
	"time"
)

// MonthsAhead is how far Home's Month view looks forward.
const MonthsAhead = 12

// ErrMonth is a ?month= that isn't a calendar month.
var ErrMonth = errors.New("month: want YYYY-MM")

const monthLayout = "2006-01"

// ParseMonth reads "2027-01" as that month's first day.
func ParseMonth(s string) (Date, error) {
	t, err := time.Parse(monthLayout, s)
	if err != nil {
		return 0, ErrMonth
	}
	return DateFromTime(t), nil
}

func monthKey(d Date) string { return d.Time().Format(monthLayout) }

// MonthRange is the first and last month the Month view can show, each as its
// first day: from the month the oldest plan started through MonthsAhead.
func MonthRange(plans []HomePlan, today Date) (first, last Date) {
	first = today.MonthStart()
	for _, p := range plans {
		first = min(first, p.Plan.StartsOn.MonthStart())
	}
	return first, today.MonthStart().AddMonths(MonthsAhead)
}

// TargetsDueIn lists every target of each plan with a slice due in the month:
// the whole plan, because money on one slice can fund the next.
func TargetsDueIn(plans []HomePlan, month Date) []string {
	start, end := month.MonthStart(), month.MonthEnd()
	ids := []string{}
	for _, p := range plans {
		if slices.ContainsFunc(p.Plan.Slices, func(s SliceInput) bool { return s.DueOn >= start && s.DueOn <= end }) {
			for _, s := range p.Plan.Slices {
				ids = append(ids, s.ID)
			}
		}
	}
	return ids
}

// MonthWhen says where the shown month is relative to today.
type MonthWhen string

const (
	MonthPast    MonthWhen = "past"
	MonthCurrent MonthWhen = "current"
	MonthFuture  MonthWhen = "future"
)

// MonthItemStatus is where one name stands in the shown month.
type MonthItemStatus string

const (
	MonthItemFunded MonthItemStatus = "funded"
	MonthItemOpen   MonthItemStatus = "open"
	MonthItemLate   MonthItemStatus = "late"
	// MonthItemMoved: the month asks nothing more of it, but it came up short
	// and the rest moved to a later month. Never "missed".
	MonthItemMoved MonthItemStatus = "moved"
	// MonthItemPlanned: a repeat that hasn't started, so it can't be funded.
	MonthItemPlanned MonthItemStatus = "planned"
)

// MonthSlice is one slice due in the month, for the item's bar and dates.
type MonthSlice struct {
	Number   int   `json:"slice_number"`
	Count    int   `json:"slice_count"`
	DueOn    Date  `json:"due_on"`
	Goal     Cents `json:"goal_cents"`
	Credited Cents `json:"credited_cents"`
	Funded   bool  `json:"funded"`
	Planned  bool  `json:"planned"`
}

// LaterBill counts an item's slices that are a start on a bill due after the
// shown month ("The last 2 are a start on the Feb 15 bill.").
type LaterBill struct {
	Slices int  `json:"slices"`
	DueOn  Date `json:"due_on"`
}

// MonthItem is one name in the month: a target, or all of a bill's slices due
// in it.
type MonthItem struct {
	// TargetID opens its details; empty for a repeat that hasn't started.
	TargetID string `json:"target_id,omitempty"`
	BillID   string `json:"bill_id,omitempty"`
	Name     string `json:"name"`
	// DueOn is the day to show: this month, the first day that still needs
	// money (or the last day once none does); other months, the first day.
	DueOn    Date            `json:"due_on"`
	DaysLeft int             `json:"days_left"`
	Status   MonthItemStatus `json:"status"`
	Repeats  *Recurrence     `json:"repeats,omitempty"`

	Slices       []MonthSlice `json:"slices"`
	SlicesFunded int          `json:"slices_funded"`
	LaterBill    *LaterBill   `json:"later_bill,omitempty"`

	Goal      Cents `json:"goal_cents"`
	Credited  Cents `json:"credited_cents"`
	Remaining Cents `json:"remaining_cents"`
	Blocks    int   `json:"blocks"`
	// Moved is what a later month took over, and MovedTo which one ("2027-01").
	Moved   Cents  `json:"moved_cents"`
	MovedTo string `json:"moved_to,omitempty"`
	// DaysLate is how long after its day the last money came (past months).
	DaysLate int              `json:"days_late"`
	Dollars  MonthItemDollars `json:"dollars"`

	next Cents // what's left on the slice due on DueOn
}

// MonthItemDollars are an item's whole-dollar numbers.
type MonthItemDollars struct {
	Goal      int64 `json:"goal"`
	Saved     int64 `json:"saved"`
	Remaining int64 `json:"remaining"`
	// Next is what the slice due on due_on still needs.
	Next  int64 `json:"next"`
	Moved int64 `json:"moved"`
}

// Month is Home's Month view: everything due in one calendar month.
type Month struct {
	Month string    `json:"month"` // "2027-01"
	When  MonthWhen `json:"when"`
	Today Date      `json:"today"`
	// ThisMonth is today's month; FirstMonth and LastMonth are as far as the
	// month switcher goes.
	ThisMonth  string `json:"this_month"`
	FirstMonth string `json:"first_month"`
	LastMonth  string `json:"last_month"`
	StartsOn   Date   `json:"starts_on"`
	EndsOn     Date   `json:"ends_on"`

	Needed       Cents        `json:"needed_cents"`
	Made         Cents        `json:"made_cents"`
	Remaining    Cents        `json:"remaining_cents"`
	IdealToday   Cents        `json:"ideal_today_cents"`    // this month only
	ToTodaysMark Cents        `json:"to_todays_mark_cents"` // this month only
	Standing     WeekStanding `json:"standing"`
	Dollars      WeekDollars  `json:"dollars"`
	AllFunded    bool         `json:"all_funded"`
	// MovedTo is the month that took over what's left of a past month; empty
	// when nothing moved, or when it went to more than one.
	MovedTo string `json:"moved_to,omitempty"`

	// Pace: see monthPace.
	Pace Pace `json:"pace"`
	// PaceThrough is the month the needed pace covers: the shown one, or a
	// later one when only slices of its bills are left here. Empty for a past
	// month, whose needed pace is an average.
	PaceThrough string `json:"pace_through,omitempty"`
	// PaceCovered: nothing needs money through the end of this month.
	PaceCovered bool `json:"pace_covered"`

	// Items is everything due in the month, soonest first, one per name.
	Items       []MonthItem `json:"items"`
	FundedCount int         `json:"funded_count"`
	// FundedDollars adds up the funded items' goals ("3 funded, $713").
	FundedDollars int64 `json:"funded_dollars"`
	// Planned lists repeats due later this month that haven't started. They
	// aren't in the totals. A future month has them in Items instead.
	Planned []MonthItem `json:"planned"`
	// Peek is the first 7 days after this month, one per slice.
	Peek []MonthItem `json:"peek"`
}

// MonthInput is what BuildMonth needs.
type MonthInput struct {
	Plans          []HomePlan
	Month          Date // any day in the month to show
	Today          Date
	WeekStartsOn   time.Weekday
	SplitThreshold Cents
	// Deposits is the money logged in the shown month, or in today's month
	// when the shown one is still ahead.
	Deposits Cents
	// Entries are the live entries on TargetsDueIn, oldest first. Only past
	// months need them.
	Entries []EntryRecord
}

// monthGroup gathers one name's slices while the month is built.
type monthGroup struct {
	item      MonthItem
	late      bool
	open      bool
	started   bool // has at least one slice that isn't only planned
	firstOpen *MonthSlice
	openID    string
	lastID    string
}

// BuildMonth adds up every slice and target due in one calendar month.
//
//   - It's the same money as the week, zoomed out. Today's mark is everything
//     due before this week plus this week's own mark, so the two agree.
//   - This month also holds late targets from earlier months.
//   - A slice that rolled over counts only what it got when its shortfall is
//     already in goals of this month. A past month whose shortfall went to a
//     later month keeps it in the total, as moved.
//   - Future months include repeats that haven't started, at the bill's amount.
//   - Pace: actual is money deposited this month / days so far. Needed is the
//     same steady pace Home shows, through the end of the shown month; for a
//     month that's over, its total / its days.
func BuildMonth(in MonthInput) Month {
	start, end, today := in.Month.MonthStart(), in.Month.MonthEnd(), in.Today
	first, last := MonthRange(in.Plans, today)
	m := Month{
		Month: monthKey(start), When: MonthCurrent, Today: today,
		ThisMonth: monthKey(today), FirstMonth: monthKey(first), LastMonth: monthKey(last),
		StartsOn: start, EndsOn: end,
		Items: []MonthItem{}, Planned: []MonthItem{}, Peek: []MonthItem{},
	}
	switch {
	case end < today:
		m.When = MonthPast
	case start > today:
		m.When = MonthFuture
	}

	weekStart, weekEnd := WeekBounds(today, in.WeekStartsOn)
	groups := map[string]*monthGroup{}
	var order []string
	group := func(p HomePlan, key, name string) *monthGroup {
		g, ok := groups[key]
		if !ok {
			g = &monthGroup{item: MonthItem{BillID: p.BillID, Name: name, Repeats: p.Repeats, Slices: []MonthSlice{}}}
			groups[key] = g
			order = append(order, key)
		}
		return g
	}

	for _, p := range in.Plans {
		p.Plan = p.settled(today)
		v := Resolve(p.Plan, today)
		for i, s := range v.Slices {
			meta := p.Targets[s.ID]
			ms := MonthSlice{Number: s.Number, Count: len(v.Slices), DueOn: s.DueOn, Goal: s.Goal, Credited: s.Credited, Funded: s.Status == SliceFunded}
			if m.When == MonthCurrent && s.DueOn > end && s.DueOn <= end.AddDays(7) {
				m.Peek = append(m.Peek, sliceItem(p, meta.Name, s.ID, ms, today))
			}
			carried := m.When == MonthCurrent && s.Status == SliceLate && s.DueOn < start
			if !carried && (s.DueOn < start || s.DueOn > end) {
				continue
			}

			key := p.BillID
			if key == "" {
				key = s.ID
			}
			g := group(p, key, meta.Name)
			g.started = true
			g.lastID = s.ID
			it := &g.item
			it.Slices = append(it.Slices, ms)
			goal := s.Goal
			switch s.Status {
			case SliceFunded:
				it.SlicesFunded++
				if m.When == MonthPast {
					if _, on := History(p, s.ID, in.Entries, today); on != nil {
						it.DaysLate = max(it.DaysLate, s.DueOn.DaysUntil(*on))
					}
				}
			case SliceRolledOver:
				// With a slice after the month, the shortfall left the month.
				if v.FinalDue > end {
					it.Moved += s.Remaining
					it.MovedTo = monthKey(firstDueAfter(v, end))
				}
				if m.When != MonthPast || v.FinalDue <= end {
					goal = s.Credited
				}
			case SliceLate:
				if m.When == MonthPast {
					it.Moved += s.Remaining
					it.MovedTo = monthKey(today)
					break
				}
				g.late = true
			case SliceOpen:
				g.open = true
			}
			if (s.Status == SliceLate || s.Status == SliceOpen) && (g.firstOpen == nil || s.DueOn < g.firstOpen.DueOn) {
				g.firstOpen, g.openID = &ms, s.ID
			}
			if v.FinalDue > end {
				if it.LaterBill == nil {
					it.LaterBill = &LaterBill{DueOn: v.FinalDue}
				}
				it.LaterBill.Slices++
			}
			it.Goal += goal
			it.Credited += s.Credited

			if m.When == MonthCurrent {
				switch {
				case s.DueOn < weekStart || s.Status == SliceRolledOver || s.Status == SliceLate:
					m.IdealToday += goal
				case s.DueOn <= weekEnd:
					m.IdealToday += idealToday(newCard(p, v, i, meta), weekStart, today)
				}
			}
		}
	}

	if m.When != MonthPast {
		for _, r := range plannedRepeats(in.Plans, 0, end.AddDays(7), in.SplitThreshold) {
			switch {
			case r.slice.DueOn < max(start, today):
			case r.slice.DueOn > end:
				if m.When == MonthCurrent {
					m.Peek = append(m.Peek, sliceItem(r.plan, r.name, "", r.slice, today))
				}
			case m.When == MonthCurrent:
				// Listed apart from the totals: it can't take money yet.
				g := group(r.plan, "planned:"+r.plan.BillID, r.name)
				g.addPlanned(r, end)
			default:
				g := group(r.plan, r.plan.BillID, r.name)
				g.addPlanned(r, end)
			}
		}
	}

	var movedTo []string
	var funded Cents
	for _, key := range order {
		g := groups[key]
		it := g.finish(m.When, today)
		if !g.started && m.When == MonthCurrent {
			m.Planned = append(m.Planned, it)
			continue
		}
		m.Items = append(m.Items, it)
		m.Needed += it.Goal
		m.Made += it.Credited
		if it.Status == MonthItemFunded {
			m.FundedCount++
			funded += it.Goal
		}
		if it.Moved > 0 && !slices.Contains(movedTo, it.MovedTo) {
			movedTo = append(movedTo, it.MovedTo)
		}
	}
	if len(movedTo) == 1 {
		m.MovedTo = movedTo[0]
	}
	for _, list := range [][]MonthItem{m.Items, m.Planned, m.Peek} {
		slices.SortStableFunc(list, func(a, b MonthItem) int {
			return cmp.Or(cmp.Compare(a.DueOn, b.DueOn), cmp.Compare(a.Name, b.Name))
		})
	}

	m.FundedDollars = RoundUpDollars(funded)
	m.Remaining = m.Needed - m.Made
	m.AllFunded = len(m.Items) > 0 && m.FundedCount == len(m.Items)
	if m.When == MonthCurrent {
		m.ToTodaysMark = m.IdealToday - m.Made
	}
	m.Standing = weekStanding(m.ToTodaysMark)
	m.Dollars = WeekDollars{
		Needed:       RoundUpDollars(m.Needed),
		Made:         SavedDollars(m.Made, m.Needed),
		Remaining:    RoundUpDollars(m.Remaining),
		ToTodaysMark: RoundUpDollars(max(m.ToTodaysMark, 0)),
	}
	m.setPace(in, first)
	return m
}

func firstDueAfter(v PlanView, day Date) Date {
	for _, s := range v.Slices {
		if s.DueOn > day {
			return s.DueOn
		}
	}
	return v.FinalDue
}

// addPlanned puts a repeat that hasn't started into the group.
func (g *monthGroup) addPlanned(r plannedSlice, end Date) {
	it := &g.item
	it.Slices = append(it.Slices, r.slice)
	it.Goal += r.slice.Goal
	if r.billDue > end {
		if it.LaterBill == nil {
			it.LaterBill = &LaterBill{DueOn: r.billDue}
		}
		it.LaterBill.Slices++
	}
}

// finish settles the numbers once every slice is in.
func (g *monthGroup) finish(when MonthWhen, today Date) MonthItem {
	it := g.item
	slices.SortStableFunc(it.Slices, func(a, b MonthSlice) int { return cmp.Compare(a.DueOn, b.DueOn) })
	it.TargetID = g.lastID
	it.DueOn = it.Slices[0].DueOn
	if when == MonthCurrent && g.started {
		it.DueOn = it.Slices[len(it.Slices)-1].DueOn
		if g.firstOpen != nil {
			it.DueOn = g.firstOpen.DueOn
		}
	}
	if g.firstOpen != nil {
		it.TargetID = g.openID
		it.next = g.firstOpen.Goal - g.firstOpen.Credited
	}
	if g.open {
		// The slices still open this month took on the shortfall first.
		it.Moved, it.MovedTo = 0, ""
	}
	switch {
	case !g.started:
		it.Status = MonthItemPlanned
	case g.late:
		it.Status = MonthItemLate
	case g.open || it.Credited < it.Goal && it.Moved == 0:
		it.Status = MonthItemOpen
	case it.Moved > 0:
		it.Status = MonthItemMoved
	default:
		it.Status = MonthItemFunded
	}
	return it.withNumbers(today)
}

func (it MonthItem) withNumbers(today Date) MonthItem {
	it.DaysLeft = today.DaysUntil(it.DueOn)
	it.Remaining = it.Goal - it.Credited
	it.Blocks, _ = Blocks(it.Goal, it.Credited)
	it.Dollars = MonthItemDollars{
		Goal:      RoundUpDollars(it.Goal),
		Saved:     SavedDollars(it.Credited, it.Goal),
		Remaining: RoundUpDollars(it.Remaining),
		Next:      RoundUpDollars(it.next),
		Moved:     RoundUpDollars(it.Moved),
	}
	return it
}

// sliceItem is a single slice as its own row, for the peek at next month.
func sliceItem(p HomePlan, name, targetID string, s MonthSlice, today Date) MonthItem {
	it := MonthItem{
		TargetID: targetID, BillID: p.BillID, Name: name, DueOn: s.DueOn, Status: MonthItemOpen, Repeats: p.Repeats,
		Slices: []MonthSlice{s}, Goal: s.Goal, Credited: s.Credited, next: s.Goal - s.Credited,
	}
	switch {
	case s.Planned:
		it.Status = MonthItemPlanned
	case s.Funded:
		it.Status, it.SlicesFunded = MonthItemFunded, 1
	}
	return it.withNumbers(today)
}

type plannedSlice struct {
	plan    HomePlan
	name    string
	slice   MonthSlice
	billDue Date
}

// plannedRepeats lists the slices, due through until, of every repeating
// bill's occurrences that haven't started. Each occurrence costs what the bill
// does now and is split the usual way, counting back to the day after the
// occurrence before it, or to from when that's later.
func plannedRepeats(plans []HomePlan, from, until Date, threshold Cents) []plannedSlice {
	latest := map[string]HomePlan{}
	var order []string
	due := func(p HomePlan) Date {
		var d Date
		for i, s := range p.Plan.Slices {
			if i == 0 || s.DueOn > d {
				d = s.DueOn
			}
		}
		return d
	}
	for _, p := range plans {
		if p.BillID == "" || p.Repeats == nil || p.Repeats.Validate() != nil || len(p.Plan.Slices) == 0 {
			continue
		}
		cur, ok := latest[p.BillID]
		if !ok {
			order = append(order, p.BillID)
		}
		if !ok || due(p) > due(cur) {
			latest[p.BillID] = p
		}
	}
	var out []plannedSlice
	for _, id := range order {
		p := latest[id]
		name := p.Targets[p.Plan.Slices[0].ID].Name
		prev := due(p)
		for n := 1; prev < until; n++ {
			next := p.Repeats.Nth(p.FirstDue, n)
			if next <= prev {
				continue // already started
			}
			if p.EndsOn != nil && next > *p.EndsOn {
				break
			}
			specs, err := Split(p.Plan.Total, next, min(max(prev.AddDays(1), from), next), threshold)
			if err != nil {
				break
			}
			for _, sp := range specs {
				if sp.DueOn <= until {
					out = append(out, plannedSlice{plan: p, name: name, billDue: next, slice: MonthSlice{
						Number: sp.Number, Count: len(specs), DueOn: sp.DueOn, Goal: sp.Goal, Planned: true,
					}})
				}
			}
			prev = next
		}
	}
	return out
}

// setPace compares the month's deposits with what it asks for. A month still
// ahead shows today's month for the actual pace.
func (m *Month) setPace(in MonthInput, firstMonth Date) {
	var p Pace
	paced := min(m.StartsOn, in.Today.MonthStart())
	since := paced
	if paced == firstMonth && len(in.Plans) > 0 {
		// The first month counts from the day saving started, not the 1st.
		started := in.Plans[0].Plan.StartsOn
		for _, pl := range in.Plans {
			started = min(started, pl.Plan.StartsOn)
		}
		since = max(paced, min(started, in.Today))
	}
	p.Since = since
	p.ActualPerDay, p.Days = actualPerDay(in.Deposits, since, min(paced.MonthEnd(), in.Today))

	if m.When == MonthPast {
		p.NeededPerDay = ceilDiv(m.Needed, m.StartsOn.DaysUntil(m.EndsOn)+1)
		m.Pace = p.withDollars()
		return
	}
	dues := duesOf(in.Plans, in.Today, in.SplitThreshold)
	month := m.StartsOn
	if len(through(dues, month)) == 0 {
		if first, ok := firstShort(dues); ok && m.Remaining > 0 {
			// Its own bills are covered. What's left here is slices of a bill
			// due later, so the pace is that bill's month.
			month = first
		} else {
			m.PaceCovered = true
		}
	}
	mp := monthPaceThrough(dues, month, in.Today)
	p.NeededPerDay, m.PaceThrough = mp.NeededPerDay, mp.Through
	m.Pace = p.withDollars()
}
