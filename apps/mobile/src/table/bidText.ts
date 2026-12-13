import { type Bid, NO_TRUMP, Suit } from "@frisch-whist/engine";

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
