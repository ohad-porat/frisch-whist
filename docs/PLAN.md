# Work Plan

The project roadmap, broken into phases and tickets. This file is the single source of truth for what is done and what is next.

## How to use this file

- Each **ticket** is sized for one PR on its own branch. IDs (`E-05`) are stable; reference them in branch names and PR titles (e.g. `feat/E-05-auction`).
- Tick the box (`[x]`) in the same PR that completes the ticket.
- **Done** means: code + tests merged, `pnpm typecheck`, `pnpm lint` and `pnpm test` pass, and docs updated if behavior changed.
- Phases 1–7 are planned in detail. Phase 8 is an outline, to be broken into tickets when we get there.
- New dependencies (here or implied by a ticket) are proposals; each still needs approval before it is added.

## App version

The app's version is `expo.version` in `apps/mobile/app.json` (shown on About and, later, in the stores), kept equal to `version` in `apps/mobile/package.json` by a test. Until the first store release it stays below 1.0.0:

- The minor number goes up at each milestone a player can see: **0.5.0** once the mobile app (Phase 5) was complete, **0.6.0** once the design refresh (A-27) was complete, **0.9.x** for the beta builds (R-07).
- The patch number goes up for a fix to a build someone already has.
- **1.0.0** is the first store release (R-10); after it, the usual semantic versioning.

Store build numbers (`versionCode`, `buildNumber`) are separate and set up in R-02.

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
      Project description, repo layout, how to run checks. Full architecture docs come in Phase 6 (R-09).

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

## Phase 4 — Easy and Medium bots

Bots live in `packages/engine/src/bots` and act only on a `PlayerView` (plus public events, see B-05). Every bot is deterministic given its seed.

- [x] **B-01 Bot harness**
      Bots get their randomness from a seeded RNG passed in at creation, so a game with bots replays exactly from its seed and action log.
      `sim --bots easy,medium,random,random` assigns a bot level per seat; stats are reported per seat (average score, win rate, contracts made, zeros made).
      Done as `createBot(level, seed)` with the `BOT_LEVELS` registry (`random` for now; each later bot ticket adds its level) and `--bots`.
- [x] **B-02 Hand evaluation**
      Shared helpers that estimate the tricks a hand can take in each strain (high cards, length, voids, trump count), used for bidding and declaring.
      Done: unit tests on hand-picked hands with known expected estimates.
      Done as `estimateTricks(hand, strain)` and `bestStrain(hand)`; tunable weights in `EVALUATION_WEIGHTS`, to be tuned in B-17.
- [x] **B-03 Easy bot: auction and frisch**
      Bids the best strain from the hand evaluation when it beats the current bid, otherwise passes. Frisch: passes its 3 least useful cards.
      Done as `createEasyBot` (level `easy`): always the cheapest legal bid in its best strain, up to its rounded estimate; frisch drops one card at a time, the one whose loss lowers its best estimate least. Declarations and play are random until B-04.
- [x] **B-04 Easy bot: declarations and play**
      Declares its estimated tricks, respecting the last-declarer restriction. Plays with simple rules from its own hand, the current trick and its tricks still needed (win cheaply when it needs tricks, shed high cards when it does not). No memory of earlier tricks.
      Done: declares the legal value nearest its unrounded estimate in the contract's strain (lower on a tie). In play, while short of its contract it leads an ace or low from its longest side suit and wins with its cheapest winning card; otherwise it leads low and plays its highest card that does not win the trick so far. The random fallback is gone. In 4× Easy games, Easy makes about 45% of its contracts and about 84% of its zeros.
- [x] **B-05 Card tracking**
      `PlayerView` has no trick history, so bots need the public event stream: add an optional way for a bot to observe public events (only events every player sees), and decide it in this ticket.
      A tracker built from that stream: cards played, known voids per player, cards this player passed and received in a frisch, cards still unseen per suit.
      Done: tests, including one that the tracker only ever sees public information.
      Done as an optional `Bot.observe(event)` that callers feed through `broadcastEvents` (sim and test bot loops), and a functional `CardTracker` (`createCardTracker`, `trackEvent`) holding only public facts: cards played per player and known voids. Queries that need private knowledge take the bot's own `PlayerView`: `unseenCards`, `unseenInSuit`, and `knownCards` (the cards it passed in the deal's last frisch, until played).
- [x] **B-06 Medium bot: play to the exact contract**
      Uses the tracker to take exactly the tricks it declared: counts sure winners, ducks when it is already at its contract, takes tricks when short.
      Done as `createMediumBot` (level `medium`), with Easy's auction and frisch (and, until B-07, declaration). Each legal card is a sure win, a sure loss or a maybe (someone still to play might beat it, by a higher card or a ruff from a known void; cards it passed in the last frisch are placed). Short of its contract it cashes its cheapest sure win and ducks when its masters already cover what it needs; at its contract it sheds sure losses and leads the card most likely to lose. Over 400 games each way (`medium,easy,medium,easy` and the reverse) Medium wins about 30% per seat against about 20% for Easy.
- [x] **B-07 Medium bot: zeros and declaring**
      Over/Under-aware declaring. Zero-bid heuristics: protect its own zero (shed high cards early), attack an opponent's zero in an Under round (lead suits where the zero player is likely forced to win).
      Done as `chooseMediumDeclaration`: the legal value with the best expected score (the engine's `contractScore` over a spread of trick counts), with the round type predicted from the declarations so far and the estimate shaded down when the round looks Over; zeros come out of the scoring, not a hand-written rule. Weights in `MEDIUM_DECLARING`, set by head-to-head runs. Once at its contract it sheds the losing card most likely to win later, and in an Under round leads into an opponent's live zero (a suit the zero player must follow, low). Over 400 games each way Medium wins about 35% per seat against about 14% for Easy (from about 31% and 20%), and makes about 51% of its contracts (from 45%); the play changes alone measured neutral.
- [x] **B-08 Benchmark**
      `sim` tournament comparing random, Easy and Medium; results and how to reproduce them in `docs/BOTS.md`.
      Done: Medium beats Easy and Easy beats random by a stated margin over a fixed seed range, checked by a small CI run so a regression fails the build.
      Done as `pnpm bench`: each matchup in `BENCHMARK_MATCHUPS` plays every seed in both seatings (A,B,A,B and B,A,B,A) and reports the per-game score edge with a 95% interval and win rates. Over seeds 1–500, Easy beats random by about 769 points per game and Medium beats Easy by about 40. The **Benchmark** CI job runs `pnpm bench --gate`, which fails below a minimum edge of +300 and +20 (about half the measured edge). `docs/BOTS.md` describes every level, the weights and the results.
- [x] **B-17 Easy and Medium tuning**
      Tune `EVALUATION_WEIGHTS` (hand-set in B-02) and the auction, measured with `pnpm bench`. Known weakness: in Under rounds the auction winner takes about 1.1 tricks more than its bid (its contract is made only about 25% of the time), because both bots win the auction with a bid cheaper than their estimate.
      Done: changes kept only on a clear benchmark gain; new results and minimum edges in `docs/BOTS.md`.
      Done: the shared auction bids its target (estimate plus `bidAdjust`, 0.25) straight away instead of the cheapest legal bid. In `EVALUATION_WEIGHTS`, a card with two or more higher cards out is worth nothing, and long trumps are worth a full trick. All weights can be injected (`EASY_TUNING`, `MEDIUM_TUNING`) for A/B runs. Against their pre-B-17 versions, Medium gains about +52 points per game and Easy about +26. The Under auction winner now makes about 40% of its contracts. Benchmark minimums are unchanged.

## Phase 5 — Mobile app

The app is UI only: all game logic comes from `engine`. Multi-language rules:

- All UI text comes from per-language translation files; no hardcoded strings in components.
- Adding a language means adding one translation file and registering it, with no code changes elsewhere.
- Layout direction (RTL/LTR) follows the active language, so any future RTL or LTR language works.
- Language picker in settings; default from the device language, falling back to English.
- Seating is physical, not textual: "next player" is to the right in every language, and RTL must not mirror the table.

Tickets:

- [x] **A-01 Expo app skeleton**
      `apps/mobile` with Expo (current SDK), TypeScript strict on the shared base config, `engine` as a workspace dependency resolved by Metro. Typecheck and lint in CI.
      Done: a placeholder screen that imports from `engine` runs in the iOS simulator and the Android emulator.
- [x] **A-02 Bot worker spike**
      Find how to run a bot off the UI thread in Expo with a time budget, and measure the cost of passing a `PlayerView` across. Write the decision and its trade-offs in `docs/ARCHITECTURE.md`.
      Done early on purpose: the answer shapes the Hard and Expert bots (Phase 7).
- [x] **A-03 i18n foundation**
      Translation files with typed keys, language registry, device-language default with English fallback, RTL/LTR switch (including any app restart it needs).
      Done: a test fails if any language is missing a key; Hebrew and English placeholder screens render in the right direction.
- [x] **A-04 Engine code translations**
      A translation for every engine error code and event code, in every language.
      Done: a test that fails when the engine adds a code without a translation.
- [x] **A-05 Game session controller**
      App-side TypeScript layer (no React): holds the `GameState`, applies human actions, asks bots for moves through the `BotRunner`, exposes the human's `PlayerView` and an event queue for animations.
      Done: unit tests play full games through the controller.
- [x] **A-06 Navigation and theme**
      Screens: home, new game, game, settings, rules, about. Shared theme (colors, spacing, typography), light and dark.
      Done: React Navigation native stack with typed routes; light and dark palettes checked for WCAG AA contrast; the language picker moved to settings; new game and game are placeholders until A-08 and A-10.
- [x] **A-07 Settings and persistence**
      Language, sound, animation speed, last-used game setup; saved on the device.
      Done: versioned settings in one AsyncStorage key, each field validated on load (the game setup through the engine's `createGameConfig`); appearance (device, light, dark) and animation speed on the settings screen; sound is stored but hidden until Phase 6; A-08 reads and writes the last game setup.
- [x] **A-08 Game setup screen**
      End-of-game mode and value, house rules (`RulesConfig`), bot level per seat. Validation comes from `engine`, not from the UI.
      Done: game length from the engine's presets or a custom number, easy or medium per seat (with "all opponents"), house rules moved to the general settings (they describe how a group plays, not one game), with a summary and a link on the setup screen; `createGameConfig` validates and its errors show by the field; starts from the last setup and saves it on start; the human is always seat 0; the first game defaults to 10 rounds with medium bots.
- [x] **A-09 Card assets**
      Card faces and back, our own design or a license that allows store distribution; readable at small sizes.
      Done: faces are Dmitry Fomin's "English pattern" SVGs (CC0, every file's licence checked, credited on the About screen), optimised with SVGO and drawn with `react-native-svg`, each parsed once; the back is our own diamond lattice in red or blue, chosen in settings; a disabled (greyed) state, a dark-mode shade, screen-reader labels; a development-only gallery measures drawing time.
- [x] **A-10 Table layout**
      Four seats with the human at the bottom, current player indicator, each seat's bid, declaration and tricks won, the trick in the middle. Fits small phones and tablets.
      Done: the game screen runs a session through a `TableFeed` and `useSyncExternalStore`; seats sit physically (the next player on the right) and never flip with the language; each panel shows name, dealer and contract badges, the phase status (latest call, frisch choice, declaration, tricks against the declaration), score and cards left; the player the game waits for is outlined; the centre shows the trump and, once all have declared, Over or Under by how much; the trick is a cross with each card on its player's side; sizes come from the screen width (hand cards 56 pt on a small phone, up to 100 pt on a tablet); a development-only bots-only game shows every phase.
- [x] **A-11 Hand and card play**
      Hand fan, legal cards highlighted, tap or drag to play (Gesture Handler). Deal, play and trick-collect animations (Reanimated), driven by engine events.
      Decided (A-09 review): a first tap raises the card (tapping another moves the choice), a second tap on the raised card plays it, dragging a card up plays it at once, and a tap outside the hand clears the choice. The raise alone shows the choice; the card gets no outline.
      Done: tap, tap-again and drag-up play as decided, legal cards only, the rest greyed out on the human's turn; deal, card and trick-collect animations driven by events the feed holds until shown, scaled by the speed setting and off under reduced motion. The hand stays a straight row (a fan would shrink the corner indexes). Until A-12 to A-14, a stand-in easy bot makes the human's auction, frisch and declaration moves (`standIn.ts`); each of those tickets removes its phase.
- [x] **A-12 Auction UI**
      Bid picker (number × strain) showing only legal bids, pass, bid history. Remove "auction" from `STAND_IN_PHASES` (A-11).
      Done: a row of numbers and a row of strains, only legal choices open, the lowest legal bid chosen to start; the bid is sent only from a Bid button that names it. The picker takes the middle row while the human bids (no room for both on a small phone), with the auction's calls in order above it. The centre line shows the bid to beat, or the minimum before any bid. The stand-in now covers only the frisch and declarations.
- [x] **A-13 Frisch UI**
      Select exactly 3 cards, confirm, show the cards received. Remove "frisch" from `STAND_IN_PHASES` (A-11).
      Done: cards are raised and lowered by tapping them in the hand, up to 3 (a fourth tap does nothing until one is lowered); a panel in the middle row names the frisch and its direction, counts the chosen cards and passes them. The cards received get a highlight frame in the hand through the auction that follows, and the bid picker lists them ("From the left: Q♣ 10♣ 6♦"). The stand-in now covers only declarations.
- [x] **A-14 Declaration UI**
      Number picker with illegal values disabled (last declarer), running total, Over/Under indicator. Remove the last stand-in phase and delete `standIn.ts` (A-11).
      Done: a panel in the middle row with the trump, the declarations so far and their total, and 0–13 in two rows; the value that would make 13 is greyed out for the last declarer. Nothing is chosen at first. One status line under the numbers names the forbidden value, then what the choice leads to (the running total, or the final total and Over or Under), so the panel keeps its height on a small phone. The auction winner declares nothing: their bid is their declaration. The stand-in is gone: every move of the human now comes from the screen.
- [x] **A-15 Scoreboard, round summary and game over**
      Built from events: per-round results, totals, winners (including ties).
      Done: the app keeps each round's contract, declarations, tricks and score changes from the engine's events (`roundHistory.ts`). At the end of a round the table stops on a summary in the middle row (tricks out of declared, the change and the total per player, made contracts highlighted, a cancelled round explained) until the human continues; in a bots-only game it continues by itself. The game over panel names the winners (ties included), lists the standings and offers a new game, the scoreboard and home. The scoreboard opens from the round line or the game over panel: a row per round, a column per player, the totals at the bottom. Negative scores now show the minus in front in Hebrew too.
- [x] **A-20 Motion pass**
      One motion language for the whole table, on top of the event queue from A-11: shared durations and easings in `tableTimings`, then animate what still jumps: frisch cards flying to the receiver and in from the giver (the feed holds `frischCompleted`), the bid picker and frisch panel coming in and out, calls and declarations appearing in the seat panels, the turn highlight and received-card frame moving between players, and score changes at the end of a round. Every motion follows the speed setting and is off under reduced motion; check the overall pace on a device. Numbered A-20 to keep the other tickets' numbers; done after A-15, when every screen exists.
      Done: every duration is in `tableTimings`, with one easing (`motion.ts`). A frisch is held like the other animations: the human's 3 cards fly off towards their receiver, the received ones come in from their giver with their frame, and the other players' cards cross the table face down from seat to seat. Panels in the middle row fade in and out; calls, the turn outline and the received-card frame fade; at the end of a round the summary rows come in one by one and the seat scores count to their new totals. The table now keeps showing an ended round (its last trick, trump and round number, empty hands, the old scores) until its summary, although the engine has already dealt the next one. Pace checked on a phone.
- [x] **A-16 Save and resume**
      Persist seed + action log after every action and rebuild the game by replay, so a killed app resumes where it was.
      Done: a game with a human is saved after every move (setup, seed and actions, with a format version) and cleared when it ends. The home screen offers "Continue game" while one is saved; starting a new game over it asks first. Resuming replays the actions through the engine, feeds every replayed event to the bots so their memory is whole, and shows the table as it was, without animating the past. A save that no longer replays is dropped.
- [x] **A-17 App tests**
      Component tests for the game screens and an end-to-end smoke test that plays a full game against bots on a simulator, in CI.
      Done: component tests run in Jest (jest-expo, React Native Testing Library) on table states built from real engine games: auction, frisch, declarations, play (tapping cards through the hand's gesture), round summary and game over, in English and Hebrew, plus the home and new-game screens. A Maestro flow plays a one-round game from the home screen to game over; CI runs it on a release build in an Android emulator when the app or the engine changes, and it runs locally on the iOS simulator through Expo Go. The app now has its ID, `com.frischwhist.app`.
- [x] **A-18 Accessibility**
      Screen-reader labels for cards and controls, font scaling, optional four-color deck.
      Done: each hand card is one screen-reader button over its visible part; a double tap plays it, or picks it in a frisch. The other players' moves, tricks, frisches, round results and the human's turn are announced as the table shows them, only with a screen reader on. Seats and the trick each read as one sentence. Text follows the device's size, capped at 1.4× on the table. A four-colour deck setting (diamonds blue, clubs green) recolours number cards whole and court cards in their corners, and the bid picker's suits follow it. VoiceOver and TalkBack still to be tried by hand on devices.
- [x] **A-19 Native build check**
      Checks that Expo Go cannot cover, in a development build on iOS and on Android: the app runs in the Android emulator (left open from A-01), and switching between Hebrew and English flips the layout direction after the reload (left open from A-03; Expo Go ignores a runtime direction change).
      Done: both checked on iOS and Android, with screenshots in the PR.
      Done: iOS in a debug build on the simulator (local), Android in the CI release build in the emulator, which is stricter than a development build. A new Maestro flow (`language-direction.yaml`) checks the flip and that it survives a restart, in CI on every app change, and keeps its screenshots as an artifact. No config change was needed. The full smoke game also passes on the iOS native build.
- [x] **A-21 Player names**
      Name the opponents from a bank of fun names, and let the player edit every name in game setup; every new game draws fresh names, and they stay the same for the whole game. The bank is data in its own module (`src/names/`, a list per language), read only through one function (`pickNames`), so it can move to a server lookup later. English and Hebrew both get a bank; a language without one falls back to numbered names from its translation file ("Player 2"), so adding a language still needs only that file. Names are app data, not engine data. Check that logs and screen-reader labels still make each player's seat clear. Done last in this phase; until then the seats keep their place names (You, Right, Across, Left). Add the names to the game saved by A-16, so a resumed game keeps them.
      Done: `src/names/` holds a bank of 30 names per language and `pickNames`. The setup screen shows a name field per opponent, filled from the bank, and a "New names" button that draws three new ones; a field left empty gets a spare name. Names are part of `GameSetup`, so they stay for the game and in a resumed one; the setup screen does not reuse the last game's names. The human stays "You". The table, scoreboard, summaries, event log and announcements name opponents by name; a seat's screen-reader label adds where it sits. Hebrew sentences about another player are now worded without grammatical gender, since a name does not say which form fits. Games saved before names existed resume with each seat's place name.

### Design refresh

A tighter "card room" look: warm page colours with brass, a felt table that is the same in light and dark mode, Inter and Heebo, and restyled home, table, bidding and scoreboard screens. The design is a Claude design canvas (screens, app icon, fonts and colours): https://claude.ai/artifact/F1U4hRxdRqh68rWK1ievut. Screens it does not show (new game, settings, rules, about, frisch, declarations, round summary, game over) only take the new tokens. The card faces stay the English pattern SVGs (A-09), and the trick stays a cross with each card on its player's side (A-10); the design's simple cards and stacked trick are stand-ins. The app icon and splash are R-04.

- [x] **A-22 Design tokens**
      The design's palette in `theme/tokens.ts`: page colours for light and dark; felt, brass trim, gold tags, card face and card red shared by both modes; positive and negative scores, dividers, the player initial badge. The brass of the main button fails AA as text on the light page, so fill colours and text colours become separate tokens, and `TEXT_PAIRS` (and its test) cover the new pairs, felt ones included. Radii (panels 10, buttons 6, cards 6), the type scale (title 42/800, headings 22–24/700, body 15–17 at 1.45, main button 18 bold) and a small uppercase tag style. Colours written in components (`SeatPanel`, `TablePanel`) move to tokens.
      Done: page colours per mode and the table colours shared by both (`TABLE_COLORS`) in one `Palette`; `primary` became `accent` (a fill) and `link` (brass dark enough for text, `#7A5A1E` on the light page, the one colour not taken from the design). Text pairs are checked at 4.5:1, felt ones on its middle and rim, and the leader's highlight at 3:1 as large text only (`LARGE_TEXT_PAIRS`). Radii are named by use (`button` 6, `panel` 10, `pill`); the type scale follows the design, with a new `tag` style. The scoreboard's title is now a heading, and its made contracts use `positive`. Deck colours (`suitColors`, `CardBack`, the white bid picker buttons) stay with the cards, not the theme: like a printed deck, they match the faces in both modes (A-09).
- [x] **A-23 Fonts**
      Inter for English and numbers, Heebo for Hebrew, bundled with the app (font files in the repo with their OFL licence, loaded with `expo-font`), credited on the About screen. React Native has no font fallback list, so the font follows the language, and a player name with Hebrew letters uses Heebo in any language; one helper decides.
      Done: Inter and Heebo in four weights each (400, 600, 700, 800: the ones the type scale uses), the static files Google Fonts publishes, in `assets/fonts` with their OFL licences and a `CREDITS.md`, credited on About. `FontsProvider` loads them with `expo-font` and holds the splash until they are ready; if loading fails, text keeps the system font. Each language names its script in the registry; `useFont` picks the family for a text's script and weight (any Hebrew letter means Heebo), used by `AppText`, `TableText`, the buttons and the text field. Every text style now names its weight.
- [x] **A-24 Home screen**
      The character from the app icon above the title, the main button 68 high, New game 56, and Rules, Settings and About in one row. Continue game gets a second line with the round and the human's place and points ("Round 7 of 10 · 2nd · 84 pts", ties shared).
      Done: the summary is not stored but worked out from the game, by the replay that checks a save when the app starts and from the session's view after every move, so the save format is unchanged (`SavedGameSummary`, `savedGameText`). A game to a target score names only the round. `brand:generate` also writes the mascot's markup to `src/brand/mascot.generated.ts`, drawn by `Mascot` with `react-native-svg`, hidden from screen readers and smaller on a short screen (at most 30% of its height). `AppButton` gained `size` (regular 44, medium 52, large 56) and `subtitle` (68 high).
- [x] **A-25a Felt and seat panels**
      The felt as a radial blend of three greens with a brass edge (drawn with `react-native-svg`). Seat panels of a fixed size with a fixed-height badge area (contract as a gold pill, dealer as a tag, the call during the auction), tricks taken out of declared, score and cards left, a brass border that turns gold on the player's turn. A bot's "Thinking…" is left to the screen reader: the gold border already shows whose turn it is.
      Done: an opponent with no name is "Player 1", "Player 2"… (numbered among the unnamed only, in play order from the viewer; `tableNames`). Changed from the design after review: no initial badge (the name is right below it, and two names may share a letter), the contract pill says only "Contract" (its tricks are on the tricks line, its trump in the centre; it shows who holds it), and every pill has one size, differing only in colour. A bid pill is short ("Bid 6♠").
- [x] **A-25b Table centre and viewer's bar**
      The viewer's bar with "Your turn · follow ♠" (or "lead"). A trump chip and the Over/Under line in the centre. The hand stays as it is: cards that cannot be played are dimmed, not lowered as in the design, and a chosen card is raised.
      Done: once trump is set the centre shows it as a chip, with Over or Under below once everyone declared; the auction, frisch and round-end lines stay plain text. The viewer's bar has "You" with the dealer and contract pills, then the tricks and score, and a gold turn pill on their turn: "lead", "follow ♠" when they hold the suit led, else just "Your turn" (`turnHint`, `turnPillText`).
- [x] **A-26 Bidding layout**
      During the auction the three opponents sit in one row at the top with Passed, Bid and Waiting pills, and the bid picker is a raised sheet in page colours: the bid to beat, a row of numbers, a row of strains (low to high, illegal ones dimmed), Pass and a Bid button that names the bid.
      Done: the row stays for the whole auction and the declaration, so the table changes once, when play starts, rather than on each of the human's turns; the sheets take the place of the viewer's bar, and the middle shows the highest bid or the trump while others choose. The numbers come in rows of five. The picker's history line is gone: the pills show every call. The declaration is a sheet too, with Declared pills (the contractor's in gold) and only the total so far under its title. A seat yet to call or declare has the new `waiting` status. Also: a wider gap between "You" and its pills in the viewer's bar.
- [x] **A-27 Scoreboard**
      A standings card (place, initial badge, name, total, the leader highlighted) above the table of rounds; each cell shows the round score in the positive or negative colour and tricks taken out of declared; initial badges head the columns.
      Done: changed from the design: no initial badges (as on the table, A-25a). The standings share a place on equal scores (1, 1, 3). The scoreboard closes with a back arrow in its header, beside the round line, instead of a button at the bottom.

## Phase 6 — Polish and release

First store release with Easy and Medium bots. Hard and Expert bots follow in an update (Phase 7).
Start R-01 during Phase 5: store accounts take time, and a new personal Google Play account may need a closed test (currently 12 testers for 14 days, to be verified) before production.

- [ ] **R-01 Store accounts and app identity**
      App name, bundle ID / package name, Apple Developer and Google Play accounts (owner action), current store requirements checked and noted here.
- [ ] **R-02 EAS setup**
      `eas.json` profiles (development, preview, production), version and build numbers, secrets, documented build commands.
- [ ] **R-03 Crash reporting**
      Crash and error reporting in release builds, no analytics and no personal data. Source maps uploaded so stack traces are readable.
- [x] **R-04 Branding**
      App icon, Android adaptive icon, splash screen, localized app name.
      Decided: the icon comes from the design canvas (see Design refresh in Phase 5); its SVG is kept in the repo as the source, and a script makes every PNG from it. The app is named Frisch Whist in English and פריש וויסט in Hebrew; the game itself is still called Israeli Whist in the docs.
      Done: `assets/brand/icon.svg` and `mascot.svg` are the sources, and `brand:generate` makes the iOS icon (no alpha channel), the Android adaptive layers (the character inside the safe zone, a monochrome layer for themed icons), the splash image and the favicon. The splash uses `expo-splash-screen` on the light or dark page colour. The name under the icon follows the device language through `locales` in `app.json`, checked against `app.title` by a test.
- [ ] **R-05 Polish**
      Sounds and haptics (with off switches), animation speed, a short first-game walkthrough or rules screen.
- [ ] **R-06 Privacy policy and store compliance**
      Privacy policy at a public URL (covering crash reports only), App Store privacy labels, Google Play data safety form, age ratings.
- [ ] **R-07 Beta testing**
      TestFlight and Google Play closed testing; fix what testers find.
- [ ] **R-08 Store listings**
      Hebrew and English descriptions, screenshots for the required device sizes, Google Play feature graphic.
- [ ] **R-09 Architecture docs**
      Full README and `docs/ARCHITECTURE.md`: engine design, information hiding, bots, app layers, with diagrams.
- [ ] **R-10 Release**
      Release checklist in `docs/RELEASE.md`, changelog, version tag, submission to both stores.

## Phase 7 — Hard and Expert bots

Shipped as an app update. Search runs through the `BotRunner` from A-02 (time-sliced on the JS thread, see `docs/ARCHITECTURE.md`) and is time-bounded.

- [ ] **B-09 Determinization sampler**
      Sample full deals of the hidden cards consistent with what the bot knows (its hand, played cards, voids, frisch cards it passed and received).
      Done: property tests that every sample is consistent and that the sampler only uses the `PlayerView` and public events.
- [ ] **B-10 Playout performance**
      Benchmarks for random playouts from a sampled state; optimize the hot path (cloning, legal moves, trick resolution) and record the numbers in `docs/BOTS.md`.
- [ ] **B-11 Hard bot: play**
      Determinized Monte Carlo for trick play within a time budget; falls back to Medium if the budget allows no search.
      Search is incremental (`step(deadline)` plus `best()`) so the app can time-slice it (`docs/ARCHITECTURE.md`).
- [ ] **B-12 Hard bot: bidding and declaring**
      Choose bids and declarations by simulating candidate contracts on sampled deals.
- [ ] **B-13 Expert bot: bid-biased sampling**
      Weight sampled deals by how well they explain the other players' bids and declarations.
- [ ] **B-14 Expert bot: relative-score evaluation**
      Evaluate outcomes by score relative to the other players, with a tunable risk tolerance. Tactics like the zero-bid "chaos" play should come from this evaluation, not be hand-coded.
- [ ] **B-15 Calibration**
      Strength vs thinking time in `sim`, plus timing on a low-end Android device; pick default budgets and document them in `docs/BOTS.md`.
- [ ] **B-16 App integration**
      Hard and Expert selectable in game setup, thinking-time setting, store listing and changelog updated.

## Phase 8 — Online play (outline)

- Node server reusing `engine`, private rooms first.
