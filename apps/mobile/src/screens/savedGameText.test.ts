import { describe, expect, it } from "vitest";

import type { SavedGameSummary } from "../game/savedGame";
import { createTranslator } from "../i18n/translate";

import { savedGameText } from "./savedGameText";

const en = createTranslator("en");
const he = createTranslator("he");

const summary: SavedGameSummary = {
  progress: { kind: "rounds", round: 7, rounds: 10 },
  place: 2,
  tied: false,
  score: 84,
};

/** Without the marks that keep a number's sign beside it in right-to-left text. */
const plain = (text: string) => text.replaceAll("\u200e", "");

describe("savedGameText", () => {
  it("names the round, the place and the score", () => {
    expect(plain(savedGameText(en, summary))).toBe("Round 7 of 10 · 2nd place · 84 pts");
    expect(plain(savedGameText(he, summary))).toBe("סיבוב 7 מתוך 10 · מקום 2 · 84 נק׳");
  });

  it("names only the round in a game to a target score", () => {
    const target = {
      ...summary,
      progress: { kind: "targetScore", round: 3, target: 150 },
    } as const;
    expect(plain(savedGameText(en, target))).toBe("Round 3 · 2nd place · 84 pts");
  });

  it("says a shared place is a tie", () => {
    expect(plain(savedGameText(en, { ...summary, place: 1, tied: true }))).toBe(
      "Round 7 of 10 · Tied for 1st · 84 pts",
    );
    expect(plain(savedGameText(he, { ...summary, place: 3, tied: true }))).toContain(
      "תיקו במקום 3",
    );
  });

  it("writes a negative score with a minus sign kept beside its number", () => {
    const text = savedGameText(he, { ...summary, place: 4, score: -46 });
    expect(text).toContain("\u200e\u221246\u200e");
    expect(plain(text)).toBe("סיבוב 7 מתוך 10 · מקום 4 · \u221246 נק׳");
  });
});
