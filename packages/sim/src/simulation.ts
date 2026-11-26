import { type GameConfig, type Player, createRandomBot, perPlayer } from "@frisch-whist/engine";

import { runGame } from "./runGame.js";
import { type SimStats, addGame, createStats, summarize } from "./stats.js";

export interface SimulationOptions {
  readonly games: number;
  /** Game `i` uses seed `seed + i`, so any game can be rerun on its own. */
  readonly seed: number;
  readonly config: GameConfig;
  /** Passed to every random bot; omitted for uniform choice. */
  readonly passProbability?: number;
  readonly maxConsecutiveRedeals: number;
  readonly maxRounds: number;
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

/** Runs `games` random-bot games and returns their statistics. Deterministic. */
export function runSimulation(options: SimulationOptions): SimStats {
  const { games, seed, config, passProbability, maxConsecutiveRedeals, maxRounds } = options;
  const botOptions = passProbability === undefined ? {} : { passProbability };
  const stats = createStats();
  for (let i = 0; i < games; i++) {
    const gameSeed = seed + i;
    const bots = perPlayer((p) => createRandomBot(botSeed(gameSeed, p), botOptions));
    addGame(stats, runGame({ config, seed: gameSeed, bots, maxConsecutiveRedeals, maxRounds }));
  }
  return summarize(stats);
}
