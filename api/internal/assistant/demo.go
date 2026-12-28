package assistant

import (
	"cmp"
	"fmt"
	"slices"
	"time"

	"github.com/pixelpatches/elevate-beta/api/internal/money"
)

// The demo's targets. Made up; never copy a real household here.
const (
	RentID         = "00000000-0000-4000-8000-000000000101" // slice 1 of 4
	PhoneID        = "00000000-0000-4000-8000-000000000201"
	CarInsuranceID = "00000000-0000-4000-8000-000000000301"
	ConcertID      = "00000000-0000-4000-8000-000000000401"

	accountID   = "00000000-0000-4000-8000-00000000a001"
	accountName = "Checking"

	idPrefix = "00000000-0000-4000-8000-"
)

var demoNames = []string{"Rent", "Phone", "Car insurance", "Concert tickets"}

// demo is the same household every day: due dates are counted from today, and
// its week starts today, so Rent and Phone are always the ones due this week.
func demo(now time.Time) money.HomeInput {
	loc, err := time.LoadLocation("America/New_York")
	if err != nil {
		loc = time.UTC
	}
	today := money.Today(now, loc)

	rent := make([]money.SliceInput, 4)
	for i := range rent {
		rent[i] = money.SliceInput{
			ID:     fmt.Sprintf("%s%012d", idPrefix, 101+i),
			Number: i + 1, DueOn: today.AddDays(3 + 7*i), Goal: 300_00,
		}
	}
	rent[0].Funded = 140_00

	return money.HomeInput{
		Today: today, WeekStartsOn: today.Weekday(),
		Plans: []money.HomePlan{
			plan("00000000-0000-4000-8000-00000000b001", "Rent", today, rent),
			plan("00000000-0000-4000-8000-00000000b002", "Phone", today, one(PhoneID, today.AddDays(5), 85_00, 45_00)),
			plan("00000000-0000-4000-8000-00000000b003", "Car insurance", today, one(CarInsuranceID, today.AddDays(12), 360_00, 60_00)),
			plan("", "Concert tickets", today, one(ConcertID, today.AddDays(30), 240_00, 50_00)),
		},
	}
}

func one(id string, due money.Date, goal, saved money.Cents) []money.SliceInput {
	return []money.SliceInput{{ID: id, Number: 1, DueOn: due, Goal: goal, Funded: saved}}
}

func plan(billID, name string, today money.Date, sl []money.SliceInput) money.HomePlan {
	p := money.HomePlan{
		BillID: billID, FirstDue: sl[len(sl)-1].DueOn,
		Plan:    money.PlanInput{StartsOn: today.AddDays(-7), Slices: sl},
		Targets: map[string]money.TargetMeta{},
	}
	for _, s := range sl {
		p.Plan.Total += s.Goal
		p.Targets[s.ID] = money.TargetMeta{Name: name, AccountID: accountID, AccountName: accountName}
	}
	return p
}

func sortByDue(ts []money.PickTarget) {
	slices.SortStableFunc(ts, func(a, b money.PickTarget) int { return cmp.Compare(a.DueOn, b.DueOn) })
}
