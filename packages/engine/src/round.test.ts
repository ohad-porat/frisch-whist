import { describe, expect, it } from "vitest";

import { DEFAULT_RULES } from "./config.js";
import { frischDirection, openingBidder } from "./round.js";

describe("openingBidder", () => {
  it("is the player to the dealer's right by default", () => {
    expect(openingBidder(DEFAULT_RULES, 0)).toBe(1);
    expect(openingBidder(DEFAULT_RULES, 3)).toBe(0);
  });

  it("is the dealer when configured", () => {
    expect(openingBidder({ ...DEFAULT_RULES, openingBidder: "dealer" }, 2)).toBe(2);
  });
});

describe("frischDirection", () => {
  it("always passes right by default", () => {
    expect([1, 2, 3].map((n) => frischDirection(DEFAULT_RULES, n))).toEqual([
      "right",
      "right",
      "right",
    ]);
  });

  it("always passes left when configured", () => {
    const rules = { ...DEFAULT_RULES, frischDirection: "left" as const };
    expect([1, 2, 3].map((n) => frischDirection(rules, n))).toEqual(["left", "left", "left"]);
  });

  // RULES.md edge case: rotating direction passes right, across, left.
  it("rotates right, across, left when configured", () => {
    const rules = { ...DEFAULT_RULES, frischDirection: "rotating" as const };
    expect([1, 2, 3].map((n) => frischDirection(rules, n))).toEqual(["right", "across", "left"]);
  });
});
