import { PLAYERS, createBot } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import type { SeatSetup } from "./botRunner";
import { createJsThreadRunner } from "./jsThreadRunner";
import { createSituation } from "./workload";

const SEATS: readonly SeatSetup[] = PLAYERS.map((player) => ({
  player,
  level: "medium",
  seed: 100 + player,
}));

describe("createJsThreadRunner", () => {
  it("decides exactly as the engine bot fed the same events", async () => {
    const situation = createSituation(7);
    const runner = createJsThreadRunner();
    await runner.init(SEATS);
    await runner.observe(situation.events);
    const action = await runner.choose(situation.player, situation.view, situation.legal);

    const seat = SEATS.find((setup) => setup.player === situation.player);
    if (seat === undefined) {
      throw new Error("no seat for the acting player");
    }
    const bot = createBot(seat.level, seat.seed);
    for (const event of situation.events) {
      bot.observe?.(event);
    }
    expect(action).toEqual(bot.chooseAction(situation.view, situation.legal));
    expect(situation.legal).toContainEqual(action);
  });

  it("rejects a decision for an empty seat", async () => {
    const situation = createSituation(7);
    const runner = createJsThreadRunner();
    await runner.init([]);
    await expect(
      runner.choose(situation.player, situation.view, situation.legal),
    ).rejects.toThrow();
  });

  it("forgets its bots on dispose", async () => {
    const situation = createSituation(7);
    const runner = createJsThreadRunner();
    await runner.init(SEATS);
    runner.dispose();
    await expect(
      runner.choose(situation.player, situation.view, situation.legal),
    ).rejects.toThrow();
  });

  it("searches for the budget and lets timers run between slices", async () => {
    const { state } = createSituation(7);
    const runner = createJsThreadRunner(5);
    const start = performance.now();
    let timerFiredAt: number | null = null;
    setTimeout(() => {
      timerFiredAt = performance.now() - start;
    }, 0);

    const probe = await runner.probeSearch(state, 100);

    expect(probe.playouts).toBeGreaterThan(0);
    expect(probe.elapsedMs).toBeGreaterThanOrEqual(100);
    expect(timerFiredAt).not.toBeNull();
    expect(timerFiredAt).toBeLessThan(50);
  });

  it("without slicing, holds timers until the search ends", async () => {
    const { state } = createSituation(7);
    const runner = createJsThreadRunner(Number.POSITIVE_INFINITY);
    const start = performance.now();
    let timerFiredAt: number | null = null;
    setTimeout(() => {
      timerFiredAt = performance.now() - start;
    }, 0);

    await runner.probeSearch(state, 60);

    expect(timerFiredAt).toBeGreaterThanOrEqual(60);
  });
});
