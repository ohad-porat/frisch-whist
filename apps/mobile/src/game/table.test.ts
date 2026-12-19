import {
  type Action,
  type GameConfig,
  type GameEvent,
  type GameState,
  NO_TRUMP,
  PLAYERS,
  type Player,
  type PlayerView,
  Suit,
  applyAction,
  createGame,
  createGameConfig,
  getActivePlayers,
  getLegalActions,
  getPlayerView,
  handFromCards,
  makeCard,
  nextPlayer,
  Rank,
} from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import {
  EMPTY_AUCTION_LOG,
  EMPTY_TRICK,
  TABLE_SIDES,
  contractOf,
  gameProgress,
  handOrder,
  pendingRoundEnd,
  playerAt,
  shownScores,
  shownTrickOf,
  sideOf,
  tableCentre,
  tableSeats,
  trickCards,
  turnHint,
  updateAuctionHistory,
  updateAuctionLog,
  updateShownTrick,
} from "./table";

function config(end: GameConfig["end"] = { type: "rounds", rounds: 5 }): GameConfig {
  const result = createGameConfig({ end });
  if (!result.ok) {
    throw new Error("invalid test config");
  }
  return result.config;
}

interface Run {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

/**
 * Plays from a fresh deal until `until` holds, each player taking its first
 * legal action unless `choose` picks another.
 */
function playUntil(
  until: (state: GameState) => boolean,
  choose: (actions: readonly Action[]) => Action | undefined = (actions) => actions[0],
  seed = 11,
): Run {
  const start = createGame(config(), seed);
  let state = start.state;
  const events: GameEvent[] = [...start.events];
  for (let step = 0; step < 2000 && !until(state); step++) {
    const player = getActivePlayers(state)[0];
    if (player === undefined) {
      break;
    }
    const action = choose(getLegalActions(state, player));
    if (action === undefined) {
      throw new Error("no action chosen");
    }
    const result = applyAction(state, action);
    if (!result.ok) {
      throw new Error(`illegal test action: ${result.error.code}`);
    }
    state = result.state;
    events.push(...result.events);
  }
  if (!until(state)) {
    throw new Error("test game never reached the wanted state");
  }
  return { state, events };
}

/** Prefers a bid, so auctions end with a contract instead of a frisch. */
const bidFirst = (actions: readonly Action[]): Action | undefined =>
  actions.find((action) => action.type === "bid") ?? actions[0];

function viewOf(state: GameState, viewer: Player = 0): PlayerView {
  return getPlayerView(state, viewer);
}

describe("seating", () => {
  it("puts the viewer at the bottom and the next player on the right", () => {
    for (const viewer of PLAYERS) {
      expect(playerAt("bottom", viewer)).toBe(viewer);
      expect(playerAt("right", viewer)).toBe(nextPlayer(viewer));
      expect(playerAt("left", nextPlayer(viewer))).toBe(viewer);
    }
  });

  it("seats every player on exactly one side", () => {
    for (const viewer of PLAYERS) {
      const seated = TABLE_SIDES.map((side) => playerAt(side, viewer));
      expect([...seated].sort()).toEqual([...PLAYERS]);
      for (const side of TABLE_SIDES) {
        expect(sideOf(playerAt(side, viewer), viewer)).toBe(side);
      }
    }
  });
});

describe("updateAuctionLog", () => {
  const twoHearts = { tricks: 5, strain: Suit.Hearts };

  it("keeps each player's latest call", () => {
    const log = updateAuctionLog(EMPTY_AUCTION_LOG, [
      { type: "bid", player: 1, bid: twoHearts },
      { type: "passed", player: 2 },
      { type: "bid", player: 1, bid: { tricks: 6, strain: NO_TRUMP } },
    ]);
    expect(log).toEqual([
      null,
      { kind: "bid", bid: { tricks: 6, strain: NO_TRUMP } },
      { kind: "pass" },
      null,
    ]);
  });

  it("starts again after a new deal or a frisch", () => {
    const log = updateAuctionLog(EMPTY_AUCTION_LOG, [{ type: "passed", player: 3 }]);
    expect(updateAuctionLog(log, [{ type: "dealt", dealer: 0, redeal: false }])).toEqual(
      EMPTY_AUCTION_LOG,
    );
    expect(
      updateAuctionLog(log, [{ type: "frischCompleted", frischCount: 1, minimumBid: 6 }]),
    ).toEqual(EMPTY_AUCTION_LOG);
  });

  it("ignores events that are not calls", () => {
    const log = updateAuctionLog(EMPTY_AUCTION_LOG, [{ type: "passed", player: 3 }]);
    expect(updateAuctionLog(log, [{ type: "cardPlayed", player: 0, card: 5 }])).toBe(log);
  });
});

describe("updateAuctionHistory", () => {
  it("lists the calls in order and restarts after a frisch", () => {
    const passAll = (actions: readonly Action[]) =>
      actions.find((action) => action.type === "pass") ?? actions[0];
    const { state, events } = playUntil((s) => s.phase === "frisch", passAll);
    const history = updateAuctionHistory([], events);
    expect(history.map((entry) => entry.call.kind)).toEqual(["pass", "pass", "pass", "pass"]);
    expect(history[0]?.player).toBe(nextPlayer(state.dealer));
    expect(
      updateAuctionHistory(history, [{ type: "frischCompleted", frischCount: 1, minimumBid: 6 }]),
    ).toEqual([]);

    const bid = { tricks: 6, strain: Suit.Hearts };
    expect(
      updateAuctionHistory(
        [],
        [
          { type: "bid", player: 2, bid },
          { type: "passed", player: 3 },
        ],
      ),
    ).toEqual([
      { player: 2, call: { kind: "bid", bid } },
      { player: 3, call: { kind: "pass" } },
    ]);
  });
});

describe("tableSeats", () => {
  it("shows each player's latest call during the auction", () => {
    const { state, events } = playUntil((s) => s.phase === "auction" && s.passed.some(Boolean));
    const log = updateAuctionLog(EMPTY_AUCTION_LOG, events);
    const seats = tableSeats({
      view: viewOf(state),
      activePlayers: getActivePlayers(state),
      thinkingPlayer: null,
      viewerCanAct: false,
      auctionLog: log,
    });
    expect(seats.map((seat) => seat.side)).toEqual(TABLE_SIDES);
    for (const seat of seats) {
      const call = log[seat.player];
      expect(seat.status).toEqual(call === null ? { kind: "waiting" } : { kind: "call", call });
    }
  });

  it("shows an ended round, not the next deal, while the round ends", () => {
    const { state, events } = playUntil((s) => s.phase === "auction" && s.passed.some(Boolean));
    const seats = tableSeats({
      view: viewOf(state),
      activePlayers: getActivePlayers(state),
      thinkingPlayer: getActivePlayers(state)[0] ?? null,
      viewerCanAct: true,
      auctionLog: updateAuctionLog(EMPTY_AUCTION_LOG, events),
      paused: true,
      scores: [10, -20, 0, 36],
    });
    for (const seat of seats) {
      expect(seat.isActive || seat.isThinking || seat.isYourTurn).toBe(false);
      expect(seat.isDealer || seat.isContractor).toBe(false);
      expect(seat.status).toEqual({ kind: "none" });
      // Every card of the ended round is played; the next deal is not shown yet.
      expect(seat.cardsLeft).toBe(0);
    }
    expect(seats.map((seat) => seat.score)).toEqual(
      seats.map((seat) => [10, -20, 0, 36][seat.player]),
    );
  });

  it("marks the viewer, the dealer, who is to act and who is thinking", () => {
    const { state } = playUntil((s) => s.phase === "auction");
    const view = viewOf(state, 2);
    const active = getActivePlayers(state);
    const seats = tableSeats({
      view,
      activePlayers: active,
      thinkingPlayer: active[0] ?? null,
      viewerCanAct: false,
      auctionLog: EMPTY_AUCTION_LOG,
    });
    expect(seats.filter((seat) => seat.isViewer).map((seat) => seat.player)).toEqual([2]);
    expect(seats.filter((seat) => seat.isDealer).map((seat) => seat.player)).toEqual([view.dealer]);
    expect(seats.filter((seat) => seat.isActive).map((seat) => seat.player)).toEqual(active);
    expect(seats.filter((seat) => seat.isThinking).map((seat) => seat.player)).toEqual(active);
    expect(seats.every((seat) => seat.cardsLeft === 13)).toBe(true);
  });

  it("says it is your turn only when the viewer has legal moves", () => {
    const { state } = playUntil((s) => s.phase === "auction");
    const active = getActivePlayers(state);
    const viewer = active[0] ?? 0;
    const seatsFor = (viewerCanAct: boolean) =>
      tableSeats({
        view: viewOf(state, viewer),
        activePlayers: active,
        thinkingPlayer: null,
        viewerCanAct,
        auctionLog: EMPTY_AUCTION_LOG,
      });
    // A human viewer whose turn it is.
    expect(
      seatsFor(true)
        .filter((seat) => seat.isYourTurn)
        .map((seat) => seat.player),
    ).toEqual([viewer]);
    // A bot in the viewer's seat (bots-only game), between moves.
    expect(seatsFor(false).some((seat) => seat.isYourTurn)).toBe(false);
  });

  it("shows declarations, then tricks won against them", () => {
    const declaring = playUntil(
      (s) => s.phase === "declaration" && s.declarations.some((d) => d !== null),
      bidFirst,
    );
    const declaredSeats = tableSeats({
      view: viewOf(declaring.state),
      activePlayers: [],
      thinkingPlayer: null,
      viewerCanAct: false,
      auctionLog: EMPTY_AUCTION_LOG,
    });
    const contract = contractOf(viewOf(declaring.state));
    expect(declaredSeats.filter((seat) => seat.isContractor).map((seat) => seat.player)).toEqual([
      contract?.player,
    ]);
    expect(declaredSeats.some((seat) => seat.status.kind === "declared")).toBe(true);

    const playing = playUntil((s) => s.phase === "play" && s.trick.cards.length > 0, bidFirst);
    const view = viewOf(playing.state);
    if (view.phase !== "play") {
      throw new Error("expected the play phase");
    }
    for (const seat of tableSeats({
      view,
      activePlayers: [],
      thinkingPlayer: null,
      viewerCanAct: false,
      auctionLog: EMPTY_AUCTION_LOG,
    })) {
      expect(seat.status).toEqual({
        kind: "tricks",
        won: view.tricksWon[seat.player],
        declared: view.declarations[seat.player],
      });
    }
  });

  it("shows who still chooses frisch cards", () => {
    const passAll = (actions: readonly Action[]) =>
      actions.find((action) => action.type === "pass") ?? actions[0];
    const { state } = playUntil((s) => s.phase === "frisch", passAll);
    const seats = tableSeats({
      view: viewOf(state),
      activePlayers: getActivePlayers(state),
      thinkingPlayer: null,
      viewerCanAct: false,
      auctionLog: EMPTY_AUCTION_LOG,
    });
    expect(seats.every((seat) => seat.status.kind === "choosing")).toBe(true);
  });
});

describe("centre of the table", () => {
  it("has no contract or trick during the auction", () => {
    const { state } = playUntil((s) => s.phase === "auction");
    expect(contractOf(viewOf(state))).toBeNull();
    expect(shownTrickOf(viewOf(state))).toEqual(EMPTY_TRICK);
  });

  it("names the phase during the auction and frisch", () => {
    const { state } = playUntil((s) => s.phase === "auction");
    expect(tableCentre(viewOf(state))).toEqual({ kind: "auction", highest: null, minimum: 5 });
    const passAll = (actions: readonly Action[]) =>
      actions.find((action) => action.type === "pass") ?? actions[0];
    const frisch = playUntil((s) => s.phase === "frisch", passAll);
    expect(tableCentre(viewOf(frisch.state))).toEqual({ kind: "frisch" });
  });

  it("shows the bid to beat during the auction, and the minimum after a frisch", () => {
    const opened = playUntil((s) => s.phase === "auction" && s.highestBid !== null, bidFirst);
    const view = viewOf(opened.state);
    if (view.phase !== "auction") {
      throw new Error("expected the auction");
    }
    expect(tableCentre(view)).toEqual({ kind: "auction", highest: view.highestBid, minimum: 5 });

    const passAll = (actions: readonly Action[]) =>
      actions.find((action) => action.type === "pass") ?? actions[0];
    const afterFrisch = playUntil(
      (s) => s.phase === "auction" && s.frischCount === 1,
      (actions) => actions.find((action) => action.type === "pass") ?? passAll(actions),
    );
    expect(tableCentre(viewOf(afterFrisch.state))).toEqual({
      kind: "auction",
      highest: null,
      minimum: 6,
    });
  });

  it("shows only the trump while players declare", () => {
    const { state } = playUntil((s) => s.phase === "declaration", bidFirst);
    const view = viewOf(state);
    if (view.phase !== "declaration") {
      throw new Error("expected the declaration phase");
    }
    expect(tableCentre(view)).toEqual({
      kind: "trump",
      strain: view.contract.bid.strain,
      balance: null,
    });
  });

  it("adds Over or Under, and by how much, once all have declared", () => {
    const { state } = playUntil((s) => s.phase === "play", bidFirst);
    const view = viewOf(state);
    if (view.phase !== "play") {
      throw new Error("expected the play phase");
    }
    const total = view.declarations.reduce((sum, declared) => sum + declared, 0);
    const centre = tableCentre(view);
    expect(centre).toEqual({
      kind: "trump",
      strain: view.contract.bid.strain,
      balance: { type: total > 13 ? "over" : "under", by: Math.abs(total - 13) },
    });
    expect(centre.kind === "trump" && centre.balance !== null && centre.balance.by > 0).toBe(true);
  });

  it("places each trick card on its player's side, in play order", () => {
    const { state } = playUntil((s) => s.phase === "play" && s.trick.cards.length === 3, bidFirst);
    const view = viewOf(state, 1);
    if (view.phase !== "play") {
      throw new Error("expected the play phase");
    }
    const cards = trickCards(shownTrickOf(view), 1);
    expect(cards.map((entry) => entry.card)).toEqual(view.trick.cards);
    expect(cards[0]?.player).toBe(view.trick.leader);
    for (const entry of cards) {
      expect(entry.side).toBe(sideOf(entry.player, 1));
    }
  });

  it("builds the same trick from the events as the view holds", () => {
    const { state, events } = playUntil(
      (s) => s.phase === "play" && s.tricksWon.some((won) => won > 0) && s.trick.cards.length === 2,
      bidFirst,
    );
    const shown = events.reduce(updateShownTrick, EMPTY_TRICK);
    expect(shown).toEqual(shownTrickOf(viewOf(state)));
  });

  it("keeps a won trick, with its winner, until the next card", () => {
    const { events } = playUntil(
      (s) => s.phase === "play" && s.tricksWon.some((won) => won > 0) && s.trick.cards.length === 0,
      bidFirst,
    );
    const shown = events.reduce(updateShownTrick, EMPTY_TRICK);
    const won = events.filter((event) => event.type === "trickWon").at(-1);
    expect(shown.cards).toHaveLength(4);
    expect(shown.winner).toBe(won?.type === "trickWon" ? won.player : undefined);

    const next = updateShownTrick(shown, { type: "cardPlayed", player: 2, card: 0 });
    expect(next).toEqual({ cards: [{ card: 0, player: 2 }], winner: null });
    expect(updateShownTrick(shown, { type: "dealt", dealer: 0, redeal: false })).toEqual(
      EMPTY_TRICK,
    );
  });

  it("reports the round being played and the end condition", () => {
    const { state } = playUntil((s) => s.phase === "auction");
    expect(gameProgress(viewOf(state))).toEqual({ kind: "rounds", round: 1, rounds: 5 });
    const target = createGame(config({ type: "targetScore", target: 100 }), 3).state;
    expect(gameProgress(viewOf(target))).toEqual({ kind: "targetScore", round: 1, target: 100 });
  });

  it("names an ended round until the next deal is shown", () => {
    const { state, events } = playUntil(
      (s) => s.roundsPlayed === 1 && s.phase === "auction",
      bidFirst,
    );
    const ending = pendingRoundEnd(events);
    expect(ending).not.toBeNull();
    expect(gameProgress(viewOf(state)).round).toBe(2);
    expect(gameProgress(viewOf(state), ending).round).toBe(1);
  });
});

describe("handOrder", () => {
  it("groups suits with alternating colours, high cards first", () => {
    const hand = handFromCards([
      makeCard(Suit.Clubs, Rank.Two),
      makeCard(Suit.Diamonds, Rank.Ace),
      makeCard(Suit.Spades, Rank.Three),
      makeCard(Suit.Spades, Rank.King),
      makeCard(Suit.Hearts, Rank.Ten),
      makeCard(Suit.Clubs, Rank.Queen),
    ]);
    expect(handOrder(hand)).toEqual([
      makeCard(Suit.Spades, Rank.King),
      makeCard(Suit.Spades, Rank.Three),
      makeCard(Suit.Hearts, Rank.Ten),
      makeCard(Suit.Clubs, Rank.Queen),
      makeCard(Suit.Clubs, Rank.Two),
      makeCard(Suit.Diamonds, Rank.Ace),
    ]);
  });

  it("shows an empty hand as no cards", () => {
    expect(handOrder(handFromCards([]))).toEqual([]);
  });
});

describe("round end", () => {
  const scored: GameEvent = {
    type: "roundScored",
    tricksWon: [4, 2, 7, 0],
    scoreChanges: [26, -20, -10, 50],
    scores: [26, -20, -10, 50],
  };
  const played: GameEvent = { type: "cardPlayed", player: 1, card: 0 };

  it("finds the round end among the events waiting behind an animation", () => {
    expect(pendingRoundEnd([played, scored])).toBe(scored);
    expect(pendingRoundEnd([played])).toBeNull();
  });

  it("shows the totals before the round until its summary shows", () => {
    const totals = [36, -10, 0, 60] as const;
    expect(shownScores(totals, scored, false)).toEqual([10, 10, 10, 10]);
    expect(shownScores(totals, scored, true)).toBe(totals);
    expect(shownScores(totals, null, false)).toBe(totals);
    const cancelled: GameEvent = { type: "roundCancelled", tricksWon: [4, 2, 7, 0], counted: true };
    expect(shownScores(totals, pendingRoundEnd([cancelled]), false)).toBe(totals);
  });
});

describe("turnHint (A-25b)", () => {
  const play = getPlayerView(playUntil((state) => state.phase === "play", bidFirst).state, 0);
  if (play.phase !== "play") {
    throw new Error("not in play");
  }
  const spade = makeCard(Suit.Spades, Rank.Two);
  const withTrick = (cards: typeof play.trick.cards, hand: typeof play.hand) => ({
    ...play,
    trick: { ...play.trick, cards },
    hand,
  });

  it("asks to lead an empty trick", () => {
    expect(turnHint(withTrick([], play.hand))).toEqual({ kind: "lead" });
  });

  it("asks to follow the suit led when the hand has it", () => {
    const hand = handFromCards([makeCard(Suit.Spades, Rank.Ace), makeCard(Suit.Hearts, Rank.Two)]);
    expect(turnHint(withTrick([spade], hand))).toEqual({ kind: "follow", suit: Suit.Spades });
  });

  it("allows any card when the hand has none of the suit led", () => {
    const hand = handFromCards([makeCard(Suit.Hearts, Rank.Ace), makeCard(Suit.Clubs, Rank.Two)]);
    expect(turnHint(withTrick([spade], hand))).toEqual({ kind: "any" });
  });

  it("gives no hint outside play", () => {
    const auction = getPlayerView(createGame(config(), 11).state, 0);
    expect(turnHint(auction)).toBeNull();
  });
});
