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

/** A strain as short as a button allows: a suit symbol, or "NT". */
export function strainSymbol(t: Translate, strain: Bid["strain"]): string {
  return strain === NO_TRUMP ? t("gameScreen.bidPicker.noTrump") : SUIT_SYMBOLS[strain];
}

/** A bid in short form, such as "7♥" or "7 NT", for lines with little room. */
export function shortBidText(t: Translate, bid: Bid): string {
  const strain = strainSymbol(t, bid.strain);
  return bid.strain === NO_TRUMP
    ? `${String(bid.tricks)} ${strain}`
    : `${String(bid.tricks)}${strain}`;
}
