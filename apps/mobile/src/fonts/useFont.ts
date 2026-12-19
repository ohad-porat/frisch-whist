import { useCallback } from "react";
import type { TextStyle } from "react-native";

import { LANGUAGES, useI18n } from "../i18n";

import { bundledWeight, childrenText, fontFamily, scriptOfText } from "./fonts";
import { useFontsLoaded } from "./fontsContext";

/**
 * Returns the style that draws a text in the bundled fonts: the family for
 * its script and weight. Put it after the text style it is for, which gives
 * the weight; it resets `fontWeight`, since each weight is a family of its
 * own. Without the fonts loaded it adds nothing, and the system font draws
 * the text.
 */
export function useFont(): (weight: TextStyle["fontWeight"], text: unknown) => TextStyle {
  const loaded = useFontsLoaded();
  const { language } = useI18n();
  const languageScript = LANGUAGES[language].script;
  return useCallback(
    (weight, text) =>
      loaded
        ? {
            fontFamily: fontFamily(
              scriptOfText(childrenText(text), languageScript),
              bundledWeight(weight),
            ),
            fontWeight: "normal",
          }
        : {},
    [loaded, languageScript],
  );
}
