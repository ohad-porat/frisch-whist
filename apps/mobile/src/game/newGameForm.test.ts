import {
  DEFAULT_RULES,
  ROUND_PRESETS,
  ROUNDS_MAX,
  ROUNDS_MIN,
  TARGET_MAX,
  TARGET_MIN,
  TARGET_PRESETS,
} from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { parseGameSetup } from "../settings/settings";
import type { GameSetup } from "../settings";

import {
  BOT_SEATS,
  DEFAULT_GAME_SETUP,
  HUMAN_SEAT,
  type NewGameForm,
  botNames,
  buildSetup,
  commonBotLevel,
  endCondition,
  formFromSetup,
  newGameSeed,
  parseNumberText,
  setAllBotLevels,
  setBotLevel,
  setName,
  splitErrors,
} from "./newGameForm";

const DEFAULT_FORM = formFromSetup(null);

function custom(form: NewGameForm, text: string): NewGameForm {
  return form.endMode === "rounds"
    ? { ...form, rounds: { preset: null, customText: text } }
    : { ...form, target: { preset: null, customText: text } };
}

function errorsOfRules(rules: typeof DEFAULT_RULES) {
  const result = buildSetup(DEFAULT_FORM, rules);
  return result.ok ? [] : result.errors;
}

function errorsOf(form: NewGameForm) {
  const result = buildSetup(form, DEFAULT_RULES);
  return result.ok ? [] : result.errors;
}

describe("defaults", () => {
  it("starts a first game with 10 rounds and medium bots", () => {
    expect(DEFAULT_FORM.endMode).toBe("rounds");
    expect(endCondition(DEFAULT_FORM)).toEqual({ type: "rounds", rounds: 10 });
    expect(DEFAULT_FORM.botLevels).toEqual(["medium", "medium", "medium", "medium"]);
  });

  it("is a setup the engine and the settings parser accept", () => {
    const result = buildSetup(DEFAULT_FORM, DEFAULT_RULES);
    expect(result.ok).toBe(true);
    expect(parseGameSetup(DEFAULT_GAME_SETUP)).toEqual(DEFAULT_GAME_SETUP);
  });

  it("puts the human in seat 0 and bots in the other three", () => {
    expect(HUMAN_SEAT).toBe(0);
    expect(BOT_SEATS).toEqual([1, 2, 3]);
  });
});

describe("formFromSetup", () => {
  const saved: GameSetup = {
    config: {
      end: { type: "targetScore", target: 250 },
      rules: { ...DEFAULT_RULES, frischDirection: "rotating", cancelledRound: "count" },
    },
    humanSeat: 0,
    botLevels: ["medium", "easy", "medium", "easy"],
    names: ["", "Sarge", "The Cook", "Night Watch"],
  };

  it("restores a saved setup, custom value included", () => {
    const form = formFromSetup(saved);
    expect(form.endMode).toBe("targetScore");
    expect(form.target).toEqual({ preset: null, customText: "250" });
    expect(form.botLevels).toEqual(saved.botLevels);
  });

  it("selects a preset when the saved value is one", () => {
    const form = formFromSetup({ ...saved, config: { end: { type: "rounds", rounds: 5 } } });
    expect(form.rounds).toEqual({ preset: 5, customText: "" });
  });

  it("gives the other mode its default, so switching modes shows a sensible value", () => {
    const form = formFromSetup(saved);
    expect(endCondition({ ...form, endMode: "rounds" })).toEqual({ type: "rounds", rounds: 10 });
    const fromRounds = formFromSetup(DEFAULT_GAME_SETUP);
    expect(endCondition({ ...fromRounds, endMode: "targetScore" })).toEqual({
      type: "targetScore",
      target: 100,
    });
  });

  it("round-trips: a saved setup builds back to itself with the same house rules", () => {
    const result = buildSetup(formFromSetup(saved, saved.names), {
      ...DEFAULT_RULES,
      ...saved.config.rules,
    });
    expect(result.ok && result.setup).toEqual(saved);
  });

  it("takes the names it is given, not the saved setup's: each game draws new ones", () => {
    const fresh = botNames(["Bunk Boss", "Old Timer", "The Rookie"]);
    expect(formFromSetup(saved, fresh).names).toEqual(["", "Bunk Boss", "Old Timer", "The Rookie"]);
  });

  it("ignores the saved setup's house rules: new games use the current ones", () => {
    const result = buildSetup(formFromSetup(saved), DEFAULT_RULES);
    expect(result.ok && result.config.rules).toEqual(DEFAULT_RULES);
  });

  it("replaces a bot level the screen does not offer", () => {
    const form = formFromSetup({ ...saved, botLevels: ["random", "random", "easy", "random"] });
    expect(form.botLevels).toEqual(["medium", "medium", "easy", "medium"]);
  });
});

describe("game length", () => {
  it.each(ROUND_PRESETS)("accepts the %i-round preset", (rounds) => {
    const form = { ...DEFAULT_FORM, rounds: { preset: rounds, customText: "" } };
    expect(endCondition(form)).toEqual({ type: "rounds", rounds });
    expect(errorsOf(form)).toEqual([]);
  });

  it.each(TARGET_PRESETS)("accepts the %i-point preset", (target) => {
    const form: NewGameForm = {
      ...DEFAULT_FORM,
      endMode: "targetScore",
      target: { preset: target, customText: "" },
    };
    expect(endCondition(form)).toEqual({ type: "targetScore", target });
    expect(errorsOf(form)).toEqual([]);
  });

  it("keeps each mode's value when switching between them", () => {
    let form = custom(DEFAULT_FORM, "7");
    form = custom({ ...form, endMode: "targetScore" }, "300");
    expect(endCondition({ ...form, endMode: "rounds" })).toEqual({ type: "rounds", rounds: 7 });
    expect(endCondition(form)).toEqual({ type: "targetScore", target: 300 });
  });

  it("ignores the custom text while a preset is chosen", () => {
    const form = { ...DEFAULT_FORM, rounds: { preset: 5, customText: "999" } };
    expect(errorsOf(form)).toEqual([]);
  });

  it.each([
    ["rounds", String(ROUNDS_MIN)],
    ["rounds", String(ROUNDS_MAX)],
    ["rounds", " 12 "],
    ["targetScore", String(TARGET_MIN)],
    ["targetScore", String(TARGET_MAX)],
  ] as const)("accepts a custom %s value %j", (endMode, text) => {
    expect(errorsOf(custom({ ...DEFAULT_FORM, endMode }, text))).toEqual([]);
  });

  // The engine decides; these check the errors reach the screen by field.
  it.each([
    ["rounds", String(ROUNDS_MIN - 1), "OUT_OF_RANGE", "end.rounds"],
    ["rounds", String(ROUNDS_MAX + 1), "OUT_OF_RANGE", "end.rounds"],
    ["targetScore", String(TARGET_MIN - 1), "OUT_OF_RANGE", "end.target"],
    ["targetScore", String(TARGET_MAX + 1), "OUT_OF_RANGE", "end.target"],
    ["rounds", "2.5", "NOT_INTEGER", "end.rounds"],
    ["rounds", "", "NOT_INTEGER", "end.rounds"],
    ["rounds", "abc", "NOT_INTEGER", "end.rounds"],
    ["targetScore", "1e3", "NOT_INTEGER", "end.target"],
    ["targetScore", "-", "NOT_INTEGER", "end.target"],
  ] as const)("rejects a custom %s value %j with %s", (endMode, text, code, field) => {
    const errors = errorsOf(custom({ ...DEFAULT_FORM, endMode }, text));
    expect(errors.map((error) => [error.code, error.field])).toEqual([[code, field]]);
    expect(splitErrors(errors)).toEqual({ end: errors, other: [] });
  });

  it("parses only plain numbers", () => {
    expect(parseNumberText("15")).toBe(15);
    expect(parseNumberText(" 15 ")).toBe(15);
    expect(parseNumberText("-3")).toBe(-3);
    expect(parseNumberText("1.5")).toBe(1.5);
    for (const text of ["", " ", "1e2", "0x10", "1,5", "12a", "١٢"]) {
      expect(parseNumberText(text)).toBeNaN();
    }
  });
});

describe("opponents", () => {
  it("changes one seat", () => {
    const form = setBotLevel(DEFAULT_FORM, 2, "easy");
    expect(form.botLevels).toEqual(["medium", "medium", "easy", "medium"]);
    expect(commonBotLevel(form)).toBeNull();
  });

  it("sets every seat at once", () => {
    const form = setAllBotLevels(setBotLevel(DEFAULT_FORM, 2, "medium"), "easy");
    expect(form.botLevels).toEqual(["easy", "easy", "easy", "easy"]);
    expect(commonBotLevel(form)).toBe("easy");
  });

  it("ignores the human's own entry when looking for a common level", () => {
    const form = setBotLevel(setAllBotLevels(DEFAULT_FORM, "easy"), HUMAN_SEAT, "medium");
    expect(commonBotLevel(form)).toBe("easy");
  });

  it("saves the chosen levels in the setup", () => {
    const result = buildSetup(setBotLevel(DEFAULT_FORM, 3, "easy"), DEFAULT_RULES);
    expect(result.ok && result.setup.botLevels).toEqual(["medium", "medium", "medium", "easy"]);
  });
});

describe("house rules", () => {
  it("passes the house rules through the engine into the setup", () => {
    const rules = {
      ...DEFAULT_RULES,
      openingBidder: "dealer",
      raiseMinimumBidAfterFrisch: false,
    } as const;
    const result = buildSetup(DEFAULT_FORM, rules);
    expect(result.ok && result.config.rules).toEqual(rules);
    expect(result.ok && result.setup.config.rules).toEqual(rules);
  });

  it("reports invalid house rules apart from the game length", () => {
    const rules = { ...DEFAULT_RULES, frischesBeforeRedeal: 4 } as unknown as typeof DEFAULT_RULES;
    const errors = errorsOfRules(rules);
    expect(errors.map((error) => error.field)).toEqual(["rules.frischesBeforeRedeal"]);
    expect(splitErrors(errors)).toEqual({ end: [], other: errors });
  });

  it("does not change the form it was given", () => {
    setBotLevel(DEFAULT_FORM, 1, "easy");
    expect(DEFAULT_FORM).toEqual(formFromSetup(null));
  });
});

describe("newGameSeed", () => {
  it("gives a safe, non-negative integer for any random value", () => {
    for (const value of [0, 0.5, 0.999999999]) {
      const seed = newGameSeed(() => value);
      expect(Number.isSafeInteger(seed) && seed >= 0 && seed < 2 ** 32).toBe(true);
    }
  });
});

describe("names (A-21)", () => {
  const form = formFromSetup(null, botNames(["Sarge", "The Cook", "Night Watch"]));

  it("puts drawn names on the bot seats, in order", () => {
    expect(botNames(["Sarge", "The Cook", "Night Watch"])).toEqual([
      "",
      "Sarge",
      "The Cook",
      "Night Watch",
    ]);
    expect(botNames(["Sarge"])).toEqual(["", "Sarge", "", ""]);
  });

  it("edits one seat's name as typed", () => {
    expect(setName(form, 2, "  Dana ").names).toEqual(["", "Sarge", "  Dana ", "Night Watch"]);
  });

  it("starts the game with the names normalized", () => {
    const result = buildSetup(setName(form, 2, "  Dana   Levi "), DEFAULT_RULES);
    expect(result.ok && result.setup.names).toEqual(["", "Sarge", "Dana Levi", "Night Watch"]);
  });

  it("gives an empty name a spare one that is not already at the table", () => {
    const blank = setName(setName(form, 1, "  "), 3, "");
    const result = buildSetup(blank, DEFAULT_RULES, ["The Cook", "Bunk Boss", "Old Timer"]);
    expect(result.ok && result.setup.names).toEqual(["", "Bunk Boss", "The Cook", "Old Timer"]);
  });

  it("never names the human: they are always You", () => {
    const result = buildSetup(setName(form, HUMAN_SEAT, "Me"), DEFAULT_RULES);
    expect(result.ok && result.setup.names[HUMAN_SEAT]).toBe("");
  });
});
