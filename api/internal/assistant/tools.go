package assistant

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/pixelpatches/elevate-beta/api/internal/money"
)

// The assistant's tools, for an AI like Claude (served over MCP by httpapi).
//
// An AI can look and suggest. Approving is a tool only the card can call, so
// the yes always comes from a person tapping a button. There is no tool that
// deletes anything.

// CardURI is the card the chat shows for a suggestion.
const CardURI = "ui://elevate/suggestion"

// Tool is a tool as MCP describes it.
type Tool struct {
	Name        string         `json:"name"`
	Title       string         `json:"title"`
	Description string         `json:"description"`
	InputSchema map[string]any `json:"inputSchema"`
	Annotations map[string]any `json:"annotations"`
	Meta        map[string]any `json:"_meta,omitempty"`
}

// ToolResult is what a tool answers. Text is for the AI, Data for the card.
type ToolResult struct {
	Text string
	Data any
}

const (
	toolLook    = "see_targets"
	toolSuggest = "suggest_move"
	toolPreview = "preview_split"
	toolApprove = "approve_split"
)

// Instructions tell the AI how to behave with these tools.
const Instructions = "Elevate is a money tracker. This is a demo household with made-up numbers. " +
	"Use see_targets to look and suggest_move to suggest adding or taking money. A suggestion changes nothing: " +
	"the person approves, changes or declines it on the card. Never say anything was saved until you are told it was approved. " +
	"Elevate keeps a plan of money set aside; it never moves real money, so never say that it does. " +
	"Each approval gives you a receipt. Nothing is stored, so pass every receipt you have, oldest first, as approved in later calls, " +
	"and leave out the ones the person undid."

func object(required []string, props map[string]any) map[string]any {
	return map[string]any{"type": "object", "required": required, "properties": props, "additionalProperties": false}
}

// Tools lists every tool, always in the same order.
func Tools() []Tool {
	approved := map[string]any{"type": "array", "maxItems": maxMoves, "items": map[string]any{"type": "string"},
		"description": "Receipts of the moves the person approved in this chat and didn't undo, oldest first. Leave it out if there are none."}
	kind := map[string]any{"type": "string", "enum": []string{"add", "deduct"}, "description": "add = money came in; deduct = take money out"}
	split := map[string]any{"type": "array", "maxItems": maxLines, "items": object([]string{"target_id", "amount_cents"}, map[string]any{
		"target_id": map[string]any{"type": "string"}, "amount_cents": map[string]any{"type": "integer", "minimum": 1},
	})}
	amount := map[string]any{"type": "integer", "minimum": 1, "maximum": maxAmount, "description": "Whole cents: $420 is 42000."}
	readOnly := map[string]any{"readOnlyHint": true, "destructiveHint": false, "openWorldHint": false}
	cardOnly := map[string]any{"ui": map[string]any{"visibility": []string{"app"}}}

	return []Tool{
		{
			Name: toolLook, Title: "See targets", Annotations: readOnly,
			Description: "Lists every target with what's saved, its goal and when it's due, and how this week stands. Changes nothing and needs no approval.",
			InputSchema: object([]string{}, map[string]any{"approved": approved}),
		},
		{
			Name: toolSuggest, Title: "Suggest a change", Annotations: readOnly,
			Description: "Suggests how to add money to targets, or take it out, and shows a card where the person approves, changes or declines it. " +
				"Saves nothing by itself. Elevate's rules pick the split. To take money from one target the person named, pass its name as target; if it holds too little, the request is stopped.",
			InputSchema: object([]string{"kind", "amount_cents"}, map[string]any{
				"kind": kind, "amount_cents": amount, "approved": approved,
				"target": map[string]any{"type": "string", "enum": demoNames, "description": "Only when the person named a target."},
			}),
			Meta: map[string]any{"ui": map[string]any{"resourceUri": CardURI}},
		},
		{
			Name: toolPreview, Title: "Preview a changed split", Annotations: readOnly, Meta: cardOnly,
			Description: "For the card: what a split would change while the person edits it.",
			InputSchema: object([]string{"kind", "allocations"}, map[string]any{"kind": kind, "allocations": split, "approved": approved}),
		},
		{
			Name: toolApprove, Title: "Approve a split", Meta: cardOnly,
			Annotations: map[string]any{"readOnlyHint": false, "destructiveHint": false, "openWorldHint": false},
			Description: "For the card: the person tapped approve. Checks the split again and returns a receipt.",
			InputSchema: object([]string{"kind", "amount_cents", "allocations"}, map[string]any{"kind": kind, "amount_cents": amount, "allocations": split, "approved": approved}),
		},
	}
}

// Suggestion is what the card gets: the proposal and the moves it builds on.
type Suggestion struct {
	Proposal
	Approved []string `json:"approved"`
}

// Approved is the answer to an approval.
type Approved struct {
	Preview money.EntryPreview `json:"preview"`
	Receipt string             `json:"receipt"`
}

type toolArgs struct {
	Approved    []string           `json:"approved"`
	Kind        money.EntryKind    `json:"kind"`
	Amount      money.Cents        `json:"amount_cents"`
	Target      string             `json:"target"`
	Allocations []money.Allocation `json:"allocations"`
}

// ErrNoTool means no tool has that name.
var ErrNoTool = fmt.Errorf("unknown tool")

// Call runs a tool. An *InvalidError is meant for the AI or the person to read.
func Call(now time.Time, name string, raw json.RawMessage) (ToolResult, error) {
	var a toolArgs
	if len(raw) > 0 {
		dec := json.NewDecoder(strings.NewReader(string(raw)))
		dec.DisallowUnknownFields()
		if err := dec.Decode(&a); err != nil {
			return ToolResult{}, &InvalidError{"couldn't read those arguments: " + err.Error()}
		}
	}
	moves := make([]Move, len(a.Approved))
	for i, r := range a.Approved {
		m, err := readReceipt(r)
		if err != nil {
			return ToolResult{}, err
		}
		moves[i] = m
	}
	h, err := Open(now, moves)
	if err != nil {
		return ToolResult{}, err
	}
	switch name {
	case toolLook:
		return h.lookTool(), nil
	case toolSuggest:
		return h.suggestTool(a)
	case toolPreview:
		p, err := h.Preview(a.Kind, nil, a.Allocations)
		return ToolResult{Text: "Preview only. Nothing was saved.", Data: p}, err
	case toolApprove:
		p, err := h.Preview(a.Kind, &a.Amount, a.Allocations)
		if err != nil {
			return ToolResult{}, err
		}
		if len(moves) == maxMoves {
			return ToolResult{}, errTooMany
		}
		return ToolResult{Text: "Approved by the person.", Data: Approved{Preview: p, Receipt: receipt(Move{Kind: a.Kind, Allocations: a.Allocations})}}, nil
	}
	return ToolResult{}, ErrNoTool
}

func (h Household) lookTool() ToolResult {
	var b strings.Builder
	week := h.Look()
	fmt.Fprintf(&b, "This week: %s of %s saved.\n", usd(week.Week.Made), usd(week.Week.Needed))
	for _, p := range h.in.Plans {
		v := money.Resolve(p.Plan, h.in.Today)
		for _, s := range v.Slices {
			name := p.Targets[s.ID].Name
			if len(v.Slices) > 1 {
				name = fmt.Sprintf("%s, slice %d of %d", name, s.Number, len(v.Slices))
			}
			fmt.Fprintf(&b, "- %s: %s of %s saved, due %s (in %d days)\n", name, usd(s.Credited), usd(s.Goal), s.DueOn, s.DaysLeft)
		}
	}
	return ToolResult{Text: b.String(), Data: week}
}

func (h Household) suggestTool(a toolArgs) (ToolResult, error) {
	target := ""
	if a.Target != "" {
		id, ok := h.idByName(a.Target)
		if !ok {
			return ToolResult{}, &InvalidError{"no target has that name; the targets are " + strings.Join(demoNames, ", ")}
		}
		target = id
	}
	p, err := h.Propose(a.Kind, a.Amount, target)
	if err != nil {
		return ToolResult{}, err
	}
	p.Amount -= p.Left // the card asks about what fits, and says what doesn't
	out := ToolResult{Data: Suggestion{Proposal: p, Approved: append([]string{}, a.Approved...)}}
	if s := p.Stop; s != nil {
		out.Text = fmt.Sprintf("Stopped by a money rule: %s holds %s and a target can't go below $0. %s is %s too much. Nothing changed.",
			s.Name, usd(s.Available), usd(s.Requested), usd(s.Short))
		if s.Elsewhere {
			out.Text += " The other targets hold enough: to suggest a split across them, call suggest_move again without target, if the person wants that."
		}
		return out, nil
	}
	var lines []string
	for _, l := range p.Allocations {
		name, _ := h.name(l.TargetID)
		lines = append(lines, name+" "+usd(l.Amount))
	}
	if len(lines) == 0 {
		out.Text = "There is nothing to change: no target can be added to or deducted from right now."
		return out, nil
	}
	out.Text = "Suggested, not saved: " + strings.Join(lines, ", ") + ". The person is looking at a card where they approve, change or decline it. Nothing is saved yet. Don't repeat the numbers."
	if p.Left > 0 {
		out.Text += fmt.Sprintf(" %s doesn't fit anywhere.", usd(p.Left))
	}
	return out, nil
}

// idByName finds the target a person means by a name: the first slice of that
// bill holding money, or else its first one.
func (h Household) idByName(name string) (string, bool) {
	for _, p := range h.in.Plans {
		if first := p.Plan.Slices[0]; strings.EqualFold(p.Targets[first.ID].Name, name) {
			for _, s := range p.Plan.Slices {
				if s.Funded > 0 {
					return s.ID, true
				}
			}
			return first.ID, true
		}
	}
	return "", false
}

// A receipt is an approved move in short: "add.101-16000.201-4000" adds $160 to
// target 101 and $40 to target 201. The demo stores nothing, so the chat keeps
// the receipts and Open checks every move again. A receipt proves nothing about
// who approved it, which is fine for made-up money and would not be for real
// accounts (those need a sign-in and a saved record).
func receipt(m Move) string {
	var b strings.Builder
	b.WriteString(string(m.Kind))
	for _, l := range m.Allocations {
		fmt.Fprintf(&b, ".%s-%d", strings.TrimLeft(strings.TrimPrefix(l.TargetID, idPrefix), "0"), l.Amount)
	}
	return b.String()
}

func readReceipt(r string) (Move, error) {
	parts := strings.Split(r, ".")
	m := Move{Kind: money.EntryKind(parts[0])}
	for _, line := range parts[1:] {
		id, amount, _ := strings.Cut(line, "-")
		n, errID := strconv.ParseUint(id, 10, 32)
		c, errAmount := strconv.ParseInt(amount, 10, 64)
		if errID != nil || errAmount != nil {
			return Move{}, &InvalidError{fmt.Sprintf("%q isn't a receipt; pass receipts exactly as you got them", r)}
		}
		m.Allocations = append(m.Allocations, money.Allocation{TargetID: fmt.Sprintf("%s%012d", idPrefix, n), Amount: money.Cents(c)})
	}
	return m, nil
}

func usd(c money.Cents) string {
	if c%100 == 0 {
		return fmt.Sprintf("$%d", c/100)
	}
	return fmt.Sprintf("$%d.%02d", c/100, c%100)
}
