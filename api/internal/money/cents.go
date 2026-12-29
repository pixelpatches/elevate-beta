package money

// Cents is an amount of money in integer cents. Never use floats for money.
type Cents int64

// DefaultSplitThreshold is the household default: bills at or under $400 are
// one target, larger bills split into weekly slices.
const DefaultSplitThreshold Cents = 40000

// Dollars rounds an amount for the dashboard, where only whole dollars show.
// Exact cents appear only on target details, and "done" is always judged on
// exact cents, never on these rounded values.
type Dollars struct {
	// Goals, remaining amounts and pace round UP, so the app never shows a
	// number that looks done when a few cents are still missing.
	Up int64 `json:"up"`
	// Saved amounts round DOWN for the same reason.
	Down int64 `json:"down"`
}

// RoundUpDollars rounds c up to whole dollars (targets, remaining, pace).
func RoundUpDollars(c Cents) int64 {
	if c <= 0 {
		return -((-int64(c)) / 100)
	}
	return (int64(c) + 99) / 100
}

// RoundDownDollars rounds c down to whole dollars (amounts saved).
func RoundDownDollars(c Cents) int64 {
	if c >= 0 {
		return int64(c) / 100
	}
	return -((-int64(c) + 99) / 100)
}

// SavedDollars is a saved amount next to its goal in whole dollars: rounded
// down, except once the exact cents reach the goal. Then it matches the
// rounded-up goal, so a funded target never reads "$193 / $194".
func SavedDollars(saved, goal Cents) int64 {
	if saved >= goal {
		return RoundUpDollars(goal)
	}
	return RoundDownDollars(saved)
}

func minCents(a, b Cents) Cents {
	if a < b {
		return a
	}
	return b
}

func maxCents(a, b Cents) Cents {
	if a > b {
		return a
	}
	return b
}

// ceilDiv divides a non-negative amount by n > 0, rounding up.
func ceilDiv(c Cents, n int) Cents {
	if c <= 0 {
		return 0
	}
	return (c + Cents(n) - 1) / Cents(n)
}
