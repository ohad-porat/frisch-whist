# Bots

Bots live in `packages/engine/src/bots`. Every bot:

- acts only on its own `PlayerView`, plus the public events fed to its optional `observe` (never hidden cards);
- is deterministic given its seed, so any game replays from its seed and action log;
- is created through the registry: `createBot(level, seed)`, with levels in `BOT_LEVELS`.

## Levels

| Level    | Auction and frisch                                                                                                               | Declaring                        | Play                                                                                                              |
| -------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `random` | Uniform over legal actions (the sim's `--pass-rate` makes it pass more)                                                          | Uniform                          | Uniform                                                                                                           |
| `easy`   | Cheapest legal bid in its best strain, up to its rounded estimate. Frisch passes the cards whose loss lowers its estimate least. | Legal value nearest its estimate | Rules from its own hand and the current trick only: win cheaply while short, shed high cards once at its contract |
| `medium` | As Easy                                                                                                                          | Best expected score (below)      | Card tracking (below)                                                                                             |
| `hard`   | Planned (Phase 7): determinized Monte Carlo search                                                                               |                                  |                                                                                                                   |
| `expert` | Planned (Phase 7): Hard with bid-aware sampling and relative-score evaluation                                                    |                                  |                                                                                                                   |

### Hand evaluation (`handEvaluation.ts`)

`estimateTricks(hand, strain)` estimates how many tricks a hand takes in a strain. It counts:

- high cards, by how many higher cards others hold and whether the card is guarded;
- trump and No Trump length;
- ruffs from short side suits.

`bestStrain(hand)` picks the strain with the highest estimate. Weights are in `EVALUATION_WEIGHTS`.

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
| easy vs random | +769.2 ± 4.4  | 100.0% | 0.0%   | +300                |
| medium vs easy | +39.6 ± 3.8   | 71.2%  | 29.0%  | +20                 |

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

The weights were set by head-to-head runs: a candidate against the current version with everything else the same. Only clear gains were kept.

- **`MEDIUM_DECLARING`** (B-07):
  - `overShade` of 1 trick beat 0.5.
  - A larger `pull` (how far playing toward a declaration pulls the result) won more. It did so by declaring zero in about a quarter of rounds, which pays only because these bots barely punish zeros. It was kept moderate on purpose.
- **`EVALUATION_WEIGHTS`** (B-02): hand-set, not yet tuned.

Known weaknesses, for the tuning ticket in `docs/PLAN.md`:

- In Under rounds, the auction winner takes about 1.1 tricks more than its bid and makes only about 25% of its contracts. Both Easy and Medium win the auction with a bid cheaper than their estimate, and the declaration is fixed at the bid.

## Measuring a change

- **Benchmark:** `pnpm bench` for the head-to-head edges.
- **Per-seat statistics:** `pnpm sim --games 400 --bots medium,easy,medium,easy` gives contracts and zeros made, Over rate and cancel rate. The output is per seat, so also run it with the seats swapped.
- **Sanity check:** `--check` on any sim run also verifies that every game replays exactly.
