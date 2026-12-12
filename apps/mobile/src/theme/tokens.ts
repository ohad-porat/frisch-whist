// Design tokens shared by every screen: colors (light and dark), spacing,
// corner radii and text styles. Components take values from here instead
// of writing their own numbers and colors.

export interface Palette {
  /** Screen background. */
  readonly background: string;
  /** Cards, list rows and other raised areas. */
  readonly surface: string;
  readonly text: string;
  /** Secondary text: hints, captions. */
  readonly textMuted: string;
  /** Main actions and links. */
  readonly primary: string;
  /** Text on `primary`. */
  readonly onPrimary: string;
  /** Separators and outlines. */
  readonly border: string;
  /** The card table (felt). */
  readonly table: string;
  /** Text on `table`. */
  readonly onTable: string;
  /** Marks the player the game waits for, and their status, on `table`. */
  readonly tableHighlight: string;
  /** Errors and destructive actions. */
  readonly danger: string;
}

export type ColorScheme = "light" | "dark";

export const PALETTES: Readonly<Record<ColorScheme, Palette>> = {
  light: {
    background: "#f6f4ef",
    surface: "#ffffff",
    text: "#1c1b19",
    textMuted: "#5b5852",
    primary: "#1d6b45",
    onPrimary: "#ffffff",
    border: "#d8d3c8",
    table: "#24603f",
    onTable: "#ffffff",
    tableHighlight: "#f6d365",
    danger: "#b3261e",
  },
  dark: {
    background: "#121413",
    surface: "#1d201e",
    text: "#ebe9e3",
    textMuted: "#aaa69d",
    primary: "#74c99a",
    onPrimary: "#0b2618",
    border: "#363a37",
    table: "#1c4a32",
    onTable: "#f1f0ea",
    tableHighlight: "#f0cf6a",
    danger: "#f2a7a1",
  },
};

/**
 * Foreground/background pairs that carry text, checked for WCAG AA contrast
 * (4.5:1) in every palette.
 */
export const TEXT_PAIRS: readonly (readonly [keyof Palette, keyof Palette])[] = [
  ["text", "background"],
  ["text", "surface"],
  ["textMuted", "background"],
  ["textMuted", "surface"],
  ["primary", "background"],
  ["primary", "surface"],
  ["onPrimary", "primary"],
  ["onTable", "table"],
  ["tableHighlight", "table"],
  ["danger", "background"],
  ["danger", "surface"],
];

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const RADIUS = {
  sm: 6,
  md: 12,
} as const;

export const TYPOGRAPHY = {
  title: { fontSize: 30, fontWeight: "700" },
  heading: { fontSize: 20, fontWeight: "600" },
  label: { fontSize: 17, fontWeight: "600" },
  body: { fontSize: 16, lineHeight: 24 },
  button: { fontSize: 17, fontWeight: "600" },
  caption: { fontSize: 13 },
} as const;

/** Smallest touch target, in points (Apple HIG: 44). */
export const MIN_TOUCH_SIZE = 44;

export interface Theme {
  readonly scheme: ColorScheme;
  readonly colors: Palette;
  readonly spacing: typeof SPACING;
  readonly radius: typeof RADIUS;
  readonly typography: typeof TYPOGRAPHY;
}

export function createTheme(scheme: ColorScheme): Theme {
  return {
    scheme,
    colors: PALETTES[scheme],
    spacing: SPACING,
    radius: RADIUS,
    typography: TYPOGRAPHY,
  };
}
