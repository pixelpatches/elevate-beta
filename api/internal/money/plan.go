package money

import "sort"

// SliceInput is the stored state of one target in a plan: what the
// database knows before any rule runs.
type SliceInput struct {
	ID     string
	Number int   // 1-based position in the plan
	DueOn  Date  // a target's due date is required
	Goal   Cents // goal as planned when the target was created
	Funded Cents // sum of live (not voided) allocations to this target
}

// PlanInput is one occurrence of a bill with its targets. A standalone goal
// (a target with no bill) is a plan with one slice whose Total is its goal.
type PlanInput struct {
	Total    Cents // bill amount for this occurrence
	StartsOn Date  // when saving for it started; pace counts from here
	Slices   []SliceInput
}

// SliceStatus is where a slice stands today.
type SliceStatus string

const (
	// SliceFunded: credited money covers the slice's goal.
	SliceFunded SliceStatus = "funded"
	// SliceOpen: due today or later and not yet covered.
	SliceOpen SliceStatus = "open"
	// SliceRolledOver: an earlier slice whose day passed before it was
	// covered. Its shortfall moved onto the slices still ahead (catch-up),
	// so the UI never shows a "missed" card for it.
	SliceRolledOver SliceStatus = "rolled_over"
	// SliceLate: the final slice's day passed and money is still missing.
	// The full remainder stays on it (shown in amber).
	SliceLate SliceStatus = "late"
)

// SliceView is a slice after the rules ran.
type SliceView struct {
	ID           string      `json:"id"`
	Number       int         `json:"slice_number"`
	DueOn        Date        `json:"due_on"`
	DaysLeft     int         `json:"days_left"` // negative once late
	OriginalGoal Cents       `json:"original_goal_cents"`
	Goal         Cents       `json:"goal_cents"`       // after catch-up
	Funded       Cents       `json:"funded_cents"`     // allocated straight to this target
	CarriedIn    Cents       `json:"carried_in_cents"` // surplus rolled in from other slices
	Credited     Cents       `json:"credited_cents"`   // counts toward Goal: min(Goal, Funded+CarriedIn)
	Remaining    Cents       `json:"remaining_cents"`
	Status       SliceStatus `json:"status"`
}

// Standing summarizes a whole plan against its schedule.
type Standing string

const (
	StandingFunded  Standing = "funded"
	StandingAhead   Standing = "ahead"
	StandingOnTrack Standing = "on_track"
	StandingBehind  Standing = "behind"
)

// PlanView is a plan after the rules ran.
type PlanView struct {
	Total     Cents `json:"total_cents"`
	Funded    Cents `json:"funded_cents"`
	Remaining Cents `json:"remaining_cents"`
	// Surplus is money beyond the whole bill. On a recurring bill it rolls
	// to the next cycle by default.
	Surplus  Cents       `json:"surplus_cents"`
	StartsOn Date        `json:"starts_on"`
	FinalDue Date        `json:"final_due_on"`
	Slices   []SliceView `json:"slices"`
	// Current is the index of the first slice due today or later, or -1
	// when every slice's day has passed.
	Current  int      `json:"current_index"`
	Standing Standing `json:"standing"`
	// Ahead is money beyond everything due through the current slice
	// ("+$X ahead"). Behind is how far funding trails the slices whose days
	// already passed; catch-up spreads it over the slices left.
	Ahead  Cents `json:"ahead_cents"`
	Behind Cents `json:"behind_cents"`
	// WeeksEarly counts slices after the current one that are already
	// covered ("On track to finish 1 week early").
	WeeksEarly int  `json:"weeks_early"`
	Pace       Pace `json:"pace"`
}

// Resolve applies the slice rules to a plan as of today:
//
//   - Surplus rolls forward: money beyond a slice's goal counts toward the
//     next slice. Money left after the last slice first fills earlier open
//     slices that are still short, and only then becomes bill surplus.
//   - Catch-up: when a slice's day passes before it is covered, the
//     shortfall spreads evenly over the slices still ahead, on top of their
//     planned goals, so an uneven plan keeps its shape. The division rounds
//     down and the last slice takes whatever is left,
//     so leftover cents land on the last slice and goals always add up to
//     the bill total exactly.
//   - If the final slice's day passes with money missing, the full
//     remainder stays on it and it is late.
func Resolve(in PlanInput, today Date) PlanView {
	slices := append([]SliceInput(nil), in.Slices...)
	sort.SliceStable(slices, func(i, j int) bool {
		if slices[i].DueOn != slices[j].DueOn {
			return slices[i].DueOn < slices[j].DueOn
		}
		return slices[i].Number < slices[j].Number
	})

	v := PlanView{Total: in.Total, StartsOn: in.StartsOn, Current: -1}
	if len(slices) == 0 {
		return v
	}
	last := len(slices) - 1
	v.FinalDue = slices[last].DueOn
	v.Slices = make([]SliceView, len(slices))

	remainingGoal := in.Total
	var carry, expectedByNow, planned Cents
	for _, s := range slices {
		planned += s.Goal
	}
	for i, s := range slices {
		v.Funded += s.Funded
		sv := SliceView{
			ID: s.ID, Number: s.Number, DueOn: s.DueOn,
			DaysLeft:     today.DaysUntil(s.DueOn),
			OriginalGoal: s.Goal, Funded: s.Funded, CarriedIn: carry,
		}
		past := s.DueOn < today
		switch {
		case i == last:
			sv.Goal = maxCents(remainingGoal, 0)
		case past:
			sv.Goal = minCents(s.Goal, maxCents(remainingGoal, 0))
		default:
			// planned is what the slices from here on were planned to take.
			short := maxCents(remainingGoal-planned, 0)
			sv.Goal = minCents(s.Goal+short/Cents(last-i+1), maxCents(remainingGoal, 0))
		}
		planned -= s.Goal
		if past {
			expectedByNow += s.Goal
		} else if v.Current < 0 {
			v.Current = i
		}

		available := s.Funded + carry
		sv.Credited = minCents(maxCents(available, 0), sv.Goal)
		carry = available - sv.Credited
		if past && i != last {
			// Only what the slice actually got leaves the pot; the
			// shortfall stays in remainingGoal for the slices ahead.
			remainingGoal -= sv.Credited
		} else {
			remainingGoal -= sv.Goal
		}
		v.Slices[i] = sv
	}

	// Money left after the last slice fills open slices that are still
	// short (for example when someone funded a later slice first).
	for i := range v.Slices {
		if carry <= 0 {
			break
		}
		sv := &v.Slices[i]
		if sv.DueOn < today && i != last {
			continue
		}
		gap := sv.Goal - sv.Credited
		if gap <= 0 {
			continue
		}
		take := minCents(gap, carry)
		sv.Credited += take
		sv.CarriedIn += take
		carry -= take
	}
	if carry > 0 {
		v.Surplus = carry
	}

	var credited Cents
	for i := range v.Slices {
		sv := &v.Slices[i]
		sv.Remaining = sv.Goal - sv.Credited
		credited += sv.Credited
		switch {
		case sv.Remaining == 0:
			sv.Status = SliceFunded
		case sv.DueOn >= today:
			sv.Status = SliceOpen
		case i == last:
			sv.Status = SliceLate
		default:
			sv.Status = SliceRolledOver
		}
	}
	v.Remaining = maxCents(in.Total-credited, 0)

	v.Behind = maxCents(expectedByNow-v.Funded, 0)
	if v.Current >= 0 {
		var later Cents
		for i := v.Current + 1; i <= last; i++ {
			later += v.Slices[i].Goal
			if v.Slices[i].Status == SliceFunded && v.Slices[i].Goal > 0 {
				v.WeeksEarly++
			}
		}
		v.Ahead = maxCents(v.Funded-(in.Total-later), 0)
	}
	switch {
	case v.Remaining == 0:
		v.Standing = StandingFunded
	case v.Behind > 0 || (v.Current < 0):
		v.Standing = StandingBehind
	case v.Ahead > 0:
		v.Standing = StandingAhead
	default:
		v.Standing = StandingOnTrack
	}
	v.Pace = PlanPace(v, today)
	return v
}
