import { createGameConfig } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { parseSimArgs } from "./args.js";
import { formatCheck, rerunCommand } from "./format.js";
import type { SimulationOptions } from "./simulation.js";

function options(overrides: Partial<SimulationOptions> = {}): SimulationOptions {
  const result = createGameConfig({ end: { type: "targetScore", target: 150 } });
  if (!result.ok) {
    throw new Error("invalid test config");
  }
  return {
    games: 20,
    seed: 100,
    config: result.config,
    bots: ["random", "random", "random", "random"],
    passProbability: 0.9,
    maxConsecutiveRedeals: 7,
    maxRounds: 50,
    ...overrides,
  };
}

describe("rerunCommand", () => {
  it("gives a command that parses back to the same game", () => {
    const command = rerunCommand(options(), 117);
    expect(command).toMatch(/^pnpm sim --transcript 117 /);
    const parsed = parseSimArgs(command.split(" ").slice(2));
    expect(parsed.kind).toBe("transcript");
    if (parsed.kind === "transcript") {
      const { games: _games, seed: _seed, ...setup } = options();
      expect(parsed.seed).toBe(117);
      expect(parsed.setup).toEqual(setup);
    }
  });

  it("leaves out the pass rate when bots choose uniformly", () => {
    const { passProbability: _p, ...uniform } = options();
    expect(rerunCommand(uniform, 1)).not.toContain("--pass-rate");
  });
});

describe("formatCheck", () => {
  it("reports OK when no game failed", () => {
    expect(formatCheck(options(), [])).toMatch(/^Check {7}OK \(20 games/);
  });

  it("lists each failing seed with its rerun command", () => {
    const text = formatCheck(options(), [{ seed: 104, message: "crashed: Error: boom" }]);
    expect(text).toContain("FAILED in 1 of 20 games");
    expect(text).toContain("seed 104: crashed: Error: boom");
    expect(text).toContain(`rerun: ${rerunCommand(options(), 104)}`);
  });

  it("summarizes failures beyond the first ten", () => {
    const failures = Array.from({ length: 12 }, (_, i) => ({ seed: i, message: "x" }));
    const text = formatCheck(options(), failures);
    expect(text.match(/rerun:/g)).toHaveLength(10);
    expect(text).toContain("+2 more");
  });
});
