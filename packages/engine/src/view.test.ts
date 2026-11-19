import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { type Card, DECK_SIZE } from "./cards.js";
import { HAND_SIZE } from "./deal.js";
import { giverTo } from "./frisch.js";
import { applyAction, createGame, getActivePlayers, getLegalActions } from "./game.js";
import { EMPTY_HAND, addCard, countCards, handFromCards, handToCards, hasCard } from "./hand.js";
import { type RngState, createRng, nextInt, nextUint32, shuffle } from "./rng.js";
import { PLAYERS, type PerPlayer, type Player, perPlayer } from "./seating.js";
import type { FrischRecord, FrischState, GameState } from "./state.js";
import {
  allPass,
  auction,
  declaration,
  expectPhase,
  finishRound,
  frisch,
  run,
  testConfig,
  trickPlay,
} from "./test-utils.js";
import { type PlayerView, getPlayerView } from "./view.js";

/** Narrows a view to one phase, failing the test otherwise. */
function expectViewPhase<P extends PlayerView["phase"]>(
  view: PlayerView,
  phase: P,
): Extract<PlayerView, { phase: P }> {
  if (view.phase !== phase) {
    throw new Error(`expected phase ${phase}, got ${view.phase}`);
  }
  return view as Extract<PlayerView, { phase: P }>;
}

/** The first frisch of a deal (dealer 0, everyone passed). */
function firstFrisch(): FrischState {
  return expectPhase(run(auction(), allPass).state, "frisch");
}

function lowestThree(state: GameState, player: Player): Card[] {
  return handToCards(state.hands[player]).slice(0, 3);
}

describe("player view: content", () => {
  it("shows only the player's own hand in a fresh deal", () => {
    const state = auction();
    for (const player of PLAYERS) {
      const view = expectViewPhase(getPlayerView(state, player), "auction");
      expect(view.player).toBe(player);
      expect(view.hand).toBe(state.hands[player]);
      expect(view.handSizes).toEqual([HAND_SIZE, HAND_SIZE, HAND_SIZE, HAND_SIZE]);
      expect(view.played).toBe(EMPTY_HAND);
      expect(view.frisches).toEqual([]);
      expect(view.toAct).toBe(state.toAct);
      expect(view.highestBid).toBeNull();
      expect(view.passed).toEqual(state.passed);
    }
  });

  it("never exposes the RNG or the other hands", () => {
    const view = getPlayerView(auction(), 0);
    expect(view).not.toHaveProperty("rng");
    expect(view).not.toHaveProperty("hands");
  });

  it("shows who has chosen in a frisch, but only the player's own choice", () => {
    const start = firstFrisch();
    const picks = PLAYERS.map((p) => frisch(p, lowestThree(start, p)));
    const state = run(start, picks.slice(0, 2)).state;

    const chooser = expectViewPhase(getPlayerView(state, 0), "frisch");
    const waiting = expectViewPhase(getPlayerView(state, 2), "frisch");
    expect(chooser.selection).toEqual(lowestThree(start, 0));
    expect(chooser.chosen).toEqual([true, true, false, false]);
    expect(waiting.selection).toBeNull();
    expect(waiting.chosen).toEqual([true, true, false, false]);
    expect(waiting).not.toHaveProperty("selections");
  });

  it("shows the cards the player passed and received in each frisch", () => {
    const start = firstFrisch();
    const state = run(
      start,
      PLAYERS.map((p) => frisch(p, lowestThree(start, p))),
    ).state;
    const [record] = state.frisches;
    if (record === undefined) {
      throw new Error("expected a frisch record");
    }
    for (const player of PLAYERS) {
      const view = getPlayerView(state, player);
      expect(view.frisches).toEqual([
        {
          direction: record.direction,
          passed: lowestThree(start, player),
          received: lowestThree(start, giverTo(player, record.direction)),
        },
      ]);
      // A frisch moves cards between hands but plays none.
      expect(view.played).toBe(EMPTY_HAND);
      expect(view.handSizes).toEqual([HAND_SIZE, HAND_SIZE, HAND_SIZE, HAND_SIZE]);
    }
  });

  it("shows the contract and declarations made so far", () => {
    const state = declaration(1, 5, 3);
    const view = expectViewPhase(getPlayerView(state, 3), "declaration");
    expect(view.contract).toEqual({ player: 1, bid: { tricks: 5, strain: 3 } });
    expect(view.declarations).toEqual(state.declarations);
    expect(view.toAct).toBe(state.toAct);
  });

  it("shows the public trick-play state", () => {
    const state = trickPlay(1, 5, 3);
    const view = expectViewPhase(getPlayerView(state, 2), "play");
    expect(view.contract).toEqual(state.contract);
    expect(view.declarations).toEqual(state.declarations);
    expect(view.tricksWon).toEqual([0, 0, 0, 0]);
    expect(view.toAct).toBe(1);
  });

  it("tracks played cards and hand sizes during trick play", () => {
    const state = trickPlay(1, 5, 3);
    const [lead] = handToCards(state.hands[1]);
    if (lead === undefined) {
      throw new Error("empty hand");
    }
    const next = run(state, [{ type: "play", player: 1, card: lead }]).state;
    const view = expectViewPhase(getPlayerView(next, 3), "play");
    expect(view.played).toBe(addCard(EMPTY_HAND, lead));
    expect(view.trick).toEqual({ leader: 1, cards: [lead] });
    expect(view.handSizes).toEqual([HAND_SIZE, HAND_SIZE - 1, HAND_SIZE, HAND_SIZE]);
    expect(hasCard(view.hand, lead)).toBe(false);
  });

  it("shows the winners when the game is over", () => {
    const { state } = finishRound({
      declarations: [0, 5, 4, 3],
      tricksWonBefore: [0, 5, 4, 3],
      lastWinner: 0,
      end: { type: "rounds", rounds: 5 },
    });
    const done = expectPhase(state, "gameOver");
    const view = expectViewPhase(getPlayerView(done, 1), "gameOver");
    expect(view.winners).toEqual(done.winners);
    expect(view.scores).toEqual(done.scores);
  });
});

/** Plays `steps` random legal actions, passing often so frisches happen. */
function randomState(seed: number, steps: number): GameState {
  let state: GameState = createGame(testConfig(), seed).state;
  let rng = createRng(seed + 1);
  for (let i = 0; i < steps && state.phase !== "gameOver"; i++) {
    const active = getActivePlayers(state);
    const who = nextInt(rng, active.length);
    const player = active[who.value];
    if (player === undefined) {
      break;
    }
    const legal = getLegalActions(state, player);
    const coin = nextInt(who.rng, 2);
    const pick = nextInt(coin.rng, legal.length);
    rng = pick.rng;
    const passAction = legal.find((action) => action.type === "pass");
    const action = coin.value === 0 && passAction !== undefined ? passAction : legal[pick.value];
    if (action === undefined) {
      break;
    }
    const result = applyAction(state, action);
    if (!result.ok) {
      throw new Error(`rejected ${JSON.stringify(result.error)}`);
    }
    state = result.state;
  }
  return state;
}

/** Any 3 distinct cards. */
function randomThree(rng: RngState): { cards: Card[]; rng: RngState } {
  const deck = Array.from({ length: DECK_SIZE }, (_, card) => card);
  const draw = shuffle(deck, rng);
  return { cards: draw.value.slice(0, 3), rng: draw.rng };
}

/**
 * Changes everything `viewer` must not see: deals the other players' cards
 * among them again (keeping hand sizes), and replaces the RNG, the other
 * players' frisch choices and the cards passed between other players.
 */
function perturbHidden(state: GameState, viewer: Player, seed: number): GameState {
  let rng = createRng(seed);
  const others = PLAYERS.filter((p) => p !== viewer);
  const hidden = shuffle(
    others.flatMap((p) => handToCards(state.hands[p])),
    rng,
  );
  rng = hidden.rng;
  const pool = hidden.value;
  const hands = perPlayer((p) =>
    p === viewer ? state.hands[p] : handFromCards(pool.splice(0, countCards(state.hands[p]))),
  );

  const replace = (cards: readonly Card[]): readonly Card[] => {
    const draw = randomThree(rng);
    rng = draw.rng;
    return draw.cards.length === cards.length ? draw.cards : cards;
  };
  const frisches = state.frisches.map(({ direction, passed }): FrischRecord => ({
    direction,
    passed: perPlayer((p) =>
      p === viewer || p === giverTo(viewer, direction) ? passed[p] : replace(passed[p]),
    ),
  }));
  const newRng = nextUint32(rng).value;
  const perturbed: GameState = { ...state, hands, frisches, rng: newRng };
  if (perturbed.phase !== "frisch") {
    return perturbed;
  }
  const selections: PerPlayer<readonly Card[] | null> = perPlayer((p) => {
    const selection = perturbed.selections[p];
    return p === viewer || selection === null ? selection : replace(selection);
  });
  return { ...perturbed, selections };
}

describe("player view: no hidden information leaks", () => {
  it("does not change when anything the player cannot see changes", () => {
    fc.assert(
      fc.property(
        fc.nat(),
        fc.integer({ min: 0, max: 120 }),
        fc.constantFrom(...PLAYERS),
        fc.nat(),
        (seed, steps, viewer, perturbSeed) => {
          const state = randomState(seed, steps);
          const perturbed = perturbHidden(state, viewer, perturbSeed);
          expect(getPlayerView(perturbed, viewer)).toEqual(getPlayerView(state, viewer));
        },
      ),
      { numRuns: 300 },
    );
  });

  it("reaches frisches and every phase in the random states it checks", () => {
    const phases = new Set<string>();
    let frisches = 0;
    for (let seed = 0; seed < 200; seed++) {
      const state = randomState(seed, seed % 121);
      phases.add(state.phase);
      frisches += state.frisches.length;
    }
    expect([...phases].sort()).toEqual(["auction", "declaration", "frisch", "play"]);
    expect(frisches).toBeGreaterThan(0);
  });
});
