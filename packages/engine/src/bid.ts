import { Suit } from "./cards.js";
import type { RulesConfig } from "./config.js";

/**
 * Bids. A bid is a number of tricks plus a strain: No Trump or one of the
 * four suits. In the auction No Trump is the lowest strain and spades the
 * highest: No Trump < clubs < diamonds < hearts < spades.
 *
 * No Trump is encoded as -1 so that auction order is plain numeric order and
 * a suit strain equals its `Suit` value (the trump suit is the strain itself).
 */

export const NO_TRUMP = -1;

/** {@link NO_TRUMP} (-1) or a suit (0–3). */
export type Strain = typeof NO_TRUMP | Suit;

/** All strains, low to high in auction order. */
export const STRAINS: readonly Strain[] = [
  NO_TRUMP,
  Suit.Clubs,
  Suit.Diamonds,
  Suit.Hearts,
  Suit.Spades,
];

export interface Bid {
  readonly tricks: number;
  readonly strain: Strain;
}

/** Minimum number of tricks in a bid before any frisch. */
export const BASE_MINIMUM_BID = 5;

/** The most tricks anyone can bid (or declare). */
export const MAX_TRICKS = 13;

/** 13 spades: cannot be outbid. */
export const HIGHEST_BID: Bid = Object.freeze({ tricks: MAX_TRICKS, strain: Suit.Spades });

export function isStrain(value: unknown): value is Strain {
  return value === NO_TRUMP || value === 0 || value === 1 || value === 2 || value === 3;
}

/** Negative if `a` is lower than `b`, zero if equal, positive if higher (tricks first, then strain). */
export function compareBids(a: Bid, b: Bid): number {
  return a.tricks - b.tricks || a.strain - b.strain;
}

export function isHigherBid(a: Bid, b: Bid): boolean {
  return compareBids(a, b) > 0;
}

/**
 * The fewest tricks a bid may name: 5, plus 1 per frisch already played in
 * this deal unless the `raiseMinimumBidAfterFrisch` house rule is off.
 */
export function minimumBidTricks(rules: RulesConfig, frischCount: number): number {
  return rules.raiseMinimumBidAfterFrisch ? BASE_MINIMUM_BID + frischCount : BASE_MINIMUM_BID;
}
