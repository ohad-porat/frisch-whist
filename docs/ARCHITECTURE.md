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

`apps/mobile/src/dev/BotBenchScreen.tsx` (open it from the placeholder screen) runs each option against the same position: a seeded game four tricks into its first deal, with four Medium bots.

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
