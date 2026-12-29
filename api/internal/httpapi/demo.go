package httpapi

import (
	"errors"
	"net/http"

	"github.com/pixelpatches/elevate-beta/api/internal/assistant"
	"github.com/pixelpatches/elevate-beta/api/internal/money"
)

// The assistant demo: public, made-up numbers, nothing stored and no database
// behind it. Each request carries the moves approved so far.

func (s *server) demoHousehold(w http.ResponseWriter, approved []assistant.Move) (assistant.Household, bool) {
	hh, err := assistant.Open(s.cfg.Now(), approved)
	return hh, s.demoOK(w, err)
}

func (s *server) demoOK(w http.ResponseWriter, err error) bool {
	var inv *assistant.InvalidError
	switch {
	case err == nil:
		return true
	case errors.As(err, &inv):
		writeError(w, http.StatusUnprocessableEntity, "invalid", inv.Msg)
	default:
		s.fail(w, err)
	}
	return false
}

func (s *server) demoLook(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Approved []assistant.Move `json:"approved"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	if hh, ok := s.demoHousehold(w, body.Approved); ok {
		writeJSON(w, http.StatusOK, hh.Look())
	}
}

func (s *server) demoPropose(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Approved []assistant.Move `json:"approved"`
		Kind     money.EntryKind  `json:"kind"`
		Amount   money.Cents      `json:"amount_cents"`
		TargetID string           `json:"target_id"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	hh, ok := s.demoHousehold(w, body.Approved)
	if !ok {
		return
	}
	p, err := hh.Propose(body.Kind, body.Amount, body.TargetID)
	if s.demoOK(w, err) {
		writeJSON(w, http.StatusOK, p)
	}
}

func (s *server) demoPreview(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Approved    []assistant.Move   `json:"approved"`
		Kind        money.EntryKind    `json:"kind"`
		Amount      *money.Cents       `json:"amount_cents"`
		Allocations []money.Allocation `json:"allocations"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	hh, ok := s.demoHousehold(w, body.Approved)
	if !ok {
		return
	}
	p, err := hh.Preview(body.Kind, body.Amount, body.Allocations)
	if s.demoOK(w, err) {
		writeJSON(w, http.StatusOK, p)
	}
}
