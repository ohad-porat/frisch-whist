import type { GameEvent } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import type { ShownEvents } from "../game/tableFeed";
import { createTranslator } from "../i18n/translate";
import { NO_NAMES } from "../names/names";

import { announcementSince, isAnnounced } from "./announcements";

const en = createTranslator("en");

const RIGHT_PLAYED: GameEvent = { type: "cardPlayed", player: 1, card: 3 * 13 + 10 };
const YOU_PLAYED: GameEvent = { type: "cardPlayed", player: 0, card: 0 };
const RIGHT_WON: GameEvent = { type: "trickWon", player: 1, trickNumber: 4 };

function shown(...events: GameEvent[]): ShownEvents {
  return { count: 10 + events.length, recent: events };
}

describe("isAnnounced", () => {
  it("leaves out the viewer's own moves and frisch choices", () => {
    expect(isAnnounced(RIGHT_PLAYED, 0)).toBe(true);
    expect(isAnnounced(YOU_PLAYED, 0)).toBe(false);
    expect(isAnnounced({ type: "passed", player: 0 }, 0)).toBe(false);
    expect(isAnnounced({ type: "frischSelected", player: 2 }, 0)).toBe(false);
    expect(isAnnounced(RIGHT_WON, 0)).toBe(true);
  });
});

describe("announcementSince", () => {
  it("names other players by their names for this game", () => {
    expect(
      announcementSince(en, shown(RIGHT_PLAYED), 10, 0, ["", "Sarge", "", ""], false).text,
    ).toBe("Sarge played the Queen of spades");
  });

  it("reads only the events shown since the last count, joined", () => {
    const events = shown(YOU_PLAYED, RIGHT_PLAYED, RIGHT_WON);
    expect(announcementSince(en, events, 11, 0, NO_NAMES, false)).toEqual({
      text: "Player on the right played the Queen of spades. Player on the right took trick 4",
      count: 13,
    });
  });

  it("adds the human's turn, and says nothing when nothing is new", () => {
    const events = shown(RIGHT_PLAYED);
    expect(announcementSince(en, events, 11, 0, NO_NAMES, false)).toEqual({
      text: null,
      count: 11,
    });
    expect(announcementSince(en, events, 11, 0, NO_NAMES, true).text).toBe("Your turn");
    expect(announcementSince(en, shown(YOU_PLAYED), 10, 0, NO_NAMES, false).text).toBeNull();
  });
});
