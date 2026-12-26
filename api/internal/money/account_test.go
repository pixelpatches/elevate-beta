package money

import (
	"fmt"
	"math/rand/v2"
	"testing"
	"time"
)

func at(n int) time.Time { return time.Date(2026, 12, 1, 12, n, 0, 0, time.UTC) }

func flow(n int, id, plan string, change Cents, tie string) LedgerEvent {
	k := EventAdd
	if change < 0 {
		k = EventDeduct
	}
	return LedgerEvent{ID: id, Kind: k, At: at(n), AdjustmentID: tie, Lines: []LedgerLine{{TargetID: plan, Name: plan, Plan: plan, Change: change}}}
}

func adjust(n int, id string, stated Cents) LedgerEvent {
	return LedgerEvent{ID: id, Kind: EventAdjustment, At: at(n), Stated: stated}
}

func paid(n int, id, plan string, total Cents, tie string) LedgerEvent {
	return LedgerEvent{ID: id, Kind: EventPaid, At: at(n), Plan: plan, Name: plan, Total: total, AdjustmentID: tie}
}

func TestBuildLedger(t *testing.T) {
	saved := []LedgerEvent{flow(0, "e1", "phone", 26000, ""), flow(1, "e2", "rent", 65750, "")}
	tests := []struct {
		name                         string
		events                       []LedgerEvent
		balance, inTargets, adjusted Cents
		changes                      map[string]Cents
	}{
		{"only entries", nil, 91750, 91750, 0, nil},
		{"adjusted down", []LedgerEvent{adjust(5, "a", 90250)}, 90250, 91750, -1500, map[string]Cents{"a": -1500}},
		{"new money after an adjustment counts", []LedgerEvent{adjust(5, "a", 90250), flow(6, "e3", "rent", 1000, "")}, 91250, 92750, -1500, nil},
		{"money dated before it shrinks it", []LedgerEvent{adjust(5, "a", 90250), flow(4, "e3", "rent", -1000, "")}, 90250, 90750, -500, map[string]Cents{"a": -500}},
		{"assigned to a target", []LedgerEvent{adjust(5, "a", 90250), flow(6, "e3", "rent", -1500, "a")}, 90250, 90250, 0, map[string]Cents{"a": 0, "e3": -1500}},
		{"extra added to a target", []LedgerEvent{adjust(5, "a", 94750), flow(6, "e3", "rent", 2000, "a")}, 94750, 93750, 1000, map[string]Cents{"a": 1000}},
		{"two adjustments, one deduct clears both", []LedgerEvent{adjust(5, "a", 90250), adjust(6, "b", 88250), flow(7, "e3", "rent", -3500, "b")}, 88250, 88250, 0, map[string]Cents{"a": 0, "b": 0}},
		{"an older adjustment no longer holds the balance", []LedgerEvent{adjust(5, "a", 90250), adjust(6, "b", 88250), flow(7, "e3", "rent", -1000, "a")}, 87250, 90750, -3500, nil},
		{"paid", []LedgerEvent{paid(5, "p", "phone", 26000, "")}, 65750, 65750, 0, map[string]Cents{"p": -26000}},
		{"paid while short takes what was saved", []LedgerEvent{paid(5, "p", "phone", 30000, "")}, 65750, 65750, 0, map[string]Cents{"p": -26000}},
		{"paid leaves money beyond the bill", []LedgerEvent{paid(5, "p", "phone", 25000, "")}, 66750, 66750, 0, map[string]Cents{"p": -25000}},
		{"adjusted, then paid and already out", []LedgerEvent{adjust(5, "a", 65750), paid(6, "p", "phone", 26000, "a")}, 65750, 65750, 0, map[string]Cents{"a": 0, "p": -26000}},
		{"adjusted, then paid after", []LedgerEvent{adjust(5, "a", 90250), paid(6, "p", "phone", 26000, "")}, 64250, 65750, -1500, nil},
		{"$0 is fine", []LedgerEvent{adjust(5, "a", 0)}, 0, 91750, -91750, nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			l := BuildLedger(append(append([]LedgerEvent{}, saved...), tt.events...))
			if l.Balance != tt.balance || l.InTargets != tt.inTargets || l.Adjusted != tt.adjusted {
				t.Errorf("balance %d, in targets %d, adjusted %d; want %d, %d, %d", l.Balance, l.InTargets, l.Adjusted, tt.balance, tt.inTargets, tt.adjusted)
			}
			for _, r := range l.Rows {
				if want, ok := tt.changes[r.ID]; ok && r.Change != want {
					t.Errorf("%s changed it by %d, want %d", r.ID, r.Change, want)
				}
			}
		})
	}
}

// Whatever happens in whatever order, the page adds up: the balance is what's
// in targets plus the adjustments listed.
func TestLedgerAlwaysAddsUp(t *testing.T) {
	r := rand.New(rand.NewPCG(1, 2))
	for run := range 2000 {
		var events []LedgerEvent
		base := ""
		for n := range 12 {
			tie := ""
			if base != "" && r.IntN(3) == 0 {
				tie = base
			}
			id := fmt.Sprint(n)
			plan := fmt.Sprint("p", r.IntN(3))
			switch r.IntN(5) {
			case 0:
				events = append(events, adjust(n, id, Cents(r.IntN(100000))))
				base = id
			case 1:
				events = append(events, paid(n, id, plan, Cents(1+r.IntN(50000)), tie))
			default:
				events = append(events, flow(n, id, plan, Cents(r.IntN(40000)-10000), tie))
			}
		}
		l := BuildLedger(events)
		var adjusted Cents
		for _, row := range l.Rows {
			if row.Kind == EventAdjustment {
				adjusted += row.Change
			}
		}
		if l.Balance != l.InTargets+l.Adjusted || adjusted != l.Adjusted {
			t.Fatalf("run %d: balance %d, in targets %d, adjusted %d, rows add to %d", run, l.Balance, l.InTargets, l.Adjusted, adjusted)
		}
	}
}

func phone(saved Cents, due string) HomePlan {
	return HomePlan{
		BillID:  "bill",
		Plan:    PlanInput{Total: 26000, StartsOn: day("2026-12-08"), Slices: []SliceInput{{ID: "phone", Number: 1, DueOn: day(due), Goal: 26000, Funded: saved}}},
		Targets: map[string]TargetMeta{"phone": {Name: "Phone", AccountID: "acct", AccountName: "Checking", Logged: true}},
	}
}

func TestPaidQuestions(t *testing.T) {
	today := day("2026-12-24")
	on := func(s string) *Date { d := day(s); return &d }
	tests := []struct {
		name string
		edit func(p *HomePlan)
		due  string
		want int
	}{
		{"the day after", nil, "2026-12-23", 1},
		{"not on the due date", nil, "2026-12-24", 0},
		{"already paid", func(p *HomePlan) { p.Paid = &Paid{} }, "2026-12-23", 0},
		{"not yet, said today", func(p *HomePlan) { p.NotYetOn = on("2026-12-24") }, "2026-12-23", 0},
		{"not yet, said yesterday", func(p *HomePlan) { p.NotYetOn = on("2026-12-23") }, "2026-12-22", 1},
		{"a goal without a bill", func(p *HomePlan) { p.BillID = "" }, "2026-12-23", 0},
	}
	for _, tt := range tests {
		p := phone(26000, tt.due)
		if tt.edit != nil {
			tt.edit(&p)
		}
		if got := PaidQuestions([]HomePlan{p}, today); len(got) != tt.want {
			t.Errorf("%s: %d questions, want %d", tt.name, len(got), tt.want)
		}
	}

	p := phone(26000, "2026-12-23")
	p.AdjustedOn = on("2026-12-22")
	if q := PaidQuestions([]HomePlan{p}, today)[0]; q.AdjustedOn != nil || !q.Funded || q.DaysLate != 1 {
		t.Errorf("adjusted before it was due: %+v", q)
	}
	p.AdjustedOn = on("2026-12-23")
	if q := PaidQuestions([]HomePlan{p}, today)[0]; q.AdjustedOn == nil {
		t.Error("adjusted since it was due, but it won't ask if the money was out")
	}
}

// A bill paid while short asks for nothing more, on Home, in the month and in
// the pickers, and it never celebrates.
func TestPaidWhileShort(t *testing.T) {
	today := day("2026-12-24")
	p := phone(22000, "2026-12-23")
	p.Paid = NewPaid("pay", today, p.Plan)
	if p.Paid.Left != 22000 || p.Paid.Short != 4000 {
		t.Fatalf("paid = %+v", p.Paid)
	}
	h := BuildHome([]HomePlan{p}, today, time.Sunday)
	if len(h.ComingUp) != 1 || h.Week.Needed != 22000 || h.Week.Remaining != 0 || !h.AllFunded || h.Pace.NeededPerDay != 0 {
		t.Fatalf("home = %+v", h)
	}
	if c := h.ComingUp[0]; c.Status != SliceFunded || c.PaidOn == nil || c.Logged {
		t.Errorf("card = %+v", c)
	}
	m := BuildMonth(MonthInput{Plans: []HomePlan{p}, Month: today, Today: today})
	if m.Needed != 22000 || m.Remaining != 0 || m.Pace.NeededPerDay != 0 {
		t.Errorf("month = %+v", m)
	}
	for _, k := range []EntryKind{KindAdd, KindDeduct} {
		if rows := PickList([]HomePlan{p}, k, today, time.Sunday); len(rows) != 0 {
			t.Errorf("%s offers a paid bill", k)
		}
	}

	// Nothing saved at all still settles.
	p = phone(0, "2026-12-23")
	p.Paid = NewPaid("pay", today, p.Plan)
	if h := BuildHome([]HomePlan{p}, today, time.Sunday); h.Week.Needed != 0 || h.ComingUp[0].Status != SliceFunded {
		t.Errorf("nothing saved: %+v", h)
	}

	// A split bill paid early, half saved.
	s := splitPlan(20000, 5000)
	s.Paid = NewPaid("pay", today, s.Plan)
	if h := BuildHome([]HomePlan{s}, today, time.Sunday); h.Pace.NeededPerDay != 0 || len(h.Shelf) != 0 || len(h.FundedLater) != 0 || h.Week.Remaining != 0 {
		t.Errorf("split: %+v", h)
	}
}

func TestBuildAccount(t *testing.T) {
	today := day("2026-12-24")
	rent := splitPlan(20000, 5000)
	for id, m := range rent.Targets {
		m.AccountID = "acct"
		rent.Targets[id] = m
	}
	plans := []HomePlan{rent, phone(26000, "2026-12-23")}
	saved := []LedgerEvent{flow(0, "e1", "phone", 26000, ""), flow(1, "e2", "rent", 25000, "")}
	build := func(e ...LedgerEvent) AccountDetails {
		return BuildAccount("acct", "Checking", plans, append(append([]LedgerEvent{}, saved...), e...), today, time.Sunday)
	}

	d := build()
	if d.Gap != nil || d.Balance != 51000 || len(d.Targets) != 2 || d.Targets[0].Name != "Phone" || d.Targets[0].DaysLeft != -1 || !d.Targets[1].WholeBill || d.History[0].ID != "e2" {
		t.Errorf("untouched: %+v", d)
	}
	// Exactly the past-due phone bill is missing.
	d = build(adjust(5, "a", 25000))
	if g := d.Gap; g == nil || g.Kind != GapShort || g.Amount != 26000 || g.Paid == nil || !g.PaidExact || g.AdjustmentID != "a" {
		t.Errorf("short: %+v", d.Gap)
	}
	if h := d.History[0]; h.Kind != EventAdjustment || h.Change != -26000 || h.BalanceWithout == nil || *h.BalanceWithout != 51000 {
		t.Errorf("adjustment row: %+v", h)
	}
	// More money than the rent still needs ($150): only that much fits.
	d = build(adjust(5, "a", 81000))
	if g := d.Gap; g == nil || g.Kind != GapExtra || g.Amount != 30000 || g.Assignable != 15000 || g.Paid != nil {
		t.Errorf("extra: %+v", d.Gap)
	}
	// Once assigned, the adjustment isn't listed: the deduct is.
	d = build(adjust(5, "a", 50000), flow(6, "e3", "rent", -1000, "a"))
	if d.Gap != nil || d.History[0].ID != "e3" || !d.History[0].FromAdjustment || d.History[1].ID != "e2" {
		t.Errorf("assigned: %+v", d)
	}
}
