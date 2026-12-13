import {
  type Action,
  type GameState,
  applyAction,
  createBot,
  createGame,
  createGameConfig,
  getActivePlayers,
  getLegalActions,
  getPlayerView,
  giverTo,
} from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import {
  NO_FRISCH_CHOICE,
  frischAction,
  frischInfo,
  keepFrischChoice,
  receivedCards,
  toggleFrischCard,
} from "./frischSelection";

describe("toggleFrischCard", () => {
  it("raises up to 3 cards and lowers a raised one", () => {
    let choice = NO_FRISCH_CHOICE;
    for (const card of [5, 9, 30]) {
      choice = toggleFrischCard(choice, card);
    }
    expect(choice).toEqual([5, 9, 30]);
    expect(toggleFrischCard(choice, 9)).toEqual([5, 30]);
  });

  it("ignores a fourth card until one is lowered", () => {
    const full = [5, 9, 30];
    expect(toggleFrischCard(full, 40)).toBe(full);
  });
});

describe("keepFrischChoice", () => {
  it("drops cards that left the hand and keeps the rest as they are", () => {
    const choice = [5, 9];
    expect(keepFrischChoice(choice, [5, 9, 12])).toBe(choice);
    expect(keepFrischChoice(choice, [5, 12])).toEqual([5]);
  });
});

describe("frischAction", () => {
  it("is null until exactly 3 cards are chosen, then passes them sorted", () => {
    expect(frischAction(2, [5, 9])).toBeNull();
    expect(frischAction(2, [30, 5, 9])).toEqual({ type: "frisch", player: 2, cards: [5, 9, 30] });
  });
});

/** Plays until `stop`, every player passing in the auction and bots choosing frisch cards. */
function playUntil(stop: (state: GameState) => boolean, rules = {}): GameState {
  const config = createGameConfig({ end: { type: "rounds", rounds: 1 }, rules });
  if (!config.ok) {
    throw new Error("invalid test config");
  }
  const bot = createBot("easy", 1);
  let state = createGame(config.config, 5).state;
  while (!stop(state)) {
    const player = getActivePlayers(state)[0];
    if (player === undefined) {
      throw new Error("no player to act");
    }
    const legal = getLegalActions(state, player);
    const move: Action | undefined =
      state.phase === "auction"
        ? legal.find((action) => action.type === "pass")
        : bot.chooseAction(getPlayerView(state, player), legal);
    if (move === undefined) {
      throw new Error("no move");
    }
    const next = applyAction(state, move);
    if (!next.ok) {
      throw new Error("illegal move");
    }
    state = next.state;
  }
  return state;
}

describe("frischInfo and receivedCards", () => {
  it("names the frisch and its direction, then shows the cards received in the auction after it", () => {
    const frisch = playUntil((s) => s.phase === "frisch", { frischDirection: "rotating" });
    expect(frischInfo(getPlayerView(frisch, 0))).toEqual({ number: 1, direction: "right" });
    expect(receivedCards(getPlayerView(frisch, 0))).toBeNull();

    const second = playUntil((s) => s.phase === "frisch" && s.frischCount === 2, {
      frischDirection: "rotating",
    });
    expect(frischInfo(getPlayerView(second, 0))).toEqual({ number: 2, direction: "across" });

    const after = playUntil((s) => s.phase === "auction" && s.frischCount === 1);
    const view = getPlayerView(after, 0);
    const record = view.frisches[0];
    expect(receivedCards(view)).toEqual({
      cards: record?.received,
      from: giverTo(0, "right"),
    });
    expect(frischInfo(view)).toBeNull();
  });

  it("shows nothing before any frisch", () => {
    const start = playUntil((s) => s.phase === "auction");
    expect(receivedCards(getPlayerView(start, 0))).toBeNull();
  });
});
