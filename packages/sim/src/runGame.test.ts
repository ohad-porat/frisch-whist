import {
  type Action,
  type Bot,
  type EndCondition,
  type GameConfig,
  type GameEvent,
  createGameConfig,
  createRandomBot,
  perPlayer,
  replayGame,
} from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import { runGame } from "./runGame.js";

function config(end: EndCondition = { type: "rounds", rounds: 3 }): GameConfig {
  const result = createGameConfig({ end });
  if (!result.ok) {
    throw new Error("invalid test config");
  }
  return result.config;
}

const randomBots = (seed: number) =>
  perPlayer((p) => createRandomBot(seed * 4 + p, { passProbability: 0.5 }));

/** Passes whenever it may, otherwise plays the first legal action. */
const alwaysPass: Bot = {
  chooseAction(_view, legal): Action {
    const action = legal.find((a) => a.type === "pass") ?? legal[0];
    if (action === undefined) {
      throw new Error("no legal action");
    }
    return action;
  },
};

const NO_CAP = { maxConsecutiveRedeals: 1_000, maxRounds: 1_000 };

describe("runGame", () => {
  it("plays a game to the end", () => {
    const game = runGame({ config: config(), seed: 7, bots: randomBots(7), ...NO_CAP });
    expect(game.outcome).toBe("finished");
    expect(game.state.phase).toBe("gameOver");
    expect(game.state.roundsPlayed).toBe(3);
    expect(game.events.at(-1)?.type).toBe("gameOver");
  });

  it("returns a record that replays to the same state and events", () => {
    const game = runGame({ config: config(), seed: 8, bots: randomBots(8), ...NO_CAP });
    const replay = replayGame(game.record);
    expect(replay.ok).toBe(true);
    if (replay.ok) {
      expect(replay.state).toEqual(game.state);
      expect(replay.events).toEqual(game.events);
    }
  });

  it("passes every event, in order, to bots that observe events", () => {
    const seen: GameEvent[] = [];
    const watcher = (seed: number): Bot => {
      const inner = createRandomBot(seed, { passProbability: 0.5 });
      return {
        chooseAction: (view, legal) => inner.chooseAction(view, legal),
        observe: (e) => seen.push(e),
      };
    };
    const bots = perPlayer((p) =>
      p === 2 ? watcher(10 * 4 + p) : createRandomBot(10 * 4 + p, { passProbability: 0.5 }),
    );
    const game = runGame({ config: config(), seed: 10, bots, ...NO_CAP });
    expect(seen).toEqual(game.events);
  });

  it("is deterministic for the same seed and bot seeds", () => {
    const first = runGame({ config: config(), seed: 9, bots: randomBots(9), ...NO_CAP });
    const second = runGame({ config: config(), seed: 9, bots: randomBots(9), ...NO_CAP });
    expect(second.record).toEqual(first.record);
  });

  it("stops at the redeal cap when nobody ever bids", () => {
    const game = runGame({
      config: config(),
      seed: 1,
      bots: perPlayer(() => alwaysPass),
      maxConsecutiveRedeals: 2,
      maxRounds: 1_000,
    });
    expect(game.outcome).toBe("redealCap");
    expect(game.events.filter((e) => e.type === "dealt" && e.redeal)).toHaveLength(3);
    expect(game.state.roundsPlayed).toBe(0);
  });

  it("stops at the round cap before the game would end", () => {
    const game = runGame({
      config: config({ type: "rounds", rounds: 5 }),
      seed: 2,
      bots: randomBots(2),
      maxConsecutiveRedeals: 1_000,
      maxRounds: 2,
    });
    expect(game.outcome).toBe("roundCap");
    expect(game.state.roundsPlayed).toBe(2);
    expect(game.state.phase).not.toBe("gameOver");
  });

  it("reports a game that ends exactly at the round cap as finished", () => {
    const game = runGame({
      config: config({ type: "rounds", rounds: 2 }),
      seed: 3,
      bots: randomBots(3),
      maxConsecutiveRedeals: 1_000,
      maxRounds: 2,
    });
    expect(game.outcome).toBe("finished");
  });
});
