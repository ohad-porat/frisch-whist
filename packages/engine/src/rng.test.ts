import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { EngineError } from "./errors.js";
import { type RngState, createRng, nextInt, nextUint32, shuffle } from "./rng.js";

const anySeed = fc.integer({ min: Number.MIN_SAFE_INTEGER, max: Number.MAX_SAFE_INTEGER });

function drawUint32s(rng: RngState, count: number): number[] {
  const values: number[] = [];
  let state = rng;
  for (let i = 0; i < count; i++) {
    const draw = nextUint32(state);
    values.push(draw.value);
    state = draw.rng;
  }
  return values;
}

describe("createRng", () => {
  it("produces a uint32 state for any safe integer seed", () => {
    fc.assert(
      fc.property(anySeed, (seed) => {
        const rng = createRng(seed);
        expect(Number.isInteger(rng) && rng >= 0 && rng < 2 ** 32).toBe(true);
      }),
    );
  });

  it("gives unrelated sequences for nearby seeds", () => {
    const first = drawUint32s(createRng(1), 3);
    const second = drawUint32s(createRng(2), 3);
    expect(first).not.toEqual(second);
  });

  it("uses the high bits of large seeds", () => {
    expect(createRng(2 ** 32)).not.toBe(createRng(0));
    expect(createRng(-1)).not.toBe(createRng(2 ** 32 - 1));
  });

  it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])("rejects seed %d", (seed) => {
    expect(() => createRng(seed)).toThrow(EngineError);
  });
});

describe("nextUint32", () => {
  // Golden values: if these change, every recorded game replays differently.
  it("matches the recorded sequence for seed 42", () => {
    expect(drawUint32s(createRng(42), 5)).toEqual([
      2816784084, 3710258178, 2040159122, 2614933961, 2859222793,
    ]);
  });

  it("is pure: the same state always gives the same draw", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 32 - 1 }), (rng) => {
        expect(nextUint32(rng)).toEqual(nextUint32(rng));
      }),
    );
  });

  it("returns uint32 values and states", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 32 - 1 }), (rng) => {
        const { value, rng: next } = nextUint32(rng);
        for (const n of [value, next]) {
          expect(Number.isInteger(n) && n >= 0 && n < 2 ** 32).toBe(true);
        }
      }),
    );
  });
});

describe("nextInt", () => {
  it("stays within 0..n-1 for any valid n", () => {
    fc.assert(
      fc.property(anySeed, fc.integer({ min: 1, max: 2 ** 32 }), (seed, n) => {
        const { value } = nextInt(createRng(seed), n);
        expect(Number.isInteger(value) && value >= 0 && value < n).toBe(true);
      }),
    );
  });

  it("always returns 0 for n = 1", () => {
    expect(nextInt(createRng(7), 1).value).toBe(0);
  });

  it.each([0, -1, 2.5, 2 ** 32 + 1, Number.NaN])("rejects n = %d", (n) => {
    expect(() => nextInt(createRng(7), n)).toThrow(EngineError);
  });

  it("is roughly uniform (chi-square, fixed seed)", () => {
    const n = 7;
    const draws = 70_000;
    const counts = new Array<number>(n).fill(0);
    let rng = createRng(123);
    for (let i = 0; i < draws; i++) {
      const draw = nextInt(rng, n);
      counts[draw.value] = (counts[draw.value] ?? 0) + 1;
      rng = draw.rng;
    }
    const expected = draws / n;
    const chiSquare = counts.reduce((sum, count) => sum + (count - expected) ** 2 / expected, 0);
    // Critical value for 6 degrees of freedom at p = 0.001.
    expect(chiSquare).toBeLessThan(22.46);
  });
});

describe("shuffle", () => {
  it("returns a permutation and leaves the input untouched", () => {
    fc.assert(
      fc.property(fc.array(fc.integer()), anySeed, (items, seed) => {
        const original = [...items];
        const { value } = shuffle(items, createRng(seed));
        expect(items).toEqual(original);
        expect([...value].sort((a, b) => a - b)).toEqual([...items].sort((a, b) => a - b));
      }),
    );
  });

  it("is deterministic for a given state", () => {
    const items = Array.from({ length: 52 }, (_, i) => i);
    expect(shuffle(items, createRng(9))).toEqual(shuffle(items, createRng(9)));
    expect(shuffle(items, createRng(9)).value).not.toEqual(shuffle(items, createRng(10)).value);
  });

  it("handles empty and single-item arrays", () => {
    const rng = createRng(1);
    expect(shuffle([], rng)).toEqual({ value: [], rng });
    expect(shuffle(["x"], rng)).toEqual({ value: ["x"], rng });
  });
});
