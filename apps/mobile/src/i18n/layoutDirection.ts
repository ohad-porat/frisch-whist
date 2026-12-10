import { isRunningInExpoGo, reloadAppAsync } from "expo";
import { I18nManager } from "react-native";

import type { LanguageCode, TextDirection } from "./registry";

// Native (iOS, Android): React Native reads the layout direction once, when
// the app starts, and flips layout, `start`/`end` styles, navigation and
// gestures from it. A new direction takes effect only after a reload.
// The web version is layoutDirection.web.ts.
//
// Expo Go is the exception: it resets the direction from the app config on
// every load, so a runtime change never sticks there. In Expo Go the text
// switches language but the layout keeps the device's direction; use a
// development or release build to see RTL follow the language.

export function isLayoutRtl(): boolean {
  return I18nManager.isRTL;
}

export type DirectionResult = "applied" | "reloading";

export async function setLayoutDirection(
  direction: TextDirection,
  // Unused on native: the system decides the content language.
  _language: LanguageCode,
): Promise<DirectionResult> {
  if (isRunningInExpoGo()) {
    return "applied";
  }
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(direction === "rtl");
  await reloadAppAsync("Layout direction changed with the language");
  return "reloading";
}
