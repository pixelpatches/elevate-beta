// Package httpapi wires the Elevate HTTP routes.
//
// All public routes live under /api, because Vercel forwards the original
// request path to this service (see vercel.json). Every route except
// /api/health and /api/demo needs a Supabase access token
// ("Authorization: Bearer ...").
// The routes are described in api/openapi.yaml.
package httpapi

import (
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/pixelpatches/elevate-beta/api/internal/auth"
	"github.com/pixelpatches/elevate-beta/api/internal/money"
	"github.com/pixelpatches/elevate-beta/api/internal/store"
)

// TokenVerifier checks an access token and returns the user ID.
type TokenVerifier interface {
	Verify(ctx context.Context, token string) (string, error)
}

// Config holds what the server needs at start-up.
type Config struct {
	Version string
	// Store and Auth are nil when the database or Supabase isn't
	// configured; then only /api/health and /api/demo answer and the rest
	// return 503.
	Store  *store.Store
	Auth   TokenVerifier
	Now    func() time.Time // defaults to time.Now; tests pin it
	Logger *slog.Logger
}

type server struct {
	cfg Config
	db  *store.Store
	log *slog.Logger
}

// NewServer returns the API's root handler.
func NewServer(cfg Config) http.Handler {
	if cfg.Now == nil {
		cfg.Now = time.Now
	}
	if cfg.Logger == nil {
		cfg.Logger = slog.New(slog.NewTextHandler(io.Discard, nil))
	}
	s := &server{cfg: cfg, db: cfg.Store, log: cfg.Logger}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", s.health)

	// The public assistant demo: made-up numbers, no sign-in, no database.
	mux.HandleFunc("POST /api/demo/assistant/look", s.demoLook)
	mux.HandleFunc("POST /api/demo/assistant/propose", s.demoPropose)
	mux.HandleFunc("POST /api/demo/assistant/preview", s.demoPreview)
	mux.HandleFunc("POST /api/demo/mcp", s.demoMCP) // the same demo for Claude

	// Signed in, household may not exist yet (first run).
	mux.Handle("GET /api/household", s.user(s.getHousehold))
	mux.Handle("POST /api/household", s.user(s.createHousehold))

	// Signed in with a household.
	mux.Handle("PATCH /api/household", s.household(s.updateHousehold))
	mux.Handle("POST /api/household/first-win-seen", s.household(s.firstWinSeen))
	mux.Handle("POST /api/household/setup-done", s.household(s.setupDone))
	mux.Handle("GET /api/home", s.household(s.home))
	mux.Handle("GET /api/insights", s.household(s.insights))
	mux.Handle("PUT /api/household/pace-through", s.household(s.setPaceThrough))
	mux.Handle("GET /api/month", s.household(s.month))
	mux.Handle("GET /api/cover", s.household(s.coverOffer))
	mux.Handle("GET /api/cover/preview", s.household(s.previewCover))
	mux.Handle("POST /api/cover", s.household(s.coverMonth))
	mux.Handle("GET /api/accounts", s.household(s.listAccounts))
	mux.Handle("POST /api/accounts", s.household(s.createAccount))
	mux.Handle("GET /api/accounts/{id}", s.household(s.getAccount))
	mux.Handle("PATCH /api/accounts/{id}", s.household(s.renameAccount))
	mux.Handle("POST /api/accounts/{id}/adjustments", s.household(s.adjustAccount))
	mux.Handle("POST /api/accounts/{id}/adjustments/preview", s.household(s.previewAdjustment))
	mux.Handle("POST /api/adjustments", s.household(s.adjustAccounts))
	mux.Handle("POST /api/adjustments/preview", s.household(s.previewBalances))
	mux.Handle("POST /api/adjustments/undo", s.household(s.undoAdjustments))
	mux.Handle("POST /api/adjustments/{id}/undo", s.household(s.undoAdjustment))
	mux.Handle("POST /api/adjustments/{id}/restore", s.household(s.restoreAdjustment))
	mux.Handle("GET /api/income-sources", s.household(s.listIncomeSources))
	mux.Handle("POST /api/income-sources", s.household(s.createIncomeSource))
	mux.Handle("POST /api/bills/preview", s.household(s.previewBill))
	mux.Handle("POST /api/bills", s.household(s.createBill))
	mux.Handle("POST /api/bills/{id}/undo", s.household(s.undoBill))
	mux.Handle("GET /api/targets/{id}", s.household(s.getTarget))
	mux.Handle("PATCH /api/targets/{id}", s.household(s.updateTarget))
	mux.Handle("POST /api/targets/{id}/edit/preview", s.household(s.previewEdit))
	mux.Handle("POST /api/targets/{id}/edit", s.household(s.editTarget))
	mux.Handle("POST /api/targets/{id}/slice/preview", s.household(s.previewSlice))
	mux.Handle("POST /api/targets/{id}/slice", s.household(s.editSlice))
	mux.Handle("POST /api/edits/{id}/undo", s.household(s.undoEdit))
	mux.Handle("POST /api/targets/{id}/paid", s.household(s.markPaid))
	mux.Handle("POST /api/targets/{id}/not-yet-paid", s.household(s.notYetPaid))
	mux.Handle("POST /api/payments/{id}/undo", s.household(s.undoPayment))
	mux.Handle("POST /api/payments/{id}/restore", s.household(s.restorePayment))
	mux.Handle("GET /api/entries/targets", s.household(s.pickList))
	mux.Handle("POST /api/entries/suggest", s.household(s.suggest))
	mux.Handle("POST /api/entries/preview", s.household(s.previewEntry))
	mux.Handle("POST /api/entries/add", s.household(s.addFunds))
	mux.Handle("POST /api/entries/deduct", s.household(s.deduct))
	mux.Handle("GET /api/entries/{id}", s.household(s.getEntry))
	mux.Handle("POST /api/entries/{id}/undo", s.household(s.undo))
	mux.Handle("POST /api/entries/{id}/restore", s.household(s.restore))
	return mux
}

func (s *server) health(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{
		"status":  "ok",
		"version": s.cfg.Version,
	})
}

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------

type userHandler func(w http.ResponseWriter, r *http.Request, userID string)
type householdHandler func(w http.ResponseWriter, r *http.Request, userID string, hh store.Household)

func (s *server) user(next userHandler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if s.db == nil || s.cfg.Auth == nil {
			writeError(w, http.StatusServiceUnavailable, "not_configured", "the API isn't connected to its database yet")
			return
		}
		tok, ok := auth.BearerToken(r)
		if !ok {
			writeError(w, http.StatusUnauthorized, "unauthorized", "sign in again")
			return
		}
		userID, err := s.cfg.Auth.Verify(r.Context(), tok)
		if err != nil {
			writeError(w, http.StatusUnauthorized, "unauthorized", "sign in again")
			return
		}
		next(w, r.WithContext(auth.WithUser(r.Context(), userID)), userID)
	})
}

func (s *server) household(next householdHandler) http.Handler {
	return s.user(func(w http.ResponseWriter, r *http.Request, userID string) {
		hh, err := s.db.HouseholdForUser(r.Context(), userID)
		if err != nil {
			s.fail(w, err)
			return
		}
		next(w, r, userID, hh)
	})
}

// ---------------------------------------------------------------------------
// Household
// ---------------------------------------------------------------------------

func (s *server) getHousehold(w http.ResponseWriter, r *http.Request, userID string) {
	hh, err := s.db.HouseholdForUser(r.Context(), userID)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, hh)
}

func (s *server) createHousehold(w http.ResponseWriter, r *http.Request, userID string) {
	var body struct {
		Name     string `json:"name"`
		TimeZone string `json:"time_zone"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	hh, err := s.db.CreateHousehold(r.Context(), userID, body.Name, body.TimeZone)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, hh)
}

func (s *server) updateHousehold(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	var body struct {
		Name     *string `json:"name"`
		TimeZone *string `json:"time_zone"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	out, err := s.db.UpdateHousehold(r.Context(), hh.ID, body.Name, body.TimeZone)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, out)
}

// firstWinSeen records that the full-screen first win was shown, so the
// other phone never shows it again (D113).
func (s *server) firstWinSeen(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	if err := s.db.MarkFirstWinSeen(r.Context(), hh.ID); err != nil {
		s.fail(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// setupDone records that Setup was finished ("Take me Home", D114).
func (s *server) setupDone(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	if err := s.db.MarkSetupDone(r.Context(), hh.ID); err != nil {
		s.fail(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ---------------------------------------------------------------------------
// Home and targets
// ---------------------------------------------------------------------------

// homeInput loads what Home's numbers and every before-and-after preview are
// worked out from.
func (s *server) homeInput(ctx context.Context, hh store.Household) (money.HomeInput, error) {
	in := money.HomeInput{Today: hh.Today(s.cfg.Now()), WeekStartsOn: hh.WeekStartsOn, PickedMonth: hh.PaceThrough}
	var err error
	if in.Plans, err = s.db.LoadPlans(ctx, hh); err != nil {
		return in, err
	}
	from := money.RecentFrom(in.Today)
	if in.Deposits, err = s.db.DepositedBetween(ctx, hh.ID, from, in.Today); err != nil {
		return in, err
	}
	in.FirstDeposit, err = s.db.FirstDepositDay(ctx, hh.ID, in.Today, from)
	return in, err
}

func (s *server) home(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	in, err := s.homeInput(r.Context(), hh)
	if err != nil {
		s.fail(w, err)
		return
	}
	last, err := s.db.LastAddAmount(r.Context(), hh.ID)
	if err != nil {
		s.fail(w, err)
		return
	}
	free, err := s.db.FreeAccounts(r.Context(), hh)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, HomeResponse{
		Home:         money.BuildHome(in),
		LastAddCents: last,
		Cover:        money.Cover(in.Plans, free, in.Today),
	})
}

// month is Home's Month view (?month=2027-01; this month when left out).
func (s *server) month(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	today := hh.Today(s.cfg.Now())
	month := today.MonthStart()
	if q := r.URL.Query().Get("month"); q != "" {
		m, err := money.ParseMonth(q)
		if err != nil {
			writeError(w, http.StatusUnprocessableEntity, "invalid", err.Error())
			return
		}
		month = m
	}
	plans, err := s.db.LoadPlans(r.Context(), hh)
	if err != nil {
		s.fail(w, err)
		return
	}
	if first, last := money.MonthRange(plans, today); month < first || month > last {
		writeError(w, http.StatusUnprocessableEntity, "invalid", "that month is too far away")
		return
	}
	// A month still ahead has no pace yet, so it shows this month's.
	paced := min(month, today.MonthStart())
	deposits, err := s.db.DepositedBetween(r.Context(), hh.ID, paced, paced.MonthEnd())
	if err != nil {
		s.fail(w, err)
		return
	}
	in := money.MonthInput{
		Plans: plans, Month: month, Today: today, WeekStartsOn: hh.WeekStartsOn,
		SplitThreshold: hh.SplitThreshold, Deposits: deposits,
	}
	// Only a month that's over says when each target got funded.
	if month < today.MonthStart() {
		if in.Entries, err = s.db.TargetEntries(r.Context(), hh, money.TargetsDueIn(plans, month)); err != nil {
			s.fail(w, err)
			return
		}
	}
	writeJSON(w, http.StatusOK, money.BuildMonth(in))
}

// insights is the Insights page. ?show= is how far back its deposits go (4
// weeks when left out), ?source= one income source's, and ?without= the
// accounts the forecast leaves out, separated by commas.
func (s *server) insights(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	home, err := s.homeInput(r.Context(), hh)
	if err != nil {
		s.fail(w, err)
		return
	}
	q := r.URL.Query()
	in := money.InsightsInput{
		HomeInput: home, LeftOut: strings.Split(q.Get("without"), ","),
		Show: money.DepositPeriod(cmp.Or(q.Get("show"), string(money.Deposits4Weeks))), Source: q.Get("source"),
	}
	from, ok := in.Show.From(in.Today)
	if !ok {
		writeError(w, http.StatusUnprocessableEntity, "invalid", "show: want 4w, 3m, 6m or year")
		return
	}
	if in.Accounts, err = s.db.FreeAccounts(r.Context(), hh); err != nil {
		s.fail(w, err)
		return
	}
	if in.History, err = s.db.Deposits(r.Context(), hh.ID, from, in.Today); err != nil {
		s.fail(w, err)
		return
	}
	last, err := s.db.LastAddAmount(r.Context(), hh.ID)
	if err != nil {
		s.fail(w, err)
		return
	}
	in.HasDeposits = last != nil
	writeJSON(w, http.StatusOK, money.BuildInsights(in))
}

// setPaceThrough picks the month the pace and the forecast look through, for
// the whole household. null is Automatic.
func (s *server) setPaceThrough(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	var body struct {
		Month *string `json:"month"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	var month *money.Date
	if body.Month != nil {
		m, err := money.ParseMonth(*body.Month)
		if err != nil {
			writeError(w, http.StatusUnprocessableEntity, "invalid", err.Error())
			return
		}
		this := hh.Today(s.cfg.Now()).MonthStart()
		if m < this || m > this.AddMonths(money.MonthsAhead) {
			writeError(w, http.StatusUnprocessableEntity, "invalid", "pick a month from this one on, up to a year ahead")
			return
		}
		month = &m
	}
	if err := s.db.SetPaceThrough(r.Context(), hh.ID, month); err != nil {
		s.fail(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// HomeResponse is Home plus what the Add funds flow offers from it.
type HomeResponse struct {
	money.Home
	// LastAddCents is the newest add's amount, for the "Last added" chip;
	// null until something has come in.
	LastAddCents *money.Cents `json:"last_add_cents"`
	// Cover offers money no target has for the month that's short; null when
	// there's none, or nothing to put it on.
	Cover *money.CoverOffer `json:"cover"`
}

// ---------------------------------------------------------------------------
// Covering a month with money no target has
// ---------------------------------------------------------------------------

// coverOffer lists the accounts that could fund the first short month.
func (s *server) coverOffer(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	in, err := s.homeInput(r.Context(), hh)
	if err != nil {
		s.fail(w, err)
		return
	}
	free, err := s.db.FreeAccounts(r.Context(), hh)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, CoverResponse{Cover: money.Cover(in.Plans, free, in.Today)})
}

// CoverResponse holds the offer, null once there's nothing left to offer.
type CoverResponse struct {
	Cover *money.CoverOffer `json:"cover"`
}

// planCover works out what one account's free money would do.
func (s *server) planCover(ctx context.Context, hh store.Household, accountID string) (money.HomeInput, money.CoverPreview, error) {
	in, err := s.homeInput(ctx, hh)
	if err != nil {
		return in, money.CoverPreview{}, err
	}
	free, err := s.db.FreeAccounts(ctx, hh)
	if err != nil {
		return in, money.CoverPreview{}, err
	}
	for _, a := range free {
		if a.ID != accountID {
			continue
		}
		p, ok := money.PreviewCover(in, a)
		if !ok {
			return in, p, &store.ConflictError{Msg: "there's nothing left to put there"}
		}
		return in, p, nil
	}
	return in, money.CoverPreview{}, store.ErrNotFound
}

// previewCover is "Here's what changes" (?account_id=).
func (s *server) previewCover(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	_, p, err := s.planCover(r.Context(), hh, r.URL.Query().Get("account_id"))
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, p)
}

// coverMonth saves it. The month and amount are what the person saw: if they
// don't match anymore, nothing is saved.
func (s *server) coverMonth(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	var body struct {
		AccountID string      `json:"account_id"`
		Month     string      `json:"month"`
		Amount    money.Cents `json:"amount_cents"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	in, p, err := s.planCover(r.Context(), hh, body.AccountID)
	if err != nil {
		s.fail(w, err)
		return
	}
	if p.Month != body.Month || p.Amount != body.Amount {
		s.fail(w, store.ErrCoverChanged)
		return
	}
	out, err := s.db.CoverMonth(r.Context(), hh, userID, in.Plans, p)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, out)
}

// TargetDetails is one target with its whole plan (all slices of its bill).
// Progress, History and FundedOn cover the slice, or the whole bill with
// ?view=bill.
type TargetDetails struct {
	ID           string            `json:"id"`
	Name         string            `json:"name"`
	AccountID    string            `json:"account_id"`
	AccountName  string            `json:"account_name"`
	BillID       string            `json:"bill_id,omitempty"`
	Repeats      *money.Recurrence `json:"repeats,omitempty"`
	UserPriority bool              `json:"user_priority"`
	Slice        money.SliceView   `json:"slice"`
	Plan         money.PlanView    `json:"plan"`

	View     string             `json:"view"` // "target" or "bill"
	Progress money.Progress     `json:"progress"`
	History  []money.HistoryRow `json:"history"` // newest first
	// FundedOn is the day it reached its goal; DaysToSpare counts from then
	// to the due date (negative when it was late).
	FundedOn    *money.Date `json:"funded_on,omitempty"`
	DaysToSpare *int        `json:"days_to_spare,omitempty"`
	// AddTargetID is the target Add funds offers for this plan: its first
	// slice that still needs money. Empty once the plan is funded.
	AddTargetID string `json:"add_target_id,omitempty"`

	// Paid is set once the bill was marked paid, on each of its slices too.
	Paid *money.Paid `json:"paid,omitempty"`
	// CanMarkPaid: this page is a whole bill that isn't marked paid yet. A
	// split bill is marked paid as a whole, not slice by slice.
	CanMarkPaid bool `json:"can_mark_paid"`
	// AdjustedOn: the account was adjusted on or after the due date, so ask
	// if the money was already out before marking it paid.
	AdjustedOn *money.Date `json:"adjusted_on,omitempty"`
}

func (s *server) getTarget(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	id := r.PathValue("id")
	plans, err := s.db.LoadPlans(r.Context(), hh)
	if err != nil {
		s.fail(w, err)
		return
	}
	today := hh.Today(s.cfg.Now())
	for _, p := range plans {
		meta, ok := p.Targets[id]
		if !ok {
			continue
		}
		ids := make([]string, 0, len(p.Targets))
		for t := range p.Targets {
			ids = append(ids, t)
		}
		entries, err := s.db.TargetEntries(r.Context(), hh, ids)
		if err != nil {
			s.fail(w, err)
			return
		}
		v := money.Resolve(p.Plan, today)
		d := TargetDetails{
			ID: id, Name: meta.Name, AccountID: meta.AccountID, AccountName: meta.AccountName,
			BillID: p.BillID, Repeats: p.Repeats, UserPriority: meta.UserPriority, Plan: v, View: "target",
			Paid: p.Paid, AdjustedOn: p.AdjustedSinceDue(),
		}
		for i, sv := range v.Slices {
			if sv.ID == id {
				d.Slice = sv
				d.Progress = money.SliceProgress(v, i, today)
			}
		}
		scope := id
		if len(v.Slices) > 1 && r.URL.Query().Get("view") == "bill" {
			d.View, scope = "bill", ""
			d.Progress = money.PlanProgress(v, today)
		}
		d.History, d.FundedOn = money.History(p, scope, entries, today)
		whole := scope == "" || len(v.Slices) == 1
		if whole && p.BillID != "" {
			wins, err := s.db.BillWins(r.Context(), hh.ID, p.BillID)
			if err != nil {
				s.fail(w, err)
				return
			}
			for i := range d.History {
				d.History[i].FundedIt = d.History[i].FundedIt || wins[d.History[i].EntryID]
			}
		}
		d.CanMarkPaid = whole && p.BillID != "" && p.Paid == nil
		if whole && p.Paid != nil {
			d.History = append([]money.HistoryRow{money.PaidRow(*p.Paid)}, d.History...)
		}
		if d.FundedOn != nil {
			spare := d.FundedOn.DaysUntil(d.Progress.DueOn)
			d.DaysToSpare = &spare
		}
		if rows := money.PickList([]money.HomePlan{p}, money.KindAdd, today, hh.WeekStartsOn); len(rows) > 0 {
			d.AddTargetID = rows[0].TargetID
		}
		writeJSON(w, http.StatusOK, d)
		return
	}
	s.fail(w, store.ErrNotFound)
}

func (s *server) updateTarget(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	var body struct {
		UserPriority *bool `json:"user_priority"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	if body.UserPriority == nil {
		writeError(w, http.StatusBadRequest, "invalid", "nothing to change")
		return
	}
	if err := s.db.SetTargetPriority(r.Context(), hh.ID, r.PathValue("id"), *body.UserPriority); err != nil {
		s.fail(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// BillPreview is the split preview shown before a bill is saved.
type BillPreview struct {
	Total money.Cents `json:"total_cents"`
	Split bool        `json:"split"`
	// ShortRunway: the bill is over the split threshold but due in under a
	// week, so it can't be split (the UI shows an amber heads-up).
	ShortRunway bool              `json:"short_runway"`
	Slices      []money.SliceView `json:"slices"`
	Pace        money.Pace        `json:"pace"`
	// HeadStarts are the quick picks on Setup's "Already set aside?" sheet.
	HeadStarts []money.HeadStart `json:"head_starts"`
	// PaceChange is what the target does to the pace needed for everything.
	PaceChange money.PaceChange `json:"pace_change"`
}

func (s *server) previewBill(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	var b store.NewBill
	if !readJSON(w, r, &b) {
		return
	}
	if b.Name == "" {
		b.Name = "Preview"
	}
	today := hh.Today(s.cfg.Now())
	specs, err := store.CheckNewBill(b, hh, today)
	if err != nil {
		s.fail(w, err)
		return
	}
	plan := money.PlanInput{Total: b.Amount, StartsOn: today}
	for i, sp := range specs {
		in := money.SliceInput{Number: sp.Number, DueOn: sp.DueOn, Goal: sp.Goal}
		if i == 0 {
			in.Funded = b.Starting
		}
		plan.Slices = append(plan.Slices, in)
	}
	in, err := s.homeInput(r.Context(), hh)
	if err != nil {
		s.fail(w, err)
		return
	}
	after := append(slices.Clone(in.Plans), money.HomePlan{BillID: "new", Repeats: b.Repeats, FirstDue: *b.DueOn, Plan: plan})
	v := money.Resolve(plan, today)
	writeJSON(w, http.StatusOK, BillPreview{
		Total: b.Amount, Split: len(specs) > 1,
		ShortRunway: len(specs) == 1 && b.Amount > hh.SplitThreshold,
		Slices:      v.Slices, Pace: v.Pace,
		HeadStarts: money.HeadStarts(specs),
		PaceChange: money.ComparePace(in.Plans, after, in.PickedMonth, today),
	})
}

func (s *server) createBill(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	var b store.NewBill
	if !readJSON(w, r, &b) {
		return
	}
	out, err := s.db.CreateBill(r.Context(), hh, userID, b, hh.Today(s.cfg.Now()))
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, out)
}

func (s *server) undoBill(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	s.noContent(w, s.db.UndoBill(r.Context(), hh, userID, r.PathValue("id")))
}

// ---------------------------------------------------------------------------
// Accounts and income sources
// ---------------------------------------------------------------------------

type nameBody struct {
	Name string `json:"name"`
}

func (s *server) listAccounts(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	out, err := s.db.ListAccounts(r.Context(), hh, hh.Today(s.cfg.Now()))
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (s *server) createAccount(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	var body struct {
		nameBody
		Balance money.Cents `json:"balance_cents"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	out, err := s.db.CreateAccount(r.Context(), hh.ID, userID, body.Name, body.Balance)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, out)
}

func (s *server) renameAccount(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	var body nameBody
	if !readJSON(w, r, &body) {
		return
	}
	if err := s.db.RenameAccount(r.Context(), hh.ID, r.PathValue("id"), body.Name); err != nil {
		s.fail(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// getAccount is an account's page: its balance, targets and history.
func (s *server) getAccount(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	out, err := s.db.AccountDetails(r.Context(), hh, r.PathValue("id"), hh.Today(s.cfg.Now()))
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, out)
}

type adjustmentBody struct {
	Balance *money.Cents `json:"balance_cents"`
	Note    *string      `json:"note"`
}

func readAdjustment(w http.ResponseWriter, r *http.Request) (adjustmentBody, bool) {
	var body adjustmentBody
	if !readJSON(w, r, &body) {
		return body, false
	}
	if body.Balance == nil {
		writeError(w, http.StatusUnprocessableEntity, "invalid", "enter what the account holds")
		return body, false
	}
	return body, true
}

func (s *server) previewAdjustment(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	body, ok := readAdjustment(w, r)
	if !ok {
		return
	}
	out, err := s.db.PreviewAdjustment(r.Context(), hh, r.PathValue("id"), *body.Balance)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, out)
}

// AdjustResponse is a saved adjustment and the account after it, so the app
// can ask its one follow-up question right away.
type AdjustResponse struct {
	AdjustmentID string               `json:"adjustment_id"`
	Account      money.AccountDetails `json:"account"`
}

func (s *server) adjustAccount(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	body, ok := readAdjustment(w, r)
	if !ok {
		return
	}
	id, err := s.db.AdjustAccount(r.Context(), hh, userID, r.PathValue("id"), *body.Balance, body.Note)
	if err != nil {
		s.fail(w, err)
		return
	}
	account, err := s.db.AccountDetails(r.Context(), hh, r.PathValue("id"), hh.Today(s.cfg.Now()))
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, AdjustResponse{AdjustmentID: id, Account: account})
}

type balancesBody struct {
	Accounts []store.StatedBalance `json:"accounts"`
}

// previewBalances and adjustAccounts do the same for several accounts at once
// (Edit balances).
func (s *server) previewBalances(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	var body balancesBody
	if !readJSON(w, r, &body) {
		return
	}
	out, err := s.db.PreviewBalances(r.Context(), hh, body.Accounts)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, out)
}

// AdjustmentIDs are adjustments saved, or undone, together.
type AdjustmentIDs struct {
	IDs []string `json:"adjustment_ids"`
}

func (s *server) adjustAccounts(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	var body balancesBody
	if !readJSON(w, r, &body) {
		return
	}
	ids, err := s.db.AdjustAccounts(r.Context(), hh, userID, body.Accounts)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, AdjustmentIDs{IDs: ids})
}

func (s *server) undoAdjustments(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	var body AdjustmentIDs
	if !readJSON(w, r, &body) {
		return
	}
	s.noContent(w, s.db.VoidAdjustments(r.Context(), hh, userID, body.IDs))
}

func (s *server) undoAdjustment(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	s.noContent(w, s.db.VoidAdjustment(r.Context(), hh, userID, r.PathValue("id")))
}

func (s *server) restoreAdjustment(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	s.noContent(w, s.db.RestoreAdjustment(r.Context(), hh, r.PathValue("id")))
}

// ---------------------------------------------------------------------------
// Paid bills
// ---------------------------------------------------------------------------

// markPaid marks the whole bill a target belongs to as paid.
func (s *server) markPaid(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	var body struct {
		AlreadyOut bool `json:"already_out"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	out, err := s.db.MarkPaid(r.Context(), hh, userID, r.PathValue("id"), body.AlreadyOut)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, out)
}

func (s *server) notYetPaid(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	s.noContent(w, s.db.NotYetPaid(r.Context(), hh, r.PathValue("id"), hh.Today(s.cfg.Now())))
}

func (s *server) undoPayment(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	s.noContent(w, s.db.VoidPayment(r.Context(), hh, userID, r.PathValue("id")))
}

func (s *server) restorePayment(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	s.noContent(w, s.db.RestorePayment(r.Context(), hh, r.PathValue("id")))
}

func (s *server) listIncomeSources(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	out, err := s.db.ListIncomeSources(r.Context(), hh.ID)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (s *server) createIncomeSource(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	var body nameBody
	if !readJSON(w, r, &body) {
		return
	}
	out, err := s.db.CreateIncomeSource(r.Context(), hh.ID, body.Name)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, out)
}

// ---------------------------------------------------------------------------
// Money entries
// ---------------------------------------------------------------------------

// pickList is the target picker for Add funds (?kind=add) or Deduct
// (?kind=deduct).
func (s *server) pickList(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	kind, err := money.ParseKind(r.URL.Query().Get("kind"))
	if err != nil {
		writeError(w, http.StatusUnprocessableEntity, "invalid", err.Error())
		return
	}
	plans, err := s.db.LoadPlans(r.Context(), hh)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, money.PickList(plans, kind, hh.Today(s.cfg.Now()), hh.WeekStartsOn))
}

func (s *server) suggest(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	var body struct {
		Kind      string      `json:"kind"`
		Amount    money.Cents `json:"amount_cents"`
		AccountID *string     `json:"account_id"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	kind, err := money.ParseKind(body.Kind)
	if err != nil {
		writeError(w, http.StatusUnprocessableEntity, "invalid", err.Error())
		return
	}
	if body.Amount <= 0 {
		writeError(w, http.StatusUnprocessableEntity, "invalid", money.ErrAmountNotPositive.Error())
		return
	}
	plans, err := s.db.LoadPlans(r.Context(), hh)
	if err != nil {
		s.fail(w, err)
		return
	}
	rows := money.PickList(plans, kind, hh.Today(s.cfg.Now()), hh.WeekStartsOn)
	if body.AccountID != nil {
		kept := rows[:0]
		for _, row := range rows {
			if row.AccountID == *body.AccountID {
				kept = append(kept, row)
			}
		}
		rows = kept
	}
	writeJSON(w, http.StatusOK, money.Suggest(rows, kind, body.Amount))
}

func (s *server) previewEntry(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	var body struct {
		Kind        string             `json:"kind"`
		Amount      *money.Cents       `json:"amount_cents"`
		Allocations []money.Allocation `json:"allocations"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	// Without amount_cents the lines are previewed as they stand, so the
	// picker can show "$600 → $786" while the split is still unfinished.
	var sum money.Cents
	for _, l := range body.Allocations {
		sum += l.Amount
	}
	total := sum
	if body.Amount != nil {
		total = *body.Amount
	}
	kind, err := money.ParseKind(body.Kind)
	if err == nil {
		err = money.ValidateAllocations(total, body.Allocations)
	}
	if err != nil {
		writeError(w, http.StatusUnprocessableEntity, "invalid", err.Error())
		return
	}
	in, err := s.homeInput(r.Context(), hh)
	if err != nil {
		s.fail(w, err)
		return
	}
	funded := map[string]money.Cents{}
	for _, p := range in.Plans {
		for _, sl := range p.Plan.Slices {
			funded[sl.ID] = sl.Funded
		}
	}
	for _, l := range body.Allocations {
		if _, ok := funded[l.TargetID]; !ok {
			writeError(w, http.StatusUnprocessableEntity, "invalid", "pick one of your targets")
			return
		}
	}
	if kind == money.KindDeduct {
		if err := money.CheckDeduct(body.Allocations, funded); err != nil {
			writeError(w, http.StatusUnprocessableEntity, "invalid", err.Error())
			return
		}
	}
	writeJSON(w, http.StatusOK, money.PreviewEntry(in, kind, total, body.Allocations))
}

func (s *server) addFunds(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	var e store.NewEntry
	if !readJSON(w, r, &e) {
		return
	}
	out, err := s.db.AddFunds(r.Context(), hh, userID, e)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, out)
}

func (s *server) deduct(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	var e store.NewEntry
	if !readJSON(w, r, &e) {
		return
	}
	out, err := s.db.Deduct(r.Context(), hh, userID, e)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, out)
}

func (s *server) undo(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	if err := s.db.VoidEntry(r.Context(), hh.ID, userID, r.PathValue("id")); err != nil {
		s.fail(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// EntryDetails is one entry and what removing it would change.
type EntryDetails struct {
	ID       string          `json:"id"`
	Kind     money.EntryKind `json:"kind"`
	Starting bool            `json:"starting"`
	Source   *string         `json:"source,omitempty"`
	Note     *string         `json:"note,omitempty"`
	On       money.Date      `json:"on"`
	Amount   money.Cents     `json:"amount_cents"`
	// FromAccount names the account the money came from.
	FromAccount *string `json:"from_account,omitempty"`
	// Removable is false when some of its money was already deducted.
	Removable bool               `json:"removable"`
	Removal   money.EntryPreview `json:"removal"`
}

func (s *server) getEntry(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	e, err := s.db.EntryByID(r.Context(), hh, r.PathValue("id"))
	if err != nil {
		s.fail(w, err)
		return
	}
	in, err := s.homeInput(r.Context(), hh)
	if err != nil {
		s.fail(w, err)
		return
	}
	removal, ok := money.Removal(in, e)
	writeJSON(w, http.StatusOK, EntryDetails{
		ID: e.ID, Kind: e.Kind, Starting: e.Starting, Source: e.Source, Note: e.Note,
		On: e.On, Amount: e.Amount, FromAccount: e.FromAccount, Removable: ok, Removal: removal,
	})
}

func (s *server) restore(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	if err := s.db.RestoreEntry(r.Context(), hh, r.PathValue("id")); err != nil {
		s.fail(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ---------------------------------------------------------------------------
// JSON helpers
// ---------------------------------------------------------------------------

// readJSON decodes a small JSON body, refusing unknown fields so typos in
// the client show up at once.
func readJSON(w http.ResponseWriter, r *http.Request, v any) bool {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10))
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", "couldn't read that request: "+err.Error())
		return false
	}
	return true
}

// noContent answers a change that has nothing to return.
func (s *server) noContent(w http.ResponseWriter, err error) {
	if err != nil {
		s.fail(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *server) fail(w http.ResponseWriter, err error) {
	var inv *store.InvalidError
	var conflict *store.ConflictError
	switch {
	case errors.As(err, &inv):
		writeError(w, http.StatusUnprocessableEntity, "invalid", inv.Msg)
	case errors.As(err, &conflict):
		writeError(w, http.StatusConflict, "conflict", conflict.Msg)
	case errors.Is(err, store.ErrNotFound):
		writeError(w, http.StatusNotFound, "not_found", "that isn't here anymore")
	case errors.Is(err, store.ErrNoHousehold):
		writeError(w, http.StatusNotFound, "no_household", "set up your household first")
	default:
		s.log.Error("request failed", "err", err)
		writeError(w, http.StatusInternalServerError, "internal", "something went wrong on our side; try again")
	}
}

type apiError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

func writeError(w http.ResponseWriter, status int, code, msg string) {
	writeJSON(w, status, map[string]apiError{"error": {Code: code, Message: msg}})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
