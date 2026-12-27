package money

import (
	"slices"
	"testing"
	"time"
)

func day(s string) Date {
	d, err := ParseDate(s)
	if err != nil {
		panic(err)
	}
	return d
}

// splitPlan is a $400 bill in two $200 weekly slices, started Dec 20.
func splitPlan(first, second Cents) HomePlan {
	return HomePlan{
		BillID: "b",
		Plan: PlanInput{Total: 40000, StartsOn: day("2026-12-20"), Slices: []SliceInput{
			{ID: "s1", Number: 1, DueOn: day("2026-12-24"), Goal: 20000, Funded: first},
			{ID: "s2", Number: 2, DueOn: day("2026-12-31"), Goal: 20000, Funded: second},
		}},
		Targets: map[string]TargetMeta{"s1": {Name: "Rent"}, "s2": {Name: "Rent"}},
	}
}

func TestSliceProgress(t *testing.T) {
	today := day("2026-12-22") // day 3 of slice 1's 5
	v := Resolve(splitPlan(10000, 0).Plan, today)

	p := SliceProgress(v, 0, today)
	if p.IdealToday != 12000 || p.Standing != WeekBehind || p.Dollars.ToTodaysMark != 20 {
		t.Errorf("slice 1 = %+v", p)
	}
	if p.Pace.ActualPerDay != 3333 || p.Pace.NeededPerDay != 3334 {
		t.Errorf("slice 1 pace = %+v", p.Pace)
	}
	// Slice 2's week hasn't started: no mark yet.
	if p := SliceProgress(v, 1, today); p.IdealToday != 0 || p.Standing != WeekOnPace {
		t.Errorf("slice 2 = %+v", p)
	}
	// Past the mark rounds down.
	v = Resolve(splitPlan(13050, 0).Plan, day("2026-12-22"))
	if p := SliceProgress(v, 0, day("2026-12-22")); p.Standing != WeekAhead || p.Dollars.ToTodaysMark != 10 {
		t.Errorf("ahead = %+v", p)
	}
}

func rec(id string, kind EntryKind, on string, amount Cents, lines ...EntryLine) EntryRecord {
	return EntryRecord{ID: id, Kind: kind, On: day(on), Amount: amount, Lines: lines}
}

func TestHistory(t *testing.T) {
	today := day("2026-12-22")
	entries := []EntryRecord{
		rec("a", KindAdd, "2026-12-20", 50000, EntryLine{"s1", 15000}),
		rec("b", KindAdd, "2026-12-21", 25000, EntryLine{"s1", 5000}, EntryLine{"s2", 20000}),
	}
	p := splitPlan(20000, 20000)

	// Any slice lists the whole bill's entries; the funded day is its own.
	rows, on := History(p, "s1", entries, today)
	if len(rows) != 2 || rows[0].EntryID != "b" || rows[0].Change != 25000 || rows[0].Amount != 25000 ||
		!slices.Equal(rows[0].SliceNumbers, []int{1, 2}) || !slices.Equal(rows[0].FundedSlices, []int{1, 2}) ||
		len(rows[1].FundedSlices) != 0 || on == nil || *on != day("2026-12-21") {
		t.Errorf("history = %+v, funded %v", rows, on)
	}

	// A deduct takes the win away; funding it again is a new one.
	entries = append(entries, rec("c", KindDeduct, "2026-12-22", 1000, EntryLine{"s1", -1000}))
	if rows, on = History(p, "s1", entries, today); on != nil || !slices.Equal(rows[1].FundedSlices, []int{2}) {
		t.Errorf("after a deduct = %+v, funded %v", rows, on)
	}
	if _, on = History(p, "s2", entries, today); on == nil || *on != day("2026-12-21") {
		t.Errorf("slice 2 funded %v", on)
	}
	entries = append(entries, rec("d", KindAdd, "2026-12-22", 1000, EntryLine{"s1", 1000}))
	if rows, _ = History(p, "s1", entries, today); !slices.Equal(rows[0].FundedSlices, []int{1}) {
		t.Errorf("funded again = %+v", rows)
	}

	// Extra on slice 1 rolls forward and funds slice 2 too.
	rows, on = History(p, "s2", []EntryRecord{rec("e", KindAdd, "2026-12-20", 40000, EntryLine{"s1", 40000})}, today)
	if !slices.Equal(rows[0].SliceNumbers, []int{1}) || !slices.Equal(rows[0].FundedSlices, []int{1, 2}) || on == nil {
		t.Errorf("rolled forward = %+v, funded %v", rows, on)
	}
	if rows, on = History(p, "s2", nil, today); len(rows) != 0 || on != nil {
		t.Errorf("no entries = %+v, %v", rows, on)
	}
}

func TestRemoval(t *testing.T) {
	today := day("2026-12-22")
	plans := []HomePlan{splitPlan(5000, 0)}
	got, ok := Removal(homeIn(plans, today, time.Sunday), rec("a", KindAdd, "2026-12-20", 5000, EntryLine{"s1", 5000}))
	if !ok || got.Kind != KindDeduct || got.Targets[0].Before.Credited != 5000 || got.Targets[0].After.Credited != 0 {
		t.Errorf("remove an add = %+v, %v", got, ok)
	}
	got, ok = Removal(homeIn(plans, today, time.Sunday), rec("b", KindDeduct, "2026-12-20", 1000, EntryLine{"s1", -1000}))
	if !ok || got.Kind != KindAdd || got.Targets[0].After.Credited != 6000 {
		t.Errorf("remove a deduct = %+v, %v", got, ok)
	}
	if _, ok = Removal(homeIn(plans, today, time.Sunday), rec("c", KindAdd, "2026-12-20", 9000, EntryLine{"s1", 9000})); ok {
		t.Error("removed money that was already deducted")
	}
}
