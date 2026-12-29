package httpapi

import (
	"bufio"
	"os"
	"regexp"
	"strings"
	"testing"
)

// routes is every route NewServer registers. Keep it in step with
// server.go: TestRoutesMatchOpenAPI fails when either side drifts.
var routes = []string{
	"GET /api/health",
	"POST /api/demo/assistant/look", "POST /api/demo/assistant/propose", "POST /api/demo/assistant/preview", "POST /api/demo/mcp",
	"GET /api/household", "POST /api/household", "PATCH /api/household", "POST /api/household/first-win-seen", "POST /api/household/setup-done",
	"PUT /api/household/pace-through", "GET /api/insights",
	"GET /api/home", "GET /api/month",
	"GET /api/cover", "GET /api/cover/preview", "POST /api/cover",
	"GET /api/accounts", "POST /api/accounts", "GET /api/accounts/{id}", "PATCH /api/accounts/{id}",
	"POST /api/accounts/{id}/adjustments", "POST /api/accounts/{id}/adjustments/preview",
	"POST /api/adjustments", "POST /api/adjustments/preview", "POST /api/adjustments/undo",
	"POST /api/adjustments/{id}/undo", "POST /api/adjustments/{id}/restore",
	"POST /api/targets/{id}/paid", "POST /api/targets/{id}/not-yet-paid",
	"POST /api/payments/{id}/undo", "POST /api/payments/{id}/restore",
	"GET /api/income-sources", "POST /api/income-sources",
	"POST /api/bills/preview", "POST /api/bills", "POST /api/bills/{id}/undo",
	"GET /api/targets/{id}", "PATCH /api/targets/{id}",
	"POST /api/targets/{id}/edit/preview", "POST /api/targets/{id}/edit",
	"POST /api/targets/{id}/slice/preview", "POST /api/targets/{id}/slice", "POST /api/edits/{id}/undo",
	"GET /api/entries/targets", "POST /api/entries/suggest", "POST /api/entries/preview",
	"POST /api/entries/add", "POST /api/entries/deduct", "POST /api/entries/{id}/undo",
	"GET /api/entries/{id}", "POST /api/entries/{id}/restore",
}

// specRoutes reads "METHOD /path" pairs from the paths section of
// openapi.yaml with a tiny indentation-based scan (no YAML dependency).
func specRoutes(t *testing.T) map[string]bool {
	f, err := os.Open("../../openapi.yaml")
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	pathRe := regexp.MustCompile(`^  (/api/\S*):\s*$`)
	methodRe := regexp.MustCompile(`^    (get|post|put|patch|delete):\s*$`)
	out := map[string]bool{}
	inPaths, current := false, ""
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := sc.Text()
		if !strings.HasPrefix(line, " ") && line != "" {
			inPaths = line == "paths:"
			continue
		}
		if !inPaths {
			continue
		}
		if m := pathRe.FindStringSubmatch(line); m != nil {
			current = m[1]
		} else if m := methodRe.FindStringSubmatch(line); m != nil && current != "" {
			out[strings.ToUpper(m[1])+" "+current] = true
		}
	}
	return out
}

func TestRoutesMatchOpenAPI(t *testing.T) {
	spec := specRoutes(t)
	for _, r := range routes {
		if !spec[r] {
			t.Errorf("%s is served but missing from openapi.yaml", r)
		}
		delete(spec, r)
	}
	for r := range spec {
		t.Errorf("%s is in openapi.yaml but not in the routes list", r)
	}
}

// TestRoutesAreServed checks each listed route is registered: an
// unregistered pattern would 404 (or 405), a registered one reaches auth.
func TestRoutesAreServed(t *testing.T) {
	h := NewServer(Config{})
	for _, r := range routes {
		method, path, _ := strings.Cut(r, " ")
		path = strings.ReplaceAll(path, "{id}", "00000000-0000-0000-0000-000000000000")
		rec := serve(h, method, path)
		if rec.Code == 404 || rec.Code == 405 {
			t.Errorf("%s: status %d, route not registered", r, rec.Code)
		}
	}
}
