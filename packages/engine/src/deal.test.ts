import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { HAND_SIZE, dealHands } from "./deal.js";
import { EMPTY_HAND, FULL_DECK, countCards, formatHand, handToCards } from "./hand.js";
import { createRng } from "./rng.js";
import { PLAYER_COUNT } from "./seating.js";

const anySeed = fc.integer({ min: Number.MIN_SAFE_INTEGER, max: Number.MAX_SAFE_INTEGER });

describe("dealHands", () => {
  // Golden deal: if this changes, every recorded game replays differently.
  it("matches the recorded deal for seed 2026", () => {
    expect(dealHands(createRng(2026)).hands.map(formatHand)).toEqual([
      "2C 7C JC KC 2D 10D 4H 5H QH 3S 5S 9S 10S",
      "4C 5C 9C AC 3D 5D 9D JD 10H 2S 8S KS AS",
      "6C 8C 10C 6D 7D AD 3H 6H JH KH AH JS QS",
      "3C QC 4D 8D QD KD 2H 7H 8H 9H 4S 6S 7S",
    ]);
  });

  it("deals the same hands for the same seed", () => {
    expect(dealHands(createRng(5))).toEqual(dealHands(createRng(5)));
  });

  it("deals different hands for different seeds", () => {
    expect(dealHands(createRng(5)).hands).not.toEqual(dealHands(createRng(6)).hands);
  });

  it("splits the full deck into 4 disjoint hands of 13", () => {
    fc.assert(
      fc.property(anySeed, (seed) => {
        const { hands } = dealHands(createRng(seed));
        expect(hands).toHaveLength(PLAYER_COUNT);
        const seen = new Set<number>();
        for (const hand of hands) {
          expect(countCards(hand)).toBe(HAND_SIZE);
          for (const card of handToCards(hand)) {
            expect(seen.has(card)).toBe(false);
            seen.add(card);
          }
        }
        expect(hands.reduce((all, hand) => all + hand, EMPTY_HAND)).toBe(FULL_DECK);
      }),
    );
  });

  it("advances the RNG so a redeal differs", () => {
    const first = dealHands(createRng(77));
    const second = dealHands(first.rng);
    expect(second.hands).not.toEqual(first.hands);
  });
});
