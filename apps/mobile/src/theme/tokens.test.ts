import { describe, expect, it } from "vitest";

import { contrastRatio, relativeLuminance } from "./contrast";
import { type ColorScheme, LARGE_TEXT_PAIRS, PALETTES, TEXT_PAIRS, createTheme } from "./tokens";

const WCAG_AA_TEXT = 4.5;
const WCAG_AA_LARGE_TEXT = 3;

describe("contrastRatio", () => {
  it("matches the WCAG reference values", () => {
    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#ffffff")).toBe(1);
    expect(contrastRatio("#000000", "#ffffff")).toBe(21);
    expect(contrastRatio("#ffffff", "#000000")).toBe(21);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
    // #767676 on white is the classic "just passes AA" grey.
    expect(contrastRatio("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
  });

  it("rejects colors that are not #rrggbb", () => {
    expect(() => relativeLuminance("#fff")).toThrow();
    expect(() => relativeLuminance("red")).toThrow();
  });
});

describe.each(Object.keys(PALETTES) as ColorScheme[])("%s palette", (scheme) => {
  const palette = PALETTES[scheme];

  it.each(TEXT_PAIRS)("%s on %s meets WCAG AA", (foreground, background) => {
    expect(contrastRatio(palette[foreground], palette[background])).toBeGreaterThanOrEqual(
      WCAG_AA_TEXT,
    );
  });

  it.each(LARGE_TEXT_PAIRS)("%s on %s meets WCAG AA for large text", (foreground, background) => {
    expect(contrastRatio(palette[foreground], palette[background])).toBeGreaterThanOrEqual(
      WCAG_AA_LARGE_TEXT,
    );
  });

  it("is what createTheme uses", () => {
    expect(createTheme(scheme)).toMatchObject({ scheme, colors: palette });
  });
});
