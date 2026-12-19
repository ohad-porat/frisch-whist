import { type BotLevel, type PerPlayer, createGameConfig } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { createJsThreadRunner } from "../bots/jsThreadRunner";
import type { GameSetup } from "../settings";
import { parseGameSetup } from "../settings/settings";

import { createGameSession } from "./gameSession";
import {
  type ResumableGame,
  SAVED_GAME_KEY,
  type SavedGame,
  type SavedGameStorage,
} from "./savedGame";
import { createSavedGameStore, keepSaved } from "./savedGameStore";

/** A setup as it reads back: config defaults filled in. */
function normalized(setup: GameSetup): GameSetup {
  const parsed = parseGameSetup(setup);
  if (parsed === null) {
    throw new Error("invalid test setup");
  }
  return parsed;
}

const SETUP = normalized({
  config: { end: { type: "rounds", rounds: 1 } },
  humanSeat: 0,
  botLevels: ["easy", "easy", "easy", "easy"],
  names: ["", "Sarge", "The Cook", "Night Watch"],
});

/** In-memory storage; `hold` makes writes wait until `release`. */
function memoryStorage() {
  const values = new Map<string, string>();
  const writes: (string | null)[] = [];
  let gate: Promise<void> = Promise.resolve();
  let open: () => void = () => undefined;
  const storage: SavedGameStorage = {
    getItem: (key) => Promise.resolve(values.get(key) ?? null),
    async setItem(key, value) {
      await gate;
      values.set(key, value);
      writes.push(value);
    },
    async removeItem(key) {
      await gate;
      values.delete(key);
      writes.push(null);
    },
  };
  return {
    storage,
    values,
    writes,
    hold() {
      gate = new Promise((resolve) => {
        open = resolve;
      });
    },
    release() {
      open();
    },
  };
}

const game = (seed: number): SavedGame => ({ setup: SETUP, seed, actions: [] });
const resumable = (seed: number): ResumableGame => ({
  game: game(seed),
  summary: { progress: { kind: "rounds", round: 1, rounds: 1 }, place: 1, tied: true, score: 0 },
});

describe("saved game store", () => {
  it("loads the stored game, or nothing", async () => {
    const memory = memoryStorage();
    const store = createSavedGameStore(memory.storage);
    expect(store.get()).toBeUndefined();
    await store.load();
    expect(store.get()).toBeNull();

    const other = createSavedGameStore(memory.storage);
    store.save(resumable(3));
    await store.flush();
    await other.load();
    expect(other.get()).toEqual(resumable(3));
  });

  it("removes a stored game that cannot resume", async () => {
    const memory = memoryStorage();
    memory.values.set(SAVED_GAME_KEY, "broken");
    const store = createSavedGameStore(memory.storage);
    await store.load();
    await store.flush();
    expect(store.get()).toBeNull();
    expect(memory.values.has(SAVED_GAME_KEY)).toBe(false);
  });

  it("shows a change at once and writes only the latest one", async () => {
    const memory = memoryStorage();
    const store = createSavedGameStore(memory.storage);
    let changes = 0;
    store.subscribe(() => {
      changes += 1;
    });
    memory.hold();
    store.save(resumable(1));
    store.save(resumable(2));
    store.save(resumable(3));
    store.clear();
    store.save(resumable(4));
    expect(store.get()).toEqual(resumable(4));
    expect(changes).toBe(5);
    memory.release();
    await store.flush();
    // The first write was already running; of the rest only the last is written.
    const seeds = memory.writes.map((value) =>
      value === null ? null : (JSON.parse(value) as SavedGame).seed,
    );
    expect(seeds).toEqual([1, 4]);
  });

  it("keeps a game saved while it is played, and clears it at the end", async () => {
    const memory = memoryStorage();
    const store = createSavedGameStore(memory.storage);
    const config = createGameConfig(SETUP.config);
    if (!config.ok) {
      throw new Error("invalid test config");
    }
    const levels: PerPlayer<BotLevel> = SETUP.botLevels;
    const session = await createGameSession({
      config: config.config,
      seed: 4,
      humanSeat: null,
      botLevels: levels,
      runner: createJsThreadRunner(),
    });
    const counts: number[] = [];
    store.subscribe(() => {
      const saved = store.get();
      counts.push(saved == null ? -1 : saved.game.actions.length);
    });
    const stop = keepSaved(session, SETUP, store);
    expect(store.get()?.game).toEqual({ setup: SETUP, seed: 4, actions: [] });
    expect(store.get()?.summary).toMatchObject({ place: 1, tied: true, score: 0 });

    await new Promise<void>((resolve) => {
      const step = () => {
        const snapshot = session.getSnapshot();
        if (snapshot.status !== "playing") {
          resolve();
        } else if (snapshot.pendingEvents.length > 0) {
          session.acknowledge(snapshot.pendingEvents.length);
        }
      };
      session.subscribe(() => {
        queueMicrotask(step);
      });
      step();
    });
    stop();
    session.dispose();
    await store.flush();

    const played = session.getRecord().actions.length;
    expect(counts).toEqual([...Array.from({ length: played }, (_, i) => i), -1]);
    expect(store.get()).toBeNull();
    expect(memory.values.has(SAVED_GAME_KEY)).toBe(false);
  });
});
