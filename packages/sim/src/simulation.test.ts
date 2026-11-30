import { createGameConfig } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import {
  type PlayGame,
  type SimulationOptions,
  botSeed,
  checkSimulation,
  runSimulation,
  simulateOne,
} from "./simulation.js";

function options(overrides: Partial<SimulationOptions> = {}): SimulationOptions {
  const result = createGameConfig({ end: { type: "rounds", rounds: 2 } });
  if (!result.ok) {
    throw new Error("invalid test config");
  }
  return {
    games: 20,
    seed: 100,
    config: result.config,
    bots: ["random", "random", "random", "random"],
    passProbability: 0.5,
    maxConsecutiveRedeals: 100,
    maxRounds: 200,
    ...overrides,
  };
}

describe("runSimulation", () => {
  it("finishes every game and gives the same stats for the same options", () => {
    const first = runSimulation(options());
    expect(first.games).toBe(20);
    expect(first.finished).toBe(20);
    expect(runSimulation(options())).toEqual(first);
  });

  it("gives different stats for a different seed", () => {
    expect(runSimulation(options({ seed: 101 }))).not.toEqual(runSimulation(options()));
  });

  it("produces frisches when bots pass often", () => {
    expect(runSimulation(options({ passProbability: 0.9 })).frischRate).toBeGreaterThan(0);
  });
});

describe("checkSimulation", () => {
  it("passes real games and gives the same stats as an unchecked run", () => {
    const checked = checkSimulation(options());
    expect(checked.failures).toEqual([]);
    expect(checked.stats).toEqual(runSimulation(options()));
  });

  it("lists games that crash by seed and keeps going", () => {
    const play: PlayGame = (setup, seed) => {
      if (seed === 103 || seed === 107) {
        throw new Error("boom");
      }
      return simulateOne(setup, seed);
    };
    const { stats, failures } = checkSimulation(options(), play);
    expect(failures.map((f) => f.seed)).toEqual([103, 107]);
    expect(failures[0]?.message).toBe("crashed: Error: boom");
    expect(stats.games).toBe(18);
  });

  it("fails a game whose record does not replay to its event log", () => {
    const play: PlayGame = (setup, seed) => {
      const game = simulateOne(setup, seed);
      return seed === 105 ? { ...game, events: game.events.slice(1) } : game;
    };
    const { failures } = checkSimulation(options(), play);
    expect(failures).toHaveLength(1);
    expect(failures[0]?.seed).toBe(105);
    expect(failures[0]?.message).toMatch(/^replay check failed: event 0 differs/);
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
