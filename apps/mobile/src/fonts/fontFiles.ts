import heeboBold from "../../assets/fonts/Heebo-Bold.ttf";
import heeboExtraBold from "../../assets/fonts/Heebo-ExtraBold.ttf";
import heeboRegular from "../../assets/fonts/Heebo-Regular.ttf";
import heeboSemiBold from "../../assets/fonts/Heebo-SemiBold.ttf";
import interBold from "../../assets/fonts/Inter-Bold.ttf";
import interExtraBold from "../../assets/fonts/Inter-ExtraBold.ttf";
import interRegular from "../../assets/fonts/Inter-Regular.ttf";
import interSemiBold from "../../assets/fonts/Inter-SemiBold.ttf";

import type { FontFamily } from "./fonts";

/** Every font file by the family name it is registered under, for `useFonts`. */
export const FONT_FILES: Readonly<Record<FontFamily, number>> = {
  "Inter-Regular": interRegular,
  "Inter-SemiBold": interSemiBold,
  "Inter-Bold": interBold,
  "Inter-ExtraBold": interExtraBold,
  "Heebo-Regular": heeboRegular,
  "Heebo-SemiBold": heeboSemiBold,
  "Heebo-Bold": heeboBold,
  "Heebo-ExtraBold": heeboExtraBold,
};
