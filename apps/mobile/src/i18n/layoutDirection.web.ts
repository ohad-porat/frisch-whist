import type { LanguageCode, TextDirection } from "./registry";

// Web: React Native Web lays out by the document's `dir`, which can change
// at any time, so no reload is needed.

export function isLayoutRtl(): boolean {
  return document.documentElement.dir === "rtl";
}

export type DirectionResult = "applied" | "reloading";

export function setLayoutDirection(
  direction: TextDirection,
  language: LanguageCode,
): Promise<DirectionResult> {
  document.documentElement.dir = direction;
  document.documentElement.lang = language;
  return Promise.resolve("applied");
}
