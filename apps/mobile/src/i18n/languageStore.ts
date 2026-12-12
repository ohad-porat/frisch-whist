import AsyncStorage from "@react-native-async-storage/async-storage";

import type { LanguageCode } from "./registry";

// The player's language choice survives the reload that a direction change
// needs. It is kept apart from the other settings (`src/settings`), which
// load after startup has picked the language.

const LANGUAGE_KEY = "i18n.language";
const RELOAD_ATTEMPTED_KEY = "i18n.directionReloadAttempted";

/** The stored value, unchecked: the caller validates it. */
export async function loadStoredLanguage(): Promise<unknown> {
  return AsyncStorage.getItem(LANGUAGE_KEY);
}

export async function storeLanguage(language: LanguageCode): Promise<void> {
  await AsyncStorage.setItem(LANGUAGE_KEY, language);
}

export async function loadReloadAttempted(): Promise<boolean> {
  return (await AsyncStorage.getItem(RELOAD_ATTEMPTED_KEY)) === "true";
}

export async function storeReloadAttempted(attempted: boolean): Promise<void> {
  if (attempted) {
    await AsyncStorage.setItem(RELOAD_ATTEMPTED_KEY, "true");
  } else {
    await AsyncStorage.removeItem(RELOAD_ATTEMPTED_KEY);
  }
}
