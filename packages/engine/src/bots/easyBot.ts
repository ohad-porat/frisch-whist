import type { Action, BidAction, DeclareAction, PlayAction } from "../actions.js";
import { NO_TRUMP, type Strain } from "../bid.js";
import { type Card, Rank, SUITS, rankOf, suitOf } from "../cards.js";
import { EngineError } from "../errors.js";
import { FRISCH_CARD_COUNT } from "../frisch.js";
import { type Hand, cardsInSuit, handToCards, removeCard } from "../hand.js";
import { trickWinner } from "../play.js";
import type { AuctionView, DeclarationView, FrischView, PlayView, PlayerView } from "../view.js";
import type { Bot } from "./bot.js";
import { bestStrain, estimateTricks } from "./handEvaluation.js";

/**
 * The Easy bot: simple rules from its own hand, no memory of earlier tricks.
 *
 * - Auction: bids its best strain from the hand evaluation, always the
 *   cheapest legal bid there, while that bid is within its estimate
 *   (rounded); otherwise passes.
 * - Frisch: passes the 3 cards whose loss lowers its best estimate the least.
 * - Declaration: the legal value nearest its estimate in the contract's
 *   strain, so the last declarer's forbidden value is never chosen.
 * - Play: while it still needs tricks it wins as cheaply as it can; once it
 *   has its contract (or declared zero) it sheds high cards without winning.
 *
 * It never reads `view.played`: remembering earlier tricks is the Medium
 * bot's job. It makes no random choices, so `seed` is unused; it is kept so
 * every level is created the same way.
 */
export function createEasyBot(_seed: number): Bot {
  return {
    chooseAction(view: PlayerView, legal: readonly Action[]): Action {
      switch (view.phase) {
        case "auction":
          return chooseAuctionAction(view, legal);
        case "frisch":
          return chooseFrischAction(view, legal);
        case "declaration":
          return chooseDeclareAction(view, legal);
        case "play":
          return choosePlayAction(view, legal);
        case "gameOver":
          throw noLegalAction(view);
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

/**
 * The legal declaration nearest the hand's estimate in the contract's strain.
 * The estimate is not rounded first, so when the nearest value is forbidden
 * the bot moves the way its hand leans; on an exact tie it takes the lower.
 */
export function chooseDeclareAction(view: DeclarationView, legal: readonly Action[]): Action {
  const estimate = estimateTricks(view.hand, view.contract.bid.strain);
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
  return nearest ?? findLegal(legal, () => false, view);
}

/**
 * Trick play from the bot's hand, the current trick and how many tricks it
 * still needs (see `chooseCard`).
 */
export function choosePlayAction(view: PlayView, legal: readonly Action[]): Action {
  const cards = legal.filter((action): action is PlayAction => action.type === "play");
  const card = chooseCard(
    view,
    cards.map((action) => action.card),
  );
  return findLegal(legal, (action) => action.type === "play" && action.card === card, view);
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

/** An ace (a side ace first), else the lowest card of the longest side suit, else the lowest card. */
function leadToWin(hand: Hand, legal: readonly Card[], trump: Strain): Card | undefined {
  const aces = legal.filter((card) => rankOf(card) === Rank.Ace);
  if (aces.length > 0) {
    return lowest(aces, trump);
  }
  let longest: Card[] = [];
  for (const suit of SUITS) {
    const inSuit = cardsInSuit(hand, suit);
    if (suit !== trump && inSuit.length > longest.length) {
      longest = inSuit;
    }
  }
  return longest.length > 0 ? lowest(longest, trump) : lowest(legal, trump);
}

/** Whether `card` would be winning the current trick once played. */
function winsSoFar(view: PlayView, card: Card): boolean {
  const trick = { leader: view.trick.leader, cards: [...view.trick.cards, card] };
  return trickWinner(trick, view.contract.bid.strain) === view.player;
}

/** The lowest-ranked card, keeping trumps when it can; ties go to the lower suit. */
function lowest(cards: readonly Card[], trump: Strain): Card | undefined {
  const key = (card: Card) => (isTrump(card, trump) ? 100 : 0) + rankOf(card) * 4 + suitOf(card);
  return pickBy(cards, (a, b) => key(a) < key(b));
}

/** The highest-ranked card; ties go to the higher suit. */
function highest(cards: readonly Card[]): Card | undefined {
  const key = (card: Card) => rankOf(card) * 4 + suitOf(card);
  return pickBy(cards, (a, b) => key(a) > key(b));
}

function isTrump(card: Card, trump: Strain): boolean {
  return trump !== NO_TRUMP && suitOf(card) === trump;
}

function pickBy(cards: readonly Card[], better: (a: Card, b: Card) => boolean): Card | undefined {
  let best: Card | undefined;
  for (const card of cards) {
    if (best === undefined || better(card, best)) {
      best = card;
    }
  }
  return best;
}

/** The legal action matching `predicate`; the bot never returns anything outside `legal`. */
function findLegal(
  legal: readonly Action[],
  predicate: (action: Action) => boolean,
  view: PlayerView,
): Action {
  const action = legal.find(predicate);
  if (action === undefined) {
    throw noLegalAction(view);
  }
  return action;
}

function noLegalAction(view: PlayerView): EngineError {
  return new EngineError("NO_LEGAL_ACTIONS", {
    bot: "easy",
    player: view.player,
    phase: view.phase,
  });
}
