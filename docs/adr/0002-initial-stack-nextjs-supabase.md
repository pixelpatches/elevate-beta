# 0002. Initial stack: Next.js + TypeScript + Supabase on Vercel

- **Status:** Superseded by [0003](0003-go-backend.md) (backend part). Frontend part carried forward into [0004](0004-frontend.md).
- **Date:** 2026-12-02 (recorded retroactively on 2026-12-13)
- **Deciders:** Valmé

## Context

Elevate is a free-tier web app for two people (Valmé and partner) to track bills and financial goals: bills over $400 split into even weekly targets, income manually allocated to targets, accounts own targets, balances derived, manual entry only, no bank sync. UX goals: ADHD-friendly, dark mode, playful + calm, motion and microinteractions, installable on phones. Budget: $0.

## Decision (as originally proposed)

- **Next.js + TypeScript** for UI *and* server logic (route handlers / server actions).
- **Tailwind CSS** for styling.
- **Supabase**: Postgres with Row Level Security (RLS), Auth, Realtime.
- **Framer Motion** for animation.
- **PWA** for install-to-home-screen.
- **Vercel** Hobby plan for hosting.
- Modular code in one GitHub repo.

## Why it was attractive

One language end to end, the smoothest Vercel path, and Supabase covering database, login and live sync for free.

## Why it was superseded

On 2026-12-13 Valmé chose **Go for the backend** (see 0003). The frontend choices (TypeScript, Tailwind, Motion, PWA) still stand and move to 0004.
