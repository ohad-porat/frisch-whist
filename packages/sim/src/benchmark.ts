import { type BotLevel, type PerPlayer, PLAYERS } from "@frisch-whist/engine";

import type { SimGame } from "./runGame.js";
import { type GameSetup, type PlayGame, simulateOne } from "./simulation.js";

/**
 * Head-to-head benchmark of bot levels, seat-balanced: every seed is played
 * twice, once as A,B,A,B and once as B,A,B,A, so neither side gets the
 * better seats or the better deals. Deterministic: the same commit always
 * plays the same games.
 */

export interface Matchup {
  readonly a: BotLevel;
  readonly b: BotLevel;
  /**
   * The gate: A must beat B by at least this many points per game. Set well
   * below the measured edge (see docs/BOTS.md), so tuning does not trip it
   * but a real regression does.
   */
  readonly minEdge: number;
}

export const BENCHMARK_MATCHUPS: readonly Matchup[] = [
  { a: "easy", b: "random", minEdge: 300 },
  { a: "medium", b: "easy", minEdge: 20 },
];

export interface BenchmarkOptions extends Omit<GameSetup, "bots"> {
  /** Seeds to play; each is played once per seating. */
  readonly games: number;
  readonly seed: number;
}

export interface MatchupResult {
  readonly matchup: Matchup;
  /** Seeds where both seatings finished (not stopped by a safety cap). */
  readonly pairs: number;
  /** Seeds left out because a seating hit a safety cap. */
  readonly capped: number;
  /** Mean points per game of an A seat minus a B seat, over the pairs. */
  readonly edge: number;
  /** Half-width of the 95% confidence interval of `edge`. */
  readonly margin: number;
  /** Share of finished games an A (or B) seat won; ties count for both. */
  readonly winRateA: number;
  readonly winRateB: number;
  readonly passed: boolean;
}

/** Plays one matchup. `play` is `simulateOne` outside tests. */
export function runMatchup(
  matchup: Matchup,
  options: BenchmarkOptions,
  play: PlayGame = simulateOne,
): MatchupResult {
  const { a, b } = matchup;
  const seatings: readonly PerPlayer<BotLevel>[] = [
    [a, b, a, b],
    [b, a, b, a],
  ];
  const edges: number[] = [];
  let capped = 0;
  let winsA = 0;
  let winsB = 0;
  for (let i = 0; i < options.games; i++) {
    const seed = options.seed + i;
    const games = seatings.map((bots) => play({ ...options, bots }, seed));
    if (games.some((game) => game.outcome !== "finished")) {
      capped++;
      continue;
    }
    let pairEdge = 0;
    for (const [index, game] of games.entries()) {
      const aSeats = PLAYERS.filter((p) => seatings[index]?.[p] === a);
      const result = sideResult(game, aSeats);
      pairEdge += result.edge / games.length;
      winsA += result.aWon ? 1 : 0;
      winsB += result.bWon ? 1 : 0;
    }
    edges.push(pairEdge);
  }
  const finishedGames = edges.length * seatings.length;
  const edge = mean(edges);
  return {
    matchup,
    pairs: edges.length,
    capped,
    edge,
    margin: confidenceMargin(edges, edge),
    winRateA: finishedGames === 0 ? 0 : winsA / finishedGames,
    winRateB: finishedGames === 0 ? 0 : winsB / finishedGames,
    passed: edges.length > 0 && edge >= matchup.minEdge,
  };
}

/** Runs every matchup in `BENCHMARK_MATCHUPS` (or `matchups`). */
export function runBenchmark(
  options: BenchmarkOptions,
  matchups: readonly Matchup[] = BENCHMARK_MATCHUPS,
): MatchupResult[] {
  return matchups.map((matchup) => runMatchup(matchup, options));
}

/** One finished game from side A's view: A seats' mean score minus B seats', and who won. */
function sideResult(
  game: SimGame,
  aSeats: readonly number[],
): { edge: number; aWon: boolean; bWon: boolean } {
  const last = game.events.at(-1);
  if (last?.type !== "gameOver") {
    throw new Error(`finished game without a gameOver event (seed ${String(game.record.seed)})`);
  }
  const isA = (p: number) => aSeats.includes(p);
  const aScores = PLAYERS.filter(isA).map((p) => last.scores[p]);
  const bScores = PLAYERS.filter((p) => !isA(p)).map((p) => last.scores[p]);
  return {
    edge: mean(aScores) - mean(bScores),
    aWon: last.winners.some(isA),
    bWon: last.winners.some((p) => !isA(p)),
  };
}

const mean = (values: readonly number[]): number =>
  values.length === 0 ? 0 : values.reduce((x, y) => x + y, 0) / values.length;

/** 1.96 standard errors of the mean: a normal 95% interval, fine for hundreds of pairs. */
function confidenceMargin(values: readonly number[], average: number): number {
  if (values.length < 2) {
    return 0;
  }
  const variance =
    values.reduce((total, value) => total + (value - average) ** 2, 0) / (values.length - 1);
  return 1.96 * Math.sqrt(variance / values.length);
}
