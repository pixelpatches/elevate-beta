package money

import (
	"cmp"
	"slices"
	"sort"
	"time"
)

// WeekBounds returns the first and last day of the week that contains
// today. Weeks start on Sunday unless the household says otherwise.
func WeekBounds(today Date, startsOn time.Weekday) (Date, Date) {
	back := (int(today.Weekday()) - int(startsOn) + 7) % 7
	start := today.AddDays(-back)
	return start, start.AddDays(6)
}

// TargetMeta is what Home needs to know about a target beyond its money.
type TargetMeta struct {
	Name         string
	AccountID    string
	AccountName  string
	UserPriority bool
	// Logged: money was logged to it after Setup (not only a starting amount).
	Logged bool
}

// HomePlan is one active plan (a bill occurrence or a standalone goal) with
// the names of its targets.
type HomePlan struct {
	BillID  string      // empty for a standalone goal
	Repeats *Recurrence // nil for a one-time bill
	// FirstDue anchors a repeating bill's dates (see Recurrence.Nth); EndsOn,
	// when set, is the last day it can come due. Both are empty for a goal.
	FirstDue Date
	EndsOn   *Date
	Plan     PlanInput
	Targets  map[string]TargetMeta // by target ID
	// Paid is set once the bill was marked paid. NotYetOn is the last day
	// someone said it wasn't. AdjustedOn is the day its account was last
	// adjusted.
	Paid       *Paid
	NotYetOn   *Date
	AdjustedOn *Date
}

// Priority says why a card is in "Coming up".
type Priority string

const (
	PriorityNone        Priority = ""
	PriorityDueThisWeek Priority = "due_this_week" // system: due within the week
	PriorityLate        Priority = "late"          // system: final slice's day passed
	PriorityFlagged     Priority = "flagged"       // user-marked, until funded or unflagged
)

// CardDollars are a card's whole-dollar numbers for the dashboard.
type CardDollars struct {
	Goal        int64 `json:"goal"`          // rounded up
	Saved       int64 `json:"saved"`         // rounded down; the goal once funded
	Remaining   int64 `json:"remaining"`     // rounded up
	ToNextBlock int64 `json:"to_next_block"` // rounded up
}

// BillProgress is the "Whole bill" bar shown on slices of a split bill.
type BillProgress struct {
	Total      Cents    `json:"total_cents"`
	Credited   Cents    `json:"credited_cents"`
	Remaining  Cents    `json:"remaining_cents"`
	Standing   Standing `json:"standing"`
	Ahead      Cents    `json:"ahead_cents"`
	WeeksEarly int      `json:"weeks_early"`
	// Dollars are the bar's whole-dollar labels ("$450 / $3,144").
	Dollars BillDollars `json:"dollars"`
}

// BillDollars round like CardDollars: total up, credited down (the total once funded).
type BillDollars struct {
	Total    int64 `json:"total"`
	Credited int64 `json:"credited"`
}

// Card is one target as Home shows it.
type Card struct {
	TargetID     string        `json:"target_id"`
	BillID       string        `json:"bill_id,omitempty"`
	Name         string        `json:"name"`
	AccountID    string        `json:"account_id"`
	SliceNumber  int           `json:"slice_number"`
	SliceCount   int           `json:"slice_count"`
	DueOn        Date          `json:"due_on"`
	DaysLeft     int           `json:"days_left"`
	Goal         Cents         `json:"goal_cents"`
	Credited     Cents         `json:"credited_cents"`
	Remaining    Cents         `json:"remaining_cents"`
	Status       SliceStatus   `json:"status"`
	Priority     Priority      `json:"priority"`
	UserPriority bool          `json:"user_priority"`
	Dollars      CardDollars   `json:"dollars"`
	Bill         *BillProgress `json:"bill,omitempty"`
	// Blocks is how many even blocks the card's bar has; ToNextBlock is
	// what fills the next one ("$18 to the next block"). See Blocks.
	Blocks      int   `json:"blocks"`
	ToNextBlock Cents `json:"to_next_block_cents"`
	// Logged is true once money was logged to this target after Setup. A
	// target funded only by Setup's starting amount never celebrates.
	Logged bool `json:"logged"`
	// PaidOn is the day its bill was marked paid.
	PaidOn *Date `json:"paid_on,omitempty"`
}

// BlockSize and MaxBlocks shape Home's block bars (D110): one block per
// $25 of a goal, at most 12, all the same size.
const (
	BlockSize Cents = 2500
	MaxBlocks       = 12
)

// Blocks splits a goal into even blocks and says how much more fills the
// next one. A funded goal has nothing to the next block.
func Blocks(goal, credited Cents) (n int, toNext Cents) {
	if goal <= 0 {
		return 1, 0
	}
	n = int(min(Cents(MaxBlocks), max(1, ceilDiv(goal, int(BlockSize)))))
	if credited >= goal {
		return n, 0
	}
	credited = max(credited, 0)
	// The next block's edge: the smallest k*goal/n (rounded up) past credited.
	k := credited*Cents(n)/goal + 1
	edge := ceilDiv(k*goal, n)
	return n, edge - credited
}

// Week is the gauge on top of Home.
type Week struct {
	StartsOn Date `json:"starts_on"`
	EndsOn   Date `json:"ends_on"`
	// Needed is the total of this week's due (and late) targets; Made is
	// what is already credited to them.
	Needed Cents `json:"needed_cents"`
	Made   Cents `json:"made_cents"`
	// IdealToday is today's mark: where Made would be if each target were
	// saved evenly from the start of the week to its due day.
	IdealToday Cents `json:"ideal_today_cents"`
	// ToTodaysMark is IdealToday - Made: positive is "$X to today's mark",
	// negative is "$X past today's mark".
	ToTodaysMark Cents `json:"to_todays_mark_cents"`
	// Remaining is Needed - Made: "$X to go this week".
	Remaining Cents `json:"remaining_cents"`
	// Standing says how Made compares with today's mark (D112): within
	// OnPaceSlack either way is on pace.
	Standing WeekStanding `json:"standing"`
	Dollars  WeekDollars  `json:"dollars"`
}

// WeekStanding is the week against today's mark, for the line under the
// gauge: "Right on pace.", "Way ahead of today's mark." or "$X to today's mark."
type WeekStanding string

const (
	WeekOnPace WeekStanding = "on_pace"
	WeekAhead  WeekStanding = "ahead"
	WeekBehind WeekStanding = "behind"
)

// OnPaceSlack is how far from today's mark still counts as "Right on
// pace." (D112: within $5).
const OnPaceSlack Cents = 500

func weekStanding(toMark Cents) WeekStanding {
	switch {
	case toMark > OnPaceSlack:
		return WeekBehind
	case toMark < -OnPaceSlack:
		return WeekAhead
	default:
		return WeekOnPace
	}
}

// WeekDollars are the gauge's whole-dollar numbers.
type WeekDollars struct {
	Needed int64 `json:"needed"` // rounded up
	Made   int64 `json:"made"`   // rounded down; needed once all funded
	// Remaining is "$X to go this week" (rounded up).
	Remaining int64 `json:"remaining"`
	// ToTodaysMark is "$X to today's mark" (rounded up); 0 at or past it.
	ToTodaysMark int64 `json:"to_todays_mark"`
}

// Home is everything the Home screen shows.
type Home struct {
	Today Date `json:"today"`
	Week  Week `json:"week"`
	// Pace is the card on Home. Actual is the last four weeks' deposits.
	// Needed is the week's while the week still needs money (PaceFor says
	// which), and MonthPace's once it doesn't.
	Pace    Pace      `json:"pace"`
	PaceFor PaceScope `json:"pace_for"`
	// MonthPace covers the picked month, or the first one that still needs
	// money.
	MonthPace MonthPace `json:"month_pace"`
	// ComingUp holds priority targets: due this week, late, or flagged.
	ComingUp []Card `json:"coming_up"`
	// Shelf holds every other plan's next open target, soonest first.
	Shelf []Card `json:"shelf"`
	// FundedLater holds one card for each plan with nothing left to fund and
	// nothing in ComingUp: its next target due after this week, soonest first.
	FundedLater []Card `json:"funded_later"`
	// NextWeek lists next week's open slices, offered first once this week
	// is all funded.
	NextWeek []Card `json:"next_week"`
	// NextUp is the soonest shelf target when nothing is due this week (the
	// quiet-week "runway" view).
	NextUp *Card `json:"next_up"`
	// PaidQuestions are past-due bills nobody marked paid, oldest first. Home
	// asks one at a time, in place of that target's card.
	PaidQuestions []PaidQuestion `json:"paid_questions"`
	// AllFunded is true when this week has due targets and all are funded.
	AllFunded bool `json:"all_funded"`
}

// PaceScope says what Home's needed pace covers.
type PaceScope string

const (
	PaceForWeek  PaceScope = "week"
	PaceForMonth PaceScope = "month"
)

// HomeInput is what BuildHome needs.
type HomeInput struct {
	Plans        []HomePlan
	Today        Date
	WeekStartsOn time.Weekday
	// Deposits is the money logged from RecentFrom(Today) through today.
	Deposits Cents
	// FirstDeposit is the day of the first deposit ever. Any day up to
	// RecentFrom(Today) means a full window.
	FirstDeposit Date
	// PickedMonth is the month the household chose to look through, as its
	// first day; 0 (or one that's over) is Automatic.
	PickedMonth Date
}

// BuildHome resolves every plan and sorts its targets onto Home.
func BuildHome(in HomeInput) Home {
	plans, today := in.Plans, in.Today
	start, end := WeekBounds(today, in.WeekStartsOn)
	h := Home{
		Today:       today,
		Week:        Week{StartsOn: start, EndsOn: end},
		ComingUp:    []Card{},
		Shelf:       []Card{},
		FundedLater: []Card{},
		NextWeek:    []Card{},

		PaidQuestions: PaidQuestions(plans, today),
	}
	var week []due
	var system, systemFunded int

	for _, p := range plans {
		v := Resolve(p.settled(today), today)
		// A plan that was fully funded and finished before this week is
		// done: it leaves Home.
		if v.Remaining == 0 && v.FinalDue < start {
			continue
		}
		placed := false
		var shelf, fundedLater *Card
		before := len(h.ComingUp)
		for i, s := range v.Slices {
			meta := p.Targets[s.ID]
			c := newCard(p, v, i, meta)
			switch {
			case s.Status == SliceLate:
				c.Priority = PriorityLate
			case s.DueOn >= start && s.DueOn <= end && (s.DueOn >= today || s.Status == SliceFunded):
				c.Priority = PriorityDueThisWeek
			case s.DueOn > end && s.Status == SliceOpen:
				if s.DueOn <= end.AddDays(7) {
					h.NextWeek = append(h.NextWeek, c)
				}
				if meta.UserPriority {
					c.Priority = PriorityFlagged
				} else {
					if !placed && shelf == nil {
						cc := c
						shelf = &cc
					}
					continue
				}
			case s.DueOn > end && s.Status == SliceFunded:
				if fundedLater == nil && p.Paid == nil {
					fundedLater = &c
				}
				continue
			default:
				continue
			}
			// A funded card celebrates this week, but its plan's next open
			// slice still belongs on the shelf.
			if c.Status != SliceFunded {
				placed = true
			}
			h.ComingUp = append(h.ComingUp, c)
			if c.Priority == PriorityFlagged {
				continue
			}
			system++
			if c.Status == SliceFunded {
				systemFunded++
			} else {
				week = append(week, due{on: c.DueOn, left: c.Remaining})
			}
			h.Week.Needed += c.Goal
			h.Week.Made += c.Credited
			h.Week.IdealToday += idealToday(c, start, today)
		}
		if !placed && shelf != nil {
			h.Shelf = append(h.Shelf, *shelf)
		}
		if v.Remaining == 0 && fundedLater != nil && len(h.ComingUp) == before {
			h.FundedLater = append(h.FundedLater, *fundedLater)
		}
	}

	sortCards(h.ComingUp)
	sortCards(h.Shelf)
	sortCards(h.FundedLater)
	sortCards(h.NextWeek)
	h.Week.ToTodaysMark = h.Week.IdealToday - h.Week.Made
	h.Week.Remaining = h.Week.Needed - h.Week.Made
	h.Week.Standing = weekStanding(h.Week.ToTodaysMark)
	h.Week.Dollars = WeekDollars{
		Needed:       RoundUpDollars(h.Week.Needed),
		Made:         SavedDollars(h.Week.Made, h.Week.Needed),
		Remaining:    RoundUpDollars(h.Week.Remaining),
		ToTodaysMark: RoundUpDollars(max(h.Week.ToTodaysMark, 0)),
	}
	h.AllFunded = system > 0 && system == systemFunded
	if system == 0 && len(h.Shelf) > 0 {
		next := h.Shelf[0]
		h.NextUp = &next
	}

	slices.SortFunc(week, func(a, b due) int { return cmp.Compare(a.on, b.on) })
	h.MonthPace = homeMonthPace(plans, duesOf(plans, today), in.PickedMonth, today)
	h.Pace, h.PaceFor = recentPace(in.Deposits, in.FirstDeposit, today), PaceForMonth
	h.Pace.NeededPerDay = h.MonthPace.NeededPerDay
	if len(week) > 0 {
		h.PaceFor, h.Pace.NeededPerDay = PaceForWeek, steadyPace(week, today)
	}
	h.Pace = h.Pace.withDollars()
	return h
}

func newCard(p HomePlan, v PlanView, i int, meta TargetMeta) Card {
	s := v.Slices[i]
	c := Card{
		TargetID: s.ID, BillID: p.BillID, Name: meta.Name, AccountID: meta.AccountID,
		SliceNumber: s.Number, SliceCount: len(v.Slices),
		DueOn: s.DueOn, DaysLeft: s.DaysLeft,
		Goal: s.Goal, Credited: s.Credited, Remaining: s.Remaining,
		Status: s.Status, UserPriority: meta.UserPriority && s.Status != SliceFunded, Logged: meta.Logged,
		Dollars: CardDollars{
			Goal:      RoundUpDollars(s.Goal),
			Saved:     SavedDollars(s.Credited, s.Goal),
			Remaining: RoundUpDollars(s.Remaining),
		},
	}
	if p.Paid != nil {
		c.PaidOn = &p.Paid.On
		// Paid while short was never a win.
		c.Logged = c.Logged && p.Paid.Short == 0
	}
	c.Blocks, c.ToNextBlock = Blocks(s.Goal, s.Credited)
	c.Dollars.ToNextBlock = RoundUpDollars(c.ToNextBlock)
	if len(v.Slices) > 1 {
		c.Bill = &BillProgress{
			Total: v.Total, Credited: v.Total - v.Remaining, Remaining: v.Remaining,
			Standing: v.Standing, Ahead: v.Ahead, WeeksEarly: v.WeeksEarly,
			Dollars: BillDollars{Total: RoundUpDollars(v.Total), Credited: SavedDollars(v.Total-v.Remaining, v.Total)},
		}
	}
	return c
}

// idealToday is how much of a card's goal would be saved by today if it
// were saved evenly from the week's first day through its due day.
func idealToday(c Card, weekStart, today Date) Cents {
	if c.Priority == PriorityLate || c.DueOn <= today {
		return c.Goal
	}
	span := weekStart.DaysUntil(c.DueOn) + 1
	elapsed := weekStart.DaysUntil(today) + 1
	return ceilDiv(c.Goal*Cents(elapsed), span)
}

func sortCards(cs []Card) {
	sort.SliceStable(cs, func(i, j int) bool {
		if cs[i].DueOn != cs[j].DueOn {
			return cs[i].DueOn < cs[j].DueOn
		}
		return cs[i].Name < cs[j].Name
	})
}
