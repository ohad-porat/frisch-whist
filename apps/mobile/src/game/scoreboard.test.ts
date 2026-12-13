import { describe, expect, it } from "vitest";

import { seatOrder, standings } from "./scoreboard";

describe("seatOrder", () => {
  it("starts with the viewer and goes to the right", () => {
    expect(seatOrder(0)).toEqual([0, 1, 2, 3]);
    expect(seatOrder(2)).toEqual([2, 3, 0, 1]);
  });
});

describe("standings", () => {
  it("sorts from the highest score down and marks the winners", () => {
    expect(standings([10, 40, -20, 5], [1], 0)).toEqual([
      { player: 1, score: 40, winner: true },
      { player: 0, score: 10, winner: false },
      { player: 3, score: 5, winner: false },
      { player: 2, score: -20, winner: false },
    ]);
  });

  it("lists tied winners in table order, the viewer first", () => {
    const result = standings([60, 30, 60, 10], [0, 2], 2);
    expect(result.map((standing) => standing.player)).toEqual([2, 0, 1, 3]);
    expect(result.filter((standing) => standing.winner)).toHaveLength(2);
  });
});
