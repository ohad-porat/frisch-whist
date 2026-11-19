import type { Card } from "./cards.js";
import type { GameConfig } from "./config.js";
import type { FrischPassDirection } from "./events.js";
import { giverTo } from "./frisch.js";
import { FULL_DECK, type Hand, countCards } from "./hand.js";
import { type PerPlayer, type Player, perPlayer } from "./seating.js";
import type { Contract, FrischProgress, GameState, Trick } from "./state.js";

/**
 * What one player may see of the game.
 *
 * Bots and (later) online clients receive only a `PlayerView`, never the full
 * `GameState`. Like `GameState` it is a discriminated union on `phase`.
 *
 * Hidden, and therefore absent: the other players' hands, the cards others
 * chose in a frisch, the cards passed between other players, and the RNG
 * state (which would reveal every future deal).
 *
 * There is no history of completed tricks: the state does not keep one, and
 * players who want to remember cards or voids follow the event stream.
 */

/** One frisch of the current deal, from this player's side. */
export interface PlayerFrischRecord {
  readonly direction: FrischPassDirection;
  /** The 3 cards this player passed. */
  readonly passed: readonly Card[];
  /** The 3 cards this player received. */
  readonly received: readonly Card[];
}

/** Fields every phase of the view shares. */
export interface PlayerViewBase {
  /** The player this view belongs to. */
  readonly player: Player;
  readonly config: GameConfig;
  readonly dealer: Player;
  readonly roundsPlayed: number;
  readonly scores: PerPlayer<number>;
  /** This player's own cards. */
  readonly hand: Hand;
  /** How many cards each player holds. */
  readonly handSizes: PerPlayer<number>;
  /** Cards already played in this deal, including the current trick. */
  readonly played: Hand;
  /** Frisches of the current deal, oldest first. */
  readonly frisches: readonly PlayerFrischRecord[];
}

export interface AuctionView extends PlayerViewBase, FrischProgress {
  readonly phase: "auction";
  readonly toAct: Player;
  readonly highestBid: Contract | null;
  readonly passed: PerPlayer<boolean>;
}

export interface FrischView extends PlayerViewBase, FrischProgress {
  readonly phase: "frisch";
  /** The cards this player chose, or null while still choosing. */
  readonly selection: readonly Card[] | null;
  /** Who has already chosen (but not what). */
  readonly chosen: PerPlayer<boolean>;
}

export interface DeclarationView extends PlayerViewBase {
  readonly phase: "declaration";
  readonly contract: Contract;
  readonly declarations: PerPlayer<number | null>;
  readonly toAct: Player;
}

export interface PlayView extends PlayerViewBase {
  readonly phase: "play";
  readonly contract: Contract;
  readonly declarations: PerPlayer<number>;
  readonly trick: Trick;
  readonly tricksWon: PerPlayer<number>;
  readonly toAct: Player;
}

export interface GameOverView extends PlayerViewBase {
  readonly phase: "gameOver";
  readonly winners: readonly Player[];
}

export type PlayerView = AuctionView | FrischView | DeclarationView | PlayView | GameOverView;

/** The part of `state` that `player` is allowed to see. */
export function getPlayerView(state: GameState, player: Player): PlayerView {
  const base = viewBase(state, player);
  switch (state.phase) {
    case "auction":
      return {
        ...base,
        phase: "auction",
        frischCount: state.frischCount,
        toAct: state.toAct,
        highestBid: state.highestBid,
        passed: state.passed,
      };
    case "frisch":
      return {
        ...base,
        phase: "frisch",
        frischCount: state.frischCount,
        selection: state.selections[player],
        chosen: perPlayer((p) => state.selections[p] !== null),
      };
    case "declaration":
      return {
        ...base,
        phase: "declaration",
        contract: state.contract,
        declarations: state.declarations,
        toAct: state.toAct,
      };
    case "play":
      return {
        ...base,
        phase: "play",
        contract: state.contract,
        declarations: state.declarations,
        trick: state.trick,
        tricksWon: state.tricksWon,
        toAct: state.toAct,
      };
    case "gameOver":
      return { ...base, phase: "gameOver", winners: state.winners };
  }
}

function viewBase(state: GameState, player: Player): PlayerViewBase {
  const { hands } = state;
  // Hands are disjoint bitmasks, so their sum is their union.
  const held = hands[0] + hands[1] + hands[2] + hands[3];
  return {
    player,
    config: state.config,
    dealer: state.dealer,
    roundsPlayed: state.roundsPlayed,
    scores: state.scores,
    hand: hands[player],
    handSizes: perPlayer((p) => countCards(hands[p])),
    played: FULL_DECK - held,
    frisches: state.frisches.map(({ direction, passed }) => ({
      direction,
      passed: passed[player],
      received: passed[giverTo(player, direction)],
    })),
  };
}
