import { Suit } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { CARD_FACE_SVGS, FOUR_COLOR_EDITS } from "./cardFaces.generated";
import { suitColor } from "./suitColors";

/** The four-colour deck (A-18). */

function fourColorFace(key: string): string {
  return (FOUR_COLOR_EDITS[key] ?? []).reduce(
    (face, [from, to]) => face.replace(from, () => to),
    CARD_FACE_SVGS[key] ?? "",
  );
}

const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];

describe("four-colour faces", () => {
  it("changes every diamond and club, and nothing else", () => {
    for (const rank of RANKS) {
      for (const suit of ["C", "D", "H", "S"]) {
        const key = `${rank}${suit}`;
        const edits = FOUR_COLOR_EDITS[key] ?? [];
        expect(edits.length > 0, key).toBe(suit === "C" || suit === "D");
        for (const [from] of edits) {
          expect(CARD_FACE_SVGS[key]?.split(from), key).toHaveLength(2);
        }
      }
    }
  });

  it("uses the app's suit colours", () => {
    expect(fourColorFace("7D")).toContain(`fill="${suitColor(Suit.Diamonds, "four")}"`);
    expect(fourColorFace("7C")).toContain(`fill="${suitColor(Suit.Clubs, "four")}"`);
    expect(fourColorFace("KD")).toContain(`fill="${suitColor(Suit.Diamonds, "four")}"`);
    expect(fourColorFace("KC")).toContain(`fill="${suitColor(Suit.Clubs, "four")}"`);
  });

  it("recolours number cards whole, and only the corners of court cards", () => {
    // The two-colour red is gone from a number card, kept in a court figure.
    expect(fourColorFace("7D")).not.toContain('fill="#f55"');
    expect(fourColorFace("KD")).toContain('fill="#f55"');
  });
});
