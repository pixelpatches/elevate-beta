package money

// Progress is one target's numbers on its details page: a single target or one
// slice of a split bill.
type Progress struct {
	Goal      Cents `json:"goal_cents"`
	Credited  Cents `json:"credited_cents"`
	Remaining Cents `json:"remaining_cents"`
	// CarriedIn is money that rolled in from other slices of the bill: it
	// counts here, and history shows it on the slice it was added to.
	CarriedIn Cents       `json:"carried_in_cents"`
	DueOn     Date        `json:"due_on"`
	DaysLeft  int         `json:"days_left"`
	Status    SliceStatus `json:"status"`
	// IdealToday is today's mark: where Credited would be if this were saved
	// evenly from its first day through its due day.
	IdealToday Cents `json:"ideal_today_cents"`
	// Standing compares Credited with today's mark, like Home's gauge.
	Standing WeekStanding    `json:"standing"`
	Pace     Pace            `json:"pace"`
	Dollars  ProgressDollars `json:"dollars"`
}

// ProgressDollars are whole-dollar labels.
type ProgressDollars struct {
	// ToTodaysMark is the distance to today's mark, never negative: "$7 to"
	// it rounds up, "$30 past" it rounds down. Standing says which.
	ToTodaysMark int64 `json:"to_todays_mark"`
}

func (p Progress) withStanding() Progress {
	gap := p.IdealToday - p.Credited
	p.Standing = weekStanding(gap)
	if gap >= 0 {
		p.Dollars.ToTodaysMark = RoundUpDollars(gap)
	} else {
		p.Dollars.ToTodaysMark = RoundDownDollars(-gap)
	}
	return p
}

// idealSaved is how much of goal would be saved by today if it were saved
// evenly from start through due, both days included.
func idealSaved(goal Cents, start, due, today Date) Cents {
	switch {
	case today >= due:
		return goal
	case today < start:
		return 0
	}
	return ceilDiv(goal*Cents(start.DaysUntil(today)+1), start.DaysUntil(due)+1)
}

// sliceStart is the first day of saving for slice i: the day after the slice
// before it is due, or the plan's first day.
func sliceStart(v PlanView, i int) Date {
	if i == 0 {
		return v.StartsOn
	}
	return max(v.StartsOn, v.Slices[i-1].DueOn.AddDays(1))
}

// SliceProgress is slice i on its own. A single target is a plan with one
// slice, so it's covered here too.
func SliceProgress(v PlanView, i int, today Date) Progress {
	s := v.Slices[i]
	start := sliceStart(v, i)
	since := start
	if since > today {
		// Money can land on a slice before its own week starts.
		since = v.StartsOn
	}
	actual, days := actualPerDay(s.Credited, since, today)
	return Progress{
		Goal: s.Goal, Credited: s.Credited, Remaining: s.Remaining, CarriedIn: s.CarriedIn,
		DueOn: s.DueOn, DaysLeft: s.DaysLeft, Status: s.Status,
		IdealToday: idealSaved(s.Goal, start, s.DueOn, today),
		Pace: Pace{
			NeededPerDay: neededPerDay(s.Remaining, s.DueOn, today),
			ActualPerDay: actual, Since: since, Days: days,
		}.withDollars(),
	}.withStanding()
}

// EntryLine is one entry's effect on one target: positive in, negative out.
type EntryLine struct {
	TargetID string
	Change   Cents
}

// EntryRecord is a saved, live entry.
type EntryRecord struct {
	ID       string
	Kind     EntryKind
	Starting bool // the "already set aside" amount from Setup
	Source   *string
	Note     *string
	On       Date
	Amount   Cents // the whole entry, across every target it touched
	// FromAdjustment: it assigned an account adjustment's gap.
	FromAdjustment bool
	// FromAccount names the account it took its money from (see PreviewCover).
	FromAccount *string
	Lines       []EntryLine
}

// HistoryRow is one entry in a target's history, or in its whole bill's.
type HistoryRow struct {
	EntryID  string    `json:"entry_id"`
	Kind     EntryKind `json:"kind"`
	Starting bool      `json:"starting"`
	Source   *string   `json:"source,omitempty"`
	Note     *string   `json:"note,omitempty"`
	On       Date      `json:"on"`
	// Amount is the whole entry; Change is its part on this bill.
	Amount Cents `json:"amount_cents"`
	Change Cents `json:"change_cents"`
	// SliceNumbers are the slices it touched, in order.
	SliceNumbers []int `json:"slice_numbers"`
	// FundedSlices are the slices this entry got to their goal, in order. Money
	// that rolls forward can fund a slice the entry didn't touch.
	FundedSlices []int `json:"funded_slices"`
	// FromAdjustment: it assigned an account adjustment's gap.
	FromAdjustment bool `json:"from_adjustment"`
	// FromAccount names the account the money came from.
	FromAccount *string `json:"from_account,omitempty"`
}

// History lists the entries on a plan newest first, across all its slices, and
// the day the slice sliceID got funded (nil while it isn't). entries are the
// plan's, oldest first.
func History(p HomePlan, sliceID string, entries []EntryRecord, today Date) ([]HistoryRow, *Date) {
	in := p.Plan
	in.Slices = append([]SliceInput(nil), p.Plan.Slices...)
	at := make(map[string]int, len(in.Slices))
	for i := range in.Slices {
		in.Slices[i].Funded = 0
		at[in.Slices[i].ID] = i
	}

	// Replay the entries to find the one that took each slice over the line. A
	// later deduct can take the win away again.
	fundedBy := make([]int, len(in.Slices))
	for j := range fundedBy {
		fundedBy[j] = -1
	}
	for i, e := range entries {
		for _, l := range e.Lines {
			if j, ok := at[l.TargetID]; ok {
				in.Slices[j].Funded += l.Change
			}
		}
		for j, s := range Resolve(in, today).Slices {
			switch {
			case s.Status != SliceFunded:
				fundedBy[j] = -1
			case fundedBy[j] < 0:
				fundedBy[j] = i
			}
		}
	}

	rows := []HistoryRow{}
	for i := len(entries) - 1; i >= 0; i-- {
		e := entries[i]
		r := HistoryRow{
			EntryID: e.ID, Kind: e.Kind, Starting: e.Starting, Source: e.Source, Note: e.Note,
			On: e.On, Amount: e.Amount, SliceNumbers: []int{}, FundedSlices: []int{},
			FromAdjustment: e.FromAdjustment, FromAccount: e.FromAccount,
		}
		for j, s := range in.Slices {
			if fundedBy[j] == i {
				r.FundedSlices = append(r.FundedSlices, s.Number)
			}
			touched := false
			for _, l := range e.Lines {
				if l.TargetID == s.ID {
					r.Change += l.Change
					touched = true
				}
			}
			if touched {
				r.SliceNumbers = append(r.SliceNumbers, s.Number)
			}
		}
		if len(r.SliceNumbers) > 0 {
			rows = append(rows, r)
		}
	}
	if j, ok := at[sliceID]; ok && fundedBy[j] >= 0 {
		on := entries[fundedBy[j]].On
		return rows, &on
	}
	return rows, nil
}

// Removal is what taking an entry back would change: the same preview as an
// entry the other way around. ok is false when it can't be removed, because
// some of its money was already deducted.
func Removal(in HomeInput, e EntryRecord) (EntryPreview, bool) {
	kind := KindDeduct
	if e.Kind == KindDeduct {
		kind = KindAdd
	}
	held := map[string]Cents{}
	for _, p := range in.Plans {
		for _, s := range p.Plan.Slices {
			held[s.ID] = s.Funded
		}
	}
	lines := make([]Allocation, 0, len(e.Lines))
	ok := true
	for _, l := range e.Lines {
		lines = append(lines, Allocation{TargetID: l.TargetID, Amount: max(l.Change, -l.Change)})
		if held[l.TargetID]-l.Change < 0 {
			ok = false
		}
	}
	return PreviewEntry(in, kind, e.Amount, lines), ok
}
