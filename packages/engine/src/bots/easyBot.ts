import type { Action, DeclareAction } from "../actions.js";
import type { Strain } from "../bid.js";
import { type Card, Rank, rankOf } from "../cards.js";
import { EngineError } from "../errors.js";
import { FRISCH_CARD_COUNT } from "../frisch.js";
import { type Hand, handToCards, removeCard } from "../hand.js";
import type { AuctionView, DeclarationView, FrischView, PlayView, PlayerView } from "../view.js";
import type { Bot } from "./bot.js";
import {
  EVALUATION_WEIGHTS,
  type EvaluationWeights,
  bestStrain,
  estimateTricks,
} from "./handEvaluation.js";
import {
  findLegal,
  highest,
  legalPlays,
  lowest,
  lowestOfLongestSideSuit,
  noLegalAction,
  playOf,
  winsSoFar,
} from "./playHelpers.js";

const BOT = "easy";

/** Auction weights, shared by Easy and Medium. */
export interface AuctionWeights {
  /**
   * Added to the best estimate before rounding it to the bot's target bid.
   */
  readonly bidAdjust: number;
}

/**
 * Tuned defaults (B-17, see docs/BOTS.md). With the tuned hand evaluation, the
 * auction winner takes a little more than its estimate (it picks the trump
 * and leads first), so it bids slightly above it.
 */
export const AUCTION_WEIGHTS: AuctionWeights = {
  bidAdjust: 0.25,
};

/** Everything a caller may tune in the Easy bot; the defaults are `EASY_TUNING`. */
export interface EasyTuning {
  readonly evaluation: EvaluationWeights;
  readonly auction: AuctionWeights;
}

export const EASY_TUNING: EasyTuning = {
  evaluation: EVALUATION_WEIGHTS,
  auction: AUCTION_WEIGHTS,
};

/**
 * The Easy bot: simple rules from its own hand, no memory of earlier tricks.
 *
 * - Auction: bids its target in its best strain from the hand evaluation
 *   (the estimate plus `bidAdjust`, rounded) while that bid is still legal;
 *   otherwise passes.
 * - Frisch: passes the 3 cards whose loss lowers its best estimate the least.
 * - Declaration: the legal value nearest its estimate in the contract's
 *   strain, so the last declarer's forbidden value is never chosen.
 * - Play: while it still needs tricks it wins as cheaply as it can; once it
 *   has its contract (or declared zero) it sheds high cards without winning.
 *
 * It never reads `view.played`: remembering earlier tricks is the Medium
 * bot's job. It makes no random choices, so `seed` is unused; it is kept so
 * every level is created the same way. `tuning` exists for measuring weight
 * changes against the defaults.
 */
export function createEasyBot(_seed: number, tuning: EasyTuning = EASY_TUNING): Bot {
  return {
    chooseAction(view: PlayerView, legal: readonly Action[]): Action {
      switch (view.phase) {
        case "auction":
          return chooseAuctionAction(view, legal, tuning);
        case "frisch":
          return chooseFrischAction(view, legal, tuning.evaluation);
        case "declaration":
          return chooseDeclareAction(view, legal, tuning.evaluation);
        case "play":
          return choosePlayAction(view, legal);
        case "gameOver":
          throw noLegalAction(view, BOT);
      }
    },
  };
}

/**
 * Bids its target straight away: the best strain's estimate plus
 * `bidAdjust`, rounded. The auction winner's contract is its bid, so a bid
 * cheaper than the hand leaves it with tricks it cannot get rid of. Passes
 * once the target is no longer a legal bid.
 */
export function chooseAuctionAction(
  view: AuctionView,
  legal: readonly Action[],
  tuning: EasyTuning = EASY_TUNING,
): Action {
  const best = bestStrain(view.hand, tuning.evaluation);
  const target = Math.round(best.tricks + tuning.auction.bidAdjust);
  const bid = legal.find(
    (action) =>
      action.type === "bid" && action.bid.strain === best.strain && action.bid.tricks === target,
  );
  return bid ?? findLegal(legal, (action) => action.type === "pass", view, BOT);
}

/**
 * The cards to pass in a frisch: removes one card at a time, each time the
 * one that leaves the best estimate highest. On a tie, the lower card goes.
 */
export function chooseFrischCards(
  hand: Hand,
  evaluation: EvaluationWeights = EVALUATION_WEIGHTS,
): Card[] {
  let remaining = hand;
  const chosen: Card[] = [];
  for (let i = 0; i < FRISCH_CARD_COUNT; i++) {
    let pick: Card | undefined;
    let pickValue = Number.NEGATIVE_INFINITY;
    // Ascending order with a strict comparison keeps the lower card on a tie.
    for (const card of handToCards(remaining)) {
      const value = bestStrain(removeCard(remaining, card), evaluation).tricks;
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

/** The legal frisch action passing the cards `chooseFrischCards` picks. */
export function chooseFrischAction(
  view: FrischView,
  legal: readonly Action[],
  evaluation: EvaluationWeights = EVALUATION_WEIGHTS,
): Action {
  const cards = chooseFrischCards(view.hand, evaluation);
  return findLegal(
    legal,
    (action) =>
      action.type === "frisch" &&
      action.cards.length === cards.length &&
      cards.every((card) => action.cards.includes(card)),
    view,
    BOT,
  );
}

/**
 * The legal declaration nearest the hand's estimate in the contract's strain.
 * The estimate is not rounded first, so when the nearest value is forbidden
 * the bot moves the way its hand leans; on an exact tie it takes the lower.
 */
export function chooseDeclareAction(
  view: DeclarationView,
  legal: readonly Action[],
  evaluation: EvaluationWeights = EVALUATION_WEIGHTS,
): Action {
  const estimate = estimateTricks(view.hand, view.contract.bid.strain, evaluation);
  let nearest: DeclareAction | undefined;
  for (const action of legal) {
    if (action.type !== "declare") {
      continue;
    }
    if (nearest === undefined) {
      nearest = action;
      continue;
    }
    const distance = Math.abs(action.tricks - estimate);
    const nearestDistance = Math.abs(nearest.tricks - estimate);
    if (
      distance < nearestDistance ||
      (distance === nearestDistance && action.tricks < nearest.tricks)
    ) {
      nearest = action;
    }
  }
  return nearest ?? findLegal(legal, () => false, view, BOT);
}

/**
 * Trick play from the bot's hand, the current trick and how many tricks it
 * still needs (see `chooseCard`).
 */
export function choosePlayAction(view: PlayView, legal: readonly Action[]): Action {
  return playOf(legal, chooseCard(view, legalPlays(legal)), view, BOT);
}

/**
 * - Still needs tricks: lead an ace, else the lowest card of its longest
 *   side suit; when following, the cheapest card that wins the trick so far,
 *   else the lowest card.
 * - Has enough (or declared zero): lead its lowest card; when following, the
 *   highest card that does not win the trick so far, else the highest card.
 *
 * "Wins the trick so far" looks only at the cards already played, since the
 * Easy bot does not guess what later players hold.
 */
function chooseCard(view: PlayView, legal: readonly Card[]): Card | undefined {
  const trump = view.contract.bid.strain;
  const needsTricks = view.tricksWon[view.player] < view.declarations[view.player];
  const leading = view.trick.cards.length === 0;

  if (leading) {
    return needsTricks ? leadToWin(view.hand, legal, trump) : lowest(legal, trump);
  }
  const winners = legal.filter((card) => winsSoFar(view, card));
  const losers = legal.filter((card) => !winsSoFar(view, card));
  if (needsTricks) {
    return winners.length > 0 ? lowest(winners, trump) : lowest(legal, trump);
  }
  return losers.length > 0 ? highest(losers) : highest(legal);
}

/** An ace (a side ace first), else the lowest card of the longest side suit. */
function leadToWin(hand: Hand, legal: readonly Card[], trump: Strain): Card | undefined {
  const aces = legal.filter((card) => rankOf(card) === Rank.Ace);
  return aces.length > 0 ? lowest(aces, trump) : lowestOfLongestSideSuit(hand, legal, trump);
}
