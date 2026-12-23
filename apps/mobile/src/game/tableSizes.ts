/**
 * Sizes on the game table (A-10) for a screen of a given width, in points.
 * Pure, so every screen size is tested without a device: the table fills
 * a small phone and stops growing on a tablet.
 */

/** Most cards in a hand. */
export const FULL_HAND = 13;

/** Least of each hand card that stays visible under the next: its corner. */
const MIN_HAND_VISIBLE = 0.42;
/** Most of each hand card shown on wide screens, so the hand stays a fan. */
const MAX_HAND_VISIBLE = 0.7;
const MAX_HAND_CARD = 100;

const TRICK_CARD_SHARE = 0.17;
const MIN_TRICK_CARD = 56;
const MAX_TRICK_CARD = 96;

const SIDE_PANEL_SHARE = 0.28;
const MIN_SIDE_PANEL = 100;
const MAX_SIDE_PANEL = 150;

/**
 * The full layout needs about 700 points at its tallest, the bid sheet with
 * a line of received cards. Shorter tables use the compact one.
 */
const FULL_LAYOUT_HEIGHT = 705;

/**
 * Whether a table of this height, between the header and the system's
 * navigation bar, is too short for the full layout: 16:9 phones, and some
 * longer ones with a three-button navigation bar.
 */
export function isCompactTable(height: number): boolean {
  return height < FULL_LAYOUT_HEIGHT;
}

export interface TableSizes {
  /** Width of each card in the viewer's hand. */
  readonly handCardWidth: number;
  /** Distance between the left edges of neighbouring hand cards. */
  readonly handStep: number;
  readonly trickCardWidth: number;
  /** Width of the left and right seat panels. */
  readonly sidePanelWidth: number;
  /** Width of the card back that shows an opponent's card count. */
  readonly seatBackWidth: number;
}

/** `width` is the width the table may use, inside the screen's padding. */
export function tableSizes(width: number): TableSizes {
  const handCardWidth = Math.min(
    MAX_HAND_CARD,
    Math.floor(width / (1 + (FULL_HAND - 1) * MIN_HAND_VISIBLE)),
  );
  const handStep = Math.min(
    handCardWidth * MAX_HAND_VISIBLE,
    (width - handCardWidth) / (FULL_HAND - 1),
  );
  const sidePanelWidth = clamp(
    Math.round(width * SIDE_PANEL_SHARE),
    MIN_SIDE_PANEL,
    MAX_SIDE_PANEL,
  );
  return {
    handCardWidth,
    handStep: Math.floor(handStep * 10) / 10,
    trickCardWidth: clamp(Math.round(width * TRICK_CARD_SHARE), MIN_TRICK_CARD, MAX_TRICK_CARD),
    sidePanelWidth,
    seatBackWidth: Math.round(sidePanelWidth * 0.3),
  };
}

/** Total width of a hand of `count` cards. */
export function handWidth(sizes: TableSizes, count: number): number {
  return count === 0 ? 0 : sizes.handCardWidth + (count - 1) * sizes.handStep;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
