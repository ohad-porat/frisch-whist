/**
 * The first-game tips (R-05): one for each stage of a round, shown the first
 * time the human reaches it. Their texts are `tips.<id>` in the translations.
 */
export const TIP_IDS = ["auction", "frisch", "declaration", "play", "summary"] as const;
export type TipId = (typeof TIP_IDS)[number];

/** What `Settings.seenTips` holds before the first game. */
export const NO_TIPS_SEEN: readonly TipId[] = [];

/** The seen tips after the human read `tip`. */
export function withTipSeen(seen: readonly TipId[], tip: TipId): readonly TipId[] {
  return seen.includes(tip) ? seen : [...seen, tip];
}

/** Stored seen tips: unknown names are dropped, anything but a list means none. */
export function parseSeenTips(raw: unknown): readonly TipId[] {
  return Array.isArray(raw) ? TIP_IDS.filter((tip) => raw.includes(tip)) : NO_TIPS_SEEN;
}
