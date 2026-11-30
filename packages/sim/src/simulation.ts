import {
  type BotLevel,
  type GameConfig,
  type PerPlayer,
  type Player,
  createBot,
  perPlayer,
} from "@frisch-whist/engine";

import { type SimGame, runGame } from "./runGame.js";
import { type SimStats, addGame, createStats, summarize } from "./stats.js";
import { checkReplay } from "./transcript.js";

/** How every game of a run is set up: config, bots and safety caps. */
export interface GameSetup {
  readonly config: GameConfig;
  /** The bot level playing each seat. */
  readonly bots: PerPlayer<BotLevel>;
  /** Passed to every random bot; omitted for uniform choice. */
  readonly passProbability?: number;
  readonly maxConsecutiveRedeals: number;
  readonly maxRounds: number;
}

export interface SimulationOptions extends GameSetup {
  readonly games: number;
  /** Game `i` uses seed `seed + i`, so any game can be rerun on its own. */
  readonly seed: number;
}

/**
 * Bot seeds live far above any game seed (CLI seeds are at most 2^32), so a
 * bot never shares an RNG stream with a deal, and each game's bots depend
 * only on that game's seed.
 */
const BOT_SEED_OFFSET = 2 ** 40;

export function botSeed(gameSeed: number, player: Player): number {
  return BOT_SEED_OFFSET + gameSeed * 4 + player;
}

/**
 * Plays the game with seed `gameSeed` between the setup's bots. Both the
 * stats run and transcripts go through here, so a transcript of seed S shows
 * exactly game S of any run with the same setup.
 */
export function simulateOne(setup: GameSetup, gameSeed: number): SimGame {
  const { config, passProbability, maxConsecutiveRedeals, maxRounds } = setup;
  const botOptions = passProbability === undefined ? {} : { passProbability };
  const bots = perPlayer((p) => createBot(setup.bots[p], botSeed(gameSeed, p), botOptions));
  return runGame({ config, seed: gameSeed, bots, maxConsecutiveRedeals, maxRounds });
}

/** Runs `games` bot-vs-bot games and returns their statistics. Deterministic. */
export function runSimulation(options: SimulationOptions): SimStats {
  const stats = createStats();
  for (let i = 0; i < options.games; i++) {
    addGame(stats, simulateOne(options, options.seed + i));
  }
  return summarize(stats);
}

/** A game that crashed or did not replay to its own event log. */
export interface GameFailure {
  readonly seed: number;
  readonly message: string;
}

export interface CheckedSimulation {
  /** Statistics over the games that passed the check. */
  readonly stats: SimStats;
  readonly failures: readonly GameFailure[];
}

/** Plays one game; `simulateOne` outside tests. */
export type PlayGame = (setup: GameSetup, gameSeed: number) => SimGame;

/**
 * Like `runSimulation`, but checks every game instead of stopping at the
 * first error: a game fails if playing it throws (an engine crash, or a bot
 * or the runner finding no legal action), or if its record does not replay
 * to the same event log and final state. Games stopped by a safety cap are
 * not failures. Deterministic.
 */
export function checkSimulation(
  options: SimulationOptions,
  play: PlayGame = simulateOne,
): CheckedSimulation {
  const stats = createStats();
  const failures: GameFailure[] = [];
  for (let i = 0; i < options.games; i++) {
    const seed = options.seed + i;
    let game: SimGame;
    try {
      game = play(options, seed);
    } catch (error) {
      failures.push({ seed, message: `crashed: ${errorText(error)}` });
      continue;
    }
    const check = checkReplay(game);
    if (check.ok) {
      addGame(stats, game);
    } else {
      failures.push({ seed, message: `replay check failed: ${check.message}` });
    }
  }
  return { stats: summarize(stats), failures };
}

const errorText = (error: unknown): string =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);
