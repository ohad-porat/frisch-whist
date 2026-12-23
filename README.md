# Israeli Whist

[![CI](https://github.com/ohad-porat/frisch-whist/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ohad-porat/frisch-whist/actions/workflows/ci.yml)

A mobile card game for iOS and Android implementing **Israeli Whist**.

## About

Four players, each playing for themselves, bid in an auction for the right to name the trump suit. If everyone passes, the players exchange cards in a **frisch** and bid again. Then every player commits to taking an _exact_ number of tricks, with the twist that the declarations may never add up to 13, so at least one player is bound to miss. Players gain points for hitting their contract exactly and lose points for missing it.

The goal is a polished mobile app with bots at four levels, from rule-based Easy to a Monte Carlo Expert, built on a pure, fully tested rules engine.

- Full rules: [`docs/RULES.md`](docs/RULES.md), the authoritative spec for the engine.
- Roadmap: [`docs/PLAN.md`](docs/PLAN.md).

## Repo layout

```
packages/engine   # rules, state machine, scoring, bots: no React, no platform deps
packages/sim      # CLI: run thousands of bot-vs-bot games, print stats / transcripts
apps/mobile       # Expo app: UI only, all game logic comes from engine
apps/server       # (planned) online play, reusing the engine as-is
docs/             # rules spec and work plan
```

## Tech stack

- **Language:** TypeScript (strict), in a pnpm workspaces monorepo
- **Tests:** Vitest, with fast-check for property-based tests; Jest and React Native Testing Library for app components; Maestro for an end-to-end game on a device
- **Quality:** ESLint (typescript-eslint, type-aware rules), Prettier
- **CI:** GitHub Actions: typecheck, lint and test on every PR, plus an end-to-end game in an Android emulator when the app or engine changes
- **App:** Expo + React Native (in progress), with Reanimated and Gesture Handler for card animations (planned), and multi-language support with full RTL

## Getting started

Requirements: Node.js 22.12 or newer (see [`.nvmrc`](.nvmrc)) and [corepack](https://nodejs.org/api/corepack.html). The repo pins its pnpm version in `package.json`, and corepack picks it up automatically.

```bash
corepack enable
pnpm install
```

| Command          | What it does                                    |
| ---------------- | ----------------------------------------------- |
| `pnpm typecheck` | Type-checks all packages (`tsc -b`)             |
| `pnpm lint`      | Runs ESLint and checks formatting with Prettier |
| `pnpm test`      | Runs the test suites of all packages            |
| `pnpm format`    | Formats all files with Prettier                 |
| `pnpm sim`       | Runs bot-vs-bot games and prints statistics     |
| `pnpm bench`     | Benchmarks the bot levels head to head          |

### Simulation

`pnpm sim` plays bot-vs-bot games and prints statistics: game length, frisch, redeal, cancel and Over rates, and per seat its bot level, final score, win rate, contracts made and zeros made. `--bots` picks the bot level for each seat (default: four random bots). Runs are deterministic: game `i` uses seed `S + i`, so the same command always prints the same numbers, and any game can be rerun from its seed.

```bash
pnpm sim --games 1000 --seed 42 --rounds 10 --pass-rate 0.5
```

To see a single game, print its transcript: every hand at each deal, the auction, frisches with the cards passed, declarations, each trick, and the scores. It ends with a replay check, which replays the game's record and confirms that it produces the same event log. With the same other options, `--transcript S` shows exactly game `S` of any stats run, which helps when looking into a seed the stats report lists.

```bash
pnpm sim --transcript 42 --rounds 1 --pass-rate 0.5
```

`--check` also checks every game: playing it must not throw, and its record must replay to the same event log. Failing games are listed by seed, each with the `--transcript` command that reruns it, and the command exits with code 1. `pnpm fuzz` runs two such checked runs of 1,000 games (uniform bots, and bots that pass 90% of the time, so most deals have frisches); CI runs it as the Fuzz job with fixed seeds, so the same commit always plays the same games.

```bash
pnpm fuzz
```

Run `pnpm sim --help` for all options. Random bots pick uniformly among legal actions, so in the auction they almost never pass; `--pass-rate` makes them pass more often, so frisches actually happen.

### Bot benchmark

`pnpm bench` plays each bot level against the one below it, seat-balanced (every seed in both seatings), and reports the score edge per game with a 95% interval. CI runs `pnpm bench --gate` as the Benchmark job, which fails if an edge drops below its minimum. The levels, results and how they were tuned are in [docs/BOTS.md](docs/BOTS.md).

```bash
pnpm bench
```

### Mobile app

The app lives in `apps/mobile` and uses the engine straight from its TypeScript source, as a workspace dependency bundled by Metro.

```bash
pnpm --filter @frisch-whist/mobile start
```

This starts the Expo dev server. Press `i` for the iOS simulator (needs Xcode), `a` for the Android emulator (needs Android Studio), `w` for a browser, or scan the QR code with Expo Go on a phone. Code changes reload in place.

`pnpm --filter @frisch-whist/mobile export` bundles the app for iOS, Android and web without a simulator; CI runs it as the App bundle job to catch bundling errors that typecheck cannot see.

The web build is a development aid only, for quick checks in a browser. iOS and Android are the supported platforms.

All text comes from translation files (English and Hebrew so far), and the layout direction follows the language. Expo Go ignores a runtime change of layout direction, so switching between Hebrew and English there changes the text but not the direction; see `docs/ARCHITECTURE.md`.

### Store builds

Store builds are made by [EAS Build](https://docs.expo.dev/build/introduction/) on Expo's servers, from the profiles in `apps/mobile/eas.json`. Only Android is released for now. Sign in once with `pnpm --filter @frisch-whist/mobile exec eas login`, then, from `apps/mobile`:

```bash
pnpm exec eas build --platform android --profile preview
```

```bash
pnpm exec eas build --platform android --profile production
```

- **preview:** a signed APK to install by hand on a phone, from the link EAS prints.
- **production:** an Android App Bundle (AAB) to upload to Google Play.

The version players see is `expo.version` in `app.json`. The build number (`versionCode`) is kept by EAS (`appVersionSource: remote`) and goes up by one on every production build. EAS made the upload key on the first build and keeps it; `pnpm exec eas credentials` shows it and downloads a backup. Google Play App Signing holds the key that signs the app on the store.

To send a beta build to testers:

1. Raise the patch number in `apps/mobile/app.json` and `apps/mobile/package.json` (0.9.0, 0.9.1, …) and merge.
2. Run the production build above from an up-to-date `main` and download the AAB from the link EAS prints.
3. In Play Console, create a release on the internal testing track, upload the AAB by hand and add release notes. Once it works on a real phone, promote the same release to the closed testing track.

A phone with the preview APK must uninstall it before installing from Google Play, because the two are signed with different keys; this deletes the saved game and settings.

### Crash reporting

Release builds from EAS report crashes and errors to [Sentry](https://sentry.io) (`src/crashReporting`): nothing else is sent, no analytics, sessions, tracing or screenshots, and no names or other personal details. Native crash reports carry a random installation ID that the SDK adds. The [privacy policy](https://ohad-porat.github.io/frisch-whist/privacy/) says what a report holds; it is `site/privacy/index.html`, published to GitHub Pages by `.github/workflows/pages.yml` on every change on `main`. Keep it and the Play data safety form up to date when what is sent changes. Sentry is off in development, in tests and in the CI builds, which have no DSN. The DSN is `EXPO_PUBLIC_SENTRY_DSN` in the EAS profiles. The Sentry plugin uploads source maps during each EAS build so stack traces point at the original code; it needs a Sentry auth token, kept as the EAS secret `SENTRY_AUTH_TOKEN` and never in the repo.

## Engine principles

- **Pure, functional core:** `applyAction(state, action) -> state` and `getLegalActions(state, player)`, with no hidden mutation.
- **Deterministic:** all randomness goes through a seeded RNG, so any game can be replayed from its seed and action log.
- **Information hiding:** players and bots only ever see a `PlayerView` with the information they are allowed to know.
- **Language-agnostic:** no user-facing strings. Errors and events are codes plus data, translated by the app.
- **Fast enough for simulation:** cards are integers 0–51 and hands are bitmasks, so bots can simulate thousands of games.
- **Configurable rules:** house rules live in a `RulesConfig` whose defaults match the spec.
