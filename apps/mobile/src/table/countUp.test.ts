import { describe, expect, it } from "vitest";

import { countValue } from "./countUp";

describe("countValue", () => {
  it("starts at the old value and lands on the new one", () => {
    expect(countValue(10, 36, 0)).toBe(10);
    expect(countValue(10, 36, 1)).toBe(36);
    expect(countValue(10, -20, 1)).toBe(-20);
  });

  it("moves most of the way early, then slows into place", () => {
    expect(countValue(0, 100, 0.5)).toBe(88);
  });

  it("stays within the two values whatever the progress", () => {
    expect(countValue(0, 50, -1)).toBe(0);
    expect(countValue(0, 50, 2)).toBe(50);
  });
});
