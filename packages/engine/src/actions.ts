import type { Bid } from "./bid.js";
import type { Card } from "./cards.js";
import type { GameEvent } from "./events.js";
import type { GameState, Phase } from "./state.js";
import type { Player } from "./seating.js";

/** Moves a player can make. Every action names the player making it. */

export interface BidAction {
  readonly type: "bid";
  readonly player: Player;
  readonly bid: Bid;
}

export interface PassAction {
  readonly type: "pass";
  readonly player: Player;
}

export interface FrischAction {
  readonly type: "frisch";
  readonly player: Player;
  /** Exactly 3 cards from the player's hand; order does not matter. */
  readonly cards: readonly Card[];
}

export interface DeclareAction {
  readonly type: "declare";
  readonly player: Player;
  readonly tricks: number;
}

export interface PlayAction {
  readonly type: "play";
  readonly player: Player;
  readonly card: Card;
}

export type Action = BidAction | PassAction | FrischAction | DeclareAction | PlayAction;

export type ActionType = Action["type"];

/** The phase in which each action type is allowed. */
export const ACTION_PHASE = {
  bid: "auction",
  pass: "auction",
  frisch: "frisch",
  declare: "declaration",
  play: "play",
} as const satisfies Record<ActionType, Phase>;

// --- Results --------------------------------------------------------------

/** Every code an `ActionError` can carry. Apps translate each one. */
export const ACTION_ERROR_CODES = [
  "GAME_OVER",
  "WRONG_PHASE",
  "NOT_YOUR_TURN",
  "ILLEGAL_ACTION",
] as const;

export type ActionErrorCode = (typeof ACTION_ERROR_CODES)[number];

/** Every `reason` an `ILLEGAL_ACTION` error can carry. Apps translate each one. */
export const ILLEGAL_ACTION_REASONS = [
  "UNKNOWN_ACTION_TYPE",
  "UNKNOWN_PLAYER",
  "INVALID_BID",
  "BID_TOO_LOW",
  "INVALID_FRISCH_CARDS",
  "CARD_NOT_IN_HAND",
  "INVALID_DECLARATION",
  "DECLARATION_MAKES_THIRTEEN",
  "INVALID_CARD",
  "MUST_FOLLOW_SUIT",
] as const;

export type IllegalActionReason = (typeof ILLEGAL_ACTION_REASONS)[number];

/** Why an action was rejected. `ILLEGAL_ACTION` carries a `reason` code in `data`. */
export interface ActionError {
  readonly code: ActionErrorCode;
  readonly data: Readonly<Record<string, unknown>>;
}

export type ActionResult =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly error: ActionError };

/** Builds an `ILLEGAL_ACTION` error; `reason` goes into `data` next to the details. */
export function illegalActionError(
  reason: IllegalActionReason,
  data: Readonly<Record<string, unknown>> = {},
): ActionError {
  return { code: "ILLEGAL_ACTION", data: { reason, ...data } };
}

/** Shorthand for rejecting an action that breaks a phase rule. */
export function illegal(
  reason: IllegalActionReason,
  data: Readonly<Record<string, unknown>> = {},
): ActionResult {
  return { ok: false, error: illegalActionError(reason, data) };
}
