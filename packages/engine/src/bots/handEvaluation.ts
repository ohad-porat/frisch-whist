import { NO_TRUMP, STRAINS, type Strain } from "../bid.js";
import { RANKS_PER_SUIT, SUITS, type Suit } from "../cards.js";
import { type Hand, countInSuit, suitMask } from "../hand.js";

/**
 * Hand evaluation: how many tricks a hand can expect to take in each strain.
 *
 * Shared by the bots for bidding and declaring. It looks only at the bot's
 * own hand; using cards seen during play is the card tracker's job (B-05).
 *
 * Israeli Whist has four players and no partners, so the estimates are more
 * cautious than bridge hand evaluation: an unprotected honor rarely survives,
 * long side suits get trumped early, and long suits rarely get to run in No
 * Trump because three opponents keep leading their own suits.
 *
 * Every suit is scored by position: its cards sorted from highest down, and
 * for each position `j`, how many higher cards of that suit someone else
 * holds (`above`). Scoring by position keeps the estimate monotone: replacing
 * a card with a higher one of the same suit never lowers it.
 *
 * Estimates are fractional and lie in 0–13; each bot rounds them its own way.
 */

/** Tunable weights. Bot heuristics, not house rules, so they live here rather than in `RulesConfig`. */
export const EVALUATION_WEIGHTS = {
  /**
   * Chance that a card wins a trick, by how many higher cards of its suit
   * others hold (index 0–3; more than 3 counts as 0), when the card has at
   * least that many lower cards to give up first ("guarded").
   */
  guardedHonor: [1, 0.75, 0.4, 0.15],
  /** The same for a card without enough lower cards to protect it. */
  bareHonor: [1, 0.25, 0.05, 0],
  /** Value of each trump from the 5th one down, when not already a sure winner. */
  trumpLength: 0.9,
  /** Value of each card from the 5th one down in No Trump. */
  noTrumpLength: 0.5,
  /** Value of each possible ruff (void: 3, singleton: 2, doubleton: 1). */
  ruff: 0.5,
} as const;

/** Positions from this one on (0-based, the 5th card) count as length tricks. */
const LENGTH_FROM_POSITION = 4;

/** The strain with the best estimate for a hand. */
export interface StrainEstimate {
  readonly strain: Strain;
  readonly tricks: number;
}

/** Expected tricks for `hand` with `strain` as trump (or No Trump), in 0–13. */
export function estimateTricks(hand: Hand, strain: Strain): number {
  const total = strain === NO_TRUMP ? noTrumpTricks(hand) : trumpTricks(hand, strain);
  return Math.min(Math.max(total, 0), RANKS_PER_SUIT);
}

/**
 * The strain with the highest estimate. On a tie the higher strain wins,
 * since the same number of tricks is a higher bid in a higher strain.
 */
export function bestStrain(hand: Hand): StrainEstimate {
  let best: StrainEstimate = { strain: NO_TRUMP, tricks: estimateTricks(hand, NO_TRUMP) };
  for (const strain of STRAINS) {
    const tricks = estimateTricks(hand, strain);
    if (tricks >= best.tricks) {
      best = { strain, tricks };
    }
  }
  return best;
}

function noTrumpTricks(hand: Hand): number {
  let total = 0;
  for (const suit of SUITS) {
    total += suitTricks(hand, suit, EVALUATION_WEIGHTS.noTrumpLength);
  }
  return total;
}

function trumpTricks(hand: Hand, trump: Suit): number {
  const trumps = countInSuit(hand, trump);
  let side = 0;
  let ruffs = 0;
  for (const suit of SUITS) {
    if (suit === trump) {
      continue;
    }
    const length = countInSuit(hand, suit);
    side += Math.min(suitTricks(hand, suit, 0), sideSuitCap(length));
    ruffs += Math.max(0, 3 - length);
  }
  // Trump winners and ruffs together can never exceed the number of trumps held.
  const trumpWinners = suitTricks(hand, trump, EVALUATION_WEIGHTS.trumpLength);
  const fromTrumps = Math.min(trumpWinners + ruffs * EVALUATION_WEIGHTS.ruff, trumps);
  return side + fromTrumps;
}

/**
 * How many rounds of a side suit are likely to go by before someone is out
 * of it and trumps. The other three players share `13 - length` cards, and
 * the shortest of them usually holds about one card fewer than the average.
 * The first round always counts.
 */
function sideSuitCap(length: number): number {
  return Math.max(1, (RANKS_PER_SUIT - length) / 3 - 1);
}

/**
 * Tricks from one suit, ignoring ruffs: each position scores the better of
 * its high-card value and, from the 5th card on, `lengthValue`.
 */
function suitTricks(hand: Hand, suit: Suit, lengthValue: number): number {
  const mask = suitMask(hand, suit);
  const length = countInSuit(hand, suit);
  let total = 0;
  let position = 0;
  for (let rank = RANKS_PER_SUIT - 1; rank >= 0; rank--) {
    if ((mask & (1 << rank)) === 0) {
      continue;
    }
    const above = RANKS_PER_SUIT - 1 - rank - position;
    const lowerCards = length - 1 - position;
    const table =
      lowerCards >= above ? EVALUATION_WEIGHTS.guardedHonor : EVALUATION_WEIGHTS.bareHonor;
    const highCard = table[above] ?? 0;
    const lengthTrick = position >= LENGTH_FROM_POSITION ? lengthValue : 0;
    total += Math.max(highCard, lengthTrick);
    position++;
  }
  return total;
}
