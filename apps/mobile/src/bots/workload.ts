import {
  type Action,
  type GameConfig,
  type GameEvent,
  type GameState,
  type Player,
  type PlayerView,
  applyAction,
  createGame,
  createGameConfig,
  getActivePlayers,
  getLegalActions,
  getPlayerView,
} from "@frisch-whist/engine";

/**
 * A stand-in for bot search, used to measure where search should run (A-02).
 *
 * The Hard and Expert bots (Phase 7) will spend their time in random
 * playouts: finish the deal from a sampled state with random legal plays and
 * score the result. Until they exist, this module does exactly that from a
 * real mid-game state, so the cost per playout matches the real hot path
 * (`getLegalActions` + `applyAction`).
 */

/** A real game position where some player must act, plus what a bot would receive. */
export interface Situation {
  readonly state: GameState;
  readonly player: Player;
  readonly view: PlayerView;
  readonly legal: readonly Action[];
  /** Every event so far, as a bot that observes events would have received them. */
  readonly events: readonly GameEvent[];
}

function oneRoundConfig(): GameConfig {
  const result = createGameConfig({ end: { type: "rounds", rounds: 1 } });
  if (!result.ok) {
    throw new Error("one-round config is invalid");
  }
  return result.config;
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Small seeded PRNG (mulberry32), local so playouts stay allocation-free. */
function nextRandom(seed: number): { value: number; seed: number } {
  const next = (seed + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: next };
}

function applyOrThrow(
  state: GameState,
  action: Action,
): { state: GameState; events: readonly GameEvent[] } {
  const result = applyAction(state, action);
  if (!result.ok) {
    throw new Error(`workload chose an illegal action: ${result.error.code}`);
  }
  return result;
}

/**
 * Plays random legal actions from a new game until `tricksPlayed` tricks of
 * the first deal are done, and returns that position. Deterministic per seed.
 */
export function createSituation(seed: number, tricksPlayed = 4): Situation {
  const start = createGame(oneRoundConfig(), seed);
  let state = start.state;
  const events: GameEvent[] = [...start.events];
  let rng = seed;
  for (;;) {
    const player = getActivePlayers(state)[0];
    if (player === undefined) {
      throw new Error("no active player before the target position");
    }
    const legal = getLegalActions(state, player);
    if (state.phase === "play" && sum(state.tricksWon) >= tricksPlayed) {
      return { state, player, view: getPlayerView(state, player), legal, events };
    }
    const draw = nextRandom(rng);
    rng = draw.seed;
    const action = legal[Math.floor(draw.value * legal.length)];
    if (action === undefined) {
      throw new Error("no legal action");
    }
    const result = applyOrThrow(state, action);
    state = result.state;
    events.push(...result.events);
  }
}

/** Finishes the current deal from `state` with random plays. Returns the new random seed. */
export function playout(state: GameState, seed: number): number {
  let current = state;
  let rng = seed;
  while (current.phase === "play") {
    const player = getActivePlayers(current)[0];
    if (player === undefined) {
      break;
    }
    const legal = getLegalActions(current, player);
    const draw = nextRandom(rng);
    rng = draw.seed;
    const action = legal[Math.floor(draw.value * legal.length)];
    if (action === undefined) {
      break;
    }
    current = applyOrThrow(current, action).state;
  }
  return rng;
}

export interface PlayoutBatch {
  readonly playouts: number;
  readonly seed: number;
}

/** Runs playouts from `state` until `now()` reaches `deadline` (checked after each playout). */
export function playoutsUntil(
  state: GameState,
  seed: number,
  deadline: number,
  now: () => number,
): PlayoutBatch {
  let playouts = 0;
  let rng = seed;
  while (now() < deadline) {
    rng = playout(state, rng);
    playouts += 1;
  }
  return { playouts, seed: rng };
}
