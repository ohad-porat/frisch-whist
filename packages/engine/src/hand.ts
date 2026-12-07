import {
  type Card,
  DECK_SIZE,
  RANKS_PER_SUIT,
  SUITS,
  type Suit,
  formatCard,
  parseCard,
} from "./cards.js";

/**
 * A set of cards as a 52-bit mask: bit `card` is set when the card is in the set.
 *
 * Why a plain `number` and not a `bigint` or a pair of 32-bit ints:
 * - 52 bits fit exactly within JavaScript's 53-bit safe integer range.
 * - A primitive is immutable and copied by value, so cloning game state for
 *   bot search costs nothing.
 * - `bigint` is much slower in hot loops.
 *
 * JS bitwise operators truncate to 32 bits, so the operations below use
 * arithmetic with powers of two instead (exact in floating point for these
 * magnitudes). Each suit occupies 13 consecutive bits, so a suit's slice fits
 * in 32 bits and can use normal bitwise operators.
 */
export type Hand = number;

export const EMPTY_HAND: Hand = 0;
export const FULL_DECK: Hand = 2 ** DECK_SIZE - 1;

const SUIT_SPAN = 2 ** RANKS_PER_SUIT;

export function hasCard(hand: Hand, card: Card): boolean {
  return Math.floor(hand / 2 ** card) % 2 === 1;
}

/** Returns the hand with `card` added (unchanged if already present). */
export function addCard(hand: Hand, card: Card): Hand {
  return hasCard(hand, card) ? hand : hand + 2 ** card;
}

/** Returns the hand with `card` removed (unchanged if absent). */
export function removeCard(hand: Hand, card: Card): Hand {
  return hasCard(hand, card) ? hand - 2 ** card : hand;
}

/**
 * The 13-bit mask of one suit: bit `rank` is set when that rank of the suit is
 * in the hand. Safe to use with 32-bit bitwise operators.
 */
export function suitMask(hand: Hand, suit: Suit): number {
  return Math.floor(hand / 2 ** (suit * RANKS_PER_SUIT)) % SUIT_SPAN;
}

/** Number of cards of `suit` in the hand. */
export function countInSuit(hand: Hand, suit: Suit): number {
  return popcount32(suitMask(hand, suit));
}

/** Number of cards in the hand. */
export function countCards(hand: Hand): number {
  let total = 0;
  for (const suit of SUITS) {
    total += countInSuit(hand, suit);
  }
  return total;
}

/** The cards of `hand` that are not in `remove`. */
export function handWithout(hand: Hand, remove: Hand): Hand {
  let result = EMPTY_HAND;
  for (const suit of SUITS) {
    result += (suitMask(hand, suit) & ~suitMask(remove, suit)) * 2 ** (suit * RANKS_PER_SUIT);
  }
  return result;
}

/** The cards in the hand, ascending (clubs first, two to ace within a suit). */
export function handToCards(hand: Hand): Card[] {
  const cards: Card[] = [];
  for (const suit of SUITS) {
    let mask = suitMask(hand, suit);
    const base = suit * RANKS_PER_SUIT;
    while (mask !== 0) {
      const lowest = mask & -mask;
      cards.push(base + 31 - Math.clz32(lowest));
      mask ^= lowest;
    }
  }
  return cards;
}

/** The cards of one suit in the hand, ascending by rank. */
export function cardsInSuit(hand: Hand, suit: Suit): Card[] {
  return handToCards(suitMask(hand, suit) * 2 ** (suit * RANKS_PER_SUIT));
}

export function handFromCards(cards: Iterable<Card>): Hand {
  let hand = EMPTY_HAND;
  for (const card of cards) {
    hand = addCard(hand, card);
  }
  return hand;
}

// --- Text format (tests, sim transcripts; not user-facing UI) -------------

/** Parses space-separated cards, e.g. `"AS KS 10H 2C"`. Empty string → empty hand. */
export function parseHand(text: string): Hand {
  const tokens = text
    .trim()
    .split(/\s+/)
    .filter((token) => token !== "");
  return handFromCards(tokens.map(parseCard));
}

/** Formats a hand as space-separated cards in ascending order. */
export function formatHand(hand: Hand): string {
  return handToCards(hand).map(formatCard).join(" ");
}

function popcount32(value: number): number {
  let v = value - ((value >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}
