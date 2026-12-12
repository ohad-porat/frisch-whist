import type { Action, Card } from "@frisch-whist/engine";

/**
 * Picking a card to play (A-11), as plain data so it is tested without
 * gestures. Decided in the A-09 review:
 *
 * - a first tap raises a card; tapping another moves the choice to it;
 * - a second tap on the raised card plays it;
 * - dragging a card up plays it at once (handled by the hand, which asks
 *   `isPlayable` first);
 * - a tap outside the hand clears the choice.
 *
 * Only playable cards respond. The choice is dropped as soon as the card is
 * no longer playable (the turn passed, the hand changed), see `keepSelection`.
 */

/** The raised card, if any. */
export type Selection = Card | null;

export interface TapResult {
  readonly selection: Selection;
  /** The card to play now, if this tap plays one. */
  readonly play: Card | null;
}

/** The cards the human may play now: those of their legal `play` actions. */
export function playableCards(legal: readonly Action[]): ReadonlySet<Card> {
  const cards = new Set<Card>();
  for (const action of legal) {
    if (action.type === "play") {
      cards.add(action.card);
    }
  }
  return cards;
}

export function tapCard(selection: Selection, card: Card, playable: ReadonlySet<Card>): TapResult {
  if (!playable.has(card)) {
    return { selection, play: null };
  }
  if (selection === card) {
    return { selection: null, play: card };
  }
  return { selection: card, play: null };
}

/** The selection, or null once its card can no longer be played. */
export function keepSelection(selection: Selection, playable: ReadonlySet<Card>): Selection {
  return selection !== null && playable.has(selection) ? selection : null;
}

/**
 * The card under a touch at `x` along the hand row, where card `i` starts at
 * `i * step` and later cards lie on top. Null outside every card.
 */
export function cardIndexAt(
  x: number,
  count: number,
  step: number,
  cardWidth: number,
): number | null {
  if (count === 0 || x < 0 || x >= (count - 1) * step + cardWidth) {
    return null;
  }
  return Math.min(count - 1, Math.floor(x / step));
}
