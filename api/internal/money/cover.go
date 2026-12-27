package money

import (
	"cmp"
	"slices"
)

// Money in an account that no target has never counts toward the pace. Home
// offers to put it on the first month that's short instead (D165).

// FreeAccount is an account and the money in it that no target has.
type FreeAccount struct {
	ID   string
	Name string
	Free Cents
}

// CoverAccount is one account to choose from.
type CoverAccount struct {
	AccountID string `json:"account_id"`
	Name      string `json:"name"`
	Free      Cents  `json:"free_cents"`
	// CoversAll: it can fund all of what the month still needs.
	CoversAll bool `json:"covers_all"`
}

// CoverOffer is "$1,400 isn't in a target. Put $1,125 of it on January?"
type CoverOffer struct {
	Month  string `json:"month"` // "2027-01"
	Needed Cents  `json:"needed_cents"`
	Free   Cents  `json:"free_cents"` // in every account
	// Amount is what could go on the month: all it needs, or all there is.
	Amount   Cents          `json:"amount_cents"`
	Accounts []CoverAccount `json:"accounts"` // the ones with free money, A to Z
}

// coverable is what the first short month's targets still need, soonest
// first. Repeats that haven't started can't take money, so a month with only
// those has nothing to cover.
func coverable(plans []HomePlan, today Date, threshold Cents) (Date, []due) {
	dues := duesOf(plans, today, threshold)
	month, ok := firstShort(dues)
	if !ok {
		return 0, nil
	}
	return month, slices.DeleteFunc(dues, func(d due) bool { return d.month != month || d.target == "" })
}

// Cover is the offer, or nil when there's nothing to offer.
func Cover(plans []HomePlan, accounts []FreeAccount, today Date, threshold Cents) *CoverOffer {
	month, dues := coverable(plans, today, threshold)
	o := CoverOffer{Month: monthKey(month), Accounts: []CoverAccount{}}
	for _, d := range dues {
		o.Needed += d.left
	}
	for _, a := range accounts {
		if a.Free > 0 {
			o.Free += a.Free
			o.Accounts = append(o.Accounts, CoverAccount{AccountID: a.ID, Name: a.Name, Free: a.Free, CoversAll: a.Free >= o.Needed})
		}
	}
	o.Amount = minCents(o.Needed, o.Free)
	if o.Amount == 0 {
		return nil
	}
	return &o
}

// CoverTarget is one bill or goal the money goes to. A split bill is one row
// with the whole bill's numbers.
type CoverTarget struct {
	TargetID  string      `json:"target_id"` // its last (or only) slice
	Name      string      `json:"name"`
	WholeBill bool        `json:"whole_bill"`
	Change    Cents       `json:"change_cents"`
	Before    TargetState `json:"before"`
	After     TargetState `json:"after"`
}

// CoverMove is money to move at the bank too: the targets are kept in another
// account than the one it comes from.
type CoverMove struct {
	AccountID string `json:"account_id"`
	Name      string `json:"name"`
	Amount    Cents  `json:"amount_cents"`
}

// CoverPreview is what putting one account's money on the month would change.
type CoverPreview struct {
	Month       string        `json:"month"`
	AccountID   string        `json:"account_id"`
	AccountName string        `json:"account_name"`
	Amount      Cents         `json:"amount_cents"`
	Left        Cents         `json:"left_cents"` // what the month needs after it; 0 is funded
	FreeBefore  Cents         `json:"free_before_cents"`
	FreeAfter   Cents         `json:"free_after_cents"`
	Targets     []CoverTarget `json:"targets"` // soonest due first
	Moves       []CoverMove   `json:"moves"`
	// Pace is Home's month pace afterwards.
	Pace        MonthPace    `json:"pace"`
	Allocations []Allocation `json:"-"`
}

// PreviewCover puts what an account has free on the first short month,
// soonest due first. ok is false when there's nothing to put there.
func PreviewCover(in HomeInput, from FreeAccount) (CoverPreview, bool) {
	month, dues := coverable(in.Plans, in.Today, in.SplitThreshold)
	out := CoverPreview{
		Month: monthKey(month), AccountID: from.ID, AccountName: from.Name,
		FreeBefore: from.Free, Targets: []CoverTarget{}, Moves: []CoverMove{},
	}
	free := maxCents(from.Free, 0)
	for _, d := range dues {
		take := minCents(d.left, free)
		free -= take
		out.Amount += take
		out.Left += d.left - take
		if take > 0 {
			out.Allocations = append(out.Allocations, Allocation{TargetID: d.target, Amount: take})
		}
	}
	if out.Amount == 0 {
		return out, false
	}
	out.FreeAfter = free

	after := ApplyEntry(in.Plans, KindAdd, out.Allocations)
	out.Pace = homeMonthPace(after, duesOf(after, in.Today, in.SplitThreshold), in.Today)

	type row struct {
		CoverTarget
		due Date
	}
	var rows []row
	moves := map[string]int{}
	for i, p := range in.Plans {
		var change Cents
		for _, a := range out.Allocations {
			if _, ok := p.Targets[a.TargetID]; ok {
				change += a.Amount
			}
		}
		if change == 0 {
			continue
		}
		vb, va := Resolve(p.Plan, in.Today), Resolve(after[i].Plan, in.Today)
		last := vb.Slices[len(vb.Slices)-1]
		meta := p.Targets[last.ID]
		rows = append(rows, row{due: vb.FinalDue, CoverTarget: CoverTarget{
			TargetID: last.ID, Name: meta.Name, WholeBill: len(vb.Slices) > 1, Change: change,
			Before: planState(vb, in.Today), After: planState(va, in.Today),
		}})
		if meta.AccountID == from.ID {
			continue
		}
		at, ok := moves[meta.AccountID]
		if !ok {
			at = len(out.Moves)
			moves[meta.AccountID] = at
			out.Moves = append(out.Moves, CoverMove{AccountID: meta.AccountID, Name: meta.AccountName})
		}
		out.Moves[at].Amount += change
	}
	slices.SortStableFunc(rows, func(a, b row) int { return cmp.Or(cmp.Compare(a.due, b.due), cmp.Compare(a.Name, b.Name)) })
	for _, r := range rows {
		out.Targets = append(out.Targets, r.CoverTarget)
	}
	slices.SortStableFunc(out.Moves, func(a, b CoverMove) int { return cmp.Compare(a.Name, b.Name) })
	return out, true
}

// planState is a whole bill's numbers, slices added up.
func planState(v PlanView, today Date) TargetState {
	s := SliceView{Goal: v.Total, Credited: v.Total - v.Remaining, Remaining: v.Remaining, Status: SliceOpen}
	switch {
	case v.Remaining == 0:
		s.Status = SliceFunded
	case v.FinalDue < today:
		s.Status = SliceLate
	}
	return stateOf(s)
}
