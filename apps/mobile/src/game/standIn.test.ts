import {
  type GameState,
  applyAction,
  createGame,
  createBot,
  createGameConfig,
  getActivePlayers,
  getLegalActions,
  getPlayerView,
} from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { STAND_IN_PHASES, standInAction } from "./standIn";

function newGame(): GameState {
  const result = createGameConfig({ end: { type: "rounds", rounds: 1 } });
  if (!result.ok) {
    throw new Error("invalid test config");
  }
  return createGame(result.config, 7).state;
}

describe("standInAction", () => {
  it("picks a legal move for the human in every phase without a UI, and none in play", () => {
    let state = newGame();
    const bot = createBot("easy", 1);
    const seen = new Set<string>();
    while (state.phase !== "gameOver") {
      const player = getActivePlayers(state)[0];
      if (player === undefined) {
        throw new Error("no player to act");
      }
      const legal = getLegalActions(state, player);
      const action = standInAction(getPlayerView(state, player), legal);
      seen.add(state.phase);
      if (STAND_IN_PHASES.has(state.phase)) {
        expect(action).not.toBeNull();
        expect(legal).toContainEqual(action);
      } else {
        expect(action).toBeNull();
      }
      // Where the human decides, the test plays an easy bot's move for them.
      const move = action ?? bot.chooseAction(getPlayerView(state, player), legal);
      const next = applyAction(state, move);
      if (!next.ok) {
        throw new Error("illegal action");
      }
      state = next.state;
    }
    expect([...seen]).toEqual(expect.arrayContaining(["auction", "declaration", "play"]));
    expect(STAND_IN_PHASES.has("auction")).toBe(false);
    expect(STAND_IN_PHASES.has("frisch")).toBe(false);
  });

  it("does nothing without legal moves", () => {
    const state = newGame();
    expect(standInAction(getPlayerView(state, 0), [])).toBeNull();
  });
});
