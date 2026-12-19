import { describe, expect, it } from "vitest";

import { LANGUAGES, LANGUAGE_CODES } from "../i18n/registry";

import { FONT_FAMILIES, bundledWeight, childrenText, fontFamily, scriptOfText } from "./fonts";

describe("scriptOfText", () => {
  it("takes the language's font for text without Hebrew letters", () => {
    expect(scriptOfText("Dana", "latin")).toBe("latin");
    expect(scriptOfText("−46", "hebrew")).toBe("hebrew");
    expect(scriptOfText("", "latin")).toBe("latin");
  });

  it("takes Heebo for any text with a Hebrew letter, in any language", () => {
    expect(scriptOfText("השוקו מהשק״ם", "latin")).toBe("hebrew");
    expect(scriptOfText("You and אפס בטוח", "latin")).toBe("hebrew");
    // Presentation forms, such as a precomposed shin with a dot.
    expect(scriptOfText("\uFB2A", "latin")).toBe("hebrew");
  });
});

describe("bundledWeight", () => {
  it("maps every React Native weight to the nearest bundled file", () => {
    expect(bundledWeight(undefined)).toBe("400");
    expect(bundledWeight("normal")).toBe("400");
    expect(bundledWeight("500")).toBe("400");
    expect(bundledWeight("600")).toBe("600");
    expect(bundledWeight("bold")).toBe("700");
    expect(bundledWeight(700)).toBe("700");
    expect(bundledWeight("800")).toBe("800");
    expect(bundledWeight("900")).toBe("800");
  });
});

describe("fontFamily", () => {
  it("names a different family for each script and weight", () => {
    const names = Object.values(FONT_FAMILIES).flatMap((weights) => Object.values(weights));
    expect(new Set(names).size).toBe(names.length);
    expect(fontFamily("latin", "700")).toBe("Inter-Bold");
    expect(fontFamily("hebrew", "400")).toBe("Heebo-Regular");
  });

  it.each(LANGUAGE_CODES)("has fonts for %s", (code) => {
    expect(FONT_FAMILIES[LANGUAGES[code].script]).toBeDefined();
  });
});

describe("childrenText", () => {
  it("joins strings and numbers and skips elements", () => {
    expect(childrenText("Tricks")).toBe("Tricks");
    expect(childrenText(["Score ", 12])).toBe("Score 12");
    expect(childrenText([{ type: "View" }, "דנה"])).toBe("דנה");
    expect(childrenText(null)).toBe("");
  });
});
