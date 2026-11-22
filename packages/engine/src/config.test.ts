import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  type ConfigError,
  type ConfigResult,
  DEFAULT_RULES,
  type GameConfig,
  type GameConfigInput,
  ROUNDS_MAX,
  ROUNDS_MIN,
  ROUND_PRESETS,
  TARGET_MAX,
  TARGET_MIN,
  TARGET_PRESETS,
  createGameConfig,
} from "./config.js";

function expectOk(result: ConfigResult): GameConfig {
  if (!result.ok) {
    throw new Error(`expected a valid config, got ${JSON.stringify(result.errors)}`);
  }
  return result.config;
}

function expectErrors(result: ConfigResult): readonly ConfigError[] {
  if (result.ok) {
    throw new Error("expected validation errors, got a valid config");
  }
  return result.errors;
}

/** Bypasses static types to simulate untrusted (e.g. JSON) input. */
function untrusted(value: unknown): GameConfigInput {
  return value as GameConfigInput;
}

const tenRounds = { type: "rounds", rounds: 10 } as const;

describe("DEFAULT_RULES", () => {
  it("matches the defaults in the RULES.md house-rules table", () => {
    expect(DEFAULT_RULES).toEqual({
      openingBidder: "rightOfDealer",
      frischDirection: "right",
      frischesBeforeRedeal: 3,
      raiseMinimumBidAfterFrisch: true,
      cancelledRound: "replay",
    });
  });

  it("is frozen", () => {
    expect(Object.isFrozen(DEFAULT_RULES)).toBe(true);
  });
});

describe("createGameConfig: rules", () => {
  it("uses the default rules when none are given", () => {
    expect(expectOk(createGameConfig({ end: tenRounds })).rules).toEqual(DEFAULT_RULES);
  });

  it("fills omitted rules from the defaults", () => {
    const config = expectOk(
      createGameConfig({
        end: tenRounds,
        rules: { frischDirection: "rotating", frischesBeforeRedeal: 2 },
      }),
    );
    expect(config.rules).toEqual({
      ...DEFAULT_RULES,
      frischDirection: "rotating",
      frischesBeforeRedeal: 2,
    });
  });

  it("accepts every alternative from the house-rules table", () => {
    const config = expectOk(
      createGameConfig({
        end: tenRounds,
        rules: {
          openingBidder: "dealer",
          frischDirection: "left",
          frischesBeforeRedeal: 2,
          raiseMinimumBidAfterFrisch: false,
          cancelledRound: "count",
        },
      }),
    );
    expect(config.rules.openingBidder).toBe("dealer");
    expect(config.rules.cancelledRound).toBe("count");
  });

  it("treats an explicit undefined rule as omitted", () => {
    const config = expectOk(
      createGameConfig(untrusted({ end: tenRounds, rules: { frischDirection: undefined } })),
    );
    expect(config.rules.frischDirection).toBe("right");
  });

  it("returns a frozen config that does not alias the input", () => {
    const end = { type: "rounds" as const, rounds: 5 };
    const config = expectOk(createGameConfig({ end }));
    expect(
      Object.isFrozen(config) && Object.isFrozen(config.end) && Object.isFrozen(config.rules),
    ).toBe(true);
    expect(config.end).not.toBe(end);
  });

  it.each([
    ["openingBidder", "left"],
    ["frischDirection", "across"],
    ["frischesBeforeRedeal", 4],
    ["raiseMinimumBidAfterFrisch", "yes"],
    ["cancelledRound", "skip"],
  ])("rejects an invalid %s value", (key, value) => {
    const errors = expectErrors(
      createGameConfig(untrusted({ end: tenRounds, rules: { [key]: value } })),
    );
    expect(errors).toEqual([
      expect.objectContaining({
        code: "INVALID_VALUE",
        field: `rules.${key}`,
        data: expect.objectContaining({ value }) as unknown,
      }),
    ]);
  });

  it("rejects unknown rule names", () => {
    const errors = expectErrors(
      createGameConfig(untrusted({ end: tenRounds, rules: { trumpBreaking: true } })),
    );
    expect(errors).toEqual([{ code: "UNKNOWN_FIELD", field: "rules.trumpBreaking", data: {} }]);
  });
});

describe("createGameConfig: end of game", () => {
  it.each([...ROUND_PRESETS, ROUNDS_MIN, ROUNDS_MAX])("accepts %d rounds", (rounds) => {
    expect(expectOk(createGameConfig({ end: { type: "rounds", rounds } })).end).toEqual({
      type: "rounds",
      rounds,
    });
  });

  it.each([...TARGET_PRESETS, TARGET_MIN, TARGET_MAX])("accepts target score %d", (target) => {
    expect(expectOk(createGameConfig({ end: { type: "targetScore", target } })).end).toEqual({
      type: "targetScore",
      target,
    });
  });

  // RULES.md edge case: Custom end-of-game value out of range
  it.each([0, 21, 100, -5])("rejects %d rounds as out of range", (rounds) => {
    expect(expectErrors(createGameConfig({ end: { type: "rounds", rounds } }))).toEqual([
      { code: "OUT_OF_RANGE", field: "end.rounds", data: { value: rounds, min: 1, max: 20 } },
    ]);
  });

  // RULES.md edge case: Custom end-of-game value out of range
  it.each([5, 10, 49, 501, 1000])("rejects target score %d as out of range", (target) => {
    expect(expectErrors(createGameConfig({ end: { type: "targetScore", target } }))).toEqual([
      { code: "OUT_OF_RANGE", field: "end.target", data: { value: target, min: 50, max: 500 } },
    ]);
  });

  it.each([5.5, Number.NaN, Number.POSITIVE_INFINITY, "10", undefined])(
    "rejects non-whole value %s",
    (value) => {
      const errors = expectErrors(
        createGameConfig(untrusted({ end: { type: "rounds", rounds: value } })),
      );
      expect(errors).toEqual([
        expect.objectContaining({ code: "NOT_INTEGER", field: "end.rounds" }),
      ]);
    },
  );

  it("rejects an unknown end-of-game type", () => {
    const errors = expectErrors(
      createGameConfig(untrusted({ end: { type: "time", minutes: 30 } })),
    );
    expect(errors).toEqual([expect.objectContaining({ code: "INVALID_VALUE", field: "end.type" })]);
  });

  it("accepts exactly the whole numbers in range", () => {
    fc.assert(
      fc.property(fc.integer({ min: -2000, max: 2000 }), (n) => {
        expect(createGameConfig({ end: { type: "rounds", rounds: n } }).ok).toBe(
          n >= ROUNDS_MIN && n <= ROUNDS_MAX,
        );
        expect(createGameConfig({ end: { type: "targetScore", target: n } }).ok).toBe(
          n >= TARGET_MIN && n <= TARGET_MAX,
        );
      }),
    );
  });
});

describe("createGameConfig: multiple problems", () => {
  it("reports every error at once", () => {
    const errors = expectErrors(
      createGameConfig(
        untrusted({
          end: { type: "targetScore", target: 5 },
          rules: { frischDirection: "up", cancelledRound: "never" },
        }),
      ),
    );
    expect(errors.map((error) => error.field)).toEqual([
      "end.target",
      "rules.frischDirection",
      "rules.cancelledRound",
    ]);
  });
});
