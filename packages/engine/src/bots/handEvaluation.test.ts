import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { NO_TRUMP, STRAINS, type Strain } from "../bid.js";
import { DECK_SIZE, RANKS_PER_SUIT, Suit, rankOf, suitOf } from "../cards.js";
import { addCard, handFromCards, hasCard, parseHand, removeCard } from "../hand.js";
import { bestStrain, estimateTricks } from "./handEvaluation.js";

/** Hand-picked estimates are checked to within this many tricks. */
const TOLERANCE = 0.5;

function expectAbout(hand: string, strain: Strain, tricks: number): void {
  const estimate = estimateTricks(parseHand(hand), strain);
  expect(Math.abs(estimate - tricks), `estimate ${String(estimate)}`).toBeLessThanOrEqual(
    TOLERANCE,
  );
}

describe("estimateTricks on hand-picked hands", () => {
  it("13 spades takes every trick in spades or No Trump, but little with another trump", () => {
    const hand = "AS KS QS JS 10S 9S 8S 7S 6S 5S 4S 3S 2S";
    expect(estimateTricks(parseHand(hand), Suit.Spades)).toBe(13);
    expect(estimateTricks(parseHand(hand), NO_TRUMP)).toBe(13);
    // Every other player is out of spades from the first round and trumps the second.
    expectAbout(hand, Suit.Clubs, 1);
  });

  it("a hand with nothing above a 9 takes about nothing in any strain", () => {
    const hand = "2C 3C 4C 5D 6D 7D 8H 9H 2H 3S 4S 5S 6S";
    for (const strain of STRAINS) {
      expectAbout(hand, strain, 0);
    }
  });

  it("seven solid hearts plus a side A-K take about 9 tricks in hearts", () => {
    // Six sure heart winners, the 7th heart is almost always good, AK of spades,
    // and the two doubletons give a ruff.
    const hand = "AH KH QH JH 10H 9H 2H AS KS 3D 2D 4C 5C";
    expectAbout(hand, Suit.Hearts, 9);
    expect(bestStrain(parseHand(hand)).strain).toBe(Suit.Hearts);
  });

  it("a balanced hand with strong 4-card suits prefers No Trump", () => {
    // AKQ of clubs and diamonds and AK of hearts: 8 winners when nobody can trump.
    // With a trump suit, the queens come in the third round and are often ruffed.
    const hand = "AC KC QC 2C AD KD QD 3D AH KH 4H 5S 6S";
    expectAbout(hand, NO_TRUMP, 8);
    expectAbout(hand, Suit.Spades, 6);
    expect(bestStrain(parseHand(hand)).strain).toBe(NO_TRUMP);
  });

  it("seven low spades are worth length tricks and ruffs only with spades as trump", () => {
    // The 5th–7th spades usually win, and three doubletons give about one more ruff.
    const hand = "8S 7S 6S 5S 4S 3S 2S 2C 3C 4D 5D 6H 7H";
    expectAbout(hand, Suit.Spades, 4);
    expectAbout(hand, NO_TRUMP, 1.5);
    expectAbout(hand, Suit.Hearts, 1);
    expect(bestStrain(parseHand(hand)).strain).toBe(Suit.Spades);
  });

  it("a void and a doubleton next to six trumps add ruffs", () => {
    // AK of spades, two long spades, a heart ace that may survive one round,
    // and ruffs in clubs (void) and diamonds (doubleton).
    const hand = "AS KS 9S 8S 7S 3S AH 5H 4H 3H 2H 6D 5D";
    expectAbout(hand, Suit.Spades, 7);
    expect(bestStrain(parseHand(hand)).strain).toBe(Suit.Spades);
  });

  it("a long, strong side suit is cut short by ruffs but runs in its own strain", () => {
    const hand = "AC KC QC 9C 8C 7C 6C AD 2D 3H 2H 3S 2S";
    expectAbout(hand, Suit.Clubs, 8);
    // Other players run out of clubs after about one round and trump.
    expectAbout(hand, Suit.Hearts, 3);
    expect(bestStrain(parseHand(hand)).strain).toBe(Suit.Clubs);
  });

  it("values a guarded king above a bare one", () => {
    const guarded = estimateTricks(parseHand("KC 2C"), NO_TRUMP);
    const bare = estimateTricks(parseHand("KC"), NO_TRUMP);
    expect(guarded).toBeGreaterThan(bare);
    expect(estimateTricks(parseHand("AC"), NO_TRUMP)).toBe(1);
  });
});

describe("bestStrain", () => {
  it("prefers the higher strain on a tie", () => {
    // Four suits of the same shape: every trump suit scores the same, and No Trump no more.
    const hand = parseHand("AC KC 5C AD KD 4D AH KH 3H AS 7S 6S 2S");
    const estimates = STRAINS.map((strain) => estimateTricks(hand, strain));
    expect(new Set(estimates).size).toBe(1);
    expect(bestStrain(hand).strain).toBe(Suit.Spades);
  });
});

/** Any 13 distinct cards. */
const arbitraryHand = fc
  .shuffledSubarray(
    Array.from({ length: DECK_SIZE }, (_, card) => card),
    { minLength: 13, maxLength: 13 },
  )
  .map(handFromCards);

const arbitraryStrain = fc.constantFrom(...STRAINS);

describe("estimateTricks properties", () => {
  it("always lies in 0–13", () => {
    fc.assert(
      fc.property(arbitraryHand, arbitraryStrain, (hand, strain) => {
        const tricks = estimateTricks(hand, strain);
        expect(tricks).toBeGreaterThanOrEqual(0);
        expect(tricks).toBeLessThanOrEqual(RANKS_PER_SUIT);
      }),
    );
  });

  it("never drops when a card is replaced by a higher card of the same suit", () => {
    fc.assert(
      fc.property(
        arbitraryHand,
        arbitraryStrain,
        fc.nat(),
        fc.nat(),
        (hand, strain, pickCard, pickHigher) => {
          const cards = Array.from({ length: DECK_SIZE }, (_, card) => card);
          const held = cards.filter((card) => hasCard(hand, card));
          const card = held[pickCard % held.length] ?? 0;
          const higher = cards.filter(
            (other) =>
              suitOf(other) === suitOf(card) &&
              rankOf(other) > rankOf(card) &&
              !hasCard(hand, other),
          );
          fc.pre(higher.length > 0);
          const replacement = higher[pickHigher % higher.length] ?? card;
          const raised = addCard(removeCard(hand, card), replacement);
          expect(estimateTricks(raised, strain)).toBeGreaterThanOrEqual(
            estimateTricks(hand, strain),
          );
        },
      ),
    );
  });

  it("bestStrain returns the highest estimate, with its strain", () => {
    fc.assert(
      fc.property(arbitraryHand, (hand) => {
        const best = bestStrain(hand);
        const max = Math.max(...STRAINS.map((strain) => estimateTricks(hand, strain)));
        expect(best.tricks).toBe(max);
        expect(estimateTricks(hand, best.strain)).toBe(best.tricks);
      }),
    );
  });
});
