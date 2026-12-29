package store

import (
	"context"

	"github.com/pixelpatches/elevate-beta/api/internal/money"
	"github.com/pixelpatches/elevate-beta/api/internal/store/sqlcdb"
)

// FreeAccounts lists every account with the money in it that no target has.
func (s *Store) FreeAccounts(ctx context.Context, hh Household) ([]money.FreeAccount, error) {
	accounts, err := s.q().ListAccounts(ctx, hh.ID)
	if err != nil {
		return nil, err
	}
	events, err := ledgerEvents(ctx, s.q(), hh, nil)
	if err != nil {
		return nil, err
	}
	out := make([]money.FreeAccount, len(accounts))
	for i, a := range accounts {
		l := money.BuildLedger(events[a.ID])
		out[i] = money.FreeAccount{ID: a.ID, Name: a.Name, Free: l.Extra(), Short: l.Short()}
	}
	return out, nil
}

// ErrCoverChanged means the other phone moved money since the preview.
var ErrCoverChanged = &ConflictError{Msg: "something changed since you opened this, have another look"}

// CoverMonth saves a cover preview as one entry, so one Undo takes all of it
// back. plans are the ones it was worked out from: if a target or the account
// changed since, nothing is saved.
func (s *Store) CoverMonth(ctx context.Context, hh Household, userID string, plans []money.HomePlan, p money.CoverPreview) (Entry, error) {
	was := map[string]money.Cents{}
	for _, plan := range plans {
		for _, sl := range plan.Plan.Slices {
			was[sl.ID] = sl.Funded
		}
	}
	e := NewEntry{Amount: p.Amount, Allocations: p.Allocations}
	if err := checkEntry(e); err != nil {
		return Entry{}, err
	}
	var out Entry
	err := s.inTx(ctx, func(q *sqlcdb.Queries) error {
		funded, err := lockTargets(ctx, q, hh.ID, e.Allocations)
		if err != nil {
			return err
		}
		for _, l := range e.Allocations {
			if funded[l.TargetID] != was[l.TargetID] {
				return ErrCoverChanged
			}
		}
		l, err := lockLedger(ctx, q, hh, p.AccountID)
		if err != nil {
			return err
		}
		if l.Extra() != p.FreeBefore || l.Base == "" {
			return ErrCoverChanged
		}
		// Tied to the account's newest adjustment: that's the money it found.
		e.AdjustmentID = &l.Base
		if len(p.Moves) > 0 {
			e.fromAccountID = &p.AccountID
		}
		out, err = writeEntry(ctx, q, hh.ID, userID, "add", e, 1)
		return err
	})
	return out, err
}

// checkNotOverdrawn refuses a change that would leave an account having given
// other accounts' targets more than it had to give.
func checkNotOverdrawn(ctx context.Context, q *sqlcdb.Queries, hh Household, accountID, msg string) error {
	l, err := lockLedger(ctx, q, hh, accountID)
	if err != nil {
		return err
	}
	if l.Overdrawn() {
		return &ConflictError{Msg: msg}
	}
	return nil
}
