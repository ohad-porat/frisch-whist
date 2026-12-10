import { detectLanguage, type DeviceLocale } from "./detectLanguage";
import { LANGUAGES, type LanguageCode, isLanguageCode } from "./registry";

/**
 * React Native fixes the layout direction when the app starts, so a
 * language whose direction differs from the current one needs a reload.
 * This module decides what to do at startup; it has no side effects.
 */

export interface StartupInput {
  /** The language the player chose earlier, as stored (may be stale or invalid). */
  readonly stored: unknown;
  readonly deviceLocales: readonly DeviceLocale[];
  /** Whether the app is currently laid out right to left. */
  readonly isRtl: boolean;
  /** Whether the previous launch already reloaded to fix the direction. */
  readonly reloadAttempted: boolean;
}

export type StartupDecision =
  | { readonly kind: "render"; readonly language: LanguageCode }
  | { readonly kind: "reload"; readonly language: LanguageCode };

export function needsDirectionChange(language: LanguageCode, isRtl: boolean): boolean {
  return (LANGUAGES[language].direction === "rtl") !== isRtl;
}

export function decideStartup(input: StartupInput): StartupDecision {
  const language = isLanguageCode(input.stored)
    ? input.stored
    : detectLanguage(input.deviceLocales);
  // After one failed reload (the platform ignored the direction), render
  // anyway instead of reloading forever.
  if (needsDirectionChange(language, input.isRtl) && !input.reloadAttempted) {
    return { kind: "reload", language };
  }
  return { kind: "render", language };
}
