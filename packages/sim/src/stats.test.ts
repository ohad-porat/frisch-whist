import { type GameEvent, type GameState, type PerPlayer, Suit } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import type { GameOutcome, SimGame } from "./runGame.js";
import { addGame, createStats, summarize } from "./stats.js";

const ZERO: PerPlayer<number> = [0, 0, 0, 0];

const dealt = (redeal = false): GameEvent => ({ type: "dealt", dealer: 0, redeal });
const frischStarted = (frischCount: number): GameEvent => ({
  type: "frischStarted",
  frischCount,
  direction: "right",
});
const declared = (roundType: "over" | "under"): GameEvent => ({
  type: "declarationsCompleted",
  total: roundType === "over" ? 14 : 12,
  roundType,
});
const scored = (scores: PerPlayer<number>): GameEvent => ({
  type: "roundScored",
  tricksWon: ZERO,
  scoreChanges: scores,
  scores,
});
const cancelled: GameEvent = { type: "roundCancelled", tricksWon: ZERO, counted: false };
const passed: GameEvent = { type: "passed", player: 0 };
const gameOver = (scores: PerPlayer<number>, winners: number[]): GameEvent => ({
  type: "gameOver",
  scores,
  winners: winners as GameOver["winners"],
});
type GameOver = Extract<GameEvent, { type: "gameOver" }>;

/** A fake game: stats read only the events, seed, action count and rounds played. */
function game(
  events: GameEvent[],
  options: { outcome?: GameOutcome; seed?: number; actions?: number; rounds?: number } = {},
): SimGame {
  const { outcome = "finished", seed = 1, actions = 10, rounds = 1 } = options;
  return {
    outcome,
    events,
    record: {
      config: { end: { type: "rounds", rounds }, rules: {} as never },
      seed,
      actions: Array.from({ length: actions }, () => ({ type: "pass", player: 0 }) as const),
    },
    state: { roundsPlayed: rounds } as GameState,
  };
}

describe("stats", () => {
  it("counts deals, frisches, redeals, cancels and Over rounds", () => {
    const stats = createStats();
    addGame(
      stats,
      game(
        [
          // Deal 1: two frisches, then an all-pass redeal.
          dealt(),
          frischStarted(1),
          frischStarted(2),
          passed,
          // Deal 2: played out and cancelled, then replayed.
          dealt(true),
          declared("over"),
          cancelled,
          // Deal 3: one frisch, played out and scored.
          dealt(true),
          frischStarted(1),
          declared("under"),
          scored([10, -5, 0, 20]),
          gameOver([10, -5, 0, 20], [3]),
        ],
        { actions: 40, rounds: 1 },
      ),
    );
    const summary = summarize(stats);
    expect(summary.games).toBe(1);
    expect(summary.finished).toBe(1);
    expect(summary.deals).toEqual({ mean: 3, min: 3, max: 3 });
    expect(summary.frischRate).toBeCloseTo(2 / 3);
    expect(summary.frischesPerDeal).toBeCloseTo(1);
    expect(summary.passOutRedealRate).toBeCloseTo(1 / 3);
    expect(summary.cancelRate).toBeCloseTo(1 / 2);
    expect(summary.overRate).toBeCloseTo(1 / 2);
    expect(summary.actions).toEqual({ mean: 40, min: 40, max: 40 });
  });

  it("averages final scores and wins over finished games, counting tied winners", () => {
    const stats = createStats();
    addGame(stats, game([dealt(), gameOver([10, 20, 30, 40], [3])], { rounds: 2 }));
    addGame(stats, game([dealt(), gameOver([30, 0, 30, -20], [0, 2])], { rounds: 4 }));
    const summary = summarize(stats);
    expect(summary.meanScore).toEqual([20, 10, 30, 10]);
    expect(summary.meanScoreAll).toBe(17.5);
    expect(summary.winRate).toEqual([0.5, 0, 0.5, 0.5]);
    expect(summary.rounds).toEqual({ mean: 3, min: 2, max: 4 });
  });

  it("lists capped games by cap and leaves them out of scores and lengths", () => {
    const stats = createStats();
    addGame(stats, game([dealt(), gameOver([10, 0, 0, 0], [0])], { seed: 1 }));
    addGame(stats, game([dealt(), dealt(true)], { outcome: "redealCap", seed: 2 }));
    addGame(stats, game([dealt(), scored([-50, 0, 0, 0])], { outcome: "roundCap", seed: 3 }));
    const summary = summarize(stats);
    expect(summary.games).toBe(3);
    expect(summary.finished).toBe(1);
    expect(summary.redealCapSeeds).toEqual([2]);
    expect(summary.roundCapSeeds).toEqual([3]);
    expect(summary.meanScore).toEqual([10, 0, 0, 0]);
    expect(summary.deals).toEqual({ mean: 1, min: 1, max: 1 });
    // Per-deal rates still include every game.
    expect(summary.passOutRedealRate).toBeCloseTo(1 / 4);
  });

  it("counts contracts and zeros made per seat over played-out rounds", () => {
    const say = (player: 0 | 1 | 2 | 3, tricks: number): GameEvent => ({
      type: "declared",
      player,
      tricks,
    });
    // As in the engine: the auction winner's declaration is its bid, with no "declared" event.
    const win = (player: 0 | 1 | 2 | 3, tricks: number): GameEvent => ({
      type: "auctionWon",
      contract: { player, bid: { tricks, strain: Suit.Hearts } },
    });
    const won = (tricksWon: PerPlayer<number>): GameEvent => ({
      type: "roundScored",
      tricksWon,
      scoreChanges: ZERO,
      scores: ZERO,
    });
    const stats = createStats();
    addGame(
      stats,
      game([
        // Round 1: seats 0 and 2 make it, seat 1 makes a zero, seat 3 misses.
        dealt(),
        win(0, 5),
        say(1, 0),
        say(2, 4),
        say(3, 2),
        declared("under"),
        won([5, 0, 4, 4]),
        // Round 2 is cancelled: nobody makes it, seat 1's zero counts as declared.
        dealt(),
        win(0, 6),
        say(1, 0),
        say(2, 3),
        say(3, 5),
        declared("over"),
        { type: "roundCancelled", tricksWon: [3, 3, 3, 4], counted: true },
        // Round 3: seat 3 makes a zero, seat 1 fails one.
        dealt(),
        win(0, 7),
        say(1, 0),
        say(2, 7),
        say(3, 0),
        declared("over"),
        won([6, 1, 6, 0]),
        gameOver(ZERO, [0, 1, 2, 3]),
      ]),
    );
    const summary = summarize(stats);
    expect(summary.contractRate).toEqual([1 / 3, 1 / 3, 1 / 3, 1 / 3]);
    expect(summary.zerosDeclared).toEqual([0, 3, 0, 1]);
    expect(summary.zeroRate).toEqual([0, 1 / 3, 0, 1]);
  });

  it("returns zeros when there are no games", () => {
    const summary = summarize(createStats());
    expect(summary.meanScoreAll).toBe(0);
    expect(summary.frischRate).toBe(0);
    expect(summary.rounds).toEqual({ mean: 0, min: 0, max: 0 });
  });
});
