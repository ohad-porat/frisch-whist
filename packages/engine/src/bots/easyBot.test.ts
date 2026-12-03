import { describe, expect, it } from "vitest";

import type { Action } from "../actions.js";
import { NO_TRUMP, type Strain } from "../bid.js";
import { Suit, parseCard } from "../cards.js";
import { getActivePlayers, getLegalActions } from "../game.js";
import { parseHand } from "../hand.js";
import type { AuctionState } from "../state.js";
import { allPass, auction, expectPhase, run } from "../test-utils.js";
import { getPlayerView } from "../view.js";
import { chooseFrischCards, createEasyBot } from "./easyBot.js";

/** Estimated at about 9 tricks in hearts. */
const STRONG_HEARTS = "AH KH QH JH 10H 9H 2H AS KS 3D 2D 4C 5C";
/** Estimated at about 6 tricks in spades. */
const SIX_SPADES = "AS KS 10S 8S 3S AH KH 4H 6D 5D 2C 3C 4C";
/** Estimated at about 4 tricks in spades: below the minimum bid of 5. */
const FOUR_SPADES = "AS KS 9S 8S 3S AH 5H 4H 6D 5D 2C 3C 4C";

/** What the Easy bot does for player 1 (first to speak, dealer 0) holding `hand`. */
function auctionChoice(hand: string, overrides: Partial<AuctionState> = {}): Action {
  const state = auction({}, overrides);
  const view = { ...getPlayerView(state, 1), hand: parseHand(hand) };
  return createEasyBot(1).chooseAction(view, getLegalActions(state, 1));
}

const bidAction = (tricks: number, strain: Strain): Action => ({
  type: "bid",
  player: 1,
  bid: { tricks, strain },
});

describe("Easy bot: auction", () => {
  it("opens with the cheapest legal bid in its best strain", () => {
    expect(auctionChoice(STRONG_HEARTS)).toEqual(bidAction(5, Suit.Hearts));
  });

  it("passes when even the minimum bid is above its estimate", () => {
    expect(auctionChoice(FOUR_SPADES)).toEqual({ type: "pass", player: 1 });
  });

  it("raises only as far as needed to outbid", () => {
    const highestBid = { player: 0, bid: { tricks: 7, strain: Suit.Spades } } as const;
    // 7 hearts is below 7 spades, so it needs 8.
    expect(auctionChoice(STRONG_HEARTS, { highestBid })).toEqual(bidAction(8, Suit.Hearts));
  });

  it("passes when outbidding would take more than its estimate", () => {
    const highestBid = { player: 0, bid: { tricks: 9, strain: Suit.Spades } } as const;
    expect(auctionChoice(STRONG_HEARTS, { highestBid })).toEqual({ type: "pass", player: 1 });
  });

  it("follows the minimum bid as it rises after each frisch", () => {
    expect(auctionChoice(SIX_SPADES)).toEqual(bidAction(5, Suit.Spades));
    expect(auctionChoice(SIX_SPADES, { frischCount: 1 })).toEqual(bidAction(6, Suit.Spades));
    expect(auctionChoice(SIX_SPADES, { frischCount: 2 })).toEqual({ type: "pass", player: 1 });
  });

  it("bids No Trump when that is its best strain", () => {
    expect(auctionChoice("AC KC QC 2C AD KD QD 3D AH KH 4H 5S 6S")).toEqual(bidAction(5, NO_TRUMP));
  });
});

describe("Easy bot: frisch", () => {
  const cards = (text: string) => text.split(" ").map(parseCard);

  it("passes a short weak suit, leaving a void to ruff with", () => {
    expect(chooseFrischCards(parseHand("AS KS QS JS 9S 2H AH 7D 3D 2D 4C 3C 2C"))).toEqual(
      cards("2C 3C 4C"),
    );
  });

  it("keeps its winners and trumps", () => {
    expect(chooseFrischCards(parseHand(STRONG_HEARTS))).toEqual(cards("4C 5C 2D"));
  });

  it("returns the legal frisch action for its chosen cards", () => {
    // Everyone passes, so a frisch starts with each player choosing.
    const frisch = expectPhase(run(auction(), allPass).state, "frisch");
    const easy = createEasyBot(1);
    for (const player of getActivePlayers(frisch)) {
      const legal = getLegalActions(frisch, player);
      const action = easy.chooseAction(getPlayerView(frisch, player), legal);
      expect(legal).toContain(action);
      expect(action).toEqual({
        type: "frisch",
        player,
        cards: chooseFrischCards(frisch.hands[player]),
      });
    }
  });
});
