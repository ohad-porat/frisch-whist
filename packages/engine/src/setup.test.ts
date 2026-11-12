// Smoke tests proving the Vitest + fast-check setup works.
// Remove this file once the engine has real tests (E-01).
import fc from "fast-check";
import { describe, expect, it } from "vitest";

describe("test setup", () => {
  it("runs a unit test", () => {
    expect([1, 2, 3].map((n) => n * 2)).toEqual([2, 4, 6]);
  });

  it("runs a property test", () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer(), (a, b) => {
        expect(a + b).toBe(b + a);
      }),
    );
  });
});
