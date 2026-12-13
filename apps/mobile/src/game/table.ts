import {
  type Bid,
  type Card,
  type Contract,
  type GameEvent,
  type Hand,
  type PerPlayer,
  type Player,
  type PlayerView,
  type RoundType,
  type Strain,
  MAX_TRICKS,
  Suit,
  cardsInSuit,
  minimumBidTricks,
  perPlayer,
  roundTypeOf,
  seatAfter,
} from "@frisch-whist/engine";

/**
 * What the game table shows (A-10), worked out from the viewer's
 * `PlayerView` as plain data: who sits where, what each seat's panel says,
 * the trick and the contract. Pure, so it is tested without React; the
 * table components only lay it out.
 */

// --- Seating --------------------------------------------------------------

/**
 * Sides of the table as the viewer sees it. The viewer sits at the bottom
 * and play moves to the right, so the next player is on the right. These are
 * physical sides: they do not flip in a right-to-left language.
 */
export type TableSide = "bottom" | "right" | "top" | "left";

/** Sides in play order from the viewer: each is the next player's. */
export const TABLE_SIDES: readonly TableSide[] = ["bottom", "right", "top", "left"];

/** The player sitting on `side`. */
export function playerAt(side: TableSide, viewer: Player): Player {
  return seatAfter(viewer, TABLE_SIDES.indexOf(side));
}

/** The side `player` sits on. */
export function sideOf(player: Player, viewer: Player): TableSide {
  return TABLE_SIDES.find((side) => playerAt(side, viewer) === player) ?? "bottom";
}

// --- Auction log ----------------------------------------------------------

/** A player's latest call in the current auction. */
export type AuctionCall = { readonly kind: "bid"; readonly bid: Bid } | { readonly kind: "pass" };

/**
 * Each player's latest call. The `PlayerView` only keeps the highest bid
 * and who passed, so the table follows the events for the rest.
 */
export type AuctionLog = PerPlayer<AuctionCall | null>;

export const EMPTY_AUCTION_LOG: AuctionLog = perPlayer(() => null);

/** The log after `events`. A new deal or a finished frisch restarts the auction. */
export function updateAuctionLog(log: AuctionLog, events: readonly GameEvent[]): AuctionLog {
  let next = log;
  for (const event of events) {
    switch (event.type) {
      case "dealt":
      case "frischCompleted":
        next = EMPTY_AUCTION_LOG;
        break;
      case "bid":
        next = withCall(next, event.player, { kind: "bid", bid: event.bid });
        break;
      case "passed":
        next = withCall(next, event.player, { kind: "pass" });
        break;
      default:
        break;
    }
  }
  return next;
}

function withCall(log: AuctionLog, player: Player, call: AuctionCall): AuctionLog {
  return perPlayer((p) => (p === player ? call : log[p]));
}

/** One call of the auction, in order (A-12). */
export interface AuctionEntry {
  readonly player: Player;
  readonly call: AuctionCall;
}

/**
 * Every call of the current auction, in order. Like the log, it restarts on
 * a new deal and after a frisch, where a new auction begins.
 */
export type AuctionHistory = readonly AuctionEntry[];

export function updateAuctionHistory(
  history: AuctionHistory,
  events: readonly GameEvent[],
): AuctionHistory {
  let next = history;
  for (const event of events) {
    switch (event.type) {
      case "dealt":
      case "frischCompleted":
        next = [];
        break;
      case "bid":
        next = [...next, { player: event.player, call: { kind: "bid", bid: event.bid } }];
        break;
      case "passed":
        next = [...next, { player: event.player, call: { kind: "pass" } }];
        break;
      default:
        break;
    }
  }
  return next;
}

// --- Seats ----------------------------------------------------------------

/** The line under a seat's name, by phase. */
export type SeatStatus =
  | { readonly kind: "none" }
  | { readonly kind: "call"; readonly call: AuctionCall }
  | { readonly kind: "choosing" }
  | { readonly kind: "chosen" }
  | { readonly kind: "declared"; readonly tricks: number }
  | { readonly kind: "tricks"; readonly won: number; readonly declared: number };

export interface SeatInfo {
  readonly player: Player;
  readonly side: TableSide;
  readonly isViewer: boolean;
  readonly isDealer: boolean;
  /** Won the auction this round. */
  readonly isContractor: boolean;
  /** The game is waiting for this player. */
  readonly isActive: boolean;
  /** A bot computing its move. */
  readonly isThinking: boolean;
  /** The human viewer may act now (never true for a bot in a bots-only game). */
  readonly isYourTurn: boolean;
  readonly score: number;
  readonly cardsLeft: number;
  readonly status: SeatStatus;
}

export interface TableInput {
  readonly view: PlayerView;
  readonly activePlayers: readonly Player[];
  readonly thinkingPlayer: Player | null;
  /** The viewer is the human and has legal moves now. */
  readonly viewerCanAct: boolean;
  readonly auctionLog: AuctionLog;
  /**
   * A round summary is showing (A-15): the view has moved on to the next
   * deal, but the table has not, so nobody is marked as waited for and the
   * seats show no calls.
   */
  readonly paused?: boolean;
}

/** Every seat, in `TABLE_SIDES` order (the viewer first). */
export function tableSeats(input: TableInput): readonly SeatInfo[] {
  const { view, activePlayers, thinkingPlayer, viewerCanAct, paused = false } = input;
  const contract = contractOf(view);
  return TABLE_SIDES.map((side) => {
    const player = playerAt(side, view.player);
    return {
      player,
      side,
      isViewer: player === view.player,
      isDealer: player === view.dealer,
      isContractor: contract?.player === player,
      isActive: !paused && activePlayers.includes(player),
      isThinking: !paused && thinkingPlayer === player,
      isYourTurn: !paused && viewerCanAct && player === view.player,
      score: view.scores[player],
      cardsLeft: view.handSizes[player],
      status: paused ? { kind: "none" } : seatStatus(input, player),
    };
  });
}

function seatStatus({ view, auctionLog }: TableInput, player: Player): SeatStatus {
  switch (view.phase) {
    case "auction": {
      const call = auctionLog[player];
      return call === null ? { kind: "none" } : { kind: "call", call };
    }
    case "frisch":
      return { kind: view.chosen[player] ? "chosen" : "choosing" };
    case "declaration": {
      const tricks = view.declarations[player];
      return tricks === null ? { kind: "none" } : { kind: "declared", tricks };
    }
    case "play":
      return {
        kind: "tricks",
        won: view.tricksWon[player],
        declared: view.declarations[player],
      };
    case "gameOver":
      return { kind: "none" };
  }
}

// --- Centre ---------------------------------------------------------------

/** The contract of the round, once the auction is won. */
export function contractOf(view: PlayerView): Contract | null {
  return view.phase === "declaration" || view.phase === "play" ? view.contract : null;
}

/** How far the declarations total is from 13, once every player declared. */
export interface RoundBalance {
  readonly type: RoundType;
  /** Tricks above 13 (Over) or below 13 (Under); never 0. */
  readonly by: number;
}

/**
 * The line in the middle of the table. During the auction it names the
 * phase and the bid to beat, or the minimum before any bid (A-12); during a
 * frisch, the phase. From the declarations on it shows only the trump: the
 * winning bid is the contractor's own declaration, already on their panel.
 * Once all have declared, it adds whether the round is Over or Under, which
 * decides zero-bid scoring and is tedious to add up by eye.
 */
export type TableCentre =
  | {
      readonly kind: "auction";
      /** The bid to beat, or null before the first bid. */
      readonly highest: Contract | null;
      /** The fewest tricks a bid may name now (it rises after a frisch). */
      readonly minimum: number;
    }
  | { readonly kind: "frisch" }
  | { readonly kind: "trump"; readonly strain: Strain; readonly balance: RoundBalance | null }
  | { readonly kind: "gameOver" };

export function tableCentre(view: PlayerView): TableCentre {
  switch (view.phase) {
    case "auction":
      return {
        kind: "auction",
        highest: view.highestBid,
        minimum: minimumBidTricks(view.config.rules, view.frischCount),
      };
    case "frisch":
      return { kind: "frisch" };
    case "declaration":
      return { kind: "trump", strain: view.contract.bid.strain, balance: null };
    case "play": {
      const total = view.declarations.reduce((sum, declared) => sum + declared, 0);
      return {
        kind: "trump",
        strain: view.contract.bid.strain,
        balance: { type: roundTypeOf(total), by: Math.abs(total - MAX_TRICKS) },
      };
    }
    case "gameOver":
      return { kind: "gameOver" };
  }
}

/**
 * The trick on the table as the events showed it (A-11). It follows the
 * events rather than the `PlayerView`, which empties the trick as soon as it
 * is won: here the won trick stays, with its winner, until the screen has
 * collected it (`collectTrick`), and a card appears only once its event
 * comes up.
 */
export interface ShownTrick {
  readonly cards: readonly { readonly card: Card; readonly player: Player }[];
  /** Set once the trick is won; the cards stay until collected. */
  readonly winner: Player | null;
}

export const EMPTY_TRICK: ShownTrick = { cards: [], winner: null };

/** The trick in a view, for a screen that starts mid-round. */
export function shownTrickOf(view: PlayerView): ShownTrick {
  if (view.phase !== "play") {
    return EMPTY_TRICK;
  }
  const { leader, cards } = view.trick;
  return {
    cards: cards.map((card, index) => ({ card, player: seatAfter(leader, index) })),
    winner: null,
  };
}

export function updateShownTrick(trick: ShownTrick, event: GameEvent): ShownTrick {
  switch (event.type) {
    case "dealt":
      return EMPTY_TRICK;
    case "cardPlayed": {
      const played = { card: event.card, player: event.player };
      // A card after a won trick that was not collected starts a new trick.
      return trick.winner === null
        ? { cards: [...trick.cards, played], winner: null }
        : { cards: [played], winner: null };
    }
    case "trickWon":
      return { ...trick, winner: event.player };
    default:
      return trick;
  }
}

export interface TrickCard {
  readonly card: Card;
  readonly player: Player;
  readonly side: TableSide;
}

/** The trick's cards, in play order, each with its player's side. */
export function trickCards(trick: ShownTrick, viewer: Player): readonly TrickCard[] {
  return trick.cards.map(({ card, player }) => ({ card, player, side: sideOf(player, viewer) }));
}

/** How far the game is: the round being played, and the end condition. */
export type GameProgress =
  | { readonly kind: "rounds"; readonly round: number; readonly rounds: number }
  | { readonly kind: "targetScore"; readonly round: number; readonly target: number };

export function gameProgress(view: PlayerView): GameProgress {
  const { end } = view.config;
  // Once the game is over, the last round played is the one to show.
  const round = Math.max(1, view.phase === "gameOver" ? view.roundsPlayed : view.roundsPlayed + 1);
  return end.type === "rounds"
    ? { kind: "rounds", round, rounds: end.rounds }
    : { kind: "targetScore", round, target: end.target };
}

// --- Hand -----------------------------------------------------------------

/** Suits in hand order: colours alternate, so neighbouring suits are easy to tell apart. */
const HAND_SUIT_ORDER: readonly Suit[] = [Suit.Spades, Suit.Hearts, Suit.Clubs, Suit.Diamonds];

/** The viewer's cards as the hand shows them: by suit, high to low in each. */
export function handOrder(hand: Hand): readonly Card[] {
  return HAND_SUIT_ORDER.flatMap((suit) => [...cardsInSuit(hand, suit)].reverse());
}
