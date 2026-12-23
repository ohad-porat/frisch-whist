import { describe, expect, it } from "vitest";

import { FULL_HAND, handWidth, isCompactTable, tableSizes } from "./tableSizes";

/** Table widths inside 16 pt of padding on each side. */
const SCREENS = {
  iPhoneSE: 375 - 32,
  iPhone18Pro: 402 - 32,
  iPadAir11: 820 - 32,
} as const;

describe("tableSizes", () => {
  it.each(Object.entries(SCREENS))("fits a full hand across %s", (_name, width) => {
    const sizes = tableSizes(width);
    expect(handWidth(sizes, FULL_HAND)).toBeLessThanOrEqual(width);
    // Each card's corner stays visible under the next one.
    expect(sizes.handStep).toBeGreaterThanOrEqual(sizes.handCardWidth * 0.42 - 0.1);
  });

  it("uses the width of a small phone for the hand", () => {
    const sizes = tableSizes(SCREENS.iPhoneSE);
    expect(sizes.handCardWidth).toBe(56);
    expect(sizes.trickCardWidth).toBe(58);
  });

  it("stops growing on a tablet", () => {
    const sizes = tableSizes(SCREENS.iPadAir11);
    expect(sizes.handCardWidth).toBe(100);
    expect(sizes.trickCardWidth).toBe(96);
    expect(sizes.handStep).toBeLessThanOrEqual(sizes.handCardWidth * 0.7);
  });

  it("leaves room for the trick between the side panels", () => {
    for (const width of Object.values(SCREENS)) {
      const sizes = tableSizes(width);
      // The trick is a cross about 2.1 cards wide.
      expect(2 * sizes.sidePanelWidth + 2.1 * sizes.trickCardWidth).toBeLessThanOrEqual(width);
    }
  });

  it("measures a hand of any size", () => {
    const sizes = tableSizes(SCREENS.iPhoneSE);
    expect(handWidth(sizes, 0)).toBe(0);
    expect(handWidth(sizes, 1)).toBe(sizes.handCardWidth);
  });
});

describe("isCompactTable", () => {
  /** Table heights: the screen without the status bar, header and navigation bar. */
  it.each([
    ["a 16:9 Android phone, three-button navigation", 603],
    ["a 360 x 800 Android phone, three-button navigation", 672],
    ["an iPhone SE", 667 - 20 - 44],
  ])("is compact on %s", (_name, height) => {
    expect(isCompactTable(height)).toBe(true);
  });

  it.each([
    ["a 412 x 923 Android phone, gesture navigation", 809],
    ["a 412 x 923 Android phone, three-button navigation", 785],
    ["an iPhone 18 Pro", 874 - 59 - 44 - 34],
  ])("keeps the full layout on %s", (_name, height) => {
    expect(isCompactTable(height)).toBe(false);
  });
});
