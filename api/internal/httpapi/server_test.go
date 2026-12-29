package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestHealth(t *testing.T) {
	srv := NewServer(Config{Version: "test"})

	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/health", nil))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
	}
	var body map[string]string
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if body["status"] != "ok" || body["version"] != "test" {
		t.Fatalf("body = %v", body)
	}
}

func TestUnknownRouteIs404(t *testing.T) {
	srv := NewServer(Config{})

	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/nope", nil))

	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusNotFound)
	}
}

func TestRoutesNeedConfiguration(t *testing.T) {
	srv := NewServer(Config{})
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/home", nil))
	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want 503 without a database", rec.Code)
	}
}

func serve(h http.Handler, method, path string) *httptest.ResponseRecorder {
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(method, path, nil))
	return rec
}

// The demo answers without a database or a token.
func TestDemoNeedsNoSignIn(t *testing.T) {
	srv := NewServer(Config{})
	post := func(path, body string) (int, map[string]any) {
		rec := httptest.NewRecorder()
		srv.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, path, strings.NewReader(body)))
		var out map[string]any
		_ = json.NewDecoder(rec.Body).Decode(&out)
		return rec.Code, out
	}
	if code, out := post("/api/demo/assistant/look", `{"approved":[]}`); code != 200 || len(out["targets"].([]any)) != 2 {
		t.Errorf("look: %d %v", code, out)
	}
	if code, out := post("/api/demo/assistant/propose", `{"approved":[],"kind":"add","amount_cents":42000}`); code != 200 || out["outcome"] != "needs_approval" {
		t.Errorf("propose: %d %v", code, out)
	}
	if code, _ := post("/api/demo/assistant/propose", `{"approved":[],"kind":"delete","amount_cents":42000}`); code != 422 {
		t.Errorf("unknown kind: %d, want 422", code)
	}
	if code, _ := post("/api/demo/assistant/preview", `{"approved":[],"kind":"add","amount_cents":2,"allocations":[{"target_id":"00000000-0000-4000-8000-000000000101","amount_cents":1}]}`); code != 422 {
		t.Errorf("lines that don't add up: %d, want 422", code)
	}
}
