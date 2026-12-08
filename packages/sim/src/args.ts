import { parseArgs } from "node:util";

import {
  BOT_LEVELS,
  type BotLevel,
  type EndCondition,
  type GameConfig,
  type PerPlayer,
  createGameConfig,
  isBotLevel,
} from "@frisch-whist/engine";

import type { BenchmarkOptions } from "./benchmark.js";
import type { GameSetup, SimulationOptions } from "./simulation.js";

export const USAGE = `Usage: pnpm sim [options]
       pnpm sim --check [options]
       pnpm sim --transcript S [options]

Runs bot-vs-bot games and prints statistics per seat, or prints a
transcript of one game and checks that it replays exactly.
With --check, every game is checked too, and any crash or replay mismatch
is listed by seed and makes the command fail (used as a fuzz test in CI).

Options:
  --games N        Number of games to run (default 1000)
  --check          Check every game: no crashes, and it replays to its own event
                   log; exits with code 1 if any game fails
  --transcript S   Print a transcript of the game with seed S instead of stats;
                   with the same other options it is game S of any stats run
  --bots L,L,L,L   Bot level for seats 0-3 (default random,random,random,random);
                   levels: ${BOT_LEVELS.join(", ")}
  --seed S         Seed of the first game, 0 to 4294967295; game i uses S + i (default 1)
  --rounds R       End after R rounds (default 10)
  --target T       End when a player reaches T points (instead of --rounds)
  --pass-rate P    Random bots pass with probability P (0-1) when passing is legal;
                   omitted: pass is picked uniformly like any other action
  --max-redeals M  Stop a game after M consecutive redeals (default 100)
  --max-rounds M   Stop a game after M counted rounds (default 200)
  -h, --help       Show this help`;

const DEFAULTS = { games: 1_000, seed: 1, rounds: 10, maxRedeals: 100, maxRounds: 200 } as const;
const MAX_SEED = 2 ** 32 - 1;
const BENCH_DEFAULTS_GAMES = 500;

export type ParsedArgs =
  | { readonly kind: "run"; readonly options: SimulationOptions; readonly check: boolean }
  | { readonly kind: "transcript"; readonly setup: GameSetup; readonly seed: number }
  | { readonly kind: "help" }
  | { readonly kind: "error"; readonly message: string };

export function parseSimArgs(argv: readonly string[]): ParsedArgs {
  let values;
  try {
    ({ values } = parseArgs({
      args: [...argv],
      strict: true,
      allowPositionals: false,
      options: {
        games: { type: "string" },
        seed: { type: "string" },
        bots: { type: "string" },
        check: { type: "boolean" },
        transcript: { type: "string" },
        rounds: { type: "string" },
        target: { type: "string" },
        "pass-rate": { type: "string" },
        "max-redeals": { type: "string" },
        "max-rounds": { type: "string" },
        help: { type: "boolean", short: "h" },
      },
    }));
  } catch (error) {
    return { kind: "error", message: error instanceof Error ? error.message : String(error) };
  }
  if (values.help === true) {
    return { kind: "help" };
  }

  try {
    const maxConsecutiveRedeals = wholeNumber(
      "--max-redeals",
      values["max-redeals"],
      DEFAULTS.maxRedeals,
      0,
    );
    const maxRounds = wholeNumber("--max-rounds", values["max-rounds"], DEFAULTS.maxRounds, 1);
    const config = gameConfig(values.rounds, values.target);
    const passRate = values["pass-rate"];
    const setup: GameSetup = {
      config,
      bots: botLevels(values.bots),
      maxConsecutiveRedeals,
      maxRounds,
      ...(passRate === undefined ? {} : { passProbability: probability("--pass-rate", passRate) }),
    };
    if (values.transcript !== undefined) {
      if (values.games !== undefined || values.seed !== undefined) {
        throw new ArgError(
          "--transcript takes the game's seed; do not combine it with --games or --seed",
        );
      }
      if (values.check === true) {
        throw new ArgError("--transcript always checks the replay; do not combine it with --check");
      }
      const seed = wholeNumber("--transcript", values.transcript, 0, 0, MAX_SEED);
      return { kind: "transcript", setup, seed };
    }
    const games = wholeNumber("--games", values.games, DEFAULTS.games, 1);
    const seed = wholeNumber("--seed", values.seed, DEFAULTS.seed, 0, MAX_SEED);
    return { kind: "run", options: { ...setup, games, seed }, check: values.check === true };
  } catch (error) {
    if (error instanceof ArgError) {
      return { kind: "error", message: error.message };
    }
    throw error;
  }
}

class ArgError extends Error {}

function wholeNumber(
  flag: string,
  raw: string | undefined,
  fallback: number,
  min: number,
  max = Number.MAX_SAFE_INTEGER,
): number {
  if (raw === undefined) {
    return fallback;
  }
  const value = Number(raw);
  if (raw.trim() === "" || !Number.isSafeInteger(value) || value < min || value > max) {
    const upper = max === Number.MAX_SAFE_INTEGER ? "" : ` to ${String(max)}`;
    throw new ArgError(`${flag} must be a whole number from ${String(min)}${upper}, got "${raw}"`);
  }
  return value;
}

function probability(flag: string, raw: string): number {
  const value = Number(raw);
  if (raw.trim() === "" || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new ArgError(`${flag} must be a number from 0 to 1, got "${raw}"`);
  }
  return value;
}

const DEFAULT_BOTS: PerPlayer<BotLevel> = ["random", "random", "random", "random"];

function botLevels(raw: string | undefined): PerPlayer<BotLevel> {
  if (raw === undefined) {
    return DEFAULT_BOTS;
  }
  const names = raw.split(",").map((name) => name.trim());
  const [a, b, c, d] = names;
  if (
    names.length !== 4 ||
    a === undefined ||
    b === undefined ||
    c === undefined ||
    d === undefined
  ) {
    throw new ArgError(`--bots takes exactly 4 levels separated by commas, got "${raw}"`);
  }
  const unknown = names.filter((name) => !isBotLevel(name));
  if (unknown.length > 0) {
    throw new ArgError(
      `--bots: unknown level "${unknown.join('", "')}"; levels: ${BOT_LEVELS.join(", ")}`,
    );
  }
  return [a, b, c, d] as PerPlayer<BotLevel>;
}

function gameConfig(rounds: string | undefined, target: string | undefined): GameConfig {
  if (rounds !== undefined && target !== undefined) {
    throw new ArgError("use either --rounds or --target, not both");
  }
  const end: EndCondition =
    target === undefined
      ? { type: "rounds", rounds: wholeNumber("--rounds", rounds, DEFAULTS.rounds, 1) }
      : { type: "targetScore", target: wholeNumber("--target", target, 0, 1) };
  const result = createGameConfig({ end });
  if (!result.ok) {
    const flag = end.type === "rounds" ? "--rounds" : "--target";
    const detail = result.errors.map((e) => `${e.code} ${JSON.stringify(e.data)}`).join("; ");
    throw new ArgError(`invalid ${flag}: ${detail}`);
  }
  return result.config;
}

export const BENCH_USAGE = `Usage: pnpm bench [options]

Seat-balanced head-to-head benchmark of the bot levels (see docs/BOTS.md):
each seed is played twice, as A,B,A,B and as B,A,B,A, over ${String(DEFAULTS.rounds)}-round games.
With --gate, exits with code 1 if any matchup's edge is below its minimum
(used in CI so a bot regression fails the build).

Options:
  --games N   Seeds per matchup, each played in both seatings (default ${String(BENCH_DEFAULTS_GAMES)})
  --seed S    Seed of the first game, 0 to 4294967295; game i uses S + i (default 1)
  --gate      Fail if any matchup misses its minimum edge
  -h, --help  Show this help`;

export type ParsedBenchArgs =
  | { readonly kind: "run"; readonly options: BenchmarkOptions; readonly gate: boolean }
  | { readonly kind: "help" }
  | { readonly kind: "error"; readonly message: string };

export function parseBenchArgs(argv: readonly string[]): ParsedBenchArgs {
  let values;
  try {
    ({ values } = parseArgs({
      args: [...argv],
      strict: true,
      allowPositionals: false,
      options: {
        games: { type: "string" },
        seed: { type: "string" },
        gate: { type: "boolean" },
        help: { type: "boolean", short: "h" },
      },
    }));
  } catch (error) {
    return { kind: "error", message: error instanceof Error ? error.message : String(error) };
  }
  if (values.help === true) {
    return { kind: "help" };
  }
  try {
    const options: BenchmarkOptions = {
      config: gameConfig(undefined, undefined),
      maxConsecutiveRedeals: DEFAULTS.maxRedeals,
      maxRounds: DEFAULTS.maxRounds,
      games: wholeNumber("--games", values.games, BENCH_DEFAULTS_GAMES, 1),
      seed: wholeNumber("--seed", values.seed, DEFAULTS.seed, 0, MAX_SEED),
    };
    return { kind: "run", options, gate: values.gate === true };
  } catch (error) {
    if (error instanceof ArgError) {
      return { kind: "error", message: error.message };
    }
    throw error;
  }
}
