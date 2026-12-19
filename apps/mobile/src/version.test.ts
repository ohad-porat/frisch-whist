import { describe, expect, it } from "vitest";

import appJson from "../app.json";
import packageJson from "../package.json";

// The app's version (docs/PLAN.md, App version) is written in two places.
describe("app version", () => {
  it("is the same in app.json and package.json", () => {
    expect(appJson.expo.version).toBe(packageJson.version);
  });

  it("is a plain major.minor.patch version", () => {
    expect(appJson.expo.version).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
