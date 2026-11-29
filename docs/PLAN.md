# Work Plan

The project roadmap, broken into phases and tickets. This file is the single source of truth for what is done and what is next.

## How to use this file

- Each **ticket** is sized for one PR on its own branch. IDs (`E-05`) are stable; reference them in branch names and PR titles (e.g. `feat/E-05-auction`).
- Tick the box (`[x]`) in the same PR that completes the ticket.
- **Done** means: code + tests merged, `pnpm typecheck`, `pnpm lint` and `pnpm test` pass, and docs updated if behavior changed.
- Phases 1–3 are planned in detail. Phases 4–8 are outlines, to be broken into tickets when we get there.
- New dependencies listed here are proposals; each still needs approval before it is added.

---

## Phase 1 — Repo setup

- [x] **S-01 Workspace skeleton**
      pnpm workspaces, root `package.json` scripts (`typecheck`, `lint`, `test`), `.nvmrc`/`engines` for Node, empty `packages/engine` and `packages/sim`.
      Done: `pnpm install` and `pnpm typecheck` succeed on a clean clone.
- [x] **S-02 TypeScript config**
      Shared `tsconfig.base.json` with `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`; per-package configs extending it; project references.
- [x] **S-03 Lint and format**
      ESLint (typescript-eslint, flat config) + Prettier. Rule against importing platform/React code into `engine`.
- [x] **S-04 Test setup**
      Vitest + fast-check in `engine`, one trivial unit test and one property test to prove the setup.
- [x] **S-05 CI**
      GitHub Actions on PRs and `main`: install (cached), typecheck, lint, test.
      Done: a PR shows green checks.
- [x] **S-06 README stub**
      Project description, repo layout, how to run checks. Full architecture docs come in Phase 7.

Proposed dev dependencies: `typescript`, `vitest`, `fast-check`, `eslint`, `typescript-eslint`, `prettier`.

## Phase 2 — Engine

All rules follow `docs/RULES.md`. Every edge case listed there gets a test, listed in `docs/EDGE_CASES.md`.

- [x] **E-01 Cards**
      Card as integer 0–51 (`suit * 13 + rank`), suit/rank helpers, hand bitmask operations (add, remove, has, count, iterate, by suit), parse/format for tests (`"AS"`, `"10H"`).
- [x] **E-02 Seeded RNG and dealing**
      Small deterministic PRNG, Fisher–Yates shuffle, deal 13 cards to each player. Same seed → same deal.
- [x] **E-03 Configs**
      `RulesConfig` (house rules, defaults per RULES.md) and `GameConfig` (end-of-game mode and value) with validation: custom rounds 1–20, custom target 50–500, whole numbers only.
- [x] **E-04 Core types**
      Game state, phases (`auction`, `frisch`, `declaration`, `play`, `gameOver`), actions, events. `createGame(config, seed)`, `applyAction`, `getLegalActions` signatures; seating helpers (`nextPlayer` = to the right).
      No separate round-end phase: the last trick scores the round and moves straight to the next deal or `gameOver`; the app shows the round summary from events.
      The engine is language-agnostic: no user-facing strings. Errors and events carry codes and data; the app translates them.
- [x] **E-05 Auction**
      Bid ordering (number, then strain from No Trump up to Spades), minimum bid and its increase setting, pass is final, end of auction, opening bidder setting. All-pass starts a frisch, or after the last allowed frisch (3 or 2) the same dealer redeals. Edge cases: first three pass, 13 Spades.
- [x] **E-06 Frisch**
      Simultaneous selection of exactly 3 cards (order-independent), directions (right / left / rotating right-across-left), passing the cards and restarting the auction.
- [x] **E-07 Declarations**
      Order from the auction winner's right, winner fixed at their bid, last-declarer restriction, Over/Under. Edge cases: others total 13 / exceed 13.
- [x] **E-08 Trick play**
      Legal cards (follow suit), any lead including trump, trick winner with trump / No Trump, next leader, 13 tricks.
- [x] **E-09 Scoring and round end**
      Contract scoring, zero scoring (Under/Over, failed with no cap), cancelled-round setting, dealer rotation and round counter.
- [x] **E-10 End of game**
      Fixed rounds and target score, multiple winners on ties.
- [x] **E-11 PlayerView**
      `getPlayerView(state, player)`: own hand, public info only, cards the player passed in a frisch. Test that no hidden card leaks.
- [x] **E-12 Event log and replay**
      Every action emits events; replaying seed + action log reproduces the same state.
- [x] **E-13 Property tests**
      Invariants under random legal play: 52 cards conserved, hand sizes, 13 tricks, declarations never total 13, illegal actions rejected.
- [x] **E-14 RULES.md edge-case audit**
      Checklist mapping every edge case in RULES.md to its test.

## Phase 3 — Simulation CLI

- [x] **M-01 Bot interface and random bot**
      `Bot` interface that receives only a `PlayerView`; random bot choosing uniformly from legal actions.
- [x] **M-02 Sim runner**
      `sim --games N --seed S`: run bot-vs-bot games, print stats (avg score, frisch rate, cancel rate, game length).
      Safety cap on consecutive redeals/cancelled rounds (sim only, not a rule); report when hit.
      Also a cap on total rounds: random bots mostly lose points, so a target-score game may never end.
- [x] **M-03 Transcripts**
      Print a readable transcript of one game from its seed; replay check against the event log.
- [x] **M-04 Fuzz in CI**
      Small sim run (e.g. 1,000 games) as part of CI to catch engine crashes.
      Done as `pnpm sim --check` (crash + replay check per game) and `pnpm fuzz`
      (2 × 1,000 games, uniform and 90% pass rate), run by the Fuzz CI job.

## Phase 4 — Easy and Medium bots (outline)

- Easy: rule-based hand evaluation for bidding, declaring and play; no memory.
- Medium: tracks played cards and voids, plays toward its exact contract, zero-bid attack heuristics.
- Benchmark both against random and each other in `sim`.

## Phase 5 — Mobile app (outline)

- Expo app shell, navigation.
- Multi-language support, starting with Hebrew and English:
  - All UI text comes from per-language translation files; no hardcoded strings in components.
  - Adding a language means adding one translation file and registering it, with no code changes elsewhere.
  - Layout direction (RTL/LTR) follows the active language, so any future RTL or LTR language works.
  - Language picker in settings; default from the device language, falling back to English.
  - Check (lint or test) that every language has every translation key.
- Game setup screen (end-of-game mode, house rules, bot levels).
- Table and hand UI, card animations (Reanimated + Gesture Handler).
- Auction, frisch selection, declaration UI; scoreboard; round summary.
- Bots run off the UI thread.

## Phase 6 — Hard and Expert bots (outline)

- Hard: determinized Monte Carlo, time-bounded.
- Expert: bid-biased sampling, relative-score evaluation, risk tolerance.
- Calibrate with `sim`.

## Phase 7 — Polish and release (outline)

- EAS builds, store listings, README with architecture docs.

## Phase 8 — Online play (outline)

- Node server reusing `engine`, private rooms first.
