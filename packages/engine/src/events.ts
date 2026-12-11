import type { Bid } from "./bid.js";
import type { Card } from "./cards.js";
import type { PerPlayer, Player } from "./seating.js";
import type { Contract } from "./state.js";

/**
 * Events emitted by the engine as actions are applied. They drive
 * animations, replays and (later) network sync.
 *
 * Events carry public information only: no dealt hands and no frisch cards.
 * Each player sees their own cards through their `PlayerView`. This lets the
 * event log be broadcast unchanged to every client without leaking cards.
 */

export type FrischPassDirection = "right" | "across" | "left";

/** Whether the declarations total more than 13 ("over") or fewer ("under"); never exactly 13. */
export type RoundType = "over" | "under";

export type GameEvent =
  /** New cards were dealt. `redeal`: same dealer again, not a new round. */
  | { readonly type: "dealt"; readonly dealer: Player; readonly redeal: boolean }
  | { readonly type: "bid"; readonly player: Player; readonly bid: Bid }
  | { readonly type: "passed"; readonly player: Player }
  | { readonly type: "auctionWon"; readonly contract: Contract }
  /** Everyone passed; a frisch starts. */
  | {
      readonly type: "frischStarted";
      readonly frischCount: number;
      readonly direction: FrischPassDirection;
    }
  /** A player has chosen their 3 cards (which ones stays hidden). */
  | { readonly type: "frischSelected"; readonly player: Player }
  /** All players passed their cards; the auction restarts. */
  | { readonly type: "frischCompleted"; readonly frischCount: number; readonly minimumBid: number }
  | { readonly type: "declared"; readonly player: Player; readonly tricks: number }
  /** All declarations are in; the total is never 13. */
  | {
      readonly type: "declarationsCompleted";
      readonly total: number;
      readonly roundType: RoundType;
    }
  | { readonly type: "cardPlayed"; readonly player: Player; readonly card: Card }
  | { readonly type: "trickWon"; readonly player: Player; readonly trickNumber: number }
  | {
      readonly type: "roundScored";
      readonly tricksWon: PerPlayer<number>;
      readonly scoreChanges: PerPlayer<number>;
      readonly scores: PerPlayer<number>;
    }
  /** Nobody made their contract. `counted`: whether it still counts as a round. */
  | {
      readonly type: "roundCancelled";
      readonly tricksWon: PerPlayer<number>;
      readonly counted: boolean;
    }
  | {
      readonly type: "gameOver";
      readonly winners: readonly Player[];
      readonly scores: PerPlayer<number>;
    };

export type GameEventType = GameEvent["type"];

/** Checked by the compiler to name every event type exactly once. */
const EVENT_TYPE_SET = {
  dealt: true,
  bid: true,
  passed: true,
  auctionWon: true,
  frischStarted: true,
  frischSelected: true,
  frischCompleted: true,
  declared: true,
  declarationsCompleted: true,
  cardPlayed: true,
  trickWon: true,
  roundScored: true,
  roundCancelled: true,
  gameOver: true,
} as const satisfies Record<GameEventType, true>;

/** Every event type, for code that must handle them all (e.g. translations). */
export const GAME_EVENT_TYPES = Object.keys(EVENT_TYPE_SET) as readonly GameEventType[];
