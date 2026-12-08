import { type BotLevel, type PerPlayer, createGameConfig } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { parseBenchArgs } from "./args.js";
import { type BenchmarkOptions, type Matchup, runMatchup } from "./benchmark.js";
import { formatBenchmark } from "./format.js";
import { type PlayGame, simulateOne } from "./simulation.js";

function options(overrides: Partial<BenchmarkOptions> = {}): BenchmarkOptions {
  const result = createGameConfig({ end: { type: "rounds", rounds: 3 } });
  if (!result.ok) {
    throw new Error("invalid test config");
  }
  return {
    games: 10,
    seed: 7,
    config: result.config,
    maxConsecutiveRedeals: 100,
    maxRounds: 200,
    ...overrides,
  };
}

const EASY_VS_RANDOM: Matchup = { a: "easy", b: "random", minEdge: 0 };

describe("runMatchup", () => {
  it("plays every seed in both seatings", () => {
    const calls: [PerPlayer<BotLevel>, number][] = [];
    const play: PlayGame = (setup, seed) => {
      calls.push([setup.bots, seed]);
      return simulateOne(setup, seed);
    };
    runMatchup(EASY_VS_RANDOM, options({ games: 2 }), play);
    expect(calls).toEqual([
      [["easy", "random", "easy", "random"], 7],
      [["random", "easy", "random", "easy"], 7],
      [["easy", "random", "easy", "random"], 8],
      [["random", "easy", "random", "easy"], 8],
    ]);
  });

  it("measures the stronger level's edge and win rate", () => {
    const result = runMatchup(EASY_VS_RANDOM, options());
    expect(result.pairs).toBe(10);
    expect(result.capped).toBe(0);
    expect(result.edge).toBeGreaterThan(0);
    expect(result.margin).toBeGreaterThan(0);
    expect(result.winRateA).toBeGreaterThan(result.winRateB);
    expect(result.passed).toBe(true);
  });

  it("is deterministic", () => {
    expect(runMatchup(EASY_VS_RANDOM, options())).toEqual(runMatchup(EASY_VS_RANDOM, options()));
  });

  it("gives the mirror-image edge when the sides are swapped", () => {
    const forward = runMatchup(EASY_VS_RANDOM, options());
    const backward = runMatchup({ a: "random", b: "easy", minEdge: 0 }, options());
    expect(backward.edge).toBeCloseTo(-forward.edge);
    expect(backward.winRateA).toBeCloseTo(forward.winRateB);
  });

  it("fails the gate when the edge is below the minimum", () => {
    const result = runMatchup({ ...EASY_VS_RANDOM, minEdge: 1_000_000 }, options());
    expect(result.passed).toBe(false);
  });

  it("leaves out seeds where a seating hit a safety cap", () => {
    const result = runMatchup(EASY_VS_RANDOM, options({ maxRounds: 1 }));
    expect(result.pairs).toBe(0);
    expect(result.capped).toBe(10);
    expect(result.passed).toBe(false);
  });
});

describe("formatBenchmark", () => {
  it("marks each matchup ok or FAILED under --gate", () => {
    const opts = options({ games: 3 });
    const results = [
      runMatchup(EASY_VS_RANDOM, opts),
      runMatchup({ ...EASY_VS_RANDOM, minEdge: 1_000_000 }, opts),
    ];
    const report = formatBenchmark(opts, results, 0, true);
    expect(report).toContain("easy vs random");
    expect(report).toMatch(/ ok$/m);
    expect(report).toContain("FAILED");
    expect(report).toContain("Gate        FAILED in 1 of 2 matchups");
    expect(formatBenchmark(opts, results, 0, false)).not.toContain("Gate");
  });
});

describe("parseBenchArgs", () => {
  it("uses defaults when no flags are given", () => {
    const parsed = parseBenchArgs([]);
    if (parsed.kind !== "run") {
      throw new Error(`expected options, got ${JSON.stringify(parsed)}`);
    }
    expect(parsed.options.games).toBe(500);
    expect(parsed.options.seed).toBe(1);
    expect(parsed.options.config.end).toEqual({ type: "rounds", rounds: 10 });
    expect(parsed.gate).toBe(false);
  });

  it("reads --games, --seed and --gate", () => {
    const parsed = parseBenchArgs(["--games", "20", "--seed", "5", "--gate"]);
    expect(parsed).toMatchObject({ kind: "run", options: { games: 20, seed: 5 }, gate: true });
  });

  it("rejects bad values and unknown flags", () => {
    expect(parseBenchArgs(["--games", "0"]).kind).toBe("error");
    expect(parseBenchArgs(["--bots", "easy"]).kind).toBe("error");
  });
});
