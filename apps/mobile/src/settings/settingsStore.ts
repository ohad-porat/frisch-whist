import { type Settings, parseSettings, serializeSettings } from "./settings";

/**
 * Reads and writes the settings through a minimal key-value interface.
 * The app passes AsyncStorage; tests pass an in-memory map, so this module
 * never loads a native module.
 */

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export const SETTINGS_KEY = "settings";

/** The saved settings, or the defaults if there are none or storage fails. */
export async function loadSettings(storage: KeyValueStorage): Promise<Settings> {
  let stored: string | null;
  try {
    stored = await storage.getItem(SETTINGS_KEY);
  } catch {
    return parseSettings(null);
  }
  return parseSettings(stored);
}

/** Rejects if storage fails; the caller decides whether that matters. */
export async function saveSettings(storage: KeyValueStorage, settings: Settings): Promise<void> {
  await storage.setItem(SETTINGS_KEY, serializeSettings(settings));
}
