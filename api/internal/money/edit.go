package money

import (
	"cmp"
	"slices"
)

// Editing a saved target: the whole bill (EditPlan) or one slice of a split
// bill (EditSlice). Both work out new planned goals and dates; nothing is
// saved here, and money already saved is never lost.

// PlanEdit is a bill's slices after its amount or due date changed.
type PlanEdit struct {
	Slices []SliceSpec
	// Refill: the slices changed places, so what's saved goes to the first
	// one and rolls forward from there. Otherwise it stays where it is.
	Refill bool
}

// EditPlan re-plans a bill for a new amount or due date.
//
//   - Same amount and date: nothing moves, custom slices included.
//   - New amount, still split: the dates stay. Slices whose day passed keep
//     their goal; the rest is split evenly over the slices ahead.
//   - The amount crosses the split threshold, or the due date changes: a
//     fresh Split as of today.
func EditPlan(in PlanInput, amount Cents, due, today Date, threshold Cents) (PlanEdit, error) {
	if amount <= 0 {
		return PlanEdit{}, ErrAmountNotPositive
	}
	if threshold <= 0 {
		threshold = DefaultSplitThreshold
	}
	old := byDate(in.Slices)
	last := len(old) - 1
	sameDue := last >= 0 && old[last].DueOn == due
	switch {
	case sameDue && amount == in.Total:
		return PlanEdit{Slices: specsOf(old)}, nil
	case sameDue && len(old) > 1 && amount > threshold:
		return PlanEdit{Slices: resplit(old, amount, today)}, nil
	case sameDue && (due < today || amount <= threshold):
		// One target, also for a late bill that can't be split anymore.
		return PlanEdit{Slices: []SliceSpec{{Number: 1, DueOn: due, Goal: amount}}, Refill: true}, nil
	}
	specs, err := Split(amount, due, today, threshold)
	return PlanEdit{Slices: specs, Refill: true}, err
}

// resplit spreads a new amount over a split bill's own dates.
func resplit(old []SliceInput, amount Cents, today Date) []SliceSpec {
	out := specsOf(old)
	from, kept := 0, Cents(0)
	for from < len(out)-1 && out[from].DueOn < today {
		kept += out[from].Goal
		from++
	}
	if amount-kept < Cents(len(out)-from) {
		from, kept = 0, 0 // the passed slices alone are more than the bill now
	}
	n := Cents(len(out) - from)
	each := (amount - kept) / n
	for i := from; i < len(out); i++ {
		out[i].Goal = each
	}
	out[len(out)-1].Goal += amount - kept - each*n
	return out
}

func byDate(in []SliceInput) []SliceInput {
	return slices.SortedStableFunc(slices.Values(in), func(a, b SliceInput) int {
		return cmp.Or(cmp.Compare(a.DueOn, b.DueOn), cmp.Compare(a.Number, b.Number))
	})
}

func specsOf(in []SliceInput) []SliceSpec {
	out := make([]SliceSpec, len(in))
	for i, s := range in {
		out[i] = SliceSpec{Number: s.Number, DueOn: s.DueOn, Goal: s.Goal}
	}
	return out
}

// Applied is the plan with an edit's goals and dates and the money where it
// ends up. Slices keep their targets in order; new ones have no ID yet.
func (e PlanEdit) Applied(in PlanInput) PlanInput {
	old := byDate(in.Slices)
	out := PlanInput{StartsOn: in.StartsOn}
	var saved Cents
	for _, s := range old {
		saved += s.Funded
	}
	for i, sp := range e.Slices {
		s := SliceInput{Number: sp.Number, DueOn: sp.DueOn, Goal: sp.Goal}
		if i < len(old) {
			s.ID = old[i].ID
			if !e.Refill {
				s.Funded = old[i].Funded
			}
		}
		if e.Refill && i == 0 {
			s.Funded = saved
		}
		out.Total += sp.Goal
		out.Slices = append(out.Slices, s)
	}
	return out
}

// SliceBlock says why a slice can't be set to an amount.
type SliceBlock string

const (
	// SliceSame: that's what it is already.
	SliceSame SliceBlock = "same"
	// SlicePassed: its day passed, so its shortfall is already on the others.
	SlicePassed SliceBlock = "passed"
	// SliceLastShrinks: no slice after the last one can take the rest.
	SliceLastShrinks SliceBlock = "last_shrinks"
	// SliceBelowSaved: less than what's saved on it.
	SliceBelowSaved SliceBlock = "below_saved"
	// SliceTooBig: the other slices can't give that much.
	SliceTooBig SliceBlock = "too_big"
)

// SliceEdit is one slice of a split bill set to a new amount.
type SliceEdit struct {
	Slices []SliceSpec
	// Block is empty when it can be saved. Slices are unchanged otherwise.
	Block SliceBlock
	// Min and Max are the amounts this slice can have.
	Min, Max Cents
	// Others are the numbers of the slices that make up the difference.
	Others []int
}

// EditSlice changes one slice's amount and nothing else about the bill: its
// total and dates stay. The difference is spread evenly over the later
// slices. The last slice has none, so it can only grow, which comes off the
// earlier slices that aren't funded. No slice goes below what counts toward
// it already. goal is compared with the goal people see, catch-up included.
func EditSlice(in PlanInput, id string, goal Cents, today Date) SliceEdit {
	old := byDate(in.Slices)
	v := Resolve(in, today)
	e := SliceEdit{Slices: specsOf(old), Others: []int{}}
	k := sliceIndex(v, id)
	if k < 0 {
		e.Block = SlicePassed
		return e
	}
	last := len(old) - 1
	now := v.Slices[k].Goal
	e.Min, e.Max = now, now
	if v.Slices[k].DueOn < today {
		e.Block = SlicePassed
		return e
	}
	// A slice's planned goal has to stay above $0 as well; catch-up is the
	// part of the goal that isn't planned.
	floor := func(i int) Cents {
		s := v.Slices[i]
		return maxCents(s.Credited, s.Goal-old[i].Goal+1)
	}
	var others []int
	var room Cents
	for i, s := range v.Slices {
		later := k != last && i > k
		earlier := k == last && i < last && s.DueOn >= today && s.Status != SliceFunded
		if later || earlier {
			others = append(others, i)
			room += maxCents(s.Goal-floor(i), 0)
		}
	}
	e.Max = now + room
	if k != last {
		e.Min = minCents(floor(k), now)
	}
	switch {
	case goal == now:
		e.Block = SliceSame
	case goal < now && k == last:
		e.Block = SliceLastShrinks
	case goal < e.Min:
		e.Block = SliceBelowSaved
	case goal > e.Max:
		e.Block = SliceTooBig
	}
	if e.Block != "" {
		return e
	}

	e.Slices[k].Goal += goal - now
	if give := now - goal; give > 0 {
		each := give / Cents(len(others))
		for _, i := range others {
			e.Slices[i].Goal += each
		}
		e.Slices[others[len(others)-1]].Goal += give - each*Cents(len(others))
	} else {
		left := map[int]Cents{}
		for _, i := range others {
			left[i] = maxCents(v.Slices[i].Goal-floor(i), 0)
		}
		takeEvenly(e.Slices, others, left, -give)
	}
	for _, i := range others {
		if e.Slices[i].Goal != old[i].Goal {
			e.Others = append(e.Others, old[i].Number)
		}
	}
	return e
}

// takeEvenly takes need off these slices in equal parts. A slice that has
// nothing left to give drops out and the rest share its part; leftover cents
// come off the last ones. left has to add up to need or more.
func takeEvenly(out []SliceSpec, from []int, left map[int]Cents, need Cents) {
	for need > 0 {
		from = slices.DeleteFunc(slices.Clone(from), func(i int) bool { return left[i] == 0 })
		if len(from) == 0 {
			return
		}
		each := need / Cents(len(from))
		for _, i := range slices.Backward(from) {
			part := minCents(minCents(maxCents(each, 1), left[i]), need)
			out[i].Goal -= part
			left[i] -= part
			need -= part
		}
	}
}
