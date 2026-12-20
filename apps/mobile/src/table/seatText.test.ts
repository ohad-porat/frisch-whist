import { Suit } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import type { SeatInfo } from "../game/table";
import { createTranslator } from "../i18n/translate";
import { NO_NAMES, type PlayerNames } from "../names/names";

import { SUIT_SYMBOLS } from "./bidText";

import {
  seatLabel,
  seatPills,
  seatTricksText,
  tableName,
  tableNames,
  trickLabel,
  turnPillText,
} from "./seatText";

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
      "Sarge, Player on the right, Dealer, Tricks 2/6, Thinking…, -10 pts, 7 cards",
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

describe("tableNames (A-25a)", () => {
  it("numbers unnamed opponents in play order from the viewer", () => {
    // Viewer 0: right is 1, across 2, left 3.
    expect(tableNames(en, ["", "", "Sarge", ""], 0)).toEqual(["", "Player 1", "Sarge", "Player 2"]);
    expect(tableNames(he, ["", "", "", ""], 0)).toEqual(["", "שחקן 1", "שחקן 2", "שחקן 3"]);
  });

  it("counts from the viewer's right whatever their seat, and takes blanks as no name", () => {
    // Viewer 2: right is 3, across 0, left 1.
    expect(tableNames(en, ["", "Dana", "", "  "], 2)).toEqual(["Player 2", "Dana", "", "Player 1"]);
  });
});

describe("seatPills (A-25a)", () => {
  it("shows a declaration, the contractor's in gold (A-26)", () => {
    const declared = {
      ...RIGHT,
      isDealer: false,
      status: { kind: "declared", tricks: 3 },
    } as const;
    expect(seatPills(en, declared)).toEqual([{ text: "Declared 3", tone: "plain" }]);
    expect(seatPills(he, { ...declared, isContractor: true })).toEqual([
      { text: "הכרזה: 3", tone: "gold" },
    ]);
  });

  it("marks an opponent yet to call in the auction as waiting (A-26)", () => {
    const waiting = { ...RIGHT, isDealer: false, status: { kind: "waiting" } } as const;
    expect(seatPills(en, waiting)).toEqual([{ text: "Waiting", tone: "muted" }]);
    expect(seatPills(he, waiting)).toEqual([{ text: "ממתין", tone: "muted" }]);
  });

  const none = { ...RIGHT, isDealer: false, status: { kind: "none" } } as const;

  it("shows the dealer and the contract", () => {
    // The contract's tricks and trump are elsewhere on the table: the pill says who holds it.
    expect(seatPills(en, { ...RIGHT, isContractor: true })).toEqual([
      { text: "Dealer", tone: "plain" },
      { text: "Contract", tone: "gold" },
    ]);
    expect(seatPills(he, { ...RIGHT, isContractor: true })).toEqual([
      { text: "מחלק", tone: "plain" },
      { text: "חוזה", tone: "gold" },
    ]);
  });

  it("shows a call during the auction, and a frisch choice", () => {
    expect(seatPills(en, { ...none, status: { kind: "call", call: { kind: "pass" } } })).toEqual([
      { text: "Passed", tone: "plain" },
    ]);
    expect(
      seatPills(en, {
        ...none,
        status: { kind: "call", call: { kind: "bid", bid: { tricks: 6, strain: 3 } } },
      }),
    ).toEqual([{ text: `Bid 6${SUIT_SYMBOLS[Suit.Spades]}`, tone: "gold" }]);
    expect(seatPills(en, { ...none, status: { kind: "chosen" } })).toEqual([
      { text: "Cards chosen", tone: "plain" },
    ]);
    expect(seatPills(en, none)).toEqual([]);
  });
});

describe("seatTricksText (A-25a)", () => {
  it("shows tricks taken out of declared, or the declaration so far", () => {
    expect(seatTricksText(en, { kind: "tricks", won: 2, declared: 6 })).toBe("Tricks 2/6");
    expect(seatTricksText(en, { kind: "declared", tricks: 4 })).toBe("Declared 4");
    expect(seatTricksText(en, { kind: "none" })).toBeNull();
  });
});

describe("turnPillText (A-25b)", () => {
  it("says what the viewer's turn in play asks", () => {
    expect(turnPillText(en, { kind: "lead" })).toBe("Your turn · lead");
    expect(turnPillText(en, { kind: "follow", suit: Suit.Spades })).toBe(
      `Your turn · follow ${SUIT_SYMBOLS[Suit.Spades]}`,
    );
    expect(turnPillText(he, { kind: "follow", suit: Suit.Hearts })).toBe(
      `תורך · סדרת ${SUIT_SYMBOLS[Suit.Hearts]}`,
    );
    expect(turnPillText(he, { kind: "lead" })).toBe("תורך · פתיחה");
  });

  it("says only whose turn it is with none of the suit led, or outside play", () => {
    expect(turnPillText(en, { kind: "any" })).toBe("Your turn");
    expect(turnPillText(en, null)).toBe("Your turn");
  });
});
