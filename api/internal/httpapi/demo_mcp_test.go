package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type mcpClient struct {
	t   *testing.T
	srv http.Handler
}

func (c mcpClient) post(body string, headers map[string]string) (int, map[string]any) {
	c.t.Helper()
	req := httptest.NewRequest(http.MethodPost, "https://elevate.example/api/demo/mcp", strings.NewReader(body))
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	rec := httptest.NewRecorder()
	c.srv.ServeHTTP(rec, req)
	var out map[string]any
	_ = json.NewDecoder(rec.Body).Decode(&out)
	return rec.Code, out
}

func (c mcpClient) call(method, params string) map[string]any {
	c.t.Helper()
	code, out := c.post(`{"jsonrpc":"2.0","id":1,"method":"`+method+`","params":`+params+`}`, nil)
	res, ok := out["result"].(map[string]any)
	if code != 200 || !ok {
		c.t.Fatalf("%s: %d %v", method, code, out)
	}
	return res
}

func (c mcpClient) tool(name, args string) (text string, data map[string]any, isErr bool) {
	res := c.call("tools/call", `{"name":"`+name+`","arguments":`+args+`}`)
	data, _ = res["structuredContent"].(map[string]any)
	isErr, _ = res["isError"].(bool)
	return res["content"].([]any)[0].(map[string]any)["text"].(string), data, isErr
}

func TestMCPHandshake(t *testing.T) {
	c := mcpClient{t, NewServer(Config{})}
	for asked, want := range map[string]string{"2025-06-18": "2025-06-18", "2025-11-25": "2025-11-25", "1999-01-01": mcpLatest, mcpStateless: mcpLatest} {
		if got := c.call("initialize", `{"protocolVersion":"`+asked+`"}`)["protocolVersion"]; got != want {
			t.Errorf("asked %s: got %v, want %s", asked, got, want)
		}
	}
	if code, _ := c.post(`{"jsonrpc":"2.0","method":"notifications/initialized"}`, nil); code != 202 {
		t.Errorf("notification: %d, want 202", code)
	}
	if code, out := c.post(`{"jsonrpc":"2.0","id":1,"method":"nope"}`, nil); code != 200 || out["error"].(map[string]any)["code"].(float64) != rpcNoMethod {
		t.Errorf("unknown method: %d %v", code, out)
	}
	if code, _ := c.post(`{`, nil); code != 400 {
		t.Errorf("broken JSON: %d, want 400", code)
	}
	if code, _ := c.post(`{"jsonrpc":"2.0","id":1,"method":"ping"}`, map[string]string{"Origin": "https://evil.example"}); code != 403 {
		t.Errorf("another website: %d, want 403", code)
	}
}

func TestMCPStateless(t *testing.T) {
	c := mcpClient{t, NewServer(Config{})}
	body := func(v string) string {
		return `{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"` + v + `"}}}`
	}
	good := map[string]string{"MCP-Protocol-Version": mcpStateless, "Mcp-Method": "tools/list"}
	if code, out := c.post(body(mcpStateless), good); code != 200 || out["result"].(map[string]any)["resultType"] != "complete" {
		t.Errorf("%d %v", code, out)
	}
	if code, _ := c.post(body(mcpStateless), map[string]string{"MCP-Protocol-Version": mcpStateless, "Mcp-Method": "ping"}); code != 400 {
		t.Errorf("mismatched header: %d, want 400", code)
	}
	if code, _ := c.post(body("2099-01-01"), good); code != 400 {
		t.Errorf("unknown version: %d, want 400", code)
	}
}

// Only the card may approve: the tool is hidden from the AI.
func TestMCPApprovalIsForPeople(t *testing.T) {
	c := mcpClient{t, NewServer(Config{})}
	forAI := []string{}
	for _, raw := range c.call("tools/list", `{}`)["tools"].([]any) {
		tool := raw.(map[string]any)
		meta, _ := tool["_meta"].(map[string]any)
		ui, _ := meta["ui"].(map[string]any)
		if _, hidden := ui["visibility"]; !hidden {
			forAI = append(forAI, tool["name"].(string))
		}
	}
	if strings.Join(forAI, " ") != "see_targets suggest_move" {
		t.Fatalf("the AI can call %v", forAI)
	}
}

func TestMCPFlow(t *testing.T) {
	c := mcpClient{t, NewServer(Config{})}
	text, data, _ := c.tool("suggest_move", `{"kind":"add","amount_cents":42000}`)
	if data["outcome"] != "needs_approval" || !strings.Contains(text, "Nothing is saved yet") {
		t.Fatalf("%s %v", text, data)
	}
	lines, _ := json.Marshal(data["allocations"])
	_, saved, _ := c.tool("approve_split", `{"kind":"add","amount_cents":42000,"allocations":`+string(lines)+`}`)
	receipt, _ := saved["receipt"].(string)
	if receipt == "" {
		t.Fatal("an approval must return a receipt")
	}
	if text, _, _ := c.tool("see_targets", `{"approved":["`+receipt+`"]}`); !strings.Contains(text, "$385 of $385") {
		t.Errorf("after the approval: %s", text)
	}
	text, data, _ = c.tool("suggest_move", `{"kind":"deduct","amount_cents":50000,"target":"Rent","approved":["`+receipt+`"]}`)
	if data["outcome"] != "stopped" || !strings.Contains(text, "Rent holds $300") {
		t.Errorf("%s %v", text, data)
	}
	for name, call := range map[string][2]string{
		"bad receipt":   {"see_targets", `{"approved":["add.x"]}`},
		"empty receipt": {"see_targets", `{"approved":[""]}`},
		"rent overdraw": {"see_targets", `{"approved":["deduct.101-99900"]}`},
		"unknown field": {"see_targets", `{"approve":true}`},
		"wrong total":   {"approve_split", `{"kind":"add","amount_cents":1,"allocations":` + string(lines) + `}`},
		"no such name":  {"suggest_move", `{"kind":"deduct","amount_cents":1,"target":"Boat"}`},
	} {
		if text, _, isErr := c.tool(call[0], call[1]); !isErr || text == "" {
			t.Errorf("%s wasn't refused", name)
		}
	}
}

func TestMCPCard(t *testing.T) {
	c := mcpClient{t, NewServer(Config{})}
	page := c.call("resources/read", `{"uri":"ui://elevate/suggestion"}`)["contents"].([]any)[0].(map[string]any)
	if page["mimeType"] != cardMime || !strings.Contains(page["text"].(string), `src="https://elevate.example/agent-card/card.js"`) {
		t.Fatalf("%v", page)
	}
}
