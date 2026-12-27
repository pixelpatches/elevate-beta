package money

// Progress is one target's numbers on its details page: a single target, one
// slice, or a whole split bill.
type Progress struct {
	Goal      Cents `json:"goal_cents"`
	Credited  Cents `json:"credited_cents"`
	Remaining Cents `json:"remaining_cents"`
	// CarriedIn is money that rolled in from other slices of the bill (0 for
	// a whole bill): it counts here but isn't in this slice's history.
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

// PlanProgress is the whole bill. Today's mark adds up its slices' marks, so
// it follows the weekly plan. A slice that rolled over counts only what it
// got: its shortfall is already in the later slices' goals.
func PlanProgress(v PlanView, today Date) Progress {
	p := Progress{
		Goal: v.Total, Credited: v.Total - v.Remaining, Remaining: v.Remaining,
		DueOn: v.FinalDue, DaysLeft: today.DaysUntil(v.FinalDue), Status: SliceOpen, Pace: v.Pace,
	}
	switch {
	case v.Remaining == 0:
		p.Status = SliceFunded
	case v.FinalDue < today:
		p.Status = SliceLate
	}
	for i, s := range v.Slices {
		if s.Status == SliceRolledOver {
			p.IdealToday += s.Credited
			continue
		}
		p.IdealToday += idealSaved(s.Goal, sliceStart(v, i), s.DueOn, today)
	}
	return p.withStanding()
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

// HistoryRow is one entry in a target's history.
type HistoryRow struct {
	EntryID  string    `json:"entry_id"`
	Kind     EntryKind `json:"kind"`
	Starting bool      `json:"starting"`
	Source   *string   `json:"source,omitempty"`
	Note     *string   `json:"note,omitempty"`
	On       Date      `json:"on"`
	// Amount is the whole entry; Change is its part on this target.
	Amount Cents `json:"amount_cents"`
	Change Cents `json:"change_cents"`
	// SliceNumbers are the slices it touched, in order.
	SliceNumbers []int `json:"slice_numbers"`
	// FundedIt marks the entry that got the target to its goal.
	FundedIt bool `json:"funded_it"`
	// FromAdjustment: it assigned an account adjustment's gap.
	FromAdjustment bool `json:"from_adjustment"`
	// FromAccount names the account the money came from.
	FromAccount *string `json:"from_account,omitempty"`
}

// History lists the entries on a target newest first, and the day it got
// funded (nil while it isn't). sliceID picks one slice; empty means the whole
// plan. entries are the plan's, oldest first.
func History(p HomePlan, sliceID string, entries []EntryRecord, today Date) ([]HistoryRow, *Date) {
	in := p.Plan
	in.Slices = append([]SliceInput(nil), p.Plan.Slices...)
	at := make(map[string]int, len(in.Slices))
	for i := range in.Slices {
		in.Slices[i].Funded = 0
		at[in.Slices[i].ID] = i
	}
	funded := func() bool {
		v := Resolve(in, today)
		if sliceID == "" {
			return v.Remaining == 0
		}
		i := sliceIndex(v, sliceID)
		return i >= 0 && v.Slices[i].Status == SliceFunded
	}

	// Replay the entries to find the one that took it over the line. A later
	// deduct can take the win away again.
	fundedBy := -1
	was := false
	for i, e := range entries {
		for _, l := range e.Lines {
			if j, ok := at[l.TargetID]; ok {
				in.Slices[j].Funded += l.Change
			}
		}
		now := funded()
		if now && !was {
			fundedBy = i
		}
		was = now
	}

	rows := []HistoryRow{}
	for i := len(entries) - 1; i >= 0; i-- {
		e := entries[i]
		r := HistoryRow{
			EntryID: e.ID, Kind: e.Kind, Starting: e.Starting, Source: e.Source, Note: e.Note,
			On: e.On, Amount: e.Amount, SliceNumbers: []int{}, FundedIt: was && i == fundedBy,
			FromAdjustment: e.FromAdjustment, FromAccount: e.FromAccount,
		}
		for j := range in.Slices {
			for _, l := range e.Lines {
				if l.TargetID == in.Slices[j].ID && (sliceID == "" || l.TargetID == sliceID) {
					r.Change += l.Change
					r.SliceNumbers = append(r.SliceNumbers, in.Slices[j].Number)
				}
			}
		}
		if len(r.SliceNumbers) > 0 {
			rows = append(rows, r)
		}
	}
	if !was {
		return rows, nil
	}
	on := entries[fundedBy].On
	return rows, &on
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
