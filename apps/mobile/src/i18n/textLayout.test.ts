import { describe, expect, it } from "vitest";

import { textLayout } from "./textLayout";

describe("textLayout", () => {
  it("leaves alignment and rows to the layout when it matches the language", () => {
    expect(textLayout("ltr", false)).toEqual({ textAlign: "auto", rowDirection: "row" });
    expect(textLayout("rtl", true)).toEqual({ textAlign: "auto", rowDirection: "row" });
  });

  it("aligns Hebrew to the right and reverses rows in a left-to-right layout (Expo Go)", () => {
    expect(textLayout("rtl", false)).toEqual({ textAlign: "right", rowDirection: "row-reverse" });
  });

  it("aligns English to the left and reverses rows in a right-to-left layout", () => {
    expect(textLayout("ltr", true)).toEqual({ textAlign: "left", rowDirection: "row-reverse" });
  });
});
