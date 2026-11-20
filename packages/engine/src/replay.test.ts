import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { Action, ActionType } from "./actions.js";
import type { EndCondition, GameConfig } from "./config.js";
import type { GameEvent, GameEventType } from "./events.js";
import { applyAction, createGame, getActivePlayers, getLegalActions } from "./game.js";
import { type GameRecord, replayGame } from "./replay.js";
import { createRng, nextInt } from "./rng.js";
import type { GameState } from "./state.js";
import { testConfig } from "./test-utils.js";

interface Step {
  readonly action: Action;
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

interface PlayedGame {
  readonly record: GameRecord;
  readonly startEvents: readonly GameEvent[];
  readonly steps: readonly Step[];
  readonly state: GameState;
}

/** Plays random legal actions until the game ends, recording every step. */
function playRandomGame(config: GameConfig, seed: number): PlayedGame {
  const start = createGame(config, seed);
  let state = start.state;
  let rng = createRng(seed + 1);
  const steps: Step[] = [];
  while (state.phase !== "gameOver") {
    if (steps.length > 20_000) {
      throw new Error(`stuck in ${state.phase}`);
    }
    const active = getActivePlayers(state);
    const who = nextInt(rng, active.length);
    const player = active[who.value];
    if (player === undefined) {
      throw new Error("no active player");
    }
    const legal = getLegalActions(state, player);
    // Pass half the time when allowed, so frisches and redeals happen.
    const coin = nextInt(who.rng, 2);
    const pick = nextInt(coin.rng, legal.length);
    rng = pick.rng;
    const passAction = legal.find((candidate) => candidate.type === "pass");
    const action = coin.value === 0 && passAction !== undefined ? passAction : legal[pick.value];
    if (action === undefined) {
      throw new Error("no legal action");
    }
    const result = applyAction(state, action);
    if (!result.ok) {
      throw new Error(`rejected ${JSON.stringify(result.error)}`);
    }
    state = result.state;
    steps.push({ action, state, events: result.events });
  }
  return {
    record: { config, seed, actions: steps.map((step) => step.action) },
    startEvents: start.events,
    steps,
    state,
  };
}

const rounds = (count: number): EndCondition => ({ type: "rounds", rounds: count });

/** A small random game: 1–2 rounds, any seed. */
const arbitraryGame = fc
  .tuple(fc.integer({ min: 1, max: 2 }), fc.nat())
  .map(([roundCount, seed]) => playRandomGame(testConfig({}, rounds(roundCount)), seed));

function fullLog(game: PlayedGame): GameEvent[] {
  return [...game.startEvents, ...game.steps.flatMap((step) => step.events)];
}

describe("replay: determinism", () => {
  it("rebuilds the same final state and event log from seed + actions", () => {
    fc.assert(
      fc.property(arbitraryGame, (game) => {
        const replay = replayGame(game.record);
        expect(replay.ok).toBe(true);
        if (replay.ok) {
          expect(replay.state).toEqual(game.state);
          expect(replay.events).toEqual(fullLog(game));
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
          expect(replay.events).toEqual(fullLog(game));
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
      for (const event of fullLog(playRandomGame(testConfig({}, rounds(1)), seed))) {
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
        const last = fullLog(game).at(-1);
        expect(last).toEqual({
          type: "gameOver",
          winners: expect.any(Array) as unknown,
          scores: game.state.scores,
        });
        const lastScored = fullLog(game)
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
  const game = playRandomGame(testConfig({}, rounds(1)), 3);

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
