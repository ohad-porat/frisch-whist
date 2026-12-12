import {
  type BotLevel,
  type GameConfig,
  type PerPlayer,
  createGameConfig,
} from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { createJsThreadRunner } from "../bots/jsThreadRunner";

import { createGameSession } from "./gameSession";
import { EMPTY_AUCTION_LOG } from "./table";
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
 * the part of the screen: each animation is finished on the next tick.
 */
function watch(feed: TableFeed): Promise<readonly TableSnapshot[]> {
  const seen: TableSnapshot[] = [feed.getSnapshot()];
  const finishLater = (snapshot: TableSnapshot) => {
    const { animation } = snapshot;
    if (animation !== null) {
      setTimeout(() => {
        feed.finish(animation.id);
      }, 0);
    }
  };
  finishLater(feed.getSnapshot());
  return new Promise((resolve, reject) => {
    const unsubscribe = feed.subscribe(() => {
      const snapshot = feed.getSnapshot();
      seen.push(snapshot);
      if (snapshot.animation !== seen.at(-2)?.animation) {
        finishLater(snapshot);
      }
      if (snapshot.game.status === "failed") {
        unsubscribe();
        reject(new Error("session failed"));
      } else if (
        snapshot.game.status === "gameOver" &&
        snapshot.animation === null &&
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
      seed: 5,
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
      if (snapshot.animation === null) {
        expect(pending).toEqual([]);
      } else {
        expect(pending[0]).toBe(snapshot.animation.event);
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
});
