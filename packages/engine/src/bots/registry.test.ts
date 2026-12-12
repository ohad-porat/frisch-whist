import { describe, expect, it } from "vitest";

import { createGame } from "../game.js";
import { replayGame } from "../replay.js";
import { perPlayer } from "../seating.js";
import { playWithBots, testConfig } from "../test-utils.js";
import { BOT_LEVELS, botSeed, createBot, isBotLevel } from "./registry.js";

describe("bot registry", () => {
  it("recognizes exactly the listed levels", () => {
    for (const level of BOT_LEVELS) {
      expect(isBotLevel(level)).toBe(true);
    }
    expect(isBotLevel("Random")).toBe(false);
    expect(isBotLevel("grandmaster")).toBe(false);
  });

  describe.each(BOT_LEVELS)("%s bot", (level) => {
    const config = testConfig({}, { type: "rounds", rounds: 3 });
    const play = (gameSeed: number, botSeed: number) =>
      playWithBots(
        createGame(config, gameSeed),
        perPlayer((p) => createBot(level, botSeed * 4 + p, { passProbability: 0.5 })),
      );

    it("plays a whole game with legal actions only", () => {
      expect(play(3, 1).state.phase).toBe("gameOver");
    });

    it("makes the same choices from the same seed", () => {
      expect(play(3, 1).actions).toEqual(play(3, 1).actions);
    });

    it("gives a game that replays exactly from its seed and action log", () => {
      const game = play(4, 2);
      const replay = replayGame({ config, seed: 4, actions: game.actions });
      expect(replay.ok).toBe(true);
      if (replay.ok) {
        expect(replay.state).toEqual(game.state);
      }
    });
  });
});

describe("botSeed", () => {
  it("never overlaps game seeds and is unique per game and seat", () => {
    const seeds = new Set<number>();
    for (const game of [0, 1, 2, 2 ** 32 - 1]) {
      for (const player of [0, 1, 2, 3] as const) {
        const seed = botSeed(game, player);
        expect(seed).toBeGreaterThan(2 ** 32);
        expect(Number.isSafeInteger(seed)).toBe(true);
        seeds.add(seed);
      }
    }
    expect(seeds.size).toBe(16);
  });
});
