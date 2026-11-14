import { ACTION_PHASE, type Action } from "./actions.js";
import type { GameConfig } from "./config.js";
import { dealHands } from "./deal.js";
import { EngineError } from "./errors.js";
import type { GameEvent } from "./events.js";
import { createRng, nextInt } from "./rng.js";
import {
  PLAYERS,
  PLAYER_COUNT,
  type Player,
  isPlayer,
  perPlayer,
  playerToRight,
} from "./seating.js";
import type { AuctionState, GameBase, GameState } from "./state.js";

/**
 * Engine entry points: start a game, list legal moves, apply a move.
 *
 * Phase logic lands ticket by ticket (auction E-05, frisch E-06, declarations
 * E-07, play E-08, scoring E-09, end of game E-10). Until a phase is
 * implemented, its branch throws `EngineError("NOT_IMPLEMENTED")`.
 */

export interface GameStart {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

export type ActionErrorCode = "GAME_OVER" | "WRONG_PHASE" | "NOT_YOUR_TURN" | "ILLEGAL_ACTION";

export interface ActionError {
  readonly code: ActionErrorCode;
  readonly data: Readonly<Record<string, unknown>>;
}

export type ActionResult =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly error: ActionError };

/**
 * Starts a game: picks the first dealer at random (through the seeded RNG),
 * deals, and opens the auction. `config` should come from `createGameConfig`.
 * The same config and seed always produce the same game.
 */
export function createGame(config: GameConfig, seed: number): GameStart {
  const { value: dealer, rng } = nextInt(createRng(seed), PLAYER_COUNT);
  const base: Omit<GameBase, "hands"> = {
    config,
    rng,
    dealer: dealer as Player,
    roundsPlayed: 0,
    scores: [0, 0, 0, 0],
  };
  return startDeal(base, false);
}

/** Players whose input the game is waiting for (several at once during a frisch). */
export function getActivePlayers(state: GameState): readonly Player[] {
  switch (state.phase) {
    case "auction":
    case "declaration":
    case "play":
      return [state.toAct];
    case "frisch":
      return PLAYERS.filter((player) => state.selections[player] === null);
    case "gameOver":
      return [];
  }
}

/** Every action `player` may take now; empty when it is not their turn. */
export function getLegalActions(state: GameState, player: Player): readonly Action[] {
  if (!getActivePlayers(state).includes(player)) {
    return [];
  }
  throw new EngineError("NOT_IMPLEMENTED", { phase: state.phase });
}

/**
 * Applies `action` and returns the new state plus the events it caused, or an
 * error code when the action is not allowed. Never mutates `state`.
 */
export function applyAction(state: GameState, action: Action): ActionResult {
  const error = checkAction(state, action);
  if (error !== null) {
    return { ok: false, error };
  }
  throw new EngineError("NOT_IMPLEMENTED", { phase: state.phase, action: action.type });
}

/** Checks shared by every phase: game not over, right phase, player's turn. */
function checkAction(state: GameState, action: Action): ActionError | null {
  // Read loosely: actions may arrive as untrusted JSON from a client.
  const loose = action as { type?: unknown; player?: unknown };
  if (state.phase === "gameOver") {
    return { code: "GAME_OVER", data: {} };
  }
  if (typeof loose.type !== "string" || !Object.hasOwn(ACTION_PHASE, loose.type)) {
    return { code: "ILLEGAL_ACTION", data: { reason: "UNKNOWN_ACTION_TYPE", type: loose.type } };
  }
  if (!isPlayer(loose.player)) {
    return { code: "ILLEGAL_ACTION", data: { reason: "UNKNOWN_PLAYER", player: loose.player } };
  }
  const expectedPhase = ACTION_PHASE[action.type];
  if (expectedPhase !== state.phase) {
    return {
      code: "WRONG_PHASE",
      data: { action: action.type, phase: state.phase, expectedPhase },
    };
  }
  if (!getActivePlayers(state).includes(action.player)) {
    return { code: "NOT_YOUR_TURN", data: { player: action.player } };
  }
  return null;
}

/** Deals new hands and opens the auction with no frisches played yet. */
function startDeal(base: Omit<GameBase, "hands">, redeal: boolean): GameStart {
  const { hands, rng } = dealHands(base.rng);
  const state: AuctionState = {
    ...base,
    rng,
    hands,
    phase: "auction",
    frischCount: 0,
    toAct: openingBidder(base.config, base.dealer),
    highestBid: null,
    passed: perPlayer(() => false),
  };
  return { state, events: [{ type: "dealt", dealer: base.dealer, redeal }] };
}

function openingBidder(config: GameConfig, dealer: Player): Player {
  return config.rules.openingBidder === "dealer" ? dealer : playerToRight(dealer);
}
