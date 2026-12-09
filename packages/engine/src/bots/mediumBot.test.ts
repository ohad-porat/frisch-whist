import { describe, expect, it } from "vitest";

import type { Action } from "../actions.js";
import type { Strain } from "../bid.js";
import { Suit, formatCard, parseCard } from "../cards.js";
import type { GameEvent } from "../events.js";
import { handToCards, parseHand } from "../hand.js";
import { legalCards } from "../play.js";
import { type PerPlayer, type Player, seatAfter } from "../seating.js";
import { auction, trickPlay } from "../test-utils.js";
import { type PlayerFrischRecord, getPlayerView } from "../view.js";
import { createCardTracker, trackEvent } from "./cardTracker.js";
import { getLegalActions } from "../game.js";
import { countMasters, createMediumBot, MEDIUM_TUNING, zeroAttackLead } from "./mediumBot.js";

const ME: Player = 1;

/** The events of one trick: `leader` plays the first card, then each player to the right. */
function trick(leader: Player, cards: string, winner: Player = leader): GameEvent[] {
  const played: GameEvent[] = cards.split(" ").map((card, i) => ({
    type: "cardPlayed",
    player: seatAfter(leader, i),
    card: parseCard(card),
  }));
  return [...played, { type: "trickWon", player: winner, trickNumber: 1 }];
}

interface Setup {
  /** Player 1's hand. */
  readonly hand: string;
  /** Cards already in the current trick, in play order; player 1 plays next. */
  readonly current?: string;
  readonly declared: number;
  readonly won: number;
  /** Earlier tricks of this deal, as events the bot observes. */
  readonly history?: readonly GameEvent[];
  readonly frisches?: readonly PlayerFrischRecord[];
  readonly strain?: Strain;
  /** Everyone's declarations; by default players 0, 2 and 3 declared 5, 3 and 3 (Under). */
  readonly declarations?: PerPlayer<number>;
}

function playSetup({
  hand,
  current = "",
  declared,
  won,
  history = [],
  frisches = [],
  strain = Suit.Spades,
  declarations = [5, declared, 3, 3],
}: Setup) {
  const cards = current === "" ? [] : current.split(" ").map(parseCard);
  const leader = seatAfter(ME, 4 - cards.length);
  const currentEvents: GameEvent[] = cards.map((card, i) => ({
    type: "cardPlayed",
    player: seatAfter(leader, i),
    card,
  }));
  const events = [...history, ...currentEvents];
  const base = getPlayerView(trickPlay(2, 5, strain), ME);
  if (base.phase !== "play") {
    throw new Error(`expected the play phase, got ${base.phase}`);
  }
  const view = {
    ...base,
    hand: parseHand(hand),
    trick: { leader, cards },
    declarations,
    tricksWon: [0, won, 0, 0] as PerPlayer<number>,
    frisches,
    toAct: ME,
  };
  return { view, events };
}

/** The card the Medium bot plays as player 1 (spades trump unless stated). */
function mediumChoice(setup: Setup): string {
  const { view, events } = playSetup(setup);
  const bot = createMediumBot(ME);
  for (const event of events) {
    bot.observe?.(event);
  }
  const legal: Action[] = handToCards(legalCards(view.hand, view.trick)).map((card) => ({
    type: "play",
    player: ME,
    card,
  }));
  const action = bot.chooseAction(view, legal);
  expect(legal).toContain(action);
  if (action.type !== "play") {
    throw new Error(`expected a play, got ${action.type}`);
  }
  return formatCard(action.card);
}

/** Player 2 led the ace of hearts and everyone followed. */
const ACE_OF_HEARTS_GONE = trick(2, "AH 4H 6H 2H");
/** As above, but player 0 had no heart and discarded a club. */
const PLAYER_0_OUT_OF_HEARTS = trick(2, "AH 4H 3C 2H");

describe("Medium bot: while it still needs tricks", () => {
  const needs = { declared: 3, won: 0 };

  it("leads a king once the ace of its suit is gone", () => {
    const hand = "KH 9H 5H QD 7D 6D 4D 3C 2C 8S 7S 6S";
    expect(mediumChoice({ ...needs, hand, history: ACE_OF_HEARTS_GONE })).toBe("KH");
  });

  it("does not count on a side master that an opponent can ruff", () => {
    const hand = "KH 9H 5H QD 7D 6D 4D 5C 2C 8S 7S 6S";
    // Player 0 is out of hearts and trumps are still out: lead low from diamonds instead.
    expect(mediumChoice({ ...needs, hand, history: PLAYER_0_OUT_OF_HEARTS })).toBe("4D");
  });

  it("knows a card it passed is held by a player who already played to this trick", () => {
    // Ace and king of hearts are gone; the queen went to player 3 in the frisch,
    // and player 3 led this trick, so the jack cannot be beaten in hearts.
    const history = [...trick(2, "AH 4H 6H 2H"), ...trick(2, "KH 7H 8H 3H")];
    const frisches = [
      { direction: "across", passed: ["QH", "2D", "3D"].map(parseCard), received: [] },
    ] as const;
    const base = {
      declared: 1,
      won: 0,
      // The ace of diamonds is a master: one sure winner, which covers the one trick needed.
      hand: "JH 5H AD 9D 8D 6C 4C 9S",
      current: "9H 10H",
      history,
    };
    // Without the frisch knowledge the jack might lose to the queen: it ducks.
    expect(mediumChoice(base)).toBe("5H");
    // With it, the jack is a sure win: it takes the trick.
    expect(mediumChoice({ ...base, frisches })).toBe("JH");
  });

  describe("following, when its card might still be beaten", () => {
    // Player 2 is out of hearts and plays after player 1 here, so the king might be ruffed.
    const current = "5H";
    const history = trick(0, "AH 4H 3C 2H");

    it("ducks when its masters already cover what it still needs", () => {
      // The ace of diamonds is a master; one trick needed.
      const hand = "KH 3H AD 9D 8D 6C 4C 9S";
      expect(mediumChoice({ declared: 1, won: 0, hand, current, history })).toBe("3H");
    });

    it("tries its cheapest card that wins so far when it is short", () => {
      const hand = "KH 3H AD 9D 8D 6C 4C 9S";
      expect(mediumChoice({ declared: 3, won: 0, hand, current, history })).toBe("KH");
    });
  });
});

describe("Medium bot: once it has its contract", () => {
  const done = { declared: 1, won: 1 };

  it("sheds its highest card that already loses the trick", () => {
    expect(mediumChoice({ ...done, hand: "KD 7D 3D 9C 2C 5H", current: "AD" })).toBe("KD");
  });

  it("leads the card most likely to lose, not just its lowest", () => {
    // Every club above the 2 has been played, so the 2 of clubs would win.
    const history = [
      ...trick(0, "3C 4C 5C 6C"),
      ...trick(0, "7C 8C 9C 10C"),
      ...trick(0, "JC QC KC AC"),
    ];
    expect(mediumChoice({ ...done, hand: "2C 3H 9D 4S", history })).toBe("3H");
  });

  it("sheds the losing card most likely to win a trick later, not just its highest", () => {
    // The ace and king of diamonds are gone, so the queen is a master; the ace of hearts is out.
    const history = trick(2, "AD 4D KD 5D");
    expect(mediumChoice({ ...done, hand: "KH 2H QD 3D", current: "9C 10C 2C", history })).toBe(
      "QD",
    );
  });

  it("when every card wins so far, plays the one most likely to be beaten", () => {
    // Both hearts win over the 2, but the 9 is far more likely to be beaten than the king.
    expect(mediumChoice({ ...done, hand: "KH 9H 4D 3C", current: "2H" })).toBe("9H");
  });
});

describe("Medium bot: attacking an opponent's zero", () => {
  const done = { declared: 1, won: 1 };
  // Player 3 had no diamond: the 3 of diamonds would let a zero player there discard safely.
  const history = trick(2, "AD 2C 6D 5D");
  const hand = "9H 3D KC QC";

  it("in an Under round, leads a suit the zero player must follow", () => {
    const declarations: PerPlayer<number> = [5, 1, 4, 0];
    expect(mediumChoice({ ...done, hand, history, declarations })).toBe("9H");
  });

  it("without a zero, leads the card most likely to lose", () => {
    const declarations: PerPlayer<number> = [5, 1, 4, 2];
    expect(mediumChoice({ ...done, hand, history, declarations })).toBe("3D");
  });

  it("leaves a zero alone in an Over round", () => {
    const declarations: PerPlayer<number> = [9, 1, 4, 0];
    expect(mediumChoice({ ...done, hand, history, declarations })).toBe("3D");
  });

  it("leaves a zero alone once it has taken a trick", () => {
    const { view, events } = playSetup({
      ...done,
      hand,
      history,
      declarations: [5, 1, 4, 0],
    });
    const tracker = events.reduce(trackEvent, createCardTracker());
    const failed = { ...view, tricksWon: [0, 1, 0, 1] as PerPlayer<number> };
    expect(zeroAttackLead(failed, tracker, handToCards(view.hand))).toBeUndefined();
  });
});

describe("Medium bot: tuning", () => {
  it("passes its tuning on to the shared auction", () => {
    // Estimated at 5.5 tricks in spades.
    const state = auction();
    const view = {
      ...getPlayerView(state, 1),
      hand: parseHand("AS KS 10S 8S 3S AH KH 4H 6D 5D 2C 3C 4C"),
    };
    const legal = getLegalActions(state, 1);
    const bid = (tuning = MEDIUM_TUNING) => createMediumBot(1, tuning).chooseAction(view, legal);
    expect(bid()).toEqual({ type: "bid", player: 1, bid: { tricks: 6, strain: Suit.Spades } });
    const cautious = { ...MEDIUM_TUNING, auction: { bidAdjust: -1 } };
    expect(bid(cautious)).toEqual({
      type: "bid",
      player: 1,
      bid: { tricks: 5, strain: Suit.Spades },
    });
  });
});

describe("countMasters", () => {
  it("counts the cards nobody could beat if led now", () => {
    // The ace and king of trumps (no higher spade is out) and the ace of hearts.
    const { view, events } = playSetup({ hand: "AS KS AH 7H 2D", declared: 3, won: 0 });
    const tracker = events.reduce(trackEvent, createCardTracker());
    expect(countMasters(view, tracker)).toBe(3);
  });

  it("does not count a side ace that an opponent can ruff", () => {
    const { view, events } = playSetup({
      hand: "AS KS AH 7H 2D",
      declared: 3,
      won: 0,
      // Player 0 had no heart for the queen.
      history: trick(2, "QH 4H 3C 2H"),
    });
    const tracker = events.reduce(trackEvent, createCardTracker());
    expect(countMasters(view, tracker)).toBe(2);
  });
});
