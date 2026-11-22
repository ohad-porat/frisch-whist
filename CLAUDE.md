# Israeli Whist — Project Context

A mobile card game (iOS + Android) implementing **Israeli Whist** as played in the IDF.
This is also a portfolio project: code quality, architecture, tests and docs matter as much as features.

## Communication

- **Reply to me in Hebrew.** I will usually write prompts in Hebrew.
- **Everything in the repo is in English:** code, identifiers, comments, commit messages, PR descriptions, README and docs.
- Before any non-trivial change, propose a short plan and wait for approval.
- Do not add new dependencies without asking first.
- When you make a design decision, explain it briefly (in Hebrew) so I can review it.

## Source of truth

- `docs/RULES.md` is the authoritative rules spec. If code and RULES.md disagree, stop and ask — do not guess.
- Every edge case in RULES.md must have a test. Tag it `// RULES.md edge case: <title>` and list it in `docs/EDGE_CASES.md`; `pnpm lint` checks both.

## Stack

- TypeScript (strict), pnpm workspaces monorepo
- Engine and tools: pure TypeScript, Vitest, fast-check (property-based tests)
- App: Expo + React Native (Reanimated + Gesture Handler for card animations), multi-language (starting with Hebrew + English, more later) with full RTL support; adding a language must not require code changes outside its translation file
- CI: GitHub Actions (lint, typecheck, test). Builds and store releases: EAS
- Later: Node server for online play, reusing the engine package as-is

## Repo layout

```
packages/engine   # rules, state machine, scoring, bots — no React, no platform deps
packages/sim      # CLI: run thousands of bot-vs-bot games, print stats / transcripts
apps/mobile       # Expo app (UI only; all game logic comes from engine)
apps/server       # (later) online play
docs/             # RULES.md, architecture notes
```

## Engine design principles

- **Pure, functional core:** `applyAction(state, action) -> state`, `getLegalActions(state, player)`. No hidden mutation.
- **Deterministic:** all randomness through a seeded RNG, so any game can be replayed from its seed + action log.
- **Information hiding:** `getPlayerView(state, player)` returns only what that player may see. Bots and (later) clients receive only a PlayerView. Bots must never read hidden cards.
- **Language-agnostic:** no user-facing strings in the engine. Errors and events use codes plus data; translation happens in the app.
- **Fast enough for simulation:** cards as integers 0–51 (`suit * 13 + rank`, suits ordered clubs < diamonds < hearts < spades, rank 0 = 2 … 12 = Ace), hands as bitmasks, cheap state cloning.
- **Event log:** every applied action emits events (used for animations, replays and future network sync).
- **Configurable rules:** a `RulesConfig` object; defaults match RULES.md. Never hardcode a house-rule value outside the config.
- **Seating:** players 0–3. "Next player" always means the player to the right.

## Bots

Four levels. All bots act only on a PlayerView.

- **Easy:** rule-based hand evaluation, no card memory.
- **Medium:** tracks played cards and voids, plays toward its exact contract, hand-written heuristics (e.g. attack a zero bid in an Under round).
- **Hard:** determinized Monte Carlo — sample hidden-card distributions consistent with known info, simulate, pick the best move on average.
- **Expert:** Hard + sampling biased by other players' bids, evaluation by relative score (not just own score), tunable risk tolerance. Tactics like the zero-bid "chaos" play should emerge from the evaluation, not be hand-coded.
- Search must run off the UI thread and be time-bounded.

## Roadmap

`docs/PLAN.md` holds the phases, tickets and their status. Read it at the start of a session to see what is next, and tick tickets off there when they are done.

## Working agreement

- Small, focused changes; one concern per commit. Conventional commit messages.
- Write or update tests with every engine change; run typecheck + tests before saying a task is done.
- Prefer clarity over cleverness, except in measured hot paths used by bot search.
- Never commit or push without my explicit approval.
- Work on a feature branch per ticket in `docs/PLAN.md` and open a PR; never commit directly to main.
