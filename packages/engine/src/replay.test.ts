import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { Action, ActionType } from "./actions.js";
import type { EndCondition } from "./config.js";
import type { GameEventType } from "./events.js";
import { createGame } from "./game.js";
import { type GameRecord, replayGame } from "./replay.js";
import { eventLog, randomGame, testConfig } from "./test-utils.js";

const rounds = (count: number): EndCondition => ({ type: "rounds", rounds: count });

/** A small random game: 1–2 rounds, any seed. */
const arbitraryGame = fc
  .tuple(fc.integer({ min: 1, max: 2 }), fc.nat())
  .map(([roundCount, seed]) => randomGame(testConfig({}, rounds(roundCount)), seed));

describe("replay: determinism", () => {
  it("rebuilds the same final state and event log from seed + actions", () => {
    fc.assert(
      fc.property(arbitraryGame, (game) => {
        const replay = replayGame(game.record);
        expect(replay.ok).toBe(true);
        if (replay.ok) {
          expect(replay.state).toEqual(game.state);
          expect(replay.events).toEqual(eventLog(game));
        }
      }),
      { numRuns: 30 },
    );
  });

  it("replays a record that went through JSON", () => {
    fc.assert(
      fc.property(arbitraryGame, (game) => {
        const record = JSON.parse(JSON.stringify(game.record)) as GameRecord;
        const replay = replayGame(record);
        expect(replay.ok).toBe(true);
        if (replay.ok) {
          expect(replay.state).toEqual(game.state);
          expect(replay.events).toEqual(eventLog(game));
        }
      }),
      { numRuns: 10 },
    );
  });

  it("reaches every intermediate state from a prefix of the actions", () => {
    fc.assert(
      fc.property(arbitraryGame, fc.nat(), (game, cut) => {
        const index = cut % game.steps.length;
        const replay = replayGame({
          ...game.record,
          actions: game.record.actions.slice(0, index + 1),
        });
        expect(replay.ok).toBe(true);
        if (replay.ok) {
          expect(replay.state).toEqual(game.steps[index]?.state);
        }
      }),
      { numRuns: 30 },
    );
  });

  it("replays a game with no actions as the first deal", () => {
    const config = testConfig();
    const replay = replayGame({ config, seed: 7, actions: [] });
    expect(replay).toEqual({ ok: true, ...createGame(config, 7) });
  });
});

/** The event each kind of action emits first. */
const FIRST_EVENT = {
  bid: "bid",
  pass: "passed",
  frisch: "frischSelected",
  declare: "declared",
  play: "cardPlayed",
} as const satisfies Record<ActionType, GameEventType>;

describe("event log", () => {
  it("covers frisches and redeals in the random games it checks", () => {
    const types = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      for (const event of eventLog(randomGame(testConfig({}, rounds(1)), seed))) {
        types.add(event.type === "dealt" && event.redeal ? "redeal" : event.type);
      }
    }
    expect([...types]).toEqual(
      expect.arrayContaining(["frischCompleted", "redeal", "roundScored", "gameOver"]),
    );
  });

  it("emits at least one event for every accepted action, led by the action's own event", () => {
    fc.assert(
      fc.property(arbitraryGame, (game) => {
        for (const { action, events } of game.steps) {
          const [first] = events;
          expect(first?.type).toBe(FIRST_EVENT[action.type]);
          expect(first).toEqual(expect.objectContaining({ player: action.player }));
        }
      }),
      { numRuns: 30 },
    );
  });

  it("ends with the final scores, so the log alone gives the public result", () => {
    fc.assert(
      fc.property(arbitraryGame, (game) => {
        const last = eventLog(game).at(-1);
        expect(last).toEqual({
          type: "gameOver",
          winners: expect.any(Array) as unknown,
          scores: game.state.scores,
        });
        const lastScored = eventLog(game)
          .filter((event) => event.type === "roundScored")
          .at(-1);
        if (lastScored !== undefined) {
          expect(lastScored.scores).toEqual(game.state.scores);
        }
      }),
      { numRuns: 30 },
    );
  });
});

describe("replay: bad records", () => {
  const game = randomGame(testConfig({}, rounds(1)), 3);

  it("reports which action was rejected, with the engine's error", () => {
    const actions = [...game.record.actions];
    const index = 5;
    const original = actions[index];
    if (original === undefined) {
      throw new Error("game too short");
    }
    // The same action twice in a row: the repeat is out of turn or in the wrong phase.
    actions.splice(index, 0, original);
    const replay = replayGame({ ...game.record, actions });
    expect(replay.ok).toBe(false);
    if (!replay.ok && "actionIndex" in replay) {
      expect(replay.actionIndex).toBe(index + 1);
      expect(["NOT_YOUR_TURN", "ILLEGAL_ACTION", "WRONG_PHASE"]).toContain(replay.error.code);
    } else {
      throw new Error("expected an action failure");
    }
  });

  it("rejects actions after the game is over", () => {
    const actions = [...game.record.actions, { type: "pass", player: 0 } as const];
    const replay = replayGame({ ...game.record, actions });
    expect(replay).toEqual({
      ok: false,
      error: { code: "GAME_OVER", data: {} },
      actionIndex: game.record.actions.length,
    });
  });

  it("rejects malformed actions from JSON", () => {
    const actions = [{ type: "shuffle", player: 0 }] as unknown as Action[];
    const replay = replayGame({ ...game.record, actions });
    expect(replay).toEqual({
      ok: false,
      error: { code: "ILLEGAL_ACTION", data: { reason: "UNKNOWN_ACTION_TYPE", type: "shuffle" } },
      actionIndex: 0,
    });
  });

  it.each([
    ["seed", { seed: 1.5 }],
    ["seed", { seed: "1" }],
    ["seed", { seed: undefined }],
    ["actions", { actions: null }],
    ["config", { config: null }],
    ["config", { config: { rules: {} } }],
  ])("rejects a bad %s", (field, patch) => {
    const record = { ...game.record, ...patch } as unknown as GameRecord;
    expect(replayGame(record)).toEqual({
      ok: false,
      error: { code: "INVALID_RECORD", data: { field } },
    });
  });

  it("rejects an invalid config and lists its problems", () => {
    const config = { ...game.record.config, end: rounds(0) };
    const replay = replayGame({ ...game.record, config });
    expect(replay).toEqual({
      ok: false,
      error: {
        code: "INVALID_RECORD",
        data: { field: "config", configErrors: [expect.objectContaining({ field: "end.rounds" })] },
      },
    });
  });
});
