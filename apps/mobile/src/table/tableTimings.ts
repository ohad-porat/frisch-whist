import { FULL_HAND } from "../game/tableSizes";
import type { AnimatedEvent } from "../game/tableFeed";

/**
 * How long the table's animations take (A-11), in milliseconds. Scaled by
 * the animation speed setting. With the system's reduce-motion setting on,
 * nothing moves, but a won trick still stays on the table for a moment, so
 * its cards can be read before they go.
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
}

const BASE: TableTimings = {
  flightMs: 260,
  trickPauseMs: 650,
  collectMs: 300,
  dealCardMs: 200,
  dealStaggerMs: 35,
};

export function tableTimings(durationFactor: number, reduceMotion: boolean): TableTimings {
  const scale = (ms: number) => Math.round(ms * durationFactor);
  return {
    flightMs: reduceMotion ? 0 : scale(BASE.flightMs),
    trickPauseMs: scale(BASE.trickPauseMs),
    collectMs: reduceMotion ? 0 : scale(BASE.collectMs),
    dealCardMs: reduceMotion ? 0 : scale(BASE.dealCardMs),
    dealStaggerMs: reduceMotion ? 0 : scale(BASE.dealStaggerMs),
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
  }
}
