import { describe, expect, it } from "vitest";

import appJson from "../../app.json";

import { detectLanguage } from "./detectLanguage";
import { FALLBACK_LANGUAGE, LANGUAGES, LANGUAGE_CODES, isLanguageCode } from "./registry";
import { decideStartup, needsDirectionChange } from "./startup";
import { createTranslator, interpolate } from "./translate";

const PLURAL_CATEGORIES: readonly string[] = ["zero", "one", "two", "few", "many", "other"];

type Node = string | { readonly [key: string]: Node };

function isPluralNode(node: Node): node is Readonly<Record<string, string>> {
  return typeof node === "object" && typeof node.other === "string";
}

/** Every message path in a translation tree, with its value. */
function messages(node: Node, prefix = ""): Map<string, Node> {
  const result = new Map<string, Node>();
  if (typeof node === "string" || isPluralNode(node)) {
    result.set(prefix, node);
    return result;
  }
  for (const [key, child] of Object.entries(node)) {
    for (const [path, value] of messages(child, prefix === "" ? key : `${prefix}.${key}`)) {
      result.set(path, value);
    }
  }
  return result;
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").sort();
}

/** All wordings of a message: the string itself, or every plural form. */
function wordings(node: Node): string[] {
  return typeof node === "string" ? [node] : Object.values(node as Record<string, string>);
}

const english = messages(LANGUAGES.en.messages);

describe.each(LANGUAGE_CODES)("language %s", (code) => {
  const language = LANGUAGES[code];
  const own = messages(language.messages);

  it("has exactly the English keys", () => {
    expect([...own.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it("has no empty message", () => {
    for (const [path, node] of own) {
      for (const text of wordings(node)) {
        expect(text.trim(), path).not.toBe("");
      }
    }
  });

  it("uses the same placeholders as English", () => {
    for (const [path, node] of own) {
      const englishNode = english.get(path);
      if (englishNode === undefined) {
        continue;
      }
      const expected = new Set(wordings(englishNode).flatMap(placeholders));
      for (const text of wordings(node)) {
        for (const name of placeholders(text)) {
          expect(expected.has(name), `${path}: unknown {${name}}`).toBe(true);
        }
      }
    }
  });

  it("gives every plural the categories its plural rules use, and no others", () => {
    const required = new Intl.PluralRules(code).resolvedOptions().pluralCategories;
    for (const [path, node] of own) {
      if (typeof node === "string") {
        continue;
      }
      const keys = Object.keys(node);
      for (const category of required) {
        expect(keys, `${path} lacks "${category}"`).toContain(category);
      }
      for (const key of keys) {
        expect(PLURAL_CATEGORIES, `${path} has "${key}"`).toContain(key);
      }
    }
  });

  it("has a direction and a name", () => {
    expect(["ltr", "rtl"]).toContain(language.direction);
    expect(language.nativeName.trim()).not.toBe("");
  });
});

describe("app.json", () => {
  it("lists every registered language as a supported locale", () => {
    const plugins: readonly unknown[] = appJson.expo.plugins;
    const localization = plugins.find(
      (plugin): plugin is [string, { supportedLocales: { ios: string[]; android: string[] } }] =>
        Array.isArray(plugin) && plugin[0] === "expo-localization",
    );
    expect(localization).toBeDefined();
    const locales = localization?.[1].supportedLocales;
    expect([...(locales?.ios ?? [])].sort()).toEqual([...LANGUAGE_CODES].sort());
    expect([...(locales?.android ?? [])].sort()).toEqual([...LANGUAGE_CODES].sort());
  });

  // The name under the icon (R-04) is the translated app title.
  it.each(LANGUAGE_CODES)("names the app in %s as its translation does", (code) => {
    const locales: Readonly<Record<string, unknown>> = appJson.expo.locales;
    const title = LANGUAGES[code].messages.app.title;
    expect(locales[code]).toEqual({
      ios: { CFBundleDisplayName: title },
      android: { app_name: title },
    });
  });

  it("names the app in English by default", () => {
    expect(appJson.expo.name).toBe(LANGUAGES[FALLBACK_LANGUAGE].messages.app.title);
  });
});

describe("interpolate", () => {
  it("replaces known placeholders and keeps unknown ones", () => {
    expect(interpolate("{a} and {b}", { a: 1 })).toBe("1 and {b}");
  });
});

describe("createTranslator", () => {
  it("translates plain messages", () => {
    expect(createTranslator("en")("app.title")).toBe("Frisch Whist");
    expect(createTranslator("he")("app.title")).toBe("וויסט ישראלי");
  });

  it("picks English plural forms", () => {
    const t = createTranslator("en");
    expect(t("events.declared.player", { player: "Dana", count: 1 })).toBe("Dana declared 1 trick");
    expect(t("events.declared.player", { player: "Dana", count: 13 })).toBe(
      "Dana declared 13 tricks",
    );
  });

  it("picks Hebrew one, two and other forms", () => {
    const t = createTranslator("he");
    const forms: Record<number, "one" | "two" | "other"> = { 1: "one", 2: "two", 13: "other" };
    for (const [count, category] of Object.entries(forms)) {
      const expected = LANGUAGES.he.messages.events.declared.player[category]
        .replace("{player}", "דנה")
        .replace("{count}", count);
      expect(t("events.declared.player", { player: "דנה", count: Number(count) })).toBe(expected);
    }
  });
});

describe("detectLanguage", () => {
  const locale = (languageTag: string, languageCode: string | null = null) => ({
    languageTag,
    languageCode,
  });

  it("takes the first supported language in the device's order", () => {
    expect(
      detectLanguage([locale("fr-FR", "fr"), locale("he-IL", "he"), locale("en-US", "en")]),
    ).toBe("he");
  });

  it("ignores region and reads the tag when the code is missing", () => {
    expect(detectLanguage([locale("en-GB")])).toBe("en");
    expect(detectLanguage([locale("he_IL")])).toBe("he");
  });

  it("maps the legacy Hebrew code iw", () => {
    expect(detectLanguage([locale("iw-IL", "iw")])).toBe("he");
  });

  it("falls back to English", () => {
    expect(detectLanguage([locale("fr-FR", "fr")])).toBe(FALLBACK_LANGUAGE);
    expect(detectLanguage([])).toBe(FALLBACK_LANGUAGE);
  });
});

describe("decideStartup", () => {
  const hebrewDevice = [{ languageTag: "he-IL", languageCode: "he" }];
  const englishDevice = [{ languageTag: "en-US", languageCode: "en" }];

  it("prefers the stored choice over the device language", () => {
    expect(
      decideStartup({
        stored: "en",
        deviceLocales: hebrewDevice,
        isRtl: false,
        reloadAttempted: false,
      }),
    ).toEqual({ kind: "render", language: "en" });
  });

  it("ignores an invalid stored value", () => {
    expect(
      decideStartup({
        stored: "xx",
        deviceLocales: hebrewDevice,
        isRtl: true,
        reloadAttempted: false,
      }),
    ).toEqual({ kind: "render", language: "he" });
    expect(isLanguageCode("xx")).toBe(false);
  });

  it("reloads when the direction does not match the language", () => {
    expect(
      decideStartup({
        stored: "he",
        deviceLocales: englishDevice,
        isRtl: false,
        reloadAttempted: false,
      }),
    ).toEqual({ kind: "reload", language: "he" });
  });

  it("does not reload twice in a row", () => {
    expect(
      decideStartup({
        stored: "he",
        deviceLocales: englishDevice,
        isRtl: false,
        reloadAttempted: true,
      }),
    ).toEqual({ kind: "render", language: "he" });
  });

  it("needsDirectionChange compares the language's direction with the layout", () => {
    expect(needsDirectionChange("he", false)).toBe(true);
    expect(needsDirectionChange("he", true)).toBe(false);
    expect(needsDirectionChange("en", true)).toBe(true);
  });
});
