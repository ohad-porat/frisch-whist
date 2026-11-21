import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { Action, ActionType } from "./actions.js";
import { MAX_TRICKS, type Strain } from "./bid.js";
import { type Card, DECK_SIZE } from "./cards.js";
import { type EndCondition, RULE_OPTIONS, type RulesConfig, TARGET_MIN } from "./config.js";
import { HAND_SIZE } from "./deal.js";
import { roundTypeOf } from "./declaration.js";
import type { GameEvent } from "./events.js";
import { applyAction, getActivePlayers, getLegalActions } from "./game.js";
import { countCards, handToCards } from "./hand.js";
import { type RngState, createRng, nextInt } from "./rng.js";
import { PLAYERS, type PerPlayer, type Player, perPlayer, seatAfter } from "./seating.js";
import type { GameState } from "./state.js";
import { type RandomGame, randomGame, testConfig } from "./test-utils.js";

/**
 * Whole-game invariants, checked after every action of random legal games
 * played under random house rules and end conditions.
 */

const arbitraryRules: fc.Arbitrary<RulesConfig> = fc.record({
  openingBidder: fc.constantFrom(...RULE_OPTIONS.openingBidder),
  frischDirection: fc.constantFrom(...RULE_OPTIONS.frischDirection),
  frischesBeforeRedeal: fc.constantFrom(...RULE_OPTIONS.frischesBeforeRedeal),
  raiseMinimumBidAfterFrisch: fc.constantFrom(...RULE_OPTIONS.raiseMinimumBidAfterFrisch),
  cancelledRound: fc.constantFrom(...RULE_OPTIONS.cancelledRound),
});

const arbitraryEnd: fc.Arbitrary<EndCondition> = fc.oneof(
  fc.integer({ min: 1, max: 3 }).map((rounds): EndCondition => ({ type: "rounds", rounds })),
  fc.constant<EndCondition>({ type: "targetScore", target: TARGET_MIN }),
);

/** Target-score games can run long under random play; checking a prefix is enough. */
const MAX_STEPS = 1_500;

const arbitraryGame: fc.Arbitrary<RandomGame> = fc
  .tuple(arbitraryRules, arbitraryEnd, fc.nat())
  .map(([rules, end, seed]) => randomGame(testConfig(rules, end), seed, MAX_STEPS));

const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);

describe("invariants: cards", () => {
  it("conserves all 52 cards: every card is in exactly one hand or already played", () => {
    fc.assert(
      fc.property(arbitraryGame, (game) => {
        let played: Card[] = [];
        const replayEvents = (events: readonly GameEvent[]): void => {
          for (const event of events) {
            if (event.type === "dealt") {
              played = [];
            } else if (event.type === "cardPlayed") {
              played.push(event.card);
            }
          }
        };
        const check = (state: GameState): void => {
          const cards = [...state.hands.flatMap(handToCards), ...played];
          expect(cards).toHaveLength(DECK_SIZE);
          expect(new Set(cards).size).toBe(DECK_SIZE);
        };
        replayEvents(game.startEvents);
        check(game.steps[0]?.before ?? game.state);
        for (const step of game.steps) {
          replayEvents(step.events);
          check(step.state);
        }
      }),
      { numRuns: 40 },
    );
  });

  it("keeps hand sizes consistent with the tricks played", () => {
    fc.assert(
      fc.property(arbitraryGame, (game) => {
        for (const { state } of game.steps) {
          expect(perPlayer((p) => countCards(state.hands[p]))).toEqual(expectedHandSizes(state));
        }
      }),
      { numRuns: 40 },
    );
  });
});

/** 13 each until trick play; then 13 minus completed tricks, minus 1 for a card in the current trick. */
function expectedHandSizes(state: GameState): PerPlayer<number> {
  switch (state.phase) {
    case "auction":
    case "frisch":
    case "declaration":
      return perPlayer(() => HAND_SIZE);
    case "play": {
      const completed = sum(state.tricksWon);
      const inTrick = state.trick.cards.map((_, i) => seatAfter(state.trick.leader, i));
      return perPlayer((p) => HAND_SIZE - completed - (inTrick.includes(p) ? 1 : 0));
    }
    case "gameOver":
      return perPlayer(() => 0);
  }
}

describe("invariants: rounds", () => {
  it("plays exactly 13 tricks per round, numbered 1 to 13", () => {
    fc.assert(
      fc.property(arbitraryGame, (game) => {
        let tricks: number | null = null;
        for (const event of game.steps.flatMap((step) => step.events)) {
          switch (event.type) {
            case "declarationsCompleted":
              expect(tricks).toBeNull();
              tricks = 0;
              break;
            case "trickWon":
              expect(tricks).not.toBeNull();
              tricks = (tricks ?? 0) + 1;
              expect(event.trickNumber).toBe(tricks);
              break;
            case "roundScored":
            case "roundCancelled":
              expect(tricks).toBe(MAX_TRICKS);
              expect(sum(event.tricksWon)).toBe(MAX_TRICKS);
              tricks = null;
              break;
            default:
              break;
          }
        }
      }),
      { numRuns: 40 },
    );
  });

  it("never lets the declarations total 13", () => {
    fc.assert(
      fc.property(arbitraryGame, (game) => {
        for (const { events, state } of game.steps) {
          for (const event of events) {
            if (event.type !== "declarationsCompleted") {
              continue;
            }
            expect(event.total).not.toBe(MAX_TRICKS);
            expect(event.roundType).toBe(roundTypeOf(event.total));
            if (state.phase !== "play") {
              throw new Error(`expected trick play after declarations, got ${state.phase}`);
            }
            expect(sum(state.declarations)).toBe(event.total);
          }
        }
      }),
      { numRuns: 40 },
    );
  });

  it("changes scores only when a round is scored, and counts only counted rounds", () => {
    fc.assert(
      fc.property(arbitraryGame, (game) => {
        for (const { before, state, events } of game.steps) {
          const scored = events.find((event) => event.type === "roundScored");
          const cancelled = events.find((event) => event.type === "roundCancelled");
          if (scored === undefined) {
            expect(state.scores).toEqual(before.scores);
          } else {
            expect(state.scores).toEqual(
              perPlayer((p) => before.scores[p] + scored.scoreChanges[p]),
            );
            expect(scored.scores).toEqual(state.scores);
          }
          const counted = scored !== undefined || cancelled?.counted === true;
          expect(state.roundsPlayed).toBe(before.roundsPlayed + (counted ? 1 : 0));
        }
      }),
      { numRuns: 40 },
    );
  });
});

describe("invariants: actions", () => {
  it("offers moves to the active players only", () => {
    fc.assert(
      fc.property(arbitraryGame, (game) => {
        for (const { state } of game.steps) {
          const active = getActivePlayers(state);
          for (const player of PLAYERS) {
            const count = getLegalActions(state, player).length;
            if (active.includes(player)) {
              expect(count).toBeGreaterThan(0);
            } else {
              expect(count).toBe(0);
            }
          }
        }
      }),
      { numRuns: 40 },
    );
  });

  it("accepts exactly the legal actions and never mutates the state", () => {
    fc.assert(
      fc.property(arbitraryGame, fc.nat(), (game, candidateSeed) => {
        let rng = createRng(candidateSeed);
        for (const { before, action, state } of game.steps) {
          const frozen = deepFreeze(before);
          // Reapplying the recorded action to the frozen state throws on any mutation.
          expect(applyAction(frozen, action)).toEqual({
            ok: true,
            state,
            events: expect.any(Array) as unknown,
          });
          const legal = new Map(
            PLAYERS.map((p) => [p, new Set(getLegalActions(frozen, p).map(actionKey))]),
          );
          for (let i = 0; i < CANDIDATES_PER_STEP; i++) {
            const draw = randomCandidate(frozen, rng);
            rng = draw.rng;
            const candidate = draw.value;
            const allowed = legal.get(candidate.player)?.has(actionKey(candidate)) ?? false;
            const result = applyAction(frozen, candidate);
            if (result.ok !== allowed) {
              throw new Error(
                `${JSON.stringify(candidate)} in ${frozen.phase}: expected ${allowed ? "accepted" : "rejected"}`,
              );
            }
          }
        }
      }),
      { numRuns: 25 },
    );
  });
});

const CANDIDATES_PER_STEP = 6;

/** A canonical key for comparing actions; frisch cards are compared as a set. */
function actionKey(action: Action): string {
  switch (action.type) {
    case "bid":
      return `bid:${String(action.player)}:${String(action.bid.tricks)}:${String(action.bid.strain)}`;
    case "pass":
      return `pass:${String(action.player)}`;
    case "frisch":
      return `frisch:${String(action.player)}:${[...action.cards].sort((a, b) => a - b).join(",")}`;
    case "declare":
      return `declare:${String(action.player)}:${String(action.tricks)}`;
    case "play":
      return `play:${String(action.player)}:${String(action.card)}`;
  }
}

const ACTION_TYPES: readonly ActionType[] = ["bid", "pass", "frisch", "declare", "play"];

/**
 * A random action, legal or not: any type and any seat (sometimes an invalid
 * one), with values around and beyond the legal range. Half the time it is
 * one of the active player's legal actions, so acceptance is tested too.
 */
function randomCandidate(state: GameState, start: RngState): { value: Action; rng: RngState } {
  let rng = start;
  const int = (n: number): number => {
    const draw = nextInt(rng, n);
    rng = draw.rng;
    return draw.value;
  };
  const [firstActive] = getActivePlayers(state);
  if (firstActive !== undefined && int(2) === 0) {
    const legal = getLegalActions(state, firstActive);
    const action = legal[int(legal.length)];
    if (action !== undefined) {
      return { value: action, rng };
    }
  }
  const player = (int(6) - 1) as Player; // -1..4: includes two invalid seats
  const ownCards = isSeat(player) ? handToCards(state.hands[player]) : [];
  const anyCard = (): Card =>
    int(4) === 0 || ownCards.length === 0
      ? int(DECK_SIZE + 2) - 1
      : (ownCards[int(ownCards.length)] ?? 0);
  const type = ACTION_TYPES[int(ACTION_TYPES.length)] ?? "pass";
  const value = ((): Action => {
    switch (type) {
      case "bid":
        // Strains -2..4 include two invalid values.
        return { type, player, bid: { tricks: int(16) - 1, strain: (int(7) - 2) as Strain } };
      case "pass":
        return { type, player };
      case "frisch":
        return { type, player, cards: Array.from({ length: 2 + int(3) }, anyCard) };
      case "declare":
        return { type, player, tricks: int(16) - 1 };
      case "play":
        return { type, player, card: anyCard() };
    }
  })();
  return { value, rng };
}

function isSeat(value: number): value is Player {
  return Number.isInteger(value) && value >= 0 && value < PLAYERS.length;
}

/** Freezes an object graph in place, so any later write throws (tests run in strict mode). */
function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
  }
  return value;
}
