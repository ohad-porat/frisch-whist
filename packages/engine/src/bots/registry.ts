import type { Player } from "../seating.js";
import type { Bot } from "./bot.js";
import { createEasyBot } from "./easyBot.js";
import { createMediumBot } from "./mediumBot.js";
import { createRandomBot } from "./randomBot.js";

/**
 * Every bot level, weakest first. Hard and Expert join later (Phase 7).
 */
export const BOT_LEVELS = ["random", "easy", "medium"] as const;

export type BotLevel = (typeof BOT_LEVELS)[number];

/** Settings a caller may pass to any bot; each level reads the ones it supports. */
export interface BotOptions {
  /** Random bot only: see `RandomBotOptions.passProbability`. */
  readonly passProbability?: number;
}

export function isBotLevel(value: string): value is BotLevel {
  return (BOT_LEVELS as readonly string[]).includes(value);
}

/**
 * Creates a bot of the given level.
 *
 * All of a bot's randomness comes from `seed`, so the same level, seed and
 * sequence of calls always give the same choices, and a game with bots
 * replays exactly from its seed and action log.
 */
export function createBot(level: BotLevel, seed: number, options: BotOptions = {}): Bot {
  return FACTORIES[level](seed, options);
}

/**
 * Bot seeds live far above any game seed (the simulator's CLI seeds are at
 * most 2^32), so a bot never shares an RNG stream with a deal, and each
 * game's bots depend only on that game's seed. The app and the simulator
 * both use this, so a game from the app can be rerun in the simulator with
 * the same bots.
 */
const BOT_SEED_OFFSET = 2 ** 40;

/** The seed of the bot in `player`'s seat in the game with seed `gameSeed`. */
export function botSeed(gameSeed: number, player: Player): number {
  return BOT_SEED_OFFSET + gameSeed * 4 + player;
}

/** One factory per level; the `Record` type makes a new level fail to compile until it is added here. */
const FACTORIES: Readonly<Record<BotLevel, (seed: number, options: BotOptions) => Bot>> = {
  random: createRandomBot,
  easy: (seed) => createEasyBot(seed),
  medium: (seed) => createMediumBot(seed),
};
