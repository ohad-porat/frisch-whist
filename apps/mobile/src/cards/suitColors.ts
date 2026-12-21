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

/** The suit's colour on white, as on the cards. */
export function suitColor(suit: Suit, deckColors: DeckColors): string {
  return (deckColors === "four" ? FOUR_COLORS : TWO_COLORS)[suit];
}

/**
 * What a suit symbol is drawn on, off the cards: the page's surface in light
 * or dark mode, or gold (a selected choice, the bid button, a gold pill).
 */
export type SuitSurface = "light" | "dark" | "gold";

interface SuitInks {
  readonly black: string;
  readonly red: string;
  /** Diamonds and clubs in the four-colour deck. */
  readonly blue: string;
  readonly green: string;
}

/** The cards' colours are lost on dark and on gold, so each has its own shades. */
const INKS: Readonly<Record<Exclude<SuitSurface, "light">, SuitInks>> = {
  dark: { black: "#F2E8D5", red: "#EF6B61", blue: "#7FB0F5", green: "#6CC788" },
  gold: { black: CARD_INK, red: "#8F0E0E", blue: "#143F85", green: "#0B4F20" },
};

/** The suit's colour on `surface`; a test checks the contrast of each. */
export function suitColorOn(surface: SuitSurface, suit: Suit, deckColors: DeckColors): string {
  if (surface === "light") {
    return suitColor(suit, deckColors);
  }
  const inks = INKS[surface];
  const four = deckColors === "four";
  switch (suit) {
    case Suit.Clubs:
      return four ? inks.green : inks.black;
    case Suit.Diamonds:
      return four ? inks.blue : inks.red;
    case Suit.Hearts:
      return inks.red;
    case Suit.Spades:
      return inks.black;
  }
}
