import type { RulesConfig } from "./config.js";
import { dealHands } from "./deal.js";
import type { FrischPassDirection, GameEvent } from "./events.js";
import { type Player, perPlayer, playerToRight } from "./seating.js";
import type { AuctionState, GameBase, GameState } from "./state.js";

/** Round flow shared by several phases: dealing, turn order, frisch direction. */

/** Everything a new deal keeps from the previous state. */
export type DealBase = Omit<GameBase, "hands" | "frisches">;

export interface DealResult {
  readonly state: AuctionState;
  readonly events: readonly GameEvent[];
}

/** The fields every phase shares, without the phase-specific ones. */
export function baseOf(state: GameState): GameBase {
  const { config, rng, dealer, roundsPlayed, scores, hands, frisches } = state;
  return { config, rng, dealer, roundsPlayed, scores, hands, frisches };
}

/**
 * Deals new hands and opens the auction with no frisches played.
 * `redeal`: the same dealer deals again and no round is counted.
 */
export function startDeal(base: DealBase, redeal: boolean): DealResult {
  const { hands, rng } = dealHands(base.rng);
  const state: AuctionState = {
    config: base.config,
    dealer: base.dealer,
    roundsPlayed: base.roundsPlayed,
    scores: base.scores,
    rng,
    hands,
    frisches: [],
    phase: "auction",
    frischCount: 0,
    toAct: openingBidder(base.config.rules, base.dealer),
    highestBid: null,
    passed: perPlayer(() => false),
  };
  return { state, events: [{ type: "dealt", dealer: base.dealer, redeal }] };
}

/** Who speaks first in a fresh auction. */
export function openingBidder(rules: RulesConfig, dealer: Player): Player {
  return rules.openingBidder === "dealer" ? dealer : playerToRight(dealer);
}

const ROTATION: readonly FrischPassDirection[] = ["right", "across", "left"];

/** Where the cards go in frisch number `frischCount` (1-based) of the current deal. */
export function frischDirection(rules: RulesConfig, frischCount: number): FrischPassDirection {
  switch (rules.frischDirection) {
    case "right":
      return "right";
    case "left":
      return "left";
    case "rotating":
      return ROTATION[(frischCount - 1) % ROTATION.length] ?? "right";
  }
}
