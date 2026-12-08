import { describe, expect, it } from "vitest";

import type { Action } from "../actions.js";
import { Suit } from "../cards.js";
import { getLegalActions } from "../game.js";
import { parseHand } from "../hand.js";
import type { PerPlayer } from "../seating.js";
import { declaration } from "../test-utils.js";
import { getPlayerView } from "../view.js";
import { chooseDeclareAction } from "./easyBot.js";
import { expectedScore } from "./mediumDeclaration.js";
import { createMediumBot } from "./mediumBot.js";

/** About 0.75 tricks with spades as trump. */
const WEAK = "KS 4S 3S 9H 5H 4H 6D 5D 2D 3C 4C 5C 6C";
/** About 3 tricks with spades as trump. */
const THREE = "AS KS 9S 3S AH 5H 4H 6D 5D 2D 3C 4C 5C";

/**
 * Player 2 won the auction with 5 spades. Player 3 declares holding `hand`:
 * first (two players still to declare), or last when `earlier` gives
 * players 0 and 1's declarations. Returns what Medium and Easy declare.
 */
function declare(hand: string, earlier?: readonly [number, number]): [number, number] {
  const start = declaration(2, 5, Suit.Spades);
  const state =
    earlier === undefined
      ? start
      : { ...start, declarations: [earlier[0], earlier[1], 5, null] as PerPlayer<number | null> };
  const view = getPlayerView(state, 3);
  if (view.phase !== "declaration") {
    throw new Error(`expected the declaration phase, got ${view.phase}`);
  }
  const withHand = { ...view, hand: parseHand(hand) };
  const legal = getLegalActions(state, 3);
  const tricks = (action: Action) => (action.type === "declare" ? action.tricks : -1);
  return [
    tricks(createMediumBot(3).chooseAction(withHand, legal)),
    tricks(chooseDeclareAction(withHand, legal)),
  ];
}

describe("Medium bot: declaration", () => {
  it("declares zero with a weak hand in a round that looks Under, where Easy declares one", () => {
    // 5 + 0 + two players expected at 3.25 each: Under, where a zero is worth +50.
    expect(declare(WEAK)).toEqual([0, 1]);
  });

  it("declares less than its estimate when the round looks Over", () => {
    // Declaring 2 or 3 makes the projected total over 13: someone must fall short.
    expect(declare(THREE)).toEqual([2, 3]);
  });

  it("declares its estimate when it is last and its value keeps the round Under", () => {
    // Others total 6: declaring 3 makes 9, an Under round.
    expect(declare(THREE, [1, 0])).toEqual([3, 3]);
  });

  it("never declares the value forbidden to the last declarer", () => {
    // Others total 10, so 3 is forbidden.
    const [medium] = declare(THREE, [3, 2]);
    expect(medium).not.toBe(3);
  });
});

describe("expectedScore", () => {
  it("values a likely zero higher in Under than in Over", () => {
    expect(expectedScore(0, 0.3, "under")).toBeGreaterThan(expectedScore(0, 0.3, "over"));
  });

  it("prefers declaring near the expected tricks", () => {
    expect(expectedScore(3, 3, "under")).toBeGreaterThan(expectedScore(1, 3, "under"));
    expect(expectedScore(3, 3, "under")).toBeGreaterThan(expectedScore(5, 3, "under"));
  });
});
