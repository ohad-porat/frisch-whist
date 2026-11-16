import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { Action, ActionResult } from "./actions.js";
import { type Bid, NO_TRUMP, type Strain, isHigherBid } from "./bid.js";
import { Suit } from "./cards.js";
import { type RulesConfig, createGameConfig } from "./config.js";
import type { GameEvent } from "./events.js";
import { applyAction, createGame, getLegalActions } from "./game.js";
import { openingBidder } from "./round.js";
import type { Player } from "./seating.js";
import type { AuctionState, GameState } from "./state.js";

const { Clubs, Diamonds, Hearts, Spades } = Suit;

/** A fresh auction with dealer 0, so by default the speaking order is 1, 2, 3, 0. */
function auction(
  rules: Partial<RulesConfig> = {},
  overrides: Partial<AuctionState> = {},
  seed = 1,
): AuctionState {
  const result = createGameConfig({ end: { type: "rounds", rounds: 10 }, rules });
  if (!result.ok) {
    throw new Error("invalid test config");
  }
  const { state } = createGame(result.config, seed);
  if (state.phase !== "auction") {
    throw new Error("expected an auction");
  }
  return { ...state, dealer: 0, toAct: openingBidder(result.config.rules, 0), ...overrides };
}

const pass = (player: Player): Action => ({ type: "pass", player });
const bid = (player: Player, tricks: number, strain: Strain): Action => ({
  type: "bid",
  player,
  bid: { tricks, strain },
});

/** Applies actions in order, failing the test on the first rejected one. */
function run(
  state: GameState,
  actions: readonly Action[],
): { state: GameState; events: GameEvent[] } {
  let current = state;
  const events: GameEvent[] = [];
  for (const action of actions) {
    const result = applyAction(current, action);
    if (!result.ok) {
      throw new Error(`rejected ${JSON.stringify(action)}: ${JSON.stringify(result.error)}`);
    }
    current = result.state;
    events.push(...result.events);
  }
  return { state: current, events };
}

function expectIllegal(result: ActionResult, reason: string): void {
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe("ILLEGAL_ACTION");
    expect(result.error.data).toEqual(expect.objectContaining({ reason }));
  }
}

function asAuction(state: GameState): AuctionState {
  if (state.phase !== "auction") {
    throw new Error(`expected auction, got ${state.phase}`);
  }
  return state;
}

describe("auction: turn order", () => {
  it("passes the turn to the right, with the dealer speaking last", () => {
    const start = auction();
    expect(start.toAct).toBe(1);
    const { state } = run(start, [pass(1), bid(2, 5, Clubs), pass(3)]);
    expect(asAuction(state).toAct).toBe(0);
  });

  it("starts with the dealer when the opening-bidder house rule says so", () => {
    const start = auction({ openingBidder: "dealer" });
    expect(start.toAct).toBe(0);
    expect(asAuction(run(start, [pass(0)]).state).toAct).toBe(1);
  });

  it("skips players who passed (a pass is final)", () => {
    const { state } = run(auction(), [
      bid(1, 5, Clubs),
      pass(2),
      bid(3, 5, Diamonds),
      bid(0, 5, Hearts),
    ]);
    expect(asAuction(state).toAct).toBe(1);
    expect(asAuction(run(state, [pass(1)]).state).toAct).toBe(3);
  });

  it("does not let a player who passed act again", () => {
    const { state } = run(auction(), [
      pass(1),
      bid(2, 5, Clubs),
      bid(3, 5, Diamonds),
      bid(0, 5, Hearts),
    ]);
    const result = applyAction(state, bid(1, 6, Clubs));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("NOT_YOUR_TURN");
    }
  });
});

describe("auction: bids", () => {
  it("accepts the same number in a higher suit", () => {
    const { state } = run(auction(), [bid(1, 5, Clubs), bid(2, 5, Diamonds)]);
    expect(asAuction(state).highestBid).toEqual({
      player: 2,
      bid: { tricks: 5, strain: Diamonds },
    });
  });

  it("rejects an equal bid", () => {
    const { state } = run(auction(), [bid(1, 6, Hearts)]);
    expectIllegal(applyAction(state, bid(2, 6, Hearts)), "BID_TOO_LOW");
  });

  it("rejects No Trump over a suit at the same number (No Trump is the lowest strain)", () => {
    const { state } = run(auction(), [bid(1, 5, Clubs)]);
    expectIllegal(applyAction(state, bid(2, 5, NO_TRUMP)), "BID_TOO_LOW");
    expect(run(state, [bid(2, 6, NO_TRUMP)]).state.phase).toBe("auction");
  });

  it("rejects bids below the minimum of 5", () => {
    expectIllegal(applyAction(auction(), bid(1, 4, Spades)), "BID_TOO_LOW");
  });

  it("raises the minimum by 1 per frisch already played", () => {
    const start = auction({}, { frischCount: 2 });
    expectIllegal(applyAction(start, bid(1, 6, Spades)), "BID_TOO_LOW");
    expect(run(start, [bid(1, 7, NO_TRUMP)]).state.phase).toBe("auction");
  });

  it("keeps the minimum at 5 when the increase house rule is off", () => {
    const start = auction({ raiseMinimumBidAfterFrisch: false }, { frischCount: 2 });
    expect(run(start, [bid(1, 5, Clubs)]).state.phase).toBe("auction");
  });

  it.each([
    [{ tricks: 14, strain: Clubs }],
    [{ tricks: 5.5, strain: Clubs }],
    [{ tricks: 5, strain: 4 }],
    [{ tricks: "5", strain: Clubs }],
    [{ tricks: 5 }],
    [undefined],
  ])("rejects malformed bid %j", (malformed) => {
    const action = { type: "bid", player: 1, bid: malformed } as unknown as Action;
    expectIllegal(applyAction(auction(), action), "INVALID_BID");
  });

  it("emits a bid event", () => {
    expect(run(auction(), [bid(1, 5, Hearts)]).events).toEqual([
      { type: "bid", player: 1, bid: { tricks: 5, strain: Hearts } },
    ]);
  });
});

describe("auction: winning", () => {
  it("ends when one active player remains and has bid", () => {
    const start = auction();
    const { state, events } = run(start, [bid(1, 5, Clubs), pass(2), pass(3), pass(0)]);
    const contract = { player: 1, bid: { tricks: 5, strain: Clubs } };
    expect(state).toEqual(
      expect.objectContaining({
        phase: "declaration",
        contract,
        declarations: [null, 5, null, null],
        toAct: 2,
        hands: start.hands,
        dealer: 0,
      }),
    );
    expect(events.at(-1)).toEqual({ type: "auctionWon", contract });
  });

  it("keeps going while two or more active players remain", () => {
    const { state } = run(auction(), [bid(1, 5, Clubs), bid(2, 6, Clubs), pass(3), pass(0)]);
    expect(asAuction(state).toAct).toBe(1);
  });

  // RULES.md edge case: the first three pass, the fourth bids and wins at once.
  it("lets the fourth player win immediately after three passes", () => {
    const { state, events } = run(auction(), [pass(1), pass(2), pass(3), bid(0, 6, Hearts)]);
    expect(state.phase).toBe("declaration");
    expect(events.slice(-2)).toEqual([
      { type: "bid", player: 0, bid: { tricks: 6, strain: Hearts } },
      { type: "auctionWon", contract: { player: 0, bid: { tricks: 6, strain: Hearts } } },
    ]);
  });

  // RULES.md edge case: 13 spades cannot be outbid, so it wins immediately.
  it("ends the auction immediately on 13 spades", () => {
    const { state, events } = run(auction(), [bid(1, 5, Clubs), bid(2, 13, Spades)]);
    expect(state).toEqual(
      expect.objectContaining({
        phase: "declaration",
        contract: { player: 2, bid: { tricks: 13, strain: Spades } },
      }),
    );
    expect(events.at(-1)?.type).toBe("auctionWon");
  });

  it("does not end the auction on 13 hearts", () => {
    const { state } = run(auction(), [bid(1, 13, Hearts)]);
    expect(asAuction(state).toAct).toBe(2);
  });
});

describe("auction: all pass", () => {
  it("starts the first frisch when everyone passes", () => {
    const { state, events } = run(auction(), [pass(1), pass(2), pass(3), pass(0)]);
    expect(state).toEqual(
      expect.objectContaining({
        phase: "frisch",
        frischCount: 1,
        selections: [null, null, null, null],
      }),
    );
    expect(events.at(-1)).toEqual({ type: "frischStarted", frischCount: 1, direction: "right" });
  });

  it("reports the rotating direction for later frisches", () => {
    const start = auction({ frischDirection: "rotating" }, { frischCount: 1 });
    const { events } = run(start, [pass(1), pass(2), pass(3), pass(0)]);
    expect(events.at(-1)).toEqual({ type: "frischStarted", frischCount: 2, direction: "across" });
  });

  it("has the same dealer redeal after the third frisch by default", () => {
    const start = auction({}, { frischCount: 3, roundsPlayed: 4 });
    const { state, events } = run(start, [pass(1), pass(2), pass(3), pass(0)]);
    const redealt = asAuction(state);
    expect(redealt.dealer).toBe(0);
    expect(redealt.frischCount).toBe(0);
    expect(redealt.roundsPlayed).toBe(4);
    expect(redealt.highestBid).toBeNull();
    expect(redealt.passed).toEqual([false, false, false, false]);
    expect(redealt.hands).not.toEqual(start.hands);
    expect(events.at(-1)).toEqual({ type: "dealt", dealer: 0, redeal: true });
  });

  // RULES.md edge case: with the setting at 2, all-pass after the second frisch redeals.
  it("redeals after the second frisch when only two are allowed", () => {
    const allPass = [pass(1), pass(2), pass(3), pass(0)];
    const twoFrisches = { frischesBeforeRedeal: 2 as const };
    expect(run(auction(twoFrisches, { frischCount: 1 }), allPass).state.phase).toBe("frisch");
    const { state, events } = run(auction(twoFrisches, { frischCount: 2 }), allPass);
    expect(asAuction(state).frischCount).toBe(0);
    expect(events.at(-1)).toEqual({ type: "dealt", dealer: 0, redeal: true });
  });
});

describe("auction: legal actions", () => {
  it("offers pass and every bid from 5 No Trump to 13 spades at the start", () => {
    const actions = getLegalActions(auction(), 1);
    expect(actions).toHaveLength(1 + 9 * 5);
    expect(actions[0]).toEqual(pass(1));
    expect(actions[1]).toEqual(bid(1, 5, NO_TRUMP));
    expect(actions.at(-1)).toEqual(bid(1, 13, Spades));
  });

  it("offers only bids above the current highest bid", () => {
    const { state } = run(auction(), [bid(1, 13, Hearts)]);
    expect(getLegalActions(state, 2)).toEqual([pass(2), bid(2, 13, Spades)]);
  });

  it("starts at the raised minimum after frisches", () => {
    const actions = getLegalActions(auction({}, { frischCount: 3 }), 1);
    expect(actions).toHaveLength(1 + 6 * 5);
    expect(actions[1]).toEqual(bid(1, 8, NO_TRUMP));
  });

  it("finishes every random legal auction with a winner, a frisch or a redeal", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 3 }),
        fc.array(fc.nat(), { minLength: 200, maxLength: 200 }),
        fc.integer({ min: 0, max: 1000 }),
        (frischCount, choices, seed) => {
          let state: GameState = auction({}, { frischCount }, seed);
          let highest: Bid | null = null;
          let steps = 0;
          while (state.phase === "auction") {
            const player = state.toAct;
            const legal = getLegalActions(state, player);
            const action = legal[(choices[steps] ?? 0) % legal.length];
            if (action === undefined) {
              throw new Error("no legal action");
            }
            const result = applyAction(state, action);
            expect(result.ok).toBe(true);
            if (!result.ok) {
              return;
            }
            if (action.type === "bid") {
              expect(highest === null || isHigherBid(action.bid, highest)).toBe(true);
              highest = action.bid;
            }
            steps++;
            const redealt = result.events.some((event) => event.type === "dealt");
            state = result.state;
            if (redealt) {
              expect(frischCount).toBe(3);
              break;
            }
          }
          expect(steps).toBeLessThanOrEqual(4 + 9 * 5 * 4);
          expect(["auction", "frisch", "declaration"]).toContain(state.phase);
        },
      ),
    );
  });
});
