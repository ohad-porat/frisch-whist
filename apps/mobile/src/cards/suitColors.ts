import { Suit } from "@frisch-whist/engine";

import type { DeckColors } from "../settings/settings";

/**
 * The colour of each suit's symbol where the app draws one on white, as
 * on the cards (A-12, A-18). Diamonds and clubs take the colours of the
 * four-colour faces (scripts/fourColorFaces.mjs); a test keeps them equal.
 */
/** The faces' black: text drawn on a card, such as a bid picker's numbers. */
export const CARD_INK = "#1b1b1b";
/** The faces' white, for controls drawn like a card. */
export const CARD_WHITE = "#ffffff";

const TWO_COLORS: Readonly<Record<Suit, string>> = {
  [Suit.Clubs]: CARD_INK,
  [Suit.Diamonds]: "#c62828",
  [Suit.Hearts]: "#c62828",
  [Suit.Spades]: CARD_INK,
};

const FOUR_COLORS: Readonly<Record<Suit, string>> = {
  ...TWO_COLORS,
  [Suit.Diamonds]: "#1f5fbf",
  [Suit.Clubs]: "#1b8a3c",
};

export function suitColor(suit: Suit, deckColors: DeckColors): string {
  return (deckColors === "four" ? FOUR_COLORS : TWO_COLORS)[suit];
}
