package httpapi

import (
	"net/http"
	"slices"

	"github.com/pixelpatches/elevate-beta/api/internal/money"
	"github.com/pixelpatches/elevate-beta/api/internal/store"
)

// EditSide is a bill before or after an edit.
type EditSide struct {
	Total     money.Cents `json:"total_cents"`
	Saved     money.Cents `json:"saved_cents"`
	Remaining money.Cents `json:"remaining_cents"`
	Surplus   money.Cents `json:"surplus_cents"`
	// Current is the number of the first slice due today or later.
	Current int               `json:"current_slice,omitempty"`
	Slices  []money.SliceView `json:"slices"`
}

func editSide(v money.PlanView) EditSide {
	s := EditSide{Total: v.Total, Saved: v.Total - v.Remaining, Remaining: v.Remaining, Surplus: v.Surplus, Slices: v.Slices}
	if v.Current >= 0 {
		s.Current = v.Slices[v.Current].Number
	}
	return s
}

// EditPreview is a target before and after an edit that isn't saved yet.
type EditPreview struct {
	Before          EditSide         `json:"before"`
	After           EditSide         `json:"after"`
	CurrentThisWeek bool             `json:"current_this_week"`
	PaceChange      money.PaceChange `json:"pace_change"`
	Slice           *SlicePreview    `json:"slice,omitempty"`
}

// SlicePreview is what changing one slice can and can't do.
type SlicePreview struct {
	Block      money.SliceBlock `json:"block,omitempty"`
	Min        money.Cents      `json:"min_cents"`
	Max        money.Cents      `json:"max_cents"`
	Difference money.Cents      `json:"difference_cents"`
	Others     []int            `json:"others"`
}

// editPreview compares every plan with and without one plan's edit.
func editPreview(in money.HomeInput, p money.HomePlan, e money.PlanEdit) EditPreview {
	changed := p
	changed.Plan = e.Applied(p.Plan)
	after := slices.Clone(in.Plans)
	for i := range after {
		if after[i].BillID == p.BillID && sameTargets(after[i], p) {
			after[i] = changed
		}
	}
	v := money.Resolve(changed.Plan, in.Today)
	out := EditPreview{
		Before: editSide(money.Resolve(p.Plan, in.Today)), After: editSide(v),
		PaceChange: money.ComparePace(in.Plans, after, in.PickedMonth, in.Today),
	}
	if v.Current >= 0 {
		_, end := money.WeekBounds(in.Today, in.WeekStartsOn)
		out.CurrentThisWeek = v.Slices[v.Current].DueOn <= end
	}
	return out
}

func sameTargets(a, b money.HomePlan) bool {
	for id := range a.Targets {
		_, ok := b.Targets[id]
		return ok
	}
	return false
}

func (s *server) previewEdit(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	var b store.BillChange
	if !readJSON(w, r, &b) {
		return
	}
	in, p, ok := s.planToEdit(w, r, hh)
	if !ok {
		return
	}
	e, err := store.CheckBillChange(b, p, hh, in.Today)
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, editPreview(in, p, e))
}

func (s *server) editTarget(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	var b store.BillChange
	if !readJSON(w, r, &b) {
		return
	}
	out, err := s.db.EditBill(r.Context(), hh, userID, r.PathValue("id"), b, hh.Today(s.cfg.Now()))
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, out)
}

type sliceChange struct {
	Goal money.Cents `json:"goal_cents"`
}

func (s *server) previewSlice(w http.ResponseWriter, r *http.Request, _ string, hh store.Household) {
	var b sliceChange
	if !readJSON(w, r, &b) {
		return
	}
	in, p, ok := s.planToEdit(w, r, hh)
	if !ok {
		return
	}
	id := r.PathValue("id")
	e := money.EditSlice(p.Plan, id, b.Goal, in.Today)
	out := editPreview(in, p, money.PlanEdit{Slices: e.Slices})
	out.Slice = &SlicePreview{Block: e.Block, Min: e.Min, Max: e.Max, Others: e.Others}
	for _, sv := range out.Before.Slices {
		if sv.ID == id {
			out.Slice.Difference = max(sv.Goal-b.Goal, b.Goal-sv.Goal)
		}
	}
	writeJSON(w, http.StatusOK, out)
}

func (s *server) editSlice(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	var b sliceChange
	if !readJSON(w, r, &b) {
		return
	}
	out, err := s.db.EditSlice(r.Context(), hh, userID, r.PathValue("id"), b.Goal, hh.Today(s.cfg.Now()))
	if err != nil {
		s.fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (s *server) undoEdit(w http.ResponseWriter, r *http.Request, userID string, hh store.Household) {
	s.noContent(w, s.db.UndoEdit(r.Context(), hh, userID, r.PathValue("id")))
}

func (s *server) planToEdit(w http.ResponseWriter, r *http.Request, hh store.Household) (money.HomeInput, money.HomePlan, bool) {
	in, err := s.homeInput(r.Context(), hh)
	if err != nil {
		s.fail(w, err)
		return in, money.HomePlan{}, false
	}
	p, err := store.PlanOf(in.Plans, r.PathValue("id"))
	if err != nil {
		s.fail(w, err)
		return in, p, false
	}
	return in, p, true
}
