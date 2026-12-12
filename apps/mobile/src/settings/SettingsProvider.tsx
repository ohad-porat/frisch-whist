import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import type { Settings } from "./settings";
import { loadSettings, saveSettings } from "./settingsStore";

export interface SettingsContextValue {
  readonly settings: Settings;
  /** Changes some settings now and saves them in the background. */
  readonly update: (changes: Partial<Settings>) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

/**
 * Loads the saved settings and provides them to the app. Renders nothing
 * until they are loaded, so the first frame already has the right theme.
 */
export function SettingsProvider({ children }: { readonly children: ReactNode }) {
  // `changed` is false for what was just loaded, so only real changes are written.
  const [state, setState] = useState<{
    readonly settings: Settings;
    readonly changed: boolean;
  } | null>(null);

  useEffect(() => {
    let active = true;
    void loadSettings(AsyncStorage).then((settings) => {
      if (active) {
        setState({ settings, changed: false });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (state?.changed !== true) {
      return;
    }
    // A failed write keeps the change for this run; it is just not saved.
    saveSettings(AsyncStorage, state.settings).catch((error: unknown) => {
      if (__DEV__) {
        console.warn("Could not save settings", error);
      }
    });
  }, [state]);

  // Builds on the previous state, so quick successive updates all apply.
  const update = useCallback((changes: Partial<Settings>) => {
    setState((previous) =>
      previous === null ? null : { settings: { ...previous.settings, ...changes }, changed: true },
    );
  }, []);

  const settings = state?.settings ?? null;
  const value = useMemo(
    () => (settings === null ? null : { settings, update }),
    [settings, update],
  );

  if (value === null) {
    return null;
  }
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext);
  if (value === null) {
    throw new Error("useSettings must be used inside <SettingsProvider>");
  }
  return value;
}
