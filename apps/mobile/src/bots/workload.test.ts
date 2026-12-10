import { getLegalActions, getPlayerView } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { createSituation, playoutsUntil } from "./workload";

describe("createSituation", () => {
  it("stops in the play phase once the requested tricks are done", () => {
    const { state } = createSituation(7, 4);
    if (state.phase !== "play") {
      throw new Error(`expected the play phase, got ${state.phase}`);
    }
    expect(state.tricksWon.reduce((total, tricks) => total + tricks, 0)).toBe(4);
  });

  it("returns what the acting player's bot would receive", () => {
    const situation = createSituation(7);
    expect(situation.view).toEqual(getPlayerView(situation.state, situation.player));
    expect(situation.legal).toEqual(getLegalActions(situation.state, situation.player));
    expect(situation.events.length).toBeGreaterThan(0);
  });

  it("is deterministic per seed", () => {
    expect(createSituation(11)).toEqual(createSituation(11));
  });
});

describe("playoutsUntil", () => {
  /** A clock that advances by one on every reading. */
  function steppingClock(): () => number {
    let time = 0;
    return () => time++;
  }

  it("checks the clock once per playout and stops at the deadline", () => {
    const { state } = createSituation(7);
    const batch = playoutsUntil(state, 1, 5, steppingClock());
    expect(batch.playouts).toBe(5);
  });

  it("runs no playout when the deadline has passed", () => {
    const { state } = createSituation(7);
    expect(playoutsUntil(state, 1, 0, steppingClock())).toEqual({ playouts: 0, seed: 1 });
  });

  it("is deterministic per seed and leaves the start state unchanged", () => {
    const { state } = createSituation(7);
    const before = structuredClone(state);
    const first = playoutsUntil(state, 3, 20, steppingClock());
    const second = playoutsUntil(state, 3, 20, steppingClock());
    expect(first).toEqual(second);
    expect(state).toEqual(before);
  });
});
