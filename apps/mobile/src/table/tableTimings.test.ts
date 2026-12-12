import { describe, expect, it } from "vitest";

import { animationDuration, tableTimings } from "./tableTimings";

describe("tableTimings", () => {
  it("scales every duration with the animation speed", () => {
    const normal = tableTimings(1, false);
    const slow = tableTimings(1.5, false);
    expect(slow.flightMs).toBe(Math.round(normal.flightMs * 1.5));
    expect(slow.trickPauseMs).toBe(Math.round(normal.trickPauseMs * 1.5));
  });

  it("drops all motion but keeps the pause on a won trick when motion is reduced", () => {
    const reduced = tableTimings(1, true);
    expect(reduced).toEqual({
      flightMs: 0,
      trickPauseMs: tableTimings(1, false).trickPauseMs,
      collectMs: 0,
      dealCardMs: 0,
      dealStaggerMs: 0,
    });
  });
});

describe("animationDuration", () => {
  const timings = tableTimings(1, false);

  it("lasts for the whole effect of each event", () => {
    expect(animationDuration({ type: "cardPlayed", player: 1, card: 0 }, timings)).toBe(
      timings.flightMs,
    );
    expect(animationDuration({ type: "trickWon", player: 1, trickNumber: 1 }, timings)).toBe(
      timings.trickPauseMs + timings.collectMs,
    );
    expect(animationDuration({ type: "dealt", dealer: 0, redeal: false }, timings)).toBe(
      timings.dealCardMs + 12 * timings.dealStaggerMs,
    );
  });

  it("is instant for cards and deals when motion is reduced", () => {
    const reduced = tableTimings(1, true);
    expect(animationDuration({ type: "cardPlayed", player: 1, card: 0 }, reduced)).toBe(0);
    expect(animationDuration({ type: "dealt", dealer: 0, redeal: false }, reduced)).toBe(0);
  });
});
