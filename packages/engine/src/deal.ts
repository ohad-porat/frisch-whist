import { type Card, DECK_SIZE } from "./cards.js";
import { EMPTY_HAND, type Hand, addCard } from "./hand.js";
import { type RngState, shuffle } from "./rng.js";
import { PLAYER_COUNT, type PerPlayer } from "./seating.js";

export const HAND_SIZE = DECK_SIZE / PLAYER_COUNT;

/** One hand per seat, indexed by player 0–3. */
export type Hands = PerPlayer<Hand>;

export interface Deal {
  readonly hands: Hands;
  readonly rng: RngState;
}

const DECK: readonly Card[] = Array.from({ length: DECK_SIZE }, (_, card) => card);

/**
 * Shuffles a full deck and deals 13 cards to each of the 4 seats.
 *
 * Card `k` of the shuffled deck goes to seat `k % 4`. The shuffle is uniform,
 * so this is statistically identical to dealing one at a time starting to the
 * dealer's right; keeping it independent of the dealer keeps this function simple.
 */
export function dealHands(rng: RngState): Deal {
  const { value: deck, rng: next } = shuffle(DECK, rng);
  const handForSeat = (seat: number): Hand =>
    deck.reduce(
      (hand, card, index) => (index % PLAYER_COUNT === seat ? addCard(hand, card) : hand),
      EMPTY_HAND,
    );
  return { hands: [handForSeat(0), handForSeat(1), handForSeat(2), handForSeat(3)], rng: next };
}
