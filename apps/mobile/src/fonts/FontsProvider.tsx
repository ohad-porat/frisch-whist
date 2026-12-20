import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { type ReactNode, useEffect } from "react";

import { FONT_FILES } from "./fontFiles";
import { FontsContext } from "./fontsContext";

// Keeps the splash screen up until the fonts are ready, so no text shows
// first in the system font. Called once, when the app starts.
void SplashScreen.preventAutoHideAsync();

/** Loads the bundled fonts (A-23). Renders nothing until they load or fail. */
export function FontsProvider({ children }: { readonly children: ReactNode }) {
  const [loaded, error] = useFonts(FONT_FILES);
  const settled = loaded || error !== null;
  useEffect(() => {
    if (settled) {
      void SplashScreen.hideAsync();
    }
  }, [settled]);
  if (!settled) {
    return null;
  }
  return <FontsContext.Provider value={loaded}>{children}</FontsContext.Provider>;
}
