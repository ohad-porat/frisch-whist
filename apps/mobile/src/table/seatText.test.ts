import { describe, expect, it } from "vitest";

import type { SeatInfo } from "../game/table";
import { createTranslator } from "../i18n/translate";
import { NO_NAMES, type PlayerNames } from "../names/names";

import { seatLabel, tableName, trickLabel } from "./seatText";

const en = createTranslator("en");
const he = createTranslator("he");

const NAMES: PlayerNames = ["", "Sarge", "The Cook", "Night Watch"];

const RIGHT: SeatInfo = {
  player: 1,
  side: "right",
  isViewer: false,
  isDealer: true,
  isContractor: false,
  isActive: true,
  isThinking: true,
  isYourTurn: false,
  score: -10,
  cardsLeft: 7,
  status: { kind: "tricks", won: 2, declared: 6 },
};

describe("seatLabel", () => {
  it("reads a whole seat as one sentence", () => {
    expect(seatLabel(en, RIGHT, NO_NAMES)).toBe(
      "Right, Dealer, Tricks 2/6, Thinking…, -10 pts, 7 cards",
    );
  });

  it("leaves out the viewer's cards and what does not apply", () => {
    const you: SeatInfo = {
      ...RIGHT,
      player: 0,
      side: "bottom",
      isViewer: true,
      isDealer: false,
      isActive: true,
      isThinking: false,
      isYourTurn: true,
      score: 20,
      status: { kind: "none" },
    };
    expect(seatLabel(en, you, NO_NAMES)).toBe("You, Your turn, 20 pts");
    // The human is always "You", whatever the names say.
    expect(seatLabel(en, you, ["Me", "", "", ""])).toBe("You, Your turn, 20 pts");
  });

  it("reads a named seat with its place, since a name alone does not say where it is", () => {
    expect(seatLabel(en, RIGHT, NAMES)).toBe(
      "Sarge, Right player, Dealer, Tricks 2/6, Thinking…, -10 pts, 7 cards",
    );
    expect(seatLabel(he, RIGHT, NAMES)).toContain("Sarge, השחקן מימין");
  });

  it("is translated", () => {
    expect(seatLabel(he, RIGHT, NO_NAMES)).toContain("ימין");
  });
});

describe("trickLabel", () => {
  it("names each card with its player, in play order", () => {
    expect(
      trickLabel(
        en,
        [
          // Queen of spades, then ace of diamonds.
          { card: 3 * 13 + 10, player: 1, side: "right" },
          { card: 1 * 13 + 12, player: 2, side: "top" },
        ],
        NO_NAMES,
      ),
    ).toBe("Trick: Right Queen of spades, Across Ace of diamonds");
  });

  it("names the players by their names when they have them", () => {
    expect(trickLabel(en, [{ card: 3 * 13 + 10, player: 1, side: "right" }], NAMES)).toBe(
      "Trick: Sarge Queen of spades",
    );
  });
});

describe("tableName", () => {
  it("is You for the viewer, the name for a named player, the side otherwise", () => {
    expect(tableName(en, "bottom", 0, ["Me", "", "", ""])).toBe("You");
    expect(tableName(en, "right", 1, NAMES)).toBe("Sarge");
    expect(tableName(en, "top", 2, NO_NAMES)).toBe("Across");
    expect(tableName(he, "left", 3, NO_NAMES)).toBe("שמאל");
  });
});
