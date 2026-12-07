import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { Action } from "./actions.js";
import type { Card } from "./cards.js";
import type { RulesConfig } from "./config.js";
import { HAND_SIZE } from "./deal.js";
import { giverTo, receiverFrom } from "./frisch.js";
import { applyAction, getLegalActions } from "./game.js";
import { FULL_DECK, countCards, handToCards, hasCard } from "./hand.js";
import { PLAYERS, type Player, playerAcross, playerToLeft, playerToRight } from "./seating.js";
import type { GameEvent } from "./events.js";
import type { FrischState, GameState } from "./state.js";
import {
  allPass,
  auction,
  expectIllegal,
  expectPhase,
  expectRejected,
  frisch,
  run,
} from "./test-utils.js";

/** The first frisch of a deal (dealer 0, everyone passed). */
function firstFrisch(rules: Partial<RulesConfig> = {}, seed = 1): FrischState {
  return expectPhase(run(auction(rules, {}, seed), allPass).state, "frisch");
}

/** The player's lowest 3 cards: a simple, always-legal choice. */
function lowestThree(state: GameState, player: Player): Card[] {
  return handToCards(state.hands[player]).slice(0, 3);
}

/** Every player picks their lowest 3 cards, in seat order. */
function everyonePicksLowest(state: FrischState): Action[] {
  return PLAYERS.map((player) => frisch(player, lowestThree(state, player)));
}

describe("frisch: choosing cards", () => {
  it("waits for every player at once", () => {
    const state = firstFrisch();
    for (const player of PLAYERS) {
      expect(getLegalActions(state, player)).toHaveLength(286);
    }
  });

  it("hides a player's choice and keeps the hands until everyone has chosen", () => {
    const start = firstFrisch();
    const { state, events } = run(start, everyonePicksLowest(start).slice(0, 3));
    const waiting = expectPhase(state, "frisch");
    expect(waiting.hands).toEqual(start.hands);
    expect(waiting.selections[3]).toBeNull();
    expect(events).toEqual([
      { type: "frischSelected", player: 0 },
      { type: "frischSelected", player: 1 },
      { type: "frischSelected", player: 2 },
    ]);
  });

  it("does not care about the order of the chosen cards", () => {
    const start = firstFrisch();
    const [a, b, c] = lowestThree(start, 2) as [Card, Card, Card];
    const sorted = run(start, [frisch(2, [a, b, c])]).state;
    const shuffled = run(start, [frisch(2, [c, a, b])]).state;
    expect(shuffled).toEqual(sorted);
  });

  it("does not let a player choose twice", () => {
    const start = firstFrisch();
    const { state } = run(start, [frisch(1, lowestThree(start, 1))]);
    expectRejected(applyAction(state, frisch(1, lowestThree(start, 1))), "NOT_YOUR_TURN");
  });

  it("rejects cards the player does not hold", () => {
    const start = firstFrisch();
    const cards = [...lowestThree(start, 0).slice(0, 2), ...lowestThree(start, 1).slice(0, 1)];
    expectIllegal(applyAction(start, frisch(0, cards)), "CARD_NOT_IN_HAND");
  });

  it.each([
    ["two cards", (cards: Card[]) => cards.slice(0, 2)],
    ["four cards", (cards: Card[]) => cards.slice(0, 4)],
    ["a duplicate", (cards: Card[]) => [cards[0], cards[0], cards[1]]],
    ["a non-card number", (cards: Card[]) => [cards[0], cards[1], 52]],
    ["a non-integer", (cards: Card[]) => [cards[0], cards[1], 1.5]],
  ])("rejects a choice with %s", (_, choose) => {
    const start = firstFrisch();
    const cards = choose(handToCards(start.hands[0])) as Card[];
    expectIllegal(applyAction(start, frisch(0, cards)), "INVALID_FRISCH_CARDS");
  });

  it("rejects a choice that is not a list", () => {
    const action = { type: "frisch", player: 0, cards: "AS KS QS" } as unknown as Action;
    expectIllegal(applyAction(firstFrisch(), action), "INVALID_FRISCH_CARDS");
  });

  it("accepts every listed choice", () => {
    const start = firstFrisch();
    for (const action of getLegalActions(start, 0)) {
      expect(applyAction(start, action).ok).toBe(true);
    }
  });
});

describe("frisch: passing", () => {
  it.each([
    ["right", "right" as const, playerToLeft],
    ["left", "left" as const, playerToRight],
  ])("passes %s when configured", (_, direction, giver) => {
    const start = firstFrisch({ frischDirection: direction });
    const actions = everyonePicksLowest(start);
    const { state } = run(start, actions);
    for (const player of PLAYERS) {
      const expected = [
        ...handToCards(start.hands[player]).slice(3),
        ...lowestThree(start, giver(player)),
      ];
      expect(handToCards(state.hands[player])).toEqual(expected.sort((a, b) => a - b));
    }
  });

  it("passes across on the second rotating frisch", () => {
    const start = expectPhase(
      run(auction({ frischDirection: "rotating" }, { frischCount: 1 }), allPass).state,
      "frisch",
    );
    const { state } = run(start, everyonePicksLowest(start));
    for (const player of PLAYERS) {
      for (const card of lowestThree(start, playerAcross(player))) {
        expect(hasCard(state.hands[player], card)).toBe(true);
      }
    }
  });

  // RULES.md edge case: Rotating frisch direction
  it("rotates right, across, left and restarts the rotation after a redeal", () => {
    let state: GameState = auction({ frischDirection: "rotating" });
    const directions: string[] = [];
    const collect = (events: readonly GameEvent[]): void => {
      for (const event of events) {
        if (event.type === "frischStarted") {
          directions.push(event.direction);
        }
      }
    };
    for (let frischNumber = 1; frischNumber <= 3; frischNumber++) {
      const started = run(state, allPass);
      collect(started.events);
      const inFrisch = expectPhase(started.state, "frisch");
      state = run(inFrisch, everyonePicksLowest(inFrisch)).state;
    }
    const redeal = run(state, allPass);
    expect(redeal.events.at(-1)).toEqual({ type: "dealt", dealer: 0, redeal: true });
    collect(run(redeal.state, allPass).events);
    expect(directions).toEqual(["right", "across", "left", "right"]);
  });

  it("restarts the auction with a raised minimum bid", () => {
    const start = firstFrisch();
    const { state, events } = run(start, everyonePicksLowest(start));
    const restarted = expectPhase(state, "auction");
    expect(restarted).toEqual(
      expect.objectContaining({
        frischCount: 1,
        toAct: 1,
        highestBid: null,
        passed: [false, false, false, false],
      }),
    );
    expect(events.at(-1)).toEqual({ type: "frischCompleted", frischCount: 1, minimumBid: 6 });
    expect(getLegalActions(restarted, 1)[1]).toEqual(
      expect.objectContaining({ bid: { tricks: 6, strain: -1 } }),
    );
  });

  it("records what everyone passed, for each frisch in the deal", () => {
    const start = firstFrisch();
    const { state } = run(start, everyonePicksLowest(start));
    expect(state.frisches).toEqual([
      { direction: "right", passed: PLAYERS.map((player) => lowestThree(start, player)) },
    ]);
  });

  // RULES.md §2.3: cards received in an earlier frisch may be passed on.
  it("lets a player pass on cards received in an earlier frisch", () => {
    const first = firstFrisch();
    const received = lowestThree(first, 0); // player 1 receives these from player 0
    const afterFirst = run(first, everyonePicksLowest(first)).state;
    const second = expectPhase(run(afterFirst, allPass).state, "frisch");
    expect(second.frischCount).toBe(2);
    expect(applyAction(second, frisch(1, received)).ok).toBe(true);
  });

  it("plays the whole frisch cycle and redeals with a fresh history", () => {
    let state: GameState = auction();
    const minimumBids: number[] = [];
    for (let frischNumber = 1; frischNumber <= 3; frischNumber++) {
      const inFrisch = expectPhase(run(state, allPass).state, "frisch");
      const result = run(inFrisch, everyonePicksLowest(inFrisch));
      state = result.state;
      expect(state.frisches).toHaveLength(frischNumber);
      const completed = result.events.at(-1);
      if (completed?.type === "frischCompleted") {
        minimumBids.push(completed.minimumBid);
      }
    }
    expect(minimumBids).toEqual([6, 7, 8]);
    const redealt = expectPhase(run(state, allPass).state, "auction");
    expect(redealt.frischCount).toBe(0);
    expect(redealt.frisches).toEqual([]);
  });

  it("keeps the frisch history into the declarations", () => {
    const start = firstFrisch();
    const afterFrisch = run(start, everyonePicksLowest(start)).state;
    const won = run(afterFrisch, [
      { type: "bid", player: 1, bid: { tricks: 6, strain: 0 } },
      ...allPass.slice(1),
    ]);
    expect(expectPhase(won.state, "declaration").frisches).toHaveLength(1);
  });

  it("conserves cards and sends each player exactly what their giver chose", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1000 }),
        fc.constantFrom("right" as const, "left" as const, "rotating" as const),
        fc.array(fc.nat(285), { minLength: 4, maxLength: 4 }),
        (seed, direction, picks) => {
          const start = firstFrisch({ frischDirection: direction }, seed);
          const actions = PLAYERS.map(
            (player) => getLegalActions(start, player)[picks[player] ?? 0],
          );
          const { state } = run(start, actions as Action[]);
          expect(state.hands.reduce((all, hand) => all + hand, 0)).toBe(FULL_DECK);
          const [record] = state.frisches;
          for (const player of PLAYERS) {
            expect(countCards(state.hands[player])).toBe(HAND_SIZE);
            const giver = giverTo(player, record?.direction ?? "right");
            for (const card of record?.passed[giver] ?? []) {
              expect(hasCard(state.hands[player], card)).toBe(true);
            }
          }
        },
      ),
    );
  });
});

describe("giverTo", () => {
  it("is the inverse of the pass direction", () => {
    for (const player of PLAYERS) {
      expect(giverTo(playerToRight(player), "right")).toBe(player);
      expect(giverTo(playerToLeft(player), "left")).toBe(player);
      expect(giverTo(playerAcross(player), "across")).toBe(player);
    }
  });
});

describe("receiverFrom", () => {
  it("is the inverse of giverTo", () => {
    for (const player of PLAYERS) {
      for (const direction of ["right", "across", "left"] as const) {
        expect(giverTo(receiverFrom(player, direction), direction)).toBe(player);
      }
    }
  });
});
