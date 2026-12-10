import { FALLBACK_LANGUAGE, type LanguageCode, isLanguageCode } from "./registry";

/** The part of a device locale this module needs (matches expo-localization's `Locale`). */
export interface DeviceLocale {
  readonly languageTag: string;
  readonly languageCode: string | null;
}

/**
 * Picks the first of the device's preferred languages that the app
 * supports, falling back to English. Region and script are ignored:
 * `he-IL` and `en-GB` match `he` and `en`.
 */
export function detectLanguage(locales: readonly DeviceLocale[]): LanguageCode {
  for (const locale of locales) {
    const code = (locale.languageCode ?? locale.languageTag.split(/[-_]/)[0] ?? "").toLowerCase();
    // "iw" is Java's legacy code for Hebrew, still reported by some Android versions.
    const normalized = code === "iw" ? "he" : code;
    if (isLanguageCode(normalized)) {
      return normalized;
    }
  }
  return FALLBACK_LANGUAGE;
}
