import { describe, expect, it } from "vitest";

import { TIP_IDS, parseSeenTips, withTipSeen } from "./tips";

describe("seen tips", () => {
  it("adds a tip once", () => {
    const seen = withTipSeen([], "auction");
    expect(seen).toEqual(["auction"]);
    expect(withTipSeen(seen, "auction")).toBe(seen);
    expect(withTipSeen(seen, "play")).toEqual(["auction", "play"]);
  });

  it("keeps the known tips of a stored list", () => {
    expect(parseSeenTips([...TIP_IDS])).toEqual(TIP_IDS);
    expect(parseSeenTips(["play", "removed", 3])).toEqual(["play"]);
  });

  it.each([undefined, null, "auction", { auction: true }])("takes %j as none seen", (raw) => {
    expect(parseSeenTips(raw)).toEqual([]);
  });
});
