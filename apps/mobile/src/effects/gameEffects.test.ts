import type { GameEvent, Player } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { effectOf, turnIsFelt } from "./gameEffects";

const VIEWER: Player = 0;
const cardPlayed = (player: Player): GameEvent => ({ type: "cardPlayed", player, card: 5 });
const trickWon = (player: Player): GameEvent => ({ type: "trickWon", player, trickNumber: 1 });

describe("effectOf", () => {
  it("sounds every card and trick, but only the viewer's are felt", () => {
    expect(effectOf(cardPlayed(VIEWER), VIEWER, false)).toEqual({ sound: "card", haptic: "tap" });
    expect(effectOf(cardPlayed(2), VIEWER, false)).toEqual({ sound: "card", haptic: null });
    expect(effectOf(trickWon(VIEWER), VIEWER, false)).toEqual({ sound: "trick", haptic: "tap" });
    expect(effectOf(trickWon(3), VIEWER, false)).toEqual({ sound: "trick", haptic: null });
  });

  it("tells a made contract from a missed one, whatever the score", () => {
    // A failed zero with 8 tricks scores +20 and is still a missed contract.
    const scored: GameEvent = {
      type: "roundScored",
      tricksWon: [8, 2, 2, 1],
      scoreChanges: [20, 14, -10, -20],
      scores: [20, 14, -10, -20],
    };
    expect(effectOf(scored, VIEWER, true)).toEqual({ sound: "roundMade", haptic: "success" });
    expect(effectOf(scored, VIEWER, false)).toEqual({ sound: "roundMissed", haptic: "failure" });
  });

  it("treats a cancelled round as missed", () => {
    const cancelled: GameEvent = {
      type: "roundCancelled",
      tricksWon: [4, 4, 4, 1],
      counted: false,
    };
    expect(effectOf(cancelled, VIEWER, false)?.sound).toBe("roundMissed");
  });

  it("is felt at game over only by a winner", () => {
    const over = (winners: readonly Player[]): GameEvent => ({
      type: "gameOver",
      winners,
      scores: [10, 10, 0, 0],
    });
    expect(effectOf(over([0, 1]), VIEWER, false)).toEqual({ sound: "gameOver", haptic: "success" });
    expect(effectOf(over([1]), VIEWER, false)).toEqual({ sound: "gameOver", haptic: null });
  });

  it("is silent for calls", () => {
    expect(effectOf({ type: "passed", player: 1 }, VIEWER, false)).toBeNull();
    expect(effectOf({ type: "declared", player: 1, tricks: 3 }, VIEWER, false)).toBeNull();
  });
});

describe("turnIsFelt", () => {
  it("skips only a turn that follows the viewer's own trick", () => {
    expect(turnIsFelt(trickWon(VIEWER), VIEWER)).toBe(false);
    expect(turnIsFelt(trickWon(1), VIEWER)).toBe(true);
    expect(turnIsFelt(cardPlayed(3), VIEWER)).toBe(true);
    expect(turnIsFelt(undefined, VIEWER)).toBe(true);
  });
});
