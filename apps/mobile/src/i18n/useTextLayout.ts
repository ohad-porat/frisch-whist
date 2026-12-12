import { useI18n } from "./I18nProvider";
import { isLayoutRtl } from "./layoutDirection";
import { type TextLayout, textLayout } from "./textLayout";

/** Text alignment and row order for the current language; see `textLayout`. */
export function useTextLayout(): TextLayout {
  return textLayout(useI18n().direction, isLayoutRtl());
}
