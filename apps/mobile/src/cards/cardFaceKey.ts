import { type Card, Suit, rankOf, suitOf } from "@frisch-whist/engine";

/**
 * Card faces (A-09) are SVG files named by rank and suit letter, as in
 * `10H.svg` or `QS.svg`. This maps an engine card (0–51) to that name, the
 * key of `CARD_FACE_SVGS`. Pure, so it is tested without React Native.
 */

const RANK_KEYS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"] as const;

const SUIT_KEYS: Readonly<Record<Suit, string>> = {
  [Suit.Clubs]: "C",
  [Suit.Diamonds]: "D",
  [Suit.Hearts]: "H",
  [Suit.Spades]: "S",
};

export function cardFaceKey(card: Card): string {
  return `${RANK_KEYS[rankOf(card)]}${SUIT_KEYS[suitOf(card)]}`;
}
