import { describe, expect, it } from "vitest";

import { LANGUAGE_CODES } from "../i18n/registry";
import { createTranslator } from "../i18n/translate";

import { NAME_BANKS } from "./banks";
import { MAX_NAME_LENGTH, NO_NAMES, normalizeName, parsePlayerNames, pickNames } from "./names";

const en = createTranslator("en");

/** A fixed sequence of "random" numbers, for repeatable draws. */
function sequence(...values: number[]): () => number {
  let index = 0;
  return () => values[index++ % values.length] ?? 0;
}

describe("name banks", () => {
  it.each(Object.entries(NAME_BANKS))("%s: names are short, trimmed and unique", (_, bank) => {
    expect(bank.length).toBeGreaterThanOrEqual(3);
    expect(new Set(bank).size).toBe(bank.length);
    for (const name of bank) {
      expect(normalizeName(name)).toBe(name);
    }
  });

  it("has a bank for every language the app ships with now", () => {
    for (const code of LANGUAGE_CODES) {
      expect(NAME_BANKS[code]).toBeDefined();
    }
  });
});

describe("pickNames", () => {
  it("draws different names from the language's bank", () => {
    const names = pickNames(en, "he", 3, { random: sequence(0, 0, 0) });
    expect(names).toHaveLength(3);
    expect(new Set(names).size).toBe(3);
    for (const name of names) {
      expect(NAME_BANKS.he).toContain(name);
    }
  });

  it("depends on the random numbers it gets", () => {
    const first = pickNames(en, "en", 3, { random: sequence(0) });
    const last = pickNames(en, "en", 3, { random: sequence(0.999) });
    expect(first).toEqual(NAME_BANKS.en?.slice(0, 3));
    expect(last).not.toEqual(first);
  });

  it("skips names to avoid", () => {
    const bank = NAME_BANKS.en ?? [];
    const avoid = bank.slice(0, bank.length - 2);
    expect(pickNames(en, "en", 3, { avoid }).sort()).toEqual(bank.slice(-2).sort());
  });

  it("numbers the players for a language without a bank", () => {
    // Every shipped language has a bank, so remove one for this test.
    const saved = NAME_BANKS.en;
    (NAME_BANKS as Record<string, readonly string[] | undefined>).en = undefined;
    try {
      expect(pickNames(en, "en", 3)).toEqual(["Player 2", "Player 3", "Player 4"]);
    } finally {
      (NAME_BANKS as Record<string, readonly string[] | undefined>).en = saved;
    }
  });
});

describe("normalizeName", () => {
  it("trims, collapses spaces and keeps at most MAX_NAME_LENGTH characters", () => {
    expect(normalizeName("  Dana   Levi \n")).toBe("Dana Levi");
    expect(normalizeName("x".repeat(MAX_NAME_LENGTH + 5))).toHaveLength(MAX_NAME_LENGTH);
    expect(normalizeName("   ")).toBe("");
  });

  it("does not split a character made of two code units", () => {
    const name = normalizeName("🂡".repeat(MAX_NAME_LENGTH + 1));
    expect(Array.from(name)).toHaveLength(MAX_NAME_LENGTH);
  });
});

describe("parsePlayerNames", () => {
  it("keeps valid names, normalized", () => {
    expect(parsePlayerNames(["", " Sarge ", "The Cook", "Night Watch"])).toEqual([
      "",
      "Sarge",
      "The Cook",
      "Night Watch",
    ]);
  });

  it("treats anything malformed as no names, so older setups still load", () => {
    expect(parsePlayerNames(undefined)).toEqual(NO_NAMES);
    expect(parsePlayerNames(["a", "b"])).toEqual(NO_NAMES);
    expect(parsePlayerNames(["", 7, null, "Sarge"])).toEqual(["", "", "", "Sarge"]);
  });
});
