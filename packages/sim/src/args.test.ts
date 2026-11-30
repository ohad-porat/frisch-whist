import { describe, expect, it } from "vitest";

import { parseSimArgs } from "./args.js";

function run(argv: string[]) {
  const parsed = parseSimArgs(argv);
  if (parsed.kind !== "run") {
    throw new Error(`expected options, got ${JSON.stringify(parsed)}`);
  }
  return parsed.options;
}

function errorOf(argv: string[]): string {
  const parsed = parseSimArgs(argv);
  if (parsed.kind !== "error") {
    throw new Error(`expected an error, got ${JSON.stringify(parsed)}`);
  }
  return parsed.message;
}

describe("parseSimArgs", () => {
  it("uses defaults when no flags are given", () => {
    const options = run([]);
    expect(options.games).toBe(1_000);
    expect(options.seed).toBe(1);
    expect(options.config.end).toEqual({ type: "rounds", rounds: 10 });
    expect(options.maxConsecutiveRedeals).toBe(100);
    expect(options.maxRounds).toBe(200);
    expect(options).not.toHaveProperty("passProbability");
    expect(options.bots).toEqual(["random", "random", "random", "random"]);
  });

  it("reads a bot level per seat from --bots", () => {
    expect(run(["--bots", "random, random,random ,random"]).bots).toEqual([
      "random",
      "random",
      "random",
      "random",
    ]);
  });

  it("rejects --bots without exactly 4 known levels", () => {
    expect(errorOf(["--bots", "random,random,random"])).toMatch(/exactly 4/);
    expect(errorOf(["--bots", "random,random,random,random,random"])).toMatch(/exactly 4/);
    expect(errorOf(["--bots", ""])).toMatch(/exactly 4/);
    expect(errorOf(["--bots", "random,genius,random,Random"])).toMatch(
      /unknown level "genius", "Random"/,
    );
  });

  it("reads every flag", () => {
    const options = run([
      "--games",
      "50",
      "--seed",
      "42",
      "--target",
      "100",
      "--pass-rate",
      "0.25",
      "--max-redeals",
      "5",
      "--max-rounds",
      "30",
    ]);
    expect(options).toMatchObject({
      games: 50,
      seed: 42,
      passProbability: 0.25,
      maxConsecutiveRedeals: 5,
      maxRounds: 30,
    });
    expect(options.config.end).toEqual({ type: "targetScore", target: 100 });
  });

  it("asks for help", () => {
    expect(parseSimArgs(["--help"]).kind).toBe("help");
    expect(parseSimArgs(["-h"]).kind).toBe("help");
  });

  it("rejects bad numbers", () => {
    expect(errorOf(["--games", "0"])).toMatch(/--games/);
    expect(errorOf(["--games", "abc"])).toMatch(/--games/);
    expect(errorOf(["--games", "1.5"])).toMatch(/--games/);
    expect(errorOf(["--seed", "-1"])).toMatch(/--seed/);
    expect(errorOf(["--seed", String(2 ** 32)])).toMatch(/--seed/);
    expect(errorOf(["--pass-rate", "1.5"])).toMatch(/--pass-rate/);
    expect(errorOf(["--pass-rate", ""])).toMatch(/--pass-rate/);
  });

  it("rejects end conditions the engine does not allow", () => {
    expect(errorOf(["--rounds", "21"])).toMatch(/--rounds/);
    expect(errorOf(["--target", "10"])).toMatch(/--target/);
    expect(errorOf(["--rounds", "5", "--target", "100"])).toMatch(/not both/);
  });

  it("reads --transcript with the shared game options", () => {
    const parsed = parseSimArgs(["--transcript", "7", "--rounds", "2", "--pass-rate", "0.5"]);
    expect(parsed.kind).toBe("transcript");
    if (parsed.kind === "transcript") {
      expect(parsed.seed).toBe(7);
      expect(parsed.setup.config.end).toEqual({ type: "rounds", rounds: 2 });
      expect(parsed.setup.passProbability).toBe(0.5);
    }
  });

  it("rejects --transcript with --games or --seed, or a bad seed", () => {
    expect(errorOf(["--transcript", "7", "--games", "5"])).toMatch(/--transcript/);
    expect(errorOf(["--transcript", "7", "--seed", "5"])).toMatch(/--transcript/);
    expect(errorOf(["--transcript", "-1"])).toMatch(/--transcript/);
  });

  it("reads --check, off by default", () => {
    const off = parseSimArgs([]);
    const on = parseSimArgs(["--check", "--games", "10"]);
    expect(off.kind === "run" && off.check).toBe(false);
    expect(on.kind === "run" && on.check).toBe(true);
  });

  it("rejects --check with --transcript, which always checks", () => {
    expect(errorOf(["--transcript", "7", "--check"])).toMatch(/--check/);
  });

  it("rejects unknown flags and positional arguments", () => {
    expect(errorOf(["--fast"])).toMatch(/fast/);
    expect(errorOf(["100"])).toMatch(/100/);
  });
});
