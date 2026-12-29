package money

import (
	"testing"
	"time"
)

func TestPlanPace(t *testing.T) {
	tests := []struct {
		name   string
		plan   PlanInput
		today  Date
		needed Cents
		actual Cents
		days   int
	}{
		{
			// $750 left over Dec 10..27 (18 days) = 4,166.67/day, rounded up.
			name: "needed spreads what's left to the final due date", plan: fourSlices(25000), today: d(time.December, 10),
			needed: 4167, actual: 2272, days: 11, // $250 over Nov 30..Dec 10
		},
		{
			name: "starting amount counts toward actual pace on day one", plan: fourSlices(30000), today: d(time.November, 30),
			needed: 2500, actual: 30000, days: 1, // $700 over 28 days
		},
		{
			name: "funded plan needs nothing", plan: fourSlices(100000), today: d(time.December, 10),
			needed: 0, actual: 9090, days: 11,
		},
		{
			name: "past the final due date the whole remainder is needed now", plan: fourSlices(50000), today: d(time.December, 30),
			needed: 50000, actual: 1612, days: 31,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := Resolve(tt.plan, tt.today).Pace
			if p.NeededPerDay != tt.needed || p.ActualPerDay != tt.actual || p.Days != tt.days {
				t.Fatalf("got needed %d actual %d days %d, want %d %d %d",
					p.NeededPerDay, p.ActualPerDay, p.Days, tt.needed, tt.actual, tt.days)
			}
			if p.Since != tt.plan.StartsOn {
				t.Fatalf("since %s", p.Since)
			}
		})
	}
}
