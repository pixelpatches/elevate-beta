package money

import "errors"

// SliceSpec is one planned weekly slice of a bill: the target that gets
// created for it.
type SliceSpec struct {
	Number int   `json:"slice_number"` // 1-based, earliest first
	DueOn  Date  `json:"due_on"`
	Goal   Cents `json:"goal_cents"`
}

// Errors returned by Split.
var (
	ErrAmountNotPositive = errors.New("amount must be more than $0")
	ErrDueInPast         = errors.New("due date can't be in the past")
)

// Split plans the targets for one occurrence of a bill.
//
// Rules (decided by Valmé):
//   - A bill at or under the threshold is one target due on the bill's due date.
//   - A larger bill splits into EVEN WEEKLY slices counting back from the due
//     date: one slice due on the due date, one a week earlier, and so on, for
//     every weekly due date from today onward. A slice is due on the bill's
//     due weekday.
//   - Leftover cents from the even split go on the last slice.
//   - With less than a week of runway the bill is a single slice (the
//     short-runway case gets an amber heads-up in the UI).
func Split(amount Cents, due, today Date, threshold Cents) ([]SliceSpec, error) {
	if amount <= 0 {
		return nil, ErrAmountNotPositive
	}
	if due < today {
		return nil, ErrDueInPast
	}
	if threshold <= 0 {
		threshold = DefaultSplitThreshold
	}
	n := 1
	if amount > threshold {
		n = today.DaysUntil(due)/7 + 1
	}
	// Never make a slice smaller than one cent.
	if Cents(n) > amount {
		n = int(amount)
	}
	each := amount / Cents(n)
	out := make([]SliceSpec, n)
	for i := range n {
		out[i] = SliceSpec{
			Number: i + 1,
			DueOn:  due.AddDays(-7 * (n - 1 - i)),
			Goal:   each,
		}
	}
	out[n-1].Goal += amount - each*Cents(n)
	return out, nil
}

// HeadStart is a quick pick on the "Already set aside?" sheet: the amount
// that covers the first Slices slices of a split bill.
type HeadStart struct {
	Slices int   `json:"slices"`
	Cents  Cents `json:"cents"`
}

// HeadStarts lists the quick picks for a split bill: one per slice count
// short of the whole bill ("1 slice · $786", "2 slices · $1,572"). Each
// amount is the slices' goals added up and rounded UP to whole dollars, so
// picking it really covers those slices; it never goes past the bill's total.
// A single-target bill has no picks.
func HeadStarts(specs []SliceSpec) []HeadStart {
	if len(specs) < 2 {
		return []HeadStart{}
	}
	var total Cents
	for _, s := range specs {
		total += s.Goal
	}
	picks := make([]HeadStart, 0, len(specs)-1)
	var sum Cents
	for i, s := range specs[:len(specs)-1] {
		sum += s.Goal
		picks = append(picks, HeadStart{Slices: i + 1, Cents: minCents(Cents(RoundUpDollars(sum))*100, total)})
	}
	return picks
}
