package money

import (
	"slices"
	"testing"
	"time"
)

// mortgage is the boards' example: $3,143.02 in four weekly slices, the last
// one due Jan 17 2027, with $450 on slice 1.
func mortgage(funded ...Cents) PlanInput {
	p := PlanInput{Total: 314302, StartsOn: day("2026-12-21")}
	for i, goal := range []Cents{78575, 78575, 78575, 78577} {
		s := SliceInput{ID: string(rune('a' + i)), Number: i + 1, DueOn: day("2026-12-27").AddDays(7 * i), Goal: goal}
		if i < len(funded) {
			s.Funded = funded[i]
		}
		p.Slices = append(p.Slices, s)
	}
	return p
}

func goalsOf(in []SliceSpec) []Cents {
	var out []Cents
	for _, s := range in {
		out = append(out, s.Goal)
	}
	return out
}

func TestEditPlan(t *testing.T) {
	jan17 := day("2027-01-17")
	custom := mortgage()
	custom.Slices[0].Goal, custom.Slices[1].Goal = 100000, 57150
	small := PlanInput{Total: 30000, StartsOn: day("2026-12-21"), Slices: []SliceInput{{ID: "a", Number: 1, DueOn: jan17, Goal: 30000, Funded: 5000}}}
	tests := []struct {
		name   string
		in     PlanInput
		amount Cents
		due    Date
		today  Date
		want   []Cents
		refill bool
	}{
		{"new amount splits evenly again", mortgage(45000), 330000, jan17, day("2026-12-22"), []Cents{82500, 82500, 82500, 82500}, false},
		{"same numbers keep a custom plan", custom, 314302, jan17, day("2026-12-22"), []Cents{100000, 57150, 78575, 78577}, false},
		{"passed slices keep their goal", mortgage(78575), 330000, jan17, day("2026-12-29"), []Cents{78575, 83808, 83808, 83809}, false},
		{"less than the passed slices", mortgage(78575), 60000, jan17, day("2026-12-29"), []Cents{15000, 15000, 15000, 15000}, false},
		{"at the threshold it's one target", mortgage(45000), 40000, jan17, day("2026-12-22"), []Cents{40000}, true},
		{"over the threshold it splits", small, 80000, jan17, day("2026-12-22"), []Cents{20000, 20000, 20000, 20000}, true},
		{"new due date counts back from it", mortgage(45000), 314302, day("2027-01-08"), day("2026-12-22"), []Cents{104767, 104767, 104768}, true},
		{"a late bill still takes a new amount", small, 50000, jan17, day("2027-01-20"), []Cents{50000}, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			e, err := EditPlan(tt.in, tt.amount, tt.due, tt.today, 40000)
			if err != nil || !slices.Equal(goalsOf(e.Slices), tt.want) || e.Refill != tt.refill {
				t.Fatalf("got %v refill %v, err %v", goalsOf(e.Slices), e.Refill, err)
			}
			after, saved := e.Applied(tt.in), Cents(0)
			var was Cents
			for _, s := range tt.in.Slices {
				was += s.Funded
			}
			for _, s := range after.Slices {
				saved += s.Funded
			}
			if after.Total != tt.amount || saved != was || after.Slices[len(after.Slices)-1].DueOn != tt.due {
				t.Fatalf("applied = %+v", after)
			}
		})
	}
	if _, err := EditPlan(mortgage(), 314302, day("2026-12-20"), day("2026-12-22"), 40000); err != ErrDueInPast {
		t.Errorf("past due date: %v", err)
	}
	if _, err := EditPlan(mortgage(), 0, jan17, day("2026-12-22"), 40000); err != ErrAmountNotPositive {
		t.Errorf("no amount: %v", err)
	}
}

func TestEditSlice(t *testing.T) {
	today := day("2026-12-22")
	tests := []struct {
		name  string
		in    PlanInput
		id    string
		goal  Cents
		today Date
		block SliceBlock
		want  []Cents // the goals people see afterwards
	}{
		{"smaller: later slices take it", mortgage(), "b", 60000, today, "", []Cents{78575, 60000, 87862, 87865}},
		{"bigger: later slices give it", mortgage(), "b", 90000, today, "", []Cents{78575, 90000, 72863, 72864}},
		{"later slices never go below what's saved", mortgage(0, 0, 78000), "b", 90000, today, "", []Cents{78575, 90000, 78000, 67727}},
		{"last can't shrink", mortgage(), "d", 70000, today, SliceLastShrinks, nil},
		{"last can grow", mortgage(78575), "d", 90000, today, "", []Cents{78575, 72864, 72863, 90000}},
		{"not below what's saved", mortgage(45000), "a", 44999, today, SliceBelowSaved, nil},
		{"down to what's saved", mortgage(45000), "a", 45000, today, "", []Cents{45000, 89766, 89766, 89770}},
		{"more than the others have", mortgage(), "c", 157152, today, SliceTooBig, nil},
		{"same", mortgage(), "c", 78575, today, SliceSame, nil},
		{"passed", mortgage(), "a", 60000, day("2026-12-29"), SlicePassed, nil},
		// $785.75 rolled over: $261.91 on top of each slice left.
		{"with catch-up", mortgage(), "b", 90000, day("2026-12-29"), "", []Cents{78575, 90000, 112150, 112152}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			e := EditSlice(tt.in, tt.id, tt.goal, tt.today)
			if e.Block != tt.block {
				t.Fatalf("block = %q (min %d, max %d)", e.Block, e.Min, e.Max)
			}
			if tt.block != "" {
				if want := specsOf(tt.in.Slices); !slices.Equal(e.Slices, want) {
					t.Fatalf("blocked but changed: %v", goalsOf(e.Slices))
				}
				return
			}
			after := PlanEdit{Slices: e.Slices}.Applied(tt.in)
			v := Resolve(after, tt.today)
			var got []Cents
			for _, s := range v.Slices {
				got = append(got, s.Goal)
			}
			if !slices.Equal(got, tt.want) || after.Total != tt.in.Total {
				t.Fatalf("goals = %v, total %d", got, after.Total)
			}
		})
	}
	if e := EditSlice(mortgage(), "b", 0, d(time.December, 22)); e.Block != SliceBelowSaved || e.Min != 1 {
		t.Errorf("$0: %+v", e)
	}
}
