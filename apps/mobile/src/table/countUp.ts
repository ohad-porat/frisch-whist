/**
 * A number counting from one value to another (A-20), such as a seat's
 * score at the end of a round. Plain functions, so they are tested without
 * a screen; `useCountUp` drives them frame by frame.
 */

/** The value shown at `progress` (0 to 1): eases out, so it slows as it lands. */
export function countValue(from: number, to: number, progress: number): number {
  const clamped = Math.min(1, Math.max(0, progress));
  const eased = 1 - (1 - clamped) ** 3;
  return Math.round(from + (to - from) * eased);
}
