package money

import (
	"errors"
	"testing"
	"time"
)

func d(m time.Month, day int) Date { return DateOf(2026, m, day) }

func TestSplit(t *testing.T) {
	today := d(time.December, 1) // a Tuesday
	tests := []struct {
		name   string
		amount Cents
		due    Date
		want   []SliceSpec
	}{
		{
			name: "at the $400 threshold stays one target", amount: 40000, due: d(time.December, 29),
			want: []SliceSpec{{1, d(time.December, 29), 40000}},
		},
		{
			name: "one cent over splits weekly back from the due date", amount: 40001, due: d(time.December, 22),
			want: []SliceSpec{
				{1, d(time.December, 1), 10000},
				{2, d(time.December, 8), 10000},
				{3, d(time.December, 15), 10000},
				{4, d(time.December, 22), 10001}, // leftover cent on the last slice
			},
		},
		{
			name: "slices land on the due weekday, not on week starts", amount: 100000, due: d(time.December, 18),
			want: []SliceSpec{
				{1, d(time.December, 4), 33333},
				{2, d(time.December, 11), 33333},
				{3, d(time.December, 18), 33334},
			},
		},
		{
			name: "under a week of runway is one slice", amount: 120000, due: d(time.December, 7),
			want: []SliceSpec{{1, d(time.December, 7), 120000}},
		},
		{
			name: "due today is one slice", amount: 120000, due: today,
			want: []SliceSpec{{1, today, 120000}},
		},
		{
			name: "exactly a week out is two slices", amount: 50000, due: d(time.December, 8),
			want: []SliceSpec{{1, d(time.December, 1), 25000}, {2, d(time.December, 8), 25000}},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := Split(tt.amount, tt.due, today, DefaultSplitThreshold)
			if err != nil {
				t.Fatal(err)
			}
			if len(got) != len(tt.want) {
				t.Fatalf("got %d slices %v, want %d", len(got), got, len(tt.want))
			}
			var sum Cents
			for i := range got {
				if got[i] != tt.want[i] {
					t.Errorf("slice %d = %+v, want %+v", i+1, got[i], tt.want[i])
				}
				sum += got[i].Goal
			}
			if sum != tt.amount {
				t.Errorf("slices add up to %d, want %d", sum, tt.amount)
			}
		})
	}
}

func TestSplitLongRunwayAddsUp(t *testing.T) {
	today := DateOf(2026, time.January, 3)
	got, err := Split(123457, DateOf(2026, time.December, 26), today, DefaultSplitThreshold)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 52 {
		t.Fatalf("got %d slices, want 52", len(got))
	}
	var sum Cents
	for i, s := range got {
		sum += s.Goal
		if i > 0 && got[i-1].DueOn.DaysUntil(s.DueOn) != 7 {
			t.Fatalf("slices %d and %d are not a week apart", i, i+1)
		}
	}
	if sum != 123457 || got[0].DueOn < today {
		t.Fatalf("sum %d, first due %s", sum, got[0].DueOn)
	}
}

func TestSplitCustomThreshold(t *testing.T) {
	got, err := Split(30000, d(time.December, 15), d(time.December, 1), 25000)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 3 {
		t.Fatalf("got %d slices, want 3 with a $250 threshold", len(got))
	}
}

func TestSplitErrors(t *testing.T) {
	today := d(time.December, 10)
	if _, err := Split(0, today, today, 0); !errors.Is(err, ErrAmountNotPositive) {
		t.Errorf("zero amount: err = %v", err)
	}
	if _, err := Split(100, today.AddDays(-1), today, 0); !errors.Is(err, ErrDueInPast) {
		t.Errorf("past due: err = %v", err)
	}
}
