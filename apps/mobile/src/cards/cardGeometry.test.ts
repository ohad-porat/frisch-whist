import { describe, expect, it } from "vitest";

import { CARD_ASPECT_RATIO, cardCornerRadius, roundedRectPath } from "./cardGeometry";

describe("card geometry", () => {
  it("keeps the faces' 2:3 shape", () => {
    expect(CARD_ASPECT_RATIO).toBe(1.5);
  });

  it("scales the corner radius with the card", () => {
    expect(cardCornerRadius(360)).toBe(30);
    expect(cardCornerRadius(72)).toBe(6);
  });

  it("draws a closed rounded rectangle inside its bounds", () => {
    const path = roundedRectPath(10, 20, 100, 50, 5);
    expect(path).toBe(
      "M15 20 H105 A5 5 0 0 1 110 25 V65 A5 5 0 0 1 105 70 H15 A5 5 0 0 1 10 65 V25 A5 5 0 0 1 15 20 Z",
    );
  });
});
