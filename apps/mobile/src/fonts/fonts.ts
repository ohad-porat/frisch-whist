import type { Script } from "../i18n/registry";

/**
 * The bundled fonts (A-23): Inter for Latin text and numbers, Heebo for
 * Hebrew, each as one file per weight (assets/fonts). React Native has no
 * font fallback list, so a font is chosen per text: Hebrew letters need
 * Heebo whatever the app's language (a Hebrew name in the English app);
 * other text takes the language's font.
 */

/** The weights the type scale uses, each a font file per script. */
export type FontWeight = "400" | "600" | "700" | "800";

/** Family names, as the font files are registered (fontFiles.ts). */
export const FONT_FAMILIES = {
  latin: {
    "400": "Inter-Regular",
    "600": "Inter-SemiBold",
    "700": "Inter-Bold",
    "800": "Inter-ExtraBold",
  },
  hebrew: {
    "400": "Heebo-Regular",
    "600": "Heebo-SemiBold",
    "700": "Heebo-Bold",
    "800": "Heebo-ExtraBold",
  },
} as const satisfies Readonly<Record<Script, Readonly<Record<FontWeight, string>>>>;

export type FontFamily = (typeof FONT_FAMILIES)[Script][FontWeight];

const HEBREW_LETTER = /[\u0590-\u05FF\uFB1D-\uFB4F]/;

/** The script whose font draws `text` in an app in `languageScript`. */
export function scriptOfText(text: string, languageScript: Script): Script {
  return HEBREW_LETTER.test(text) ? "hebrew" : languageScript;
}

/**
 * The nearest bundled weight to a React Native `fontWeight`: 500 draws as
 * regular, 900 as extra bold.
 */
export function bundledWeight(fontWeight: string | number | undefined): FontWeight {
  if (fontWeight === undefined || fontWeight === "normal") return "400";
  if (fontWeight === "bold") return "700";
  const value = Number(fontWeight);
  if (value >= 800) return "800";
  if (value >= 700) return "700";
  if (value >= 600) return "600";
  return "400";
}

export function fontFamily(script: Script, weight: FontWeight): FontFamily {
  return FONT_FAMILIES[script][weight];
}

/** The plain text of a `<Text>`'s children, to find its script; nested elements are skipped. */
export function childrenText(children: unknown): string {
  if (typeof children === "string" || typeof children === "number") return String(children);
  if (Array.isArray(children)) return children.map(childrenText).join("");
  return "";
}
