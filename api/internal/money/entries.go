package money

import (
	"errors"
	"sort"
	"time"
)

// EntryKind says which way an entry moves money.
type EntryKind string

const (
	KindAdd    EntryKind = "add"
	KindDeduct EntryKind = "deduct"
)

// ErrUnknownKind is returned for a kind other than add or deduct.
var ErrUnknownKind = errors.New("kind must be add or deduct")

// ParseKind checks a kind from a request.
func ParseKind(s string) (EntryKind, error) {
	switch EntryKind(s) {
	case KindAdd, KindDeduct:
		return EntryKind(s), nil
	}
	return "", ErrUnknownKind
}

// PickTarget is one row of the Add funds / Deduct target picker.
type PickTarget struct {
	TargetID    string      `json:"target_id"`
	BillID      string      `json:"bill_id,omitempty"`
	Name        string      `json:"name"`
	AccountID   string      `json:"account_id"`
	SliceNumber int         `json:"slice_number"`
	SliceCount  int         `json:"slice_count"`
	DueOn       Date        `json:"due_on"`
	DaysLeft    int         `json:"days_left"`
	Goal        Cents       `json:"goal_cents"`
	Credited    Cents       `json:"credited_cents"`
	Remaining   Cents       `json:"remaining_cents"`
	Status      SliceStatus `json:"status"`
	// ThisWeek: due this week or late. Add funds suggests these first;
	// Deduct suggests them last.
	ThisWeek bool `json:"this_week"`
	// Deductible is what a deduct can take from this target right now: the
	// money allocated straight to it (surplus carried in from another
	// slice stays with that slice).
	Deductible Cents       `json:"deductible_cents"`
	Dollars    CardDollars `json:"dollars"`
}

// activePlans resolves plans and drops the ones Home no longer shows (fully
// funded and finished before this week) and the ones already paid.
func activePlans(plans []HomePlan, today Date, weekStartsOn time.Weekday) ([]HomePlan, []PlanView) {
	start, _ := WeekBounds(today, weekStartsOn)
	var ps []HomePlan
	var vs []PlanView
	for _, p := range plans {
		if p.Paid != nil {
			continue
		}
		v := Resolve(p.Plan, today)
		if v.Remaining == 0 && v.FinalDue < start {
			continue
		}
		ps = append(ps, p)
		vs = append(vs, v)
	}
	return ps, vs
}

// PickList is the list of targets the picker offers, soonest due first.
//
//   - Add funds: each active plan's first slice that still needs money
//     (catch-up and roll-forward take care of the rest of the plan).
//     Fully funded plans aren't offered.
//   - Deduct: every active target that holds money of its own.
func PickList(plans []HomePlan, kind EntryKind, today Date, weekStartsOn time.Weekday) []PickTarget {
	_, end := WeekBounds(today, weekStartsOn)
	ps, vs := activePlans(plans, today, weekStartsOn)
	out := []PickTarget{}
	for pi, v := range vs {
		p := ps[pi]
		for _, s := range v.Slices {
			if kind == KindAdd && s.Status == SliceFunded {
				continue
			}
			if kind == KindAdd && s.Status == SliceRolledOver {
				// Its shortfall already moved onto the slices ahead.
				continue
			}
			if kind == KindDeduct && s.Funded <= 0 {
				continue
			}
			meta := p.Targets[s.ID]
			out = append(out, PickTarget{
				TargetID: s.ID, BillID: p.BillID, Name: meta.Name, AccountID: meta.AccountID,
				SliceNumber: s.Number, SliceCount: len(v.Slices),
				DueOn: s.DueOn, DaysLeft: s.DaysLeft,
				Goal: s.Goal, Credited: s.Credited, Remaining: s.Remaining, Status: s.Status,
				ThisWeek:   s.Status == SliceLate || s.DueOn <= end,
				Deductible: maxCents(s.Funded, 0),
				Dollars: CardDollars{
					Goal: RoundUpDollars(s.Goal), Saved: SavedDollars(s.Credited, s.Goal),
					Remaining: RoundUpDollars(s.Remaining),
				},
			})
			if kind == KindAdd {
				break
			}
		}
	}
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].DueOn != out[j].DueOn {
			return out[i].DueOn < out[j].DueOn
		}
		return out[i].Name < out[j].Name
	})
	return out
}

// Suggestion is a proposed split. Left is what couldn't be placed (every
// offered target is full, or every deductible target is empty).
type Suggestion struct {
	Allocations []Allocation `json:"allocations"`
	Left        Cents        `json:"left_cents"`
}

// Suggest proposes how to split an amount (signed off by Valmé, Phase 4):
//
//   - Add funds: this week's targets first, then soonest due; each gets
//     only what it still needs.
//   - Deduct: the reverse. Due last first; this week's targets and funded
//     targets go last. Each gives at most what it holds.
//
// rows is the picker list for that kind, already filtered (for example by
// account).
func Suggest(rows []PickTarget, kind EntryKind, amount Cents) Suggestion {
	order := append([]PickTarget(nil), rows...)
	switch kind {
	case KindAdd:
		sort.SliceStable(order, func(i, j int) bool {
			if order[i].ThisWeek != order[j].ThisWeek {
				return order[i].ThisWeek
			}
			return order[i].DueOn < order[j].DueOn
		})
	case KindDeduct:
		last := func(r PickTarget) bool { return r.ThisWeek || r.Status == SliceFunded }
		sort.SliceStable(order, func(i, j int) bool {
			if last(order[i]) != last(order[j]) {
				return !last(order[i])
			}
			return order[i].DueOn > order[j].DueOn
		})
	}
	s := Suggestion{Allocations: []Allocation{}, Left: maxCents(amount, 0)}
	for _, r := range order {
		if s.Left == 0 {
			break
		}
		room := r.Remaining
		if kind == KindDeduct {
			room = r.Deductible
		}
		take := minCents(room, s.Left)
		if take <= 0 {
			continue
		}
		s.Allocations = append(s.Allocations, Allocation{TargetID: r.TargetID, Amount: take})
		s.Left -= take
	}
	return s
}

// ApplyEntry returns a copy of plans with an entry's allocations applied
// (added, or taken out for a deduct). Plans themselves aren't changed.
func ApplyEntry(plans []HomePlan, kind EntryKind, lines []Allocation) []HomePlan {
	sign := Cents(1)
	if kind == KindDeduct {
		sign = -1
	}
	by := make(map[string]Cents, len(lines))
	for _, l := range lines {
		by[l.TargetID] += l.Amount
	}
	out := make([]HomePlan, len(plans))
	for i, p := range plans {
		out[i] = p
		out[i].Plan.Slices = append([]SliceInput(nil), p.Plan.Slices...)
		for j := range out[i].Plan.Slices {
			if a, ok := by[out[i].Plan.Slices[j].ID]; ok {
				out[i].Plan.Slices[j].Funded += sign * a
			}
		}
	}
	return out
}

// TargetState is one target's numbers before or after an entry.
type TargetState struct {
	Goal      Cents       `json:"goal_cents"`
	Credited  Cents       `json:"credited_cents"`
	Remaining Cents       `json:"remaining_cents"`
	Status    SliceStatus `json:"status"`
	Dollars   CardDollars `json:"dollars"`
}

func stateOf(s SliceView) TargetState {
	return TargetState{
		Goal: s.Goal, Credited: s.Credited, Remaining: s.Remaining, Status: s.Status,
		Dollars: CardDollars{Goal: RoundUpDollars(s.Goal), Saved: SavedDollars(s.Credited, s.Goal), Remaining: RoundUpDollars(s.Remaining)},
	}
}

// CatchUpSlice is a later slice's goal now and if the deducted slice's day
// passes without a top-up.
type CatchUpSlice struct {
	TargetID     string `json:"target_id"`
	SliceNumber  int    `json:"slice_number"`
	GoalNow      Cents  `json:"goal_cents"`
	GoalIfMissed Cents  `json:"goal_if_missed_cents"`
	Dollars      struct {
		GoalNow      int64 `json:"goal"`
		GoalIfMissed int64 `json:"goal_if_missed"`
	} `json:"dollars"`
}

// PreviewTarget is one target an entry touches.
type PreviewTarget struct {
	TargetID    string      `json:"target_id"`
	BillID      string      `json:"bill_id,omitempty"`
	Name        string      `json:"name"`
	AccountID   string      `json:"account_id"`
	SliceNumber int         `json:"slice_number"`
	SliceCount  int         `json:"slice_count"`
	DueOn       Date        `json:"due_on"`
	DaysLeft    int         `json:"days_left"`
	Change      Cents       `json:"change_cents"` // positive for add, negative for deduct
	Before      TargetState `json:"before"`
	After       TargetState `json:"after"`
	PlanPace    struct {
		Before Pace `json:"before"`
		After  Pace `json:"after"`
	} `json:"plan_pace"`
	// CatchUp is set on a deduct from a split-bill slice that won't be
	// funded anymore and isn't the last one: how the later slices' goals
	// grow if its day passes without a top-up.
	CatchUp []CatchUpSlice `json:"catch_up,omitempty"`
}

// WeekState is the gauge totals before or after an entry.
type WeekState struct {
	Needed    Cents       `json:"needed_cents"`
	Made      Cents       `json:"made_cents"`
	AllFunded bool        `json:"all_funded"`
	Dollars   WeekDollars `json:"dollars"`
}

// EntryPreview is what an add or deduct would change, without saving it.
type EntryPreview struct {
	Kind    EntryKind       `json:"kind"`
	Amount  Cents           `json:"amount_cents"`
	Targets []PreviewTarget `json:"targets"`
	Week    struct {
		Before WeekState `json:"before"`
		After  WeekState `json:"after"`
	} `json:"week"`
	// Pace is Home's month pace. Both numbers cover the same months, so they
	// can be compared: through PaceThrough ("2027-02"), the later of the two
	// Home would show. Empty when nothing needs money either way.
	Pace struct {
		Before Pace `json:"before"`
		After  Pace `json:"after"`
	} `json:"pace"`
	PaceThrough string `json:"pace_through,omitempty"`
	// AccountID is set when every target shares one account (a deduct is
	// then "spent from" that account).
	AccountID string `json:"account_id,omitempty"`
}

func weekState(h Home) WeekState {
	return WeekState{Needed: h.Week.Needed, Made: h.Week.Made, AllFunded: h.AllFunded, Dollars: h.Week.Dollars}
}

// PreviewEntry shows what an entry would change. Lines must already be
// valid (ValidateAllocations, and CheckDeduct for a deduct); targets not
// found in plans are skipped.
func PreviewEntry(in HomeInput, kind EntryKind, amount Cents, lines []Allocation) EntryPreview {
	plans, today := in.Plans, in.Today
	after := ApplyEntry(plans, kind, lines)
	hb := BuildHome(in)
	in.Plans = after
	ha := BuildHome(in)

	out := EntryPreview{Kind: kind, Amount: amount, Targets: []PreviewTarget{}}
	out.Week.Before, out.Week.After = weekState(hb), weekState(ha)
	out.Pace.Before, out.Pace.After = hb.Pace, ha.Pace
	out.setPace(plans, after, in.PickedMonth, today)

	sign := Cents(1)
	if kind == KindDeduct {
		sign = -1
	}
	accounts := map[string]bool{}
	for _, l := range lines {
		for pi, p := range plans {
			meta, ok := p.Targets[l.TargetID]
			if !ok {
				continue
			}
			vb := Resolve(p.Plan, today)
			va := Resolve(after[pi].Plan, today)
			i := sliceIndex(vb, l.TargetID)
			if i < 0 {
				break
			}
			sb, sa := vb.Slices[i], va.Slices[i]
			pt := PreviewTarget{
				TargetID: l.TargetID, BillID: p.BillID, Name: meta.Name, AccountID: meta.AccountID,
				SliceNumber: sb.Number, SliceCount: len(vb.Slices), DueOn: sb.DueOn, DaysLeft: sb.DaysLeft,
				Change: sign * l.Amount, Before: stateOf(sb), After: stateOf(sa),
			}
			pt.PlanPace.Before, pt.PlanPace.After = vb.Pace, va.Pace
			if kind == KindDeduct && sa.Status != SliceFunded && i < len(va.Slices)-1 && sa.DueOn >= today {
				// If the slice's day passes without a top-up, catch-up
				// spreads its gap over the slices still ahead.
				vm := Resolve(after[pi].Plan, sa.DueOn.AddDays(1))
				for k := i + 1; k < len(va.Slices); k++ {
					c := CatchUpSlice{
						TargetID: va.Slices[k].ID, SliceNumber: va.Slices[k].Number,
						GoalNow: va.Slices[k].Goal, GoalIfMissed: vm.Slices[k].Goal,
					}
					c.Dollars.GoalNow = RoundUpDollars(c.GoalNow)
					c.Dollars.GoalIfMissed = RoundUpDollars(c.GoalIfMissed)
					pt.CatchUp = append(pt.CatchUp, c)
				}
			}
			accounts[meta.AccountID] = true
			out.Targets = append(out.Targets, pt)
			break
		}
	}
	if len(accounts) == 1 {
		for a := range accounts {
			out.AccountID = a
		}
	}
	return out
}

// setPace puts the month pace before and after on the same months.
func (e *EntryPreview) setPace(before, after []HomePlan, picked, today Date) {
	db, da := duesOf(before, today), duesOf(after, today)
	mb, okb := paceMonth(db, picked, today)
	ma, oka := paceMonth(da, picked, today)
	e.Pace.Before.NeededPerDay, e.Pace.After.NeededPerDay = 0, 0
	month := max(mb, ma)
	// A picked month that's covered before and after has no pace to compare.
	if (okb || oka) && len(through(db, month))+len(through(da, month)) > 0 {
		e.PaceThrough = monthKey(month)
		e.Pace.Before.NeededPerDay = steadyPace(through(db, month), today)
		e.Pace.After.NeededPerDay = steadyPace(through(da, month), today)
	}
	e.Pace.Before, e.Pace.After = e.Pace.Before.withDollars(), e.Pace.After.withDollars()
}

func sliceIndex(v PlanView, id string) int {
	for i, s := range v.Slices {
		if s.ID == id {
			return i
		}
	}
	return -1
}
