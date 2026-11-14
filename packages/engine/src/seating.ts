/**
 * Seats and turn order.
 *
 * Players sit in seats 0–3. Turns, the dealer role and (by default) frisch
 * cards all pass to the right, which is the next seat number:
 * the player to the right of `p` is `(p + 1) % 4`.
 */

export type Player = 0 | 1 | 2 | 3;

export const PLAYER_COUNT = 4;

/** All seats in order. */
export const PLAYERS: readonly Player[] = [0, 1, 2, 3];

/** One value per player, indexed by seat. */
export type PerPlayer<T> = readonly [T, T, T, T];

export function isPlayer(value: unknown): value is Player {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

/** The seat `steps` places to the right of `player` (negative steps go left). */
export function seatAfter(player: Player, steps: number): Player {
  return ((((player + steps) % PLAYER_COUNT) + PLAYER_COUNT) % PLAYER_COUNT) as Player;
}

export function playerToRight(player: Player): Player {
  return seatAfter(player, 1);
}

export function playerAcross(player: Player): Player {
  return seatAfter(player, 2);
}

export function playerToLeft(player: Player): Player {
  return seatAfter(player, -1);
}

/** The next player in turn order. Turns always pass to the right. */
export const nextPlayer = playerToRight;

/** Builds a per-player tuple by calling `fn` for each seat. */
export function perPlayer<T>(fn: (player: Player) => T): PerPlayer<T> {
  return [fn(0), fn(1), fn(2), fn(3)];
}
