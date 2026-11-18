import { type Action, type ActionResult, type PlayAction, illegal } from "./actions.js";
import { MAX_TRICKS, type Strain } from "./bid.js";
import { type Card, RANKS_PER_SUIT, isCard, rankOf, suitOf } from "./cards.js";
import { EngineError } from "./errors.js";
import type { GameEvent } from "./events.js";
import { type Hand, handToCards, hasCard, removeCard, suitMask } from "./hand.js";
import { type Player, perPlayer, playerToRight, seatAfter } from "./seating.js";
import type { PlayState, Trick } from "./state.js";

/**
 * Trick play (RULES.md §4).
 *
 * The auction winner leads the first trick; the winner of each trick leads
 * the next. Any card may be led, trump included. Players must follow the
 * suit led if they can; otherwise they may trump or discard anything.
 */

/**
 * The cards a player holding `hand` may play to `trick`, as a hand bitmask:
 * the whole hand when leading or void in the led suit, else the led suit only.
 */
export function legalCards(hand: Hand, trick: Trick): Hand {
  const [lead] = trick.cards;
  if (lead === undefined) {
    return hand;
  }
  const ledSuit = suitOf(lead);
  const inSuit = suitMask(hand, ledSuit);
  return inSuit === 0 ? hand : inSuit * 2 ** (ledSuit * RANKS_PER_SUIT);
}

/**
 * The player who wins a complete trick: the highest trump if any was played,
 * otherwise the highest card of the suit led. `trump` is the contract's
 * strain; with No Trump no suit is trump.
 */
export function trickWinner(trick: Trick, trump: Strain): Player {
  let best = 0;
  trick.cards.forEach((card, index) => {
    const current = trick.cards[best];
    if (current !== undefined && beats(card, current, trump)) {
      best = index;
    }
  });
  return seatAfter(trick.leader, best);
}

/** Whether `card` beats the card currently winning the trick. */
function beats(card: Card, winning: Card, trump: Strain): boolean {
  if (suitOf(card) === suitOf(winning)) {
    return rankOf(card) > rankOf(winning);
  }
  return suitOf(card) === trump;
}

export function getPlayActions(state: PlayState): Action[] {
  const player = state.toAct;
  return handToCards(legalCards(state.hands[player], state.trick)).map((card) => ({
    type: "play",
    player,
    card,
  }));
}

/** Plays a card; completes the trick after the fourth card. */
export function applyPlayAction(state: PlayState, action: PlayAction): ActionResult {
  // Read loosely: the card may arrive as untrusted JSON.
  const card: unknown = action.card;
  if (typeof card !== "number" || !isCard(card)) {
    return illegal("INVALID_CARD", { card });
  }
  const hand = state.hands[action.player];
  if (!hasCard(hand, card)) {
    return illegal("CARD_NOT_IN_HAND", { card });
  }
  if (!hasCard(legalCards(hand, state.trick), card)) {
    const [lead = card] = state.trick.cards;
    return illegal("MUST_FOLLOW_SUIT", { card, ledSuit: suitOf(lead) });
  }

  const hands = perPlayer((p) => (p === action.player ? removeCard(hand, card) : state.hands[p]));
  const trick: Trick = { leader: state.trick.leader, cards: [...state.trick.cards, card] };
  const events: GameEvent[] = [{ type: "cardPlayed", player: action.player, card }];
  if (trick.cards.length < hands.length) {
    return {
      ok: true,
      state: { ...state, hands, trick, toAct: playerToRight(action.player) },
      events,
    };
  }
  return completeTrick({ ...state, hands, trick }, events);
}

/** Awards a full trick to its winner, who leads the next one. */
function completeTrick(state: PlayState, events: GameEvent[]): ActionResult {
  const winner = trickWinner(state.trick, state.contract.bid.strain);
  const tricksWon = perPlayer((p) => state.tricksWon[p] + (p === winner ? 1 : 0));
  const trickNumber = tricksWon.reduce((total, won) => total + won, 0);
  const next: PlayState = {
    ...state,
    tricksWon,
    trick: { leader: winner, cards: [] },
    toAct: winner,
  };
  const allEvents: GameEvent[] = [...events, { type: "trickWon", player: winner, trickNumber }];
  if (trickNumber < MAX_TRICKS) {
    return { ok: true, state: next, events: allEvents };
  }
  return endRound();
}

/** All 13 tricks are played: the round is scored. Scoring lands in E-09. */
function endRound(): never {
  throw new EngineError("NOT_IMPLEMENTED", { phase: "roundEnd" });
}
