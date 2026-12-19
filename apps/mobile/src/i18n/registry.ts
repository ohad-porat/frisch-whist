import { en } from "./languages/en";
import { he } from "./languages/he";
import type { PluralKeyOf, TextKeyOf, TranslationShape } from "./types";

/** What every language file must provide: the shape of English. */
export type Translations = TranslationShape<typeof en>;

export type TextDirection = "ltr" | "rtl";

/** A writing system the app has a font for (see src/fonts). */
export type Script = "latin" | "hebrew";

export interface LanguageInfo {
  /** The language's name in itself, as shown in the language picker. */
  readonly nativeName: string;
  readonly direction: TextDirection;
  /** Which font draws the language's text (A-23). */
  readonly script: Script;
  readonly messages: Translations;
}

/**
 * Every supported language, keyed by its ISO 639-1 code (which is also the
 * locale passed to `Intl`). Adding a language: add `languages/<code>.ts` and
 * one entry here; nothing else changes.
 */
export const LANGUAGES = {
  en: { nativeName: "English", direction: "ltr", script: "latin", messages: en },
  he: { nativeName: "עברית", direction: "rtl", script: "hebrew", messages: he },
} as const satisfies Readonly<Record<string, LanguageInfo>>;

export type LanguageCode = keyof typeof LANGUAGES;

/** Used when none of the device's languages is supported. */
export const FALLBACK_LANGUAGE: LanguageCode = "en";

export const LANGUAGE_CODES = Object.keys(LANGUAGES) as readonly LanguageCode[];

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === "string" && Object.hasOwn(LANGUAGES, value);
}

export type TextKey = TextKeyOf<typeof en>;
export type PluralKey = PluralKeyOf<typeof en>;
