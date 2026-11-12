import { EngineError } from "./errors.js";

/**
 * Card encoding.
 *
 * A card is an integer 0–51: `suit * 13 + rank`.
 * Suits are ordered as in the auction (clubs < diamonds < hearts < spades),
 * ranks run from 0 (two) to 12 (ace), so a higher integer within a suit is
 * always a stronger card.
 */

/** A card as an integer 0–51. */
export type Card = number;

/** Suit index 0–3; see {@link Suit}. */
export type Suit = 0 | 1 | 2 | 3;

/** Rank index 0 (two) to 12 (ace); see {@link Rank}. */
export type Rank = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export const Suit = {
  Clubs: 0,
  Diamonds: 1,
  Hearts: 2,
  Spades: 3,
} as const satisfies Record<string, Suit>;

export const Rank = {
  Two: 0,
  Three: 1,
  Four: 2,
  Five: 3,
  Six: 4,
  Seven: 5,
  Eight: 6,
  Nine: 7,
  Ten: 8,
  Jack: 9,
  Queen: 10,
  King: 11,
  Ace: 12,
} as const satisfies Record<string, Rank>;

export const SUIT_COUNT = 4;
export const RANKS_PER_SUIT = 13;
export const DECK_SIZE = SUIT_COUNT * RANKS_PER_SUIT;

/** All suits, low to high. */
export const SUITS: readonly Suit[] = [Suit.Clubs, Suit.Diamonds, Suit.Hearts, Suit.Spades];

export function makeCard(suit: Suit, rank: Rank): Card {
  return suit * RANKS_PER_SUIT + rank;
}

export function suitOf(card: Card): Suit {
  return Math.floor(card / RANKS_PER_SUIT) as Suit;
}

export function rankOf(card: Card): Rank {
  return (card % RANKS_PER_SUIT) as Rank;
}

export function isCard(value: number): value is Card {
  return Number.isInteger(value) && value >= 0 && value < DECK_SIZE;
}

// --- Text format (tests, sim transcripts; not user-facing UI) -------------

const RANK_SYMBOLS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"] as const;
const SUIT_SYMBOLS = ["C", "D", "H", "S"] as const;

/** Formats a card as rank + suit letter, e.g. `"AS"`, `"10H"`, `"2C"`. */
export function formatCard(card: Card): string {
  if (!isCard(card)) {
    throw new EngineError("INVALID_CARD", { card });
  }
  return `${RANK_SYMBOLS[rankOf(card)]}${SUIT_SYMBOLS[suitOf(card)]}`;
}

/**
 * Parses a card written as rank + suit letter (`"AS"`, `"10H"`, `"2c"`).
 * Case-insensitive. Throws `EngineError("INVALID_CARD_TEXT")` on bad input.
 */
export function parseCard(text: string): Card {
  const upper = text.trim().toUpperCase();
  const rank = RANK_SYMBOLS.indexOf(upper.slice(0, -1) as (typeof RANK_SYMBOLS)[number]);
  const suit = SUIT_SYMBOLS.indexOf(upper.slice(-1) as (typeof SUIT_SYMBOLS)[number]);
  if (rank < 0 || suit < 0) {
    throw new EngineError("INVALID_CARD_TEXT", { text });
  }
  return makeCard(suit as Suit, rank as Rank);
}
