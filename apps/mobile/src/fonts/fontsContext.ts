import { createContext, useContext } from "react";

/**
 * Whether the bundled fonts are loaded. False outside `FontsProvider` (as
 * in component tests) and if loading failed: text then uses the system
 * font, since naming a font that is not loaded is an error on iOS.
 */
export const FontsContext = createContext(false);

export function useFontsLoaded(): boolean {
  return useContext(FontsContext);
}
