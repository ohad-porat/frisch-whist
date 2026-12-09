# Bots

Bots live in `packages/engine/src/bots`. Every bot:

- acts only on its own `PlayerView`, plus the public events fed to its optional `observe` (never hidden cards);
- is deterministic given its seed, so any game replays from its seed and action log;
- is created through the registry: `createBot(level, seed)`, with levels in `BOT_LEVELS`.

## Levels

| Level    | Auction and frisch                                                                                                                                               | Declaring                        | Play                                                                                                              |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `random` | Uniform over legal actions (the sim's `--pass-rate` makes it pass more)                                                                                          | Uniform                          | Uniform                                                                                                           |
| `easy`   | Bids its target (estimate plus `bidAdjust`, rounded) in its best strain while that is still legal. Frisch passes the cards whose loss lowers its estimate least. | Legal value nearest its estimate | Rules from its own hand and the current trick only: win cheaply while short, shed high cards once at its contract |
| `medium` | As Easy                                                                                                                                                          | Best expected score (below)      | Card tracking (below)                                                                                             |
| `hard`   | Planned (Phase 7): determinized Monte Carlo search                                                                                                               |                                  |                                                                                                                   |
| `expert` | Planned (Phase 7): Hard with bid-aware sampling and relative-score evaluation                                                                                    |                                  |                                                                                                                   |

### Hand evaluation (`handEvaluation.ts`)

`estimateTricks(hand, strain)` estimates how many tricks a hand takes in a strain. It counts:

- high cards, by how many higher cards others hold and whether the card is guarded;
- trump and No Trump length;
- ruffs from short side suits.

`bestStrain(hand)` picks the strain with the highest estimate. Weights are in `EVALUATION_WEIGHTS`.

### Auction (`easyBot.ts`, shared by Medium)

The auction winner's declaration is its bid, so a bid cheaper than the hand leaves it with tricks it cannot shed. The bot therefore bids its target straight away, not the cheapest legal bid: its best estimate plus `bidAdjust` (in `AUCTION_WEIGHTS`), rounded. Once the target is no longer a legal bid, it passes.

### Tuning hooks

`createEasyBot(seed, tuning)` and `createMediumBot(seed, tuning)` take every weight they use (`EASY_TUNING`, `MEDIUM_TUNING` by default). The registry always uses the defaults; the hooks exist so a candidate can play against the current version.

### Medium play (`mediumBot.ts`)

A `CardTracker` (`cardTracker.ts`) records the cards played, known voids, and the cards the bot passed in the last frisch. From it, every legal card is classed as one of three kinds:

- **sure win:** it wins the trick so far, and nobody still to play can beat it;
- **sure loss:** it does not win the trick so far;
- **maybe:** it wins so far, but someone still to play might beat it, with a higher card or a ruff from a known void.

**Short of its contract,** the bot:

- cashes its cheapest sure win;
- when leading, leads low from its longest side suit;
- when following, ducks if its masters already cover the tricks it still needs.

**At its contract (or with a zero),** the bot:

- sheds the losing card most likely to win a trick later;
- when leading, leads the card most likely to lose;
- in an Under round, leads into an opponent's live zero: low, in a suit the zero player must follow.

### Medium declaring (`mediumDeclaration.ts`)

`chooseMediumDeclaration` picks the legal value with the best expected score. It scores each value with the engine's own `contractScore` over a spread of trick counts around the hand's estimate.

- **Round type:** predicted from the declarations so far. Each player still to declare is assumed to declare `expectedDeclaration`. For the last declarer the round type is exact.
- **Over rounds:** in a round that looks Over, the estimate is shaded down by `overShade`, since someone must fall short.
- **Zeros:** zeros are chosen when the scoring favours them (+50 in Under, +25 in Over). There is no separate rule for them.

Weights are in `MEDIUM_DECLARING`.

## Benchmark

`pnpm bench` plays a seat-balanced head-to-head for each matchup in `BENCHMARK_MATCHUPS` (`packages/sim/src/benchmark.ts`):

- Each seed is played twice, as A,B,A,B and as B,A,B,A, so neither side gets the better seats or deals.
- Games are 10 rounds.
- **Edge** is the mean final score of an A seat minus a B seat, per game, with a 95% confidence interval over the seeds.
- **A wins** is the share of games won by an A seat. Ties count for both sides.

Results at the end of Phase 4 (`pnpm bench`, seeds 1–500, 1,000 games per matchup):

| A vs B         | Edge per game | A wins | B wins | Minimum edge (gate) |
| -------------- | ------------- | ------ | ------ | ------------------- |
| easy vs random | +724.5 ± 4.7  | 100.0% | 0.0%   | +300                |
| medium vs easy | +35.3 ± 4.8   | 63.2%  | 36.8%  | +20                 |

The B-17 tuning made both Easy and Medium stronger, so Medium's edge over Easy shrank a little (it was +39.6 ± 3.8). The minimums are unchanged.

To reproduce, or try other seeds:

```bash
pnpm bench
```

```bash
pnpm bench --games 2000 --seed 10000
```

### The CI gate

The **Benchmark** CI job runs `pnpm bench --gate`. It fails the build if any matchup's edge is below its minimum. The games are deterministic, so the job cannot be flaky: its result changes only when bot or engine behaviour changes.

Each minimum is set at about half the measured edge:

- small tuning changes do not trip it;
- a real regression does, for example Medium falling back toward Easy, or Easy toward random.

When a change legitimately moves an edge, update the table above in the same PR. Change a minimum only with a reason.

## Tuning

The weights were set by head-to-head runs: a candidate against the current version with everything else the same, seat-balanced like the benchmark, 1,600–8,000 games each. Only clear gains (well beyond the 95% interval) were kept, and the final set was checked again on fresh seeds.

- **`MEDIUM_DECLARING`** (B-07):
  - `overShade` of 1 trick beat 0.5.
  - A larger `pull` (how far playing toward a declaration pulls the result) won more. It did so by declaring zero in about a quarter of rounds, which pays only because these bots barely punish zeros. It was kept moderate on purpose.
- **Auction** (B-17): bidding the target straight away beat bidding the cheapest legal bid by about +31 points per game for Medium and +15 for Easy (with the old evaluation weights).
- **`EVALUATION_WEIGHTS`** (B-17), tuned one weight at a time, then in small combinations:
  - `guardedHonor[2]` and `[3]` went from 0.4 and 0.15 to 0: with three opponents and no partner, a card with two or more higher cards out almost never wins a trick, even when guarded. This was the largest gain.
  - `trumpLength` went from 0.9 to 1: every trump from the 5th one takes a trick.
  - `bareHonor[2]` went from 0.05 to 0, so a bare card is never worth more than a guarded one. Neutral on its own.
  - `ruff`, `noTrumpLength`, `guardedHonor[1]` and `bareHonor[1]` stayed: changing them lost or made no clear difference.
- **`bidAdjust`** (B-17): 0 was best with the old weights. The tuned weights estimate lower, and +0.25 beat 0 by about +5 points per game; values up to +0.75 were no better.

Result on fresh seeds, each tuned bot against its pre-B-17 version: Medium +52.1 ± 1.8 points per game (73% wins against 27%), Easy +26.1 ± 1.6 (64% against 36%).

In 4× Medium games the auction winner in an Under round now takes about 0.4 tricks more than its bid (it was about 1.0) and makes its contract about 40% of the time (it was about 28%). For 4× Easy, about 43% (it was about 29%).

Known weaknesses:

- The auction winner in an Over round falls short of its bid by about 0.5 tricks (Medium) and 0.9 (Easy). Easy makes only about 29% of those contracts.

## Measuring a change

- **Benchmark:** `pnpm bench` for the head-to-head edges.
- **Per-seat statistics:** `pnpm sim --games 400 --bots medium,easy,medium,easy` gives contracts and zeros made, Over rate and cancel rate. The output is per seat, so also run it with the seats swapped.
- **Sanity check:** `--check` on any sim run also verifies that every game replays exactly.
