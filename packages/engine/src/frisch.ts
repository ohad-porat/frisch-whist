import { type Action, type ActionResult, type FrischAction, illegal } from "./actions.js";
import { minimumBidTricks } from "./bid.js";
import { type Card, isCard } from "./cards.js";
import type { FrischPassDirection, GameEvent } from "./events.js";
import { addCard, handToCards, hasCard, removeCard } from "./hand.js";
import { baseOf, frischDirection, openingBidder } from "./round.js";
import {
  type PerPlayer,
  type Player,
  perPlayer,
  playerAcross,
  playerToLeft,
  playerToRight,
} from "./seating.js";
import type { AuctionState, FrischRecord, FrischState } from "./state.js";

/**
 * The frisch (RULES.md §2).
 *
 * Every player picks exactly 3 cards, in any order and without seeing what
 * they will receive. Once all four have chosen, everyone passes at the same
 * time in the frisch's direction, and the auction restarts with the minimum
 * bid raised (unless the house rule is off).
 */

export const FRISCH_CARD_COUNT = 3;

/** Every way to choose 3 cards from the player's hand, each sorted ascending. */
export function getFrischActions(state: FrischState, player: Player): Action[] {
  const cards = handToCards(state.hands[player]);
  const actions: Action[] = [];
  cards.forEach((first, i) => {
    cards.slice(i + 1).forEach((second, j) => {
      for (const third of cards.slice(i + j + 2)) {
        actions.push({ type: "frisch", player, cards: [first, second, third] });
      }
    });
  });
  return actions;
}

/** Records a player's choice; when it is the last one, passes all cards and restarts the auction. */
export function applyFrischAction(state: FrischState, action: FrischAction): ActionResult {
  // Read loosely: the cards may arrive as untrusted JSON.
  const cards: unknown = action.cards;
  if (
    !Array.isArray(cards) ||
    cards.length !== FRISCH_CARD_COUNT ||
    !cards.every((card) => typeof card === "number" && isCard(card)) ||
    new Set(cards).size !== FRISCH_CARD_COUNT
  ) {
    return illegal("INVALID_FRISCH_CARDS", { cards });
  }
  const chosen: Card[] = [...cards].sort((a, b) => a - b);
  const missing = chosen.filter((card) => !hasCard(state.hands[action.player], card));
  if (missing.length > 0) {
    return illegal("CARD_NOT_IN_HAND", { cards: missing });
  }

  const selections = perPlayer((p) => (p === action.player ? chosen : state.selections[p]));
  const events: GameEvent[] = [{ type: "frischSelected", player: action.player }];
  const complete = allChosen(selections);
  if (complete === null) {
    return { ok: true, state: { ...state, selections }, events };
  }
  return passCards(state, complete, events);
}

/** Swaps the chosen cards in one step and reopens the auction. */
function passCards(
  state: FrischState,
  passed: PerPlayer<readonly Card[]>,
  events: GameEvent[],
): ActionResult {
  const { rules } = state.config;
  const direction = frischDirection(rules, state.frischCount);
  const hands = perPlayer((player) => {
    const given = passed[player].reduce(removeCard, state.hands[player]);
    return passed[giverTo(player, direction)].reduce(addCard, given);
  });
  const record: FrischRecord = { direction, passed };
  const next: AuctionState = {
    ...baseOf(state),
    hands,
    frisches: [...state.frisches, record],
    phase: "auction",
    frischCount: state.frischCount,
    toAct: openingBidder(rules, state.dealer),
    highestBid: null,
    passed: perPlayer(() => false),
  };
  const minimumBid = minimumBidTricks(rules, state.frischCount);
  return {
    ok: true,
    state: next,
    events: [...events, { type: "frischCompleted", frischCount: state.frischCount, minimumBid }],
  };
}

/** The player who receives the cards `player` passes in a frisch going `direction`. */
export function receiverFrom(player: Player, direction: FrischPassDirection): Player {
  switch (direction) {
    case "right":
      return playerToRight(player);
    case "across":
      return playerAcross(player);
    case "left":
      return playerToLeft(player);
  }
}

/** The player whose cards `player` receives (the inverse of the pass direction). */
export function giverTo(player: Player, direction: FrischPassDirection): Player {
  switch (direction) {
    case "right":
      return playerToLeft(player);
    case "across":
      return playerAcross(player);
    case "left":
      return playerToRight(player);
  }
}

/** The selections as a complete tuple, or null while anyone is still choosing. */
function allChosen(
  selections: PerPlayer<readonly Card[] | null>,
): PerPlayer<readonly Card[]> | null {
  const [a, b, c, d] = selections;
  return a && b && c && d ? [a, b, c, d] : null;
}
