import type { Action, BidAction } from "../actions.js";
import type { Card } from "../cards.js";
import { EngineError } from "../errors.js";
import { FRISCH_CARD_COUNT } from "../frisch.js";
import { type Hand, handToCards, removeCard } from "../hand.js";
import type { AuctionView, FrischView, PlayerView } from "../view.js";
import type { Bot } from "./bot.js";
import { bestStrain } from "./handEvaluation.js";
import { createRandomBot } from "./randomBot.js";

/**
 * The Easy bot: simple rules from its own hand, no memory of earlier tricks.
 *
 * - Auction: bids its best strain from the hand evaluation, always the
 *   cheapest legal bid there, while that bid is within its estimate
 *   (rounded); otherwise passes.
 * - Frisch: passes the 3 cards whose loss lowers its best estimate the least.
 *
 * Declarations and trick play come in B-04. Until then it chooses at random
 * in those phases, so it can already play whole games.
 */
export function createEasyBot(seed: number): Bot {
  // Temporary (B-04 replaces it): the move in phases the Easy bot does not handle yet.
  const fallback = createRandomBot(seed);

  return {
    chooseAction(view: PlayerView, legal: readonly Action[]): Action {
      switch (view.phase) {
        case "auction":
          return chooseAuctionAction(view, legal);
        case "frisch":
          return chooseFrischAction(view, legal);
        default:
          return fallback.chooseAction(view, legal);
      }
    },
  };
}

/** The cheapest legal bid in the best strain, if the hand is worth it; otherwise pass. */
export function chooseAuctionAction(view: AuctionView, legal: readonly Action[]): Action {
  const best = bestStrain(view.hand);
  const worth = Math.round(best.tricks);
  let cheapest: BidAction | undefined;
  for (const action of legal) {
    if (
      action.type === "bid" &&
      action.bid.strain === best.strain &&
      (cheapest === undefined || action.bid.tricks < cheapest.bid.tricks)
    ) {
      cheapest = action;
    }
  }
  if (cheapest !== undefined && cheapest.bid.tricks <= worth) {
    return cheapest;
  }
  return findLegal(legal, (action) => action.type === "pass", view);
}

/**
 * The cards to pass in a frisch: removes one card at a time, each time the
 * one that leaves the best estimate highest. On a tie, the lower card goes.
 */
export function chooseFrischCards(hand: Hand): Card[] {
  let remaining = hand;
  const chosen: Card[] = [];
  for (let i = 0; i < FRISCH_CARD_COUNT; i++) {
    let pick: Card | undefined;
    let pickValue = Number.NEGATIVE_INFINITY;
    // Ascending order with a strict comparison keeps the lower card on a tie.
    for (const card of handToCards(remaining)) {
      const value = bestStrain(removeCard(remaining, card)).tricks;
      if (value > pickValue) {
        pick = card;
        pickValue = value;
      }
    }
    if (pick === undefined) {
      throw new EngineError("UNREACHABLE", { reason: "frisch from a hand with too few cards" });
    }
    chosen.push(pick);
    remaining = removeCard(remaining, pick);
  }
  return chosen.sort((a, b) => a - b);
}

function chooseFrischAction(view: FrischView, legal: readonly Action[]): Action {
  const cards = chooseFrischCards(view.hand);
  return findLegal(
    legal,
    (action) =>
      action.type === "frisch" &&
      action.cards.length === cards.length &&
      cards.every((card) => action.cards.includes(card)),
    view,
  );
}

/** The legal action matching `predicate`; the bot never returns anything outside `legal`. */
function findLegal(
  legal: readonly Action[],
  predicate: (action: Action) => boolean,
  view: PlayerView,
): Action {
  const action = legal.find(predicate);
  if (action === undefined) {
    throw new EngineError("NO_LEGAL_ACTIONS", {
      bot: "easy",
      player: view.player,
      phase: view.phase,
    });
  }
  return action;
}
