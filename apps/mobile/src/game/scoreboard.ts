import type { PerPlayer, Player } from "@frisch-whist/engine";

import { TABLE_SIDES, playerAt } from "./table";

/**
 * Plain data for the round summary, game over panel and scoreboard
 * (A-15): which order the players appear in, and the final standings.
 */

/** The viewer first, then right, across and left: the order of the table. */
export function seatOrder(viewer: Player): readonly Player[] {
  return TABLE_SIDES.map((side) => playerAt(side, viewer));
}

export interface Standing {
  readonly player: Player;
  readonly score: number;
  readonly winner: boolean;
}

/**
 * Players from the highest score down. Equal scores keep the table order,
 * so the viewer comes first among players tied with them.
 */
export function standings(
  scores: PerPlayer<number>,
  winners: readonly Player[],
  viewer: Player,
): readonly Standing[] {
  return seatOrder(viewer)
    .map((player) => ({ player, score: scores[player], winner: winners.includes(player) }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Each standing's place, from 1 (A-27): players with equal scores share a
 * place, and the next score down skips the places they took, as in 1, 1, 3.
 */
export function places(sorted: readonly Standing[]): readonly number[] {
  return sorted.map(
    (standing) => 1 + sorted.filter((other) => other.score > standing.score).length,
  );
}
