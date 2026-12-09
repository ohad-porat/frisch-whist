import { describe, expect, it } from "vitest";

import type { Action } from "../actions.js";
import { NO_TRUMP, type Strain } from "../bid.js";
import { Suit, formatCard, parseCard } from "../cards.js";
import { getActivePlayers, getLegalActions } from "../game.js";
import { handToCards, parseHand } from "../hand.js";
import { legalCards } from "../play.js";
import { type Player, type PerPlayer, seatAfter } from "../seating.js";
import type { AuctionState } from "../state.js";
import { allPass, auction, declaration, expectPhase, run, trickPlay } from "../test-utils.js";
import { getPlayerView } from "../view.js";
import { EASY_TUNING, type EasyTuning, chooseFrischCards, createEasyBot } from "./easyBot.js";

/** Estimated at about 9 tricks in hearts. */
const STRONG_HEARTS = "AH KH QH JH 10H 9H 2H AS KS 3D 2D 4C 5C";
/** Estimated at 5.5 tricks in spades: a target of 6 with the default `bidAdjust`. */
const SIX_SPADES = "AS KS 10S 8S 3S AH KH 4H 6D 5D 2C 3C 4C";
/** Estimated at 4.25 tricks in spades. */
const FOUR_SPADES = "AS KS 9S 8S 3S KH 5H 4H 6D 5D 2C 3C 4C";
/** Estimated at 3.5 tricks in spades: a target of 4, below the minimum bid of 5. */
const WEAK_SPADES = "AS KS 9S 8S 3S QH 5H 4H 6D 5D 2C 3C 4C";

/** What the Easy bot does for player 1 (first to speak, dealer 0) holding `hand`. */
function auctionChoice(
  hand: string,
  overrides: Partial<AuctionState> = {},
  tuning: EasyTuning = EASY_TUNING,
): Action {
  const state = auction({}, overrides);
  const view = { ...getPlayerView(state, 1), hand: parseHand(hand) };
  return createEasyBot(1, tuning).chooseAction(view, getLegalActions(state, 1));
}

const bidAction = (tricks: number, strain: Strain): Action => ({
  type: "bid",
  player: 1,
  bid: { tricks, strain },
});

describe("Easy bot: auction", () => {
  it("bids its target straight away, not the cheapest legal bid", () => {
    expect(auctionChoice(STRONG_HEARTS)).toEqual(bidAction(9, Suit.Hearts));
  });

  it("aims at its estimate plus bidAdjust, rounded", () => {
    expect(auctionChoice(SIX_SPADES)).toEqual(bidAction(6, Suit.Spades));
    const cautious = { ...EASY_TUNING, auction: { bidAdjust: -1 } };
    expect(auctionChoice(SIX_SPADES, {}, cautious)).toEqual(bidAction(5, Suit.Spades));
  });

  it("passes when even the minimum bid is above its target", () => {
    expect(auctionChoice(WEAK_SPADES)).toEqual({ type: "pass", player: 1 });
  });

  it("bids its target over a lower bid", () => {
    const highestBid = { player: 0, bid: { tricks: 7, strain: Suit.Spades } } as const;
    expect(auctionChoice(STRONG_HEARTS, { highestBid })).toEqual(bidAction(9, Suit.Hearts));
  });

  it("passes once its target is no longer a legal bid", () => {
    // 9 hearts is below 9 spades.
    const highestBid = { player: 0, bid: { tricks: 9, strain: Suit.Spades } } as const;
    expect(auctionChoice(STRONG_HEARTS, { highestBid })).toEqual({ type: "pass", player: 1 });
  });

  it("passes when the minimum bid rises above its target after a frisch", () => {
    expect(auctionChoice(SIX_SPADES, { frischCount: 1 })).toEqual(bidAction(6, Suit.Spades));
    expect(auctionChoice(SIX_SPADES, { frischCount: 2 })).toEqual({ type: "pass", player: 1 });
  });

  it("bids No Trump when that is its best strain", () => {
    expect(auctionChoice("AC KC QC 2C AD KD QD 3D AH KH 4H 5S 6S")).toEqual(bidAction(8, NO_TRUMP));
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

describe("Easy bot: declaration", () => {
  /**
   * What the Easy bot declares as player 3 holding `hand`, after player 2
   * won the auction with 5 spades. With `earlier`, players 0 and 1 have
   * already declared, so player 3 declares last.
   */
  function declareChoice(hand: string, earlier?: readonly [number, number]): Action {
    const start = declaration(2, 5, Suit.Spades);
    const state =
      earlier === undefined
        ? start
        : { ...start, declarations: [earlier[0], earlier[1], 5, null] as PerPlayer<number | null> };
    const view = { ...getPlayerView(state, 3), hand: parseHand(hand) };
    return createEasyBot(3).chooseAction(view, getLegalActions(state, 3));
  }

  const declareAction = (tricks: number): Action => ({ type: "declare", player: 3, tricks });

  it("declares its estimate in the contract's strain, rounded to the nearest value", () => {
    // 4.25 tricks with spades as trump.
    expect(declareChoice(FOUR_SPADES)).toEqual(declareAction(4));
    // About 1.75: strong in hearts, but hearts are not trump.
    expect(declareChoice("KS 9S 3S AH 5H 4H 6D 5D 2D 3C 4C 5C 6C")).toEqual(declareAction(2));
  });

  it("as the last declarer, moves off the forbidden value the way its hand leans", () => {
    // Others total 9, so 4 is forbidden; 4.25 is nearer 5 than 3.
    expect(declareChoice(FOUR_SPADES, [3, 1])).toEqual(declareAction(5));
  });

  it("as the last declarer, takes the lower value on an exact tie", () => {
    // Estimated at exactly 3; others total 10, so 3 is forbidden and 2 and 4 are equally near.
    expect(declareChoice("AS KS 9S 3S AH 5H 4H 6D 5D 2D 3C 4C 5C", [3, 2])).toEqual(
      declareAction(2),
    );
  });
});

describe("Easy bot: play", () => {
  interface PlaySetup {
    /** Player 1's hand. */
    readonly hand: string;
    /** Cards already in the current trick, in play order; player 1 plays next. */
    readonly trick?: string;
    readonly declared: number;
    readonly won: number;
    readonly strain?: Strain;
  }

  /** The card the Easy bot plays as player 1 (spades trump unless stated). */
  function playChoice({
    hand,
    trick = "",
    declared,
    won,
    strain = Suit.Spades,
  }: PlaySetup): string {
    const state = trickPlay(2, 5, strain);
    const cards = trick === "" ? [] : trick.split(" ").map(parseCard);
    const player: Player = 1;
    const current = { leader: seatAfter(player, 4 - cards.length), cards };
    const view = {
      ...getPlayerView(state, player),
      hand: parseHand(hand),
      trick: current,
      declarations: [5, declared, 0, 0] as PerPlayer<number>,
      tricksWon: [0, won, 0, 0] as PerPlayer<number>,
      toAct: player,
    };
    const legal: Action[] = handToCards(legalCards(view.hand, current)).map((card) => ({
      type: "play",
      player,
      card,
    }));
    const action = createEasyBot(player).chooseAction(view, legal);
    expect(legal).toContain(action);
    if (action.type !== "play") {
      throw new Error(`expected a play, got ${action.type}`);
    }
    return formatCard(action.card);
  }

  const HAND = "KH JH 9H 3H QS 4S AC 2C KD 7D 5D 3D 2D";

  describe("while it still needs tricks", () => {
    const needs = { declared: 3, won: 1 };

    it("wins with its cheapest card that beats the trick so far", () => {
      expect(playChoice({ ...needs, hand: HAND, trick: "5H 10H" })).toBe("JH");
    });

    it("plays its lowest card when it cannot win", () => {
      expect(playChoice({ ...needs, hand: HAND, trick: "5H AH" })).toBe("3H");
    });

    it("trumps with its lowest trump when void in the suit led", () => {
      expect(
        playChoice({ ...needs, hand: "QS 4S AC 2C KD 7D 5D 3D 2D 9D 8D 6D 4D", trick: "5H" }),
      ).toBe("4S");
    });

    it("overtrumps as cheaply as it can", () => {
      const hand = "QS 9S 4S AC 2C KD 7D 5D 3D 2D 9D 8D 6D";
      expect(playChoice({ ...needs, hand, trick: "5H 6S" })).toBe("9S");
    });

    it("leads an ace", () => {
      expect(playChoice({ ...needs, hand: HAND })).toBe("AC");
    });

    it("without an ace, leads the lowest card of its longest side suit", () => {
      expect(playChoice({ ...needs, hand: "KH JH 9H 3H QS 4S KC 2C KD 7D 5D 3D 2D" })).toBe("2D");
    });
  });

  describe("once it has its contract", () => {
    const done = { declared: 2, won: 2 };

    it("plays its highest card that does not win the trick so far", () => {
      expect(playChoice({ ...done, hand: HAND, trick: "5H 10H" })).toBe("9H");
    });

    it("wins with its highest card when every card it may play wins", () => {
      expect(
        playChoice({ ...done, hand: "KH JH AC 2C KD 7D 5D 3D 2D 9D 8D 6D 4D", trick: "5H" }),
      ).toBe("KH");
    });

    it("discards its highest side card rather than trumping when void", () => {
      expect(
        playChoice({ ...done, hand: "QS 4S AC 2C KD 7D 5D 3D 2D 9D 8D 6D 4D", trick: "5H" }),
      ).toBe("AC");
    });

    it("leads its lowest side card", () => {
      expect(playChoice({ ...done, hand: HAND })).toBe("2C");
    });
  });

  it("after declaring zero, sheds high cards from the first trick", () => {
    expect(playChoice({ declared: 0, won: 0, hand: HAND, trick: "5H 10H" })).toBe("9H");
    expect(playChoice({ declared: 0, won: 0, hand: HAND, trick: "AD" })).toBe("KD");
  });

  it("in No Trump, wins with the cheapest card of the suit led", () => {
    expect(playChoice({ declared: 3, won: 0, hand: HAND, trick: "2H 4H", strain: NO_TRUMP })).toBe(
      "9H",
    );
  });
});
