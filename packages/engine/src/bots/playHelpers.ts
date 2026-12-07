import type { Action } from "../actions.js";
import { NO_TRUMP, type Strain } from "../bid.js";
import { type Card, SUITS, rankOf, suitOf } from "../cards.js";
import { EngineError } from "../errors.js";
import { type Hand, cardsInSuit } from "../hand.js";
import { trickWinner } from "../play.js";
import type { PlayView, PlayerView } from "../view.js";

/** Small card-choice helpers shared by the rule-based bots (Easy, Medium). */

/** Whether `card` would be winning the current trick once played. */
export function winsSoFar(view: PlayView, card: Card): boolean {
  const trick = { leader: view.trick.leader, cards: [...view.trick.cards, card] };
  return trickWinner(trick, view.contract.bid.strain) === view.player;
}

export function isTrump(card: Card, trump: Strain): boolean {
  return trump !== NO_TRUMP && suitOf(card) === trump;
}

/** The lowest-ranked card, keeping trumps when it can; ties go to the lower suit. */
export function lowest(cards: readonly Card[], trump: Strain): Card | undefined {
  const key = (card: Card) => (isTrump(card, trump) ? 100 : 0) + rankOf(card) * 4 + suitOf(card);
  return pickBy(cards, (a, b) => key(a) < key(b));
}

/** The highest-ranked card; ties go to the higher suit. */
export function highest(cards: readonly Card[]): Card | undefined {
  const key = (card: Card) => rankOf(card) * 4 + suitOf(card);
  return pickBy(cards, (a, b) => key(a) > key(b));
}

/** The lowest card of the longest side (non-trump) suit, else the lowest legal card. */
export function lowestOfLongestSideSuit(
  hand: Hand,
  legal: readonly Card[],
  trump: Strain,
): Card | undefined {
  let longest: Card[] = [];
  for (const suit of SUITS) {
    const inSuit = cardsInSuit(hand, suit).filter((card) => legal.includes(card));
    if (suit !== trump && inSuit.length > longest.length) {
      longest = inSuit;
    }
  }
  return longest.length > 0 ? lowest(longest, trump) : lowest(legal, trump);
}

/** The first card for which no later card is `better`. */
export function pickBy(
  cards: readonly Card[],
  better: (a: Card, b: Card) => boolean,
): Card | undefined {
  let best: Card | undefined;
  for (const card of cards) {
    if (best === undefined || better(card, best)) {
      best = card;
    }
  }
  return best;
}

/** The cards of the legal play actions. */
export function legalPlays(legal: readonly Action[]): Card[] {
  const cards: Card[] = [];
  for (const action of legal) {
    if (action.type === "play") {
      cards.push(action.card);
    }
  }
  return cards;
}

/** The legal action matching `predicate`; a bot never returns anything outside `legal`. */
export function findLegal(
  legal: readonly Action[],
  predicate: (action: Action) => boolean,
  view: PlayerView,
  bot: string,
): Action {
  const action = legal.find(predicate);
  if (action === undefined) {
    throw noLegalAction(view, bot);
  }
  return action;
}

/** The legal play action for `card`. */
export function playOf(
  legal: readonly Action[],
  card: Card | undefined,
  view: PlayerView,
  bot: string,
): Action {
  return findLegal(legal, (action) => action.type === "play" && action.card === card, view, bot);
}

export function noLegalAction(view: PlayerView, bot: string): EngineError {
  return new EngineError("NO_LEGAL_ACTIONS", { bot, player: view.player, phase: view.phase });
}
