import { describe, expect, it } from "vitest";

import {
  type Bid,
  HIGHEST_BID,
  NO_TRUMP,
  STRAINS,
  type Strain,
  compareBids,
  isHigherBid,
  isStrain,
  minimumBidTricks,
} from "./bid.js";
import { Suit } from "./cards.js";
import { DEFAULT_RULES } from "./config.js";

const bid = (tricks: number, strain: Strain): Bid => ({ tricks, strain });

describe("strains", () => {
  it("orders No Trump lowest and spades highest", () => {
    expect(STRAINS).toEqual([NO_TRUMP, Suit.Clubs, Suit.Diamonds, Suit.Hearts, Suit.Spades]);
  });

  it("uses the suit value as the strain of a suit", () => {
    expect(STRAINS.slice(1)).toEqual([0, 1, 2, 3]);
  });

  it.each([NO_TRUMP, 0, 1, 2, 3])("accepts strain %d", (value) => {
    expect(isStrain(value)).toBe(true);
  });

  it.each([4, -2, 1.5, "0", null])("rejects %j as a strain", (value) => {
    expect(isStrain(value)).toBe(false);
  });
});

describe("compareBids", () => {
  it("ranks more tricks above any strain", () => {
    expect(isHigherBid(bid(6, NO_TRUMP), bid(5, Suit.Spades))).toBe(true);
  });

  it("breaks equal tricks by strain: NT < clubs < diamonds < hearts < spades", () => {
    for (const [index, higher] of STRAINS.entries()) {
      const lower = STRAINS[index - 1];
      if (lower === undefined) {
        continue;
      }
      expect(isHigherBid(bid(7, higher), bid(7, lower))).toBe(true);
      expect(isHigherBid(bid(7, lower), bid(7, higher))).toBe(false);
    }
  });

  it("treats identical bids as equal, not higher", () => {
    expect(compareBids(bid(8, Suit.Hearts), bid(8, Suit.Hearts))).toBe(0);
    expect(isHigherBid(bid(8, Suit.Hearts), bid(8, Suit.Hearts))).toBe(false);
  });

  it("has 13 spades as the highest possible bid", () => {
    expect(HIGHEST_BID).toEqual(bid(13, Suit.Spades));
    for (let tricks = 5; tricks <= 13; tricks++) {
      for (const strain of STRAINS) {
        expect(isHigherBid(bid(tricks, strain), HIGHEST_BID)).toBe(false);
      }
    }
  });
});

describe("minimumBidTricks", () => {
  it("starts at 5 and rises by 1 per frisch by default", () => {
    expect([0, 1, 2, 3].map((count) => minimumBidTricks(DEFAULT_RULES, count))).toEqual([
      5, 6, 7, 8,
    ]);
  });

  it("stays at 5 when the increase house rule is off", () => {
    const rules = { ...DEFAULT_RULES, raiseMinimumBidAfterFrisch: false };
    expect([0, 1, 2, 3].map((count) => minimumBidTricks(rules, count))).toEqual([5, 5, 5, 5]);
  });
});
