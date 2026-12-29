// Package assistant is what an AI assistant may do with a household's
// targets: look freely, suggest moving money (a person approves it), and
// nothing else. It runs on the same rules as the app (internal/money).
//
// For now it only serves the public demo: a made-up household (demo.go) and
// no storage. The caller sends the moves approved so far with each request.
package assistant

import (
	"errors"
	"time"

	"github.com/pixelpatches/elevate-beta/api/internal/money"
)

// Outcome is what happens to something the assistant was asked to do.
type Outcome string

const (
	// NeedsApproval: a person has to say yes before any money moves.
	NeedsApproval Outcome = "needs_approval"
	// Stopped: a money rule doesn't allow it, whoever asks.
	Stopped Outcome = "stopped"
)

// Rule names the rule behind a suggestion or a stop.
type Rule string

const (
	RuleDueSoonest Rule = "due_soonest"      // add: this week first, then soonest due
	RuleDueLast    Rule = "due_last"         // deduct: due last first
	RuleChosen     Rule = "chosen_target"    // deduct from the target the person named
	RuleNotBelow0  Rule = "never_below_zero" // a target can't go below $0
	maxAmount           = money.Cents(100_000_00)
	maxMoves            = 20
	maxLines            = 10
)

// Move is money a person already approved.
type Move struct {
	Kind        money.EntryKind    `json:"kind"`
	Allocations []money.Allocation `json:"allocations"`
}

// InvalidError says what's wrong with a request, in words made to be shown.
type InvalidError struct{ Msg string }

func (e *InvalidError) Error() string { return e.Msg }

var (
	errUnknownTarget = &InvalidError{"pick one of the demo's targets"}
	errTooMuch       = &InvalidError{"the demo only goes up to $100,000"}
	errTooMany       = &InvalidError{"that's more than the demo can keep track of; start over"}
)

// Looked is the answer to "What's due this week?". Looking needs no approval.
type Looked struct {
	Targets []money.PickTarget `json:"targets"`
	Week    money.WeekState    `json:"week"`
}

// Stop says why a request can't happen.
type Stop struct {
	TargetID  string      `json:"target_id"`
	Name      string      `json:"name"`
	Requested money.Cents `json:"requested_cents"`
	Available money.Cents `json:"available_cents"`
	Short     money.Cents `json:"short_cents"`
	// Elsewhere: all targets together hold enough, so it could come from others.
	Elsewhere bool `json:"elsewhere"`
}

// Proposal is the assistant's answer to a request to move money. Making one
// changes nothing.
type Proposal struct {
	Outcome Outcome         `json:"outcome"`
	Kind    money.EntryKind `json:"kind"`
	Amount  money.Cents     `json:"amount_cents"`
	Rule    Rule            `json:"rule"`
	// Targets is what a person can pick from to change the suggestion.
	Targets []money.PickTarget `json:"targets"`
	// Allocations is the suggested split; Left is what didn't fit anywhere.
	Allocations []money.Allocation  `json:"allocations"`
	Left        money.Cents         `json:"left_cents"`
	Preview     *money.EntryPreview `json:"preview,omitempty"`
	Stop        *Stop               `json:"stop,omitempty"`
}

// Household is the demo household on a day, with the approved moves applied.
type Household struct{ in money.HomeInput }

// Open builds the demo household as of now and applies the approved moves in
// order, checking each one as if it were new.
func Open(now time.Time, approved []Move) (Household, error) {
	if len(approved) > maxMoves {
		return Household{}, errTooMany
	}
	h := Household{in: demo(now)}
	for _, m := range approved {
		kind, err := money.ParseKind(string(m.Kind))
		if err != nil {
			return Household{}, &InvalidError{err.Error()}
		}
		if err := h.check(kind, sum(m.Allocations), m.Allocations); err != nil {
			return Household{}, err
		}
		h.in.Plans = money.ApplyEntry(h.in.Plans, kind, m.Allocations)
	}
	return h, nil
}

// Look lists what's due this week.
func (h Household) Look() Looked {
	out := Looked{Targets: []money.PickTarget{}, Week: money.PreviewEntry(h.in, money.KindAdd, 0, nil).Week.Before}
	// Deduct's list has the funded targets, Add's the empty ones.
	seen := map[string]bool{}
	for _, kind := range []money.EntryKind{money.KindAdd, money.KindDeduct} {
		for _, t := range h.pick(kind) {
			if t.ThisWeek && !seen[t.TargetID] {
				seen[t.TargetID] = true
				out.Targets = append(out.Targets, t)
			}
		}
	}
	sortByDue(out.Targets)
	return out
}

// Propose suggests how to add or deduct an amount. A deduct can name the
// target it should come from; if that holds too little, it's stopped.
func (h Household) Propose(kind money.EntryKind, amount money.Cents, targetID string) (Proposal, error) {
	kind, err := money.ParseKind(string(kind))
	if err != nil {
		return Proposal{}, &InvalidError{err.Error()}
	}
	if amount <= 0 {
		return Proposal{}, &InvalidError{money.ErrAmountNotPositive.Error()}
	}
	if amount > maxAmount {
		return Proposal{}, errTooMuch
	}
	rows := h.pick(kind)
	p := Proposal{Outcome: NeedsApproval, Kind: kind, Amount: amount, Rule: RuleDueSoonest, Targets: rows}
	if kind == money.KindDeduct {
		p.Rule = RuleDueLast
	}

	if targetID != "" {
		name, ok := h.name(targetID)
		if !ok {
			return Proposal{}, errUnknownTarget
		}
		p.Rule = RuleChosen
		p.Allocations = []money.Allocation{{TargetID: targetID, Amount: amount}}
		var over *money.OverdrawError
		if kind == money.KindDeduct && errors.As(money.CheckDeduct(p.Allocations, h.funded()), &over) {
			p.Outcome, p.Rule = Stopped, RuleNotBelow0
			p.Allocations = []money.Allocation{}
			p.Stop = &Stop{
				TargetID: targetID, Name: name, Requested: over.Requested, Available: over.Available,
				Short:     over.Requested - over.Available,
				Elsewhere: money.Suggest(rows, kind, amount).Left == 0,
			}
			return p, nil
		}
	} else {
		s := money.Suggest(rows, kind, amount)
		p.Allocations, p.Left = s.Allocations, s.Left
	}
	if len(p.Allocations) > 0 {
		preview := money.PreviewEntry(h.in, kind, sum(p.Allocations), p.Allocations)
		p.Preview = &preview
	}
	return p, nil
}

// Preview shows what a split a person chose would change. With a total, the
// lines must add up to it; without one, an unfinished split is fine.
func (h Household) Preview(kind money.EntryKind, total *money.Cents, lines []money.Allocation) (money.EntryPreview, error) {
	kind, err := money.ParseKind(string(kind))
	if err != nil {
		return money.EntryPreview{}, &InvalidError{err.Error()}
	}
	amount := sum(lines)
	if total != nil {
		amount = *total
	}
	if err := h.check(kind, amount, lines); err != nil {
		return money.EntryPreview{}, err
	}
	return money.PreviewEntry(h.in, kind, amount, lines), nil
}

// check runs the app's rules on one move.
func (h Household) check(kind money.EntryKind, total money.Cents, lines []money.Allocation) error {
	if len(lines) > maxLines {
		return errTooMany
	}
	for _, l := range lines {
		if l.Amount > maxAmount {
			return errTooMuch
		}
		if _, ok := h.name(l.TargetID); !ok {
			return errUnknownTarget
		}
	}
	if err := money.ValidateAllocations(total, lines); err != nil {
		return &InvalidError{err.Error()}
	}
	if kind == money.KindDeduct {
		if err := money.CheckDeduct(lines, h.funded()); err != nil {
			return &InvalidError{err.Error()}
		}
	}
	return nil
}

func (h Household) pick(kind money.EntryKind) []money.PickTarget {
	return money.PickList(h.in.Plans, kind, h.in.Today, h.in.WeekStartsOn)
}

func (h Household) name(targetID string) (string, bool) {
	for _, p := range h.in.Plans {
		if m, ok := p.Targets[targetID]; ok {
			return m.Name, true
		}
	}
	return "", false
}

func (h Household) funded() map[string]money.Cents {
	out := map[string]money.Cents{}
	for _, p := range h.in.Plans {
		for _, s := range p.Plan.Slices {
			out[s.ID] = s.Funded
		}
	}
	return out
}

func sum(lines []money.Allocation) money.Cents {
	var t money.Cents
	for _, l := range lines {
		t += l.Amount
	}
	return t
}
