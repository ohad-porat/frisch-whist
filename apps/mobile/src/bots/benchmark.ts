import type { BotRunner, SeatSetup } from "./botRunner";
import type { Situation } from "./workload";

/**
 * Measurements for choosing where bots run (A-02). No React: the bench
 * screen only displays what these return.
 */

export interface RunnerReport {
  readonly label: string;
  /** Time to send every event so far to the four bots. */
  readonly observeMs: number;
  /** Median round trip of one Medium-bot decision, including any transfer. */
  readonly chooseMedianMs: number;
  /** Playouts finished within the search budget. */
  readonly playouts: number;
  readonly budgetMs: number;
  /** How far past the budget the result arrived. */
  readonly overshootMs: number;
  /** Longest gap between JS-thread timer ticks during the search: how long input would wait. */
  readonly maxJsStallMs: number;
}

export interface PayloadSizes {
  /** JSON length of the `PlayerView` plus legal actions sent for one decision. */
  readonly decisionChars: number;
  /** JSON length of the events sent before that decision. */
  readonly eventsChars: number;
  readonly eventCount: number;
}

const CHOOSE_REPEATS = 21;
const TICK_MS = 16;

const MEDIUM_SEATS: readonly SeatSetup[] = [0, 1, 2, 3].map((player) => ({
  player: player as SeatSetup["player"],
  level: "medium",
  seed: 100 + player,
}));

export function payloadSizes(situation: Situation): PayloadSizes {
  return {
    decisionChars: JSON.stringify({ view: situation.view, legal: situation.legal }).length,
    eventsChars: JSON.stringify(situation.events).length,
    eventCount: situation.events.length,
  };
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/** Records the longest gap between ticks of a JS-thread timer until stopped. */
function startStallMonitor(): () => number {
  let last = performance.now();
  let maxGap = 0;
  const id = setInterval(() => {
    const now = performance.now();
    maxGap = Math.max(maxGap, now - last);
    last = now;
  }, TICK_MS);
  return () => {
    clearInterval(id);
    return Math.max(maxGap, performance.now() - last);
  };
}

/** Longest JS-thread timer gap over `durationMs` with no bot work: the floor for `maxJsStallMs`. */
export async function measureIdleStall(durationMs: number): Promise<number> {
  const stopMonitor = startStallMonitor();
  await new Promise((resolve) => {
    setTimeout(resolve, durationMs);
  });
  return stopMonitor();
}

export async function measureRunner(
  label: string,
  runner: BotRunner,
  situation: Situation,
  budgetMs: number,
): Promise<RunnerReport> {
  await runner.init(MEDIUM_SEATS);

  const observeStart = performance.now();
  await runner.observe(situation.events);
  const observeMs = performance.now() - observeStart;

  const chooseTimes: number[] = [];
  for (let i = 0; i < CHOOSE_REPEATS; i += 1) {
    const start = performance.now();
    await runner.choose(situation.player, situation.view, situation.legal);
    chooseTimes.push(performance.now() - start);
  }

  const stopMonitor = startStallMonitor();
  const probe = await runner.probeSearch(situation.state, budgetMs);
  const maxJsStallMs = stopMonitor();

  return {
    label,
    observeMs,
    chooseMedianMs: median(chooseTimes),
    playouts: probe.playouts,
    budgetMs,
    overshootMs: probe.elapsedMs - budgetMs,
    maxJsStallMs,
  };
}
