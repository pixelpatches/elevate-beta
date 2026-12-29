package store

import (
	"context"
	"encoding/json"

	"github.com/jackc/pgx/v5/pgtype"

	"github.com/pixelpatches/elevate-beta/api/internal/money"
	"github.com/pixelpatches/elevate-beta/api/internal/store/sqlcdb"
)

// BillChange is what a saved bill should become. Every field is sent, changed
// or not.
type BillChange struct {
	AccountID string            `json:"account_id"`
	Name      string            `json:"name"`
	Amount    money.Cents       `json:"amount_cents"`
	DueOn     *money.Date       `json:"due_on"`
	Repeats   *money.Recurrence `json:"repeats"`
}

// SavedEdit is what an edit made.
type SavedEdit struct {
	EditID string `json:"edit_id"`
	// TargetID is where to look at it, before and after an undo: the bill's
	// first slice, or the slice that was edited.
	TargetID string `json:"target_id"`
}

// errPaid: a paid bill's numbers are history.
var errPaid = &ConflictError{Msg: "that bill is already paid, so it can't change"}

// PlanOf finds the plan a target belongs to.
func PlanOf(plans []money.HomePlan, targetID string) (money.HomePlan, error) {
	for _, p := range plans {
		if _, ok := p.Targets[targetID]; ok {
			if p.Paid != nil {
				return p, errPaid
			}
			return p, nil
		}
	}
	return money.HomePlan{}, ErrNotFound
}

// CheckBillChange validates an edit and re-plans the bill's slices.
func CheckBillChange(b BillChange, p money.HomePlan, hh Household, today money.Date) (money.PlanEdit, error) {
	if p.BillID == "" {
		return money.PlanEdit{}, invalid("this target can't be edited")
	}
	if err := checkName(b.Name, 80); err != nil {
		return money.PlanEdit{}, err
	}
	if b.DueOn == nil {
		return money.PlanEdit{}, invalid("due date is required")
	}
	if b.Repeats != nil {
		if err := b.Repeats.Validate(); err != nil {
			return money.PlanEdit{}, invalid("%s", err)
		}
	}
	e, err := money.EditPlan(p.Plan, b.Amount, *b.DueOn, today, hh.SplitThreshold)
	if err != nil {
		return money.PlanEdit{}, invalid("%s", err)
	}
	return e, nil
}

// editSnapshot is a bill before an edit, kept for Undo.
type editSnapshot struct {
	Bill        snapshotBill         `json:"bill"`
	Targets     []snapshotTarget     `json:"targets"`
	Allocations []snapshotAllocation `json:"allocations"`
}

type snapshotBill struct {
	AccountID       string      `json:"account_id"`
	Name            string      `json:"name"`
	AmountCents     money.Cents `json:"amount_cents"`
	FirstDueOn      money.Date  `json:"first_due_on"`
	RecurrenceUnit  *string     `json:"recurrence_unit"`
	RecurrenceEvery int16       `json:"recurrence_every"`
	DueOn           money.Date  `json:"due_on"` // the occurrence that was edited
}

type snapshotTarget struct {
	ID        string      `json:"id"`
	GoalCents money.Cents `json:"goal_cents"`
	DueOn     money.Date  `json:"due_on"`
}

type snapshotAllocation struct {
	EntryID     string      `json:"entry_id"`
	TargetID    string      `json:"target_id"`
	AmountCents money.Cents `json:"amount_cents"`
}

// EditBill changes a whole bill: its name, amount, due date, repeats or
// account. Its slices are re-planned and no money is lost.
func (s *Store) EditBill(ctx context.Context, hh Household, userID, targetID string, b BillChange, today money.Date) (SavedEdit, error) {
	return s.edit(ctx, hh, userID, targetID, today, func(q *sqlcdb.Queries, p money.HomePlan, bill *snapshotBill) (money.PlanEdit, error) {
		e, err := CheckBillChange(b, p, hh, today)
		if err != nil {
			return e, err
		}
		was := *bill
		if b.AccountID != bill.AccountID {
			ok, err := q.AccountExists(ctx, sqlcdb.AccountExistsParams{HouseholdID: hh.ID, ID: b.AccountID})
			if err != nil && !badID(err) {
				return e, err
			}
			if !ok {
				return e, invalid("pick one of your accounts")
			}
		}
		bill.AccountID, bill.Name, bill.AmountCents = b.AccountID, b.Name, b.Amount
		if *b.DueOn != bill.DueOn {
			bill.DueOn, bill.FirstDueOn = *b.DueOn, *b.DueOn
		}
		repeats := func(b snapshotBill) money.Recurrence {
			if b.RecurrenceUnit == nil {
				return money.Recurrence{}
			}
			return money.Recurrence{Unit: *b.RecurrenceUnit, Every: int(b.RecurrenceEvery)}
		}
		bill.RecurrenceUnit, bill.RecurrenceEvery = nil, 1
		if b.Repeats != nil {
			bill.RecurrenceUnit, bill.RecurrenceEvery = &b.Repeats.Unit, int16(b.Repeats.Every)
		}
		same := bill.AccountID == was.AccountID && bill.Name == was.Name && bill.AmountCents == was.AmountCents &&
			bill.DueOn == was.DueOn && repeats(*bill) == repeats(was)
		if same {
			return e, invalid("nothing changed")
		}
		return e, nil
	})
}

// EditSlice changes one slice's amount. The bill's total and dates stay.
func (s *Store) EditSlice(ctx context.Context, hh Household, userID, targetID string, goal money.Cents, today money.Date) (SavedEdit, error) {
	out, err := s.edit(ctx, hh, userID, targetID, today, func(_ *sqlcdb.Queries, p money.HomePlan, _ *snapshotBill) (money.PlanEdit, error) {
		e := money.EditSlice(p.Plan, targetID, goal, today)
		if e.Block != "" {
			return money.PlanEdit{}, invalid("%s", sliceBlockWords[e.Block])
		}
		return money.PlanEdit{Slices: e.Slices}, nil
	})
	out.TargetID = targetID
	return out, err
}

var sliceBlockWords = map[money.SliceBlock]string{
	money.SliceSame:        "nothing changed",
	money.SlicePassed:      "that slice's day already passed",
	money.SliceLastShrinks: "the last slice can't shrink on its own",
	money.SliceBelowSaved:  "a slice can't go below what's already saved on it",
	money.SliceTooBig:      "the other slices can't give that much",
}

// edit locks a bill, lets change work out what it becomes, and saves that
// with everything Undo needs. change may update the bill it's given.
func (s *Store) edit(ctx context.Context, hh Household, userID, targetID string, today money.Date,
	change func(*sqlcdb.Queries, money.HomePlan, *snapshotBill) (money.PlanEdit, error)) (SavedEdit, error) {
	var out SavedEdit
	err := s.inTx(ctx, func(q *sqlcdb.Queries) error {
		row, err := q.LockBillForEdit(ctx, sqlcdb.LockBillForEditParams{HouseholdID: hh.ID, ID: targetID})
		if err != nil {
			return gone(err)
		}
		billID := row.ID
		if err := q.LockBillTargets(ctx, sqlcdb.LockBillTargetsParams{HouseholdID: hh.ID, BillID: &billID}); err != nil {
			return err
		}
		plans, err := loadPlans(ctx, q, hh)
		if err != nil {
			return err
		}
		p, err := PlanOf(plans, targetID)
		if err != nil {
			return err
		}
		targets, err := q.ListOccurrenceTargets(ctx, sqlcdb.ListOccurrenceTargetsParams{HouseholdID: hh.ID, BillID: &billID, BillDueOn: &row.BillDueOn})
		if err != nil {
			return err
		}
		ids := make([]string, len(targets))
		before := editSnapshot{Bill: snapshotBill{
			AccountID: row.AccountID, Name: row.Name, AmountCents: row.AmountCents, FirstDueOn: row.FirstDueOn,
			RecurrenceUnit: row.RecurrenceUnit, RecurrenceEvery: row.RecurrenceEvery, DueOn: row.BillDueOn,
		}}
		for i, t := range targets {
			ids[i] = t.ID
			before.Targets = append(before.Targets, snapshotTarget{ID: t.ID, GoalCents: t.GoalCents, DueOn: t.DueOn})
		}
		lines, err := q.ListAllocationsOn(ctx, sqlcdb.ListAllocationsOnParams{HouseholdID: hh.ID, Ids: ids})
		if err != nil {
			return err
		}
		for _, l := range lines {
			before.Allocations = append(before.Allocations, snapshotAllocation{EntryID: l.EntryID, TargetID: l.TargetID, AmountCents: l.AmountCents})
		}

		bill := before.Bill
		e, err := change(q, p, &bill)
		if err != nil {
			return err
		}
		won, err := lostWin(ctx, q, hh, p, e, ids, today)
		if err != nil {
			return err
		}
		snapshot, err := json.Marshal(before)
		if err != nil {
			return err
		}
		record := sqlcdb.CreateBillEditParams{HouseholdID: hh.ID, BillID: billID, Before: string(snapshot), WonEntryID: won, CreatedBy: optional(userID)}
		if bill.AccountID != before.Bill.AccountID {
			record.FromAccountID, record.ToAccountID = &before.Bill.AccountID, &bill.AccountID
		}
		if out.EditID, err = q.CreateBillEdit(ctx, record); err != nil {
			return err
		}
		if err := saveBill(ctx, q, hh.ID, billID, bill); err != nil {
			return err
		}

		// Slices keep their targets in order. Extra ones are put away, and
		// new ones start empty.
		if len(ids) > len(e.Slices) {
			if err := q.ArchiveTargets(ctx, sqlcdb.ArchiveTargetsParams{HouseholdID: hh.ID, Ids: ids[len(e.Slices):]}); err != nil {
				return err
			}
		}
		out.TargetID = ids[0]
		for i, sp := range e.Slices {
			if i < len(ids) {
				err = q.UpdateSlice(ctx, sqlcdb.UpdateSliceParams{HouseholdID: hh.ID, ID: ids[i], GoalCents: sp.Goal, DueOn: sp.DueOn, BillDueOn: &bill.DueOn})
			} else {
				_, err = q.CreateTarget(ctx, sqlcdb.CreateTargetParams{
					HouseholdID: hh.ID, AccountID: bill.AccountID, BillID: &billID, BillDueOn: &bill.DueOn,
					SliceNumber: pgtype.Int2{Int16: int16(sp.Number), Valid: true},
					Name:        bill.Name, GoalCents: sp.Goal, DueOn: sp.DueOn,
				})
			}
			if err != nil {
				return err
			}
		}
		if !e.Refill || len(ids) == 1 && len(before.Allocations) == 0 {
			return nil
		}
		return replaceAllocations(ctx, q, hh.ID, ids, onFirst(before.Allocations, ids[0]))
	})
	return out, err
}

// lostWin is the entry that had funded the bill, when the edit asks for more
// than what's saved. The win stays in its history.
func lostWin(ctx context.Context, q *sqlcdb.Queries, hh Household, p money.HomePlan, e money.PlanEdit, ids []string, today money.Date) (*string, error) {
	if money.Resolve(p.Plan, today).Remaining > 0 || money.Resolve(e.Applied(p.Plan), today).Remaining == 0 {
		return nil, nil
	}
	entries, err := targetEntries(ctx, q, hh, ids)
	if err != nil {
		return nil, err
	}
	rows, _ := money.History(p, "", entries, today)
	for _, r := range rows {
		if r.FundedIt {
			return &r.EntryID, nil
		}
	}
	return nil, nil
}

// onFirst puts every line on one target; an entry's lines there add up.
func onFirst(lines []snapshotAllocation, target string) []snapshotAllocation {
	var out []snapshotAllocation
	at := map[string]int{}
	for _, l := range lines {
		i, ok := at[l.EntryID]
		if !ok {
			i = len(out)
			at[l.EntryID] = i
			out = append(out, snapshotAllocation{EntryID: l.EntryID, TargetID: target})
		}
		out[i].AmountCents += l.AmountCents
	}
	return out
}

func replaceAllocations(ctx context.Context, q *sqlcdb.Queries, hh string, ids []string, lines []snapshotAllocation) error {
	if err := q.DeleteAllocationsOn(ctx, sqlcdb.DeleteAllocationsOnParams{HouseholdID: hh, Ids: ids}); err != nil {
		return err
	}
	for _, l := range lines {
		if l.AmountCents == 0 {
			continue
		}
		if err := q.CreateAllocation(ctx, sqlcdb.CreateAllocationParams{
			HouseholdID: hh, EntryID: l.EntryID, TargetID: l.TargetID, AmountCents: l.AmountCents,
		}); err != nil {
			return err
		}
	}
	return nil
}

func saveBill(ctx context.Context, q *sqlcdb.Queries, hh, id string, b snapshotBill) error {
	if err := q.UpdateBill(ctx, sqlcdb.UpdateBillParams{
		HouseholdID: hh, ID: id, AccountID: b.AccountID, Name: b.Name, AmountCents: b.AmountCents,
		FirstDueOn: b.FirstDueOn, RecurrenceUnit: b.RecurrenceUnit, RecurrenceEvery: b.RecurrenceEvery,
	}); err != nil {
		return friendly(err, "duplicate bill")
	}
	return q.UpdateBillTargets(ctx, sqlcdb.UpdateBillTargetsParams{HouseholdID: hh, BillID: &id, AccountID: b.AccountID, Name: b.Name})
}

// UndoEdit puts a bill back as it was before an edit. Once money moved on it,
// it was paid or it was edited again, it's too late.
func (s *Store) UndoEdit(ctx context.Context, hh Household, userID, id string) error {
	return s.inTx(ctx, func(q *sqlcdb.Queries) error {
		get := sqlcdb.GetBillEditParams{HouseholdID: hh.ID, ID: id}
		e, err := q.GetBillEdit(ctx, get)
		if err != nil {
			return gone(err)
		}
		billID := e.BillID
		if _, err := q.LockBill(ctx, sqlcdb.LockBillParams{HouseholdID: hh.ID, ID: billID}); err != nil {
			return gone(err)
		}
		if err := q.LockBillTargets(ctx, sqlcdb.LockBillTargetsParams{HouseholdID: hh.ID, BillID: &billID}); err != nil {
			return err
		}
		// Again now nobody else can change it.
		if e, err = q.GetBillEdit(ctx, get); err != nil {
			return gone(err)
		}
		if e.VoidedAt.Valid {
			return &ConflictError{Msg: "that was already undone"}
		}
		if e.Used {
			return &ConflictError{Msg: "can't undo: this target changed since"}
		}
		var was editSnapshot
		if err := json.Unmarshal([]byte(e.Before), &was); err != nil {
			return err
		}
		ids := make([]string, len(was.Targets))
		kept := map[string]bool{}
		for i, t := range was.Targets {
			ids[i], kept[t.ID] = t.ID, true
		}

		// The edit's own extra slices go away first, so numbers don't clash.
		plans, err := loadPlans(ctx, q, hh)
		if err != nil {
			return err
		}
		var extra []string
		for _, p := range plans {
			if _, ok := p.Targets[ids[0]]; !ok {
				continue
			}
			for t := range p.Targets {
				if !kept[t] {
					extra = append(extra, t)
				}
			}
		}
		if len(extra) > 0 {
			if err := q.ArchiveTargets(ctx, sqlcdb.ArchiveTargetsParams{HouseholdID: hh.ID, Ids: extra}); err != nil {
				return err
			}
		}
		for _, t := range was.Targets {
			if err := q.UpdateSlice(ctx, sqlcdb.UpdateSliceParams{HouseholdID: hh.ID, ID: t.ID, GoalCents: t.GoalCents, DueOn: t.DueOn, BillDueOn: &was.Bill.DueOn}); err != nil {
				return err
			}
		}
		if err := saveBill(ctx, q, hh.ID, billID, was.Bill); err != nil {
			return err
		}
		if err := replaceAllocations(ctx, q, hh.ID, append(ids, extra...), was.Allocations); err != nil {
			return err
		}
		return q.VoidBillEdit(ctx, sqlcdb.VoidBillEditParams{HouseholdID: hh.ID, ID: id, VoidedBy: optional(userID)})
	})
}

// BillWins are the entries that had funded a bill before an edit asked for
// more.
func (s *Store) BillWins(ctx context.Context, hh, billID string) (map[string]bool, error) {
	ids, err := s.q().BillWins(ctx, sqlcdb.BillWinsParams{HouseholdID: hh, BillID: billID})
	out := map[string]bool{}
	for _, id := range ids {
		out[id] = true
	}
	return out, err
}
