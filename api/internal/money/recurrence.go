package money

import "fmt"

// Recurrence says how often a bill repeats. A nil *Recurrence is a one-time
// bill. Quarterly is Unit "month" with Every 3.
type Recurrence struct {
	Unit  string `json:"unit"`  // "week", "month" or "year"
	Every int    `json:"every"` // 1..52
}

// Validate checks the unit and interval.
func (r Recurrence) Validate() error {
	switch r.Unit {
	case "week", "month", "year":
	default:
		return fmt.Errorf("repeat unit %q: want week, month or year", r.Unit)
	}
	if r.Every < 1 || r.Every > 52 {
		return fmt.Errorf("repeat every %d: want 1 to 52", r.Every)
	}
	return nil
}

// Nth returns the due date of occurrence n of a bill first due on first
// (n = 0 is the first occurrence itself). Monthly and yearly bills keep the first due date's day of month
// where it exists, and clamp to the month's last day where it doesn't, so a
// bill first due Jan 31 is due Feb 28, Mar 31, Apr 30 and so on.
func (r Recurrence) Nth(first Date, n int) Date {
	switch r.Unit {
	case "week":
		return first.AddDays(7 * r.Every * n)
	case "year":
		return first.AddMonths(12 * r.Every * n)
	default:
		return first.AddMonths(r.Every * n)
	}
}
