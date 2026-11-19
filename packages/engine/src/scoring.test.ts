import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { NO_TRUMP, type Strain } from "./bid.js";
import { type Card, Suit } from "./cards.js";
import type { RulesConfig } from "./config.js";
import { roundTypeOf } from "./declaration.js";
import type { GameEvent } from "./events.js";
import { handToCards, parseHand } from "./hand.js";
import { legalCards } from "./play.js";
import { contractScore, madeContract } from "./scoring.js";
import { PLAYERS, type PerPlayer, type Player, perPlayer } from "./seating.js";
import type { GameState, PlayState } from "./state.js";
import { expectPhase, playCard, run, trickPlay } from "./test-utils.js";

const { Clubs, Hearts } = Suit;

describe("scoring: contract score", () => {
  it.each([
    [4, 4, 26],
    [1, 1, 11],
    [13, 13, 179],
    [4, 6, -20],
    [4, 2, -20],
    [5, 0, -50],
  ])("declared %i, took %i: %i", (declared, taken, score) => {
    expect(contractScore(declared, taken, "under")).toBe(score);
    expect(contractScore(declared, taken, "over")).toBe(score);
  });

  it("gives a made zero +50 in an Under round and +25 in an Over round", () => {
    expect(contractScore(0, 0, "under")).toBe(50);
    expect(contractScore(0, 0, "over")).toBe(25);
  });

  // RULES.md edge case: a failed zero follows the formula with no cap.
  it.each([
    [1, -50],
    [3, -30],
    [6, 0],
    [7, 10],
    [13, 70],
  ])("gives a zero that took %i tricks %i", (taken, score) => {
    expect(contractScore(0, taken, "under")).toBe(score);
    expect(contractScore(0, taken, "over")).toBe(score);
  });

  it("never counts a failed zero as made, even with a positive score", () => {
    expect(madeContract(0, 0)).toBe(true);
    expect(madeContract(0, 7)).toBe(false);
    expect(madeContract(5, 5)).toBe(true);
    expect(madeContract(5, 6)).toBe(false);
  });
});

/**
 * Plays the 13th trick of a round. Dealer 0, scores [10, 20, 30, 40] and 4
 * rounds played so far. Player 0 leads clubs and `lastWinner` holds the ace.
 */
function finishRound(
  declarations: PerPlayer<number>,
  tricksWonBefore: PerPlayer<number>,
  lastWinner: Player,
  rules: Partial<RulesConfig> = {},
): { state: GameState; events: GameEvent[] } {
  const low = ["2C", "3C", "4C"];
  const cards = perPlayer((p) => (p === lastWinner ? "AC" : (low.shift() ?? "")));
  const start: PlayState = {
    ...trickPlay(1, 5, NO_TRUMP, rules),
    roundsPlayed: 4,
    scores: [10, 20, 30, 40],
    declarations,
    tricksWon: tricksWonBefore,
    hands: perPlayer((p) => parseHand(cards[p])),
    trick: { leader: 0, cards: [] },
    toAct: 0,
  };
  return run(
    start,
    PLAYERS.map((p) => playCard(p, cards[p])),
  );
}

describe("scoring: round end", () => {
  it("scores the round, passes the deal right and counts the round", () => {
    // Declarations total 11 (Under). Player 0 wins the last trick.
    const { state, events } = finishRound([2, 5, 3, 1], [2, 5, 3, 2], 0);
    const scoreChanges = [-10, 35, 19, -10];
    const scores = [0, 55, 49, 30];
    expect(events.slice(-3)).toEqual([
      { type: "trickWon", player: 0, trickNumber: 13 },
      { type: "roundScored", tricksWon: [3, 5, 3, 2], scoreChanges, scores },
      { type: "dealt", dealer: 1, redeal: false },
    ]);
    const next = expectPhase(state, "auction");
    expect(next.scores).toEqual(scores);
    expect(next.roundsPlayed).toBe(5);
    expect(next.dealer).toBe(1);
    expect(next.toAct).toBe(2);
    expect(next.frischCount).toBe(0);
    expect(next.hands.every((hand) => handToCards(hand).length === 13)).toBe(true);
  });

  it("scores a made zero by the round type", () => {
    // Total 14 (Over): the zero gets +25.
    const { events } = finishRound([0, 5, 5, 4], [0, 5, 4, 3], 2);
    expect(events).toContainEqual(
      expect.objectContaining({ type: "roundScored", scoreChanges: [25, 35, 35, -10] }) as unknown,
    );
  });

  // RULES.md edge cases: everyone fails, including a zero bid; cancelled with default settings.
  it("cancels the round when everyone fails, and the same dealer deals again", () => {
    const { state, events } = finishRound([0, 5, 3, 1], [1, 4, 4, 3], 3);
    expect(events.slice(-2)).toEqual([
      { type: "roundCancelled", tricksWon: [1, 4, 4, 4], counted: false },
      { type: "dealt", dealer: 0, redeal: true },
    ]);
    const next = expectPhase(state, "auction");
    expect(next.scores).toEqual([10, 20, 30, 40]);
    expect(next.roundsPlayed).toBe(4);
    expect(next.dealer).toBe(0);
  });

  // RULES.md edge case: a failed zero with a positive score still counts as failed.
  it("cancels the round when the only positive score is a failed zero", () => {
    expect(contractScore(0, 7, "under")).toBeGreaterThan(0);
    const { events } = finishRound([0, 5, 3, 4], [6, 2, 2, 2], 0);
    expect(events).toContainEqual({
      type: "roundCancelled",
      tricksWon: [7, 2, 2, 2],
      counted: false,
    });
    expect(events.some((event) => event.type === "roundScored")).toBe(false);
  });

  it("counts a cancelled round and passes the deal when the house rule says so", () => {
    const { state, events } = finishRound([0, 5, 3, 1], [1, 4, 4, 3], 3, {
      cancelledRound: "count",
    });
    expect(events.slice(-2)).toEqual([
      { type: "roundCancelled", tricksWon: [1, 4, 4, 4], counted: true },
      { type: "dealt", dealer: 1, redeal: false },
    ]);
    const next = expectPhase(state, "auction");
    expect(next.scores).toEqual([10, 20, 30, 40]);
    expect(next.roundsPlayed).toBe(5);
    expect(next.dealer).toBe(1);
  });
});

describe("scoring: random rounds", () => {
  it("plays 13 tricks, then scores or cancels the round and deals again", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1000 }),
        fc.constantFrom<Strain>(NO_TRUMP, Clubs, Hearts, Suit.Spades),
        fc.array(fc.nat(), { minLength: 52, maxLength: 52 }),
        (seed, strain, choices) => {
          const start = trickPlay(1, 5, strain, {}, seed);
          let state: GameState = start;
          const events: GameEvent[] = [];
          for (const choice of choices) {
            const play = expectPhase(state, "play");
            const player = play.toAct;
            const options: Card[] = handToCards(legalCards(play.hands[player], play.trick));
            const card = options[choice % options.length];
            if (card === undefined) {
              throw new Error("no legal card");
            }
            const result = run(play, [{ type: "play", player, card }]);
            state = result.state;
            events.push(...result.events);
          }
          const next = expectPhase(state, "auction");
          expect(events.filter((event) => event.type === "trickWon")).toHaveLength(13);
          const end = events.find(
            (event) => event.type === "roundScored" || event.type === "roundCancelled",
          );
          if (end === undefined) {
            throw new Error("round did not end");
          }
          const { tricksWon } = end;
          expect(tricksWon.reduce((a, b) => a + b, 0)).toBe(13);
          const made = PLAYERS.some((p) => madeContract(start.declarations[p], tricksWon[p]));
          if (end.type === "roundScored") {
            const total = start.declarations.reduce((a, b) => a + b, 0);
            const expected = PLAYERS.map((p) =>
              contractScore(start.declarations[p], tricksWon[p], roundTypeOf(total)),
            );
            expect(made).toBe(true);
            expect(end.scoreChanges).toEqual(expected);
            expect(next.scores).toEqual(expected);
            expect(next.roundsPlayed).toBe(1);
          } else {
            expect(made).toBe(false);
            expect(next.scores).toEqual([0, 0, 0, 0]);
            expect(next.roundsPlayed).toBe(0);
            expect(next.dealer).toBe(start.dealer);
          }
        },
      ),
    );
  });
});
