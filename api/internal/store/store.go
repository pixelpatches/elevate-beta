// Package store is the Go API's only door to Postgres. It runs every money
// change in one transaction, so a target's funding is never half-written.
//
// Queries live in queries/*.sql and are compiled to typed Go by sqlc
// (package sqlcdb). This package adds transactions, validation and the
// mapping to the pure rules in package money.
package store

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/pixelpatches/elevate-beta/api/internal/money"
	"github.com/pixelpatches/elevate-beta/api/internal/store/sqlcdb"
)

// Errors the HTTP layer turns into status codes.
var (
	ErrNotFound    = errors.New("not found")
	ErrNoHousehold = errors.New("this login has no household yet")
)

// InvalidError is a request the rules refuse. Its message is shown as is.
type InvalidError struct{ Msg string }

func (e *InvalidError) Error() string { return e.Msg }

func invalid(format string, a ...any) error { return &InvalidError{Msg: fmt.Sprintf(format, a...)} }

// ConflictError is a request that clashes with existing data, such as a
// duplicate name or undoing something twice.
type ConflictError struct{ Msg string }

func (e *ConflictError) Error() string { return e.Msg }

// Store wraps a Postgres connection pool.
type Store struct {
	pool *pgxpool.Pool
}

// Open connects to Postgres. Supabase's transaction pooler can't keep
// prepared statements between transactions, so statements are sent with
// the extended protocol but never cached.
func Open(ctx context.Context, url string) (*Store, error) {
	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		return nil, fmt.Errorf("database url: %w", err)
	}
	cfg.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeExec
	cfg.MaxConns = 4
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, err
	}
	return &Store{pool: pool}, nil
}

// Close releases the pool.
func (s *Store) Close() { s.pool.Close() }

// Ping checks the database answers.
func (s *Store) Ping(ctx context.Context) error { return s.pool.Ping(ctx) }

func (s *Store) q() *sqlcdb.Queries { return sqlcdb.New(s.pool) }

func (s *Store) inTx(ctx context.Context, fn func(q *sqlcdb.Queries) error) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		return fn(sqlcdb.New(tx))
	})
}

func notFound(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	return err
}

// friendly turns constraint errors into messages people can act on.
func friendly(err error, unique string) error {
	var pg *pgconn.PgError
	if errors.As(err, &pg) {
		switch pg.Code {
		case "23505":
			return &ConflictError{Msg: unique}
		case "23514", "23502":
			return invalid("that doesn't fit the rules (%s)", pg.ConstraintName)
		}
	}
	return err
}

// ---------------------------------------------------------------------------
// Households
// ---------------------------------------------------------------------------

// Household is the shared space a login belongs to.
type Household struct {
	ID             string       `json:"id"`
	Name           string       `json:"name"`
	TimeZone       string       `json:"time_zone"`
	WeekStartsOn   time.Weekday `json:"week_starts_on"`
	SplitThreshold money.Cents  `json:"split_threshold_cents"`
	// FirstWinSeen: the full-screen first win was already shown on some
	// phone, so it never shows again (D113).
	FirstWinSeen bool `json:"first_win_seen"`
	// SetupDone: someone finished Setup ("Take me Home", D114). Until then
	// the app sends you back to Setup.
	SetupDone bool `json:"setup_done"`
	// PaceThrough is the month (its first day) picked on Insights for the pace
	// and forecast; 0 is Automatic. Insights sends it, with what it means.
	PaceThrough money.Date     `json:"-"`
	Location    *time.Location `json:"-"`
}

// Today is the household's current calendar day in its time zone.
func (h Household) Today(now time.Time) money.Date { return money.Today(now, h.Location) }

func (h Household) day(at time.Time) money.Date { return money.DateFromTime(at.In(h.Location)) }

func toHousehold(r sqlcdb.Household) Household {
	loc, err := time.LoadLocation(r.TimeZone)
	if err != nil {
		loc = time.UTC
	}
	var through money.Date
	if r.PaceThrough != nil {
		through = *r.PaceThrough
	}
	return Household{
		ID: r.ID, Name: r.Name, TimeZone: r.TimeZone,
		WeekStartsOn: time.Weekday(r.WeekStartsOn), SplitThreshold: r.SplitThresholdCents,
		FirstWinSeen: r.FirstWinSeenAt.Valid, SetupDone: r.SetupDoneAt.Valid, PaceThrough: through, Location: loc,
	}
}

// ValidateTimeZone checks an IANA zone name such as "America/New_York".
func ValidateTimeZone(tz string) error {
	if tz == "" || tz == "Local" {
		return invalid("time zone is required")
	}
	if _, err := time.LoadLocation(tz); err != nil {
		return invalid("unknown time zone %q", tz)
	}
	return nil
}

// HouseholdForUser returns the user's household or ErrNoHousehold.
func (s *Store) HouseholdForUser(ctx context.Context, userID string) (Household, error) {
	r, err := s.q().GetHouseholdForUser(ctx, userID)
	if errors.Is(err, pgx.ErrNoRows) {
		return Household{}, ErrNoHousehold
	}
	if err != nil {
		return Household{}, err
	}
	return toHousehold(r), nil
}

// CreateHousehold makes a household with the user as its owner. A login
// that already has one gets a conflict.
func (s *Store) CreateHousehold(ctx context.Context, userID, name, tz string) (Household, error) {
	if err := ValidateTimeZone(tz); err != nil {
		return Household{}, err
	}
	if err := checkName(name, 80); err != nil {
		return Household{}, err
	}
	var out Household
	err := s.inTx(ctx, func(q *sqlcdb.Queries) error {
		if _, err := q.GetHouseholdForUser(ctx, userID); err == nil {
			return &ConflictError{Msg: "this login already has a household"}
		} else if !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		h, err := q.CreateHousehold(ctx, sqlcdb.CreateHouseholdParams{Name: name, TimeZone: tz})
		if err != nil {
			return err
		}
		if err := q.AddHouseholdMember(ctx, sqlcdb.AddHouseholdMemberParams{
			HouseholdID: h.ID, UserID: userID, Role: "owner",
		}); err != nil {
			return err
		}
		out = toHousehold(h)
		return nil
	})
	return out, err
}

// MarkSetupDone records that Setup was finished (D114).
func (s *Store) MarkSetupDone(ctx context.Context, id string) error {
	return s.q().MarkSetupDone(ctx, id)
}

// MarkFirstWinSeen records that the first win was shown (D113).
func (s *Store) MarkFirstWinSeen(ctx context.Context, id string) error {
	return s.q().MarkFirstWinSeen(ctx, id)
}

// SetPaceThrough picks the month the pace and forecast look through, for the
// whole household; nil is Automatic.
func (s *Store) SetPaceThrough(ctx context.Context, id string, month *money.Date) error {
	return s.q().SetPaceThrough(ctx, sqlcdb.SetPaceThroughParams{ID: id, Month: month})
}

// UpdateHousehold changes the name and/or time zone (household-wide).
func (s *Store) UpdateHousehold(ctx context.Context, id string, name, tz *string) (Household, error) {
	if tz != nil {
		if err := ValidateTimeZone(*tz); err != nil {
			return Household{}, err
		}
	}
	if name != nil {
		if err := checkName(*name, 80); err != nil {
			return Household{}, err
		}
	}
	r, err := s.q().UpdateHousehold(ctx, sqlcdb.UpdateHouseholdParams{ID: id, Name: name, TimeZone: tz})
	if err != nil {
		return Household{}, notFound(err)
	}
	return toHousehold(r), nil
}

func checkName(name string, max int) error {
	n := len([]rune(name))
	if n < 1 || n > max {
		return invalid("name must be 1 to %d characters", max)
	}
	return nil
}

// ---------------------------------------------------------------------------
// Accounts and income sources
// ---------------------------------------------------------------------------

// Account is a named place money sits. Its balance is derived from its
// targets, paid bills and adjustments, never stored.
type Account struct {
	ID      string      `json:"id"`
	Name    string      `json:"name"`
	Balance money.Cents `json:"balance_cents"`
	// InTargets is the part its targets count on.
	InTargets   money.Cents `json:"in_targets_cents"`
	TargetCount int         `json:"target_count"`
	// Gap is set when the account and its targets disagree, like on its page.
	Gap *money.AccountGap `json:"gap,omitempty"`
}

// ListAccounts returns the household's accounts with derived balances.
func (s *Store) ListAccounts(ctx context.Context, hh Household, today money.Date) ([]Account, error) {
	rows, err := s.q().ListAccounts(ctx, hh.ID)
	if err != nil {
		return nil, err
	}
	events, err := ledgerEvents(ctx, s.q(), hh, nil)
	if err != nil {
		return nil, err
	}
	plans, err := s.LoadPlans(ctx, hh)
	if err != nil {
		return nil, err
	}
	out := make([]Account, len(rows))
	for i, r := range rows {
		d := money.BuildAccount(r.ID, r.Name, plans, events[r.ID], today, hh.WeekStartsOn)
		out[i] = Account{ID: r.ID, Name: r.Name, Balance: d.Balance, InTargets: d.InTargets, TargetCount: int(r.TargetCount), Gap: d.Gap}
	}
	return out, nil
}

// CreateAccount adds an account. What it already holds, if said, is saved as
// its first adjustment.
func (s *Store) CreateAccount(ctx context.Context, hh, userID, name string, balance money.Cents) (Account, error) {
	if err := checkName(name, 60); err != nil {
		return Account{}, err
	}
	if err := checkStated(balance); err != nil {
		return Account{}, err
	}
	var out Account
	err := s.inTx(ctx, func(q *sqlcdb.Queries) error {
		r, err := q.CreateAccount(ctx, sqlcdb.CreateAccountParams{HouseholdID: hh, Name: name})
		if err != nil {
			return friendly(err, "there's already an account with that name")
		}
		out = Account{ID: r.ID, Name: r.Name, Balance: balance}
		if balance == 0 {
			return nil
		}
		_, err = q.CreateAdjustment(ctx, sqlcdb.CreateAdjustmentParams{
			HouseholdID: hh, AccountID: r.ID, BalanceCents: balance, CreatedBy: optional(userID),
		})
		return err
	})
	if err != nil {
		return Account{}, err
	}
	return out, nil
}

// RenameAccount renames an account.
func (s *Store) RenameAccount(ctx context.Context, hh, id, name string) error {
	if err := checkName(name, 60); err != nil {
		return err
	}
	_, err := s.q().RenameAccount(ctx, sqlcdb.RenameAccountParams{HouseholdID: hh, ID: id, Name: name})
	return friendly(notFound(err), "there's already an account with that name")
}

// IncomeSource is a saved "where the money came from" chip.
type IncomeSource struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// ListIncomeSources returns the saved sources, A to Z.
func (s *Store) ListIncomeSources(ctx context.Context, hh string) ([]IncomeSource, error) {
	rows, err := s.q().ListIncomeSources(ctx, hh)
	if err != nil {
		return nil, err
	}
	out := make([]IncomeSource, len(rows))
	for i, r := range rows {
		out[i] = IncomeSource{ID: r.ID, Name: r.Name}
	}
	return out, nil
}

// CreateIncomeSource saves a new source.
func (s *Store) CreateIncomeSource(ctx context.Context, hh, name string) (IncomeSource, error) {
	if err := checkName(name, 60); err != nil {
		return IncomeSource{}, err
	}
	r, err := s.q().CreateIncomeSource(ctx, sqlcdb.CreateIncomeSourceParams{HouseholdID: hh, Name: name})
	if err != nil {
		return IncomeSource{}, friendly(err, "that source is already saved")
	}
	return IncomeSource{ID: r.ID, Name: r.Name}, nil
}

// ---------------------------------------------------------------------------
// Bills and targets
// ---------------------------------------------------------------------------

// NewBill is a request to create a bill (shown as a "target" in the app).
type NewBill struct {
	AccountID string            `json:"account_id"`
	Name      string            `json:"name"`
	Amount    money.Cents       `json:"amount_cents"`
	DueOn     *money.Date       `json:"due_on"`
	Repeats   *money.Recurrence `json:"repeats"`
	// Starting is money already set aside ("Already set aside?"). It is
	// saved as an add entry noted "Starting amount" that fills slice 1
	// first (surplus rolls forward).
	Starting money.Cents `json:"starting_cents"`
}

// StartingNote marks the entry created from a starting amount.
const StartingNote = "Starting amount"

// CreatedBill is what CreateBill made.
type CreatedBill struct {
	BillID    string   `json:"bill_id"`
	TargetIDs []string `json:"target_ids"`
	EntryID   string   `json:"starting_entry_id,omitempty"`
}

// CheckNewBill validates a bill request and plans its slices as of today.
func CheckNewBill(b NewBill, hh Household, today money.Date) ([]money.SliceSpec, error) {
	if err := checkName(b.Name, 80); err != nil {
		return nil, err
	}
	if b.DueOn == nil {
		return nil, invalid("due date is required")
	}
	if b.Repeats != nil {
		if err := b.Repeats.Validate(); err != nil {
			return nil, invalid("%s", err)
		}
	}
	if b.Starting < 0 {
		return nil, invalid("starting amount can't be negative")
	}
	specs, err := money.Split(b.Amount, *b.DueOn, today, hh.SplitThreshold)
	if err != nil {
		return nil, invalid("%s", err)
	}
	return specs, nil
}

// CreateBill saves a bill, its targets and any starting amount at once.
func (s *Store) CreateBill(ctx context.Context, hh Household, userID string, b NewBill, today money.Date) (CreatedBill, error) {
	specs, err := CheckNewBill(b, hh, today)
	if err != nil {
		return CreatedBill{}, err
	}
	var out CreatedBill
	err = s.inTx(ctx, func(q *sqlcdb.Queries) error {
		ok, err := q.AccountExists(ctx, sqlcdb.AccountExistsParams{HouseholdID: hh.ID, ID: b.AccountID})
		if err != nil {
			return err
		}
		if !ok {
			return invalid("pick one of your accounts")
		}
		params := sqlcdb.CreateBillParams{
			HouseholdID: hh.ID, AccountID: b.AccountID, Name: b.Name, AmountCents: b.Amount,
			FirstDueOn: *b.DueOn, RecurrenceEvery: 1, StartsOn: today,
		}
		if b.Repeats != nil {
			params.RecurrenceUnit = &b.Repeats.Unit
			params.RecurrenceEvery = int16(b.Repeats.Every)
		}
		bill, err := q.CreateBill(ctx, params)
		if err != nil {
			return friendly(err, "duplicate bill")
		}
		out.BillID = bill.ID
		for _, sp := range specs {
			id, err := q.CreateTarget(ctx, sqlcdb.CreateTargetParams{
				HouseholdID: hh.ID, AccountID: b.AccountID, BillID: &bill.ID, BillDueOn: b.DueOn,
				SliceNumber: pgtype.Int2{Int16: int16(sp.Number), Valid: true},
				Name:        b.Name, GoalCents: sp.Goal, DueOn: sp.DueOn,
			})
			if err != nil {
				return err
			}
			out.TargetIDs = append(out.TargetIDs, id)
		}
		if b.Starting > 0 {
			note := StartingNote
			e, err := writeEntry(ctx, q, hh.ID, userID, "add", NewEntry{
				Amount: b.Starting, Note: &note,
				Allocations: []money.Allocation{{TargetID: out.TargetIDs[0], Amount: b.Starting}},
			}, 1)
			if err != nil {
				return err
			}
			out.EntryID = e.ID
		}
		return nil
	})
	return out, err
}

// UndoBill takes back a bill that was just added: its targets are archived and
// its starting amount voided. Once other money was logged to it, or it was
// marked paid, it's part of the history and undo is refused.
func (s *Store) UndoBill(ctx context.Context, hh Household, userID, id string) error {
	return s.inTx(ctx, func(q *sqlcdb.Queries) error {
		archived, err := q.LockBill(ctx, sqlcdb.LockBillParams{HouseholdID: hh.ID, ID: id})
		if err != nil {
			return gone(err)
		}
		if archived {
			return &ConflictError{Msg: "that was already undone"}
		}
		if err := q.LockBillTargets(ctx, sqlcdb.LockBillTargetsParams{HouseholdID: hh.ID, BillID: &id}); err != nil {
			return err
		}
		used, err := q.BillUsed(ctx, sqlcdb.BillUsedParams{HouseholdID: hh.ID, BillID: id})
		if err != nil {
			return err
		}
		if used {
			return &ConflictError{Msg: "can't undo: money already moved on this target"}
		}
		if err := q.VoidBillEntries(ctx, sqlcdb.VoidBillEntriesParams{HouseholdID: hh.ID, BillID: &id, VoidedBy: &userID}); err != nil {
			return err
		}
		if err := q.ArchiveBillTargets(ctx, sqlcdb.ArchiveBillTargetsParams{HouseholdID: hh.ID, BillID: &id}); err != nil {
			return err
		}
		return q.ArchiveBill(ctx, sqlcdb.ArchiveBillParams{HouseholdID: hh.ID, ID: id})
	})
}

// LoadPlans reads every active target with its funding and groups them
// into plans (one per bill occurrence, one per standalone goal).
func (s *Store) LoadPlans(ctx context.Context, hh Household) ([]money.HomePlan, error) {
	return loadPlans(ctx, s.q(), hh)
}

func loadPlans(ctx context.Context, q *sqlcdb.Queries, hh Household) ([]money.HomePlan, error) {
	rows, err := q.ListActiveTargets(ctx, hh.ID)
	if err != nil {
		return nil, err
	}
	var plans []money.HomePlan
	index := map[string]int{}
	for _, r := range rows {
		key := "t:" + r.ID
		billID := ""
		if r.BillID != nil && r.BillDueOn != nil {
			billID = *r.BillID
			key = planKey(billID, *r.BillDueOn)
		}
		i, ok := index[key]
		if !ok {
			i = len(plans)
			index[key] = i
			var repeats *money.Recurrence
			if r.RecurrenceUnit != nil {
				repeats = &money.Recurrence{Unit: *r.RecurrenceUnit, Every: int(r.RecurrenceEvery)}
			}
			plan := money.HomePlan{
				BillID:  billID,
				Repeats: repeats,
				EndsOn:  r.BillEndsOn,
				Plan:    money.PlanInput{Total: money.Cents(r.PlanTotalCents), StartsOn: r.PlanStartsOn},
				Targets: map[string]money.TargetMeta{},
			}
			if r.BillFirstDueOn != nil {
				plan.FirstDue = *r.BillFirstDueOn
			}
			plans = append(plans, plan)
		}
		p := &plans[i]
		p.Plan.Slices = append(p.Plan.Slices, money.SliceInput{
			ID: r.ID, Number: int(r.SliceNumber), DueOn: r.DueOn, Goal: r.GoalCents,
			Funded: money.Cents(r.FundedCents),
		})
		p.Targets[r.ID] = money.TargetMeta{Name: r.Name, AccountID: r.AccountID, AccountName: r.AccountName, UserPriority: r.UserPriority, Logged: r.Logged}
	}
	return plans, addPaid(ctx, q, hh, plans, index)
}

// LastAddAmount is the newest live add entry's amount (setup's starting
// amounts don't count), or nil when nothing has come in yet.
func (s *Store) LastAddAmount(ctx context.Context, hh string) (*money.Cents, error) {
	c, err := s.q().LastAddAmount(ctx, hh)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &c, nil
}

// DepositedBetween is the money logged as coming in from one calendar day
// through another. Starting amounts and money an account already held don't
// count.
func (s *Store) DepositedBetween(ctx context.Context, hh string, from, to money.Date) (money.Cents, error) {
	c, err := s.q().DepositedBetween(ctx, sqlcdb.DepositedBetweenParams{HouseholdID: hh, FromDay: from, ToDay: to})
	return money.Cents(c), err
}

// FirstDepositDay is the day of the first deposit up to a day, counted like
// DepositedBetween, or the day in or when there is none.
func (s *Store) FirstDepositDay(ctx context.Context, hh string, to, or money.Date) (money.Date, error) {
	return s.q().FirstDepositDay(ctx, sqlcdb.FirstDepositDayParams{HouseholdID: hh, ToDay: to, OrDay: or})
}

// Deposits lists what came in from one calendar day through another, by day
// and source, counted like DepositedBetween.
func (s *Store) Deposits(ctx context.Context, hh string, from, to money.Date) ([]money.Deposit, error) {
	rows, err := s.q().ListDeposits(ctx, sqlcdb.ListDepositsParams{HouseholdID: hh, FromDay: from, ToDay: to})
	if err != nil {
		return nil, err
	}
	out := make([]money.Deposit, len(rows))
	for i, r := range rows {
		out[i] = money.Deposit{On: r.DepositedOn, SourceID: deref(r.IncomeSourceID), Source: deref(r.SourceName), Amount: money.Cents(r.DepositedCents)}
	}
	return out, nil
}

// SetTargetPriority flags or unflags a target as a priority.
func (s *Store) SetTargetPriority(ctx context.Context, hh, id string, flag bool) error {
	_, err := s.q().SetTargetPriority(ctx, sqlcdb.SetTargetPriorityParams{HouseholdID: hh, ID: id, UserPriority: flag})
	return notFound(err)
}

// ---------------------------------------------------------------------------
// Money entries: add, deduct, undo
// ---------------------------------------------------------------------------

// NewEntry is an add-funds or deduct request. Allocation amounts are
// positive in both; a deduct takes them out.
type NewEntry struct {
	Amount         money.Cents        `json:"amount_cents"`
	IncomeSourceID *string            `json:"income_source_id"`
	Note           *string            `json:"note"`
	Allocations    []money.Allocation `json:"allocations"`
	// AdjustmentID says this assigns the gap of an account's newest
	// adjustment: its targets change, the account's balance doesn't.
	AdjustmentID *string `json:"adjustment_id"`
	// fromAccountID is set by CoverMonth only: the money comes from that
	// account, for targets kept in others.
	fromAccountID *string
}

// Entry is a saved money event.
type Entry struct {
	ID          string             `json:"id"`
	Kind        string             `json:"kind"`
	Amount      money.Cents        `json:"amount_cents"`
	Note        *string            `json:"note,omitempty"`
	OccurredAt  time.Time          `json:"occurred_at"`
	Allocations []money.Allocation `json:"allocations"`
}

// AddFunds records money in, split across targets. Every dollar must go
// to a target (no pool).
func (s *Store) AddFunds(ctx context.Context, hh Household, userID string, e NewEntry) (Entry, error) {
	if err := checkEntry(e); err != nil {
		return Entry{}, err
	}
	if e.AdjustmentID != nil && e.IncomeSourceID != nil {
		return Entry{}, invalid("money from an adjustment has no income source")
	}
	var out Entry
	err := s.inTx(ctx, func(q *sqlcdb.Queries) error {
		if e.IncomeSourceID != nil {
			ok, err := q.IncomeSourceExists(ctx, sqlcdb.IncomeSourceExistsParams{HouseholdID: hh.ID, ID: *e.IncomeSourceID})
			if err != nil {
				return err
			}
			if !ok {
				return invalid("pick one of your saved sources")
			}
		}
		if _, err := lockTargets(ctx, q, hh.ID, e.Allocations); err != nil {
			return err
		}
		if err := checkAssignment(ctx, q, hh, money.KindAdd, e); err != nil {
			return err
		}
		var err error
		out, err = writeEntry(ctx, q, hh.ID, userID, "add", e, 1)
		return err
	})
	return out, err
}

// Deduct records unexpected spend taken out of targets. A target can't go
// below $0.
func (s *Store) Deduct(ctx context.Context, hh Household, userID string, e NewEntry) (Entry, error) {
	if e.IncomeSourceID != nil {
		return Entry{}, invalid("a deduct has no income source")
	}
	if err := checkEntry(e); err != nil {
		return Entry{}, err
	}
	var out Entry
	err := s.inTx(ctx, func(q *sqlcdb.Queries) error {
		funded, err := lockTargets(ctx, q, hh.ID, e.Allocations)
		if err != nil {
			return err
		}
		if err := money.CheckDeduct(e.Allocations, funded); err != nil {
			return invalid("%s", err)
		}
		if err := checkAssignment(ctx, q, hh, money.KindDeduct, e); err != nil {
			return err
		}
		out, err = writeEntry(ctx, q, hh.ID, userID, "deduct", e, -1)
		return err
	})
	return out, err
}

// VoidEntry undoes an entry. History is kept: the entry is marked voided
// and stops counting. Undo is refused if it would leave a target below $0
// (for example undoing an add whose money was since deducted).
func (s *Store) VoidEntry(ctx context.Context, hh, userID, id string) error {
	return s.inTx(ctx, func(q *sqlcdb.Queries) error {
		e, err := q.GetEntryForUpdate(ctx, sqlcdb.GetEntryForUpdateParams{HouseholdID: hh, ID: id})
		if err != nil {
			return notFound(err)
		}
		if e.VoidedAt.Valid {
			return &ConflictError{Msg: "that was already undone"}
		}
		ids, err := q.EntryTargetIDs(ctx, id)
		if err != nil {
			return err
		}
		if _, err := q.LockTargets(ctx, sqlcdb.LockTargetsParams{HouseholdID: hh, Ids: ids}); err != nil {
			return err
		}
		if err := q.VoidEntry(ctx, sqlcdb.VoidEntryParams{HouseholdID: hh, ID: id, VoidedBy: &userID}); err != nil {
			return err
		}
		rows, err := q.TargetFunding(ctx, sqlcdb.TargetFundingParams{HouseholdID: hh, Ids: ids})
		if err != nil {
			return err
		}
		for _, r := range rows {
			if r.FundedCents < 0 {
				return &ConflictError{Msg: "can't undo: some of that money was already deducted"}
			}
		}
		return nil
	})
}

// RestoreEntry puts a removed entry back (Undo after "Remove this entry").
// It is refused when a target is gone or would end up below $0.
func (s *Store) RestoreEntry(ctx context.Context, household Household, id string) error {
	hh := household.ID
	return s.inTx(ctx, func(q *sqlcdb.Queries) error {
		e, err := q.GetEntryForUpdate(ctx, sqlcdb.GetEntryForUpdateParams{HouseholdID: hh, ID: id})
		if err != nil {
			return notFound(err)
		}
		if !e.VoidedAt.Valid {
			return &ConflictError{Msg: "that entry is already back"}
		}
		ids, err := q.EntryTargetIDs(ctx, id)
		if err != nil {
			return err
		}
		live, err := q.LockTargets(ctx, sqlcdb.LockTargetsParams{HouseholdID: hh, Ids: ids})
		if err != nil {
			return err
		}
		if len(live) != len(ids) {
			return &ConflictError{Msg: "can't put it back: one of its targets is gone"}
		}
		if err := q.RestoreEntry(ctx, sqlcdb.RestoreEntryParams{HouseholdID: hh, ID: id}); err != nil {
			return err
		}
		rows, err := q.TargetFunding(ctx, sqlcdb.TargetFundingParams{HouseholdID: hh, Ids: ids})
		if err != nil {
			return err
		}
		for _, r := range rows {
			if r.FundedCents < 0 {
				return &ConflictError{Msg: "can't put it back: that money was used since"}
			}
		}
		if e.AdjustedAccountID != nil {
			return checkNotOverdrawn(ctx, q, household, *e.AdjustedAccountID, "can't put it back: that money was used since")
		}
		return nil
	})
}

// TargetEntries lists the live entries that touch these targets, oldest
// first, with only the lines on these targets.
func (s *Store) TargetEntries(ctx context.Context, hh Household, ids []string) ([]money.EntryRecord, error) {
	return targetEntries(ctx, s.q(), hh, ids)
}

func targetEntries(ctx context.Context, q *sqlcdb.Queries, hh Household, ids []string) ([]money.EntryRecord, error) {
	rows, err := q.ListTargetEntries(ctx, sqlcdb.ListTargetEntriesParams{HouseholdID: hh.ID, Ids: ids})
	if err != nil {
		return nil, err
	}
	var out []money.EntryRecord
	for _, r := range rows {
		if len(out) == 0 || out[len(out)-1].ID != r.ID {
			out = append(out, entryRecord(hh, r.ID, r.Kind, r.AmountCents, r.Note, r.SourceName, r.OccurredAt.Time, r.AdjustmentID, r.FromAccountName))
		}
		e := &out[len(out)-1]
		e.Lines = append(e.Lines, money.EntryLine{TargetID: r.TargetID, Change: r.ChangeCents})
	}
	return out, nil
}

// EntryByID is one live entry with all of its lines.
func (s *Store) EntryByID(ctx context.Context, hh Household, id string) (money.EntryRecord, error) {
	rows, err := s.q().GetEntryLines(ctx, sqlcdb.GetEntryLinesParams{HouseholdID: hh.ID, ID: id})
	var pg *pgconn.PgError
	if errors.As(err, &pg) && pg.Code == "22P02" { // not a UUID
		return money.EntryRecord{}, ErrNotFound
	}
	if err != nil {
		return money.EntryRecord{}, err
	}
	if len(rows) == 0 {
		return money.EntryRecord{}, ErrNotFound
	}
	r := rows[0]
	e := entryRecord(hh, r.ID, r.Kind, r.AmountCents, r.Note, r.SourceName, r.OccurredAt.Time, r.AdjustmentID, r.FromAccountName)
	for _, r := range rows {
		e.Lines = append(e.Lines, money.EntryLine{TargetID: r.TargetID, Change: r.ChangeCents})
	}
	return e, nil
}

func entryRecord(hh Household, id, kind string, amount money.Cents, note, source *string, at time.Time, adjustmentID, fromAccount *string) money.EntryRecord {
	e := money.EntryRecord{
		ID: id, Kind: money.EntryKind(kind), Amount: amount, Note: note, Source: source,
		On: hh.day(at), FromAdjustment: adjustmentID != nil, FromAccount: fromAccount,
	}
	if e.Kind == money.KindAdd && note != nil && *note == StartingNote {
		e.Starting, e.Note = true, nil
	}
	return e
}

func checkEntry(e NewEntry) error {
	if err := money.ValidateAllocations(e.Amount, e.Allocations); err != nil {
		return invalid("%s", err)
	}
	if e.Note != nil && len([]rune(*e.Note)) > 280 {
		return invalid("note can be up to 280 characters")
	}
	return nil
}

// lockTargets locks the entry's targets and returns their current funding.
func lockTargets(ctx context.Context, q *sqlcdb.Queries, hh string, lines []money.Allocation) (map[string]money.Cents, error) {
	ids := make([]string, len(lines))
	for i, l := range lines {
		ids[i] = l.TargetID
	}
	got, err := q.LockTargets(ctx, sqlcdb.LockTargetsParams{HouseholdID: hh, Ids: ids})
	if err != nil {
		return nil, invalidUUID(err)
	}
	if len(got) != len(ids) {
		return nil, invalid("one of those targets doesn't exist")
	}
	paid, err := q.PaidTargetsAmong(ctx, sqlcdb.PaidTargetsAmongParams{HouseholdID: hh, Ids: ids})
	if err != nil {
		return nil, err
	}
	if len(paid) > 0 {
		return nil, &ConflictError{Msg: "that bill is already paid, so its money can't change"}
	}
	rows, err := q.TargetFunding(ctx, sqlcdb.TargetFundingParams{HouseholdID: hh, Ids: ids})
	if err != nil {
		return nil, err
	}
	funded := make(map[string]money.Cents, len(rows))
	for _, r := range rows {
		funded[r.TargetID] = r.FundedCents
	}
	return funded, nil
}

func invalidUUID(err error) error {
	var pg *pgconn.PgError
	if errors.As(err, &pg) && pg.Code == "22P02" {
		return invalid("one of those targets doesn't exist")
	}
	return err
}

func writeEntry(ctx context.Context, q *sqlcdb.Queries, hh, userID, kind string, e NewEntry, sign money.Cents) (Entry, error) {
	row, err := q.CreateEntry(ctx, sqlcdb.CreateEntryParams{
		HouseholdID: hh, Kind: kind, AmountCents: e.Amount, IncomeSourceID: e.IncomeSourceID, Note: e.Note,
		CreatedBy: optional(userID), AdjustmentID: e.AdjustmentID, FromAccountID: e.fromAccountID,
	})
	if err != nil {
		return Entry{}, err
	}
	for _, l := range e.Allocations {
		if err := q.CreateAllocation(ctx, sqlcdb.CreateAllocationParams{
			HouseholdID: hh, EntryID: row.ID, TargetID: l.TargetID, AmountCents: sign * l.Amount,
		}); err != nil {
			return Entry{}, err
		}
	}
	return Entry{
		ID: row.ID, Kind: row.Kind, Amount: row.AmountCents, Note: row.Note,
		OccurredAt: row.OccurredAt.Time, Allocations: e.Allocations,
	}, nil
}

// EnsureAuthUser adds a row to auth.users. Tests only: on Supabase, Auth
// owns that table.
func (s *Store) EnsureAuthUser(ctx context.Context, id string) error {
	return s.q().EnsureAuthUser(ctx, id)
}
