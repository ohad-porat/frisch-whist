import type { GameEvent, Player } from "@frisch-whist/engine";

import type { ShownEvents } from "../game/tableFeed";
import { describeEvent } from "../i18n/engineText";
import type { Translate } from "../i18n/translate";
import type { PlayerNames } from "../names/names";

/**
 * What a screen reader hears as the game goes on (A-18): the other
 * players' moves, tricks, frisches and round results, as the table shows
 * them. The human's own moves are left out: they just made them, and the
 * control they used already answered.
 */

/** Whether `event` is announced to `viewer`. */
export function isAnnounced(event: GameEvent, viewer: Player): boolean {
  switch (event.type) {
    case "bid":
    case "passed":
    case "declared":
    case "cardPlayed":
      return event.player !== viewer;
    // Who has chosen frisch cards is noise; the frisch's end is announced.
    case "frischSelected":
      return false;
    default:
      return true;
  }
}

export interface Announcement {
  /** What to say, or null when there is nothing new. */
  readonly text: string | null;
  /** The shown-event count it covers: pass it back next time. */
  readonly count: number;
}

/**
 * The announcement for the events shown since `lastCount`, followed by
 * "Your turn" when it just became the human's turn. Sentences are joined
 * into one announcement, so a later one does not cut off an earlier one.
 */
export function announcementSince(
  t: Translate,
  shown: ShownEvents,
  lastCount: number,
  viewer: Player,
  names: PlayerNames,
  turnStarted: boolean,
): Announcement {
  const fresh = Math.min(Math.max(shown.count - lastCount, 0), shown.recent.length);
  const sentences = shown.recent
    .slice(shown.recent.length - fresh)
    .filter((event) => isAnnounced(event, viewer))
    .map((event) => describeEvent(t, event, viewer, names));
  if (turnStarted) {
    sentences.push(t("gameScreen.yourTurn"));
  }
  return { text: sentences.length === 0 ? null : sentences.join(". "), count: shown.count };
}
