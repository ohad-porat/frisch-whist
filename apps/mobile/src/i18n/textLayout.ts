import type { TextDirection } from "./registry";

/**
 * Text alignment and row order for the current language.
 *
 * Normally the layout direction matches the language and React Native does
 * the work: text starts at the layout's start ("auto") and rows follow the
 * layout. The two can differ, though: Expo Go keeps the device's direction,
 * and a platform may refuse the flip (see `layoutDirection.ts`). Then text
 * is aligned to the language's side explicitly and rows are reversed, so
 * Hebrew still reads from the right.
 */
export interface TextLayout {
  readonly textAlign: "auto" | "left" | "right";
  readonly rowDirection: "row" | "row-reverse";
}

export function textLayout(language: TextDirection, layoutRtl: boolean): TextLayout {
  if ((language === "rtl") === layoutRtl) {
    return { textAlign: "auto", rowDirection: "row" };
  }
  return { textAlign: language === "rtl" ? "right" : "left", rowDirection: "row-reverse" };
}
