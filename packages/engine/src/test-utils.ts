// Shared helpers for engine tests. Not exported from the package.
import { expect } from "vitest";

import type { Action, ActionErrorCode, ActionResult, IllegalActionReason } from "./actions.js";
import { NO_TRUMP, type Strain } from "./bid.js";
import { type Bot, broadcastEvents } from "./bots/bot.js";
import { type Card, parseCard } from "./cards.js";
import {
  type EndCondition,
  type GameConfig,
  type RulesConfig,
  createGameConfig,
} from "./config.js";
import type { GameEvent } from "./events.js";
import { applyAction, createGame, getActivePlayers, getLegalActions } from "./game.js";
import { parseHand } from "./hand.js";
import type { GameRecord } from "./replay.js";
import { createRng, nextInt } from "./rng.js";
import { openingBidder } from "./round.js";
import { PLAYERS, type PerPlayer, type Player, perPlayer } from "./seating.js";
import type { AuctionState, DeclarationState, GameState, Phase, PlayState } from "./state.js";
import { getPlayerView } from "./view.js";

export function testConfig(
  rules: Partial<RulesConfig> = {},
  end: EndCondition = { type: "rounds", rounds: 10 },
): GameConfig {
  const result = createGameConfig({ end, rules });
  if (!result.ok) {
    throw new Error("invalid test config");
  }
  return result.config;
}

/** A fresh auction with dealer 0, so by default the speaking order is 1, 2, 3, 0. */
export function auction(
  rules: Partial<RulesConfig> = {},
  overrides: Partial<AuctionState> = {},
  seed = 1,
): AuctionState {
  const config = testConfig(rules);
  const state = expectPhase(createGame(config, seed).state, "auction");
  return { ...state, dealer: 0, toAct: openingBidder(config.rules, 0), ...overrides };
}

export const pass = (player: Player): Action => ({ type: "pass", player });

export const bid = (player: Player, tricks: number, strain: Strain): Action => ({
  type: "bid",
  player,
  bid: { tricks, strain },
});

export const frisch = (player: Player, cards: readonly Card[]): Action => ({
  type: "frisch",
  player,
  cards,
});

export const declare = (player: Player, tricks: number): Action => ({
  type: "declare",
  player,
  tricks,
});

/** Plays a card written as text, e.g. `playCard(1, "AS")`. */
export const playCard = (player: Player, card: string): Action => ({
  type: "play",
  player,
  card: parseCard(card),
});

/** Everyone passes, starting with the opening bidder when the dealer is 0. */
export const allPass: readonly Action[] = [pass(1), pass(2), pass(3), pass(0)];

/** Applies actions in order, failing the test on the first rejected one. */
export function run(
  state: GameState,
  actions: readonly Action[],
): { state: GameState; events: GameEvent[] } {
  let current = state;
  const events: GameEvent[] = [];
  for (const action of actions) {
    const result = applyAction(current, action);
    if (!result.ok) {
      throw new Error(`rejected ${JSON.stringify(action)}: ${JSON.stringify(result.error)}`);
    }
    current = result.state;
    events.push(...result.events);
  }
  return { state: current, events };
}

export function expectIllegal(result: ActionResult, reason: IllegalActionReason): void {
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe("ILLEGAL_ACTION");
    expect(result.error.data).toEqual(expect.objectContaining({ reason }));
  }
}

export function expectRejected(result: ActionResult, code: ActionErrorCode): void {
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe(code);
  }
}

/** Narrows the state to one phase, failing the test otherwise. */
export function expectPhase<P extends Phase>(
  state: GameState,
  phase: P,
): Extract<GameState, { phase: P }> {
  if (state.phase !== phase) {
    throw new Error(`expected phase ${phase}, got ${state.phase}`);
  }
  return state as Extract<GameState, { phase: P }>;
}

/**
 * The declaration phase after `winner` (dealer 0) won the auction with a
 * single bid while everyone else passed.
 */
export function declaration(
  winner: Player,
  tricks: number,
  strain: Strain,
  rules: Partial<RulesConfig> = {},
  seed = 1,
): DeclarationState {
  let state: GameState = auction(rules, {}, seed);
  // Stops as soon as the auction ends: the dealer after three passes, or 13 spades, win at once.
  for (const player of [1, 2, 3, 0] as const) {
    if (state.phase !== "auction") {
      break;
    }
    state = run(state, [player === winner ? bid(player, tricks, strain) : pass(player)]).state;
  }
  return expectPhase(state, "declaration");
}

/**
 * Trick play after `winner` (dealer 0) won the auction with a single bid and
 * everyone else declared the lowest value allowed.
 */
export function trickPlay(
  winner: Player,
  tricks: number,
  strain: Strain,
  rules: Partial<RulesConfig> = {},
  seed = 1,
): PlayState {
  let state: GameState = declaration(winner, tricks, strain, rules, seed);
  while (state.phase === "declaration") {
    const [lowest] = getLegalActions(state, state.toAct);
    if (lowest === undefined) {
      throw new Error("no legal declaration");
    }
    state = run(state, [lowest]).state;
  }
  return expectPhase(state, "play");
}

export interface LastTrick {
  readonly declarations: PerPlayer<number>;
  /** Tricks won before the last one (summing to 12). */
  readonly tricksWonBefore: PerPlayer<number>;
  /** Who wins the 13th trick. */
  readonly lastWinner: Player;
  readonly rules?: Partial<RulesConfig>;
  readonly end?: EndCondition;
  /** Scores before this round; default [10, 20, 30, 40]. */
  readonly scores?: PerPlayer<number>;
  /** Rounds counted before this one; default 4. */
  readonly roundsPlayed?: number;
}

/**
 * Plays the 13th trick of a round with dealer 0: player 0 leads clubs and
 * `lastWinner` holds the ace.
 */
export function finishRound(options: LastTrick): { state: GameState; events: GameEvent[] } {
  const low = ["2C", "3C", "4C"];
  const cards = perPlayer((p) => (p === options.lastWinner ? "AC" : (low.shift() ?? "")));
  const base = trickPlay(1, 5, NO_TRUMP, options.rules);
  const start: PlayState = {
    ...base,
    config: { ...base.config, end: options.end ?? base.config.end },
    roundsPlayed: options.roundsPlayed ?? 4,
    scores: options.scores ?? [10, 20, 30, 40],
    declarations: options.declarations,
    tricksWon: options.tricksWonBefore,
    hands: perPlayer((p) => parseHand(cards[p])),
    trick: { leader: 0, cards: [] },
    toAct: 0,
  };
  return run(
    start,
    PLAYERS.map((p) => playCard(p, cards[p])),
  );
}

export interface RandomStep {
  readonly action: Action;
  /** The state the action was applied to. */
  readonly before: GameState;
  /** The state after the action. */
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

export interface RandomGame {
  readonly record: GameRecord;
  /** Events from `createGame` (the first deal). */
  readonly startEvents: readonly GameEvent[];
  readonly steps: readonly RandomStep[];
  /** The last state reached. */
  readonly state: GameState;
}

/** Safety net against a game that never ends; far above any real game's length. */
const STUCK_AFTER_STEPS = 20_000;

/**
 * Plays random legal actions until the game ends (or after `maxSteps`),
 * recording every step. A random active player acts each time, and passes
 * half the time when passing is allowed, so frisches and redeals happen.
 */
export function randomGame(
  config: GameConfig,
  seed: number,
  maxSteps = Number.POSITIVE_INFINITY,
): RandomGame {
  const start = createGame(config, seed);
  let state = start.state;
  let rng = createRng(seed + 1);
  const steps: RandomStep[] = [];
  while (state.phase !== "gameOver" && steps.length < maxSteps) {
    if (steps.length > STUCK_AFTER_STEPS) {
      throw new Error(`stuck in ${state.phase} after ${String(steps.length)} steps`);
    }
    const active = getActivePlayers(state);
    const who = nextInt(rng, active.length);
    const coin = nextInt(who.rng, 2);
    const player = active[who.value];
    if (player === undefined) {
      throw new Error(`no active player in ${state.phase}`);
    }
    const legal = getLegalActions(state, player);
    const pick = nextInt(coin.rng, legal.length);
    rng = pick.rng;
    const passAction = legal.find((candidate) => candidate.type === "pass");
    const action = coin.value === 0 && passAction !== undefined ? passAction : legal[pick.value];
    if (action === undefined) {
      throw new Error(`no legal action for player ${String(player)} in ${state.phase}`);
    }
    const result = applyAction(state, action);
    if (!result.ok) {
      throw new Error(`rejected ${JSON.stringify(action)}: ${JSON.stringify(result.error)}`);
    }
    steps.push({ action, before: state, state: result.state, events: result.events });
    state = result.state;
  }
  return {
    record: { config, seed, actions: steps.map((step) => step.action) },
    startEvents: start.events,
    steps,
    state,
  };
}

/** The whole event log of a random game, starting with the first deal. */
export function eventLog(game: RandomGame): GameEvent[] {
  return [...game.startEvents, ...game.steps.flatMap((step) => step.events)];
}

export interface BotGame {
  readonly state: GameState;
  readonly actions: readonly Action[];
}

/**
 * Plays a whole game with one bot per seat, checking every choice is legal.
 * `start` is what `createGame` returned; every event goes to the bots.
 */
export function playWithBots(
  start: { readonly state: GameState; readonly events: readonly GameEvent[] },
  bots: PerPlayer<Bot>,
): BotGame {
  let state = start.state;
  const actions: Action[] = [];
  broadcastEvents(bots, start.events);
  while (state.phase !== "gameOver") {
    if (actions.length > STUCK_AFTER_STEPS) {
      throw new Error(`stuck in ${state.phase}`);
    }
    // During a frisch several players are active; let each act in seat order.
    const player = getActivePlayers(state)[0];
    if (player === undefined) {
      throw new Error(`no active player in ${state.phase}`);
    }
    const legal = getLegalActions(state, player);
    const action = bots[player].chooseAction(getPlayerView(state, player), legal);
    expect(legal).toContain(action);
    const result = applyAction(state, action);
    if (!result.ok) {
      throw new Error(`rejected ${JSON.stringify(action)}: ${JSON.stringify(result.error)}`);
    }
    actions.push(action);
    broadcastEvents(bots, result.events);
    state = result.state;
  }
  return { state, actions };
}
