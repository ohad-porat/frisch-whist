import {
  type BotLevel,
  type GameConfig,
  type PerPlayer,
  createGameConfig,
} from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { createJsThreadRunner } from "../bots/jsThreadRunner";

import { createGameSession } from "./gameSession";
import { EMPTY_ROUND_HISTORY, updateRoundHistory } from "./roundHistory";
import { EMPTY_AUCTION_LOG, shownTrickOf, updateAuctionLog } from "./table";
import { type TableFeed, type TableSnapshot, createTableFeed } from "./tableFeed";

function testConfig(): GameConfig {
  const result = createGameConfig({ end: { type: "rounds", rounds: 2 } });
  if (!result.ok) {
    throw new Error("invalid test config");
  }
  return result.config;
}

const EASY: PerPlayer<BotLevel> = ["easy", "easy", "easy", "easy"];

/**
 * Collects every snapshot the feed publishes until the game ends, playing
 * the part of the screen: each animation and round end is finished on the
 * next tick.
 */
function watch(feed: TableFeed): Promise<readonly TableSnapshot[]> {
  const seen: TableSnapshot[] = [feed.getSnapshot()];
  const finishLater = (snapshot: TableSnapshot) => {
    const held = snapshot.animation ?? snapshot.roundEnd;
    if (held !== null) {
      setTimeout(() => {
        feed.finish(held.id);
      }, 0);
    }
  };
  finishLater(feed.getSnapshot());
  return new Promise((resolve, reject) => {
    const unsubscribe = feed.subscribe(() => {
      const snapshot = feed.getSnapshot();
      seen.push(snapshot);
      const previous = seen.at(-2);
      if (snapshot.animation !== previous?.animation || snapshot.roundEnd !== previous.roundEnd) {
        finishLater(snapshot);
      }
      if (snapshot.game.status === "failed") {
        unsubscribe();
        reject(new Error("session failed"));
      } else if (
        snapshot.game.status === "gameOver" &&
        snapshot.animation === null &&
        snapshot.roundEnd === null &&
        snapshot.game.pendingEvents.length === 0
      ) {
        unsubscribe();
        resolve(seen);
      }
    });
  });
}

describe("createTableFeed", () => {
  it("acknowledges events so a bots-only game plays to the end", async () => {
    const session = await createGameSession({
      config: testConfig(),
      // A game with a frisch in it.
      seed: 1,
      humanSeat: null,
      botLevels: EASY,
      runner: createJsThreadRunner(),
    });
    const feed = createTableFeed(session);
    const seen = await watch(feed);
    feed.close();
    session.dispose();

    // Events wait only behind the one being animated (the last card of a
    // trick comes with its trickWon, from the same move).
    for (const snapshot of seen) {
      const pending = snapshot.game.pendingEvents;
      const held = snapshot.animation ?? snapshot.roundEnd;
      if (held === null) {
        expect(pending).toEqual([]);
      } else {
        expect(pending[0]).toBe(held.event);
      }
    }
    // Every deal, card and won trick was held for the screen, in order.
    const animated = seen
      .map((snapshot) => snapshot.animation)
      .filter((animation, index, all) => animation !== null && animation !== all[index - 1])
      .map((animation) => animation?.event.type);
    expect(animated.filter((type) => type === "cardPlayed")).toHaveLength(2 * 52);
    expect(animated.filter((type) => type === "trickWon")).toHaveLength(2 * 13);
    expect(animated[0]).toBe("dealt");
    // Every frisch was held once, while its cards changed hands (A-20).
    const frisches = new Set(
      seen.flatMap((snapshot) =>
        snapshot.game.pendingEvents.filter((event) => event.type === "frischCompleted"),
      ),
    );
    expect(frisches.size).toBeGreaterThan(0);
    expect(animated.filter((type) => type === "frischCompleted")).toHaveLength(frisches.size);
    // A won trick stays on the table, with its winner, until it is collected.
    expect(
      seen.some(
        (snapshot) =>
          snapshot.animation?.event.type === "trickWon" &&
          snapshot.trick.cards.length === 4 &&
          snapshot.trick.winner === snapshot.animation.event.player,
      ),
    ).toBe(true);
    // Calls showed up during an auction, and were cleared for each new deal.
    expect(seen.some((snapshot) => snapshot.auctionLog.some((call) => call !== null))).toBe(true);
    expect(seen.at(-1)?.game.view.phase).toBe("gameOver");
    // Each round end was held once, after its round was recorded.
    const roundEnds = seen.filter(
      (snapshot, index) =>
        snapshot.roundEnd !== null && snapshot.roundEnd !== seen[index - 1]?.roundEnd,
    );
    const rounds = seen.at(-1)?.rounds.rounds ?? [];
    // Every event was shown once, in order, for announcements (A-18).
    const shownEvents = seen.flatMap((snapshot, index) => {
      const before = seen[index - 1]?.shown.count ?? 0;
      const { count, recent } = snapshot.shown;
      expect(count - before).toBeLessThanOrEqual(recent.length);
      return recent.slice(recent.length - (count - before));
    });
    expect(shownEvents).toHaveLength(seen.at(-1)?.shown.count ?? -1);
    expect(shownEvents.filter((event) => event.type === "cardPlayed")).toHaveLength(2 * 52);
    expect(shownEvents.at(-1)?.type).toBe("gameOver");
    expect(roundEnds).toHaveLength(rounds.length);
    for (const snapshot of roundEnds) {
      expect(snapshot.rounds.rounds.at(-1)?.result.kind).toBe(
        snapshot.roundEnd?.event.type === "roundScored" ? "scored" : "cancelled",
      );
    }
    expect(
      rounds.filter((record) => record.result.kind === "scored" || record.result.counted),
    ).toHaveLength(2);
  });

  it("publishes a new snapshot only when something changed", async () => {
    const session = await createGameSession({
      config: testConfig(),
      seed: 9,
      humanSeat: 0,
      botLevels: EASY,
      runner: createJsThreadRunner(),
    });
    const feed = createTableFeed(session);
    const first = feed.getSnapshot();
    expect(first).toBe(feed.getSnapshot());
    // The first deal is held for its animation; nothing else is pending.
    expect(first.animation?.event.type).toBe("dealt");
    expect(first.game.pendingEvents).toEqual([first.animation?.event]);
    expect(first.auctionLog).toEqual(EMPTY_AUCTION_LOG);
    expect(first.deal).toBe(1);

    // Finishing a stale or unknown animation changes nothing.
    feed.finish(-1);
    expect(feed.getSnapshot()).toBe(first);
    feed.close();
    session.dispose();
  });

  it("shows a resumed game as it was, without animating its past", async () => {
    const first = await createGameSession({
      config: testConfig(),
      seed: 1,
      humanSeat: null,
      botLevels: EASY,
      runner: createJsThreadRunner(),
    });
    const firstFeed = createTableFeed(first);
    await watch(firstFeed);
    firstFeed.close();
    const { actions } = first.getRecord();
    first.dispose();

    const plays = actions.flatMap((action, index) => (action.type === "play" ? [index] : []));
    // Mid-trick in the first round, and early in the second round's auction.
    const secondRound = actions.findIndex((_, index) => index > (plays[51] ?? 0));
    for (const cut of [(plays[5] ?? 0) + 1, secondRound + 1]) {
      const session = await createGameSession({
        config: testConfig(),
        seed: 1,
        humanSeat: null,
        botLevels: EASY,
        runner: createJsThreadRunner(),
        actions: actions.slice(0, cut),
      });
      const feed = createTableFeed(session);
      const snapshot = feed.getSnapshot();
      feed.close();
      session.dispose();

      expect(snapshot.animation).toBeNull();
      expect(snapshot.roundEnd).toBeNull();
      expect(snapshot.trick).toEqual(shownTrickOf(snapshot.game.view));
      expect(snapshot.auctionLog).toEqual(updateAuctionLog(EMPTY_AUCTION_LOG, session.history));
      expect(snapshot.rounds).toEqual(
        session.history.reduce(updateRoundHistory, EMPTY_ROUND_HISTORY),
      );
    }
  });
});
