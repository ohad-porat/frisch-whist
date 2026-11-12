import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  DECK_SIZE,
  Rank,
  SUITS,
  Suit,
  formatCard,
  isCard,
  makeCard,
  parseCard,
  rankOf,
  suitOf,
} from "./cards.js";
import { EngineError } from "./errors.js";

const anyCard = fc.integer({ min: 0, max: DECK_SIZE - 1 });

describe("card encoding", () => {
  it("encodes suit * 13 + rank", () => {
    expect(makeCard(Suit.Clubs, Rank.Two)).toBe(0);
    expect(makeCard(Suit.Clubs, Rank.Ace)).toBe(12);
    expect(makeCard(Suit.Diamonds, Rank.Two)).toBe(13);
    expect(makeCard(Suit.Spades, Rank.Ace)).toBe(51);
  });

  it("orders suits clubs < diamonds < hearts < spades", () => {
    expect(SUITS).toEqual([Suit.Clubs, Suit.Diamonds, Suit.Hearts, Suit.Spades]);
    expect([...SUITS].sort((a, b) => a - b)).toEqual(SUITS);
  });

  it("ranks ace highest and two lowest", () => {
    expect(Rank.Two).toBe(0);
    expect(Rank.Ace).toBe(12);
  });

  it("round-trips suit and rank for every card", () => {
    fc.assert(
      fc.property(anyCard, (card) => {
        expect(makeCard(suitOf(card), rankOf(card))).toBe(card);
      }),
    );
  });

  it("validates card integers", () => {
    expect(isCard(0)).toBe(true);
    expect(isCard(51)).toBe(true);
    expect(isCard(-1)).toBe(false);
    expect(isCard(52)).toBe(false);
    expect(isCard(1.5)).toBe(false);
    expect(isCard(Number.NaN)).toBe(false);
  });
});

describe("card text format", () => {
  it.each([
    ["2C", makeCard(Suit.Clubs, Rank.Two)],
    ["10H", makeCard(Suit.Hearts, Rank.Ten)],
    ["JD", makeCard(Suit.Diamonds, Rank.Jack)],
    ["QS", makeCard(Suit.Spades, Rank.Queen)],
    ["KC", makeCard(Suit.Clubs, Rank.King)],
    ["AS", makeCard(Suit.Spades, Rank.Ace)],
  ])("parses and formats %s", (text, card) => {
    expect(parseCard(text)).toBe(card);
    expect(formatCard(card)).toBe(text);
  });

  it("parses case-insensitively and ignores surrounding spaces", () => {
    expect(parseCard(" as ")).toBe(parseCard("AS"));
    expect(parseCard("10h")).toBe(parseCard("10H"));
  });

  it("round-trips every card through text", () => {
    fc.assert(
      fc.property(anyCard, (card) => {
        expect(parseCard(formatCard(card))).toBe(card);
      }),
    );
  });

  it.each(["", "A", "S", "1S", "11H", "AX", "TS", "AS KS", "0C"])(
    "rejects invalid text %j",
    (text) => {
      expect(() => parseCard(text)).toThrow(EngineError);
      try {
        parseCard(text);
      } catch (error) {
        expect((error as EngineError).code).toBe("INVALID_CARD_TEXT");
      }
    },
  );

  it.each([-1, 52, 2.5])("refuses to format invalid card %d", (card) => {
    expect(() => formatCard(card)).toThrow(EngineError);
  });
});
