import { DEFAULT_RULES } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import {
  ANIMATION_SPEEDS,
  DEFAULT_SETTINGS,
  type GameSetup,
  SETTINGS_VERSION,
  type Settings,
  animationDurationFactor,
  botDelayMs,
  changedRuleCount,
  parseGameSetup,
  parseHouseRules,
  parseSettings,
  resolveColorScheme,
  serializeSettings,
} from "./settings";
import { type KeyValueStorage, SETTINGS_KEY, loadSettings, saveSettings } from "./settingsStore";

const SETUP: GameSetup = {
  config: {
    end: { type: "rounds", rounds: 10 },
    rules: { ...DEFAULT_RULES, frischesBeforeRedeal: 2 },
  },
  humanSeat: 2,
  botLevels: ["easy", "medium", "easy", "medium"],
  names: ["Sarge", "The Cook", "", "Night Watch"],
};

const CUSTOM: Settings = {
  appearance: "dark",
  animationSpeed: "fast",
  cardBack: "blue",
  deckColors: "four",
  houseRules: { ...DEFAULT_RULES, frischDirection: "left", cancelledRound: "count" },
  sound: false,
  haptics: false,
  seenTips: ["auction", "play"],
  lastGameSetup: SETUP,
};

/** Stored JSON with some fields replaced. */
function stored(fields: Readonly<Record<string, unknown>>): string {
  return JSON.stringify({ version: SETTINGS_VERSION, ...CUSTOM, ...fields });
}

class MemoryStorage implements KeyValueStorage {
  readonly items = new Map<string, string>();
  failReads = false;
  failWrites = false;

  getItem(key: string): Promise<string | null> {
    if (this.failReads) {
      return Promise.reject(new Error("read failed"));
    }
    return Promise.resolve(this.items.get(key) ?? null);
  }

  setItem(key: string, value: string): Promise<void> {
    if (this.failWrites) {
      return Promise.reject(new Error("write failed"));
    }
    this.items.set(key, value);
    return Promise.resolve();
  }
}

describe("parseSettings", () => {
  it("round-trips through serializeSettings", () => {
    expect(parseSettings(serializeSettings(CUSTOM))).toEqual(CUSTOM);
    expect(parseSettings(serializeSettings(DEFAULT_SETTINGS))).toEqual(DEFAULT_SETTINGS);
  });

  it("gives the defaults when nothing is stored", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
  });

  it.each(["", "{", "not json", "null", "42", '"dark"', "[]"])(
    "gives the defaults for unusable data %j",
    (raw) => {
      expect(parseSettings(raw)).toEqual(DEFAULT_SETTINGS);
    },
  );

  it("gives the defaults for a missing or unknown version", () => {
    const { version: _version, ...noVersion } = JSON.parse(stored({})) as Record<string, unknown>;
    expect(parseSettings(JSON.stringify(noVersion))).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(stored({ version: SETTINGS_VERSION + 1 }))).toEqual(DEFAULT_SETTINGS);
  });

  it.each([
    ["appearance", "purple"],
    ["appearance", 1],
    ["animationSpeed", "instant"],
    ["animationSpeed", null],
    ["cardBack", "green"],
    ["cardBack", true],
    ["deckColors", "three"],
    ["deckColors", 4],
    ["sound", "yes"],
    ["sound", 0],
    ["haptics", "on"],
    ["haptics", null],
    ["seenTips", "auction"],
  ] as const)("resets only an invalid %s (%j) to its default", (field, value) => {
    expect(parseSettings(stored({ [field]: value }))).toEqual({
      ...CUSTOM,
      [field]: DEFAULT_SETTINGS[field],
    });
  });

  it("resets a missing field to its default and ignores unknown ones", () => {
    const { sound: _sound, ...rest } = CUSTOM;
    const raw = JSON.stringify({ version: SETTINGS_VERSION, ...rest, extra: "ignored" });
    expect(parseSettings(raw)).toEqual({ ...CUSTOM, sound: DEFAULT_SETTINGS.sound });
  });

  it("drops only an invalid game setup", () => {
    const badSetup = { ...SETUP, humanSeat: 4 };
    expect(parseSettings(stored({ lastGameSetup: badSetup }))).toEqual({
      ...CUSTOM,
      lastGameSetup: null,
    });
  });
});

describe("parseHouseRules", () => {
  it("accepts valid rules", () => {
    expect(parseHouseRules(CUSTOM.houseRules)).toEqual(CUSTOM.houseRules);
  });

  it("gives a rule missing from storage its standard value", () => {
    expect(parseHouseRules({ frischDirection: "rotating" })).toEqual({
      ...DEFAULT_RULES,
      frischDirection: "rotating",
    });
  });

  it.each<[string, unknown]>([
    ["nothing", undefined],
    ["an array", []],
    ["a value the engine rejects", { frischesBeforeRedeal: 4 }],
    ["a rule the engine does not know", { removedRule: true }],
  ])("rejects %s", (_name, raw) => {
    expect(parseHouseRules(raw)).toBeNull();
  });

  it("resets only invalid house rules in stored settings", () => {
    expect(parseSettings(stored({ houseRules: { frischDirection: "up" } }))).toEqual({
      ...CUSTOM,
      houseRules: DEFAULT_RULES,
    });
  });

  it("counts the rules that differ from the standard ones", () => {
    expect(changedRuleCount(DEFAULT_RULES)).toBe(0);
    expect(changedRuleCount(CUSTOM.houseRules)).toBe(2);
  });
});

describe("parseGameSetup", () => {
  it("accepts a valid setup", () => {
    expect(parseGameSetup(SETUP)).toEqual(SETUP);
  });

  it("fills omitted house rules with the engine defaults", () => {
    const setup = parseGameSetup({
      ...SETUP,
      config: { end: { type: "targetScore", target: 100 } },
    });
    expect(setup?.config).toEqual({
      end: { type: "targetScore", target: 100 },
      rules: DEFAULT_RULES,
    });
  });

  it.each<[string, unknown]>([
    ["nothing", undefined],
    ["null", null],
    ["an array", [SETUP]],
    ["a seat out of range", { ...SETUP, humanSeat: 4 }],
    ["a fractional seat", { ...SETUP, humanSeat: 1.5 }],
    ["a missing seat", { config: SETUP.config, botLevels: SETUP.botLevels }],
    ["an unknown bot level", { ...SETUP, botLevels: ["easy", "easy", "easy", "godlike"] }],
    ["three bot levels", { ...SETUP, botLevels: ["easy", "easy", "easy"] }],
    ["five bot levels", { ...SETUP, botLevels: ["easy", "easy", "easy", "easy", "easy"] }],
    ["bot levels as an object", { ...SETUP, botLevels: { 0: "easy" } }],
    ["no config", { ...SETUP, config: undefined }],
    ["no end condition", { ...SETUP, config: {} }],
    ["an end condition that is not an object", { ...SETUP, config: { end: "rounds" } }],
    ["rules that are not an object", { ...SETUP, config: { ...SETUP.config, rules: [] } }],
  ])("rejects %s", (_name, raw) => {
    expect(parseGameSetup(raw)).toBeNull();
  });

  // The engine's validation decides; these are cases it rejects.
  it.each<[string, unknown]>([
    ["too many rounds", { type: "rounds", rounds: 21 }],
    ["a fractional target", { type: "targetScore", target: 99.5 }],
    ["an unknown end type", { type: "forever" }],
  ])("rejects %s, as the engine does", (_name, end) => {
    expect(parseGameSetup({ ...SETUP, config: { end } })).toBeNull();
  });

  it("rejects house rules the engine rejects", () => {
    const withRules = (rules: unknown) => ({ ...SETUP, config: { end: SETUP.config.end, rules } });
    expect(parseGameSetup(withRules({ frischesBeforeRedeal: 4 }))).toBeNull();
    expect(parseGameSetup(withRules({ removedRule: true }))).toBeNull();
  });
});

describe("derived values", () => {
  it("follows the device only when the appearance is system", () => {
    expect(resolveColorScheme("system", "dark")).toBe("dark");
    expect(resolveColorScheme("system", "light")).toBe("light");
    expect(resolveColorScheme("system", null)).toBe("light");
    expect(resolveColorScheme("system", undefined)).toBe("light");
    expect(resolveColorScheme("light", "dark")).toBe("light");
    expect(resolveColorScheme("dark", "light")).toBe("dark");
  });

  it("makes animations and bot pauses shorter as the speed goes up", () => {
    const factors = ANIMATION_SPEEDS.map(animationDurationFactor);
    const delays = ANIMATION_SPEEDS.map(botDelayMs);
    expect(animationDurationFactor("normal")).toBe(1);
    for (let i = 1; i < ANIMATION_SPEEDS.length; i++) {
      expect(factors[i]).toBeLessThan(factors[i - 1] ?? Infinity);
      expect(delays[i]).toBeLessThan(delays[i - 1] ?? Infinity);
    }
    for (const delay of delays) {
      expect(Number.isInteger(delay) && delay > 0).toBe(true);
    }
  });
});

describe("settings store", () => {
  it("loads the defaults from empty storage", async () => {
    expect(await loadSettings(new MemoryStorage())).toEqual(DEFAULT_SETTINGS);
  });

  it("loads what it saved, under its own key", async () => {
    const storage = new MemoryStorage();
    await saveSettings(storage, CUSTOM);
    expect([...storage.items.keys()]).toEqual([SETTINGS_KEY]);
    expect(await loadSettings(storage)).toEqual(CUSTOM);
  });

  it("keeps the other fields when one changes", async () => {
    const storage = new MemoryStorage();
    await saveSettings(storage, CUSTOM);
    await saveSettings(storage, { ...(await loadSettings(storage)), appearance: "light" });
    expect(await loadSettings(storage)).toEqual({ ...CUSTOM, appearance: "light" });
  });

  it("loads the defaults when storage cannot be read", async () => {
    const storage = new MemoryStorage();
    await saveSettings(storage, CUSTOM);
    storage.failReads = true;
    expect(await loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
  });

  it("reports a failed write and keeps the previous value", async () => {
    const storage = new MemoryStorage();
    await saveSettings(storage, CUSTOM);
    storage.failWrites = true;
    await expect(saveSettings(storage, DEFAULT_SETTINGS)).rejects.toThrow("write failed");
    expect(await loadSettings(storage)).toEqual(CUSTOM);
  });
});
