package money

import (
	"testing"
	"time"
)

func jan(day int) Date { return DateOf(2027, time.January, day) }
func feb(day int) Date { return DateOf(2027, time.February, day) }

var monthly = &Recurrence{Unit: "month", Every: 1}

// bill is one occurrence of a bill split into slices due on days, with even
// goals and the given amounts saved. Slice IDs are id+"1", id+"2"...
func bill(id, name string, each Cents, starts Date, days []Date, funded ...Cents) HomePlan {
	p := HomePlan{
		BillID: id, Repeats: monthly, FirstDue: days[len(days)-1],
		Plan: PlanInput{Total: each * Cents(len(days)), StartsOn: starts}, Targets: map[string]TargetMeta{},
	}
	for i, day := range days {
		s := SliceInput{ID: id + string(rune('1'+i)), Number: i + 1, DueOn: day, Goal: each}
		if i < len(funded) {
			s.Funded = funded[i]
		}
		p.Plan.Slices = append(p.Plan.Slices, s)
		p.Targets[s.ID] = TargetMeta{Name: name}
	}
	return p
}

func add(target string, on Date, amount Cents) EntryRecord {
	return EntryRecord{Kind: KindAdd, On: on, Amount: amount, Lines: []EntryLine{{TargetID: target, Change: amount}}}
}

func month(t *testing.T, today, m Date, saved Cents, entries []EntryRecord, plans ...HomePlan) Month {
	t.Helper()
	return BuildMonth(MonthInput{Plans: plans, Month: m, Today: today, WeekStartsOn: time.Sunday, SplitThreshold: DefaultSplitThreshold, Deposits: saved, Entries: entries})
}

func item(t *testing.T, list []MonthItem, name string) MonthItem {
	t.Helper()
	for _, it := range list {
		if it.Name == name {
			return it
		}
	}
	t.Fatalf("no %s in %+v", name, list)
	return MonthItem{}
}

func TestParseMonth(t *testing.T) {
	if m, err := ParseMonth("2027-01"); err != nil || m != jan(1) {
		t.Fatalf("got %s, %v", m, err)
	}
	for _, bad := range []string{"", "2027", "2027-13", "2027-1", "2027-01-05", "January"} {
		if _, err := ParseMonth(bad); err == nil {
			t.Errorf("%q: want an error", bad)
		}
	}
}

func TestMonthRange(t *testing.T) {
	first, last := MonthRange([]HomePlan{single("a", "A", 1, 0, DateOf(2026, time.November, 20), jan(20))}, jan(31))
	if first != DateOf(2026, time.November, 1) || last != DateOf(2028, time.January, 1) {
		t.Fatalf("got %s..%s", first, last)
	}
	if first, _ := MonthRange(nil, jan(31)); first != jan(1) {
		t.Fatalf("no plans: got %s", first)
	}
}

// Wed Jan 13 2027; the week is Jan 10..16.
func TestThisMonth(t *testing.T) {
	today := jan(13)
	plans := []HomePlan{
		bill("m", "Mortgage", 60000, DateOf(2026, time.December, 28), []Date{jan(1), jan(8), jan(15), jan(22), jan(29), feb(5)}, 60000, 60000, 20000),
		single("geico", "Geico", 19000, 19000, jan(1), jan(2)),
		single("tmo", "T-Mobile", 26000, 0, jan(1), jan(21)),
		single("old", "Old gym", 3000, 1000, DateOf(2026, time.December, 1), DateOf(2026, time.December, 30)), // late
		single("later", "Trip", 50000, 0, jan(1), feb(20)),
	}
	m := month(t, today, today, 130000, nil, plans...)
	if m.When != MonthCurrent || m.Month != "2027-01" || m.FirstMonth != "2026-12" || m.LastMonth != "2028-01" {
		t.Fatalf("got %+v", m)
	}
	if len(m.Items) != 4 || m.Items[0].Name != "Geico" && m.Items[0].Name != "Old gym" {
		t.Fatalf("items %+v", m.Items)
	}
	// 5 of the Mortgage's 6 slices, Geico, T-Mobile and the late gym.
	if m.Needed != 5*60000+19000+26000+3000 || m.Made != 140000+19000+1000 || m.FundedCount != 1 || m.FundedDollars != 190 || m.AllFunded {
		t.Fatalf("needed %d made %d funded %d", m.Needed, m.Made, m.FundedCount)
	}

	mo := item(t, m.Items, "Mortgage")
	if mo.DueOn != jan(15) || mo.DaysLeft != 2 || mo.SlicesFunded != 2 || len(mo.Slices) != 5 || mo.TargetID != "m3" || mo.Dollars.Next != 400 || mo.Status != MonthItemOpen {
		t.Fatalf("mortgage %+v", mo)
	}
	if mo.LaterBill == nil || mo.LaterBill.Slices != 5 || mo.LaterBill.DueOn != feb(5) {
		t.Fatalf("later bill %+v", mo.LaterBill)
	}
	if gym := item(t, m.Items, "Old gym"); gym.Status != MonthItemLate || gym.DaysLeft != -14 {
		t.Fatalf("gym %+v", gym)
	}

	// Today's mark: due before this week (2 slices, Geico, the late gym) plus
	// the week's own mark, so Month and Week agree.
	week := homeOf(plans, today, time.Sunday).Week
	if want := Cents(120000+19000) + week.IdealToday; m.IdealToday != want {
		t.Fatalf("mark %d, want %d", m.IdealToday, want)
	}

	// $20 late now, +$260 by the 21st (9 days). The Mortgage is due Feb 5, so
	// all of its slices count in February's pace.
	if m.Pace.NeededPerDay != 3112 || m.PaceThrough != "2027-01" {
		t.Fatalf("needed pace %d through %s", m.Pace.NeededPerDay, m.PaceThrough)
	}
	if m.Pace.ActualPerDay != 10000 || m.Pace.Days != 13 {
		t.Fatalf("actual pace %+v", m.Pace)
	}

	if len(m.Peek) != 1 || m.Peek[0].Name != "Mortgage" || m.Peek[0].Slices[0].Number != 6 || m.Peek[0].TargetID != "m6" {
		t.Fatalf("peek %+v", m.Peek)
	}
}

func TestFirstMonthPaceStartsWithSaving(t *testing.T) {
	m := month(t, jan(13), jan(1), 10000, nil, single("a", "A", 50000, 10000, jan(10), jan(20)))
	if m.Pace.Days != 4 || m.Pace.ActualPerDay != 2500 || m.Pace.Since != jan(10) {
		t.Fatalf("got %+v", m.Pace)
	}
}

// A slice whose day passed counts only what it got; its shortfall is already
// in the goals of the slices ahead.
func TestThisMonthRolledOver(t *testing.T) {
	p := bill("m", "Mortgage", 60000, jan(1), []Date{jan(8), jan(15), jan(22)}, 20000)
	m := month(t, jan(13), jan(1), 20000, nil, p)
	if m.Needed != 180000 || m.Made != 20000 || item(t, m.Items, "Mortgage").Moved != 0 {
		t.Fatalf("got %+v", m)
	}

	// Slices left in January and February: January's still has it in hand.
	p = bill("m", "Mortgage", 60000, jan(1), []Date{jan(22), jan(29), feb(5)}, 20000)
	if it := item(t, month(t, jan(25), jan(1), 20000, nil, p).Items, "Mortgage"); it.Status != MonthItemOpen || it.Moved != 0 || it.MovedTo != "" {
		t.Fatalf("got %+v", it)
	}

	// Every slice left is next month: nothing more to do in January.
	p = bill("m", "Mortgage", 60000, jan(1), []Date{jan(29), feb(5)}, 20000)
	m = month(t, jan(30), jan(1), 20000, nil, p)
	it := item(t, m.Items, "Mortgage")
	if it.Status != MonthItemMoved || it.Moved != 40000 || it.MovedTo != "2027-02" || m.Remaining != 0 || m.AllFunded {
		t.Fatalf("got %+v", it)
	}
}

func TestPastMonth(t *testing.T) {
	dec := func(day int) Date { return DateOf(2026, time.December, day) }
	today := jan(13)
	plans := []HomePlan{
		// One slice short in the middle, then paid in full by its last day.
		bill("m", "Mortgage", 60000, dec(1), []Date{dec(4), dec(11), dec(18)}, 60000, 10000, 110000),
		single("tmo", "T-Mobile", 26000, 26000, dec(1), dec(21)),
		// Short on Dec 26, with slices still ahead in January.
		bill("tax", "Property Tax", 22000, dec(20), []Date{dec(26), jan(15), jan(22)}, 13600),
	}
	entries := []EntryRecord{
		add("m1", dec(3), 60000), add("m2", dec(10), 10000), add("m3", dec(17), 110000),
		add("tmo", dec(20), 20000), add("tmo", dec(23), 6000), add("tax1", dec(24), 13600),
	}
	m := month(t, today, dec(1), 219600, entries, plans...)
	if m.When != MonthPast || m.FundedCount != 2 || m.AllFunded || m.MovedTo != "2027-01" {
		t.Fatalf("got %+v", m)
	}
	// The Mortgage's own catch-up isn't counted twice.
	if m.Needed != 180000+26000+22000 || m.Made != 180000+26000+13600 || m.Dollars.Remaining != 84 {
		t.Fatalf("needed %d made %d", m.Needed, m.Made)
	}
	if mo := item(t, m.Items, "Mortgage"); mo.Status != MonthItemFunded || mo.DaysLate != 0 || mo.DueOn != dec(4) {
		t.Fatalf("mortgage %+v", mo)
	}
	if tm := item(t, m.Items, "T-Mobile"); tm.DaysLate != 2 {
		t.Fatalf("t-mobile %+v", tm)
	}
	if tax := item(t, m.Items, "Property Tax"); tax.Status != MonthItemMoved || tax.Moved != 8400 {
		t.Fatalf("tax %+v", tax)
	}
	if m.Pace.Days != 31 || m.Pace.ActualPerDay != 219600/31 || m.Pace.NeededPerDay != ceilDiv(m.Needed, 31) {
		t.Fatalf("pace %+v", m.Pace)
	}
	if len(m.Planned) != 0 || len(m.Peek) != 0 {
		t.Fatalf("a past month plans nothing: %+v", m)
	}

	// Still unpaid: December says it moved to today's month, January holds it.
	late := single("gym", "Gym", 5000, 2000, dec(1), dec(30))
	if g := item(t, month(t, today, dec(1), 0, nil, late).Items, "Gym"); g.Status != MonthItemMoved || g.Moved != 3000 || g.MovedTo != "2027-01" {
		t.Fatalf("gym in December %+v", g)
	}
	if g := item(t, month(t, today, jan(1), 0, nil, late).Items, "Gym"); g.Status != MonthItemLate {
		t.Fatalf("gym in January %+v", g)
	}
}

func TestFutureMonthPlansRepeats(t *testing.T) {
	today := jan(13)
	mortgage := bill("m", "Mortgage", 62500, jan(1), []Date{jan(15), jan(22), feb(1)}, 10000)
	mortgage.FirstDue = feb(1)
	plans := []HomePlan{
		mortgage, // $1,875 a month; next due Mar 1
		{BillID: "geico", Repeats: monthly, FirstDue: jan(31), Plan: single("g", "Geico", 19346, 0, jan(1), jan(31)).Plan, Targets: meta("Geico", "g")},
		single("once", "Trip", 10000, 4000, jan(1), feb(10)),
	}
	m := month(t, today, feb(1), 13000, nil, plans...)
	if m.When != MonthFuture || len(m.Planned) != 0 {
		t.Fatalf("got %+v", m)
	}
	// Mar 1's bill splits over Feb 8, 15, 22 and Mar 1: three land in February.
	mo := item(t, m.Items, "Mortgage")
	if len(mo.Slices) != 4 || mo.DueOn != feb(1) || mo.LaterBill == nil || mo.LaterBill.Slices != 3 || mo.LaterBill.DueOn != DateOf(2027, time.March, 1) || mo.TargetID != "m3" {
		t.Fatalf("mortgage %+v", mo)
	}
	// Due the 31st, so the 28th in February.
	if g := item(t, m.Items, "Geico"); g.DueOn != feb(28) || g.Status != MonthItemPlanned || g.TargetID != "" || g.Goal != 19346 {
		t.Fatalf("geico %+v", g)
	}
	if tr := item(t, m.Items, "Trip"); tr.Status != MonthItemOpen || tr.TargetID != "once" {
		t.Fatalf("trip %+v", tr)
	}
	// The steepest stretch to the end of February is the first: $525 by Friday.
	if m.Made != 4000 || m.Pace.NeededPerDay != 17500 || m.Pace.ActualPerDay != 1000 {
		t.Fatalf("made %d pace %+v", m.Made, m.Pace)
	}

	// 12 months out it still repeats, unless the bill ended.
	far := DateOf(2028, time.January, 1)
	if g := item(t, month(t, today, far, 0, nil, plans...).Items, "Geico"); g.DueOn != DateOf(2028, time.January, 31) {
		t.Fatalf("geico in 12 months %+v", g)
	}
	end := DateOf(2027, time.June, 30)
	plans[1].EndsOn = &end
	for _, it := range month(t, today, far, 0, nil, plans...).Items {
		if it.Name == "Geico" {
			t.Fatal("geico ended in June")
		}
	}
}

// A weekly target comes around again this month: listed, but not in the
// totals, since it can't take money until it starts.
func TestThisMonthPlannedApart(t *testing.T) {
	p := single("w", "Groceries", 10000, 10000, jan(8), jan(14))
	p.BillID, p.Repeats, p.FirstDue = "w", &Recurrence{Unit: "week", Every: 1}, jan(14)
	m := month(t, jan(13), jan(1), 10000, nil, p)
	if len(m.Items) != 1 || m.Needed != 10000 || !m.AllFunded {
		t.Fatalf("items %+v", m)
	}
	if len(m.Planned) != 1 || len(m.Planned[0].Slices) != 2 || m.Planned[0].DueOn != jan(21) || m.Planned[0].Goal != 20000 {
		t.Fatalf("planned %+v", m.Planned)
	}
	if len(m.Peek) != 1 || m.Peek[0].DueOn != feb(4) || m.Peek[0].Status != MonthItemPlanned {
		t.Fatalf("peek %+v", m.Peek)
	}
}

func TestEmptyMonth(t *testing.T) {
	m := month(t, jan(13), DateOf(2027, time.April, 1), 0, nil)
	if len(m.Items) != 0 || m.AllFunded || m.Needed != 0 || m.Pace.NeededPerDay != 0 {
		t.Fatalf("got %+v", m)
	}
}
