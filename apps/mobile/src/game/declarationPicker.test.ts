import {
  type GameState,
  type PlayerView,
  applyAction,
  createBot,
  createGame,
  createGameConfig,
  getActivePlayers,
  getLegalActions,
  getPlayerView,
  seatAfter,
} from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import {
  DECLARATION_VALUES,
  declarationOutcome,
  declarationsSoFar,
  forbiddenValue,
  legalDeclarations,
} from "./declarationPicker";

/** Plays with easy bots in every seat until `stop`. */
function playUntil(stop: (state: GameState) => boolean): GameState {
  const config = createGameConfig({ end: { type: "rounds", rounds: 1 } });
  if (!config.ok) {
    throw new Error("invalid test config");
  }
  const bot = createBot("easy", 2);
  let state = createGame(config.config, 11).state;
  while (!stop(state)) {
    const player = getActivePlayers(state)[0];
    if (player === undefined) {
      throw new Error("no player to act");
    }
    const move = bot.chooseAction(getPlayerView(state, player), getLegalActions(state, player));
    const next = applyAction(state, move);
    if (!next.ok) {
      throw new Error("illegal move");
    }
    state = next.state;
  }
  return state;
}

/** The view of the player to declare once `declared` players have declared. */
function declarerView(declared: number): { view: PlayerView; state: GameState } {
  const state = playUntil(
    (s) =>
      s.phase === "declaration" &&
      s.declarations.filter((value) => value !== null).length === declared,
  );
  if (state.phase !== "declaration") {
    throw new Error("expected declarations");
  }
  return { view: getPlayerView(state, state.toAct), state };
}

describe("legalDeclarations and forbiddenValue", () => {
  it("opens every value before the last declarer", () => {
    const { state } = declarerView(1);
    if (state.phase !== "declaration") {
      throw new Error("expected declarations");
    }
    const open = legalDeclarations(getLegalActions(state, state.toAct));
    expect([...open]).toEqual(DECLARATION_VALUES);
    expect(forbiddenValue(open)).toBeNull();
  });

  it("closes the value that would make 13 for the last declarer", () => {
    const { state } = declarerView(3);
    if (state.phase !== "declaration") {
      throw new Error("expected declarations");
    }
    const made = state.declarations.reduce<number>((sum, value) => sum + (value ?? 0), 0);
    const open = legalDeclarations(getLegalActions(state, state.toAct));
    const forbidden = 13 - made;
    if (forbidden >= 0) {
      expect(forbiddenValue(open)).toBe(forbidden);
      expect(open.has(forbidden)).toBe(false);
    } else {
      expect(forbiddenValue(open)).toBeNull();
    }
    expect(forbiddenValue(new Set())).toBeNull();
  });
});

describe("declarationsSoFar", () => {
  it("lists the auction winner first, then in turn order", () => {
    const { view } = declarerView(2);
    if (view.phase !== "declaration") {
      throw new Error("expected declarations");
    }
    const entries = declarationsSoFar(view);
    expect(entries.map((entry) => entry.player)).toEqual([
      view.contract.player,
      seatAfter(view.contract.player, 1),
    ]);
    expect(entries[0]?.tricks).toBe(view.contract.bid.tricks);
  });
});

describe("declarationOutcome", () => {
  it("shows the running total while others still declare", () => {
    const { view } = declarerView(1);
    if (view.phase !== "declaration") {
      throw new Error("expected declarations");
    }
    const bid = view.contract.bid.tricks;
    expect(declarationOutcome(view, 3)).toEqual({ kind: "partial", total: bid + 3, remaining: 2 });
    expect(declarationOutcome(view, null)).toEqual({ kind: "partial", total: bid, remaining: 2 });
  });

  it("names Over or Under for the last declarer", () => {
    const { view } = declarerView(3);
    if (view.phase !== "declaration") {
      throw new Error("expected declarations");
    }
    const made = view.declarations.reduce<number>((sum, value) => sum + (value ?? 0), 0);
    expect(declarationOutcome(view, 13)).toEqual({
      kind: "final",
      total: made + 13,
      type: "over",
      by: made,
    });
    if (made <= 12) {
      expect(declarationOutcome(view, 0)).toEqual({
        kind: "final",
        total: made,
        type: "under",
        by: 13 - made,
      });
    }
  });
});
