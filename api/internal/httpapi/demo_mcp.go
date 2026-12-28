package httpapi

import (
	"encoding/json"
	"errors"
	"html"
	"net/http"
	"net/url"
	"slices"

	"github.com/pixelpatches/elevate-beta/api/internal/assistant"
)

// A small MCP server (https://modelcontextprotocol.io), so Claude can use the
// demo's tools and show the card in the chat. Written by hand instead of with
// an SDK: it keeps no sessions and streams nothing, so it's one JSON answer
// per request.
//
// It speaks both the versions that start with "initialize" and 2026-07-28,
// where every request stands alone and names its version.

const (
	mcpStateless = "2026-07-28"
	mcpLatest    = "2025-11-25" // newest version with "initialize"
	cardMime     = "text/html;profile=mcp-app"
)

var mcpVersions = []string{mcpStateless, mcpLatest, "2025-06-18", "2025-03-26"}

const (
	rpcParse          = -32700
	rpcInvalid        = -32600
	rpcNoMethod       = -32601
	rpcBadParams      = -32602
	rpcInternal       = -32603
	rpcHeaderMismatch = -32020
	rpcBadVersion     = -32022
)

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	Data    any    `json:"data,omitempty"`
}

type rpcRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Method  string          `json:"method"`
	Params  struct {
		ProtocolVersion string          `json:"protocolVersion"`
		Name            string          `json:"name"`
		URI             string          `json:"uri"`
		Arguments       json.RawMessage `json:"arguments"`
		Meta            map[string]any  `json:"_meta"`
	} `json:"params"`
}

func (s *server) demoMCP(w http.ResponseWriter, r *http.Request) {
	reply := func(status int, id json.RawMessage, result any, e *rpcError) {
		out := map[string]any{"jsonrpc": "2.0", "id": id}
		if e != nil {
			out["error"] = e
		} else {
			out["result"] = result
		}
		writeJSON(w, status, out)
	}
	if !allowedOrigin(r) {
		reply(http.StatusForbidden, nil, nil, &rpcError{Code: rpcInvalid, Message: "this address can't be called from another website"})
		return
	}
	var req rpcRequest
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10)).Decode(&req); err != nil {
		reply(http.StatusBadRequest, nil, nil, &rpcError{Code: rpcParse, Message: "couldn't read that message"})
		return
	}
	if req.JSONRPC != "2.0" || req.Method == "" {
		// Not a request: an answer to one we never send, or not JSON-RPC.
		reply(http.StatusBadRequest, nil, nil, &rpcError{Code: rpcInvalid, Message: "send one JSON-RPC 2.0 request"})
		return
	}
	if len(req.ID) == 0 { // a notification
		w.WriteHeader(http.StatusAccepted)
		return
	}
	version, _ := req.Params.Meta["io.modelcontextprotocol/protocolVersion"].(string)
	if version != "" {
		if e := checkStateless(r, req, version); e != nil {
			reply(http.StatusBadRequest, req.ID, nil, e)
			return
		}
	}
	result, e := s.mcpResult(r, req)
	if e != nil {
		status := http.StatusOK
		if version != "" && e.Code == rpcNoMethod {
			status = http.StatusNotFound
		}
		reply(status, req.ID, nil, e)
		return
	}
	reply(http.StatusOK, req.ID, result, nil)
}

// checkStateless checks what 2026-07-28 asks: a version we know, and headers
// that repeat what the body says.
func checkStateless(r *http.Request, req rpcRequest, version string) *rpcError {
	if version != mcpStateless {
		return &rpcError{Code: rpcBadVersion, Message: "Unsupported protocol version", Data: map[string]any{"supported": mcpVersions, "requested": version}}
	}
	want := map[string]string{"MCP-Protocol-Version": version, "Mcp-Method": req.Method}
	switch req.Method {
	case "tools/call":
		want["Mcp-Name"] = req.Params.Name
	case "resources/read":
		want["Mcp-Name"] = req.Params.URI
	}
	for name, value := range want {
		if r.Header.Get(name) != value {
			return &rpcError{Code: rpcHeaderMismatch, Message: "Header mismatch: " + name + " doesn't match the body"}
		}
	}
	return nil
}

func (s *server) mcpResult(r *http.Request, req rpcRequest) (map[string]any, *rpcError) {
	info := map[string]any{"name": "elevate-demo", "title": "Elevate demo", "version": "1.0.0"}
	capabilities := map[string]any{
		"tools": map[string]any{}, "resources": map[string]any{},
		"extensions": map[string]any{"io.modelcontextprotocol/ui": map[string]any{"mimeTypes": []string{cardMime}}},
	}
	// Every answer has what 2026-07-28 needs; older clients ignore the extras.
	done := func(m map[string]any) (map[string]any, *rpcError) {
		m["resultType"] = "complete"
		meta, _ := m["_meta"].(map[string]any)
		if meta == nil {
			meta = map[string]any{}
		}
		meta["io.modelcontextprotocol/serverInfo"] = info
		m["_meta"] = meta
		return m, nil
	}
	cached := func(m map[string]any) (map[string]any, *rpcError) {
		m["ttlMs"], m["cacheScope"] = 60_000, "public"
		return done(m)
	}
	switch req.Method {
	case "initialize":
		version := req.Params.ProtocolVersion
		if version == mcpStateless || !slices.Contains(mcpVersions, version) {
			version = mcpLatest
		}
		return map[string]any{"protocolVersion": version, "capabilities": capabilities, "serverInfo": info, "instructions": assistant.Instructions}, nil
	case "server/discover":
		return cached(map[string]any{"supportedVersions": mcpVersions, "capabilities": capabilities, "instructions": assistant.Instructions})
	case "ping":
		return map[string]any{}, nil
	case "tools/list":
		return cached(map[string]any{"tools": assistant.Tools()})
	case "tools/call":
		out, err := assistant.Call(s.cfg.Now(), req.Params.Name, req.Params.Arguments)
		var inv *assistant.InvalidError
		switch {
		case errors.As(err, &inv):
			return done(map[string]any{"isError": true, "content": text(inv.Msg)})
		case errors.Is(err, assistant.ErrNoTool):
			return nil, &rpcError{Code: rpcBadParams, Message: "Unknown tool: " + req.Params.Name}
		case err != nil:
			s.log.Error("demo tool failed", "err", err)
			return nil, &rpcError{Code: rpcInternal, Message: "something went wrong on our side; try again"}
		}
		return done(map[string]any{"content": text(out.Text), "structuredContent": out.Data})
	case "resources/list":
		return cached(map[string]any{"resources": []any{map[string]any{
			"uri": assistant.CardURI, "name": "suggestion", "title": "Suggestion card", "mimeType": cardMime,
			"description": "Approve, change or decline a suggested move.",
		}}})
	case "resources/templates/list":
		return cached(map[string]any{"resourceTemplates": []any{}})
	case "resources/read":
		if req.Params.URI != assistant.CardURI {
			return nil, &rpcError{Code: rpcBadParams, Message: "Resource not found"}
		}
		site := origin(r)
		return cached(map[string]any{"contents": []any{map[string]any{
			"uri": assistant.CardURI, "mimeType": cardMime, "text": cardPage(site),
			"_meta": map[string]any{"ui": map[string]any{
				"csp":           map[string]any{"resourceDomains": []string{site}},
				"prefersBorder": false,
			}},
		}}})
	}
	return nil, &rpcError{Code: rpcNoMethod, Message: "Method not found: " + req.Method}
}

func text(t string) []any { return []any{map[string]any{"type": "text", "text": t}} }

// cardPage loads the card the web app builds (web/vite.agent-card.config.ts),
// so the chat always shows the same components as the app.
func cardPage(site string) string {
	base := html.EscapeString(site + "/agent-card/card")
	return `<!doctype html><html lang="en"><head><meta charset="utf-8">` +
		`<meta name="viewport" content="width=device-width, initial-scale=1">` +
		`<title>Elevate</title><link rel="stylesheet" href="` + base + `.css"></head>` +
		`<body><div id="root"></div><script src="` + base + `.js"></script></body></html>`
}

// origin is this site's own address, as the caller reached it.
func origin(r *http.Request) string {
	host := r.Host
	if h := r.Header.Get("X-Forwarded-Host"); h != "" {
		host = h
	}
	scheme := "https"
	if u, err := url.Parse("//" + host); err == nil && (u.Hostname() == "localhost" || u.Hostname() == "127.0.0.1") {
		scheme = "http"
	}
	return (&url.URL{Scheme: scheme, Host: host}).String()
}

// allowedOrigin refuses calls from other websites' pages. Claude calls from
// its servers, which send no Origin.
func allowedOrigin(r *http.Request) bool {
	o := r.Header.Get("Origin")
	return o == "" || o == origin(r) || o == "https://claude.ai"
}
