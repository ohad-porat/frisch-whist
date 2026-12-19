import type { GameSetup } from "../settings";

import type { GameSession } from "./gameSession";
import {
  SAVED_GAME_KEY,
  type ResumableGame,
  type SavedGameStorage,
  parseSavedGame,
  serializeSavedGame,
  summarizeGame,
} from "./savedGame";

/**
 * The saved game, kept in memory and written through to storage (A-16).
 *
 * Screens read the memory copy, so the home screen knows about a game the
 * moment it is saved or cleared, even while the write is still running.
 * Writes run one at a time; when moves come faster than storage, only the
 * latest state is written. No React here: `savedGames.ts` binds it to
 * AsyncStorage and a hook.
 */

/** `undefined` until the stored game has been read. */
export type SavedGameState = ResumableGame | null | undefined;

export interface SavedGameStore {
  get(): SavedGameState;
  /** Calls `listener` after every change; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** Reads the stored game once; a stored game that cannot resume is removed. */
  load(): Promise<void>;
  save(saved: ResumableGame): void;
  clear(): void;
  /** Resolves once every write asked for so far has finished. */
  flush(): Promise<void>;
}

export function createSavedGameStore(storage: SavedGameStorage): SavedGameStore {
  let current: SavedGameState = undefined;
  let loading: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  // Latest-wins write queue: at most one write running and one waiting.
  let queued: (() => Promise<void>) | null = null;
  let draining: Promise<void> | null = null;

  function set(next: ResumableGame | null): void {
    current = next;
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function write(op: () => Promise<void>): void {
    queued = op;
    draining ??= drain();
  }

  async function drain(): Promise<void> {
    while (queued !== null) {
      const op = queued;
      queued = null;
      try {
        await op();
      } catch {
        // Saving is best effort: a failed write leaves the last good save.
      }
    }
    draining = null;
  }

  return {
    get: () => current,

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    load() {
      loading ??= (async () => {
        let stored: string | null = null;
        try {
          stored = await storage.getItem(SAVED_GAME_KEY);
        } catch {
          // Unreadable storage: nothing to resume.
        }
        const game = parseSavedGame(stored);
        // A save or clear during the read is newer than what was stored.
        if (current === undefined) {
          set(game);
        }
        if (stored !== null && game === null) {
          write(() => storage.removeItem(SAVED_GAME_KEY));
        }
      })();
      return loading;
    },

    save(saved) {
      set(saved);
      const value = serializeSavedGame(saved.game);
      write(() => storage.setItem(SAVED_GAME_KEY, value));
    },

    clear() {
      set(null);
      write(() => storage.removeItem(SAVED_GAME_KEY));
    },

    async flush() {
      await draining;
    },
  };
}

/** What `keepSaved` needs of a session. */
type SavedSession = Pick<GameSession, "getSnapshot" | "subscribe" | "getRecord">;

/**
 * Saves the session's game now and after every move; clears the save once
 * the game is over, or failed (resuming would fail the same way). Returns
 * a function that stops watching.
 */
export function keepSaved(
  session: SavedSession,
  setup: GameSetup,
  store: SavedGameStore,
): () => void {
  let saved = -1;
  let done = false;
  function update(): void {
    if (done) {
      return;
    }
    if (session.getSnapshot().status !== "playing") {
      done = true;
      store.clear();
      return;
    }
    const { seed, actions } = session.getRecord();
    if (actions.length !== saved) {
      saved = actions.length;
      const summary = summarizeGame(session.getSnapshot().view);
      store.save({ game: { setup, seed, actions }, summary });
    }
  }
  update();
  return session.subscribe(update);
}
