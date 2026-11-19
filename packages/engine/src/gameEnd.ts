import type { EndCondition } from "./config.js";
import { PLAYERS, type PerPlayer, type Player } from "./seating.js";

/**
 * End of game (RULES.md §7). Checked after every counted round: the game ends
 * after the chosen number of rounds, or at the end of the round in which at
 * least one player reaches the target score.
 */

export function isGameOver(
  end: EndCondition,
  roundsPlayed: number,
  scores: PerPlayer<number>,
): boolean {
  switch (end.type) {
    case "rounds":
      return roundsPlayed >= end.rounds;
    case "targetScore":
      return scores.some((score) => score >= end.target);
  }
}

/** Every player sharing the highest score, in seat order. */
export function winnersOf(scores: PerPlayer<number>): Player[] {
  const best = Math.max(...scores);
  return PLAYERS.filter((player) => scores[player] === best);
}
