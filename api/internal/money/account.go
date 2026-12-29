package money

import (
	"slices"
	"time"
)

// EventKind says what a LedgerEvent does to an account.
type EventKind string

const (
	EventAdd        EventKind = "add"
	EventDeduct     EventKind = "deduct"
	EventPaid       EventKind = "paid"       // a bill was paid from the account
	EventAdjustment EventKind = "adjustment" // the person said what it really holds
	EventMove       EventKind = "move"       // money no target had went to another account's targets
	EventRehome     EventKind = "rehome"     // a bill was edited to be kept in another account, with what was saved for it
)

// LedgerLine is an entry's effect on one target: positive in, negative out.
type LedgerLine struct {
	TargetID string
	Name     string
	Plan     string // which bill occurrence the target belongs to
	Change   Cents
}

// LedgerEvent is one live thing that happened to an account.
type LedgerEvent struct {
	ID   string
	Kind EventKind
	At   time.Time
	On   Date

	// Add and deduct: the lines on this account's targets.
	Lines    []LedgerLine
	Starting bool // the "already set aside" amount from Setup
	Source   *string
	Note     *string

	// Paid: the bill occurrence and what it costs. Move: what left the
	// account, for the targets in Lines (kept in other accounts).
	Plan  string
	Name  string
	Total Cents

	// Adjustment: what the account really held.
	Stated Cents

	// AdjustmentID ties an add, deduct or paid bill to an adjustment that
	// already counted it: targets change, the stated balance doesn't.
	AdjustmentID string

	// FromAccount names the account an add took its money from. ToAccounts
	// are where a move's targets are kept. A rehome has the one it isn't on.
	FromAccount *string
	ToAccounts  []string
}

// LedgerRow is an event with what it did to the account.
type LedgerRow struct {
	LedgerEvent
	// Change is the money in or out. For an adjustment it's the part of its
	// gap that isn't assigned to a target or a paid bill yet.
	Change Cents
}

// Ledger is an account's money: Balance = InTargets + Adjusted, always.
type Ledger struct {
	Balance   Cents
	InTargets Cents // saved in its targets, minus what paid bills took out
	Adjusted  Cents // adjustments not assigned to anything yet
	Moved     Cents // what went to other accounts' targets, all moves added up
	// Base is the newest adjustment, the one new assignments tie to; empty
	// when the account was never adjusted.
	Base   string
	BaseOn *Date
	Rows   []LedgerRow // oldest first
}

// Short is how much more the targets count on than the account holds.
func (l Ledger) Short() Cents { return maxCents(l.InTargets-l.Balance, 0) }

// Overdrawn: more went to other accounts' targets than there was to give. A
// change that would cause it is refused.
func (l Ledger) Overdrawn() bool { return l.Moved > 0 && l.Adjusted < 0 }

// Extra is money in the account that no target has yet.
func (l Ledger) Extra() Cents { return maxCents(l.Balance-l.InTargets, 0) }

// BuildLedger replays one account's live events.
//
//   - Adds and deducts move the targets and the balance together.
//   - An adjustment states the balance at its moment. The gap to what the
//     events before it add up to is the adjustment, so a forgotten entry
//     dated before it makes the gap smaller and nothing counts twice.
//   - A paid bill takes out what was saved for it by then, at most its total.
//   - A move takes money no target has to another account: the balance and the
//     adjusted part both drop.
//   - Something tied to the newest adjustment was already in the stated
//     balance: the balance stays, and the gap shrinks by it.
func BuildLedger(events []LedgerEvent) Ledger {
	events = slices.Clone(events)
	slices.SortStableFunc(events, func(a, b LedgerEvent) int { return a.At.Compare(b.At) })

	var l Ledger
	saved := map[string]Cents{} // by plan
	var adjustments []int       // rows that are adjustments
	for _, e := range events {
		row := LedgerRow{LedgerEvent: e}
		if e.Kind == EventAdjustment {
			row.Change = e.Stated - l.Balance
			l.Balance = e.Stated
			l.Adjusted += row.Change
			l.Base = e.ID
			on := e.On
			l.BaseOn = &on
			adjustments = append(adjustments, len(l.Rows))
			l.Rows = append(l.Rows, row)
			continue
		}
		if e.Kind == EventMove {
			row.Change = -e.Total
			l.Balance += row.Change
			l.Adjusted += row.Change
			l.Moved += e.Total
			l.Rows = append(l.Rows, row)
			continue
		}
		if e.Kind == EventPaid {
			row.Change = -minCents(maxCents(saved[e.Plan], 0), e.Total)
		}
		for _, line := range e.Lines {
			saved[line.Plan] += line.Change
			row.Change += line.Change
		}
		l.InTargets += row.Change
		if e.AdjustmentID != "" && e.AdjustmentID == l.Base {
			l.Adjusted -= row.Change
			assignGap(l.Rows, adjustments, -row.Change)
		} else {
			l.Balance += row.Change
		}
		l.Rows = append(l.Rows, row)
	}
	return l
}

// assignGap spreads by over the adjustments' gaps, newest first, bringing
// each one closer to $0. What no gap can take stays on the newest.
func assignGap(rows []LedgerRow, adjustments []int, by Cents) {
	for _, i := range slices.Backward(adjustments) {
		gap := &rows[i].Change
		switch {
		case by > 0 && *gap < 0:
			step := minCents(by, -*gap)
			*gap += step
			by -= step
		case by < 0 && *gap > 0:
			step := minCents(-by, *gap)
			*gap -= step
			by += step
		}
	}
	rows[adjustments[len(adjustments)-1]].Change += by
}

// BalanceWithout is the balance if one event had never happened.
func BalanceWithout(events []LedgerEvent, id string) Cents {
	return BuildLedger(slices.DeleteFunc(slices.Clone(events), func(e LedgerEvent) bool { return e.ID == id })).Balance
}

// AdjustmentPreview is what stating a balance would do, before saving.
type AdjustmentPreview struct {
	Current    Cents `json:"current_cents"`
	Balance    Cents `json:"balance_cents"`
	Adjustment Cents `json:"adjustment_cents"`
	// Short is how much more the targets would count on than the account holds.
	Short Cents `json:"short_cents"`
}

// PreviewAdjustment compares a stated balance with the ledger.
func PreviewAdjustment(l Ledger, stated Cents) AdjustmentPreview {
	return AdjustmentPreview{
		Current: l.Balance, Balance: stated, Adjustment: stated - l.Balance,
		Short: maxCents(l.InTargets-stated, 0),
	}
}

// GapKind says which way an account and its targets disagree.
type GapKind string

const (
	GapShort GapKind = "short" // the targets count on more than it holds
	GapExtra GapKind = "extra" // it holds money no target has
)

// AccountGap is what "Take $15 off your targets?" or "Add $30 to a target?"
// asks about. It's always optional.
type AccountGap struct {
	Kind GapKind `json:"kind"`
	// Amount is the whole gap; Assignable is what the targets can give or take.
	Amount       Cents  `json:"amount_cents"`
	Assignable   Cents  `json:"assignable_cents"`
	AdjustmentID string `json:"adjustment_id"`
	// Note is the adjustment's, to start the deduct with.
	Note *string `json:"note,omitempty"`
	// Paid is a past-due bill here that isn't marked paid: ask about it
	// first, it may be the whole gap. Only when short.
	Paid *PaidQuestion `json:"paid_question,omitempty"`
	// PaidExact: the bill is exactly what's missing.
	PaidExact bool `json:"paid_exact"`
}

// AccountTarget is one bill or goal kept in the account.
type AccountTarget struct {
	TargetID string      `json:"target_id"`
	Name     string      `json:"name"`
	DueOn    Date        `json:"due_on"`
	DaysLeft int         `json:"days_left"` // negative once the due date passed
	Saved    Cents       `json:"saved_cents"`
	Goal     Cents       `json:"goal_cents"`
	Status   SliceStatus `json:"status"`
	// WholeBill: it's split into slices, so open the whole bill.
	WholeBill bool `json:"whole_bill"`
}

// AccountRow is one line of an account's history.
type AccountRow struct {
	ID       string    `json:"id"`
	Kind     EventKind `json:"kind"`
	Starting bool      `json:"starting"`
	Source   *string   `json:"source,omitempty"`
	Note     *string   `json:"note,omitempty"`
	On       Date      `json:"on"`
	Change   Cents     `json:"change_cents"`
	// Names are the targets here it touched, or the bill that was paid.
	Names []string `json:"names"`
	// TargetID is the target a rehome is about.
	TargetID string `json:"target_id,omitempty"`
	// FromAdjustment: it assigned an adjustment's gap.
	FromAdjustment bool `json:"from_adjustment"`
	// FromAccount names the account the money came from, when it was another
	// one. ToAccounts says where a move's money went.
	FromAccount *string  `json:"from_account,omitempty"`
	ToAccounts  []string `json:"to_accounts,omitempty"`
	// BalanceWithout is what the account would show with this taken back.
	// Only on paid bills and adjustments; entries have their own preview.
	BalanceWithout *Cents `json:"balance_without_cents,omitempty"`
}

// AccountDetails is an account's page.
type AccountDetails struct {
	ID        string          `json:"id"`
	Name      string          `json:"name"`
	Balance   Cents           `json:"balance_cents"`
	InTargets Cents           `json:"in_targets_cents"`
	Adjusted  Cents           `json:"adjusted_cents"`
	Gap       *AccountGap     `json:"gap,omitempty"`
	Targets   []AccountTarget `json:"targets"` // soonest due first
	History   []AccountRow    `json:"history"` // newest first
}

// BuildAccount puts an account's page together. plans are the household's;
// events are the account's.
func BuildAccount(id, name string, plans []HomePlan, events []LedgerEvent, today Date, weekStartsOn time.Weekday) AccountDetails {
	l := BuildLedger(events)
	d := AccountDetails{
		ID: id, Name: name, Balance: l.Balance, InTargets: l.InTargets, Adjusted: l.Adjusted,
		Targets: []AccountTarget{}, History: []AccountRow{},
	}
	var here []HomePlan
	var room Cents
	for _, p := range plans {
		if len(p.Plan.Slices) == 0 || p.Paid != nil || p.Targets[p.Plan.Slices[0].ID].AccountID != id {
			continue
		}
		here = append(here, p)
		v := Resolve(p.Plan, today)
		room += v.Remaining
		last := v.Slices[len(v.Slices)-1]
		t := AccountTarget{
			TargetID: last.ID, Name: p.Targets[last.ID].Name, DueOn: v.FinalDue, DaysLeft: today.DaysUntil(v.FinalDue),
			Saved: v.Total - v.Remaining, Goal: v.Total, Status: SliceOpen, WholeBill: len(v.Slices) > 1,
		}
		switch {
		case v.Remaining == 0:
			t.Status = SliceFunded
		case v.FinalDue < today:
			t.Status = SliceLate
		}
		d.Targets = append(d.Targets, t)
	}
	slices.SortStableFunc(d.Targets, func(a, b AccountTarget) int {
		return int(a.DueOn) - int(b.DueOn)
	})

	for _, r := range slices.Backward(l.Rows) {
		if r.Kind == EventAdjustment && r.Change == 0 {
			continue // all of it is assigned; what it became is listed instead
		}
		row := AccountRow{
			ID: r.ID, Kind: r.Kind, Starting: r.Starting, Source: r.Source, Note: r.Note, On: r.On,
			Change: r.Change, Names: []string{},
			FromAdjustment: r.AdjustmentID != "" && r.Kind != EventPaid,
			FromAccount:    r.FromAccount, ToAccounts: r.ToAccounts,
		}
		if r.FromAccount != nil && *r.FromAccount == name {
			row.FromAccount = nil
		}
		for _, line := range r.Lines {
			if !slices.Contains(row.Names, line.Name) {
				row.Names = append(row.Names, line.Name)
			}
		}
		if r.Kind == EventRehome {
			row.TargetID = r.Lines[0].TargetID
		}
		if r.Kind == EventPaid {
			row.Names = append(row.Names, r.Name)
		}
		if r.Kind == EventPaid || r.Kind == EventAdjustment {
			without := BalanceWithout(events, r.ID)
			row.BalanceWithout = &without
		}
		d.History = append(d.History, row)
	}

	switch {
	case l.Short() > 0:
		var deductible Cents
		for _, r := range PickList(here, KindDeduct, today, weekStartsOn) {
			deductible += r.Deductible
		}
		d.Gap = &AccountGap{Kind: GapShort, Amount: l.Short(), Assignable: minCents(l.Short(), deductible)}
		qs := PaidQuestions(here, today)
		for i, q := range qs {
			if q.Saved <= 0 {
				continue
			}
			exact := q.Saved == l.Short()
			if d.Gap.Paid == nil || exact && !d.Gap.PaidExact {
				d.Gap.Paid, d.Gap.PaidExact = &qs[i], exact
			}
		}
		if d.Gap.Assignable == 0 && d.Gap.Paid == nil {
			d.Gap = nil // nothing here could sort it out
		}
	case l.Extra() > 0 && room > 0:
		d.Gap = &AccountGap{Kind: GapExtra, Amount: l.Extra(), Assignable: minCents(l.Extra(), room)}
	}
	if d.Gap != nil {
		d.Gap.AdjustmentID = l.Base
		for _, r := range l.Rows {
			if r.ID == l.Base {
				d.Gap.Note = r.Note
			}
		}
	}
	return d
}
