package money

import (
	"testing"
	"time"
)

func names(cs []Card) []string {
	out := make([]string, len(cs))
	for i, c := range cs {
		out[i] = c.Name
	}
	return out
}

func meta(name string, ids ...string) map[string]TargetMeta {
	m := map[string]TargetMeta{}
	for _, id := range ids {
		m[id] = TargetMeta{Name: name, AccountID: "acct"}
	}
	return m
}

func single(id, name string, goal, funded Cents, starts, due Date) HomePlan {
	return HomePlan{
		Plan:    PlanInput{Total: goal, StartsOn: starts, Slices: []SliceInput{{ID: id, Number: 1, DueOn: due, Goal: goal, Funded: funded}}},
		Targets: meta(name, id),
	}
}

func TestWeekBounds(t *testing.T) {
	// Thu Dec 10 2026 -> Sun Dec 6 .. Sat Dec 12.
	s, e := WeekBounds(d(time.December, 10), time.Sunday)
	if s != d(time.December, 6) || e != d(time.December, 12) {
		t.Fatalf("got %s..%s", s, e)
	}
	s, _ = WeekBounds(d(time.December, 6), time.Sunday)
	if s != d(time.December, 6) {
		t.Fatalf("a Sunday starts its own week, got %s", s)
	}
	s, _ = WeekBounds(d(time.December, 6), time.Monday)
	if s != d(time.November, 30) {
		t.Fatalf("Monday weeks: got %s", s)
	}
}

func TestBuildHome(t *testing.T) {
	today := d(time.December, 9) // Wednesday; week is Dec 6..12
	mortgage := HomePlan{BillID: "bill-m", Plan: fourSlices(25000, 5000), Targets: meta("Mortgage", "a", "b", "c", "d")}
	plans := []HomePlan{
		mortgage, // slice 1 funded Sun Dec 6 (this week); slice 2 due Dec 13 goes on the shelf
		single("geico", "Geico", 18000, 6000, d(time.December, 1), d(time.December, 11)),
		single("tmo", "T-Mobile", 9000, 9000, d(time.December, 1), d(time.December, 7)), // funded earlier this week
		single("couch", "Couch", 60000, 0, d(time.December, 1), DateOf(2027, time.February, 1)),
		single("gone", "Old gym", 3000, 0, d(time.November, 1), d(time.December, 1)), // late
	}
	plans[3].Targets["couch"] = TargetMeta{Name: "Couch", AccountID: "acct", UserPriority: true}
	h := BuildHome(plans, today, time.Sunday)

	want := []struct {
		name string
		p    Priority
		s    SliceStatus
	}{
		{"Old gym", PriorityLate, SliceLate},
		{"Mortgage", PriorityDueThisWeek, SliceFunded},
		{"T-Mobile", PriorityDueThisWeek, SliceFunded},
		{"Geico", PriorityDueThisWeek, SliceOpen},
		{"Couch", PriorityFlagged, SliceOpen},
	}
	if len(h.ComingUp) != len(want) {
		t.Fatalf("coming up = %v", names(h.ComingUp))
	}
	for i, w := range want {
		c := h.ComingUp[i]
		if c.Name != w.name || c.Priority != w.p || c.Status != w.s {
			t.Errorf("coming up %d = %s %s %s, want %+v", i, c.Name, c.Priority, c.Status, w)
		}
	}
	if got := names(h.Shelf); len(got) != 1 || got[0] != "Mortgage" {
		t.Fatalf("shelf = %v", got)
	}
	shelf := h.Shelf[0]
	if shelf.SliceNumber != 2 || shelf.Credited != 5000 || shelf.Bill == nil || shelf.Bill.Credited != 30000 {
		t.Fatalf("mortgage card = %+v bill %+v", shelf, shelf.Bill)
	}
	if got := names(h.NextWeek); len(got) != 1 || got[0] != "Mortgage" {
		t.Fatalf("next week = %v", got)
	}

	// Gauge covers system priorities only (late + due this week), not the
	// flagged couch: needed 30 + 250 + 90 + 180 = $550, made 0 + 250 + 90 + 60.
	if h.Week.Needed != 55000 || h.Week.Made != 40000 {
		t.Fatalf("week = %+v", h.Week)
	}
	// Today's mark: gym 30 (late) + Mortgage 250 and T-Mobile 90 (days
	// passed) + Geico 180 * 4/6 days.
	if h.Week.IdealToday != 3000+25000+9000+12000 || h.Week.ToTodaysMark != 9000 {
		t.Fatalf("ideal today = %d, to mark %d", h.Week.IdealToday, h.Week.ToTodaysMark)
	}
	if h.Week.Remaining != h.Week.Needed-h.Week.Made || h.Week.Standing != WeekBehind || h.Week.Dollars.ToTodaysMark != 90 {
		t.Fatalf("remaining %d, standing %s, dollars %+v", h.Week.Remaining, h.Week.Standing, h.Week.Dollars)
	}
	if h.AllFunded || h.NextUp != nil {
		t.Fatalf("all funded %v next up %v", h.AllFunded, h.NextUp)
	}
	if h.Pace.Since != d(time.November, 1) {
		t.Fatalf("pace since %s", h.Pace.Since)
	}
}

func TestBuildHomeQuietWeekShowsNextUp(t *testing.T) {
	today := d(time.December, 9)
	h := BuildHome([]HomePlan{
		single("couch", "Couch", 60000, 0, d(time.December, 1), DateOf(2027, time.February, 1)),
		single("tv", "TV", 30000, 0, d(time.December, 1), DateOf(2027, time.January, 10)),
	}, today, time.Sunday)
	if len(h.ComingUp) != 0 || h.NextUp == nil || h.NextUp.Name != "TV" || h.AllFunded {
		t.Fatalf("got coming up %v next up %+v", names(h.ComingUp), h.NextUp)
	}
	if got := names(h.Shelf); got[0] != "TV" || got[1] != "Couch" {
		t.Fatalf("shelf not soonest first: %v", got)
	}
}

func TestBuildHomeAllFunded(t *testing.T) {
	today := d(time.December, 9)
	h := BuildHome([]HomePlan{
		single("geico", "Geico", 18000, 18000, d(time.December, 1), d(time.December, 11)),
		single("tv", "TV", 30000, 0, d(time.December, 1), DateOf(2027, time.January, 10)),
	}, today, time.Sunday)
	if !h.AllFunded || h.Week.ToTodaysMark >= 0 {
		t.Fatalf("all funded %v, to mark %d", h.AllFunded, h.Week.ToTodaysMark)
	}
	if h.ComingUp[0].Dollars != (CardDollars{Goal: 180, Saved: 180, Remaining: 0}) {
		t.Fatalf("dollars %+v", h.ComingUp[0].Dollars)
	}
}

func TestBuildHomeFundedWithOddCents(t *testing.T) {
	h := BuildHome([]HomePlan{
		single("geico", "Geico", 19346, 19346, d(time.December, 1), d(time.December, 11)),
	}, d(time.December, 9), time.Sunday)
	if got := h.ComingUp[0].Dollars; got != (CardDollars{Goal: 194, Saved: 194}) {
		t.Fatalf("card dollars %+v", got)
	}
	if h.Week.Dollars.Made != 194 || h.Week.Dollars.Needed != 194 {
		t.Fatalf("week dollars %+v", h.Week.Dollars)
	}
}

func TestBuildHomeFlagEndsWhenFunded(t *testing.T) {
	today := d(time.December, 9)
	p := single("tv", "TV", 30000, 30000, d(time.December, 1), DateOf(2027, time.January, 10))
	p.Targets["tv"] = TargetMeta{Name: "TV", UserPriority: true}
	h := BuildHome([]HomePlan{p}, today, time.Sunday)
	if len(h.ComingUp) != 0 {
		t.Fatalf("funded flagged target still in coming up: %v", names(h.ComingUp))
	}
	if got := names(h.FundedLater); len(got) != 1 || got[0] != "TV" || h.FundedLater[0].UserPriority {
		t.Fatalf("funded later = %v", got)
	}
}

func TestBuildHomeFundedLater(t *testing.T) {
	today := d(time.December, 9) // week is Dec 6..12; slices due Dec 6, 13, 20, 27
	slices := meta("Mortgage", "a", "b", "c", "d")
	home := func(plans ...HomePlan) Home { return BuildHome(plans, today, time.Sunday) }

	h := home(
		single("tv", "TV", 30000, 30000, d(time.December, 1), DateOf(2027, time.January, 10)),
		single("water", "Water", 6000, 6000, d(time.December, 1), d(time.December, 13)),   // first day after this week
		single("geico", "Geico", 18000, 18000, d(time.December, 1), d(time.December, 12)), // last day of this week
		single("couch", "Couch", 60000, 59999, d(time.December, 1), DateOf(2027, time.February, 1)),
	)
	if got := names(h.FundedLater); len(got) != 2 || got[0] != "Water" || got[1] != "TV" {
		t.Fatalf("funded later = %v", got)
	}
	if got := names(h.Shelf); len(got) != 1 || got[0] != "Couch" {
		t.Fatalf("shelf = %v", got)
	}
	if h.Week.Needed != 18000 {
		t.Fatalf("funded later counted in the week: %+v", h.Week)
	}

	// Fully funded, but this week's slice already shows it in Coming up.
	if h := home(HomePlan{BillID: "m", Plan: fourSlices(25000, 25000, 25000, 25000), Targets: slices}); len(h.FundedLater) != 0 || len(h.ComingUp) != 1 {
		t.Fatalf("funded later = %v, coming up %v", names(h.FundedLater), names(h.ComingUp))
	}
	// Slice 2 is funded but slice 3 is open: the bill stays on the shelf.
	if h := home(HomePlan{BillID: "m", Plan: fourSlices(25000, 25000), Targets: slices}); len(h.FundedLater) != 0 || len(h.Shelf) != 1 {
		t.Fatalf("funded later = %v, shelf %v", names(h.FundedLater), names(h.Shelf))
	}
	// Nothing due this week and all funded: one card, for the next slice.
	h = BuildHome([]HomePlan{{BillID: "m", Plan: fourSlices(25000, 25000, 25000, 25000), Targets: slices}}, d(time.December, 1), time.Sunday)
	if len(h.FundedLater) != 1 || h.FundedLater[0].SliceNumber != 1 || len(h.ComingUp) != 0 {
		t.Fatalf("funded later = %+v", h.FundedLater)
	}
	if h := home(); h.FundedLater == nil {
		t.Fatal("funded later must be an empty list, not null")
	}
}

func TestBuildHomeDropsFinishedPlans(t *testing.T) {
	today := d(time.December, 9)
	h := BuildHome([]HomePlan{
		single("old", "Old", 5000, 5000, d(time.October, 1), d(time.November, 1)),
		single("tv", "TV", 30000, 0, d(time.December, 1), DateOf(2027, time.January, 10)),
	}, today, time.Sunday)
	if len(h.Shelf) != 1 || h.Pace.Since != d(time.December, 1) {
		t.Fatalf("shelf %v, pace since %s", names(h.Shelf), h.Pace.Since)
	}
}

func TestBlocks(t *testing.T) {
	cases := []struct {
		goal, credited Cents
		n              int
		toNext         Cents
	}{
		{26391, 15000, 11, 1795}, // T-Mobile on the board: $264 in 11 blocks, "$18 to the next block"
		{78575, 0, 12, 6548},     // Mortgage slice: capped at 12
		{78575, 45000, 12, 836},  // 7 blocks' edge is $458.36
		{2000, 500, 1, 1500},     // under $25: one block
		{20500, 20500, 9, 0},     // funded
		{10000, 2500, 4, 2500},   // exactly on an edge: the next whole block
	}
	for _, c := range cases {
		n, next := Blocks(c.goal, c.credited)
		if n != c.n || next != c.toNext {
			t.Errorf("Blocks(%d, %d) = %d, %d; want %d, %d", c.goal, c.credited, n, next, c.n, c.toNext)
		}
	}
}

func TestWeekStanding(t *testing.T) {
	for _, c := range []struct {
		toMark Cents
		want   WeekStanding
	}{{0, WeekOnPace}, {500, WeekOnPace}, {-500, WeekOnPace}, {501, WeekBehind}, {-501, WeekAhead}, {-26500, WeekAhead}} {
		if got := weekStanding(c.toMark); got != c.want {
			t.Errorf("weekStanding(%d) = %s, want %s", c.toMark, got, c.want)
		}
	}
}
