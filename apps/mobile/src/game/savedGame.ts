import { type Action, type GameConfig, createGameConfig, replayGame } from "@frisch-whist/engine";

import type { KeyValueStorage } from "../settings/settingsStore";
import { type GameSetup, parseGameSetup } from "../settings/settings";

/**
 * The game in progress, saved after every move so a killed app can resume
 * it (A-16). What is stored is the game's record: its setup, seed and
 * accepted actions. Resuming replays them through the engine, so a saved
 * game is always one the rules allow, and bots rebuild their memory from
 * the replayed events.
 */

export interface SavedGame {
  readonly setup: GameSetup;
  readonly seed: number;
  /** Accepted actions, in the order they were applied. */
  readonly actions: readonly Action[];
}

/** Storage for the saved game: settings storage, plus removal. */
export interface SavedGameStorage extends KeyValueStorage {
  removeItem(key: string): Promise<void>;
}

export const SAVED_GAME_KEY = "savedGame";

/**
 * Bump when a change makes older saves replay differently (engine rules or
 * the action format); older saves are then dropped instead of resumed.
 */
export const SAVED_GAME_VERSION = 1;

export function serializeSavedGame(game: SavedGame): string {
  return JSON.stringify({ version: SAVED_GAME_VERSION, ...game });
}

/**
 * A stored game that can be resumed, or null: nothing stored, another
 * version, a malformed record, or a game that replays to its end.
 */
export function parseSavedGame(stored: string | null): SavedGame | null {
  if (stored === null) {
    return null;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(stored);
  } catch {
    return null;
  }
  if (typeof raw !== "object" || raw === null) {
    return null;
  }
  const { version, setup: rawSetup, seed, actions } = raw as Record<string, unknown>;
  const setup = parseGameSetup(rawSetup);
  if (
    version !== SAVED_GAME_VERSION ||
    setup === null ||
    !Number.isSafeInteger(seed) ||
    !Array.isArray(actions)
  ) {
    return null;
  }
  const config = createGameConfig(setup.config);
  if (!config.ok) {
    return null;
  }
  const game: SavedGame = { setup, seed: seed as number, actions: actions as Action[] };
  return replaysToPlay(game, config.config) ? game : null;
}

function replaysToPlay(game: SavedGame, config: GameConfig): boolean {
  try {
    const replay = replayGame({ config, seed: game.seed, actions: game.actions });
    return replay.ok && replay.state.phase !== "gameOver";
  } catch {
    // A malformed action the engine does not expect: treat the save as broken.
    return false;
  }
}
