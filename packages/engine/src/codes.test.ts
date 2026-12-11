import { describe, expect, it } from "vitest";

import { ACTION_ERROR_CODES, ILLEGAL_ACTION_REASONS } from "./actions.js";
import { CONFIG_ERROR_CODES, RULE_OPTIONS } from "./config.js";
import { GAME_EVENT_TYPES } from "./events.js";
import { RECORD_ERROR_CODES } from "./replay.js";
import { eventLog, randomGame, testConfig } from "./test-utils.js";

/**
 * The runtime code lists let apps check they translate every code. The
 * compiler ties each list to its type; these tests guard the lists' contents.
 */

const LISTS = {
  ACTION_ERROR_CODES,
  ILLEGAL_ACTION_REASONS,
  CONFIG_ERROR_CODES,
  RECORD_ERROR_CODES,
  GAME_EVENT_TYPES,
} as const;

describe.each(Object.entries(LISTS))("%s", (_name, list: readonly string[]) => {
  it("is non-empty and has no duplicates", () => {
    expect(list.length).toBeGreaterThan(0);
    expect(new Set(list).size).toBe(list.length);
  });
});

describe("GAME_EVENT_TYPES", () => {
  it("contains every event type random games emit, and nothing they never emit", () => {
    const seen = new Set<string>();
    // Cancelled rounds are counted or not depending on the house rule; try both.
    for (const cancelledRound of RULE_OPTIONS.cancelledRound) {
      for (let seed = 1; seed <= 40; seed++) {
        const game = randomGame(testConfig({ cancelledRound }), seed);
        for (const event of eventLog(game)) {
          seen.add(event.type);
        }
      }
    }
    expect([...seen].sort()).toEqual([...GAME_EVENT_TYPES].sort());
  });
});
