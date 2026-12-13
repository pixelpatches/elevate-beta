# 0001. Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-12-13
- **Deciders:** Valmé

## Context

Elevate is a long-running side project built in bursts. Choices made early (language, hosting, free-tier limits) are easy to forget, and the reasons behind them matter more than the choices themselves when something needs to change.

## Decision

Keep lightweight ADRs in `docs/adr/`, in the style popularised by Michael Nygard: one short Markdown file per decision, numbered, never rewritten once accepted. Alongside them keep:

- `STACK.md`: the current stack, always up to date.
- `CHANGELOG.md`: a dated, newest-first log of every architecture change and why.

## Consequences

- Any future session (human or AI) can learn the "why" without re-asking.
- Small overhead: every stack change needs a changelog line, and bigger ones need an ADR.

## Revisit when

The log stops being kept up to date, or the process feels heavier than the project.
