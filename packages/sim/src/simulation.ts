import { type GameConfig, type Player, createRandomBot, perPlayer } from "@frisch-whist/engine";

import { type SimGame, runGame } from "./runGame.js";
import { type SimStats, addGame, createStats, summarize } from "./stats.js";

/** How every game of a run is set up: config, bots and safety caps. */
export interface GameSetup {
  readonly config: GameConfig;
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
 * Plays the game with seed `gameSeed` between four random bots. Both the
 * stats run and transcripts go through here, so a transcript of seed S shows
 * exactly game S of any run with the same setup.
 */
export function simulateOne(setup: GameSetup, gameSeed: number): SimGame {
  const { config, passProbability, maxConsecutiveRedeals, maxRounds } = setup;
  const botOptions = passProbability === undefined ? {} : { passProbability };
  const bots = perPlayer((p) => createRandomBot(botSeed(gameSeed, p), botOptions));
  return runGame({ config, seed: gameSeed, bots, maxConsecutiveRedeals, maxRounds });
}

/** Runs `games` random-bot games and returns their statistics. Deterministic. */
export function runSimulation(options: SimulationOptions): SimStats {
  const stats = createStats();
  for (let i = 0; i < options.games; i++) {
    addGame(stats, simulateOne(options, options.seed + i));
  }
  return summarize(stats);
}
