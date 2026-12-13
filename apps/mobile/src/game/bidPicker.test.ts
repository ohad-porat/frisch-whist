import {
  type Action,
  type Bid,
  NO_TRUMP,
  Suit,
  applyAction,
  createGame,
  createGameConfig,
  getLegalActions,
} from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { bidGrid, chooseNumber, chooseStrain, initialBid, legalBids } from "./bidPicker";

function auctionLegal(highest: Bid | null): readonly Action[] {
  const config = createGameConfig({ end: { type: "rounds", rounds: 1 } });
  if (!config.ok) {
    throw new Error("invalid test config");
  }
  let state = createGame(config.config, 3).state;
  if (highest !== null) {
    if (state.phase !== "auction") {
      throw new Error("expected the auction");
    }
    const result = applyAction(state, { type: "bid", player: state.toAct, bid: highest });
    if (!result.ok) {
      throw new Error("illegal test bid");
    }
    state = result.state;
  }
  if (state.phase !== "auction") {
    throw new Error("expected the auction");
  }
  return getLegalActions(state, state.toAct);
}

describe("legalBids and bidGrid", () => {
  it("opens every number from the minimum and every strain at the start", () => {
    const bids = legalBids(auctionLegal(null));
    const grid = bidGrid(bids);
    expect(grid.numbers).toEqual([5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(grid.numbers.every((tricks) => grid.isOpenNumber(tricks))).toBe(true);
    expect(initialBid(bids)).toEqual({ tricks: 5, strain: NO_TRUMP });
  });

  it("opens only bids above the highest one", () => {
    const bids = legalBids(auctionLegal({ tricks: 7, strain: Suit.Hearts }));
    const grid = bidGrid(bids);
    expect(grid.numbers[0]).toBe(7);
    expect(grid.isLegal({ tricks: 7, strain: Suit.Hearts })).toBe(false);
    expect(grid.isLegal({ tricks: 7, strain: Suit.Spades })).toBe(true);
    expect(grid.isLegal({ tricks: 8, strain: NO_TRUMP })).toBe(true);
    expect(initialBid(bids)).toEqual({ tricks: 7, strain: Suit.Spades });
  });

  it("shows nothing when no bid is legal", () => {
    const grid = bidGrid(legalBids([{ type: "pass", player: 0 }]));
    expect(grid.numbers).toEqual([]);
    expect(initialBid([])).toBeNull();
  });
});

describe("chooseNumber and chooseStrain", () => {
  const grid = bidGrid(legalBids(auctionLegal({ tricks: 7, strain: Suit.Hearts })));

  it("keeps the strain when moving to a number where it is legal", () => {
    expect(chooseNumber({ tricks: 7, strain: Suit.Spades }, 9, grid)).toEqual({
      tricks: 9,
      strain: Suit.Spades,
    });
  });

  it("takes the lowest legal strain when the strain is not legal for the number", () => {
    expect(chooseNumber({ tricks: 8, strain: Suit.Clubs }, 7, grid)).toEqual({
      tricks: 7,
      strain: Suit.Spades,
    });
  });

  it("ignores a number with no legal bid", () => {
    const current = { tricks: 8, strain: Suit.Clubs };
    expect(chooseNumber(current, 6, grid)).toBe(current);
  });

  it("changes the strain only to a legal bid", () => {
    const current = { tricks: 7, strain: Suit.Spades };
    expect(chooseStrain(current, Suit.Diamonds, grid)).toBe(current);
    expect(chooseStrain({ tricks: 8, strain: Suit.Spades }, Suit.Diamonds, grid)).toEqual({
      tricks: 8,
      strain: Suit.Diamonds,
    });
    expect(chooseStrain(null, Suit.Spades, grid)).toBeNull();
  });
});
