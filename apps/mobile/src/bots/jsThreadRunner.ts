import { type Bot, createBot } from "@frisch-whist/engine";

import type { BotRunner } from "./botRunner";
import { playoutsUntil } from "./workload";

/**
 * Longest stretch of work before yielding the JS thread back to React and
 * touch handling. `setTimeout(0)` resumes on the next frame, so shorter
 * slices waste much of each frame waiting: 8 ms slices lost about 45% of
 * throughput in A-02, while 16 ms slices matched unsliced search.
 */
export const DEFAULT_SLICE_MS = 16;

/**
 * Hands the JS thread back to the event loop. `setTimeout`, not
 * `setImmediate`: immediates run before React Native returns to the event
 * loop, so they do not let input through (measured in A-02).
 */
function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * Runs bots on the JS thread. Decisions of the rule-based bots are short
 * enough to run in one go; search is cut into slices of `sliceMs` with a
 * yield between them, so input and React updates still get through.
 */
export function createJsThreadRunner(sliceMs = DEFAULT_SLICE_MS): BotRunner {
  let bots = new Map<number, Bot>();
  return {
    kind: "jsThread",
    init(seats) {
      bots = new Map(seats.map((seat) => [seat.player, createBot(seat.level, seat.seed)]));
      return Promise.resolve();
    },
    observe(events) {
      for (const event of events) {
        for (const bot of bots.values()) {
          bot.observe?.(event);
        }
      }
      return Promise.resolve();
    },
    choose(player, view, legal) {
      const bot = bots.get(player);
      if (bot === undefined) {
        return Promise.reject(new Error(`no bot in seat ${String(player)}`));
      }
      return Promise.resolve(bot.chooseAction(view, legal));
    },
    async probeSearch(state, budgetMs) {
      const start = performance.now();
      const end = start + budgetMs;
      let playouts = 0;
      let seed = 1;
      while (performance.now() < end) {
        const sliceEnd = Math.min(end, performance.now() + sliceMs);
        const batch = playoutsUntil(state, seed, sliceEnd, () => performance.now());
        playouts += batch.playouts;
        seed = batch.seed;
        await yieldToEventLoop();
      }
      return { playouts, elapsedMs: performance.now() - start };
    },
    dispose() {
      bots = new Map();
    },
  };
}
