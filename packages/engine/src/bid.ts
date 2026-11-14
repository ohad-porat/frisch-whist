import { Suit } from "./cards.js";

/**
 * Bids. A bid is a number of tricks plus a strain: one of the four suits or
 * No Trump. Strains are numbered so that the auction order
 * (clubs < diamonds < hearts < spades < No Trump) is plain numeric order.
 */

export const NO_TRUMP = 4;

/** A suit (0–3) or {@link NO_TRUMP} (4). */
export type Strain = Suit | typeof NO_TRUMP;

/** All strains, low to high in auction order. */
export const STRAINS: readonly Strain[] = [
  Suit.Clubs,
  Suit.Diamonds,
  Suit.Hearts,
  Suit.Spades,
  NO_TRUMP,
];

export interface Bid {
  readonly tricks: number;
  readonly strain: Strain;
}
