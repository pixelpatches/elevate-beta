package money

import (
	"testing"
	"time"
)

// in puts a plan's targets in an account.
func in(p HomePlan, account string) HomePlan {
	for id, m := range p.Targets {
		m.AccountID, m.AccountName = account, map[string]string{"chk": "Checking", "sav": "Savings"}[account]
		p.Targets[id] = m
	}
	return p
}

// January needs $1,125: Phone $120, Car $205 and $800 of a split bill.
func shortJanuary() []HomePlan {
	tax := bill("tax", "Property tax", 27500, jan(1), []Date{jan(8), jan(15), jan(22), jan(29)}, 30000)
	tax.Repeats = nil
	return []HomePlan{
		in(single("car", "Car insurance", 24000, 3500, jan(1), jan(15)), "chk"),
		in(tax, "chk"),
		in(single("phone", "Phone", 12000, 0, jan(1), jan(9)), "sav"),
		in(single("rent", "Rent", 98000, 0, jan(1), feb(20)), "chk"),
	}
}

func TestCoverOffer(t *testing.T) {
	today := jan(6)
	accounts := []FreeAccount{{"chk", "Checking", 20000}, {"cash", "Cash", 0}, {"sav", "Savings", 120000}}
	o := Cover(shortJanuary(), accounts, today, DefaultSplitThreshold)
	if o == nil || o.Month != "2027-01" || o.Needed != 112500 || o.Free != 140000 || o.Amount != 112500 {
		t.Fatalf("offer = %+v", o)
	}
	if len(o.Accounts) != 2 || o.Accounts[0].CoversAll || !o.Accounts[1].CoversAll {
		t.Fatalf("accounts = %+v", o.Accounts)
	}
	// Less than the month needs: all of it.
	if o = Cover(shortJanuary(), accounts[:1], today, DefaultSplitThreshold); o.Amount != 20000 {
		t.Fatalf("part = %+v", o)
	}
	// Nothing free, nothing short, or only repeats that haven't started.
	if o = Cover(shortJanuary(), accounts[1:2], today, DefaultSplitThreshold); o != nil {
		t.Fatalf("nothing free = %+v", o)
	}
	if o = Cover([]HomePlan{single("a", "A", 100, 100, jan(1), jan(9))}, accounts, today, DefaultSplitThreshold); o != nil {
		t.Fatalf("nothing short = %+v", o)
	}
	again := single("a", "A", 100, 100, jan(1), jan(9))
	again.BillID, again.Repeats, again.FirstDue = "a", monthly, jan(9)
	if o = Cover([]HomePlan{again}, accounts, today, DefaultSplitThreshold); o != nil {
		t.Fatalf("only planned = %+v", o)
	}
}

func TestPreviewCover(t *testing.T) {
	home := homeIn(shortJanuary(), jan(6), time.Sunday)
	p, ok := PreviewCover(home, FreeAccount{"sav", "Savings", 120000})
	if !ok || p.Amount != 112500 || p.Left != 0 || p.FreeBefore != 120000 || p.FreeAfter != 7500 {
		t.Fatalf("preview = %+v", p)
	}
	if len(p.Targets) != 3 {
		t.Fatalf("targets = %+v", p.Targets)
	}
	for i, want := range []struct {
		name          string
		whole         bool
		change, saved Cents
	}{{"Phone", false, 12000, 0}, {"Car insurance", false, 20500, 3500}, {"Property tax", true, 80000, 30000}} {
		g := p.Targets[i]
		if g.Name != want.name || g.WholeBill != want.whole || g.Change != want.change || g.Before.Credited != want.saved ||
			g.After.Credited != want.saved+want.change || g.After.Status != SliceFunded {
			t.Errorf("target %d = %+v", i, g)
		}
	}
	// Phone is kept in Savings already, the rest has to move.
	if len(p.Moves) != 1 || p.Moves[0] != (CoverMove{"chk", "Checking", 100500}) {
		t.Fatalf("moves = %+v", p.Moves)
	}
	if p.Pace.Through != "2027-02" || p.Pace.NeededPerDay != ceilDiv(98000, 46) || len(p.Pace.Funded) != 1 {
		t.Fatalf("pace = %+v", p.Pace)
	}

	// Not enough for all of it: soonest due first.
	p, ok = PreviewCover(home, FreeAccount{"chk", "Checking", 20000})
	if !ok || p.Amount != 20000 || p.Left != 92500 || p.FreeAfter != 0 || p.Pace.Through != "2027-01" {
		t.Fatalf("part = %+v", p)
	}
	if len(p.Allocations) != 2 || p.Allocations[0] != (Allocation{"phone", 12000}) || p.Allocations[1] != (Allocation{"car", 8000}) &&
		p.Allocations[1] != (Allocation{"tax2", 8000}) {
		t.Fatalf("part goes to %+v", p.Allocations)
	}
	if _, ok = PreviewCover(home, FreeAccount{"x", "X", 0}); ok {
		t.Fatal("nothing free still previews")
	}
}

// Money moved to another account's targets leaves the balance and the
// adjusted part. What's on this account's own targets only stops being loose.
func TestLedgerMove(t *testing.T) {
	at := func(n int) time.Time { return time.Date(2027, 1, n, 12, 0, 0, 0, time.UTC) }
	adj := LedgerEvent{ID: "a", Kind: EventAdjustment, At: at(1), Stated: 120000}
	own := LedgerEvent{ID: "e", Kind: EventAdd, At: at(2), AdjustmentID: "a", Lines: []LedgerLine{{TargetID: "phone", Plan: "phone", Change: 12000}}}
	move := LedgerEvent{ID: "e", Kind: EventMove, At: at(2), Total: 100500}
	l := BuildLedger([]LedgerEvent{adj, own, move})
	if l.Balance != 19500 || l.InTargets != 12000 || l.Adjusted != 7500 || l.Extra() != 7500 || l.Overdrawn() {
		t.Fatalf("ledger = %+v", l)
	}
	var sum Cents
	for _, r := range l.Rows {
		sum += r.Change
	}
	if sum != l.Balance {
		t.Fatalf("history adds up to %d, balance %d", sum, l.Balance)
	}
	if !BuildLedger([]LedgerEvent{own, move}).Overdrawn() {
		t.Fatal("moved money that isn't there")
	}
	// Adjusted again later, the first one no longer matters.
	if l = BuildLedger([]LedgerEvent{move, {ID: "b", Kind: EventAdjustment, At: at(3), Stated: 500}}); l.Overdrawn() || l.Balance != 500 {
		t.Fatalf("adjusted after = %+v", l)
	}
}
