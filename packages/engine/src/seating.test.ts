import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  PLAYERS,
  type Player,
  isPlayer,
  nextPlayer,
  perPlayer,
  playerAcross,
  playerToLeft,
  playerToRight,
  seatAfter,
} from "./seating.js";

const anyPlayer = fc.constantFrom<Player>(...PLAYERS);

describe("seating", () => {
  it("passes to the right, which is the next seat number", () => {
    expect(PLAYERS.map(playerToRight)).toEqual([1, 2, 3, 0]);
    expect(nextPlayer).toBe(playerToRight);
  });

  it("finds the players across and to the left", () => {
    expect(PLAYERS.map(playerAcross)).toEqual([2, 3, 0, 1]);
    expect(PLAYERS.map(playerToLeft)).toEqual([3, 0, 1, 2]);
  });

  it("goes all the way round in four steps", () => {
    fc.assert(
      fc.property(anyPlayer, (player) => {
        expect(playerToRight(playerToRight(playerToRight(playerToRight(player))))).toBe(player);
        expect(playerToLeft(playerToRight(player))).toBe(player);
        expect(playerAcross(playerAcross(player))).toBe(player);
      }),
    );
  });

  it("handles any step count, including negative", () => {
    fc.assert(
      fc.property(anyPlayer, fc.integer({ min: -1000, max: 1000 }), (player, steps) => {
        const seat = seatAfter(player, steps);
        expect(isPlayer(seat)).toBe(true);
        expect(seatAfter(seat, -steps)).toBe(player);
      }),
    );
  });

  it.each([0, 1, 2, 3])("accepts seat %d", (value) => {
    expect(isPlayer(value)).toBe(true);
  });

  it.each([-1, 4, 1.5, "0", null, undefined])("rejects %j as a seat", (value) => {
    expect(isPlayer(value)).toBe(false);
  });

  it("builds per-player tuples in seat order", () => {
    expect(perPlayer((player) => player * 10)).toEqual([0, 10, 20, 30]);
  });
});
