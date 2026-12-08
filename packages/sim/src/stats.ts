import {
  type GameEvent,
  PLAYERS,
  type PerPlayer,
  madeContract,
  perPlayer,
} from "@frisch-whist/engine";

import type { SimGame } from "./runGame.js";

/**
 * Statistics over many simulated games, computed from the event logs only:
 * the same source a replay or a transcript uses, so they cannot drift apart.
 *
 * Collect with `createStats` + `addGame` one game at a time, so a long run
 * never holds every event log in memory, then `summarize`.
 */

/** Running totals; internal to this module. */
export interface StatsAccumulator {
  games: number;
  redealCapSeeds: number[];
  roundCapSeeds: number[];
  /** Over finished games only. */
  finished: number;
  scoreTotals: number[];
  wins: number[];
  rounds: number[];
  deals: number[];
  actions: number[];
  /** Over every game, capped or not. */
  allDeals: number;
  dealsWithFrisch: number;
  frisches: number;
  /** All-pass after the last allowed frisch: the same dealer deals again. */
  passOutRedeals: number;
  playedOut: number;
  cancelled: number;
  overRounds: number;
  /** Per seat, over every played-out round. */
  contractsMade: number[];
  zerosDeclared: number[];
  zerosMade: number[];
}

export function createStats(): StatsAccumulator {
  return {
    games: 0,
    redealCapSeeds: [],
    roundCapSeeds: [],
    finished: 0,
    scoreTotals: [0, 0, 0, 0],
    wins: [0, 0, 0, 0],
    rounds: [],
    deals: [],
    actions: [],
    allDeals: 0,
    dealsWithFrisch: 0,
    frisches: 0,
    passOutRedeals: 0,
    playedOut: 0,
    cancelled: 0,
    overRounds: 0,
    contractsMade: [0, 0, 0, 0],
    zerosDeclared: [0, 0, 0, 0],
    zerosMade: [0, 0, 0, 0],
  };
}

/** Adds one game to `stats` (mutates the accumulator, not the game). */
export function addGame(stats: StatsAccumulator, game: SimGame): void {
  stats.games++;
  const deals = countEvents(stats, game.events);
  if (game.outcome === "redealCap") {
    stats.redealCapSeeds.push(game.record.seed);
    return;
  }
  if (game.outcome === "roundCap") {
    stats.roundCapSeeds.push(game.record.seed);
    return;
  }
  const last = game.events.at(-1);
  if (last?.type !== "gameOver") {
    throw new Error(`finished game without a gameOver event (seed ${String(game.record.seed)})`);
  }
  stats.finished++;
  for (const player of PLAYERS) {
    stats.scoreTotals[player] = (stats.scoreTotals[player] ?? 0) + last.scores[player];
  }
  for (const winner of last.winners) {
    stats.wins[winner] = (stats.wins[winner] ?? 0) + 1;
  }
  stats.rounds.push(game.state.roundsPlayed);
  stats.deals.push(deals);
  stats.actions.push(game.record.actions.length);
}

/** Counts per-deal and per-round events; returns the number of deals. */
function countEvents(stats: StatsAccumulator, events: readonly GameEvent[]): number {
  let deals = 0;
  let frischInDeal = false;
  let declarations: number[] = [0, 0, 0, 0];
  let previous: GameEvent | undefined;
  for (const event of events) {
    switch (event.type) {
      case "dealt":
        deals++;
        frischInDeal = false;
        declarations = [0, 0, 0, 0];
        if (event.redeal && previous?.type !== "roundCancelled") {
          stats.passOutRedeals++;
        }
        break;
      case "frischStarted":
        stats.frisches++;
        if (!frischInDeal) {
          frischInDeal = true;
          stats.dealsWithFrisch++;
        }
        break;
      case "auctionWon":
        // The winner's declaration is its bid; it never emits a "declared" event.
        declarations[event.contract.player] = event.contract.bid.tricks;
        break;
      case "declared":
        declarations[event.player] = event.tricks;
        break;
      case "declarationsCompleted":
        if (event.roundType === "over") {
          stats.overRounds++;
        }
        break;
      case "roundScored":
        stats.playedOut++;
        countContracts(stats, declarations, event.tricksWon);
        break;
      case "roundCancelled":
        stats.playedOut++;
        stats.cancelled++;
        // Nobody made their contract, by definition; zeros still count as declared.
        countContracts(stats, declarations, undefined);
        break;
      default:
        break;
    }
    previous = event;
  }
  stats.allDeals += deals;
  return deals;
}

/** Adds one played-out round's contracts; `tricksWon` is undefined when it was cancelled. */
function countContracts(
  stats: StatsAccumulator,
  declarations: readonly number[],
  tricksWon: PerPlayer<number> | undefined,
): void {
  for (const player of PLAYERS) {
    const declared = declarations[player] ?? 0;
    const made = tricksWon !== undefined && madeContract(declared, tricksWon[player]);
    if (made) {
      stats.contractsMade[player] = (stats.contractsMade[player] ?? 0) + 1;
    }
    if (declared === 0) {
      stats.zerosDeclared[player] = (stats.zerosDeclared[player] ?? 0) + 1;
      if (made) {
        stats.zerosMade[player] = (stats.zerosMade[player] ?? 0) + 1;
      }
    }
  }
}

export interface Range {
  readonly mean: number;
  readonly min: number;
  readonly max: number;
}

export interface SimStats {
  readonly games: number;
  readonly finished: number;
  /** Seeds of games stopped by each safety cap, for reproducing them. */
  readonly redealCapSeeds: readonly number[];
  readonly roundCapSeeds: readonly number[];
  /** Mean final score per seat, over finished games. */
  readonly meanScore: PerPlayer<number>;
  /** Mean final score over all seats. */
  readonly meanScoreAll: number;
  /** Share of finished games each seat won (ties count for every winner). */
  readonly winRate: PerPlayer<number>;
  readonly rounds: Range;
  readonly deals: Range;
  readonly actions: Range;
  /** Share of deals with at least one frisch. */
  readonly frischRate: number;
  readonly frischesPerDeal: number;
  /** Share of deals that ended in an all-pass redeal. */
  readonly passOutRedealRate: number;
  /** Share of played-out rounds (13 tricks) that were cancelled. */
  readonly cancelRate: number;
  /** Share of played-out rounds that were Over. */
  readonly overRate: number;
  /** Per seat: share of played-out rounds in which it took exactly its declaration. */
  readonly contractRate: PerPlayer<number>;
  /** Per seat: zeros declared, over every played-out round. */
  readonly zerosDeclared: PerPlayer<number>;
  /** Per seat: share of its declared zeros that it made. */
  readonly zeroRate: PerPlayer<number>;
}

export function summarize(stats: StatsAccumulator): SimStats {
  const { finished } = stats;
  return {
    games: stats.games,
    finished,
    redealCapSeeds: [...stats.redealCapSeeds],
    roundCapSeeds: [...stats.roundCapSeeds],
    meanScore: perPlayer((p) => ratio(stats.scoreTotals[p] ?? 0, finished)),
    meanScoreAll: ratio(sum(stats.scoreTotals), finished * PLAYERS.length),
    winRate: perPlayer((p) => ratio(stats.wins[p] ?? 0, finished)),
    rounds: range(stats.rounds),
    deals: range(stats.deals),
    actions: range(stats.actions),
    frischRate: ratio(stats.dealsWithFrisch, stats.allDeals),
    frischesPerDeal: ratio(stats.frisches, stats.allDeals),
    passOutRedealRate: ratio(stats.passOutRedeals, stats.allDeals),
    cancelRate: ratio(stats.cancelled, stats.playedOut),
    overRate: ratio(stats.overRounds, stats.playedOut),
    contractRate: perPlayer((p) => ratio(stats.contractsMade[p] ?? 0, stats.playedOut)),
    zerosDeclared: perPlayer((p) => stats.zerosDeclared[p] ?? 0),
    zeroRate: perPlayer((p) => ratio(stats.zerosMade[p] ?? 0, stats.zerosDeclared[p] ?? 0)),
  };
}

const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);

/** `part / whole`, or 0 when there is nothing to divide by. */
const ratio = (part: number, whole: number): number => (whole === 0 ? 0 : part / whole);

function range(values: readonly number[]): Range {
  if (values.length === 0) {
    return { mean: 0, min: 0, max: 0 };
  }
  // A loop rather than Math.min(...values): runs may have more games than the spread limit.
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  return { mean: sum(values) / values.length, min, max };
}
