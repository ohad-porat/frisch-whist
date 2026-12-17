import {
  type Action,
  applyAction,
  createGame,
  createGameConfig,
  getActivePlayers,
  getLegalActions,
} from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import type { GameSetup } from "../settings";
import { parseGameSetup } from "../settings/settings";

import {
  SAVED_GAME_VERSION,
  type SavedGame,
  parseSavedGame,
  serializeSavedGame,
} from "./savedGame";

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
  botLevels: ["easy", "medium", "easy", "medium"],
  names: ["", "Sarge", "The Cook", "Night Watch"],
});

/** The actions of a game, each player bidding when it may, else taking its first legal action. */
function playActions(seed: number, count: number): Action[] {
  const config = createGameConfig(SETUP.config);
  if (!config.ok) {
    throw new Error("invalid test config");
  }
  let state = createGame(config.config, seed).state;
  const actions: Action[] = [];
  while (actions.length < count && state.phase !== "gameOver") {
    const player = getActivePlayers(state)[0];
    const legal = player === undefined ? [] : getLegalActions(state, player);
    const action = legal.find((candidate) => candidate.type === "bid") ?? legal[0];
    if (action === undefined) {
      break;
    }
    const result = applyAction(state, action);
    if (!result.ok) {
      throw new Error("illegal test action");
    }
    state = result.state;
    actions.push(action);
  }
  return actions;
}

const stored = (value: unknown) => JSON.stringify(value);

describe("saved game", () => {
  it("reads back what it wrote", () => {
    const game: SavedGame = { setup: SETUP, seed: 7, actions: playActions(7, 20) };
    expect(parseSavedGame(serializeSavedGame(game))).toEqual(game);
  });

  it("keeps the players' names, so a resumed game has the same ones (A-21)", () => {
    const game: SavedGame = { setup: SETUP, seed: 7, actions: playActions(7, 20) };
    expect(parseSavedGame(serializeSavedGame(game))?.setup.names).toEqual([
      "",
      "Sarge",
      "The Cook",
      "Night Watch",
    ]);
  });

  it("resumes a game saved before names existed, with no names", () => {
    const { names: _, ...setup } = SETUP;
    const old = { version: SAVED_GAME_VERSION, setup, seed: 7, actions: playActions(7, 20) };
    expect(parseSavedGame(stored(old))?.setup.names).toEqual(["", "", "", ""]);
  });

  it("reads a game before its first move", () => {
    const game: SavedGame = { setup: SETUP, seed: 7, actions: [] };
    expect(parseSavedGame(serializeSavedGame(game))).toEqual(game);
  });

  it("drops what is missing, malformed or from another version", () => {
    const valid = { version: SAVED_GAME_VERSION, setup: SETUP, seed: 7, actions: [] };
    expect(parseSavedGame(null)).toBeNull();
    expect(parseSavedGame("not json")).toBeNull();
    expect(parseSavedGame(stored(null))).toBeNull();
    expect(parseSavedGame(stored({ ...valid, version: SAVED_GAME_VERSION + 1 }))).toBeNull();
    expect(parseSavedGame(stored({ ...valid, seed: 1.5 }))).toBeNull();
    expect(parseSavedGame(stored({ ...valid, actions: "none" }))).toBeNull();
    expect(parseSavedGame(stored({ ...valid, setup: { humanSeat: 9 } }))).toBeNull();
  });

  it("drops moves the engine rejects", () => {
    const actions = playActions(7, 10);
    const reordered = [actions[1], actions[0], ...actions.slice(2)];
    const base = { version: SAVED_GAME_VERSION, setup: SETUP, seed: 7 };
    expect(parseSavedGame(stored({ ...base, actions: reordered }))).toBeNull();
    expect(parseSavedGame(stored({ ...base, actions: [null, 3, "x"] }))).toBeNull();
    expect(parseSavedGame(stored({ ...base, actions: [{ type: "play" }] }))).toBeNull();
  });

  it("drops a game that is already over", () => {
    const actions = playActions(7, 10_000);
    const game: SavedGame = { setup: SETUP, seed: 7, actions };
    expect(parseSavedGame(serializeSavedGame(game))).toBeNull();
    const unfinished: SavedGame = { ...game, actions: actions.slice(0, -1) };
    expect(parseSavedGame(serializeSavedGame(unfinished))).toEqual(unfinished);
  });
});
