import type { GameEvent } from "@frisch-whist/engine";

import type { GameSession, GameSnapshot } from "./gameSession";
import { EMPTY_ROUND_HISTORY, type RoundHistory, updateRoundHistory } from "./roundHistory";
import {
  type AuctionHistory,
  type AuctionLog,
  EMPTY_AUCTION_LOG,
  EMPTY_TRICK,
  type RoundEndEvent,
  type ShownTrick,
  shownTrickOf,
  updateAuctionHistory,
  updateAuctionLog,
  updateShownTrick,
} from "./table";

/**
 * What the game screen reads (A-10, A-11): the session's snapshot plus what
 * the table builds from the events: each player's latest auction call, the
 * calls of the auction in order, and the trick as shown. Plain TypeScript, read by the screen through
 * `useSyncExternalStore`.
 *
 * The feed takes the events the session reports in order. Most are folded
 * in and acknowledged at once. An event the table animates (a deal, a card
 * played, a trick won, the cards of a frisch changing hands) is folded in and then held: the feed publishes it as
 * `animation` and acknowledges it only when the screen calls `finish`. The
 * session moves no bot while an event is unacknowledged, so play waits for
 * each animation, and every card is seen land before the next one.
 *
 * The end of a round is held the same way (A-15), as `roundEnd`, until the
 * human has read the round summary; the feed also keeps every finished
 * round for it and for the scoreboard.
 */

/** Events the table animates. The screen may finish one at once (reduced motion). */
export type AnimatedEvent = Extract<
  GameEvent,
  { type: "dealt" | "cardPlayed" | "trickWon" | "frischCompleted" }
>;

export interface TableAnimation {
  /** Distinct for every held event, so the screen can tell two apart. */
  readonly id: number;
  readonly event: AnimatedEvent;
}

/** The end of a round, held until the human goes on (A-15). */
export interface HeldRoundEnd {
  readonly id: number;
  readonly event: RoundEndEvent;
}

export interface TableSnapshot {
  readonly game: GameSnapshot;
  readonly auctionLog: AuctionLog;
  /** Every call of the current auction, in order (A-12). */
  readonly auctionHistory: AuctionHistory;
  readonly trick: ShownTrick;
  /** The event being animated, or null. */
  readonly animation: TableAnimation | null;
  /** Counts the deals seen, so a new deal's cards are new elements. */
  readonly deal: number;
  /** Every finished round, and the one in progress (A-15). */
  readonly rounds: RoundHistory;
  /** The round that just ended, held until `finish`, or null. */
  readonly roundEnd: HeldRoundEnd | null;
  /** The events shown so far, for screen-reader announcements (A-18). */
  readonly shown: ShownEvents;
}

/**
 * The latest events the table has shown, in order: `recent` ends with the
 * event numbered `count` (counting from 1). Events of a resumed game up to
 * where it was saved are counted but not kept, so they are not announced.
 */
export interface ShownEvents {
  readonly count: number;
  readonly recent: readonly GameEvent[];
}

/** The events shown after the first `count`, oldest first. */
export function eventsSince(shown: ShownEvents, count: number): readonly GameEvent[] {
  const fresh = Math.min(Math.max(shown.count - count, 0), shown.recent.length);
  return shown.recent.slice(shown.recent.length - fresh);
}

/** How many shown events the feed keeps; more than any one step shows. */
const RECENT_EVENTS = 32;

export interface TableFeed {
  getSnapshot(): TableSnapshot;
  /** Calls `listener` after every change; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** The screen has shown animation or round end `id`; the game goes on. */
  finish(id: number): void;
  /** Stops following the session. Does not dispose it. */
  close(): void;
}

function isAnimated(event: GameEvent): event is AnimatedEvent {
  return (
    event.type === "dealt" ||
    event.type === "cardPlayed" ||
    event.type === "trickWon" ||
    event.type === "frischCompleted"
  );
}

export function createTableFeed(session: GameSession): TableFeed {
  const first = session.getSnapshot();
  let auctionLog = EMPTY_AUCTION_LOG;
  let auctionHistory: AuctionHistory = [];
  let trick = shownTrickOf(first.view);
  let deal = 0;
  let animation: TableAnimation | null = null;
  let rounds = EMPTY_ROUND_HISTORY;
  let roundEnd: HeldRoundEnd | null = null;
  let nextId = 1;
  let shown: ShownEvents = { count: 0, recent: [] };
  let snapshot: TableSnapshot = {
    game: first,
    auctionLog,
    auctionHistory,
    trick,
    animation,
    deal,
    rounds,
    roundEnd,
    shown,
  };
  const listeners = new Set<() => void>();

  function fold(event: GameEvent): void {
    shown = { count: shown.count + 1, recent: [...shown.recent, event].slice(-RECENT_EVENTS) };
    auctionLog = updateAuctionLog(auctionLog, [event]);
    auctionHistory = updateAuctionHistory(auctionHistory, [event]);
    trick = updateShownTrick(trick, event);
    rounds = updateRoundHistory(rounds, event);
    if (event.type === "dealt") {
      deal += 1;
    }
  }

  // A resumed game: what was shown before, folded without animation.
  if (session.history.length > 0) {
    for (const event of session.history) {
      fold(event);
    }
    // A won trick was already collected on screen: show the trick in play.
    trick = shownTrickOf(first.view);
    shown = { count: shown.count, recent: [] };
    snapshot = { ...snapshot, auctionLog, auctionHistory, trick, deal, rounds, shown };
  }

  function onSessionChange(): void {
    const game = session.getSnapshot();
    if (animation === null && roundEnd === null) {
      // Fold events up to and including the first held one.
      let folded = 0;
      for (const event of game.pendingEvents) {
        fold(event);
        folded += 1;
        if (isAnimated(event)) {
          animation = { id: nextId++, event };
          break;
        }
        if (event.type === "roundScored" || event.type === "roundCancelled") {
          roundEnd = { id: nextId++, event };
          break;
        }
      }
      // The held event stays pending until `finish`.
      const held = animation !== null || roundEnd !== null;
      const acknowledged = held ? folded - 1 : folded;
      if (acknowledged > 0) {
        // Acknowledging changes the session again, which calls back here;
        // that call publishes the snapshot.
        session.acknowledge(acknowledged);
        return;
      }
    }
    publish(game);
  }

  function publish(game: GameSnapshot): void {
    const current = snapshot;
    if (
      game === current.game &&
      auctionLog === current.auctionLog &&
      auctionHistory === current.auctionHistory &&
      trick === current.trick &&
      animation === current.animation &&
      deal === current.deal &&
      rounds === current.rounds &&
      roundEnd === current.roundEnd &&
      shown === current.shown
    ) {
      return;
    }
    snapshot = {
      game,
      auctionLog,
      auctionHistory,
      trick,
      animation,
      deal,
      rounds,
      roundEnd,
      shown,
    };
    for (const listener of [...listeners]) {
      listener();
    }
  }

  const unsubscribe = session.subscribe(onSessionChange);
  onSessionChange();

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    finish(id) {
      if (roundEnd?.id === id) {
        roundEnd = null;
        session.acknowledge(1);
        return;
      }
      if (animation?.id !== id) {
        return;
      }
      if (animation.event.type === "trickWon") {
        trick = EMPTY_TRICK;
      }
      animation = null;
      // Calls back into `onSessionChange`, which goes on with the next events.
      session.acknowledge(1);
    },
    close() {
      unsubscribe();
      listeners.clear();
    },
  };
}
