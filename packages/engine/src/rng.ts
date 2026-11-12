import { EngineError } from "./errors.js";

/**
 * Seeded, deterministic random number generator.
 *
 * The RNG is pure: its whole state is one unsigned 32-bit integer that lives
 * inside the game state, and every call returns the drawn value together with
 * the next state. Nothing is mutated, so `applyAction` stays pure, cloning
 * state stays cheap, and a game replays exactly from its seed + action log.
 *
 * Algorithm: mulberry32. Tiny, fast and statistically good enough for
 * shuffling cards; a game draws only a few hundred values, so the 2^32 period
 * is not a concern. Changing the algorithm changes every deal and breaks old
 * replays — the golden test in `rng.test.ts` guards against that.
 */
export type RngState = number;

/** A drawn value together with the RNG state to use next. */
export interface Draw<T> {
  readonly value: T;
  readonly rng: RngState;
}

const UINT32_RANGE = 2 ** 32;

/**
 * Creates the initial RNG state from a seed (any safe integer).
 * The seed is hashed so that nearby seeds (1, 2, 3…) give unrelated sequences.
 */
export function createRng(seed: number): RngState {
  if (!Number.isSafeInteger(seed)) {
    throw new EngineError("INVALID_SEED", { seed });
  }
  const low = seed >>> 0;
  const high = Math.floor(seed / UINT32_RANGE) >>> 0;
  return fmix32(low ^ fmix32(high + 0x9e3779b9));
}

/** Draws a uniformly distributed unsigned 32-bit integer. */
export function nextUint32(rng: RngState): Draw<number> {
  const next = (rng + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: (t ^ (t >>> 14)) >>> 0, rng: next };
}

/**
 * Draws a uniformly distributed integer in `0..n-1`, for `n` in `1..2^32`.
 * Uses rejection sampling, so there is no modulo bias.
 */
export function nextInt(rng: RngState, n: number): Draw<number> {
  if (!Number.isInteger(n) || n < 1 || n > UINT32_RANGE) {
    throw new EngineError("INVALID_RNG_RANGE", { n });
  }
  // Largest multiple of n that fits in the uint32 range; values at or above it are redrawn.
  const limit = UINT32_RANGE - (UINT32_RANGE % n);
  let draw = nextUint32(rng);
  while (draw.value >= limit) {
    draw = nextUint32(draw.rng);
  }
  return { value: draw.value % n, rng: draw.rng };
}

/** Returns a shuffled copy of `items` (Fisher–Yates). The input is not modified. */
export function shuffle<T>(items: readonly T[], rng: RngState): Draw<T[]> {
  const result = [...items];
  let state = rng;
  for (let i = result.length - 1; i > 0; i--) {
    const draw = nextInt(state, i + 1);
    state = draw.rng;
    const j = draw.value;
    const temp = result[i] as T;
    result[i] = result[j] as T;
    result[j] = temp;
  }
  return { value: result, rng: state };
}

/** MurmurHash3 finalizer: spreads every input bit across the whole output. */
function fmix32(value: number): number {
  let h = value >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}
