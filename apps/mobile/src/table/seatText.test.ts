import { describe, expect, it } from "vitest";

import type { SeatInfo } from "../game/table";
import { createTranslator } from "../i18n/translate";

import { seatLabel, trickLabel } from "./seatText";

const en = createTranslator("en");
const he = createTranslator("he");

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
    expect(seatLabel(en, RIGHT)).toBe("Right, Dealer, Tricks 2/6, Thinking…, -10 pts, 7 cards");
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
    expect(seatLabel(en, you)).toBe("You, Your turn, 20 pts");
  });

  it("is translated", () => {
    expect(seatLabel(he, RIGHT)).toContain("ימין");
  });
});

describe("trickLabel", () => {
  it("names each card with its player, in play order", () => {
    expect(
      trickLabel(en, [
        // Queen of spades, then ace of diamonds.
        { card: 3 * 13 + 10, player: 1, side: "right" },
        { card: 1 * 13 + 12, player: 2, side: "top" },
      ]),
    ).toBe("Trick: Right Queen of spades, Across Ace of diamonds");
  });
});
