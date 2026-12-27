package money

import (
	"testing"
	"time"
)

// entryPlans: Wednesday Dec 9 (week Dec 6..12).
//   - Mortgage: 4 x $250 slices (Dec 6, 13, 20, 27); slice 1 funded, slice 2 has $50.
//   - Geico $180 due Dec 11 (this week), $60 saved.
//   - Couch $600 due Feb 1, nothing saved.
//   - Gym $90 due Dec 30, fully funded.
func entryPlans() []HomePlan {
	return []HomePlan{
		{BillID: "bill-m", Plan: fourSlices(25000, 5000), Targets: meta("Mortgage", "a", "b", "c", "d")},
		single("geico", "Geico", 18000, 6000, d(time.December, 1), d(time.December, 11)),
		single("couch", "Couch", 60000, 0, d(time.December, 1), DateOf(2027, time.February, 1)),
		single("gym", "Gym", 9000, 9000, d(time.December, 1), d(time.December, 30)),
	}
}

func ids(rows []PickTarget) []string {
	out := make([]string, len(rows))
	for i, r := range rows {
		out[i] = r.TargetID
	}
	return out
}

func eq(a, b []string) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

func TestPickList(t *testing.T) {
	today := d(time.December, 9)
	add := PickList(entryPlans(), KindAdd, today, time.Sunday)
	// One open slice per plan, soonest due first; funded Gym isn't offered.
	if got, want := ids(add), []string{"geico", "b", "couch"}; !eq(got, want) {
		t.Fatalf("add list = %v, want %v", got, want)
	}
	if !add[0].ThisWeek || add[1].ThisWeek {
		t.Fatalf("this_week flags wrong: %+v", add[:2])
	}

	ded := PickList(entryPlans(), KindDeduct, today, time.Sunday)
	// Every target holding its own money; Couch has none.
	if got, want := ids(ded), []string{"a", "geico", "b", "gym"}; !eq(got, want) {
		t.Fatalf("deduct list = %v, want %v", got, want)
	}
	if ded[0].Deductible != 25000 || ded[2].Deductible != 5000 {
		t.Fatalf("deductible wrong: %+v", ded)
	}
}

func TestSuggestAdd(t *testing.T) {
	today := d(time.December, 9)
	rows := PickList(entryPlans(), KindAdd, today, time.Sunday)
	// This week first (Geico needs $120), then soonest due (Mortgage slice 2 needs $200), then Couch.
	s := Suggest(rows, KindAdd, 40000)
	want := []Allocation{{"geico", 12000}, {"b", 20000}, {"couch", 8000}}
	if len(s.Allocations) != len(want) || s.Left != 0 {
		t.Fatalf("got %+v", s)
	}
	for i := range want {
		if s.Allocations[i] != want[i] {
			t.Fatalf("line %d = %+v, want %+v", i, s.Allocations[i], want[i])
		}
	}
	// More than everything needs: the rest is left to place by hand.
	s = Suggest(rows, KindAdd, 100000)
	if s.Left != 100000-12000-20000-60000 {
		t.Fatalf("left = %d", s.Left)
	}
}

func TestSuggestDeduct(t *testing.T) {
	today := d(time.December, 9)
	rows := PickList(entryPlans(), KindDeduct, today, time.Sunday)
	// Due last first among open targets: Mortgage slice 2 ($50). Then this
	// week's and funded ones, due last first: Gym ($90), Geico ($60), slice 1.
	s := Suggest(rows, KindDeduct, 20000)
	want := []Allocation{{"b", 5000}, {"gym", 9000}, {"geico", 6000}}
	if len(s.Allocations) != len(want) || s.Left != 0 {
		t.Fatalf("got %+v", s)
	}
	for i := range want {
		if s.Allocations[i] != want[i] {
			t.Fatalf("line %d = %+v, want %+v", i, s.Allocations[i], want[i])
		}
	}
	// Can't take more than everything holds.
	s = Suggest(rows, KindDeduct, 100000)
	if s.Left != 100000-25000-6000-5000-9000 {
		t.Fatalf("left = %d", s.Left)
	}
}

func TestPreviewAdd(t *testing.T) {
	today := d(time.December, 9)
	lines := []Allocation{{"geico", 12000}, {"b", 2000}}
	p := PreviewEntry(homeIn(entryPlans(), today, time.Sunday), KindAdd, 14000, lines)
	if len(p.Targets) != 2 {
		t.Fatalf("targets = %+v", p.Targets)
	}
	g := p.Targets[0]
	if g.Change != 12000 || g.Before.Credited != 6000 || g.After.Credited != 18000 || g.After.Status != SliceFunded {
		t.Fatalf("geico = %+v", g)
	}
	// This week's gauge: Mortgage slice 1 ($250, funded) + Geico ($180).
	if p.Week.Before.Made != 31000 || p.Week.After.Made != 43000 || !p.Week.After.AllFunded || p.Week.Before.AllFunded {
		t.Fatalf("week = %+v", p.Week)
	}
	if p.Pace.After.NeededPerDay >= p.Pace.Before.NeededPerDay {
		t.Fatalf("needed pace should drop: %+v", p.Pace)
	}
	if d := p.Pace.Before.Dollars; d.NeededPerDay != RoundUpDollars(p.Pace.Before.NeededPerDay) || d.ActualPerDay != RoundDownDollars(p.Pace.Before.ActualPerDay) {
		t.Fatalf("pace dollars = %+v for %+v", d, p.Pace.Before)
	}
	if p.AccountID != "acct" {
		t.Fatalf("shared account not recorded: %q", p.AccountID)
	}
}

func TestPreviewDeductFromSlice(t *testing.T) {
	today := d(time.December, 9)
	// Fund slice 2 (due Dec 13) fully first.
	plans := entryPlans()
	plans[0].Plan.Slices[1].Funded = 25000
	p := PreviewEntry(homeIn(plans, today, time.Sunday), KindDeduct, 10000, []Allocation{{"b", 10000}})
	m := p.Targets[0]
	if m.Change != -10000 || m.Before.Status != SliceFunded || m.After.Status != SliceOpen || m.After.Remaining != 10000 {
		t.Fatalf("slice 2 = %+v", m)
	}
	// If slice 2 isn't topped up by Dec 13, its $100 spreads over slices 3 and 4.
	if len(m.CatchUp) != 2 {
		t.Fatalf("catch_up = %+v", m.CatchUp)
	}
	for _, c := range m.CatchUp {
		if c.GoalNow != 25000 || c.GoalIfMissed != 30000 {
			t.Fatalf("catch-up slice = %+v", c)
		}
	}
	if m.PlanPace.After.NeededPerDay <= m.PlanPace.Before.NeededPerDay {
		t.Fatalf("plan pace should rise: %+v", m.PlanPace)
	}
}

func TestPreviewDeductLastSliceHasNoCatchUp(t *testing.T) {
	today := d(time.December, 9)
	p := PreviewEntry(homeIn(entryPlans(), today, time.Sunday), KindDeduct, 3000, []Allocation{{"gym", 3000}})
	if len(p.Targets[0].CatchUp) != 0 {
		t.Fatalf("one-slice target has no catch-up: %+v", p.Targets[0].CatchUp)
	}
}

func TestApplyEntryDoesNotChangeInput(t *testing.T) {
	plans := entryPlans()
	_ = ApplyEntry(plans, KindAdd, []Allocation{{"geico", 100}})
	if plans[1].Plan.Slices[0].Funded != 6000 {
		t.Fatal("input plans changed")
	}
}
