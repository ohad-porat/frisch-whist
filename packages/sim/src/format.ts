import { PLAYERS } from "@frisch-whist/engine";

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
    "Final scores (finished games)",
    `  mean      ${stats.meanScoreAll.toFixed(1)}`,
    ...PLAYERS.map(
      (p) =>
        `  seat ${String(p)}    mean ${stats.meanScore[p].toFixed(1).padStart(7)}   wins ${percent(stats.winRate[p]).padStart(6)}`,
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
    end.type === "rounds" ? `--rounds ${String(end.rounds)}` : `--target ${String(end.target)}`,
    ...(setup.passProbability === undefined
      ? []
      : [`--pass-rate ${String(setup.passProbability)}`]),
    `--max-redeals ${String(setup.maxConsecutiveRedeals)}`,
    `--max-rounds ${String(setup.maxRounds)}`,
  ];
  return `pnpm sim ${flags.join(" ")}`;
}

/** The config and bot settings in one line, e.g. `10 rounds, pass rate 50.0%`. */
export function describeSetup(setup: GameSetup): string {
  const { end } = setup.config;
  const endText =
    end.type === "rounds"
      ? `${String(end.rounds)} round${end.rounds === 1 ? "" : "s"}`
      : `target ${String(end.target)}`;
  const passText = setup.passProbability === undefined ? "uniform" : percent(setup.passProbability);
  return `${endText}, pass rate ${passText}`;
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
