import type { GameProgress } from "../game/table";
import type { Translate } from "../i18n";

/** The round line, such as "Round 3 of 10"; the game screen's title. */
export function progressText(t: Translate, progress: GameProgress): string {
  return progress.kind === "rounds"
    ? t("gameScreen.progress.rounds", { round: progress.round, rounds: progress.rounds })
    : t("gameScreen.progress.targetScore", { round: progress.round, target: progress.target });
}
