import { type ReactNode, createContext, useContext } from "react";

/**
 * How far text may grow with the device's text size (A-18). Text follows
 * the device's setting everywhere, without a limit, except where the space
 * is fixed: the game table caps it (`TABLE_MAX_FONT_SCALE`) so the seats,
 * the trick and the hand still fit. Text components read the cap and pass
 * it on as `maxFontSizeMultiplier`.
 */

/** Text on the table grows at most this much. */
export const TABLE_MAX_FONT_SCALE = 1.4;

/** undefined: no limit. */
const MaxFontScaleContext = createContext<number | undefined>(undefined);

export function MaxFontScale({
  max,
  children,
}: {
  readonly max: number;
  readonly children: ReactNode;
}) {
  return <MaxFontScaleContext.Provider value={max}>{children}</MaxFontScaleContext.Provider>;
}

/** The cap on text growth here, or undefined for none. */
export function useMaxFontScale(): number | undefined {
  return useContext(MaxFontScaleContext);
}
