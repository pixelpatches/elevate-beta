package money

import (
	"errors"
	"fmt"
)

// Allocation is one line of a money entry: how much goes to (or comes out
// of) one target. Amounts in requests are always positive; the entry kind
// decides the sign.
type Allocation struct {
	TargetID string `json:"target_id"`
	Amount   Cents  `json:"amount_cents"`
}

// Ledger errors. Each message is written to be shown as is.
var (
	ErrNoAllocations     = errors.New("pick at least one target")
	ErrDuplicateTarget   = errors.New("each target can appear only once")
	ErrAllocationNotPos  = errors.New("each target's amount must be more than $0")
	ErrNotFullyAllocated = errors.New("every dollar needs a target: the amounts must add up to the total")
)

// ValidateAllocations checks an add or deduct request: a positive total,
// at least one target, no target twice, positive amounts, and lines that
// add up to the total exactly (there's no unallocated pool).
func ValidateAllocations(total Cents, lines []Allocation) error {
	if total <= 0 {
		return ErrAmountNotPositive
	}
	if len(lines) == 0 {
		return ErrNoAllocations
	}
	seen := make(map[string]bool, len(lines))
	var sum Cents
	for _, l := range lines {
		if l.Amount <= 0 {
			return ErrAllocationNotPos
		}
		if seen[l.TargetID] {
			return ErrDuplicateTarget
		}
		seen[l.TargetID] = true
		sum += l.Amount
	}
	if sum != total {
		return ErrNotFullyAllocated
	}
	return nil
}

// OverdrawError says a deduct would take more from a target than it holds.
type OverdrawError struct {
	TargetID  string
	Requested Cents
	Available Cents
}

func (e *OverdrawError) Error() string {
	return fmt.Sprintf("can't deduct $%d.%02d from a target holding $%d.%02d",
		e.Requested/100, e.Requested%100, e.Available/100, e.Available%100)
}

// CheckDeduct makes sure no line takes more than its target holds right
// now (funded is each target's current live total). Whether a deduct may
// spill over to other targets is an open Phase 4 question; until then it
// is refused.
func CheckDeduct(lines []Allocation, funded map[string]Cents) error {
	for _, l := range lines {
		if have := funded[l.TargetID]; l.Amount > have {
			return &OverdrawError{TargetID: l.TargetID, Requested: l.Amount, Available: maxCents(have, 0)}
		}
	}
	return nil
}
