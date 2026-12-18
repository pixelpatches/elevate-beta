// Package httpapi wires the Elevate HTTP routes.
//
// All public routes live under /api, because Vercel forwards the original
// request path to this service (see vercel.json).
package httpapi

import (
	"encoding/json"
	"net/http"
)

// Config holds what the server needs at start-up.
type Config struct {
	Version string
}

// NewServer returns the API's root handler.
func NewServer(cfg Config) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{
			"status":  "ok",
			"version": cfg.Version,
		})
	})
	return mux
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
