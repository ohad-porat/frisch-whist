import type { SavedGameSummary } from "../game/savedGame";
import type { Translate } from "../i18n";
import { progressText } from "../table/progressText";
import { scoreText } from "../table/bidText";

const PLACES = ["first", "second", "third", "fourth"] as const;

/**
 * The second line of the home screen's "Continue game" (A-24), such as
 * "Round 7 of 10 · 2nd place · 84 pts". A game to a target score names only
 * the round, to keep the line short.
 */
export function savedGameText(t: Translate, summary: SavedGameSummary): string {
  const { progress } = summary;
  const round =
    progress.kind === "rounds"
      ? progressText(t, progress)
      : t("home.summary.round", { round: progress.round });
  const place = PLACES[Math.min(summary.place, PLACES.length) - 1] ?? "first";
  return t("home.summary.line", {
    round,
    place: t(summary.tied ? `home.summary.tiedFor.${place}` : `home.summary.place.${place}`),
    score: t("home.summary.score", { score: scoreText(summary.score) }),
  });
}
