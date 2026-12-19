// Design tokens shared by every screen: colors (light and dark), spacing,
// corner radii and text styles. Components take values from here instead
// of writing their own numbers and colors. The values come from the design
// canvas (docs/PLAN.md, Design refresh): warm page colours with brass, and a
// felt table that looks the same in both modes.

export interface Palette {
  /** Screen background. */
  readonly background: string;
  /** Buttons, fields, list rows and other raised areas. */
  readonly surface: string;
  readonly text: string;
  /** Secondary text: hints, captions. */
  readonly textMuted: string;
  /** Outlines of buttons, fields and sections. */
  readonly border: string;
  /** Lines between rows. */
  readonly divider: string;
  /** Fill of the main action (brass). Too light for text on `background`: use `link`. */
  readonly accent: string;
  /** Text on `accent`. */
  readonly onAccent: string;
  /** Brass as text or a thin outline on `background` and `surface`: links, the header's back button, a selection. */
  readonly link: string;
  /** Marks the leader and the viewer. As text, only large (see LARGE_TEXT_PAIRS). */
  readonly highlight: string;
  /** Text on `highlight`. */
  readonly onHighlight: string;
  /** Points won. */
  readonly positive: string;
  /** Points lost. */
  readonly negative: string;
  /** Errors and destructive actions. */
  readonly danger: string;

  // The table: the same in light and dark mode (TABLE_COLORS).
  /** The felt, as one colour. */
  readonly table: string;
  /** The felt's lighter middle, where its radial blend starts. */
  readonly tableCentre: string;
  /** The felt's darker rim. */
  readonly tableEdge: string;
  /** Text on the felt. */
  readonly onTable: string;
  /** Secondary text on the felt. */
  readonly onTableMuted: string;
  /** Gold: the player the game waits for, their status and the main button on the felt. */
  readonly tableHighlight: string;
  /** Text on `tableHighlight`. */
  readonly onTableHighlight: string;
  /** Brass trim: the felt's edge and seat borders. */
  readonly brass: string;
  /** Darkens the felt behind seats and panels; translucent. */
  readonly seatBackdrop: string;
  /** Background of small tags on the felt; translucent. */
  readonly tableChip: string;
  /** A player's initial badge. */
  readonly avatar: string;
  /** Text on `avatar`. */
  readonly onAvatar: string;
}

export type ColorScheme = "light" | "dark";

/** The felt and what sits on it look the same in light and dark mode. */
const TABLE_COLORS = {
  table: "#0E4630",
  tableCentre: "#145C3E",
  tableEdge: "#0A3524",
  onTable: "#F6EEDC",
  onTableMuted: "#D3C7A8",
  tableHighlight: "#E2C27A",
  onTableHighlight: "#1E1508",
  brass: "#8C6B33",
  seatBackdrop: "rgba(8, 18, 12, 0.45)",
  tableChip: "rgba(201, 164, 92, 0.22)",
  avatar: "#5A4320",
  onAvatar: "#F6E7C4",
} as const;

export const PALETTES: Readonly<Record<ColorScheme, Palette>> = {
  light: {
    background: "#F4ECDC",
    surface: "#FBF7EE",
    text: "#2A1F14",
    textMuted: "#6B5A43",
    border: "#D2BE98",
    divider: "#E0D3B8",
    accent: "#B88A3E",
    onAccent: "#1E1508",
    // Darker than the design's brass, which is 2.7:1 on the page.
    link: "#7A5A1E",
    highlight: "#A67C2E",
    onHighlight: "#1E1508",
    positive: "#2F6B3A",
    negative: "#A3402A",
    danger: "#A3402A",
    ...TABLE_COLORS,
  },
  dark: {
    background: "#17120E",
    surface: "#241C15",
    text: "#F2E8D5",
    textMuted: "#BBA98C",
    border: "#5A4528",
    divider: "#3A2E22",
    accent: "#C9A45C",
    onAccent: "#1E1508",
    link: "#C9A45C",
    highlight: "#E2C27A",
    onHighlight: "#1E1508",
    positive: "#A9D9A0",
    negative: "#EBA690",
    danger: "#EBA690",
    ...TABLE_COLORS,
  },
};

type ColorPair = readonly [keyof Palette, keyof Palette];

/**
 * Foreground/background pairs that carry text, checked for WCAG AA contrast
 * (4.5:1) in every palette. Text on the felt is checked on its lighter
 * middle and its darker rim; `seatBackdrop` and `tableChip` only darken the
 * felt under light text, so they can only raise its contrast.
 */
export const TEXT_PAIRS: readonly ColorPair[] = [
  ["text", "background"],
  ["text", "surface"],
  ["textMuted", "background"],
  ["textMuted", "surface"],
  ["link", "background"],
  ["link", "surface"],
  ["onAccent", "accent"],
  ["onHighlight", "highlight"],
  ["positive", "background"],
  ["positive", "surface"],
  ["negative", "background"],
  ["negative", "surface"],
  ["danger", "background"],
  ["danger", "surface"],
  ["onTable", "tableCentre"],
  ["onTable", "table"],
  ["onTable", "tableEdge"],
  ["onTableMuted", "tableCentre"],
  ["onTableMuted", "table"],
  ["tableHighlight", "tableCentre"],
  ["tableHighlight", "table"],
  ["onTableHighlight", "tableHighlight"],
  ["onAvatar", "avatar"],
];

/**
 * Pairs used only for large text (at least 24 pt, or 18.66 pt bold), which
 * WCAG AA allows at 3:1: the leader's place in the standings (A-27).
 */
export const LARGE_TEXT_PAIRS: readonly ColorPair[] = [
  ["highlight", "background"],
  ["highlight", "surface"],
];

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

/** Corner radii, by what they round. */
export const RADIUS = {
  /** Buttons, fields and small tags. */
  button: 6,
  /** Panels, sections and seats. */
  panel: 10,
  /** Fully round ends, for pills. */
  pill: 999,
} as const;

/** Every style names its weight: each weight is a font file of its own (A-23). */
export const TYPOGRAPHY = {
  /** The app's name on the home screen. */
  title: { fontSize: 42, fontWeight: "800", lineHeight: 46, letterSpacing: -0.84 },
  /** Screen and section headings. */
  heading: { fontSize: 22, fontWeight: "700" },
  label: { fontSize: 15, fontWeight: "600" },
  body: { fontSize: 16, fontWeight: "400", lineHeight: 23 },
  button: { fontSize: 17, fontWeight: "700" },
  caption: { fontSize: 13, fontWeight: "400" },
  /** Small tags such as Dealer: uppercase (where the script has case), spaced out. */
  tag: { fontSize: 11, fontWeight: "700", letterSpacing: 0.55, textTransform: "uppercase" },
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
