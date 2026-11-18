import { ACTION_PHASE, type Action, type ActionError, type ActionResult } from "./actions.js";
import { applyAuctionAction, getAuctionActions } from "./auction.js";
import type { GameConfig } from "./config.js";
import { applyDeclarationAction, getDeclarationActions } from "./declaration.js";
import { EngineError } from "./errors.js";
import { applyFrischAction, getFrischActions } from "./frisch.js";
import { applyPlayAction, getPlayActions } from "./play.js";
import type { GameEvent } from "./events.js";
import { createRng, nextInt } from "./rng.js";
import { startDeal } from "./round.js";
import { PLAYERS, PLAYER_COUNT, type Player, isPlayer } from "./seating.js";
import type { GameState } from "./state.js";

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

/**
 * Starts a game: picks the first dealer at random (through the seeded RNG),
 * deals, and opens the auction. `config` should come from `createGameConfig`.
 * The same config and seed always produce the same game.
 */
export function createGame(config: GameConfig, seed: number): GameStart {
  const { value: dealer, rng } = nextInt(createRng(seed), PLAYER_COUNT);
  return startDeal(
    { config, rng, dealer: dealer as Player, roundsPlayed: 0, scores: [0, 0, 0, 0] },
    false,
  );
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
  switch (state.phase) {
    case "auction":
      return getAuctionActions(state);
    case "frisch":
      return getFrischActions(state, player);
    case "declaration":
      return getDeclarationActions(state);
    case "play":
      return getPlayActions(state);
    default:
      throw new EngineError("NOT_IMPLEMENTED", { phase: state.phase });
  }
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
  // checkAction guarantees the action type belongs to the current phase.
  if (state.phase === "auction" && (action.type === "bid" || action.type === "pass")) {
    return applyAuctionAction(state, action);
  }
  if (state.phase === "frisch" && action.type === "frisch") {
    return applyFrischAction(state, action);
  }
  if (state.phase === "declaration" && action.type === "declare") {
    return applyDeclarationAction(state, action);
  }
  if (state.phase === "play" && action.type === "play") {
    return applyPlayAction(state, action);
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
