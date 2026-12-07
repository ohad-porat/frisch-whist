import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { DECK_SIZE, SUITS, Suit, parseCard, suitOf } from "./cards.js";
import {
  EMPTY_HAND,
  FULL_DECK,
  addCard,
  cardsInSuit,
  countCards,
  countInSuit,
  formatHand,
  handFromCards,
  handToCards,
  handWithout,
  hasCard,
  parseHand,
  removeCard,
  suitMask,
} from "./hand.js";

const anyCard = fc.integer({ min: 0, max: DECK_SIZE - 1 });
const anyCardSet = fc.uniqueArray(anyCard, { maxLength: DECK_SIZE });

describe("hand bitmask", () => {
  it("starts empty", () => {
    expect(countCards(EMPTY_HAND)).toBe(0);
    expect(handToCards(EMPTY_HAND)).toEqual([]);
  });

  it("full deck holds all 52 cards and stays a safe integer", () => {
    expect(Number.isSafeInteger(FULL_DECK)).toBe(true);
    expect(countCards(FULL_DECK)).toBe(52);
    expect(handToCards(FULL_DECK)).toEqual(Array.from({ length: DECK_SIZE }, (_, i) => i));
    for (const suit of SUITS) {
      expect(countInSuit(FULL_DECK, suit)).toBe(13);
      expect(suitMask(FULL_DECK, suit)).toBe(0x1fff);
    }
  });

  it("handles the highest card (ace of spades, bit 51)", () => {
    const aceOfSpades = parseCard("AS");
    const hand = addCard(EMPTY_HAND, aceOfSpades);
    expect(hasCard(hand, aceOfSpades)).toBe(true);
    expect(countCards(hand)).toBe(1);
    expect(removeCard(hand, aceOfSpades)).toBe(EMPTY_HAND);
  });

  it("add and remove are idempotent", () => {
    const card = parseCard("10H");
    const once = addCard(EMPTY_HAND, card);
    expect(addCard(once, card)).toBe(once);
    expect(removeCard(EMPTY_HAND, card)).toBe(EMPTY_HAND);
  });

  it("matches a Set model for any sequence of cards", () => {
    fc.assert(
      fc.property(anyCardSet, (cards) => {
        const hand = handFromCards(cards);
        const sorted = [...cards].sort((a, b) => a - b);
        expect(handToCards(hand)).toEqual(sorted);
        expect(countCards(hand)).toBe(cards.length);
        for (let card = 0; card < DECK_SIZE; card++) {
          expect(hasCard(hand, card)).toBe(cards.includes(card));
        }
      }),
    );
  });

  it("removing a card undoes adding it", () => {
    fc.assert(
      fc.property(anyCardSet, anyCard, (cards, card) => {
        const hand = handFromCards(cards.filter((c) => c !== card));
        expect(removeCard(addCard(hand, card), card)).toBe(hand);
      }),
    );
  });

  it("per-suit views agree with the whole hand", () => {
    fc.assert(
      fc.property(anyCardSet, (cards) => {
        const hand = handFromCards(cards);
        let total = 0;
        for (const suit of SUITS) {
          const expected = handToCards(hand).filter((c) => suitOf(c) === suit);
          expect(cardsInSuit(hand, suit)).toEqual(expected);
          expect(countInSuit(hand, suit)).toBe(expected.length);
          total += countInSuit(hand, suit);
        }
        expect(total).toBe(countCards(hand));
      }),
    );
  });

  it("exposes a suit as a 13-bit rank mask", () => {
    const hand = parseHand("2H 4H AH KS");
    expect(suitMask(hand, Suit.Hearts)).toBe(0b1_0000_0000_0101);
    expect(suitMask(hand, Suit.Spades)).toBe(0b0_1000_0000_0000);
    expect(suitMask(hand, Suit.Clubs)).toBe(0);
  });
});

describe("handWithout", () => {
  it("removes every card of the second hand, ignoring cards not in the first", () => {
    expect(handWithout(parseHand("AS KS 2C 10H"), parseHand("KS 10H 3D"))).toBe(parseHand("AS 2C"));
  });

  it("matches removing the cards one by one", () => {
    fc.assert(
      fc.property(anyCardSet, anyCardSet, (keep, remove) => {
        const expected = remove.reduce(removeCard, handFromCards(keep));
        expect(handWithout(handFromCards(keep), handFromCards(remove))).toBe(expected);
      }),
    );
  });
});

describe("hand text format", () => {
  it("parses and formats in ascending order", () => {
    expect(formatHand(parseHand("AS KS 10H 2C"))).toBe("2C 10H KS AS");
  });

  it("parses an empty string as an empty hand", () => {
    expect(parseHand("")).toBe(EMPTY_HAND);
    expect(parseHand("   ")).toBe(EMPTY_HAND);
    expect(formatHand(EMPTY_HAND)).toBe("");
  });

  it("round-trips any hand through text", () => {
    fc.assert(
      fc.property(anyCardSet, (cards) => {
        const hand = handFromCards(cards);
        expect(parseHand(formatHand(hand))).toBe(hand);
      }),
    );
  });
});
