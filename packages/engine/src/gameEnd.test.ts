import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { EndCondition } from "./config.js";
import { applyAction, getActivePlayers, getLegalActions } from "./game.js";
import { isGameOver, winnersOf } from "./gameEnd.js";
import { PLAYERS } from "./seating.js";
import {
  expectPhase,
  expectRejected,
  finishRound,
  pass,
  randomGame,
  testConfig,
} from "./test-utils.js";

const rounds = (n: number): EndCondition => ({ type: "rounds", rounds: n });
const target = (score: number): EndCondition => ({ type: "targetScore", target: score });

describe("end of game: conditions", () => {
  it("ends a fixed-rounds game once enough rounds are counted", () => {
    expect(isGameOver(rounds(5), 4, [0, 0, 0, 0])).toBe(false);
    expect(isGameOver(rounds(5), 5, [0, 0, 0, 0])).toBe(true);
  });

  it("ends a target-score game when anyone reaches the target, exactly or above", () => {
    expect(isGameOver(target(100), 9, [99, -20, 0, 50])).toBe(false);
    expect(isGameOver(target(100), 1, [0, 100, 0, 0])).toBe(true);
    expect(isGameOver(target(100), 1, [0, 0, 0, 130])).toBe(true);
  });

  it("finds the single highest score, or every player tied for it", () => {
    expect(winnersOf([10, 40, -5, 30])).toEqual([1]);
    expect(winnersOf([51, 51, 0, 11])).toEqual([0, 1]);
    expect(winnersOf([0, 0, 0, 0])).toEqual([0, 1, 2, 3]);
    expect(winnersOf([-30, -10, -10, -50])).toEqual([1, 2]);
  });
});

describe("end of game: target score", () => {
  // RULES.md edge case: Tie at target score
  it("declares every player tied on the highest score a winner", () => {
    const { state, events } = finishRound({
      declarations: [3, 5, 3, 1],
      tricksWonBefore: [2, 5, 4, 1],
      lastWinner: 0,
      scores: [32, 16, 10, 0],
      end: target(50),
    });
    const over = expectPhase(state, "gameOver");
    expect(over.winners).toEqual([0, 1]);
    expect(over.scores).toEqual([51, 51, 0, 11]);
    expect(events.at(-1)).toEqual({ type: "gameOver", winners: [0, 1], scores: [51, 51, 0, 11] });
    expect(events.some((event) => event.type === "dealt")).toBe(false);
  });

  it("gives the win to the highest score, not just to anyone past the target", () => {
    const { state } = finishRound({
      declarations: [1, 5, 3, 3],
      tricksWonBefore: [1, 4, 4, 3],
      lastWinner: 1,
      scores: [45, 30, 0, 0],
      end: target(50),
    });
    const over = expectPhase(state, "gameOver");
    expect(over.scores).toEqual([56, 65, -10, 19]);
    expect(over.winners).toEqual([1]);
  });

  it("keeps playing while nobody has reached the target", () => {
    const { state, events } = finishRound({
      declarations: [1, 5, 3, 3],
      tricksWonBefore: [1, 4, 4, 3],
      lastWinner: 1,
      scores: [45, 30, 0, 0],
      end: target(100),
    });
    expect(expectPhase(state, "auction").scores).toEqual([56, 65, -10, 19]);
    expect(events.at(-1)).toEqual({ type: "dealt", dealer: 1, redeal: false });
  });
});

describe("end of game: fixed rounds", () => {
  const scored = {
    declarations: [2, 5, 3, 1],
    tricksWonBefore: [2, 5, 3, 2],
    lastWinner: 0,
  } as const;
  const cancelled = {
    declarations: [0, 5, 3, 1],
    tricksWonBefore: [1, 4, 4, 3],
    lastWinner: 3,
  } as const;

  it("ends after the last counted round", () => {
    const { state } = finishRound({ ...scored, end: rounds(5) });
    const over = expectPhase(state, "gameOver");
    expect(over.roundsPlayed).toBe(5);
    expect(over.scores).toEqual([0, 55, 49, 30]);
    expect(over.winners).toEqual([1]);
  });

  it("deals again while rounds remain", () => {
    expect(finishRound({ ...scored, end: rounds(6) }).state.phase).toBe("auction");
  });

  it("counts a cancelled round toward the end when the house rule says so", () => {
    const { state, events } = finishRound({
      ...cancelled,
      end: rounds(5),
      rules: { cancelledRound: "count" },
    });
    const over = expectPhase(state, "gameOver");
    expect(over.scores).toEqual([10, 20, 30, 40]);
    expect(over.winners).toEqual([3]);
    expect(events.slice(-2)).toEqual([
      { type: "roundCancelled", tricksWon: [1, 4, 4, 4], counted: true },
      { type: "gameOver", winners: [3], scores: [10, 20, 30, 40] },
    ]);
  });

  // RULES.md edge case: Cancelled round with default settings
  it("does not end the game on a replayed cancelled round", () => {
    const { state } = finishRound({ ...cancelled, end: rounds(5) });
    expect(expectPhase(state, "auction").roundsPlayed).toBe(4);
  });
});

describe("end of game: after the game", () => {
  const { state } = finishRound({
    declarations: [2, 5, 3, 1],
    tricksWonBefore: [2, 5, 3, 2],
    lastWinner: 0,
    end: rounds(5),
  });

  it("rejects every action and offers none", () => {
    expectRejected(applyAction(state, pass(1)), "GAME_OVER");
    expect(getActivePlayers(state)).toEqual([]);
    for (const player of PLAYERS) {
      expect(getLegalActions(state, player)).toEqual([]);
    }
  });
});

describe("end of game: random full games", () => {
  it("plays any legal game from the first deal to game over", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 3 }), fc.nat(), (roundCount, seed) => {
        const { state: last } = randomGame(testConfig({}, rounds(roundCount)), seed);
        const state = expectPhase(last, "gameOver");
        expect(state.roundsPlayed).toBe(roundCount);
        expect(state.winners).toEqual(winnersOf(state.scores));
        expect(state.winners.length).toBeGreaterThan(0);
      }),
      { numRuns: 30 },
    );
  });
});
