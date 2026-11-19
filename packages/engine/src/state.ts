import type { Bid } from "./bid.js";
import type { Card } from "./cards.js";
import type { GameConfig } from "./config.js";
import type { Hands } from "./deal.js";
import type { FrischPassDirection } from "./events.js";
import type { RngState } from "./rng.js";
import type { PerPlayer, Player } from "./seating.js";

/**
 * Full game state, including hidden information (every hand).
 *
 * `GameState` is a discriminated union on `phase`: each phase carries only
 * the data that is meaningful in it, so the compiler rules out reading, say,
 * the current trick during the auction.
 *
 * All state is immutable. Updates build new objects and share unchanged
 * parts, so cloning for bot search is cheap. Clients and bots never see this
 * type directly; they get a `PlayerView` (see `view.ts`).
 *
 * There is no "round end" phase: finishing the last trick scores the round
 * and moves straight to the next deal or to `gameOver`, emitting events the
 * app uses to show the round summary.
 */

/** The auction winner and their winning bid (which is also their declaration). */
export interface Contract {
  readonly player: Player;
  readonly bid: Bid;
}

/** One completed frisch: where the cards went and which 3 cards each player passed. */
export interface FrischRecord {
  readonly direction: FrischPassDirection;
  readonly passed: PerPlayer<readonly Card[]>;
}

/** Data shared by every phase. */
export interface GameBase {
  readonly config: GameConfig;
  readonly rng: RngState;
  readonly dealer: Player;
  /** Rounds that counted so far (redeals and, by default, cancelled rounds do not count). */
  readonly roundsPlayed: number;
  readonly scores: PerPlayer<number>;
  readonly hands: Hands;
  /**
   * Frisches completed in the current deal, oldest first; reset on every deal.
   * Holds every player's passed cards, so it is hidden information: each
   * player's view shows only the cards they passed themselves.
   */
  readonly frisches: readonly FrischRecord[];
}

/**
 * Frisch progress within the current deal, shared by the auction and frisch phases.
 * One counter serves both: it goes up when a frisch starts, so during a frisch
 * it is that frisch's number (1, 2, 3 → its pass direction), and in the
 * auction that follows it is how many frisches were played (→ the minimum bid).
 * It resets to 0 on every new deal.
 */
export interface FrischProgress {
  /** Frisches started in this deal. */
  readonly frischCount: number;
}

export interface AuctionState extends GameBase, FrischProgress {
  readonly phase: "auction";
  readonly toAct: Player;
  readonly highestBid: Contract | null;
  /** Players who passed since the auction (re)started; a pass is final until the next frisch. */
  readonly passed: PerPlayer<boolean>;
}

export interface FrischState extends GameBase, FrischProgress {
  readonly phase: "frisch";
  /** The 3 cards each player chose, or null while they are still choosing. */
  readonly selections: PerPlayer<readonly Card[] | null>;
}

export interface DeclarationState extends GameBase {
  readonly phase: "declaration";
  readonly contract: Contract;
  /** Declared trick counts; the auction winner's is fixed at their bid. Null = not declared yet. */
  readonly declarations: PerPlayer<number | null>;
  readonly toAct: Player;
}

export interface Trick {
  readonly leader: Player;
  /** Cards played so far, in play order starting with the leader. */
  readonly cards: readonly Card[];
}

export interface PlayState extends GameBase {
  readonly phase: "play";
  readonly contract: Contract;
  readonly declarations: PerPlayer<number>;
  readonly trick: Trick;
  readonly tricksWon: PerPlayer<number>;
  readonly toAct: Player;
}

export interface GameOverState extends GameBase {
  readonly phase: "gameOver";
  /** Everyone sharing the highest score. */
  readonly winners: readonly Player[];
}

export type GameState = AuctionState | FrischState | DeclarationState | PlayState | GameOverState;

export type Phase = GameState["phase"];
