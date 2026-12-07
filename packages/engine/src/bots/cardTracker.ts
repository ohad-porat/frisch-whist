import { type Suit, suitOf } from "../cards.js";
import type { GameEvent } from "../events.js";
import { receiverFrom } from "../frisch.js";
import {
  EMPTY_HAND,
  FULL_DECK,
  type Hand,
  addCard,
  countInSuit,
  handFromCards,
  handWithout,
} from "../hand.js";
import { type PerPlayer, type Player, perPlayer } from "../seating.js";
import type { PlayerView } from "../view.js";

/**
 * Card tracking for bots: what has been played this deal, by whom, and who
 * is known to be out of a suit.
 *
 * `PlayerView` has no trick history, so the tracker is built from the event
 * stream (`Bot.observe`). Events are public, so the tracker itself holds only
 * public information and is the same for every player. The bot's private
 * knowledge (its own hand, the cards it passed in a frisch) comes in only
 * through its own `PlayerView`, which the queries below take as an argument.
 *
 * Like the engine, it is functional: `trackEvent` returns a new tracker.
 */
export interface CardTracker {
  /** The cards each player has played this deal, the current trick included. */
  readonly playedBy: PerPlayer<Hand>;
  /** Per player, a bitmask of the suits they are known to be out of (bit `suit`). */
  readonly voids: PerPlayer<number>;
  /** The suit led in the current trick, or null between tricks. */
  readonly ledSuit: Suit | null;
}

export function createCardTracker(): CardTracker {
  return {
    playedBy: perPlayer(() => EMPTY_HAND),
    voids: perPlayer(() => 0),
    ledSuit: null,
  };
}

/**
 * The tracker after `event`. A new deal (including a redeal) starts over;
 * a played card is recorded, and a player who does not follow the suit led
 * is out of that suit for the rest of the deal.
 */
export function trackEvent(tracker: CardTracker, event: GameEvent): CardTracker {
  switch (event.type) {
    case "dealt":
      return createCardTracker();
    case "cardPlayed": {
      const suit = suitOf(event.card);
      const ledSuit = tracker.ledSuit ?? suit;
      const { player } = event;
      return {
        playedBy: perPlayer((p) =>
          p === player ? addCard(tracker.playedBy[p], event.card) : tracker.playedBy[p],
        ),
        voids: perPlayer((p) =>
          p === player && suit !== ledSuit ? tracker.voids[p] | (1 << ledSuit) : tracker.voids[p],
        ),
        ledSuit,
      };
    }
    case "trickWon":
      return { ...tracker, ledSuit: null };
    default:
      return tracker;
  }
}

/** Every card played this deal. */
export function playedCards(tracker: CardTracker): Hand {
  return tracker.playedBy.reduce((all, cards) => all + cards, EMPTY_HAND);
}

/** Whether `player` is known to hold no cards of `suit`. */
export function isVoid(tracker: CardTracker, player: Player, suit: Suit): boolean {
  return (tracker.voids[player] & (1 << suit)) !== 0;
}

/** The cards the viewing player has not seen: exactly the cards in the other players' hands. */
export function unseenCards(tracker: CardTracker, view: PlayerView): Hand {
  return handWithout(handWithout(FULL_DECK, view.hand), playedCards(tracker));
}

/** How many cards of `suit` are in the other players' hands. */
export function unseenInSuit(tracker: CardTracker, view: PlayerView, suit: Suit): number {
  return countInSuit(unseenCards(tracker, view), suit);
}

/**
 * The cards the viewing player knows another player holds: those it passed
 * in the deal's last frisch, until they are played. Cards passed in an
 * earlier frisch may have been passed on since, so they are not known.
 */
export function knownCards(tracker: CardTracker, view: PlayerView): PerPlayer<Hand> {
  const last = view.frisches.at(-1);
  if (last === undefined) {
    return perPlayer(() => EMPTY_HAND);
  }
  const receiver = receiverFrom(view.player, last.direction);
  const stillHeld = handWithout(handFromCards(last.passed), playedCards(tracker));
  return perPlayer((p) => (p === receiver ? stillHeld : EMPTY_HAND));
}
