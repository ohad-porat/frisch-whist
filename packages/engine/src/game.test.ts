import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { Action } from "./actions.js";
import { NO_TRUMP } from "./bid.js";
import { type GameConfig, type RulesConfig, createGameConfig } from "./config.js";
import { HAND_SIZE } from "./deal.js";
import {
  type ActionResult,
  applyAction,
  createGame,
  getActivePlayers,
  getLegalActions,
} from "./game.js";
import { FULL_DECK, countCards } from "./hand.js";
import { PLAYERS, type Player, playerToRight } from "./seating.js";
import type { AuctionState, FrischState, GameState } from "./state.js";

function config(rules: Partial<RulesConfig> = {}): GameConfig {
  const result = createGameConfig({ end: { type: "rounds", rounds: 10 }, rules });
  if (!result.ok) {
    throw new Error("invalid test config");
  }
  return result.config;
}

function startAuction(seed = 1, rules: Partial<RulesConfig> = {}): AuctionState {
  const { state } = createGame(config(rules), seed);
  if (state.phase !== "auction") {
    throw new Error("expected the game to start in the auction");
  }
  return state;
}

function expectError(result: ActionResult): { code: string; data: unknown } {
  if (result.ok) {
    throw new Error("expected the action to be rejected");
  }
  return result.error;
}

/** Bypasses static types to simulate an untrusted client action. */
function untrusted(value: unknown): Action {
  return value as Action;
}

const anySeed = fc.integer({ min: 0, max: 2 ** 31 });

describe("createGame", () => {
  it("is deterministic for a given config and seed", () => {
    expect(createGame(config(), 42)).toEqual(createGame(config(), 42));
  });

  it("starts an auction with fresh hands, zero scores and no rounds played", () => {
    fc.assert(
      fc.property(anySeed, (seed) => {
        const state = startAuction(seed);
        expect(state.roundsPlayed).toBe(0);
        expect(state.scores).toEqual([0, 0, 0, 0]);
        expect(state.frischCount).toBe(0);
        expect(state.highestBid).toBeNull();
        expect(state.passed).toEqual([false, false, false, false]);
        for (const hand of state.hands) {
          expect(countCards(hand)).toBe(HAND_SIZE);
        }
        expect(state.hands.reduce((all, hand) => all + hand, 0)).toBe(FULL_DECK);
      }),
    );
  });

  it("picks the first dealer at random through the seed", () => {
    const dealers = new Set<Player>();
    for (let seed = 0; seed < 50; seed++) {
      dealers.add(startAuction(seed).dealer);
    }
    expect([...dealers].sort()).toEqual([...PLAYERS]);
  });

  it("opens the auction with the player to the dealer's right by default", () => {
    const state = startAuction(3);
    expect(state.toAct).toBe(playerToRight(state.dealer));
  });

  it("opens the auction with the dealer when configured", () => {
    const state = startAuction(3, { openingBidder: "dealer" });
    expect(state.toAct).toBe(state.dealer);
  });

  it("emits a dealt event for the first deal", () => {
    const { state, events } = createGame(config(), 7);
    expect(events).toEqual([{ type: "dealt", dealer: state.dealer, redeal: false }]);
  });

  it("rejects an invalid seed", () => {
    expect(() => createGame(config(), 1.5)).toThrow();
  });
});

describe("getActivePlayers", () => {
  it("waits for the player to act in the auction", () => {
    const state = startAuction();
    expect(getActivePlayers(state)).toEqual([state.toAct]);
  });

  it("waits for everyone who has not chosen during a frisch", () => {
    const frisch: FrischState = {
      ...startAuction(),
      phase: "frisch",
      frischCount: 1,
      selections: [[0, 1, 2], null, [3, 4, 5], null],
    };
    expect(getActivePlayers(frisch)).toEqual([1, 3]);
  });

  it("waits for nobody once the game is over", () => {
    const over: GameState = { ...startAuction(), phase: "gameOver", winners: [0] };
    expect(getActivePlayers(over)).toEqual([]);
  });
});

describe("getLegalActions", () => {
  it("returns nothing for a player whose turn it is not", () => {
    const state = startAuction();
    const waiting = PLAYERS.filter((player) => player !== state.toAct);
    for (const player of waiting) {
      expect(getLegalActions(state, player)).toEqual([]);
    }
  });

  it("returns nothing once the game is over", () => {
    const over: GameState = { ...startAuction(), phase: "gameOver", winners: [0] };
    for (const player of PLAYERS) {
      expect(getLegalActions(over, player)).toEqual([]);
    }
  });
});

describe("applyAction: shared checks", () => {
  it("rejects any action once the game is over", () => {
    const over: GameState = { ...startAuction(), phase: "gameOver", winners: [0] };
    expect(expectError(applyAction(over, { type: "pass", player: 0 })).code).toBe("GAME_OVER");
  });

  it("rejects an action meant for another phase", () => {
    const state = startAuction();
    const error = expectError(applyAction(state, { type: "play", player: state.toAct, card: 0 }));
    expect(error).toEqual({
      code: "WRONG_PHASE",
      data: { action: "play", phase: "auction", expectedPhase: "play" },
    });
  });

  it("rejects an action from a player whose turn it is not", () => {
    const state = startAuction();
    const other = playerToRight(state.toAct);
    const result = applyAction(state, {
      type: "bid",
      player: other,
      bid: { tricks: 5, strain: NO_TRUMP },
    });
    expect(expectError(result)).toEqual({ code: "NOT_YOUR_TURN", data: { player: other } });
  });

  it.each([
    [{ type: "shuffle", player: 0 }, "UNKNOWN_ACTION_TYPE"],
    [{ player: 0 }, "UNKNOWN_ACTION_TYPE"],
    [{ type: "toString", player: 0 }, "UNKNOWN_ACTION_TYPE"],
    [{ type: "pass", player: 4 }, "UNKNOWN_PLAYER"],
    [{ type: "pass" }, "UNKNOWN_PLAYER"],
  ])("rejects malformed action %j", (action, reason) => {
    const error = expectError(applyAction(startAuction(), untrusted(action)));
    expect(error.code).toBe("ILLEGAL_ACTION");
    expect(error.data).toEqual(expect.objectContaining({ reason }));
  });

  it("does not mutate the state it is given", () => {
    const state = startAuction();
    const snapshot: unknown = JSON.parse(JSON.stringify(state));
    applyAction(state, { type: "play", player: state.toAct, card: 0 });
    expect(state).toEqual(snapshot);
  });
});
