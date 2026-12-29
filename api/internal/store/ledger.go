package store

import (
	"context"
	"errors"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/pixelpatches/elevate-beta/api/internal/money"
	"github.com/pixelpatches/elevate-beta/api/internal/store/sqlcdb"
)

// An account's balance is replayed from what happened to it (package money,
// BuildLedger): entries on its targets, paid bills and adjustments.

func planKey(billID string, dueOn money.Date) string { return "b:" + billID + ":" + dueOn.String() }

func optional(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

// badID is true when Postgres refused an ID that isn't a UUID.
func badID(err error) bool {
	var pg *pgconn.PgError
	return errors.As(err, &pg) && pg.Code == "22P02"
}

// gone turns "no such row" and malformed IDs into ErrNotFound.
func gone(err error) error {
	if badID(err) {
		return ErrNotFound
	}
	return notFound(err)
}

// ledgerEvents reads every live event by account; one account when given.
func ledgerEvents(ctx context.Context, q *sqlcdb.Queries, hh Household, accountID *string) (map[string][]money.LedgerEvent, error) {
	out := map[string][]money.LedgerEvent{}
	flows, err := q.LedgerFlows(ctx, sqlcdb.LedgerFlowsParams{HouseholdID: hh.ID, AccountID: accountID})
	if err != nil {
		return nil, err
	}
	for _, r := range flows {
		list := out[r.AccountID]
		if len(list) == 0 || list[len(list)-1].ID != r.EntryID {
			rec := entryRecord(hh, r.EntryID, r.Kind, 0, r.Note, r.SourceName, r.OccurredAt.Time, r.AdjustmentID, r.FromAccountName)
			list = append(list, money.LedgerEvent{
				ID: rec.ID, Kind: money.EventKind(rec.Kind), At: r.OccurredAt.Time, On: rec.On,
				Starting: rec.Starting, Source: rec.Source, Note: rec.Note,
				AdjustmentID: deref(r.AdjustmentID), FromAccount: rec.FromAccount,
			})
		}
		plan := "t:" + r.TargetID
		if r.BillID != nil && r.BillDueOn != nil {
			plan = planKey(*r.BillID, *r.BillDueOn)
		}
		e := &list[len(list)-1]
		e.Lines = append(e.Lines, money.LedgerLine{TargetID: r.TargetID, Name: r.TargetName, Plan: plan, Change: r.ChangeCents})
		out[r.AccountID] = list
	}
	moves, err := q.LedgerMoves(ctx, sqlcdb.LedgerMovesParams{HouseholdID: hh.ID, AccountID: accountID})
	if err != nil {
		return nil, err
	}
	for i, r := range moves {
		list := out[r.FromAccountID]
		if i == 0 || moves[i-1].EntryID != r.EntryID {
			list = append(list, money.LedgerEvent{ID: r.EntryID, Kind: money.EventMove, At: r.OccurredAt.Time, On: hh.day(r.OccurredAt.Time)})
		}
		e := &list[len(list)-1]
		e.Total += r.AmountCents
		e.Lines = append(e.Lines, money.LedgerLine{TargetID: r.TargetID, Name: r.TargetName, Change: r.AmountCents})
		if !slices.Contains(e.ToAccounts, r.ToAccountName) {
			e.ToAccounts = append(e.ToAccounts, r.ToAccountName)
		}
		out[r.FromAccountID] = list
	}
	rehomes, err := q.LedgerRehomes(ctx, sqlcdb.LedgerRehomesParams{HouseholdID: hh.ID, AccountID: accountID})
	if err != nil {
		return nil, err
	}
	for _, r := range rehomes {
		e := money.LedgerEvent{ID: r.ID, Kind: money.EventRehome, At: r.CreatedAt.Time, On: hh.day(r.CreatedAt.Time)}
		plan, saved := planKey(r.BillID, r.BillDueOn), money.Cents(r.SavedCents)
		left, came := e, e
		left.ToAccounts = []string{r.ToAccountName}
		left.Lines = []money.LedgerLine{{TargetID: r.TargetID, Name: r.BillName, Plan: plan, Change: -saved}}
		came.FromAccount = &r.FromAccountName
		came.Lines = []money.LedgerLine{{TargetID: r.TargetID, Name: r.BillName, Plan: plan, Change: saved}}
		out[r.FromAccountID] = append(out[r.FromAccountID], left)
		out[r.ToAccountID] = append(out[r.ToAccountID], came)
	}
	payments, err := q.LedgerPayments(ctx, sqlcdb.LedgerPaymentsParams{HouseholdID: hh.ID, AccountID: accountID})
	if err != nil {
		return nil, err
	}
	for _, r := range payments {
		out[r.AccountID] = append(out[r.AccountID], money.LedgerEvent{
			ID: r.ID, Kind: money.EventPaid, At: r.OccurredAt.Time, On: hh.day(r.OccurredAt.Time),
			Plan: planKey(r.BillID, r.BillDueOn), Name: r.BillName, Total: r.TotalCents, AdjustmentID: deref(r.AdjustmentID),
		})
	}
	adjustments, err := q.LedgerAdjustments(ctx, sqlcdb.LedgerAdjustmentsParams{HouseholdID: hh.ID, AccountID: accountID})
	if err != nil {
		return nil, err
	}
	for _, r := range adjustments {
		out[r.AccountID] = append(out[r.AccountID], money.LedgerEvent{
			ID: r.ID, Kind: money.EventAdjustment, At: r.OccurredAt.Time, On: hh.day(r.OccurredAt.Time),
			Note: r.Note, Stated: r.BalanceCents,
		})
	}
	return out, nil
}

// lockLedger locks an account and replays it.
func lockLedger(ctx context.Context, q *sqlcdb.Queries, hh Household, accountID string) (money.Ledger, error) {
	if _, err := q.LockAccount(ctx, sqlcdb.LockAccountParams{HouseholdID: hh.ID, ID: accountID}); err != nil {
		return money.Ledger{}, gone(err)
	}
	events, err := ledgerEvents(ctx, q, hh, &accountID)
	if err != nil {
		return money.Ledger{}, err
	}
	return money.BuildLedger(events[accountID]), nil
}

// addPaid fills in what LoadPlans knows about bills being paid.
func addPaid(ctx context.Context, q *sqlcdb.Queries, hh Household, plans []money.HomePlan, index map[string]int) error {
	payments, err := q.LedgerPayments(ctx, sqlcdb.LedgerPaymentsParams{HouseholdID: hh.ID})
	if err != nil {
		return err
	}
	for _, r := range payments {
		if i, ok := index[planKey(r.BillID, r.BillDueOn)]; ok {
			plans[i].Paid = money.NewPaid(r.ID, hh.day(r.OccurredAt.Time), plans[i].Plan)
		}
	}
	notYet, err := q.ListNotYetPaid(ctx, hh.ID)
	if err != nil {
		return err
	}
	for _, r := range notYet {
		if i, ok := index[planKey(r.BillID, r.BillDueOn)]; ok {
			plans[i].NotYetOn = &r.AnsweredOn
		}
	}
	adjustments, err := q.LedgerAdjustments(ctx, sqlcdb.LedgerAdjustmentsParams{HouseholdID: hh.ID})
	if err != nil {
		return err
	}
	last := map[string]money.Date{} // oldest first, so the newest wins
	for _, r := range adjustments {
		last[r.AccountID] = hh.day(r.OccurredAt.Time)
	}
	for i := range plans {
		for _, t := range plans[i].Targets {
			if on, ok := last[t.AccountID]; ok {
				plans[i].AdjustedOn = &on
			}
			break // a plan's targets share one account
		}
	}
	return nil
}

// AccountDetails is one account's page.
func (s *Store) AccountDetails(ctx context.Context, hh Household, id string, today money.Date) (money.AccountDetails, error) {
	accounts, err := s.q().ListAccounts(ctx, hh.ID)
	if err != nil {
		return money.AccountDetails{}, err
	}
	name := ""
	for _, a := range accounts {
		if a.ID == id {
			name = a.Name
		}
	}
	if name == "" {
		return money.AccountDetails{}, ErrNotFound
	}
	plans, err := s.LoadPlans(ctx, hh)
	if err != nil {
		return money.AccountDetails{}, err
	}
	events, err := ledgerEvents(ctx, s.q(), hh, &id)
	if err != nil {
		return money.AccountDetails{}, err
	}
	return money.BuildAccount(id, name, plans, events[id], today, hh.WeekStartsOn), nil
}

func checkStated(balance money.Cents) error {
	if balance < 0 {
		return invalid("an account can't hold less than $0")
	}
	return nil
}

// PreviewAdjustment says what stating a balance would do. It saves nothing.
func (s *Store) PreviewAdjustment(ctx context.Context, hh Household, id string, balance money.Cents) (money.AdjustmentPreview, error) {
	if err := checkStated(balance); err != nil {
		return money.AdjustmentPreview{}, err
	}
	ok, err := s.q().AccountExists(ctx, sqlcdb.AccountExistsParams{HouseholdID: hh.ID, ID: id})
	if err != nil {
		return money.AdjustmentPreview{}, gone(err)
	}
	if !ok {
		return money.AdjustmentPreview{}, ErrNotFound
	}
	events, err := ledgerEvents(ctx, s.q(), hh, &id)
	if err != nil {
		return money.AdjustmentPreview{}, err
	}
	return money.PreviewAdjustment(money.BuildLedger(events[id]), balance), nil
}

// AdjustAccount saves what an account really holds (D121).
func (s *Store) AdjustAccount(ctx context.Context, hh Household, userID, id string, balance money.Cents, note *string) (string, error) {
	if err := checkStated(balance); err != nil {
		return "", err
	}
	if note != nil && len([]rune(*note)) > 280 {
		return "", invalid("note can be up to 280 characters")
	}
	var out string
	err := s.inTx(ctx, func(q *sqlcdb.Queries) error {
		l, err := lockLedger(ctx, q, hh, id)
		if err != nil {
			return err
		}
		if l.Balance == balance {
			return invalid("that already matches")
		}
		out, err = q.CreateAdjustment(ctx, sqlcdb.CreateAdjustmentParams{
			HouseholdID: hh.ID, AccountID: id, BalanceCents: balance, Note: note, CreatedBy: optional(userID),
		})
		return err
	})
	return out, err
}

// StatedBalance is what one account really holds, when saying it for several.
type StatedBalance struct {
	AccountID string       `json:"account_id"`
	Balance   *money.Cents `json:"balance_cents"`
}

// BalancePreview is what stating a balance would do to one of them.
type BalancePreview struct {
	AccountID string `json:"account_id"`
	money.AdjustmentPreview
}

func checkBalances(list []StatedBalance) error {
	if len(list) == 0 {
		return invalid("nothing to change")
	}
	seen := map[string]bool{}
	for _, b := range list {
		if b.Balance == nil {
			return invalid("enter what each account holds")
		}
		if err := checkStated(*b.Balance); err != nil {
			return err
		}
		if seen[b.AccountID] {
			return invalid("each account can only be there once")
		}
		seen[b.AccountID] = true
	}
	return nil
}

// PreviewBalances says what stating several balances would do, in the order
// asked. It saves nothing.
func (s *Store) PreviewBalances(ctx context.Context, hh Household, list []StatedBalance) ([]BalancePreview, error) {
	if err := checkBalances(list); err != nil {
		return nil, err
	}
	accounts, err := s.q().ListAccounts(ctx, hh.ID)
	if err != nil {
		return nil, err
	}
	known := map[string]bool{}
	for _, a := range accounts {
		known[a.ID] = true
	}
	events, err := ledgerEvents(ctx, s.q(), hh, nil)
	if err != nil {
		return nil, err
	}
	out := make([]BalancePreview, len(list))
	for i, b := range list {
		if !known[b.AccountID] {
			return nil, ErrNotFound
		}
		out[i] = BalancePreview{AccountID: b.AccountID, AdjustmentPreview: money.PreviewAdjustment(money.BuildLedger(events[b.AccountID]), *b.Balance)}
	}
	return out, nil
}

// AdjustAccounts saves what several accounts really hold: one adjustment
// each, all or none. An account that already matches is left alone.
func (s *Store) AdjustAccounts(ctx context.Context, hh Household, userID string, list []StatedBalance) ([]string, error) {
	if err := checkBalances(list); err != nil {
		return nil, err
	}
	// Always locked in the same order, so two phones saving at once can't
	// wait on each other forever.
	list = slices.Clone(list)
	slices.SortFunc(list, func(a, b StatedBalance) int { return strings.Compare(a.AccountID, b.AccountID) })
	var out []string
	err := s.inTx(ctx, func(q *sqlcdb.Queries) error {
		for _, b := range list {
			l, err := lockLedger(ctx, q, hh, b.AccountID)
			if err != nil {
				return err
			}
			if l.Balance == *b.Balance {
				continue
			}
			id, err := q.CreateAdjustment(ctx, sqlcdb.CreateAdjustmentParams{
				HouseholdID: hh.ID, AccountID: b.AccountID, BalanceCents: *b.Balance, CreatedBy: optional(userID),
			})
			if err != nil {
				return err
			}
			out = append(out, id)
		}
		if len(out) == 0 {
			return invalid("those already match")
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return out, nil
}

// VoidAdjustments takes several adjustments back, all or none.
func (s *Store) VoidAdjustments(ctx context.Context, hh Household, userID string, ids []string) error {
	if len(ids) == 0 {
		return invalid("nothing to undo")
	}
	ids = slices.Sorted(slices.Values(ids))
	return s.inTx(ctx, func(q *sqlcdb.Queries) error {
		for _, id := range ids {
			if err := voidAdjustment(ctx, q, hh, userID, id); err != nil {
				return err
			}
		}
		return nil
	})
}

// VoidAdjustment takes an adjustment back. What was assigned from it stays,
// as ordinary adds and deducts.
func (s *Store) VoidAdjustment(ctx context.Context, hh Household, userID, id string) error {
	return s.inTx(ctx, func(q *sqlcdb.Queries) error { return voidAdjustment(ctx, q, hh, userID, id) })
}

func voidAdjustment(ctx context.Context, q *sqlcdb.Queries, hh Household, userID, id string) error {
	return changeAdjustment(ctx, q, hh, id, true, func() error {
		return q.VoidAdjustment(ctx, sqlcdb.VoidAdjustmentParams{HouseholdID: hh.ID, ID: id, VoidedBy: optional(userID)})
	})
}

// RestoreAdjustment puts a removed adjustment back.
func (s *Store) RestoreAdjustment(ctx context.Context, hh Household, id string) error {
	return s.inTx(ctx, func(q *sqlcdb.Queries) error {
		return changeAdjustment(ctx, q, hh, id, false, func() error {
			return q.RestoreAdjustment(ctx, sqlcdb.RestoreAdjustmentParams{HouseholdID: hh.ID, ID: id})
		})
	})
}

func changeAdjustment(ctx context.Context, q *sqlcdb.Queries, hh Household, id string, live bool, change func() error) error {
	a, err := q.GetAdjustmentForUpdate(ctx, sqlcdb.GetAdjustmentForUpdateParams{HouseholdID: hh.ID, ID: id})
	if err != nil {
		return gone(err)
	}
	if a.VoidedAt.Valid == live {
		if live {
			return &ConflictError{Msg: "that adjustment was already removed"}
		}
		return &ConflictError{Msg: "that adjustment is already back"}
	}
	if err := change(); err != nil {
		return err
	}
	return checkNotOverdrawn(ctx, q, hh, a.AccountID, "some of that money is on targets in another account; remove that entry first")
}

// checkAssignment makes sure an entry tied to an adjustment only sorts out
// that adjustment's gap: the account's newest one, its own targets, and no
// more than the gap.
func checkAssignment(ctx context.Context, q *sqlcdb.Queries, hh Household, kind money.EntryKind, e NewEntry) error {
	if e.AdjustmentID == nil {
		return nil
	}
	a, err := q.GetAdjustmentForUpdate(ctx, sqlcdb.GetAdjustmentForUpdateParams{HouseholdID: hh.ID, ID: *e.AdjustmentID})
	if err != nil {
		return gone(err)
	}
	l, err := lockLedger(ctx, q, hh, a.AccountID)
	if err != nil {
		return err
	}
	if a.VoidedAt.Valid || l.Base != a.ID {
		return &ConflictError{Msg: "that account was adjusted again since, start over from its page"}
	}
	gap := l.Short()
	if kind == money.KindAdd {
		gap = l.Extra()
	}
	if e.Amount > gap {
		return invalid("that's more than the adjustment left to sort out")
	}
	ids := make([]string, len(e.Allocations))
	for i, line := range e.Allocations {
		ids[i] = line.TargetID
	}
	n, err := q.CountTargetsInAccount(ctx, sqlcdb.CountTargetsInAccountParams{HouseholdID: hh.ID, AccountID: a.AccountID, Ids: ids})
	if err != nil {
		return err
	}
	if int(n) != len(ids) {
		return invalid("pick targets kept in that account")
	}
	return nil
}

// Payment is what marking a bill paid did.
type Payment struct {
	ID          string      `json:"id"`
	Name        string      `json:"name"`
	AccountID   string      `json:"account_id"`
	AccountName string      `json:"account_name"`
	Left        money.Cents `json:"left_cents"`
	// AlreadyOut: the account's balance didn't move, it was already out.
	AlreadyOut bool `json:"already_out"`
}

// MarkPaid records that the bill a target belongs to was paid (D150). The
// whole bill is paid, never one slice. alreadyOut means its money was
// already gone when the account was last adjusted.
func (s *Store) MarkPaid(ctx context.Context, hh Household, userID, targetID string, alreadyOut bool) (Payment, error) {
	var out Payment
	err := s.inTx(ctx, func(q *sqlcdb.Queries) error {
		b, err := q.BillOccurrence(ctx, sqlcdb.BillOccurrenceParams{HouseholdID: hh.ID, ID: targetID})
		if err != nil {
			return gone(err)
		}
		account, err := q.LockAccount(ctx, sqlcdb.LockAccountParams{HouseholdID: hh.ID, ID: b.AccountID})
		if err != nil {
			return gone(err)
		}
		l, err := lockLedger(ctx, q, hh, b.AccountID)
		if err != nil {
			return err
		}
		var tie *string
		if alreadyOut {
			tie = optional(l.Base)
		}
		id, err := q.CreatePayment(ctx, sqlcdb.CreatePaymentParams{
			HouseholdID: hh.ID, BillID: b.BillID, BillDueOn: *b.BillDueOn, AdjustmentID: tie, CreatedBy: optional(userID),
		})
		if err != nil {
			return friendly(err, "that bill is already marked paid")
		}
		events, err := ledgerEvents(ctx, q, hh, &b.AccountID)
		if err != nil {
			return err
		}
		out = Payment{ID: id, Name: b.Name, AccountID: b.AccountID, AccountName: account.Name, AlreadyOut: tie != nil}
		for _, r := range money.BuildLedger(events[b.AccountID]).Rows {
			if r.ID == id {
				out.Left = -r.Change
			}
		}
		return nil
	})
	return out, err
}

// VoidPayment takes "paid" back: the money is in the account again.
func (s *Store) VoidPayment(ctx context.Context, hh Household, userID, id string) error {
	return s.changePayment(ctx, hh, id, true, func(q *sqlcdb.Queries) error {
		return q.VoidPayment(ctx, sqlcdb.VoidPaymentParams{HouseholdID: hh.ID, ID: id, VoidedBy: optional(userID)})
	})
}

// RestorePayment marks it paid again, as of the same moment.
func (s *Store) RestorePayment(ctx context.Context, hh Household, id string) error {
	return s.changePayment(ctx, hh, id, false, func(q *sqlcdb.Queries) error {
		return friendly(q.RestorePayment(ctx, sqlcdb.RestorePaymentParams{HouseholdID: hh.ID, ID: id}), "that bill is already marked paid")
	})
}

func (s *Store) changePayment(ctx context.Context, hh Household, id string, live bool, change func(q *sqlcdb.Queries) error) error {
	return s.inTx(ctx, func(q *sqlcdb.Queries) error {
		p, err := q.GetPaymentForUpdate(ctx, sqlcdb.GetPaymentForUpdateParams{HouseholdID: hh.ID, ID: id})
		if err != nil {
			return gone(err)
		}
		if p.VoidedAt.Valid == live {
			if live {
				return &ConflictError{Msg: "that was already undone"}
			}
			return &ConflictError{Msg: "that bill is already marked paid"}
		}
		return change(q)
	})
}

// NotYetPaid hides "Did it get paid?" for the rest of today.
func (s *Store) NotYetPaid(ctx context.Context, hh Household, targetID string, today money.Date) error {
	return s.inTx(ctx, func(q *sqlcdb.Queries) error {
		b, err := q.BillOccurrence(ctx, sqlcdb.BillOccurrenceParams{HouseholdID: hh.ID, ID: targetID})
		if err != nil {
			return gone(err)
		}
		return q.SetNotYetPaid(ctx, sqlcdb.SetNotYetPaidParams{
			HouseholdID: hh.ID, BillID: b.BillID, BillDueOn: *b.BillDueOn, AnsweredOn: today,
		})
	})
}
