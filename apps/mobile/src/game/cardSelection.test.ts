import { type Action, Rank, Suit, makeCard } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { cardIndexAt, keepSelection, playableCards, tapCard } from "./cardSelection";

const aceOfSpades = makeCard(Suit.Spades, Rank.Ace);
const kingOfSpades = makeCard(Suit.Spades, Rank.King);
const twoOfHearts = makeCard(Suit.Hearts, Rank.Two);
const playable = new Set([aceOfSpades, kingOfSpades]);

describe("playableCards", () => {
  it("collects the cards of the legal play actions only", () => {
    const legal: Action[] = [
      { type: "play", player: 0, card: aceOfSpades },
      { type: "play", player: 0, card: kingOfSpades },
    ];
    expect(playableCards(legal)).toEqual(playable);
    expect(playableCards([{ type: "pass", player: 0 }]).size).toBe(0);
  });
});

describe("tapCard", () => {
  it("raises a card on the first tap", () => {
    expect(tapCard(null, aceOfSpades, playable)).toEqual({ selection: aceOfSpades, play: null });
  });

  it("moves the choice when another card is tapped", () => {
    expect(tapCard(aceOfSpades, kingOfSpades, playable)).toEqual({
      selection: kingOfSpades,
      play: null,
    });
  });

  it("plays the raised card on a second tap", () => {
    expect(tapCard(aceOfSpades, aceOfSpades, playable)).toEqual({
      selection: null,
      play: aceOfSpades,
    });
  });

  it("ignores a card that may not be played", () => {
    expect(tapCard(aceOfSpades, twoOfHearts, playable)).toEqual({
      selection: aceOfSpades,
      play: null,
    });
    expect(tapCard(null, aceOfSpades, new Set())).toEqual({ selection: null, play: null });
  });
});

describe("keepSelection", () => {
  it("keeps a card that is still playable and drops one that is not", () => {
    expect(keepSelection(aceOfSpades, playable)).toBe(aceOfSpades);
    expect(keepSelection(aceOfSpades, new Set())).toBeNull();
    expect(keepSelection(null, playable)).toBeNull();
  });
});

describe("cardIndexAt", () => {
  // Three cards 60 wide, each 20 to the right of the last: 0-20, 20-40, 40-100.
  it("finds the top card under the touch", () => {
    expect(cardIndexAt(0, 3, 20, 60)).toBe(0);
    expect(cardIndexAt(19.9, 3, 20, 60)).toBe(0);
    expect(cardIndexAt(20, 3, 20, 60)).toBe(1);
    expect(cardIndexAt(45, 3, 20, 60)).toBe(2);
    expect(cardIndexAt(99, 3, 20, 60)).toBe(2);
  });

  it("finds nothing outside the hand", () => {
    expect(cardIndexAt(-1, 3, 20, 60)).toBeNull();
    expect(cardIndexAt(100, 3, 20, 60)).toBeNull();
    expect(cardIndexAt(10, 0, 20, 60)).toBeNull();
  });
});
