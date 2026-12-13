import {
  type Bid,
  type GameEvent,
  type GameState,
  type PerPlayer,
  applyAction,
  createBot,
  createGame,
  createGameConfig,
  getActivePlayers,
  getLegalActions,
  getPlayerView,
} from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import {
  EMPTY_ROUND_HISTORY,
  type RoundHistory,
  isCounted,
  madeContract,
  updateRoundHistory,
} from "./roundHistory";

function fold(
  events: readonly GameEvent[],
  from: RoundHistory = EMPTY_ROUND_HISTORY,
): RoundHistory {
  return events.reduce(updateRoundHistory, from);
}

/** Plays a whole game with easy bots, returning the final state and every event. */
function playGame(rounds: number, seed: number): { state: GameState; events: GameEvent[] } {
  const config = createGameConfig({ end: { type: "rounds", rounds } });
  if (!config.ok) {
    throw new Error("invalid test config");
  }
  const bot = createBot("easy", seed);
  const created = createGame(config.config, seed);
  let state = created.state;
  const events: GameEvent[] = [...created.events];
  while (state.phase !== "gameOver") {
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
    events.push(...next.events);
  }
  return { state, events };
}

const SPADES_6: Bid = { tricks: 6, strain: 3 };

/** One round's events from the auction on, with the given tricks and result. */
function round(
  declarations: PerPlayer<number>,
  tricksWon: PerPlayer<number>,
  end: GameEvent,
): GameEvent[] {
  return [
    { type: "dealt", dealer: 0, redeal: false },
    { type: "auctionWon", contract: { player: 1, bid: { ...SPADES_6, tricks: declarations[1] } } },
    { type: "declared", player: 2, tricks: declarations[2] },
    { type: "declared", player: 3, tricks: declarations[3] },
    { type: "declared", player: 0, tricks: declarations[0] },
    { type: "declarationsCompleted", total: 15, roundType: "over" },
    end.type === "roundScored" || end.type === "roundCancelled" ? { ...end, tricksWon } : end,
  ];
}

describe("updateRoundHistory", () => {
  it("records every round of a real game, matching the engine's scores", () => {
    const { state, events } = playGame(5, 3);
    const history = fold(events);
    const counted = history.rounds.filter(isCounted);
    expect(counted).toHaveLength(5);
    const scored = history.rounds.filter((record) => record.result.kind === "scored");
    const last = scored.at(-1);
    expect(last?.result.kind === "scored" && last.result.scores).toEqual(state.scores);
    for (const record of history.rounds) {
      const total = record.declarations.reduce((sum, value) => sum + value, 0);
      expect(total).not.toBe(13);
      expect(record.roundType).toBe(total > 13 ? "over" : "under");
      expect(record.tricksWon.reduce((sum, value) => sum + value, 0)).toBe(13);
      expect(record.declarations[record.contract.player]).toBe(record.contract.bid.tricks);
    }
    expect(counted.map((record) => record.round)).toEqual([1, 2, 3, 4, 5]);
  });

  it("keeps the number of a cancelled round that does not count", () => {
    const declarations: PerPlayer<number> = [2, 6, 4, 3];
    const history = fold([
      ...round(declarations, [3, 5, 2, 3], {
        type: "roundCancelled",
        tricksWon: [0, 0, 0, 0],
        counted: false,
      }),
      ...round(declarations, [2, 6, 2, 3], {
        type: "roundScored",
        tricksWon: [0, 0, 0, 0],
        scoreChanges: [14, 46, -20, 19],
        scores: [14, 46, -20, 19],
      }),
    ]);
    expect(history.rounds.map((record) => record.round)).toEqual([1, 1]);
    expect(history.rounds.map(isCounted)).toEqual([false, true]);
    const [, scored] = history.rounds;
    expect(scored && madeContract(scored, 0)).toBe(true);
    expect(scored && madeContract(scored, 2)).toBe(false);
  });

  it("numbers on after a cancelled round that counts", () => {
    const declarations: PerPlayer<number> = [2, 6, 4, 3];
    const history = fold([
      ...round(declarations, [3, 5, 2, 3], {
        type: "roundCancelled",
        tricksWon: [0, 0, 0, 0],
        counted: true,
      }),
      ...round(declarations, [2, 6, 2, 3], {
        type: "roundScored",
        tricksWon: [0, 0, 0, 0],
        scoreChanges: [14, 46, -20, 19],
        scores: [14, 46, -20, 19],
      }),
    ]);
    expect(history.rounds.map((record) => record.round)).toEqual([1, 2]);
    expect(history.rounds[0]?.tricksWon).toEqual([3, 5, 2, 3]);
  });

  it("forgets a round in progress when cards are dealt again", () => {
    const partial = fold(
      round([2, 6, 4, 3], [0, 0, 0, 0], { type: "dealt", dealer: 0, redeal: true }),
    );
    expect(partial.rounds).toEqual([]);
    expect(partial.current.contract).toBeNull();
  });
});
