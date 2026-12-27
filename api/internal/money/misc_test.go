package money

import (
	"encoding/json"
	"errors"
	"testing"
	"time"
)

func TestRounding(t *testing.T) {
	tests := []struct {
		c        Cents
		up, down int64
	}{
		{0, 0, 0}, {1, 1, 0}, {99, 1, 0}, {100, 1, 1}, {101, 2, 1}, {41999, 420, 419}, {-150, -1, -2},
	}
	for _, tt := range tests {
		if got := RoundUpDollars(tt.c); got != tt.up {
			t.Errorf("RoundUpDollars(%d) = %d, want %d", tt.c, got, tt.up)
		}
		if got := RoundDownDollars(tt.c); got != tt.down {
			t.Errorf("RoundDownDollars(%d) = %d, want %d", tt.c, got, tt.down)
		}
	}
}

func TestSavedDollars(t *testing.T) {
	tests := []struct {
		saved, goal Cents
		want        int64
	}{
		{19346, 19346, 194}, // funded with odd cents: "$194 / $194"
		{19345, 19346, 193}, // one cent short: never looks done
		{18000, 18000, 180},
		{20000, 19346, 194},
		{0, 0, 0},
		{-150, 19346, -2},
	}
	for _, tt := range tests {
		if got := SavedDollars(tt.saved, tt.goal); got != tt.want {
			t.Errorf("SavedDollars(%d, %d) = %d, want %d", tt.saved, tt.goal, got, tt.want)
		}
	}
}

func TestDate(t *testing.T) {
	x := DateOf(2028, time.February, 29)
	if x.String() != "2028-02-29" || x.Weekday() != time.Tuesday {
		t.Fatalf("got %s %s", x, x.Weekday())
	}
	b, _ := json.Marshal(x)
	var y Date
	if err := json.Unmarshal(b, &y); err != nil || y != x {
		t.Fatalf("round trip: %s %v", y, err)
	}
	if err := json.Unmarshal([]byte(`"12/01/2026"`), &y); err == nil {
		t.Fatal("accepted a non-ISO date")
	}
	// A late-evening time in New York is still that day, not tomorrow (UTC).
	ny, _ := time.LoadLocation("America/New_York")
	now := time.Date(2026, time.December, 20, 3, 30, 0, 0, time.UTC) // 10:30 PM Dec 19 in NY
	if got := Today(now, ny); got != DateOf(2026, time.December, 19) {
		t.Fatalf("Today = %s", got)
	}
	// Daylight saving change: days between stay whole.
	if n := DateOf(2026, time.March, 7).DaysUntil(DateOf(2026, time.March, 9)); n != 2 {
		t.Fatalf("days across DST = %d", n)
	}
}

func TestRecurrence(t *testing.T) {
	jan31 := DateOf(2027, time.January, 31)
	tests := []struct {
		r    Recurrence
		n    int
		want Date
	}{
		{Recurrence{"month", 1}, 1, DateOf(2027, time.February, 28)},
		{Recurrence{"month", 1}, 2, DateOf(2027, time.March, 31)},
		{Recurrence{"month", 1}, 3, DateOf(2027, time.April, 30)},
		{Recurrence{"month", 3}, 1, DateOf(2027, time.April, 30)}, // quarterly
		{Recurrence{"week", 2}, 1, DateOf(2027, time.February, 14)},
		{Recurrence{"year", 1}, 1, DateOf(2028, time.January, 31)},
	}
	for _, tt := range tests {
		if got := tt.r.Nth(jan31, tt.n); got != tt.want {
			t.Errorf("%+v Nth(%d) = %s, want %s", tt.r, tt.n, got, tt.want)
		}
	}
	leap := DateOf(2028, time.February, 29)
	if got := (Recurrence{"year", 1}).Nth(leap, 1); got != DateOf(2029, time.February, 28) {
		t.Errorf("leap day yearly = %s", got)
	}
	if (Recurrence{"day", 1}).Validate() == nil || (Recurrence{"week", 0}).Validate() == nil || (Recurrence{"month", 1}).Validate() != nil {
		t.Error("Validate")
	}
}

func TestValidateAllocations(t *testing.T) {
	one := []Allocation{{"a", 300}, {"b", 200}}
	tests := []struct {
		name  string
		total Cents
		lines []Allocation
		want  error
	}{
		{"fully allocated", 500, one, nil},
		{"short", 600, one, ErrNotFullyAllocated},
		{"over", 400, one, ErrNotFullyAllocated},
		{"no lines", 500, nil, ErrNoAllocations},
		{"zero total", 0, one, ErrAmountNotPositive},
		{"zero line", 300, []Allocation{{"a", 300}, {"b", 0}}, ErrAllocationNotPos},
		{"duplicate", 400, []Allocation{{"a", 200}, {"a", 200}}, ErrDuplicateTarget},
	}
	for _, tt := range tests {
		if err := ValidateAllocations(tt.total, tt.lines); !errors.Is(err, tt.want) {
			t.Errorf("%s: err = %v, want %v", tt.name, err, tt.want)
		}
	}
}

func TestCheckDeduct(t *testing.T) {
	funded := map[string]Cents{"a": 5000, "b": 100}
	if err := CheckDeduct([]Allocation{{"a", 5000}}, funded); err != nil {
		t.Fatal(err)
	}
	err := CheckDeduct([]Allocation{{"a", 100}, {"b", 101}}, funded)
	var od *OverdrawError
	if !errors.As(err, &od) || od.TargetID != "b" || od.Available != 100 {
		t.Fatalf("err = %v", err)
	}
	if od.Error() != "can't deduct $1.01 from a target holding $1.00" {
		t.Fatalf("message %q", od.Error())
	}
}

func homeIn(plans []HomePlan, today Date, startsOn time.Weekday) HomeInput {
	return HomeInput{Plans: plans, Today: today, WeekStartsOn: startsOn, SplitThreshold: DefaultSplitThreshold}
}

func homeOf(plans []HomePlan, today Date, startsOn time.Weekday) Home {
	return BuildHome(homeIn(plans, today, startsOn))
}
