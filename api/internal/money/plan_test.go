package money

import (
	"testing"
	"time"
)

// A $1,000 bill due Sunday Dec 27, split into four $250 Sunday slices,
// saved for since Monday Nov 30. These are the mock-up scenarios.
func fourSlices(funded ...Cents) PlanInput {
	p := PlanInput{Total: 100000, StartsOn: d(time.November, 30)}
	for i := range 4 {
		var f Cents
		if i < len(funded) {
			f = funded[i]
		}
		p.Slices = append(p.Slices, SliceInput{
			ID: string(rune('a' + i)), Number: i + 1,
			DueOn: d(time.December, 6+7*i), Goal: 25000, Funded: f,
		})
	}
	return p
}

type sliceWant struct {
	goal, credited Cents
	status         SliceStatus
}

func TestResolve(t *testing.T) {
	tests := []struct {
		name     string
		plan     PlanInput
		today    Date
		slices   []sliceWant
		standing Standing
		ahead    Cents
		behind   Cents
		surplus  Cents
		early    int
		current  int
	}{
		{
			name: "on track week 1", plan: fourSlices(25000), today: d(time.December, 3),
			slices:   []sliceWant{{25000, 25000, SliceFunded}, {25000, 0, SliceOpen}, {25000, 0, SliceOpen}, {25000, 0, SliceOpen}},
			standing: StandingOnTrack, current: 0,
		},
		{
			name: "behind week 1 is still on track until the slice's day passes", plan: fourSlices(10000), today: d(time.December, 3),
			slices:   []sliceWant{{25000, 10000, SliceOpen}, {25000, 0, SliceOpen}, {25000, 0, SliceOpen}, {25000, 0, SliceOpen}},
			standing: StandingOnTrack, current: 0,
		},
		{
			name: "behind week 2: shortfall spreads over the slices left", plan: fourSlices(10000), today: d(time.December, 10),
			slices:   []sliceWant{{25000, 10000, SliceRolledOver}, {30000, 0, SliceOpen}, {30000, 0, SliceOpen}, {30000, 0, SliceOpen}},
			standing: StandingBehind, behind: 15000, current: 1,
		},
		{
			name: "catch-up with uneven cents still adds up to the bill", plan: fourSlices(10001), today: d(time.December, 10),
			// 89,999 left over 3 slices: 29,999 + 30,000 + 30,000 (the
			// leftover cent lands on a later slice, never an earlier one).
			slices:   []sliceWant{{25000, 10001, SliceRolledOver}, {29999, 0, SliceOpen}, {30000, 0, SliceOpen}, {30000, 0, SliceOpen}},
			standing: StandingBehind, behind: 14999, current: 1,
		},
		{
			name: "caught up again after a behind week", plan: fourSlices(10000, 40000), today: d(time.December, 10),
			slices:   []sliceWant{{25000, 10000, SliceRolledOver}, {30000, 30000, SliceFunded}, {30000, 10000, SliceOpen}, {30000, 0, SliceOpen}},
			standing: StandingAhead, ahead: 10000, current: 1,
		},
		{
			name: "ahead week 1: surplus rolls to the next slice", plan: fourSlices(40000), today: d(time.December, 3),
			slices:   []sliceWant{{25000, 25000, SliceFunded}, {25000, 15000, SliceOpen}, {25000, 0, SliceOpen}, {25000, 0, SliceOpen}},
			standing: StandingAhead, ahead: 15000, current: 0,
		},
		{
			name: "ahead week 2: a whole week early", plan: fourSlices(25000, 50000), today: d(time.December, 10),
			slices:   []sliceWant{{25000, 25000, SliceFunded}, {25000, 25000, SliceFunded}, {25000, 25000, SliceFunded}, {25000, 0, SliceOpen}},
			standing: StandingAhead, ahead: 25000, early: 1, current: 1,
		},
		{
			name: "all funded", plan: fourSlices(25000, 25000, 25000, 25000), today: d(time.December, 10),
			slices:   []sliceWant{{25000, 25000, SliceFunded}, {25000, 25000, SliceFunded}, {25000, 25000, SliceFunded}, {25000, 25000, SliceFunded}},
			standing: StandingFunded, ahead: 50000, current: 1, early: 2,
		},
		{
			name: "money beyond the bill is surplus", plan: fourSlices(110000), today: d(time.December, 3),
			slices:   []sliceWant{{25000, 25000, SliceFunded}, {25000, 25000, SliceFunded}, {25000, 25000, SliceFunded}, {25000, 25000, SliceFunded}},
			standing: StandingFunded, ahead: 85000, surplus: 10000, early: 3,
		},
		{
			name: "funding a later slice first backfills earlier open slices", plan: fourSlices(0, 0, 0, 60000), today: d(time.December, 3),
			slices:   []sliceWant{{25000, 25000, SliceFunded}, {25000, 10000, SliceOpen}, {25000, 0, SliceOpen}, {25000, 25000, SliceFunded}},
			standing: StandingAhead, ahead: 35000, early: 1,
		},
		{
			name: "final slice missed keeps the full remainder", plan: fourSlices(25000, 25000, 0, 10000), today: d(time.December, 29),
			slices:   []sliceWant{{25000, 25000, SliceFunded}, {25000, 25000, SliceFunded}, {25000, 0, SliceRolledOver}, {50000, 10000, SliceLate}},
			standing: StandingBehind, behind: 40000, current: -1,
		},
		{
			name: "due today is still open, not late", plan: fourSlices(25000, 25000, 25000, 0), today: d(time.December, 27),
			slices:   []sliceWant{{25000, 25000, SliceFunded}, {25000, 25000, SliceFunded}, {25000, 25000, SliceFunded}, {25000, 0, SliceOpen}},
			standing: StandingOnTrack, current: 3,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			v := Resolve(tt.plan, tt.today)
			var goals Cents
			for i, w := range tt.slices {
				s := v.Slices[i]
				if s.Goal != w.goal || s.Credited != w.credited || s.Status != w.status {
					t.Errorf("slice %d: goal %d credited %d %s, want goal %d credited %d %s",
						i+1, s.Goal, s.Credited, s.Status, w.goal, w.credited, w.status)
				}
				if s.Remaining != s.Goal-s.Credited {
					t.Errorf("slice %d: remaining %d", i+1, s.Remaining)
				}
				if s.Status != SliceRolledOver {
					goals += s.Goal
				} else {
					goals += s.Credited
				}
			}
			if goals != tt.plan.Total {
				t.Errorf("goals add up to %d, want the bill total %d", goals, tt.plan.Total)
			}
			if v.Standing != tt.standing || v.Ahead != tt.ahead || v.Behind != tt.behind ||
				v.Surplus != tt.surplus || v.WeeksEarly != tt.early {
				t.Errorf("standing %s ahead %d behind %d surplus %d early %d; want %s %d %d %d %d",
					v.Standing, v.Ahead, v.Behind, v.Surplus, v.WeeksEarly,
					tt.standing, tt.ahead, tt.behind, tt.surplus, tt.early)
			}
			if tt.current != 0 || v.Current != 0 {
				if v.Current != tt.current {
					t.Errorf("current = %d, want %d", v.Current, tt.current)
				}
			}
		})
	}
}

func TestResolveSingleTarget(t *testing.T) {
	p := PlanInput{Total: 8999, StartsOn: d(time.December, 1), Slices: []SliceInput{
		{ID: "phone", Number: 1, DueOn: d(time.December, 15), Goal: 8999, Funded: 5000},
	}}
	v := Resolve(p, d(time.December, 10))
	s := v.Slices[0]
	if s.Status != SliceOpen || s.Remaining != 3999 || v.Remaining != 3999 || v.Standing != StandingOnTrack {
		t.Fatalf("got %+v / %+v", s, v)
	}
	late := Resolve(p, d(time.December, 17))
	if late.Slices[0].Status != SliceLate || late.Slices[0].DaysLeft != -2 {
		t.Fatalf("late: %+v", late.Slices[0])
	}
}

func TestResolveSortsSlicesByDueDate(t *testing.T) {
	p := fourSlices(25000)
	p.Slices[0], p.Slices[3] = p.Slices[3], p.Slices[0]
	v := Resolve(p, d(time.December, 3))
	if v.Slices[0].ID != "a" || v.Slices[0].Status != SliceFunded {
		t.Fatalf("first slice = %+v", v.Slices[0])
	}
}

func TestResolveEmptyPlan(t *testing.T) {
	v := Resolve(PlanInput{Total: 100}, d(time.December, 3))
	if len(v.Slices) != 0 || v.Current != -1 {
		t.Fatalf("got %+v", v)
	}
}
