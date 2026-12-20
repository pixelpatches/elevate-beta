package money

// Pace compares what is needed per day to hit due dates with what has
// actually been saved per day. The two are shown side by side.
type Pace struct {
	// NeededPerDay is what still has to be saved each day, from today
	// through each due date, to cover what's left (rounded up to the cent).
	NeededPerDay Cents `json:"needed_per_day_cents"`
	// ActualPerDay is net money saved per day since saving started. Money
	// set aside at setup ("Starting amount") counts, and so do deducts,
	// which lower it.
	ActualPerDay Cents `json:"actual_per_day_cents"`
	Since        Date  `json:"since"`
	Days         int   `json:"days"` // days counted for ActualPerDay, today included
	// Dollars are the whole-dollar numbers for display ("$86/day"):
	// needed rounds up, actual rounds down, like goals and saved amounts.
	Dollars PaceDollars `json:"dollars"`
}

// PaceDollars is a pace in whole dollars per day.
type PaceDollars struct {
	NeededPerDay int64 `json:"needed_per_day"`
	ActualPerDay int64 `json:"actual_per_day"`
}

func (p Pace) withDollars() Pace {
	p.Dollars = PaceDollars{NeededPerDay: RoundUpDollars(p.NeededPerDay), ActualPerDay: RoundDownDollars(p.ActualPerDay)}
	return p
}

// neededPerDay spreads remaining over the days from today through due,
// today included. Once due has passed, the whole remainder is needed now.
func neededPerDay(remaining Cents, due, today Date) Cents {
	if remaining <= 0 {
		return 0
	}
	days := today.DaysUntil(due) + 1
	if days < 1 {
		days = 1
	}
	return ceilDiv(remaining, days)
}

// actualPerDay divides net saved money by the days since start, today
// included, so the first day counts as one day.
func actualPerDay(saved Cents, since, today Date) (Cents, int) {
	days := since.DaysUntil(today) + 1
	if days < 1 {
		days = 1
	}
	if saved <= 0 {
		return 0, days
	}
	return saved / Cents(days), days
}

// PlanPace is the per-target pace shown on target details. It covers the
// whole bill (all of its slices), measured since the bill started.
func PlanPace(v PlanView, today Date) Pace {
	actual, days := actualPerDay(v.Funded, v.StartsOn, today)
	return Pace{
		NeededPerDay: neededPerDay(v.Remaining, v.FinalDue, today),
		ActualPerDay: actual,
		Since:        v.StartsOn,
		Days:         days,
	}.withDollars()
}

// OverallPace is the all-targets pace on Home. Needed adds up each active
// plan's own needed pace, so every due date is respected. Actual counts all
// money saved toward active plans since the oldest of them started.
func OverallPace(plans []PlanView, today Date) Pace {
	var p Pace
	var saved Cents
	first := true
	for _, v := range plans {
		p.NeededPerDay += v.Pace.NeededPerDay
		saved += v.Funded
		if first || v.StartsOn < p.Since {
			p.Since = v.StartsOn
			first = false
		}
	}
	if first {
		p.Since = today
	}
	p.ActualPerDay, p.Days = actualPerDay(saved, p.Since, today)
	return p.withDollars()
}
