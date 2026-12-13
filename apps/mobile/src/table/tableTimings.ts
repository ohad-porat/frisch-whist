import { FULL_HAND } from "../game/tableSizes";
import type { AnimatedEvent } from "../game/tableFeed";

/**
 * How long the table's animations take (A-11, A-20), in milliseconds: one
 * place for every motion on the table, so they keep one pace. Scaled by the
 * animation speed setting. With the system's reduce-motion setting on,
 * nothing moves, but a won trick still stays on the table for a moment, so
 * its cards can be read before they go. The easing is in `motion.ts`.
 */
export interface TableTimings {
  /** A played card flying to the trick. */
  readonly flightMs: number;
  /** A won trick staying in place before it is collected. */
  readonly trickPauseMs: number;
  /** A won trick sliding to its winner. */
  readonly collectMs: number;
  /** One card of a deal coming into the hand. */
  readonly dealCardMs: number;
  /** Between one dealt card and the next. */
  readonly dealStaggerMs: number;
  /** Frisch cards passing to the next player. */
  readonly frischMs: number;
  /** A panel coming into or leaving the middle row. */
  readonly panelMs: number;
  /** Text and highlights fading in or out: calls, the turn, received cards. */
  readonly fadeMs: number;
  /** A seat's score counting to its new total at the end of a round. */
  readonly scoreCountMs: number;
  /** Between one row of the round summary and the next. */
  readonly rowStaggerMs: number;
}

const BASE: TableTimings = {
  flightMs: 260,
  trickPauseMs: 650,
  collectMs: 300,
  dealCardMs: 200,
  dealStaggerMs: 35,
  frischMs: 500,
  panelMs: 220,
  fadeMs: 180,
  scoreCountMs: 700,
  rowStaggerMs: 70,
};

export function tableTimings(durationFactor: number, reduceMotion: boolean): TableTimings {
  const scale = (ms: number) => Math.round(ms * durationFactor);
  const motion = (ms: number) => (reduceMotion ? 0 : scale(ms));
  return {
    flightMs: motion(BASE.flightMs),
    trickPauseMs: scale(BASE.trickPauseMs),
    collectMs: motion(BASE.collectMs),
    dealCardMs: motion(BASE.dealCardMs),
    dealStaggerMs: motion(BASE.dealStaggerMs),
    frischMs: motion(BASE.frischMs),
    panelMs: motion(BASE.panelMs),
    fadeMs: motion(BASE.fadeMs),
    scoreCountMs: motion(BASE.scoreCountMs),
    rowStaggerMs: motion(BASE.rowStaggerMs),
  };
}

/** How long the table shows `event` before the game goes on. */
export function animationDuration(event: AnimatedEvent, timings: TableTimings): number {
  switch (event.type) {
    case "dealt":
      return timings.dealCardMs + (FULL_HAND - 1) * timings.dealStaggerMs;
    case "cardPlayed":
      return timings.flightMs;
    case "trickWon":
      return timings.trickPauseMs + timings.collectMs;
    case "frischCompleted":
      return timings.frischMs;
  }
}
