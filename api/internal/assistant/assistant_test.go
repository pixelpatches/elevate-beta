package assistant

import (
	"errors"
	"reflect"
	"testing"
	"time"

	"github.com/pixelpatches/elevate-beta/api/internal/money"
)

// Several days, since the household is counted from today: a week end, a
// month end, a leap day and a clock change.
var days = []time.Time{
	time.Date(2026, 12, 28, 18, 0, 0, 0, time.UTC),
	time.Date(2027, 1, 31, 12, 0, 0, 0, time.UTC),
	time.Date(2028, 2, 29, 12, 0, 0, 0, time.UTC),
	time.Date(2027, 3, 14, 12, 0, 0, 0, time.UTC),
}

func open(t *testing.T, now time.Time, moves ...Move) Household {
	t.Helper()
	h, err := Open(now, moves)
	if err != nil {
		t.Fatal(err)
	}
	return h
}

var paycheck = []money.Allocation{{TargetID: RentID, Amount: 160_00}, {TargetID: PhoneID, Amount: 40_00}, {TargetID: CarInsuranceID, Amount: 220_00}}

func TestProposeAdd(t *testing.T) {
	for _, now := range days {
		p, err := open(t, now).Propose(money.KindAdd, 420_00, "")
		if err != nil {
			t.Fatal(err)
		}
		if p.Outcome != NeedsApproval || p.Rule != RuleDueSoonest || p.Left != 0 {
			t.Fatalf("%s: %+v", now, p)
		}
		if !reflect.DeepEqual(p.Allocations, paycheck) {
			t.Fatalf("%s: split = %+v", now, p.Allocations)
		}
		if w := p.Preview.Week; w.Before.Made != 185_00 || w.After.Made != 385_00 || w.After.Needed != 385_00 || !w.After.AllFunded {
			t.Fatalf("%s: week = %+v", now, w)
		}
		if len(p.Targets) != 4 {
			t.Fatalf("%s: %d targets to pick from, want 4", now, len(p.Targets))
		}
	}
}

func TestStopsBelowZero(t *testing.T) {
	added := Move{Kind: money.KindAdd, Allocations: paycheck}
	for _, now := range days {
		p, err := open(t, now, added).Propose(money.KindDeduct, 500_00, RentID)
		if err != nil {
			t.Fatal(err)
		}
		want := &Stop{TargetID: RentID, Name: "Rent", Requested: 500_00, Available: 300_00, Short: 200_00, Elsewhere: true}
		if p.Outcome != Stopped || p.Rule != RuleNotBelow0 || !reflect.DeepEqual(p.Stop, want) {
			t.Fatalf("%s: %+v %+v", now, p, p.Stop)
		}
		if p.Preview != nil || len(p.Allocations) != 0 {
			t.Fatalf("%s: a stop must not suggest a move", now)
		}
	}
	// Before the paycheck the targets hold $295 together: nowhere to take it from.
	p, _ := open(t, days[0]).Propose(money.KindDeduct, 500_00, RentID)
	if p.Stop == nil || p.Stop.Available != 140_00 || p.Stop.Elsewhere {
		t.Fatalf("stop = %+v", p.Stop)
	}
}

func TestDeductWithinBalanceNeedsApproval(t *testing.T) {
	p, err := open(t, days[0]).Propose(money.KindDeduct, 100_00, RentID)
	if err != nil {
		t.Fatal(err)
	}
	if p.Outcome != NeedsApproval || p.Rule != RuleChosen || p.Preview.Targets[0].After.Credited != 40_00 {
		t.Fatalf("%+v", p)
	}
}

func TestLook(t *testing.T) {
	names := func(l Looked) (out []string) {
		for _, t := range l.Targets {
			out = append(out, t.Name)
		}
		return
	}
	for _, now := range days {
		before := open(t, now).Look()
		after := open(t, now, Move{Kind: money.KindAdd, Allocations: paycheck}).Look()
		for _, l := range []Looked{before, after} {
			if got := names(l); !reflect.DeepEqual(got, []string{"Rent", "Phone"}) {
				t.Fatalf("%s: due this week = %v", now, got)
			}
		}
		if before.Week.Made != 185_00 || after.Week.Made != 385_00 {
			t.Fatalf("%s: %+v %+v", now, before.Week, after.Week)
		}
	}
}

func TestPreviewChecksTheTotal(t *testing.T) {
	h := open(t, days[0])
	total := money.Cents(420_00)
	if _, err := h.Preview(money.KindAdd, &total, paycheck[:2]); err == nil {
		t.Fatal("a split that doesn't add up was accepted")
	}
	if _, err := h.Preview(money.KindAdd, nil, paycheck[:2]); err != nil {
		t.Fatalf("an unfinished split: %v", err)
	}
	if _, err := h.Preview(money.KindAdd, &total, paycheck); err != nil {
		t.Fatal(err)
	}
}

func TestRefusesBadRequests(t *testing.T) {
	line := func(id string, c money.Cents) []money.Allocation {
		return []money.Allocation{{TargetID: id, Amount: c}}
	}
	many := make([]Move, maxMoves+1)
	for name, moves := range map[string][]Move{
		"unknown kind":   {{Kind: "delete", Allocations: line(RentID, 1)}},
		"unknown target": {{Kind: money.KindAdd, Allocations: line("nope", 1)}},
		"no lines":       {{Kind: money.KindAdd}},
		"negative":       {{Kind: money.KindAdd, Allocations: line(RentID, -5)}},
		"overflow":       {{Kind: money.KindAdd, Allocations: line(RentID, 1<<62)}},
		"overdraw":       {{Kind: money.KindDeduct, Allocations: line(RentID, 140_01)}},
		"too many":       many,
	} {
		var inv *InvalidError
		if _, err := Open(days[0], moves); !errors.As(err, &inv) {
			t.Errorf("%s: err = %v", name, err)
		}
	}
	h := open(t, days[0])
	for name, call := range map[string]func() error{
		"zero":    func() error { _, err := h.Propose(money.KindAdd, 0, ""); return err },
		"huge":    func() error { _, err := h.Propose(money.KindAdd, maxAmount+1, ""); return err },
		"unknown": func() error { _, err := h.Propose(money.KindDeduct, 1, "nope"); return err },
	} {
		if call() == nil {
			t.Errorf("%s was accepted", name)
		}
	}
}
