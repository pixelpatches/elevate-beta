package money

import (
	"cmp"
	"slices"
)

// Paid says a bill occurrence was paid. Its money left the account that day;
// its targets stay as they were.
type Paid struct {
	ID string `json:"id"`
	On Date   `json:"on"`
	// Left is what left the account: what was saved, at most the total.
	Left Cents `json:"left_cents"`
	// Short is what wasn't saved yet when it was paid.
	Short Cents `json:"short_cents"`
}

// NewPaid works out what a payment took out of the account.
func NewPaid(id string, on Date, plan PlanInput) *Paid {
	var saved Cents
	for _, s := range plan.Slices {
		saved += s.Funded
	}
	left := minCents(maxCents(saved, 0), plan.Total)
	return &Paid{ID: id, On: on, Left: left, Short: plan.Total - left}
}

// PaidRow is the payment as a line in the bill's history.
func PaidRow(p Paid) HistoryRow {
	return HistoryRow{EntryID: p.ID, Kind: EntryKind(EventPaid), On: p.On, Amount: p.Left, Change: -p.Left, SliceNumbers: []int{}}
}

// settled is the plan Home and Month work with. A bill paid while short asks
// for nothing more, so its goals drop to what was saved.
func (p HomePlan) settled(today Date) PlanInput {
	if p.Paid == nil || p.Paid.Short == 0 {
		return p.Plan
	}
	in := p.Plan
	in.Total = p.Paid.Left
	in.Slices = nil
	v := Resolve(p.Plan, today)
	for _, s := range v.Slices {
		if s.Credited > 0 || s.Funded > 0 {
			in.Slices = append(in.Slices, SliceInput{ID: s.ID, Number: s.Number, DueOn: s.DueOn, Goal: s.Credited, Funded: s.Funded})
		}
	}
	if len(in.Slices) == 0 && len(v.Slices) > 0 {
		last := v.Slices[len(v.Slices)-1]
		in.Slices = []SliceInput{{ID: last.ID, Number: last.Number, DueOn: last.DueOn}}
	}
	return in
}

// PaidQuestion is "Did Phone get paid?": a bill whose due date passed and
// that nobody marked paid.
type PaidQuestion struct {
	TargetID  string `json:"target_id"` // its last (or only) slice
	WholeBill bool   `json:"whole_bill"`
	Name      string `json:"name"`
	AccountID string `json:"account_id"`
	Account   string `json:"account_name"`
	DueOn     Date   `json:"due_on"`
	DaysLate  int    `json:"days_late"`
	Saved     Cents  `json:"saved_cents"`
	Total     Cents  `json:"total_cents"`
	Funded    bool   `json:"funded"`
	// AdjustedOn is set when the account was adjusted on or after the due
	// date: marking it paid first asks if the money was already out.
	AdjustedOn *Date `json:"adjusted_on,omitempty"`
}

// PaidQuestions lists them oldest first. "Not yet" hides one until the next
// day.
func PaidQuestions(plans []HomePlan, today Date) []PaidQuestion {
	out := []PaidQuestion{}
	for _, p := range plans {
		if p.BillID == "" || p.Paid != nil || p.NotYetOn != nil && *p.NotYetOn >= today {
			continue
		}
		v := Resolve(p.Plan, today)
		if len(v.Slices) == 0 || v.FinalDue >= today {
			continue
		}
		last := v.Slices[len(v.Slices)-1]
		meta := p.Targets[last.ID]
		out = append(out, PaidQuestion{
			TargetID: last.ID, WholeBill: len(v.Slices) > 1, Name: meta.Name,
			AccountID: meta.AccountID, Account: meta.AccountName,
			DueOn: v.FinalDue, DaysLate: v.FinalDue.DaysUntil(today),
			Saved: v.Total - v.Remaining, Total: v.Total, Funded: v.Remaining == 0,
			AdjustedOn: p.AdjustedSinceDue(),
		})
	}
	slices.SortStableFunc(out, func(a, b PaidQuestion) int {
		return cmp.Or(cmp.Compare(a.DueOn, b.DueOn), cmp.Compare(a.Name, b.Name))
	})
	return out
}

// AdjustedSinceDue is the day the bill's account was last adjusted, when that
// was on or after the bill's due date: its money may already be out.
func (p HomePlan) AdjustedSinceDue() *Date {
	if p.AdjustedOn == nil {
		return nil
	}
	for _, s := range p.Plan.Slices {
		if s.DueOn > *p.AdjustedOn {
			return nil
		}
	}
	return p.AdjustedOn
}
