import type { GameSession, GameSnapshot } from "./gameSession";
import { type AuctionLog, EMPTY_AUCTION_LOG, updateAuctionLog } from "./table";

/**
 * What the game screen reads (A-10): the session's snapshot plus what the
 * table keeps from the events, such as each player's latest auction call.
 * Plain TypeScript, read by the screen through `useSyncExternalStore`.
 *
 * The feed takes each event the session reports, adds it to the table and
 * acknowledges it at once, so the bots carry on. Card animations (A-11)
 * will acknowledge events only once they have been shown.
 */

export interface TableSnapshot {
  readonly game: GameSnapshot;
  readonly auctionLog: AuctionLog;
}

export interface TableFeed {
  getSnapshot(): TableSnapshot;
  /** Calls `listener` after every change; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** Stops following the session. Does not dispose it. */
  close(): void;
}

export function createTableFeed(session: GameSession): TableFeed {
  let auctionLog = EMPTY_AUCTION_LOG;
  let snapshot: TableSnapshot = { game: session.getSnapshot(), auctionLog };
  const listeners = new Set<() => void>();

  function onSessionChange(): void {
    const game = session.getSnapshot();
    const events = game.pendingEvents;
    if (events.length > 0) {
      auctionLog = updateAuctionLog(auctionLog, events);
      // Acknowledging changes the session again, which calls back here with
      // no pending events; that call publishes the snapshot.
      session.acknowledge(events.length);
      return;
    }
    if (game === snapshot.game && auctionLog === snapshot.auctionLog) {
      return;
    }
    snapshot = { game, auctionLog };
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
    close() {
      unsubscribe();
      listeners.clear();
    },
  };
}
