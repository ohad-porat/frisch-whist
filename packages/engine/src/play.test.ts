import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { Action } from "./actions.js";
import { NO_TRUMP, type Strain } from "./bid.js";
import { type Card, DECK_SIZE, Suit, parseCard } from "./cards.js";
import { applyAction, getLegalActions } from "./game.js";
import { EMPTY_HAND, countCards, formatHand, handToCards, hasCard, parseHand } from "./hand.js";
import { legalCards, trickWinner } from "./play.js";
import type { Player } from "./seating.js";
import type { GameState, PlayState, Trick } from "./state.js";
import {
  expectIllegal,
  expectPhase,
  expectRejected,
  playCard,
  run,
  trickPlay,
} from "./test-utils.js";

const { Clubs, Hearts, Spades } = Suit;

const cards = (text: string): Card[] => (text === "" ? [] : text.split(" ").map(parseCard));
const trickOf = (leader: Player, text: string): Trick => ({ leader, cards: cards(text) });
const asPlay = (state: GameState) => expectPhase(state, "play");

/** Trick play with player 1 as the contract holder and hands set by text. */
function playWith(strain: Strain, hands: [string, string, string, string]): PlayState {
  return {
    ...trickPlay(1, 5, strain),
    hands: [parseHand(hands[0]), parseHand(hands[1]), parseHand(hands[2]), parseHand(hands[3])],
  };
}

describe("play: legal cards", () => {
  const hand = parseHand("2C 9C AH 3S KS");

  it("allows any card when leading", () => {
    expect(legalCards(hand, trickOf(0, ""))).toBe(hand);
  });

  it("requires following the suit led", () => {
    expect(formatHand(legalCards(hand, trickOf(3, "5S")))).toBe("3S KS");
  });

  it("allows any card when void in the suit led", () => {
    expect(legalCards(hand, trickOf(3, "5D"))).toBe(hand);
  });

  it("offers exactly the legal cards as actions", () => {
    const state = playWith(Hearts, ["2C", "AC 3S", "KC 4D", "QH"]);
    expect(getLegalActions(state, 1)).toEqual([playCard(1, "AC"), playCard(1, "3S")]);
    const { state: afterLead } = run(state, [playCard(1, "AC")]);
    expect(getLegalActions(afterLead, 2)).toEqual([playCard(2, "KC")]);
  });
});

describe("play: trick winner", () => {
  it("gives the trick to the highest card of the suit led when no trump is played", () => {
    expect(trickWinner(trickOf(1, "5D KD AC 9D"), Hearts)).toBe(2);
  });

  it("lets a low trump beat a high card of the suit led", () => {
    expect(trickWinner(trickOf(1, "AD 2H KD QD"), Hearts)).toBe(2);
  });

  it("gives the trick to the highest of several trumps", () => {
    expect(trickWinner(trickOf(3, "AD 2H 10H 5H"), Hearts)).toBe(1);
  });

  it("ignores a high off-suit card that is not trump", () => {
    expect(trickWinner(trickOf(0, "3C AS 2C 4C"), Hearts)).toBe(3);
  });

  it("has no trump in No Trump", () => {
    expect(trickWinner(trickOf(2, "3C AS 2H 4C"), NO_TRUMP)).toBe(1);
  });

  it("handles trump being the suit led", () => {
    expect(trickWinner(trickOf(0, "5S AD KS 2S"), Spades)).toBe(2);
  });
});

describe("play: turn order and tricks", () => {
  it("has the auction winner lead the first trick", () => {
    const state = trickPlay(2, 6, Clubs);
    expect(state.toAct).toBe(2);
    expect(state.trick).toEqual({ leader: 2, cards: [] });
  });

  // RULES.md edge case: Leading trump
  it("allows leading trump on the first trick", () => {
    const state = playWith(Hearts, ["2C", "2H 3C", "4C", "5C"]);
    expect(run(state, [playCard(1, "2H")]).state.phase).toBe("play");
  });

  // RULES.md edge case: Leading trump
  it("allows leading trump on a later trick before any trump has been played", () => {
    const state = playWith(Hearts, ["2C 4H", "AC 2H", "3C 5H", "4C 6H"]);
    const { state: next } = run(state, [
      playCard(1, "AC"),
      playCard(2, "3C"),
      playCard(3, "4C"),
      playCard(0, "2C"),
      playCard(1, "2H"),
    ]);
    expect(asPlay(next).trick).toEqual(trickOf(1, "2H"));
  });

  it("passes the turn to the right and the lead to the trick winner", () => {
    const state = playWith(Hearts, ["9D 2C", "5D 3C", "2H 4C", "KD 5C"]);
    const { state: next, events } = run(state, [
      playCard(1, "5D"),
      playCard(2, "2H"),
      playCard(3, "KD"),
      playCard(0, "9D"),
    ]);
    const play = asPlay(next);
    expect(play.toAct).toBe(2);
    expect(play.trick).toEqual({ leader: 2, cards: [] });
    expect(play.tricksWon).toEqual([0, 0, 1, 0]);
    expect(play.hands.map(formatHand)).toEqual(["2C", "3C", "4C", "5C"]);
    expect(events).toEqual([
      { type: "cardPlayed", player: 1, card: parseCard("5D") },
      { type: "cardPlayed", player: 2, card: parseCard("2H") },
      { type: "cardPlayed", player: 3, card: parseCard("KD") },
      { type: "cardPlayed", player: 0, card: parseCard("9D") },
      { type: "trickWon", player: 2, trickNumber: 1 },
    ]);
  });
});

describe("play: illegal moves", () => {
  const state = playWith(Hearts, ["2C 2D", "AC 3S", "KC 4D", "QH 5C"]);

  it("rejects a card the player does not hold", () => {
    expectIllegal(applyAction(state, playCard(1, "2C")), "CARD_NOT_IN_HAND");
  });

  it("rejects not following suit when able", () => {
    const { state: afterLead } = run(state, [playCard(1, "AC")]);
    const result = applyAction(afterLead, playCard(2, "4D"));
    expectIllegal(result, "MUST_FOLLOW_SUIT");
    if (!result.ok) {
      expect(result.error.data).toEqual({
        reason: "MUST_FOLLOW_SUIT",
        card: parseCard("4D"),
        ledSuit: Clubs,
      });
    }
  });

  it("rejects playing out of turn", () => {
    expectRejected(applyAction(state, playCard(2, "KC")), "NOT_YOUR_TURN");
  });

  it.each([[52], [-1], [1.5], ["AS"], [undefined]])("rejects malformed card %j", (card) => {
    const action = { type: "play", player: 1, card } as unknown as Action;
    expectIllegal(applyAction(state, action), "INVALID_CARD");
  });
});

describe("play: random games", () => {
  it("plays legal cards only, each once, and counts every trick", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1000 }),
        fc.constantFrom<Strain>(NO_TRUMP, Clubs, Hearts, Spades),
        fc.array(fc.nat(), { minLength: 51, maxLength: 51 }),
        (seed, strain, choices) => {
          let state: PlayState = trickPlay(1, 5, strain, {}, seed);
          const played = new Set<Card>();
          // 12 full tricks plus 3 cards of the 13th; the 52nd card ends the round (see scoring tests).
          for (const choice of choices) {
            const player = state.toAct;
            const legal = legalCards(state.hands[player], state.trick);
            const options = handToCards(legal);
            const card = options[choice % options.length];
            if (card === undefined) {
              throw new Error("no legal card");
            }
            expect(hasCard(state.hands[player], card)).toBe(true);
            expect(played.has(card)).toBe(false);
            played.add(card);
            state = asPlay(run(state, [{ type: "play", player, card }]).state);
            const completed = Math.floor(played.size / 4);
            expect(state.tricksWon.reduce((a, b) => a + b, 0)).toBe(completed);
            expect(state.trick.cards).toHaveLength(played.size % 4);
          }
          const remaining = state.hands.reduce((total, hand) => total + countCards(hand), 0);
          expect(remaining).toBe(DECK_SIZE - played.size);
          expect(state.hands.filter((hand) => hand !== EMPTY_HAND)).toHaveLength(1);
        },
      ),
    );
  });
});
