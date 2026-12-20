import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { type ReactNode, useEffect, useState } from "react";

import { FONT_FILES } from "./fontFiles";
import { FontsContext } from "./fontsContext";

/**
 * How long the splash screen waits for the fonts. Past it the app shows in
 * the system font, as when loading fails, and the splash screen is hidden
 * whatever state it is in; the fonts take over if they load later.
 */
export const FONT_TIMEOUT_MS = 3000;

// Keeps the splash screen up until the fonts are ready, so no text shows
// first in the system font. Called once, when the app starts. Hiding waits
// for this call to finish: the bundled fonts can load before it does, and a
// hide that lands first leaves the splash screen up for good (seen as a rare
// end-to-end failure on Android).
const splashHeld = SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Loads the bundled fonts (A-23). Renders nothing until they load, fail or time out. */
export function FontsProvider({ children }: { readonly children: ReactNode }) {
  const [loaded, error] = useFonts(FONT_FILES);
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setTimedOut(true);
      // Also hide without waiting for preventAutoHideAsync, in case that
      // call never finishes; by now a second hide does no harm.
      void SplashScreen.hideAsync().catch(() => undefined);
    }, FONT_TIMEOUT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  const settled = loaded || error !== null || timedOut;
  useEffect(() => {
    if (settled) {
      void splashHeld.then(() => SplashScreen.hideAsync()).catch(() => undefined);
    }
  }, [settled]);
  if (!settled) {
    return null;
  }
  return <FontsContext.Provider value={loaded}>{children}</FontsContext.Provider>;
}
