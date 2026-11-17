import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { Action } from "./actions.js";
import { NO_TRUMP } from "./bid.js";
import { Suit } from "./cards.js";
import { forbiddenDeclaration, roundTypeOf } from "./declaration.js";
import { applyAction, getLegalActions } from "./game.js";
import type { Player } from "./seating.js";
import type { GameState } from "./state.js";
import {
  declaration,
  declare,
  expectIllegal,
  expectPhase,
  expectRejected,
  run,
} from "./test-utils.js";

const { Clubs, Hearts, Spades } = Suit;

const asDeclaration = (state: GameState) => expectPhase(state, "declaration");

/** Declared values offered to `player`. */
const offered = (state: GameState, player: Player): number[] =>
  getLegalActions(state, player).flatMap((action) =>
    action.type === "declare" ? [action.tricks] : [],
  );

const ALL_VALUES = Array.from({ length: 14 }, (_, tricks) => tricks);

describe("declarations: turn order", () => {
  it("starts to the right of the auction winner and skips the winner", () => {
    const start = declaration(1, 5, Clubs);
    expect(start.declarations).toEqual([null, 5, null, null]);
    expect(start.toAct).toBe(2);
    const afterTwo = asDeclaration(run(start, [declare(2, 3)]).state);
    expect(afterTwo.toAct).toBe(3);
    expect(asDeclaration(run(afterTwo, [declare(3, 3)]).state).toAct).toBe(0);
  });

  it("wraps around past the dealer when the dealer won the auction", () => {
    const start = declaration(0, 6, Hearts);
    expect(start.toAct).toBe(1);
    const { state } = run(start, [declare(1, 2), declare(2, 2)]);
    expect(asDeclaration(state).toAct).toBe(3);
  });

  it("does not let anyone declare out of turn, including the auction winner", () => {
    const start = declaration(1, 5, Clubs);
    expectRejected(applyAction(start, declare(3, 2)), "NOT_YOUR_TURN");
    expectRejected(applyAction(start, declare(1, 6)), "NOT_YOUR_TURN");
  });

  it("emits a declared event", () => {
    expect(run(declaration(1, 5, Clubs), [declare(2, 4)]).events).toEqual([
      { type: "declared", player: 2, tricks: 4 },
    ]);
  });
});

describe("declarations: values", () => {
  it("allows any value from 0 to 13 before the last declarer, regardless of the bid", () => {
    const start = declaration(1, 5, Clubs);
    expect(offered(start, 2)).toEqual(ALL_VALUES);
    expect(run(start, [declare(2, 13)]).state.phase).toBe("declaration");
  });

  it.each([[14], [-1], [2.5], ["3"], [undefined]])("rejects malformed value %j", (tricks) => {
    const action = { type: "declare", player: 2, tricks } as unknown as Action;
    expectIllegal(applyAction(declaration(1, 5, Clubs), action), "INVALID_DECLARATION");
  });
});

describe("declarations: last declarer", () => {
  it("blocks only the value that would make the total 13", () => {
    const { state } = run(declaration(1, 5, Clubs), [declare(2, 3), declare(3, 3)]);
    const last = asDeclaration(state);
    expect(forbiddenDeclaration(last)).toBe(2);
    expect(offered(last, 0)).toEqual(ALL_VALUES.filter((tricks) => tricks !== 2));
    const result = applyAction(last, declare(0, 2));
    expectIllegal(result, "DECLARATION_MAKES_THIRTEEN");
    if (!result.ok) {
      expect(result.error.data).toEqual({
        reason: "DECLARATION_MAKES_THIRTEEN",
        tricks: 2,
        forbidden: 2,
      });
    }
  });

  // RULES.md edge case: if the others already total 13, the last may not declare 0.
  it("blocks 0 when the others already total 13", () => {
    const { state } = run(declaration(1, 5, Clubs), [declare(2, 4), declare(3, 4)]);
    const last = asDeclaration(state);
    expect(forbiddenDeclaration(last)).toBe(0);
    expectIllegal(applyAction(last, declare(0, 0)), "DECLARATION_MAKES_THIRTEEN");
    expect(run(last, [declare(0, 1)]).state.phase).toBe("play");
  });

  it("blocks 0 after a 13 spades contract when the others declared 0", () => {
    const { state } = run(declaration(2, 13, Spades), [declare(3, 0), declare(0, 0)]);
    expect(offered(state, 1)).toEqual(ALL_VALUES.slice(1));
  });

  // RULES.md edge case: if the others already exceed 13, any value is allowed.
  it("allows any value when the others already exceed 13", () => {
    const { state } = run(declaration(1, 5, Clubs), [declare(2, 6), declare(3, 3)]);
    const last = asDeclaration(state);
    expect(forbiddenDeclaration(last)).toBeNull();
    expect(offered(last, 0)).toEqual(ALL_VALUES);
    expect(run(last, [declare(0, 0)]).state.phase).toBe("play");
  });

  it("does not restrict anyone before the last declarer", () => {
    const { state } = run(declaration(1, 5, Clubs), [declare(2, 8)]);
    expect(forbiddenDeclaration(asDeclaration(state))).toBeNull();
    expect(offered(state, 3)).toEqual(ALL_VALUES);
  });
});

describe("declarations: completion", () => {
  it("starts trick play with the auction winner leading", () => {
    const start = declaration(1, 6, NO_TRUMP);
    const { state, events } = run(start, [declare(2, 2), declare(3, 3), declare(0, 0)]);
    const play = expectPhase(state, "play");
    expect(play.declarations).toEqual([0, 6, 2, 3]);
    expect(play.contract).toEqual(start.contract);
    expect(play.toAct).toBe(1);
    expect(play.trick).toEqual({ leader: 1, cards: [] });
    expect(play.tricksWon).toEqual([0, 0, 0, 0]);
    expect(play.hands).toEqual(start.hands);
    expect(play.dealer).toBe(0);
    expect(events.at(-1)).toEqual({ type: "declarationsCompleted", total: 11, roundType: "under" });
  });

  it("reports an Over round when the total exceeds 13", () => {
    const { events } = run(declaration(1, 5, Clubs), [declare(2, 4), declare(3, 4), declare(0, 1)]);
    expect(events.at(-1)).toEqual({ type: "declarationsCompleted", total: 14, roundType: "over" });
  });

  it("classifies totals around 13", () => {
    expect(roundTypeOf(12)).toBe("under");
    expect(roundTypeOf(14)).toBe("over");
  });

  it("always reaches play with a total other than 13", () => {
    fc.assert(
      fc.property(
        fc.constantFrom<Player>(0, 1, 2, 3),
        fc.integer({ min: 5, max: 13 }),
        fc.array(fc.nat(), { minLength: 3, maxLength: 3 }),
        (winner, tricks, choices) => {
          let state: GameState = declaration(winner, tricks, Hearts);
          for (const choice of choices) {
            const current = asDeclaration(state);
            const legal = getLegalActions(current, current.toAct);
            const action = legal[choice % legal.length];
            if (action === undefined) {
              throw new Error("no legal declaration");
            }
            state = run(state, [action]).state;
          }
          const play = expectPhase(state, "play");
          expect(play.declarations[winner]).toBe(tricks);
          expect(play.declarations.reduce((a, b) => a + b, 0)).not.toBe(13);
        },
      ),
    );
  });
});
