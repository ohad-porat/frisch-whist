# Architecture

This file collects architecture decisions. The full overview (engine design, information hiding, app layers, diagrams) comes with R-09.

## Where bots run (A-02)

### Question

Bots must never block the UI, and the Hard and Expert bots (Phase 7) will search for a fixed time per move, around one or two seconds. Where in an Expo app should that work run, and what does it cost to hand a bot its input?

### Background: two threads

A React Native app has a **UI thread** (native: layout, drawing, gestures, and Reanimated or native-driver animations) and a **JS thread** (React, our state and the engine). Work on the JS thread never freezes drawing or native animations, but while it runs, touch handlers, React updates and JS-driven animations wait.

### Options measured

| Option                                                | How                                                                                      |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| JS thread, no slicing                                 | The search runs to its deadline in one go. Baseline only.                                |
| JS thread, time-sliced                                | The search runs in slices of N ms and yields with `setTimeout(0)` between them.          |
| JS thread, `setImmediate` yield                       | As above, yielding with `setImmediate`.                                                  |
| Worker runtime (`react-native-worklets`, Bundle Mode) | A second JS runtime on its own thread runs the bots; inputs and results cross as copies. |

Other libraries for separate JS threads were left out. `react-native-threads` is unmaintained (last release 2022). `react-native-worklets-core` follows the same worklet model as `react-native-worklets` but is a separate native module, not included in Expo Go, while `react-native-worklets` is already needed for Reanimated (A-11).

### Method

`apps/mobile/src/dev/BotBenchScreen.tsx` (in development builds, open it from the About screen) runs each option against the same position: a seeded game four tricks into its first deal, with four Medium bots.

- **Search workload:** random playouts that finish the deal from that position (`src/bots/workload.ts`). This is the hot path of the planned Monte Carlo bots (`getLegalActions` plus `applyAction`) and stands in for them until they exist.
- **Transfer cost:** the median round trip of one Medium-bot decision (`choose`), and the time to pass all 30 events so far to the four bots (`observe`). The decision payload (`PlayerView` plus legal actions) is about 850 characters as JSON; the 30 events about 1,400.
- **Responsiveness:** a 16 ms JS-thread timer runs during the search; the longest gap between its ticks is how long a tap could wait. The same gap with no work at all is the baseline.

Setup: iPhone 18 Pro simulator (iOS 27.2) in Expo Go (SDK 58, Hermes) on an Apple M1 Mac. Numbers are from two runs in production mode (`expo start --no-dev --minify`) and two in development mode; they agreed in shape.

### Results

Production mode, search budget 1000 ms, two runs:

| Option                    | Playouts in 1 s | Longest JS gap | Overshoot past budget | `choose` round trip |
| ------------------------- | --------------- | -------------- | --------------------- | ------------------- |
| Idle (no work, baseline)  | n/a             | 26–29 ms       | n/a                   | n/a                 |
| JS thread, no slicing     | 1,879–2,057     | **1,002 ms**   | 2 ms                  | 0.3 ms              |
| JS thread, 8 ms slices    | 1,040–1,096     | 25–27 ms       | 9–10 ms               | 0.3 ms              |
| JS thread, 16 ms slices   | 1,953–1,960     | 18 ms          | 9–10 ms               | 0.3 ms              |
| JS thread, `setImmediate` | 1,908–1,964     | **1,000 ms**   | 0 ms                  | 0.3 ms              |
| Worker runtime            | 1,847–2,099     | 27 ms          | 0–1 ms                | 0.4–0.5 ms          |

Findings:

1. **Unsliced search freezes input for the whole budget.** Not an option for search bots. Rule-based bots are fine unsliced: a Medium decision takes about 0.3 ms.
2. **`setImmediate` does not yield.** Its callbacks run before the JS thread returns to the event loop, so input waits as long as with no slicing.
3. **Slice length matters because `setTimeout(0)` waits for the next frame.** With 8 ms slices about half of each 16.7 ms frame is spent waiting, and throughput drops by about 45%. With 16 ms slices it matches the unsliced run, and the longest gap stays within the idle baseline (timer jitter on the simulator is larger than the slicing cost).
4. **The worker runtime gives the same throughput with the JS thread fully free.** Moving a decision across costs about 0.1–0.2 ms more than a direct call, and passing 30 events about 1 ms: negligible next to a search budget. On a phone with several cores the search would also run in parallel with React instead of taking turns with it.

### Costs of the worker runtime

The worker runtime works, but in Expo SDK 58 (`react-native-worklets` 0.13.0) it needs:

- **Bundle Mode**, configured in Babel and Metro, plus a patch to Metro (`pnpm patch`); without the patch Metro fails with "Failed to get the SHA-1" for the files worklets generates.
- **A workaround for a broken import path:** Bundle Mode's import forwarding never applies under Babel 7.29, which marks every named import as non-constant (live bindings), while the plugin forwards only constant ones. Worklets therefore have to `require` the engine inside their body, and app modules cannot be shared with the worker at all.
- **Memory:** every worker runtime loads the whole app bundle; in development it is evaluated as source, which the worklets docs say can run out of memory on larger apps.
- **No web support**, so a second implementation would be needed for the browser build.

It does run in Expo Go, so it does not force a development build.

### Decision

**Run bots on the JS thread, behind the `BotRunner` interface, with search time-sliced in 16 ms slices that yield with `setTimeout(0)`.**

- It matches the worker's throughput in these measurements, keeps input within the idle baseline, and needs no new dependency, Metro patch or Babel config.
- It works everywhere the app runs: Expo Go, development and release builds, and the browser.
- `BotRunner` (`apps/mobile/src/bots/botRunner.ts`) is async, owns the bot instances and receives every public event, so a worker-based runner can replace the JS-thread one later without touching the game session controller (A-05).

The worker runtime stays documented here, and its code is on the `spike/A-02-bot-worker` branch. On `main` the bench screen keeps only the JS-thread options. Revisit the worker if:

- B-15 (timing on a low-end Android phone) shows search competing with React work during animations, since the sliced search shares the JS thread with React, or
- a future `react-native-worklets` and Expo release fixes import forwarding and drops the Metro patch.

### Consequences for the engine (Phase 7)

Time slicing needs a search that can stop and resume. Search bots (B-11 and later) should expose an incremental interface instead of a single blocking call, for example:

```ts
interface Search {
  /** Runs search iterations until `deadline` (a `performance.now()` value). */
  step(deadline: number): void;
  /** The best action found so far. */
  best(): Action;
}
```

The runner calls `step` once per slice until the budget is spent, then takes `best()`. The same interface lets `sim` run search bots synchronously, and a worker runner call `step` once with the full budget.

## Translations and layout direction (A-03)

### Translation files

All user-facing text lives in `apps/mobile/src/i18n/languages/<code>.ts`. English (`en.ts`) is the source of truth; every other language is declared with `satisfies Translations`, so a missing or extra key is a compile error, and `i18n.test.ts` checks the same at run time along with empty messages, placeholders and plural forms.

- **Keys** are dotted paths (`"events.declared.player"`), typed as a union derived from `en.ts`, so `t` rejects unknown keys.
- **Placeholders** are written `{name}` and filled from `t`'s second argument.
- **Plurals** are objects keyed by CLDR category (`one`, `two`, `other`, ...) and chosen with `Intl.PluralRules`, so each language uses its own rules (Hebrew needs `two`). A plural key requires a `count` parameter.
- **Adding a language:** add `languages/<code>.ts`, register it in `registry.ts` with its native name and direction, and add its code to `supportedLocales` in `app.json` (a test keeps the two lists in sync). Nothing else changes.

The translation layer is about 150 lines of our own code instead of a library such as i18next: typed keys, interpolation and plurals are all we need, and TypeScript and `Intl` cover them without a dependency.

### Choosing the language

At startup the app uses the language the player chose before (stored with AsyncStorage), otherwise the first of the device's preferred languages that the app supports (`expo-localization`), otherwise English. Region is ignored (`he-IL` is `he`).

### Layout direction

The layout follows the language's direction through React Native's `I18nManager`, so layout, `start`/`end` styles, text alignment and, later, navigation and gestures all flip together. React Native reads the direction once, when the app starts:

- **Native builds:** switching to a language with the other direction saves the choice, calls `I18nManager.forceRTL` and reloads the app (`reloadAppAsync` from `expo`). If the direction is still wrong after one reload, the app gives up rather than reload forever.
- **Expo Go:** Expo Go resets the direction from the app config on every load, so a runtime change never sticks. The app skips the reload there: the text switches language, the layout keeps the device's direction. Use a development or release build to see the direction follow the language.
- **Checked in native builds (A-19):** a debug build on the iOS simulator and a release build in the Android emulator both flip after the reload and keep the direction across a restart, with no extra config (`supportsRTL` in the `expo-localization` plugin is not needed). The end-to-end flow `e2e/language-direction.yaml` checks this in CI. Its marker is the header's back button, which only the native direction moves; app rows are no use, since `textLayout` reverses them to match the language either way.
- **When layout and language differ** (Expo Go, or a platform that refuses the flip), `textLayout` aligns text to the language's side and reverses rows, so Hebrew still reads from the right. `AppText`, `NumberField` and row layouts use it through `useTextLayout`; when the two match it changes nothing.
- **Web:** the app sets `dir` and `lang` on `<html>`, which React Native Web follows at once, with no reload.

Styles must use `start`/`end` (not `left`/`right`) and `flexDirection: "row"` so they flip. Two things must not flip:

- **The card table.** Seating is physical: the next player is to the right in every language. The table layout (A-10) fixes its own direction to LTR.
- **Card codes and other notation** (`7C JC QC`), which set `writingDirection: "ltr"`.

## Engine codes in the app (A-04)

The engine emits codes plus data, never text. The app turns them into text in `apps/mobile/src/i18n/engineText.ts`.

### Runtime code lists

The engine exports every code as a runtime list as well as a type: `ACTION_ERROR_CODES`, `ILLEGAL_ACTION_REASONS`, `CONFIG_ERROR_CODES`, `RECORD_ERROR_CODES` and `GAME_EVENT_TYPES`. The types are derived from the lists (or, for events, the list is checked against the `GameEvent` union), so the two cannot drift. `illegal()` takes an `IllegalActionReason`, so a new reason that is not in the list is a compile error inside the engine.

### Keeping translations complete

Adding a code to the engine breaks the app in two places until it is translated:

- **Compile time:** the `events` and `errors.*` sections of `en.ts` are checked with `satisfies Record<Code, ...>`, and every other language must match English.
- **Test time:** `engineText.test.ts` checks every code from the runtime lists against every language, and describes a real engine error for every code and reason (provoked by trying wrong actions through whole games), so the data the describers read is what the engine really sends.

### Wording

- **Players are named relative to the viewer:** "You", "Right player", "Player across", "Left player". Seats have no names yet, and the next player is always on the right.
- **"You" and "player" wordings:** each event about a player has a `you` message and a `player` message. Many languages, Hebrew among them, conjugate the verb by person ("הצעת" / "הציע"), so `{player}` cannot simply be replaced by "you". Hebrew refers to other players in the masculine until players have names.
- **Missing or unexpected data:** error `data` is loosely typed, so the describers read each field defensively. If a reason is unknown or its data is missing, they fall back to the generic "That move is not allowed" rather than show a raw placeholder.

### Errors that are not translated

`EngineError` (thrown, e.g. `INVALID_CARD`, `INVALID_SEED`, `UNREACHABLE`) means a bug in the caller or the engine, not a player mistake. The app shows one generic "Something went wrong" message for all of them (`describeUnexpectedError`) and keeps the code for logs.

## Game session (A-05)

`apps/mobile/src/game/gameSession.ts` runs one game for the app. It is plain TypeScript with no React; the game screen will read it through `useSyncExternalStore` (A-10).

- **Screens never see the `GameState`.** The snapshot holds the viewer's `PlayerView` (the human's seat, or seat 0 in a bots-only game), the human's legal actions, the active players, which bot is thinking and the events still to animate. Hidden cards cannot leak into the UI by mistake.
- **Bots wait for the screen.** Every applied action adds its events to a queue. A bot is asked for its move only when the queue is empty, after the screen has called `acknowledge` for the events it has shown. Without this the bots would finish a round in a fraction of a second while the animations fell behind. `botDelayMs` adds a pause before each bot move; the game screen takes it from the animation speed setting (`botDelayMs(speed)`, A-07).
- **Frisch is simultaneous.** All players choose at once: bots one after another, the human whenever they like. If the human moves while a bot is thinking, the bot's answer was computed on an older state, so it is dropped and the bot is asked again.
- **Bots get every event in order** through the `BotRunner` before their next decision. Bot seeds come from the engine's `botSeed`, which the simulator uses too, so a game from the app can be rerun in `packages/sim` with the same bots.
- **A bad bot stops the game.** An illegal action from a bot, or an error from the runner, is a bug: the session moves to `failed` instead of continuing silently, and the screen shows the generic error (A-04).
- **Dispose** stops the runner and drops a decision still in flight.
- **Record:** `getRecord()` returns config, seed and accepted actions, which `replayGame` turns back into the same game. Save and resume (A-16) builds on it.

The tests play whole games through the session with the real JS-thread runner (bots only at every level, a random human in every seat, and a game with a frisch) and check that the events shown and the final view match a replay of the record.

## Navigation and theme (A-06)

### Navigation

React Navigation with the native stack (`@react-navigation/native-stack`). Expo Router was the other option; it is URL-based, so screen parameters travel as strings, while the game screen will take a game setup and create a live `GameSession`. The app has no deep links or website that would use URLs, so a typed stack is simpler.

- `navigation/types.ts` lists every screen and its parameters (`RootStackParamList`). It is a type alias, not an interface, because React Navigation needs it to be assignable to a record type.
- `navigation/RootNavigator.tsx` registers screens from one table typed `{ [Name in ScreenName]: ScreenEntry<Name> }`: a screen in the param list that is missing from the table does not compile, and each screen's component is checked against its own route params.
- Every screen has a translated title, including home, whose header is hidden. Back buttons show only the arrow: a back title is fixed when a screen is pushed, so it would keep the old language after a switch.
- The container gets the layout's actual direction (`isLayoutRtl`), not the language's, so the header and back gesture match the layout even when the two differ (Expo Go, or before the reload; see "Layout direction").
- The bot bench (A-02) is a development-only screen, reached from About.

### Theme

`theme/tokens.ts` holds light and dark palettes with the same keys, spacing, corner radii, text styles and the minimum touch size (44 pt). Since A-22 the values come from the design canvas (see Design refresh in `docs/PLAN.md`): warm page colours with brass, and a felt table whose colours (`TABLE_COLORS`) are the same in both palettes. Brass is a fill (`accent`); where it is text or a thin outline the darker `link` is used, since the fill is too light to read on the light page. Radii are named by what they round (`button`, `panel`, `pill`). Deck colours (suits, the card back, card-white controls) live with the cards in `src/cards/`, not in the theme: they match the faces and do not change with the mode. `ThemeProvider` picks the palette from the appearance setting: the device's appearance by default, or forced light or dark (A-07). React Navigation's theme (header and background colors) is derived from the same palette.

Screens use three shared components instead of raw React Native ones: `ScreenContainer` (safe area, scrolling, background), `AppText` (variants `title`, `heading`, `label`, `body`, `caption`, `tag`) and `AppButton` (`primary` or `secondary`, never smaller than the touch size). `ChoiceGroup` is a titled set of buttons with one selected, used for each setting.

`tokens.test.ts` checks every text color against the backgrounds it is used on for WCAG AA contrast (4.5:1), in both palettes, so a color change that makes text hard to read fails the tests. Colors used only for large text are checked at 3:1 (`LARGE_TEXT_PAIRS`). Translucent backdrops on the felt are not checked: they only darken it under light text.

### Fonts (A-23)

Inter draws English text and numbers and Heebo draws Hebrew, both bundled in `assets/fonts/` (static files, one per weight: 400, 600, 700, 800; licences and source in `CREDITS.md`).

- **Loading:** `FontsProvider` (outermost in `App.tsx`) loads the files with `expo-font` and keeps the splash screen up until they are ready, so no text shows first in the system font. If loading fails the app still starts: the fonts' context says so, and text keeps the system font, since naming a font that is not loaded is an error on iOS. Component tests render without the provider, in the system font.
- **No fallback list:** unlike CSS, React Native does not fall back from one font to another for missing letters: Hebrew in Inter would be drawn in the phone's own Hebrew font. So the font is chosen per text. Each language names its script in the registry (`script`); `useFont` returns the family for a text's script and weight, where any Hebrew letter means Heebo whatever the language (a Hebrew name in the English app). Text without Hebrew letters takes the language's font, so numbers in the Hebrew app are Heebo's.
- **Weights are families:** each weight is a font file of its own, so the style sets the family for the weight and resets `fontWeight`. Every text style in `TYPOGRAPHY` names its weight; other weights draw in the nearest bundled one (`bundledWeight`).
- **Where:** `AppText`, `TableText`, `AppButton`, the table's buttons and `TextField` (by its typed text) use `useFont`. Other text should go through them.
- **A new language** in a script with no font (say Arabic) needs a font added here as well as its translation file.

## Settings (A-07)

`apps/mobile/src/settings/` keeps the player's settings on the device.

- **One versioned record.** Appearance, animation speed, card back colour, house rules, sounds, vibration, the tips already seen and the last game setup are stored as JSON under one AsyncStorage key, with a `version` field. Data with another version is ignored rather than migrated; there is nothing to migrate yet.
- **Validated on every load.** `parseSettings` never throws: missing or broken data gives the defaults, and each invalid field falls back to its own default without discarding the others. The last game setup is checked by the engine's `createGameConfig` and `BOT_LEVELS`, so a setup saved before a rules change is dropped instead of starting an invalid game.
- **The language stays apart** in its own key (`i18n/languageStore.ts`): it is needed before the first render and across the reload a direction change triggers, which the settings provider does not handle.
- **Storage behind an interface.** `settingsStore.ts` takes a two-method key-value interface: AsyncStorage in the app, a map in the tests, so the tests load no native module.
- **`SettingsProvider`** loads the settings before rendering anything (no flash of the wrong theme), applies `update` at once and saves in an effect. A failed write is logged in development and otherwise ignored: the change still holds until the app closes.
- **Sounds and vibration** are two separate on/off settings, both on by default (see [Sounds and haptics](#sounds-and-haptics-r-05)).
- **Animation speed** maps to a duration factor for the animations (A-11) and to the session's `botDelayMs`.

## Game setup (A-08)

`screens/NewGameScreen.tsx` shows the setup; `game/newGameForm.ts` holds its state as plain data with pure functions, so the logic is tested without React.

- **The engine validates.** Starting a game sends the form to `createGameConfig`. The screen never checks ranges or rule values itself: a custom number is only turned from text into a number (anything that is not a plain number becomes `NaN`, which the engine rejects as not a whole number). Errors are shown with `describeConfigError`; those for `end.*` sit under the number field, any others by the start button.
- **Ranges and presets come from the engine** (`ROUND_PRESETS`, `ROUNDS_MIN`/`MAX` and the target equivalents, `RULE_OPTIONS`, `DEFAULT_RULES`), so a rules change needs no screen change.
- **Each length mode keeps its own value**, so switching between rounds and target score does not lose what was typed.
- **House rules are a general setting**, not part of each game's setup: they describe how a group plays and rarely change. The settings screen edits them (`HouseRulesPicker`, options and standard values from `RULE_OPTIONS` and `DEFAULT_RULES`); the setup screen only says whether they differ from the standard rules and links to settings. `buildSetup(form, houseRules)` adds them when a game starts, so the saved last setup records the rules that game used but new games always take the current ones. Stored rules are validated by the engine too (`parseHouseRules`).
- **Seats:** the human always plays seat 0. The first dealer is random, so the seat changes nothing against bots; `humanSeat` stays in `GameSetup` for later (online play). Only `easy` and `medium` are offered: `random` is a testing bot.
- **Starting** saves the setup as the last one (A-07) and opens the game screen with `{ setup, seed }`, plain data the game screen turns into a `GameSession` (A-10). The seed is random per game; with the action log it replays the game.
- **Sections:** game length, opponents and the house rules summary each sit in an outlined `Section` with a heading; the controls inside use the smaller `label` text, so it is clear where each part ends.
- **First game:** 10 rounds, medium bots, the standard rules. RULES.md gives no default length, so this is an app choice.

## Card assets (A-09)

`src/cards/` draws the cards with `react-native-svg`.

- **Faces** are Dmitry Fomin's "English pattern" SVGs (CC0; source, licence check and changes in `apps/mobile/assets/cards/CREDITS.md`, credited on the About screen too). The optimised SVGs are committed in `assets/cards/`, and `pnpm --filter @frisch-whist/mobile cards:generate` turns them into a module of strings (`cardFaces.generated.ts`). Strings rather than imported `.svg` files, so Metro needs no SVG transformer.
- **One parse per card:** `PlayingCard` parses a face the first time it is drawn and keeps the tree (`parse` and `SvgAst`), so later cards, such as a 13-card hand, only build views. `cardFaceKey` maps an engine card (0–51) to its file name (`10H`); tests check that every card has exactly one face and that each face scales (a viewBox, no fixed size) and holds only shapes (no text that needs a font).
- **Back:** our own design, drawn in code: a white border around a diamond lattice in red or blue, on the faces' 360×540 grid with the same corners. The colour is a setting (`cardBack`, red by default), picked on the settings screen by tapping the back itself (`CardBackPicker`). Back colours are fixed, like a printed deck, and do not follow the theme.
- **States:** `selected` changes only what screen readers announce, since the hand shows the choice by raising the card (A-11); `disabled` greys it with a shade on top, not transparency, so overlapping cards do not show through (A-13). In dark mode a light shade over the white face keeps it from glaring. Each card has a screen-reader label from `cardName` (A-04).
- **Gallery:** a development-only screen (About → Card gallery) shows every face and back at three widths, a sample hand with the states, and how long a deck and a hand take to mount.

## Game table (A-10)

The game screen runs a session and shows its table. The logic is in pure modules under `src/game/` with tests; the components in `src/table/` only lay it out.

- **Session to screen:** `useGameSession` starts a `GameSession` from the route's setup and seed, with the bot pause from the animation speed when the game starts, and disposes it when the screen goes away. A `TableFeed` (`tableFeed.ts`) sits between them: it adds each event to what the table keeps (each player's latest auction call) and acknowledges it at once, so the bots carry on. The screen reads the feed through `useSyncExternalStore`. Since A-11, animated events are acknowledged only once shown (see below).
- **Auction calls come from events.** The `PlayerView` keeps only the highest bid and who passed; `updateAuctionLog` keeps each player's latest bid or pass, cleared by a new deal or a finished frisch. The engine is unchanged: following the event stream is how players remember history.
- **Seating:** the viewer sits at the bottom and play moves to the right, so the next player (`nextPlayer`) sits on the right, the one after across and the last on the left (`playerAt`, `sideOf`). These are physical sides, so the table is laid out left to right in every language (`direction: "ltr"`); text inside is centred, and the viewer's one-row panel orders its parts by the language.
- **What each seat shows** (`tableSeats`): name, dealer and contract badges, the status of the phase (latest call, frisch choice, declaration, or tricks won against the declaration), the score, and for opponents a card back with the number of cards left. The player the game waits for is outlined, with "your turn", "thinking" (a bot computing) or "choosing" (a frisch).
- **Centre:** the phase during the auction and frisch; from the declarations on, only the trump (the winning bid is the contractor's own declaration, already on their panel), and once all have declared, whether the round is Over or Under and by how much (`tableCentre`). Below it, the trick as a cross, each card on its player's side, later cards on top (`trickCards`). Above the table: the round, and the number of rounds or the target score (`gameProgress`).
- **Hand:** the viewer's cards in one overlapping row, by suit with alternating colours (spades, hearts, clubs, diamonds) and high to low (`handOrder`). Interactive since A-11 (see below).
- **Sizes** (`tableSizes`) come from the screen width. The hand card is as wide as lets 13 cards fit with 42% of each showing (56 pt on a 375 pt phone, about 61 pt on a 402 pt phone), up to 100 pt on a tablet, where each card shows at most 70%. Trick cards are 17% of the width (56–96 pt), side panels 28% (100–150 pt). The app is portrait only.
- **Short screens** (`isCompactTable`): the full layout needs about 700 pt between the header and the navigation bar. A lower table (16:9 phones, and some longer ones with a three-button navigation bar) puts everything closer together and gives the player across a low bar like the viewer's. The table measures its own height, since the same phone has less room with a three-button bar. Taller tables are not affected.
- **Bots-only game:** in development builds, About → "Bots-only game" starts a game with bots in every seat (`botsOnly`), to see every phase without controls for the human (A-11 to A-14).

## Hand and card play (A-11)

The human plays cards, and the table animates deals, played cards and won tricks. Gestures come from Gesture Handler 3 (its hook API) and animations from Reanimated 4.

- **Events wait for their animation.** The `TableFeed` folds the session's events in order. A deal, a card played or a won trick is folded in and then held: the feed publishes it as `animation` and acknowledges it only when the screen calls `finish(id)`. The session moves no bot while an event is unacknowledged, so the game waits for each animation without any timer in the game logic. The table reports the end of an animation after `animationDuration` (`table/tableTimings.ts`), scaled by the animation speed setting.
- **The trick on the table is built from events** (`ShownTrick`, `updateShownTrick`), not from the `PlayerView`, which empties a trick as soon as it is won. A won trick stays, with its winner, until it has been collected.
- **Reduced motion:** with the system setting on, cards do not fly, slide or come in, but a won trick still stays for a moment so it can be read.
- **Picking a card** (`game/cardSelection.ts`, pure): a first tap raises a card, a tap on another moves the choice, a second tap on the raised card plays it, and a tap anywhere else on the table clears it. Dragging a card up past a third of its height plays it at once. Only legal cards respond, and only when nothing is being animated; when the human is to play, the other cards are greyed out. One tap and one drag gesture cover the whole hand, and the card is found from where the touch starts (`cardIndexAt`), so overlapping cards need no gesture each.
- **Stand-in (removed in A-14):** until each phase had its screen (A-12 to A-14), an easy bot made the human's moves in it, so a normal game reached the cards.

## Auction (A-12)

- **Legal bids come from the engine.** `game/bidPicker.ts` (pure) reads the human's legal actions and works out what the picker shows: the numbers from the lowest legal one to 13, which of them have a legal bid, and which strains are legal for the chosen number. It never repeats the auction rules, so a house rule such as the minimum after a frisch needs no change here.
- **Choosing and sending:** the picker opens on the lowest legal bid. Picking another number keeps the strain when that bid is legal, and otherwise takes the lowest legal strain. A bid commits to a contract, so it is sent only from the Bid button, which names it ("Bid 7♠"), never from a tap on a number or strain.
- **Layout (A-26):** for the whole auction, a frisch and the declaration the three opponents sit in one row at the top, in their places around the table from left to right, each with its call (Passed, Bid 9♣) or Waiting before its first call. The layout changes when play starts and while a frisch's cards change hands (so it shows who passes to whom), not on every turn of the human's. On the human's turn the picker is a raised sheet in the page's colours above the hand, in place of their bar: the bid to beat, the numbers in rows of five, the strains from low to high, Pass and a Bid button that names the bid. Otherwise the middle shows the highest bid on the felt. The sheet's rows follow the reading direction of the language, unlike the table around it, whose sides never flip.
- **History:** the feed keeps every call of the current auction in order (`updateAuctionHistory`), next to each player's latest call. Both restart on a new deal and after a frisch, where a new auction begins.
- **Centre line:** during the auction it names the bid to beat and who made it, or the minimum before the first bid, which rises after a frisch.

## Frisch (A-13)

- **Choosing in the hand:** `game/frischSelection.ts` (pure) keeps the chosen cards. A tap raises a card and a second tap lowers it; once 3 are raised, a tap on another card does nothing until one is lowered, so it is always clear which card left the choice. The hand's gestures only report taps (`onTap`); the table decides what a tap means in each phase.
- **Panel:** a panel takes the middle row while the human chooses. It names the frisch and its direction (`frischInfo`, from the engine's `frischDirection`), counts the chosen cards and passes them. After passing, the engine keeps the choice (`view.selection`) and the cards stay raised until everyone has chosen.
- **Cards received:** the `PlayerView` already records what each frisch gave and took. Through the auction after a frisch, the received cards get a highlight frame in the hand (`PlayingCard`'s `marked`), and the bid picker lists them in hand order. The list is isolated as left-to-right text (U+2066/U+2069), so a Hebrew line around it does not reorder the cards.
- **Shared pieces:** the frisch panel and the end-of-round panels share `TablePanel` and `TableButton` on the felt; the bid and declaration sheets share `Sheet` and its buttons in the page's colours.

## Declarations (A-14)

- **Model:** `game/declarationPicker.ts` (pure) reads the open values from the human's legal actions only, so the rule that the total may not be 13 stays in the engine. It also lists the declarations so far in turn order (the auction winner first: their bid is their declaration) and works out what a choice leads to.
- **Sheet (A-26):** the opponents stay in their row from the auction, each with Declared 6 (the contractor's in gold) or Waiting, and the declaration is a sheet like the bid's, in place of the viewer's bar. Its title names the trump, since the sheet hides the middle of the table. Under it is only the total so far (who declared what is on the pills), then 0–13 in two rows of 7, so the buttons stay a full touch target on a small phone.
- **No default:** nothing is chosen at first, and the Declare button names the choice once there is one. A preselected number could read as advice.
- **One status line:** before a choice it names the forbidden value for the last declarer, or asks for a number. After a choice it says what the choice leads to: the running total and how many still declare, or, for the last declarer, the final total and whether the round is Over or Under. Keeping this to one line means the panel does not grow when a number is chosen; on an iPhone SE it fits between the top seat and the human's panel.

## End of round, game over and scoreboard (A-15)

- **History from events:** the `PlayerView` has only the current scores, so `game/roundHistory.ts` (pure) builds the past rounds from the event log: the contract from `auctionWon`, the declarations (the winner's bid counts as theirs), then `roundScored` or `roundCancelled`. A redeal forgets the round in progress; a cancelled round that is not counted keeps its number.
- **Round end held like an animation:** the feed holds `roundScored` and `roundCancelled` as `roundEnd` until the screen finishes it, the same way it holds animated events. While it is held, the summary takes the middle row, the hand is hidden and the seats show no turn or calls (`paused` in `tableSeats`), since the engine has already dealt the next round. The human continues with a button; a bots-only game continues after a short delay scaled by the speed setting.
- **Game over panel:** the winners line reuses the `gameOver` event text, so ties read the same as in the log. Standings are sorted by score; equal scores keep table order (`game/scoreboard.ts`). "New game" replaces the game screen with the setup screen, "Home" pops to the start.
- **Scoreboard:** a full-screen modal, opened from the round line ("Scores") or the game over panel, closed with the back arrow in its header beside the round line. A card of standings comes first (A-27): place, name and total from the highest down, the leader highlighted; equal scores share a place, as in 1, 1, 3 (`places`). Below it, a row per round and a column per player in table order; each cell has the change, green when positive and red when negative, and tricks out of declared, cancelled rounds are muted. Only the rounds scroll. The modal needs its own `SafeAreaProvider`.
- **Numbers in right-to-left text:** in one Hebrew line, a minus at the start of a number moves after the digits, and iOS ignored isolate and embedding controls there. The number helpers (`signedText`, `scoreText`, `tricksText`) wrap the number in left-to-right marks, and the seat panel renders the number as a text of its own beside the unit (`ScoreLine`), so the translation still places it.

## Motion (A-20)

- **One pace:** every duration of the table is in `tableTimings`, scaled by the animation speed setting, with one easing in `motion.ts`. Under the system's reduce-motion setting every motion is instant; only the pause on a won trick stays, so its cards can be read.
- **Frisch:** the feed holds `frischCompleted` like the other animated events, so bots wait while the cards change hands. The human's passed cards leave the hand towards their receiver (a Reanimated `exiting` keyframe, set while they are raised in a frisch), the received ones come in from their giver (`entering`). The other players' cards cross the table face down, from seat to seat, in place of the trick (`FrischPassArea`).
- **Panels and seats:** the middle row's content is keyed by what it shows, so a change fades the old panel out and the new one in. Calls fade in, keyed by their text; the turn outline is a separate layer that fades between players; the received-card frame fades in and out.
- **End of a round:** the engine scores a round and deals the next in the move of its last card, so the view moves on while the table still shows that card and its trick. The table treats the round as over as soon as its end is among the pending events (`pendingRoundEnd`): hands empty, seats paused, the round line and centre still name the ended round, and the scores stay at their old totals (`shownScores`) until the summary shows. Then the summary rows come in one by one. The summary and the game over panel name every player with their score, so the seats leave the table to them.

## Sounds and haptics (R-05)

- **From the events:** `effects/gameEffects.ts` (pure) maps each engine event to a sound and a haptic. Every card and trick is heard, but only the human's own cards, tricks and results are felt, plus the start of their turn. Whether a round went well is whether the contract was made, not the sign of the score: a failed zero can score positive.
- **In step with the table:** `useGameEffects` plays the events as the feed shows them, as the announcements do, so a resumed game starts silent; a new game's first deal, shown before the table mounts, is played as it mounts. A won trick is heard when it is collected, after its pause.
- **The files** in `assets/sounds/` are made by code (`pnpm --filter @frisch-whist/mobile sounds:generate`, the same output on every run) and committed, so they carry no licence. To replace one with a recording, put a file with the same name in its place and drop it from the script.
- **Ready before the first deal:** `SoundProvider`, at the root of the app, loads the sounds and runs each once muted, because on Android the first sound an app plays can be lost while the audio output starts.
- **Vibration strength:** Android uses React Native's `Vibration`, at the phone's default strength; `expo-haptics` is too weak there and is used on iOS only. Known limit: on one tested phone the short tap is still not felt, only the longer result patterns.
- **Good manners:** sounds mix with the music the player is listening to and obey the phone's silent mode. A sound or haptic that fails never stops the game.
- **Permissions:** `expo-audio` asks for the microphone and for background playback by default; its plugin options in `app.json` turn both off.

## First-game tips (R-05)

- **One tip per stage:** the auction, a frisch, the declaration, card play and the round summary each have a short tip (`tips/tips.ts`), shown the first time the human has to act there. `TableView` names the stage; `FirstGameTip` shows its tip if it is not in `settings.seenTips`.
- **Nothing to pause:** at every one of these stages the game already waits for the human, so the tips add nothing to the game logic. They sit at the top of the screen, leaving the hand and the controls in view.
- **Skipping:** the first tip can skip them all, for players who know the game, and the settings screen can bring them back. Both only change `seenTips`.
- **Texts** are `tips.*` in the translation files. They leave out anything a house rule can change.

## Save and resume (A-16)

- **What is saved:** the game's record, not its state: the setup (config, human seat, bot levels), the seed and the accepted actions, under a format version (`game/savedGame.ts`). Resuming replays the actions with `replayGame`, so a saved game is always one the rules allow. A save that is malformed, from another version, rejected by the engine or already finished is dropped. Bots-only games (development) are never saved.
- **Summary (A-24):** the home screen's "Continue game" says the round and the human's place and score. This summary is not stored: the store holds it beside the game, worked out from the replay that checks the save at start-up, and from the session's view each time `keepSaved` saves. So it always matches the game, and the save format did not change.
- **When:** `keepSaved` watches the session and saves at its start and after every move, and clears the save when the game is over or the session fails. The store (`game/savedGameStore.ts`) keeps the game in memory, so the home screen sees a change at once, and writes to AsyncStorage one write at a time, latest wins.
- **Resuming:** `createGameSession` takes the saved actions. The replayed events become `history`, not pending events: the bots observe all of them (their card memory is rebuilt; Easy and Medium make no random choices, so they play on exactly as if never stopped), and the table feed folds them without animation. A round whose summary was on screen when the app was killed is not summarized again; its score is in the scoreboard.
- **Screens:** while a game is saved, the home screen's main button is "Continue game". Starting a new game over it asks first, since it replaces the save.

## App tests (A-17)

- **Two runners:** logic (`*.test.ts`) stays in Vitest. Components (`*.test.tsx`) run in Jest with the `jest-expo` preset and React Native Testing Library, since Vitest cannot load React Native. `pnpm test` in the app runs both.
- **Rendering:** `src/test/render.tsx` wraps a component in the app's providers, with a fixed language (`FixedLanguageProvider`, no startup or direction change) and settings from the AsyncStorage mock. Table tests use snapshots built from real engine games (`src/test/tableFixture.ts`), so every state is one the rules can reach. Card taps go through the hand's real tap gesture, with Gesture Handler's Jest utilities.
- **Reanimated in Jest:** a small mock of the parts the app uses (`src/test/reanimatedMock.tsx`), where every animation finishes at once. Reanimated's own Jest setup expects its repository's resolver and a DOM; the tests check what the table shows and what a tap does, not how it moves.
- **End to end:** Maestro flows in `apps/mobile/e2e` play a one-round game from the home screen: they pass in the auction, pass the first three cards in a frisch, declare the first number open, play the first legal card and leave each summary, until game over. Cards overlap and the hand row takes the taps, so the flows tap the invisible strip over each card's visible part that screen readers use (`hand-tap-<card>`, see Accessibility), enabled only when a tap on that card does something.
- **Flows:** `smoke.yaml` plays the game; `language-direction.yaml` (A-19) switches between English and Hebrew and checks the layout direction, so it needs a native build, not Expo Go. CI emulators sometimes show a system app's "isn't responding" dialog over the app (the launcher, under load when a screen with text fields opens). CI hides these dialogs in the emulator's settings (`hide_error_dialogs`, `anr_show_background`) before the flows run; `dismiss-system-dialog.yaml` also waits one out after each launch, for local emulators.
- **Where it runs:** in CI (`.github/workflows/e2e.yml`), a release build (`expo prebuild`, Gradle) in an Android emulator on a Linux runner, when the app, the engine or the lockfile changes. The direction flow's screenshots are kept as the `direction-screenshots` artifact on every run. Locally, on the iOS simulator through Expo Go: start Metro with `pnpm --filter @frisch-whist/mobile start --port 8082`, then `maestro test --env APP_ID=host.exp.Exponent apps/mobile/e2e/smoke.yaml` (needs Java 17 and the Maestro CLI).
- **Native build on the iOS simulator:** needs Xcode and CocoaPods. From `apps/mobile`, `pnpm exec expo prebuild --platform ios` generates `ios/` (ignored by git, like `android/`; revert the `package.json` scripts prebuild rewrites), then `pnpm exec expo run:ios` builds a debug build, installs it and starts Metro. Run any flow against it with `--env APP_ID=com.frischwhist.app`. There is no development client yet; EAS build profiles come with R-02.
- **Testing on an Android phone:** `.github/workflows/android-apk.yml` builds a release APK for phones (`arm64-v8a`; the E2E build is `x86_64`, for the emulator only) on demand from the Actions tab: run it on the branch to test. Its `android-apk` artifact (kept 14 days) is a zip: extract `app-release.apk`, copy it to the phone and open it there, allowing installs from that source once. The JavaScript is bundled inside, so it runs with no Metro server and no network. It is signed with the debug key, so a later store build will not install over it: uninstall it first.

## Accessibility (A-18)

- **The hand:** cards overlap, so a screen reader's double tap at a card's centre could land on the next one. Each card has an invisible strip over its visible part (`CardTarget` in `HandRow`) that screen readers meet instead of the card drawn under it: a button named after the card, disabled when it cannot be used now, selected when raised, with a hint saying what activating it does. Activating it plays the card at once, or picks it in a frisch: with a screen reader the first tap only moves the focus, so the raise-then-play of finger taps would take three. Touches pass through the strips to the row's gestures. The end-to-end tests tap the same strips.
- **Announcements:** the table feed keeps a running count of the events it has shown and the latest ones (`TableSnapshot.shown`). `useAnnouncements` turns each step's new events into one announcement (`describeEvent`, from A-04), leaving out the human's own moves, and adds "Your turn" when the human is to act. It speaks only when VoiceOver or TalkBack is on; on iOS announcements queue behind what VoiceOver is reading. A resumed game's past is not announced.
- **Labels:** each seat is read as one sentence (name, badges, status, turn, score, cards left), and the trick as who played what, in order (`table/seatText.ts`).
- **Text size:** text follows the device's text size. Menu screens grow without a limit; the table, whose space is fixed, caps growth at `TABLE_MAX_FONT_SCALE` (1.4) through a context (`MaxFontScale`) that the text components pass on as `maxFontSizeMultiplier`. The card indexes are part of the card faces and do not grow.
- **Four-colour deck:** a setting (`deckColors`) draws diamonds blue and clubs green. `scripts/fourColorFaces.mjs` derives it from the two-colour faces when they are generated, stored as small edits applied when a face is first drawn: number cards and aces are recoloured whole; court cards only in their corner index and suit symbol, found by their position, since the same red is in the figures. The bid picker's suit symbols follow the setting (`suitColor`).

## Player names (A-21)

- **Where names live:** names are app data; the engine knows players only by seat. The bank is a list per language in `src/names/banks.ts`, read only through `pickNames` (so it can move to a server later). A language without a list gets numbered names from its translation file (`game.seats.numbered`), so adding a language still needs only that file.
- **Per game:** the setup screen draws three names when it opens and offers "New names" to draw again; each name can be edited (trimmed, at most 16 characters, an empty one takes a spare from the bank). The names go into `GameSetup.names`, which travels with the game: the route, the saved game (A-16) and `lastGameSetup`. The setup screen does not reuse the last game's names; every new game draws fresh ones. A setup saved before names existed has empty names, and each seat then shows its place.
- **The human** has no name and is always "You": sentences about the human are in the second person.
- **Showing names:** `seatName` (text, event log, announcements) and `tableName` (the table, scoreboard and summaries, through `PlayerNamesProvider`) give an opponent's name, or the seat's place without one. A name alone does not say where a player sits, so a seat's screen-reader label is the name followed by its place ("Sarge, Player on the right, …").
- **Unnamed players (A-25a):** the table numbers opponents with no name, "Player 1", "Player 2"…, counting only the unnamed ones, in play order from the viewer (right, across, left). `tableNames` works these out once in `TableView`, and every text on the table, the event lines and announcements included, uses them.
- **Grammatical gender:** a name does not say which grammatical form fits, so Hebrew sentences about another player avoid gendered verbs ("{player}: פאס", "הקלפים חולקו על ידי {player}"). A new language with gendered verbs needs the same care in its translation file.

## Branding (R-04)

The app icon, Android adaptive icon, splash image and favicon are made from SVG sources, so they can be changed and remade without an image editor.

- **Sources** in `apps/mobile/assets/brand/`, from the design canvas (see Design refresh in `docs/PLAN.md`): `icon.svg` is the 1024 × 1024 icon, in three top-level groups the script reads by id (`backdrop`, `glow`, `character`); `mascot.svg` is the character with the whole card, for the splash and, as markup in `src/brand/mascot.generated.ts` drawn by `Mascot`, for the home screen (A-24). Both are shapes only, with no text or fonts.
- **PNGs** are committed in `apps/mobile/assets/`, made by `pnpm --filter @frisch-whist/mobile brand:generate` (`scripts/build-brand-assets.mjs`, rendering with `@resvg/resvg-js`, the same output on every run). The iOS icon is written without an alpha channel, which App Store icons must not have. The Android layers shrink the character so its face stays inside the 66 dp circle every launcher shape keeps; the monochrome layer for themed icons is made from the same character, with the outlines cut out of the shapes. The splash image keeps the character inside the circle Android 12+ masks it to.
- **Store screenshots** (R-08) are in `apps/mobile/store/en-US/screenshots/`. To renew them, run the E2E workflow by hand with `store-screenshots`: it plays a game in the emulator, on the screen of a current phone, and keeps a picture of every phase as an artifact. Then pick the best by eye and pass them to `pnpm --filter @frisch-whist/mobile store:screenshots`, which sets each on a 9:16 background, the shape Google Play asks of games.
- **Splash:** `expo-splash-screen`, on the page colour of the light or dark theme.
- **App name:** Frisch Whist, וויסט ישראלי in Hebrew. The name under the icon is the translated `app.title`: `app.json` lists it per language in `locales`, and a test keeps the two equal, as it does for `supportedLocales`. Adding a language adds its entry there.
