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

export type ActionErrorCode = "GAME_OVER" | "WRONG_PHASE" | "NOT_YOUR_TURN" | "ILLEGAL_ACTION";

/** Why an action was rejected. `ILLEGAL_ACTION` carries a `reason` code in `data`. */
export interface ActionError {
  readonly code: ActionErrorCode;
  readonly data: Readonly<Record<string, unknown>>;
}

export type ActionResult =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly error: ActionError };

/** Shorthand for rejecting an action that breaks a phase rule. */
export function illegal(
  reason: string,
  data: Readonly<Record<string, unknown>> = {},
): ActionResult {
  return { ok: false, error: { code: "ILLEGAL_ACTION", data: { reason, ...data } } };
}
