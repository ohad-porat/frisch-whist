import { DECK_SIZE, Rank, Suit, makeCard } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { cardFaceKey } from "./cardFaceKey";
import { CARD_FACE_SVGS } from "./cardFaces.generated";

const DECK = Array.from({ length: DECK_SIZE }, (_, card) => card);

describe("cardFaceKey", () => {
  it("names cards by rank and suit letter", () => {
    expect(cardFaceKey(makeCard(Suit.Clubs, Rank.Two))).toBe("2C");
    expect(cardFaceKey(makeCard(Suit.Diamonds, Rank.Ten))).toBe("10D");
    expect(cardFaceKey(makeCard(Suit.Hearts, Rank.Queen))).toBe("QH");
    expect(cardFaceKey(makeCard(Suit.Spades, Rank.Ace))).toBe("AS");
  });

  it("gives every card its own face", () => {
    expect(new Set(DECK.map(cardFaceKey)).size).toBe(DECK_SIZE);
  });
});

describe("CARD_FACE_SVGS", () => {
  it("holds exactly one face for every card", () => {
    expect(Object.keys(CARD_FACE_SVGS).sort()).toEqual(DECK.map(cardFaceKey).sort());
  });

  it("holds SVGs that scale: a viewBox and no fixed size", () => {
    for (const svg of Object.values(CARD_FACE_SVGS)) {
      const root = /<svg[^>]*>/.exec(svg)?.[0] ?? "";
      expect(root).toMatch(/viewBox="0 0 360 540"/);
      expect(root).not.toMatch(/\s(width|height)=/);
    }
  });

  it("holds only shapes: no text that needs a font, no images or scripts", () => {
    for (const svg of Object.values(CARD_FACE_SVGS)) {
      expect(svg).not.toMatch(/<(text|image|script|foreignObject)\b/);
    }
  });
});
