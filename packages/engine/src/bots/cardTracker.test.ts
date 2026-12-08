import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { Action } from "../actions.js";
import { SUITS, Suit, parseCard, suitOf } from "../cards.js";
import type { GameEvent } from "../events.js";
import { receiverFrom } from "../frisch.js";
import { getActivePlayers } from "../game.js";
import {
  EMPTY_HAND,
  type Hand,
  addCard,
  countInSuit,
  handFromCards,
  handToCards,
  handWithout,
  parseHand,
  removeCard,
} from "../hand.js";
import { PLAYERS, type Player, perPlayer } from "../seating.js";
import type { GameState } from "../state.js";
import {
  allPass,
  auction,
  expectPhase,
  frisch,
  randomGame,
  run,
  testConfig,
} from "../test-utils.js";
import { getPlayerView } from "../view.js";
import {
  type CardTracker,
  createCardTracker,
  isVoid,
  knownCards,
  playedCards,
  trackEvent,
  unseenCards,
  unseenInSuit,
} from "./cardTracker.js";

const track = (events: readonly GameEvent[], from = createCardTracker()): CardTracker =>
  events.reduce(trackEvent, from);

const played = (player: Player, card: string): GameEvent => ({
  type: "cardPlayed",
  player,
  card: parseCard(card),
});

const trickWon = (player: Player, trickNumber: number): GameEvent => ({
  type: "trickWon",
  player,
  trickNumber,
});

describe("card tracker: events", () => {
  // Player 1 leads hearts; player 3 is out of hearts. Player 0 wins and leads
  // clubs; player 1 is out of clubs.
  const twoTricks = [
    played(1, "5H"),
    played(2, "7H"),
    played(3, "2S"),
    played(0, "KH"),
    trickWon(0, 1),
    played(0, "3C"),
    played(1, "4D"),
  ];

  it("records who played each card", () => {
    const tracker = track(twoTricks);
    expect(tracker.playedBy[0]).toBe(parseHand("KH 3C"));
    expect(tracker.playedBy[1]).toBe(parseHand("5H 4D"));
    expect(tracker.playedBy[3]).toBe(parseHand("2S"));
    expect(playedCards(tracker)).toBe(parseHand("5H 7H 2S KH 3C 4D"));
  });

  it("marks a player void in the suit led when they do not follow it", () => {
    const tracker = track(twoTricks);
    expect(isVoid(tracker, 3, Suit.Hearts)).toBe(true);
    expect(isVoid(tracker, 1, Suit.Clubs)).toBe(true);
    // Following suit, or leading a new suit after a trick, says nothing.
    expect(isVoid(tracker, 2, Suit.Hearts)).toBe(false);
    expect(isVoid(tracker, 0, Suit.Hearts)).toBe(false);
    expect(isVoid(tracker, 1, Suit.Hearts)).toBe(false);
  });

  it("starts over on a new deal", () => {
    const tracker = track([{ type: "dealt", dealer: 1, redeal: false }], track(twoTricks));
    expect(tracker).toEqual(createCardTracker());
  });

  it("ignores events that reveal no cards", () => {
    const tracker = track(twoTricks);
    expect(trackEvent(tracker, { type: "passed", player: 2 })).toBe(tracker);
    expect(trackEvent(tracker, { type: "frischSelected", player: 2 })).toBe(tracker);
  });
});

describe("card tracker: frisch knowledge", () => {
  /** Completes a frisch in which every player passes their 3 lowest cards. */
  function passLowest(state: GameState): GameState {
    const selecting = expectPhase(state, "frisch");
    const actions: Action[] = getActivePlayers(selecting).map((player) =>
      frisch(player, handToCards(selecting.hands[player]).slice(0, 3)),
    );
    return run(selecting, actions).state;
  }

  const afterOneFrisch = passLowest(run(auction(), allPass).state);
  const afterTwoFrisches = passLowest(run(afterOneFrisch, allPass).state);

  it("knows the cards it passed in the frisch are held by their receiver", () => {
    const view = getPlayerView(afterOneFrisch, 1);
    const [record] = view.frisches;
    if (record === undefined) {
      throw new Error("expected a frisch record");
    }
    const receiver = receiverFrom(1, record.direction);
    const known = knownCards(createCardTracker(), view);
    expect(known[receiver]).toBe(handFromCards(record.passed));
    for (const player of PLAYERS.filter((p) => p !== receiver)) {
      expect(known[player]).toBe(EMPTY_HAND);
    }
  });

  it("forgets a passed card once it is played", () => {
    const view = getPlayerView(afterOneFrisch, 1);
    const [record] = view.frisches;
    const [first] = record?.passed ?? [];
    if (record === undefined || first === undefined) {
      throw new Error("expected a frisch record");
    }
    const receiver = receiverFrom(1, record.direction);
    const tracker = track([{ type: "cardPlayed", player: receiver, card: first }]);
    expect(knownCards(tracker, view)[receiver]).toBe(
      removeCard(handFromCards(record.passed), first),
    );
  });

  it("uses only the last frisch, since earlier passed cards may have moved on", () => {
    const view = getPlayerView(afterTwoFrisches, 1);
    const last = view.frisches.at(-1);
    expect(view.frisches).toHaveLength(2);
    if (last === undefined) {
      throw new Error("expected a frisch record");
    }
    const known = knownCards(createCardTracker(), view);
    expect(known[receiverFrom(1, last.direction)]).toBe(handFromCards(last.passed));
    expect(known.reduce((all, cards) => all + cards, EMPTY_HAND)).toBe(handFromCards(last.passed));
  });
});

describe("card tracker: queries against the real state", () => {
  const config = testConfig({}, { type: "rounds", rounds: 2 });

  /** Every player's view of `state`, checked against what the state really holds. */
  function expectSound(tracker: CardTracker, state: GameState): void {
    for (const player of PLAYERS) {
      const view = getPlayerView(state, player);
      const others = PLAYERS.filter((p) => p !== player).reduce(
        (all, p) => all + state.hands[p],
        EMPTY_HAND,
      );
      expect(playedCards(tracker)).toBe(view.played);
      expect(unseenCards(tracker, view)).toBe(others);
      for (const suit of SUITS) {
        expect(unseenInSuit(tracker, view, suit)).toBe(countInSuit(others, suit));
      }
      const known = knownCards(tracker, view);
      for (const holder of PLAYERS) {
        expect(handWithout(known[holder], state.hands[holder])).toBe(EMPTY_HAND);
        for (const suit of SUITS) {
          if (isVoid(tracker, holder, suit)) {
            expect(countInSuit(state.hands[holder], suit)).toBe(0);
          }
        }
      }
    }
  }

  // Plays whole games and checks the tracker after every event, so it runs for
  // seconds and its length depends on the random seeds. CI runners are about
  // twice as slow as a laptop, which pushed it past vitest's 5 s default.
  it(
    "is always right about played cards, unseen cards, voids and known cards",
    { timeout: 30_000 },
    () => {
      fc.assert(
        fc.property(fc.nat(), (seed) => {
          const game = randomGame(config, seed);
          let tracker = track(game.startEvents);
          for (const step of game.steps) {
            tracker = track(step.events, tracker);
            if (step.state.phase !== "gameOver") {
              expectSound(tracker, step.state);
            }
          }
        }),
        { numRuns: 25 },
      );
    },
  );
});

describe("card tracker: public information only", () => {
  /**
   * A mid-play state of a random game in which players 2 and 3 both still
   * hold a card of the same suit, with the tracker for its events.
   */
  function findSwappable(): { state: GameState; tracker: CardTracker; a: number; b: number } {
    for (let seed = 1; seed < 100; seed++) {
      const game = randomGame(testConfig(), seed);
      let tracker = track(game.startEvents);
      for (const step of game.steps) {
        tracker = track(step.events, tracker);
        const { state } = step;
        if (state.phase !== "play" || playedCards(tracker) === EMPTY_HAND) {
          continue;
        }
        for (const suit of SUITS) {
          const [a] = handToCards(state.hands[2]).filter((card) => suitOf(card) === suit);
          const [b] = handToCards(state.hands[3]).filter((card) => suitOf(card) === suit);
          if (a !== undefined && b !== undefined) {
            return { state, tracker, a, b };
          }
        }
      }
    }
    throw new Error("no mid-play state with a swappable pair");
  }

  it("answers the same when hidden cards are swapped between two other players", () => {
    const { state, tracker, a, b } = findSwappable();
    const swap = (hand: Hand, out: number, into: number) => addCard(removeCard(hand, out), into);
    const swapped: GameState = {
      ...state,
      hands: perPlayer((p) =>
        p === 2
          ? swap(state.hands[2], a, b)
          : p === 3
            ? swap(state.hands[3], b, a)
            : state.hands[p],
      ),
    };
    expect(swapped.hands).not.toEqual(state.hands);

    // Player 0 sees exactly the same game, so every answer is the same.
    const view = getPlayerView(state, 0);
    expect(getPlayerView(swapped, 0)).toEqual(view);
    const answers = (v: typeof view) => ({
      unseen: unseenCards(tracker, v),
      known: knownCards(tracker, v),
      voids: PLAYERS.map((p) => SUITS.map((suit) => isVoid(tracker, p, suit))),
    });
    expect(answers(getPlayerView(swapped, 0))).toEqual(answers(view));
  });
});
