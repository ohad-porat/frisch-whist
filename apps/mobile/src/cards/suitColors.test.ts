import { SUITS } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { DECK_COLORS } from "../settings/settings";
import { contrastRatio } from "../theme/contrast";
import { PALETTES } from "../theme/tokens";

import { type SuitSurface, suitColorOn } from "./suitColors";

/** WCAG AA for graphics and large text: suit symbols are drawn large or as signs. */
const MIN_CONTRAST = 3;

/** Every background the app draws a coloured suit symbol on. */
const BACKGROUNDS: Readonly<Record<SuitSurface, readonly string[]>> = {
  light: [PALETTES.light.surface],
  dark: [PALETTES.dark.surface],
  gold: [PALETTES.light.accent, PALETTES.dark.accent, PALETTES.light.tableHighlight],
};

describe.each(Object.keys(BACKGROUNDS) as SuitSurface[])("suit colours on %s", (surface) => {
  it.each(DECK_COLORS)("stand out from the background (%s colours)", (deckColors) => {
    for (const suit of SUITS) {
      for (const background of BACKGROUNDS[surface]) {
        expect(
          contrastRatio(suitColorOn(surface, suit, deckColors), background),
          `suit ${String(suit)} on ${background}`,
        ).toBeGreaterThanOrEqual(MIN_CONTRAST);
      }
    }
  });

  it("are two or four different colours, by the setting", () => {
    const count = (deckColors: "two" | "four") =>
      new Set(SUITS.map((suit) => suitColorOn(surface, suit, deckColors))).size;
    expect(count("two")).toBe(2);
    expect(count("four")).toBe(4);
  });
});
