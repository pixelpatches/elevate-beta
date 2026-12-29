package money

import (
	"testing"
	"time"
)

func mar(day int) Date { return DateOf(2027, time.March, day) }

func TestHomePace(t *testing.T) {
	// Weeks start on Sunday. Jan 13 2027 is a Wednesday, its week Jan 10..16.
	cases := []struct {
		name    string
		today   Date
		plans   []HomePlan
		scope   PaceScope
		needed  Cents
		through string
		month   Cents
		funded  []string
	}{
		{"nothing at all", jan(13), nil, PaceForMonth, 0, "", 0, nil},
		{
			"the week still needs money", jan(13),
			[]HomePlan{single("a", "Phone", 9000, 0, jan(1), jan(15)), single("b", "Car", 40000, 0, jan(1), jan(27)), single("c", "Trip", 90000, 0, jan(1), mar(20))},
			// $90 over 3 days; $490 over 15. March doesn't raise either.
			PaceForWeek, 3000, "2027-01", 3267, nil,
		},
		{
			"the week is funded", jan(13),
			[]HomePlan{single("a", "Phone", 9000, 9000, jan(1), jan(15)), single("b", "Car", 40000, 0, jan(1), jan(27))},
			PaceForMonth, 2667, "2027-01", 2667, nil,
		},
		{
			"nothing due this week", jan(4),
			[]HomePlan{single("b", "Car", 48000, 0, jan(1), jan(27))},
			PaceForMonth, 2000, "2027-01", 2000, nil,
		},
		{
			"January is funded, so it moves to February", jan(13),
			[]HomePlan{single("a", "Phone", 9000, 9000, jan(1), jan(15)), single("b", "Rent", 47000, 0, jan(1), feb(28)), single("c", "Trip", 90000, 0, jan(1), mar(20))},
			PaceForMonth, 1000, "2027-02", 1000, []string{"2027-01"},
		},
		{
			"two months funded", jan(13),
			[]HomePlan{single("a", "Phone", 9000, 9000, jan(1), jan(15)), single("b", "Rent", 47000, 47000, jan(1), feb(28)), single("c", "Trip", 67000, 0, jan(1), mar(20))},
			PaceForMonth, 1000, "2027-03", 1000, []string{"2027-01", "2027-02"},
		},
		{
			"a month with nothing due isn't called funded", jan(13),
			[]HomePlan{single("c", "Trip", 67000, 0, jan(1), mar(20))},
			PaceForMonth, 1000, "2027-03", 1000, nil,
		},
		{
			// 15 days left in January: not yet the last two weeks.
			"before the last two weeks", jan(17),
			[]HomePlan{single("a", "Phone", 10000, 0, jan(1), jan(28)), single("b", "Rent", 140000, 0, jan(1), feb(1))},
			PaceForMonth, 834, "2027-01", 834, nil,
		},
		{
			// $1,500 over 13 days beats $100 over 9.
			"the last two weeks count next month", jan(20),
			[]HomePlan{single("a", "Phone", 10000, 0, jan(1), jan(28)), single("b", "Rent", 140000, 0, jan(1), feb(1))},
			PaceForMonth, 11539, "2027-02", 11539, nil,
		},
		{
			"the last two weeks don't reach past next month", jan(20),
			[]HomePlan{single("a", "Phone", 10000, 0, jan(1), jan(29)), single("c", "Trip", 90000, 0, jan(1), mar(20))},
			PaceForMonth, 1000, "2027-01", 1000, nil,
		},
		{
			// Slices on Feb 8, 15, 22 and Mar 1: the whole bill counts in March.
			"a split bill counts in the month it's due", feb(1),
			[]HomePlan{bill("r", "Rent", 35000, feb(1), []Date{feb(8), feb(15), feb(22), mar(1)}, 35000), single("a", "Phone", 10000, 0, feb(1), feb(20))},
			PaceForMonth, 500, "2027-02", 500, nil,
		},
		{
			// Its slice still counts in the week it's due.
			"a later bill's slice this week", feb(1),
			[]HomePlan{bill("r", "Rent", 35000, feb(1), []Date{feb(5), feb(12), feb(19), feb(26), mar(5)}), single("a", "Phone", 10000, 0, feb(1), feb(20))},
			PaceForWeek, 7000, "2027-02", 500, nil,
		},
		{
			"late money is needed now", jan(13),
			[]HomePlan{single("a", "Gym", 3000, 1000, DateOf(2026, time.December, 1), DateOf(2026, time.December, 30))},
			PaceForWeek, 2000, "2027-01", 2000, nil,
		},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			h := homeOf(c.plans, c.today, time.Sunday)
			if h.PaceFor != c.scope || h.Pace.NeededPerDay != c.needed || h.Pace.Dollars.NeededPerDay != RoundUpDollars(c.needed) {
				t.Errorf("card = %s %+v, want %s %d", h.PaceFor, h.Pace, c.scope, c.needed)
			}
			mp := h.MonthPace
			if mp.Through != c.through || mp.NeededPerDay != c.month || mp.Dollars.NeededPerDay != RoundUpDollars(c.month) {
				t.Errorf("month pace = %+v, want %d through %s", mp, c.month, c.through)
			}
			if mp.Funded == nil || len(mp.Funded) != len(c.funded) {
				t.Fatalf("funded = %v, want %v", mp.Funded, c.funded)
			}
			for i := range c.funded {
				if mp.Funded[i] != c.funded[i] {
					t.Errorf("funded = %v, want %v", mp.Funded, c.funded)
				}
			}
		})
	}
}

// A repeat with no targets yet still counts, so the next month never looks
// empty. This month's own don't: they can't take money until they start.
func TestHomePaceCountsPlannedRepeats(t *testing.T) {
	rent := single("r", "Rent", 30000, 30000, jan(1), jan(5))
	rent.BillID, rent.Repeats, rent.FirstDue = "r", monthly, jan(5)
	food := single("f", "Food", 5000, 5000, jan(8), jan(14))
	food.BillID, food.Repeats, food.FirstDue = "f", &Recurrence{Unit: "week", Every: 1}, jan(14)
	h := homeOf([]HomePlan{rent, food}, jan(12), time.Sunday)
	// By Feb 4 one Food ($50), by Feb 5 Rent too ($350 over 25 days), by
	// Feb 25 four Foods ($500 over 45).
	if h.MonthPace.Through != "2027-02" || h.MonthPace.NeededPerDay != 1400 {
		t.Fatalf("month pace = %+v", h.MonthPace)
	}
	if len(h.MonthPace.Funded) != 1 || h.MonthPace.Funded[0] != "2027-01" {
		t.Fatalf("funded = %v", h.MonthPace.Funded)
	}

	// Over the split threshold: with no weekly targets yet, all $800 counts on
	// Feb 1, 21 days from Jan 12.
	big := single("b", "Loan", 80000, 80000, DateOf(2026, time.December, 1), jan(1))
	big.BillID, big.Repeats, big.FirstDue = "b", monthly, jan(1)
	h = homeOf([]HomePlan{big}, jan(12), time.Sunday)
	if h.MonthPace.Through != "2027-02" || h.MonthPace.NeededPerDay != ceilDiv(80000, 21) {
		t.Fatalf("split bill = %+v", h.MonthPace)
	}
}

func TestRecentPace(t *testing.T) {
	for _, c := range []struct {
		name         string
		first, since Date
		days         int
		perDay       Cents
	}{
		{"four full weeks", DateOf(2026, time.November, 2), jan(4), 28, 2000},
		{"first deposit 28 days ago", jan(4), jan(4), 28, 2000},
		{"27 days ago", jan(5), jan(5), 27, 56000 / 27},
		{"10 days ago", jan(22), jan(22), 10, 5600},
		{"a week ago", jan(25), jan(25), 7, 8000},
		{"today: still a week", jan(31), jan(25), 7, 8000},
	} {
		h := BuildHome(HomeInput{Today: jan(31), Deposits: 56000, FirstDeposit: c.first})
		if h.Pace.Since != c.since || h.Pace.Days != c.days || h.Pace.ActualPerDay != c.perDay {
			t.Errorf("%s: pace = %+v", c.name, h.Pace)
		}
	}
	if RecentFrom(jan(31)) != jan(4) {
		t.Fatal(RecentFrom(jan(31)))
	}
}

// Funding January moves the pace to February. Both numbers then cover
// February, or the pace would seem to rise when money goes in.
func TestPreviewPaceCoversTheSameMonths(t *testing.T) {
	plans := []HomePlan{single("a", "Phone", 9000, 0, jan(1), jan(15)), single("b", "Rent", 94000, 0, jan(1), feb(28))}
	in := homeIn(plans, jan(13), time.Sunday)
	p := PreviewEntry(in, KindAdd, 9000, []Allocation{{"a", 9000}})
	if p.PaceThrough != "2027-02" || p.Pace.Before.NeededPerDay != 3000 || p.Pace.After.NeededPerDay != 2000 {
		t.Fatalf("add: %s %+v", p.PaceThrough, p.Pace)
	}
	in.Plans = ApplyEntry(plans, KindAdd, []Allocation{{"a", 9000}})
	p = PreviewEntry(in, KindDeduct, 9000, []Allocation{{"a", 9000}})
	if p.PaceThrough != "2027-02" || p.Pace.Before.NeededPerDay != 2000 || p.Pace.After.NeededPerDay != 3000 || p.Pace.After.Dollars.NeededPerDay != 30 {
		t.Fatalf("deduct: %s %+v", p.PaceThrough, p.Pace)
	}
}

func TestMonthPace(t *testing.T) {
	plans := []HomePlan{
		single("a", "Phone", 9000, 9000, jan(1), jan(15)),
		single("b", "Car", 47000, 0, jan(1), feb(28)),
		single("c", "Trip", 134000, 0, jan(1), mar(20)),
	}
	cases := []struct {
		name    string
		show    Date
		needed  Cents
		through string
		covered bool
	}{
		{"covered", jan(1), 0, "2027-01", true},
		{"ahead", feb(1), 1000, "2027-02", false},
		// $1,810 over 67 days: the months before it are in there.
		{"further ahead", mar(1), 2702, "2027-03", false},
	}
	for _, c := range cases {
		m := month(t, jan(13), c.show, 0, nil, plans...)
		if m.Pace.NeededPerDay != c.needed || m.PaceThrough != c.through || m.PaceCovered != c.covered {
			t.Errorf("%s: %d through %s, covered %v", c.name, m.Pace.NeededPerDay, m.PaceThrough, m.PaceCovered)
		}
	}
	if h := homeOf(plans, jan(13), time.Sunday); h.MonthPace.NeededPerDay != 1000 {
		t.Fatalf("Home and the Month view differ: %+v", h.MonthPace)
	}

	// Only slices of March's bill are left in February: never "covered".
	rent := bill("r", "Rent", 35000, feb(1), []Date{feb(8), feb(15), feb(22), mar(1)})
	// By Mar 1, $1,400 over 29 days.
	m := month(t, feb(1), feb(1), 0, nil, rent)
	if m.PaceCovered || m.PaceThrough != "2027-03" || m.Pace.NeededPerDay != 4828 {
		t.Fatalf("a later bill's slices: %+v through %s", m.Pace, m.PaceThrough)
	}
}
