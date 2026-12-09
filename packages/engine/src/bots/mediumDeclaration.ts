import type { Action, DeclareAction } from "../actions.js";
import { MAX_TRICKS } from "../bid.js";
import { roundTypeOf } from "../declaration.js";
import type { RoundType } from "../events.js";
import { contractScore } from "../scoring.js";
import type { DeclarationView } from "../view.js";
import { EVALUATION_WEIGHTS, type EvaluationWeights, estimateTricks } from "./handEvaluation.js";
import { findLegal } from "./playHelpers.js";

const BOT = "medium";

/**
 * Tunable weights of the Medium bot's declaring, set by head-to-head sim
 * runs against Easy-style declaring (same play). A larger `pull` wins more
 * against these bots by declaring zero in about a quarter of rounds, which
 * only pays while nobody punishes zeros; it is kept moderate on purpose.
 */
export const MEDIUM_DECLARING = {
  /** Spread (standard deviation, in tricks) of the tricks it expects to take. */
  spread: 0.5,
  /**
   * How far playing toward its declaration pulls the tricks it takes from the
   * hand's estimate toward the declaration (0: not at all, 1: all the way).
   */
  pull: 0.6,
  /** Tricks taken off the estimate when the round looks Over. */
  overShade: 1,
  /** What a player who has not declared yet is expected to declare. */
  expectedDeclaration: 3.25,
} as const;

export type DeclaringWeights = { readonly [K in keyof typeof MEDIUM_DECLARING]: number };

/**
 * The legal declaration with the best expected score.
 *
 * For each value it may declare, the bot predicts the round type: exact for
 * the last declarer (its value decides it), otherwise from the declarations
 * so far, the value itself and `expectedDeclaration` for each player still
 * to declare. In a round that looks Over it expects to take `overShade`
 * fewer tricks than its hand estimate, since someone must fall short. It
 * then scores the value against a spread of trick counts with the engine's
 * own `contractScore`, so a zero (worth +50 in Under, +25 in Over) is chosen
 * exactly when it pays. Ties go to the lower value.
 */
export function chooseMediumDeclaration(
  view: DeclarationView,
  legal: readonly Action[],
  weights: DeclaringWeights = MEDIUM_DECLARING,
  evaluation: EvaluationWeights = EVALUATION_WEIGHTS,
): Action {
  const estimate = estimateTricks(view.hand, view.contract.bid.strain, evaluation);
  const declared = view.declarations.filter((d): d is number => d !== null);
  const declaredSum = declared.reduce((a, b) => a + b, 0);
  const stillToDeclare = view.declarations.length - declared.length - 1;

  let best: DeclareAction | undefined;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const action of legal) {
    if (action.type !== "declare") {
      continue;
    }
    const projected = declaredSum + action.tricks + stillToDeclare * weights.expectedDeclaration;
    const roundType = roundTypeOf(projected);
    const mean = roundType === "over" ? estimate - weights.overShade : estimate;
    const score = expectedScore(action.tricks, mean, roundType, weights);
    if (
      score > bestScore ||
      (score === bestScore && best !== undefined && action.tricks < best.tricks)
    ) {
      best = action;
      bestScore = score;
    }
  }
  return best ?? findLegal(legal, () => false, view, BOT);
}

/**
 * The expected score of declaring `declared` with a hand expected to take
 * `mean` tricks. Tricks taken follow a discrete normal spread over 0–13,
 * centred between `mean` and `declared` (`pull` of the way), since the bot
 * plays toward what it declared.
 */
export function expectedScore(
  declared: number,
  mean: number,
  roundType: RoundType,
  weights: DeclaringWeights = MEDIUM_DECLARING,
): number {
  const centre = mean + weights.pull * (declared - mean);
  const variance = 2 * weights.spread * weights.spread;
  let total = 0;
  let weightSum = 0;
  for (let taken = 0; taken <= MAX_TRICKS; taken++) {
    const weight = Math.exp(-((taken - centre) ** 2) / variance);
    total += weight * contractScore(declared, taken, roundType);
    weightSum += weight;
  }
  return total / weightSum;
}
