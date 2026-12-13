import {
  type Action,
  type Card,
  FRISCH_CARD_COUNT,
  type FrischPassDirection,
  type Player,
  type PlayerView,
  frischDirection,
  giverTo,
} from "@frisch-whist/engine";

/**
 * Choosing the cards to pass in a frisch (A-13), as plain data so it is
 * tested without gestures. A tap raises a card and a second tap lowers it;
 * up to 3 cards may be raised. Once 3 are raised, a tap on another card does
 * nothing: the player lowers one first, so it is always clear which card
 * left the choice.
 */

/** The raised cards, in the order they were picked. */
export type FrischChoice = readonly Card[];

export const NO_FRISCH_CHOICE: FrischChoice = [];

export function toggleFrischCard(choice: FrischChoice, card: Card): FrischChoice {
  if (choice.includes(card)) {
    return choice.filter((chosen) => chosen !== card);
  }
  return choice.length < FRISCH_CARD_COUNT ? [...choice, card] : choice;
}

/** The choice with any card no longer in `hand` dropped. */
export function keepFrischChoice(choice: FrischChoice, hand: readonly Card[]): FrischChoice {
  return choice.every((card) => hand.includes(card))
    ? choice
    : choice.filter((card) => hand.includes(card));
}

/** The action that passes the chosen cards, or null until exactly 3 are chosen. */
export function frischAction(player: Player, choice: FrischChoice): Action | null {
  if (choice.length !== FRISCH_CARD_COUNT) {
    return null;
  }
  return { type: "frisch", player, cards: [...choice].sort((a, b) => a - b) };
}

/** The frisch under way: its number and where the cards go. Null outside a frisch. */
export interface FrischInfo {
  readonly number: number;
  readonly direction: FrischPassDirection;
}

export function frischInfo(view: PlayerView): FrischInfo | null {
  if (view.phase !== "frisch") {
    return null;
  }
  return {
    number: view.frischCount,
    direction: frischDirection(view.config.rules, view.frischCount),
  };
}

/** The cards the viewer received in the last frisch, and from whom. */
export interface ReceivedCards {
  readonly cards: readonly Card[];
  readonly from: Player;
}

/**
 * What the viewer received in the frisch just played, shown through the
 * auction that follows it. Null in every other phase: the next frisch starts
 * a new choice, and once the auction is won the hand is simply the hand.
 */
export function receivedCards(view: PlayerView): ReceivedCards | null {
  const last = view.frisches.at(-1);
  if (view.phase !== "auction" || last === undefined) {
    return null;
  }
  return { cards: last.received, from: giverTo(view.player, last.direction) };
}
