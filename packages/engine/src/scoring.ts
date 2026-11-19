import type { ActionResult } from "./actions.js";
import { roundTypeOf } from "./declaration.js";
import type { GameEvent, RoundType } from "./events.js";
import { isGameOver, winnersOf } from "./gameEnd.js";
import { baseOf, startDeal } from "./round.js";
import { PLAYERS, perPlayer, playerToRight } from "./seating.js";
import type { GameBase, GameOverState, PlayState } from "./state.js";

/**
 * Scoring and round end (RULES.md §5–6).
 *
 * The score functions are pure so bots can use them to evaluate outcomes.
 */

const MADE_BONUS = 10;
const MISS_PENALTY_PER_TRICK = 10;
const ZERO_MADE_UNDER = 50;
const ZERO_MADE_OVER = 25;
const ZERO_FAILED = -50;
const ZERO_FAILED_PER_EXTRA_TRICK = 10;

/** Whether a player took exactly the tricks they declared. A failed zero never counts as made. */
export function madeContract(declared: number, taken: number): boolean {
  return taken === declared;
}

/**
 * One player's score for a round:
 * - made 1–13: tricks² + 10
 * - missed: −10 per trick of difference
 * - zero made: +50 in an Under round, +25 in an Over round
 * - zero failed: −50, then +10 per trick after the first, with no cap
 */
export function contractScore(declared: number, taken: number, roundType: RoundType): number {
  if (declared === 0) {
    if (taken === 0) {
      return roundType === "under" ? ZERO_MADE_UNDER : ZERO_MADE_OVER;
    }
    return ZERO_FAILED + ZERO_FAILED_PER_EXTRA_TRICK * (taken - 1);
  }
  if (madeContract(declared, taken)) {
    return declared * declared + MADE_BONUS;
  }
  return -MISS_PENALTY_PER_TRICK * Math.abs(taken - declared);
}

/**
 * All 13 tricks are played: score the round, or cancel it when nobody made
 * their contract, then deal the next one or end the game.
 *
 * A scored round advances the round counter and passes the deal to the right.
 * A cancelled round leaves scores unchanged; by default the same dealer deals
 * again without counting it, or with `cancelledRound: "count"` it counts as a
 * round and the deal passes as usual. Only counted rounds can end the game.
 */
export function endRound(state: PlayState, events: readonly GameEvent[]): ActionResult {
  const { declarations, tricksWon } = state;
  const anyMade = PLAYERS.some((p) => madeContract(declarations[p], tricksWon[p]));
  const base = baseOf(state);
  const nextRound: GameBase = {
    ...base,
    roundsPlayed: base.roundsPlayed + 1,
    dealer: playerToRight(base.dealer),
  };

  if (!anyMade) {
    const counted = state.config.rules.cancelledRound === "count";
    const cancelled: GameEvent[] = [...events, { type: "roundCancelled", tricksWon, counted }];
    return counted ? continueGame(nextRound, cancelled) : deal(base, cancelled, true);
  }

  const total = declarations.reduce((sum, tricks) => sum + tricks, 0);
  const roundType = roundTypeOf(total);
  const scoreChanges = perPlayer((p) => contractScore(declarations[p], tricksWon[p], roundType));
  const scores = perPlayer((p) => base.scores[p] + scoreChanges[p]);
  return continueGame({ ...nextRound, scores }, [
    ...events,
    { type: "roundScored", tricksWon, scoreChanges, scores },
  ]);
}

/** After a counted round: end the game if its end condition is met, otherwise deal the next round. */
function continueGame(base: GameBase, events: GameEvent[]): ActionResult {
  if (!isGameOver(base.config.end, base.roundsPlayed, base.scores)) {
    return deal(base, events, false);
  }
  const winners = winnersOf(base.scores);
  const state: GameOverState = { ...base, phase: "gameOver", winners };
  return {
    ok: true,
    state,
    events: [...events, { type: "gameOver", winners, scores: base.scores }],
  };
}

/** Deals the next hands. `redeal`: the same dealer deals again and no round is counted. */
function deal(base: GameBase, events: GameEvent[], redeal: boolean): ActionResult {
  const next = startDeal(base, redeal);
  return { ok: true, state: next.state, events: [...events, ...next.events] };
}
