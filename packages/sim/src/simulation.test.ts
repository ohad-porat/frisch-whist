import { createGameConfig } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { type SimulationOptions, botSeed, runSimulation } from "./simulation.js";

function options(overrides: Partial<SimulationOptions> = {}): SimulationOptions {
  const result = createGameConfig({ end: { type: "rounds", rounds: 2 } });
  if (!result.ok) {
    throw new Error("invalid test config");
  }
  return {
    games: 20,
    seed: 100,
    config: result.config,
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
