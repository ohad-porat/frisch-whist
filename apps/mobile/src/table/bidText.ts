import { type Bid, type Card, NO_TRUMP, Suit, rankOf, suitOf } from "@frisch-whist/engine";

import type { Translate } from "../i18n";

/**
 * Suit symbols for text on the table. U+FE0E asks for the plain text glyph,
 * so iOS does not draw hearts and diamonds as coloured emoji.
 */
export const SUIT_SYMBOLS: Readonly<Record<Suit, string>> = {
  [Suit.Clubs]: "♣︎",
  [Suit.Diamonds]: "♦︎",
  [Suit.Hearts]: "♥︎",
  [Suit.Spades]: "♠︎",
};

/** A strain as short as a button allows: a suit symbol, or "NT" (only on the strain button). */
export function strainSymbol(t: Translate, strain: Bid["strain"]): string {
  return strain === NO_TRUMP ? t("gameScreen.bidPicker.noTrump") : SUIT_SYMBOLS[strain];
}

/**
 * A bid as short as the room allows: "7♥" with a suit symbol, but no trump
 * spelled out ("8 no trump"), so the button's abbreviation stays on the
 * button and every other place uses the full name.
 */
export function shortBidText(t: Translate, bid: Bid): string {
  return bid.strain === NO_TRUMP
    ? `${String(bid.tricks)} ${t("game.noTrump")}`
    : `${String(bid.tricks)}${SUIT_SYMBOLS[bid.strain]}`;
}

/** Rank letters as on the card corners, which read the same in every language. */
const RANK_LABELS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"] as const;

/** A card in short form, such as "A♠" or "10♥", for lines with little room. */
export function cardShortText(card: Card): string {
  return `${RANK_LABELS[rankOf(card)]}${SUIT_SYMBOLS[suitOf(card)]}`;
}

/**
 * Cards in short form as one left-to-right run ("Q♣ 10♣ 6♦"), isolated with
 * U+2066/U+2069 so a right-to-left line around it does not reorder them.
 */
export function cardListText(cards: readonly Card[]): string {
  return `\u2066${cards.map(cardShortText).join(" ")}\u2069`;
}

/**
 * A score change with its sign, such as "+26" or "−20" (a true minus sign).
 * Wrapped in left-to-right marks (U+200E) so the sign stays in front of the
 * digits. Meant for a text of its own: the marks make a whole line read left
 * to right (see `ScoreLine` in SeatPanel).
 */
export function signedText(value: number): string {
  const text = value > 0 ? `+${String(value)}` : value < 0 ? `\u2212${String(-value)}` : "0";
  return `\u200e${text}\u200e`;
}

/** A total score, with a true minus sign when negative, kept left to right like `signedText`. */
export function scoreText(value: number): string {
  return `\u200e${value < 0 ? `\u2212${String(-value)}` : String(value)}\u200e`;
}

/** Tricks taken out of tricks declared, such as "4/6", kept left to right like `signedText`. */
export function tricksText(won: number, declared: number): string {
  return `\u200e${String(won)}/${String(declared)}\u200e`;
}
