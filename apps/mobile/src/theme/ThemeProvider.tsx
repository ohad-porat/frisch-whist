import { type ReactNode, createContext, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";

import { resolveColorScheme, useSettings } from "../settings";

import { type Theme, createTheme } from "./tokens";

const ThemeContext = createContext<Theme | null>(null);

/**
 * Provides the theme: the device's light or dark mode, unless the
 * appearance setting forces one of them.
 */
export function ThemeProvider({ children }: { readonly children: ReactNode }) {
  const { appearance } = useSettings().settings;
  const scheme = resolveColorScheme(appearance, useColorScheme());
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
