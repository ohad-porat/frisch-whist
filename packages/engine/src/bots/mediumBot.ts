import type { Action } from "../actions.js";
import { type Card, type Suit, rankOf, suitOf } from "../cards.js";
import type { GameEvent } from "../events.js";
import { handToCards, hasCard } from "../hand.js";
import { PLAYERS, PLAYER_COUNT, type Player, seatAfter } from "../seating.js";
import type { PlayView, PlayerView } from "../view.js";
import type { Bot } from "./bot.js";
import {
  type CardTracker,
  createCardTracker,
  isVoid,
  knownCards,
  trackEvent,
  unseenCards,
} from "./cardTracker.js";
import { chooseAuctionAction, chooseDeclareAction, chooseFrischAction } from "./easyBot.js";
import {
  highest,
  isTrump,
  legalPlays,
  lowest,
  lowestOfLongestSideSuit,
  noLegalAction,
  pickBy,
  playOf,
  winsSoFar,
} from "./playHelpers.js";

const BOT = "medium";

/**
 * The Medium bot: plays toward its exact contract, remembering every card
 * played and who is out of which suit (the card tracker, fed by `observe`).
 *
 * Auction, frisch and declaration are the Easy bot's for now; B-07 brings
 * its own declaring and zero-bid play.
 *
 * It makes no random choices, so `seed` is unused; it is kept so every level
 * is created the same way.
 */
export function createMediumBot(_seed: number): Bot {
  let tracker = createCardTracker();
  return {
    observe(event: GameEvent): void {
      tracker = trackEvent(tracker, event);
    },
    chooseAction(view: PlayerView, legal: readonly Action[]): Action {
      switch (view.phase) {
        case "auction":
          return chooseAuctionAction(view, legal);
        case "frisch":
          return chooseFrischAction(view, legal);
        case "declaration":
          return chooseDeclareAction(view, legal);
        case "play":
          return playOf(legal, chooseMediumCard(view, tracker, legalPlays(legal)), view, BOT);
        case "gameOver":
          throw noLegalAction(view, BOT);
      }
    },
  };
}

/**
 * Sorts each legal card into a sure win (it wins the trick so far and no one
 * still to play can beat it), a sure loss (it already does not win) or a
 * maybe (it wins so far, but someone still to play might beat it), then:
 *
 * - Still needs tricks: cash its cheapest sure win. Otherwise, when leading,
 *   lead low from its longest side suit; when following, duck (play low) if
 *   its masters already cover what it still needs, else try its cheapest
 *   maybe.
 * - Has its contract (or declared zero): shed its highest sure loss. When
 *   leading, lead the card most likely to lose. When every card wins so far,
 *   play its lowest maybe, hoping to be beaten, else its highest card.
 */
export function chooseMediumCard(
  view: PlayView,
  tracker: CardTracker,
  legal: readonly Card[],
): Card | undefined {
  const trump = view.contract.bid.strain;
  const leading = view.trick.cards.length === 0;
  const needed = view.declarations[view.player] - view.tricksWon[view.player];

  const sureWins: Card[] = [];
  const sureLosses: Card[] = [];
  const maybes: Card[] = [];
  for (const card of legal) {
    if (!winsSoFar(view, card)) {
      sureLosses.push(card);
    } else if (canBeBeaten(view, tracker, card)) {
      maybes.push(card);
    } else {
      sureWins.push(card);
    }
  }

  if (needed > 0) {
    if (sureWins.length > 0) {
      return lowest(sureWins, trump);
    }
    if (leading) {
      return lowestOfLongestSideSuit(view.hand, legal, trump);
    }
    if (maybes.length > 0 && countMasters(view, tracker) < needed) {
      return lowest(maybes, trump);
    }
    return lowest(sureLosses.length > 0 ? sureLosses : legal, trump);
  }

  if (sureLosses.length > 0) {
    return highest(sureLosses);
  }
  if (leading) {
    return likeliestLoser(view, tracker, legal);
  }
  return maybes.length > 0 ? lowest(maybes, trump) : highest(legal);
}

/**
 * Whether a player still to play this trick might beat `card`, assuming
 * `card` is winning it so far. A threat is an unseen card that beats it:
 * a higher card of its suit, held by someone not known to be out of that
 * suit, or (when `card` is not a trump) a trump held by someone known to be
 * out of the suit led, so free to ruff. A player not known to be out of the
 * suit led is assumed to follow it.
 */
export function canBeBeaten(view: PlayView, tracker: CardTracker, card: Card): boolean {
  const [lead] = view.trick.cards;
  return beatenBy(view, tracker, card, suitOf(lead ?? card), playersStillToPlay(view));
}

/**
 * How many cards in hand are masters: led now, nobody could beat them.
 * The bot's count of sure winners still to come.
 */
export function countMasters(view: PlayView, tracker: CardTracker): number {
  return handToCards(view.hand).filter(
    (card) => !beatenBy(view, tracker, card, suitOf(card), otherPlayers(view.player)),
  ).length;
}

function beatenBy(
  view: PlayView,
  tracker: CardTracker,
  card: Card,
  led: Suit,
  later: readonly Player[],
): boolean {
  const trump = view.contract.bid.strain;
  const known = knownCards(tracker, view);
  // Can `player` play `threat` to a trick led in `led`?
  const canPlay = (player: Player, threat: Card) =>
    suitOf(threat) === led
      ? !isVoid(tracker, player, led)
      : isVoid(tracker, player, led) && !isVoid(tracker, player, suitOf(threat));

  return handToCards(unseenCards(tracker, view)).some((threat) => {
    const higherInSuit = suitOf(threat) === suitOf(card) && rankOf(threat) > rankOf(card);
    const ruff = isTrump(threat, trump) && !isTrump(card, trump);
    if (!higherInSuit && !ruff) {
      return false;
    }
    // A card passed to a known player can only come from that player.
    const knownHolder = PLAYERS.find((p) => hasCard(known[p], threat));
    const holders = knownHolder === undefined ? later : later.filter((p) => p === knownHolder);
    return holders.some((p) => canPlay(p, threat));
  });
}

/**
 * The lead most likely to lose: the card with the most unseen higher cards
 * of its suit that someone else could hold. Side suits before trumps, then
 * the lower card.
 */
function likeliestLoser(
  view: PlayView,
  tracker: CardTracker,
  legal: readonly Card[],
): Card | undefined {
  const trump = view.contract.bid.strain;
  const unseen = handToCards(unseenCards(tracker, view));
  const others = otherPlayers(view.player);
  const cover = (card: Card) =>
    unseen.filter(
      (threat) =>
        suitOf(threat) === suitOf(card) &&
        rankOf(threat) > rankOf(card) &&
        others.some((p) => !isVoid(tracker, p, suitOf(card))),
    ).length;
  const key = (card: Card) =>
    cover(card) * 1000 - (isTrump(card, trump) ? 100 : 0) - rankOf(card) * 4 - suitOf(card);
  return pickBy(legal, (a, b) => key(a) > key(b));
}

/** The players who have not yet played to the current trick, in play order after this player. */
function playersStillToPlay(view: PlayView): Player[] {
  const remaining = PLAYER_COUNT - 1 - view.trick.cards.length;
  return Array.from({ length: remaining }, (_, i) => seatAfter(view.player, i + 1));
}

function otherPlayers(player: Player): Player[] {
  return PLAYERS.filter((p) => p !== player);
}
