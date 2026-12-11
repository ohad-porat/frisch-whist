import type { Action, ActionError } from "./actions.js";
import { type ConfigError, type GameConfig, createGameConfig } from "./config.js";
import type { GameEvent } from "./events.js";
import { applyAction, createGame } from "./game.js";
import type { GameState } from "./state.js";

/**
 * Game records and replay.
 *
 * The engine is deterministic: all randomness comes from the seeded RNG
 * stored in the state. So a config, a seed and the list of accepted actions
 * are enough to rebuild any game exactly, with the same states and the same
 * event log. Whoever runs a game (app, simulator, server) keeps its record;
 * the state itself does not, so cloning it for bot search stays cheap.
 */

/** Everything needed to replay a game. Plain data, safe to store as JSON. */
export interface GameRecord {
  readonly config: GameConfig;
  readonly seed: number;
  /** Accepted actions, in the order they were applied. */
  readonly actions: readonly Action[];
}

/** Every code a `RecordError` can carry. Apps translate each one. */
export const RECORD_ERROR_CODES = ["INVALID_RECORD"] as const;

export type RecordErrorCode = (typeof RECORD_ERROR_CODES)[number];

/** The record itself is malformed: a bad config, seed or action list. */
export interface RecordError {
  readonly code: RecordErrorCode;
  readonly data: {
    readonly field: "config" | "seed" | "actions";
    readonly configErrors?: readonly ConfigError[];
  };
}

export type ReplayResult =
  | {
      readonly ok: true;
      readonly state: GameState;
      /** The full event log, starting with the first deal. */
      readonly events: readonly GameEvent[];
    }
  | { readonly ok: false; readonly error: RecordError }
  /** Action number `actionIndex` (0-based) was rejected by the engine. */
  | { readonly ok: false; readonly error: ActionError; readonly actionIndex: number };

/**
 * Rebuilds a game from its record. Records may come from storage or the
 * network, so the config and seed are validated again and every action goes
 * through `applyAction` like a live move.
 */
export function replayGame(record: GameRecord): ReplayResult {
  // Read loosely: a record loaded from JSON may not match its static type.
  const loose = record as { config?: unknown; seed?: unknown; actions?: unknown };
  if (!Number.isSafeInteger(loose.seed)) {
    return invalidRecord("seed");
  }
  if (!Array.isArray(loose.actions)) {
    return invalidRecord("actions");
  }
  if (!isObject(loose.config) || !isObject((loose.config as { end?: unknown }).end)) {
    return invalidRecord("config");
  }
  const configResult = createGameConfig(record.config);
  if (!configResult.ok) {
    return {
      ok: false,
      error: {
        code: "INVALID_RECORD",
        data: { field: "config", configErrors: configResult.errors },
      },
    };
  }

  const start = createGame(configResult.config, record.seed);
  let state = start.state;
  const events: GameEvent[] = [...start.events];
  for (const [actionIndex, action] of record.actions.entries()) {
    const result = applyAction(state, action);
    if (!result.ok) {
      return { ok: false, error: result.error, actionIndex };
    }
    state = result.state;
    events.push(...result.events);
  }
  return { ok: true, state, events };
}

function invalidRecord(field: "config" | "seed" | "actions"): ReplayResult {
  return { ok: false, error: { code: "INVALID_RECORD", data: { field } } };
}

function isObject(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}
