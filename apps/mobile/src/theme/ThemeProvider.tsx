import { type ReactNode, createContext, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";

import { type Theme, createTheme } from "./tokens";

const ThemeContext = createContext<Theme | null>(null);

/**
 * Provides the theme for the device's light or dark mode. A setting to
 * force one of them comes with the other settings (A-07).
 */
export function ThemeProvider({ children }: { readonly children: ReactNode }) {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  const theme = useMemo(() => createTheme(scheme), [scheme]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (theme === null) {
    throw new Error("useTheme must be used inside <ThemeProvider>");
  }
  return theme;
}
