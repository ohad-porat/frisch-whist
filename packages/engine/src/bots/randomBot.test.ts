import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { Action } from "../actions.js";
import { RULE_OPTIONS, type RulesConfig } from "../config.js";
import { applyAction, createGame, getActivePlayers, getLegalActions } from "../game.js";
import { type PerPlayer, perPlayer } from "../seating.js";
import type { GameState } from "../state.js";
import { testConfig } from "../test-utils.js";
import { getPlayerView } from "../view.js";
import type { Bot } from "./bot.js";
import { createRandomBot } from "./randomBot.js";

/** Far above the length of any real game; guards the loop against hanging. */
const MAX_STEPS = 20_000;

interface BotGame {
  readonly state: GameState;
  readonly actions: readonly Action[];
}

/** Plays a whole game with one bot per seat, checking every choice is legal. */
function playWithBots(state: GameState, bots: PerPlayer<Bot>): BotGame {
  const actions: Action[] = [];
  while (state.phase !== "gameOver") {
    if (actions.length > MAX_STEPS) {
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
    state = result.state;
  }
  return { state, actions };
}

const randomBots = (seed: number): PerPlayer<Bot> =>
  perPlayer((p) => createRandomBot(seed * 4 + p));

describe("createRandomBot", () => {
  it("returns one of the legal actions", () => {
    const { state } = createGame(testConfig(), 1);
    const player = getActivePlayers(state)[0] ?? 0;
    const legal = getLegalActions(state, player);
    const bot = createRandomBot(7);
    for (let i = 0; i < 50; i++) {
      expect(legal).toContain(bot.chooseAction(getPlayerView(state, player), legal));
    }
  });

  it("chooses uniformly among the legal actions", () => {
    const { state } = createGame(testConfig(), 1);
    const view = getPlayerView(state, 0);
    const legal = getLegalActions(state, getActivePlayers(state)[0] ?? 0).slice(0, 4);
    const bot = createRandomBot(3);
    const counts = new Map<Action, number>();
    const draws = 4_000;
    for (let i = 0; i < draws; i++) {
      const action = bot.chooseAction(view, legal);
      counts.set(action, (counts.get(action) ?? 0) + 1);
    }
    expect(counts.size).toBe(legal.length);
    for (const count of counts.values()) {
      // Expected 1,000 each; the seeded RNG makes this check deterministic.
      expect(count).toBeGreaterThan(900);
      expect(count).toBeLessThan(1_100);
    }
  });

  it("makes the same choices from the same seed", () => {
    const start = createGame(testConfig(), 5).state;
    const first = playWithBots(start, randomBots(11));
    const second = playWithBots(start, randomBots(11));
    expect(second.actions).toEqual(first.actions);
    expect(second.state).toEqual(first.state);
  });

  it("makes different choices from a different seed", () => {
    const start = createGame(testConfig(), 5).state;
    const first = playWithBots(start, randomBots(11));
    const other = playWithBots(start, randomBots(12));
    expect(other.actions).not.toEqual(first.actions);
  });

  it("with passProbability 1, always passes when passing is legal", () => {
    const { state } = createGame(testConfig(), 1);
    const player = getActivePlayers(state)[0] ?? 0;
    const legal = getLegalActions(state, player);
    const bot = createRandomBot(2, { passProbability: 1 });
    for (let i = 0; i < 50; i++) {
      expect(bot.chooseAction(getPlayerView(state, player), legal).type).toBe("pass");
    }
  });

  it("with passProbability 0, never passes while another action is legal", () => {
    const { state } = createGame(testConfig(), 1);
    const player = getActivePlayers(state)[0] ?? 0;
    const legal = getLegalActions(state, player);
    const bot = createRandomBot(2, { passProbability: 0 });
    for (let i = 0; i < 50; i++) {
      const action = bot.chooseAction(getPlayerView(state, player), legal);
      expect(action.type).toBe("bid");
      expect(legal).toContain(action);
    }
  });

  it("passes at roughly the given rate", () => {
    const { state } = createGame(testConfig(), 1);
    const player = getActivePlayers(state)[0] ?? 0;
    const legal = getLegalActions(state, player);
    const bot = createRandomBot(4, { passProbability: 0.3 });
    const view = getPlayerView(state, player);
    let passes = 0;
    for (let i = 0; i < 4_000; i++) {
      if (bot.chooseAction(view, legal).type === "pass") {
        passes++;
      }
    }
    // Expected 1,200; the seeded RNG makes this check deterministic.
    expect(passes).toBeGreaterThan(1_100);
    expect(passes).toBeLessThan(1_300);
  });

  it("rejects a pass probability outside 0–1", () => {
    for (const passProbability of [-0.1, 1.1, Number.NaN]) {
      expect(() => createRandomBot(1, { passProbability })).toThrow(/INVALID_PASS_PROBABILITY/);
    }
  });

  it("throws a coded error when there is no legal action", () => {
    const { state } = createGame(testConfig(), 1);
    const bot = createRandomBot(1);
    expect(() => bot.chooseAction(getPlayerView(state, 0), [])).toThrow(/NO_LEGAL_ACTIONS/);
  });
});

describe("random bots playing whole games", () => {
  const arbitraryRules: fc.Arbitrary<RulesConfig> = fc.record({
    openingBidder: fc.constantFrom(...RULE_OPTIONS.openingBidder),
    frischDirection: fc.constantFrom(...RULE_OPTIONS.frischDirection),
    frischesBeforeRedeal: fc.constantFrom(...RULE_OPTIONS.frischesBeforeRedeal),
    raiseMinimumBidAfterFrisch: fc.constantFrom(...RULE_OPTIONS.raiseMinimumBidAfterFrisch),
    cancelledRound: fc.constantFrom(...RULE_OPTIONS.cancelledRound),
  });

  it("finish every game, with every choice accepted by the engine", () => {
    fc.assert(
      fc.property(
        arbitraryRules,
        fc.integer({ min: 1, max: 3 }),
        fc.nat(),
        fc.nat(),
        (rules, rounds, gameSeed, botSeed) => {
          const config = testConfig(rules, { type: "rounds", rounds });
          const { state } = playWithBots(createGame(config, gameSeed).state, randomBots(botSeed));
          expect(state.phase).toBe("gameOver");
          expect(state.roundsPlayed).toBe(rounds);
        },
      ),
      { numRuns: 40 },
    );
  });
});
