import { PLAYERS } from "@frisch-whist/engine";

import type { BenchmarkOptions, MatchupResult } from "./benchmark.js";
import type { GameFailure, GameSetup, SimulationOptions } from "./simulation.js";
import type { Range, SimStats } from "./stats.js";

/** How many capped seeds to list before summarizing the rest. */
const MAX_SEEDS_SHOWN = 10;

export function formatReport(
  options: SimulationOptions,
  stats: SimStats,
  elapsedMs: number,
): string {
  const perSecond = elapsedMs === 0 ? 0 : (options.games / elapsedMs) * 1_000;

  const lines = [
    `Games       ${String(options.games)} (seeds ${String(options.seed)}–${String(options.seed + options.games - 1)}), ${describeSetup(options)}`,
    `Time        ${(elapsedMs / 1_000).toFixed(2)} s (${perSecond.toFixed(0)} games/s)`,
    `Finished    ${String(stats.finished)}`,
    `Redeal cap  ${String(stats.redealCapSeeds.length)}${cappedSeedsText(stats.redealCapSeeds)} (max ${String(options.maxConsecutiveRedeals)} in a row)`,
    `Round cap   ${String(stats.roundCapSeeds.length)}${cappedSeedsText(stats.roundCapSeeds)} (max ${String(options.maxRounds)} rounds)`,
    "",
    "Game length (finished games)",
    `  rounds    ${rangeText(stats.rounds)}`,
    `  deals     ${rangeText(stats.deals)}`,
    `  actions   ${rangeText(stats.actions)}`,
    "",
    "Per deal / round",
    `  frisch            ${percent(stats.frischRate)} of deals (${stats.frischesPerDeal.toFixed(3)} per deal)`,
    `  all-pass redeal   ${percent(stats.passOutRedealRate)} of deals`,
    `  cancelled         ${percent(stats.cancelRate)} of played rounds`,
    `  over              ${percent(stats.overRate)} of played rounds`,
    "",
    "Per seat (scores and wins: finished games; contracts and zeros: all played rounds)",
    `  all seats      mean ${stats.meanScoreAll.toFixed(1).padStart(7)}`,
    ...PLAYERS.map(
      (p) =>
        `  ${String(p)} ${options.bots[p].padEnd(12)} mean ${stats.meanScore[p].toFixed(1).padStart(7)}   wins ${percent(stats.winRate[p]).padStart(6)}   contracts ${percent(stats.contractRate[p]).padStart(6)}   zeros ${percent(stats.zeroRate[p]).padStart(6)} of ${String(stats.zerosDeclared[p])}`,
    ),
  ];
  return lines.join("\n");
}

/**
 * The result of `--check`: OK, or each failing seed with the command that
 * reruns it as a transcript.
 */
export function formatCheck(options: SimulationOptions, failures: readonly GameFailure[]): string {
  if (failures.length === 0) {
    return `Check       OK (${String(options.games)} games: no crashes, every game replays exactly)`;
  }
  const lines = [
    `Check       FAILED in ${String(failures.length)} of ${String(options.games)} games`,
  ];
  for (const { seed, message } of failures.slice(0, MAX_SEEDS_SHOWN)) {
    lines.push(`  seed ${String(seed)}: ${message}`, `    rerun: ${rerunCommand(options, seed)}`);
  }
  if (failures.length > MAX_SEEDS_SHOWN) {
    lines.push(`  +${String(failures.length - MAX_SEEDS_SHOWN)} more`);
  }
  return lines.join("\n");
}

/** The CLI command that prints the transcript of game `seed` under `setup`. */
export function rerunCommand(setup: GameSetup, seed: number): string {
  const { end } = setup.config;
  const flags = [
    `--transcript ${String(seed)}`,
    `--bots ${setup.bots.join(",")}`,
    end.type === "rounds" ? `--rounds ${String(end.rounds)}` : `--target ${String(end.target)}`,
    ...(setup.passProbability === undefined
      ? []
      : [`--pass-rate ${String(setup.passProbability)}`]),
    `--max-redeals ${String(setup.maxConsecutiveRedeals)}`,
    `--max-rounds ${String(setup.maxRounds)}`,
  ];
  return `pnpm sim ${flags.join(" ")}`;
}

/** The config and bot settings in one line, e.g. `10 rounds, bots random,…, pass rate 50.0%`. */
export function describeSetup(setup: GameSetup): string {
  const { end } = setup.config;
  const endText =
    end.type === "rounds"
      ? `${String(end.rounds)} round${end.rounds === 1 ? "" : "s"}`
      : `target ${String(end.target)}`;
  const passText = setup.passProbability === undefined ? "uniform" : percent(setup.passProbability);
  return `${endText}, bots ${setup.bots.join(",")}, pass rate ${passText}`;
}

const percent = (value: number): string => `${(value * 100).toFixed(1)}%`;

const rangeText = ({ mean, min, max }: Range): string =>
  `mean ${mean.toFixed(1)}, min ${String(min)}, max ${String(max)}`;

function cappedSeedsText(seeds: readonly number[]): string {
  if (seeds.length === 0) {
    return "";
  }
  const shown = seeds.slice(0, MAX_SEEDS_SHOWN).join(", ");
  const more =
    seeds.length > MAX_SEEDS_SHOWN ? `, +${String(seeds.length - MAX_SEEDS_SHOWN)} more` : "";
  return ` (seeds ${shown}${more})`;
}

/** The benchmark table: one line per matchup, with its gate when `gate` is set. */
export function formatBenchmark(
  options: BenchmarkOptions,
  results: readonly MatchupResult[],
  elapsedMs: number,
  gate: boolean,
): string {
  const lines = [
    `Benchmark   ${String(options.games)} seeds per matchup (${String(options.seed)}–${String(options.seed + options.games - 1)}), each in both seatings; ${describeEnd(options)}`,
    `Time        ${(elapsedMs / 1_000).toFixed(2)} s`,
    "",
    "  A vs B            edge per game (95% CI)   A wins   B wins   min edge",
    ...results.map((r) => {
      const name = `${r.matchup.a} vs ${r.matchup.b}`.padEnd(16);
      const edge = `${signed(r.edge)} ± ${r.margin.toFixed(1)}`.padEnd(22);
      const status = gate ? (r.passed ? "  ok" : "  FAILED") : "";
      const capped = r.capped > 0 ? `  (${String(r.capped)} seeds capped)` : "";
      return `  ${name}  ${edge}   ${percent(r.winRateA).padStart(6)}   ${percent(r.winRateB).padStart(6)}   ${signed(r.matchup.minEdge).padStart(8)}${status}${capped}`;
    }),
  ];
  if (gate) {
    const failed = results.filter((r) => !r.passed).length;
    lines.push(
      "",
      failed === 0
        ? "Gate        OK (every matchup reached its minimum edge)"
        : `Gate        FAILED in ${String(failed)} of ${String(results.length)} matchups`,
    );
  }
  return lines.join("\n");
}

function describeEnd(setup: Omit<GameSetup, "bots">): string {
  const { end } = setup.config;
  return end.type === "rounds"
    ? `${String(end.rounds)} rounds per game`
    : `target ${String(end.target)}`;
}

const signed = (value: number): string => `${value >= 0 ? "+" : ""}${value.toFixed(1)}`;
