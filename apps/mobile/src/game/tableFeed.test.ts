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

/** Collects every snapshot the feed publishes until the game ends. */
function watch(feed: TableFeed): Promise<readonly TableSnapshot[]> {
  const seen: TableSnapshot[] = [feed.getSnapshot()];
  return new Promise((resolve, reject) => {
    const unsubscribe = feed.subscribe(() => {
      const snapshot = feed.getSnapshot();
      seen.push(snapshot);
      if (snapshot.game.status === "failed") {
        unsubscribe();
        reject(new Error("session failed"));
      } else if (snapshot.game.status === "gameOver") {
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

    expect(seen.every((snapshot) => snapshot.game.pendingEvents.length === 0)).toBe(true);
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
    expect(first.game.pendingEvents).toEqual([]);
    expect(first.auctionLog).toEqual(EMPTY_AUCTION_LOG);
    feed.close();
    session.dispose();
  });
});
