import {
  type Action,
  BOT_LEVELS,
  type BotLevel,
  type GameConfig,
  type GameEvent,
  type PerPlayer,
  createGameConfig,
  getPlayerView,
  replayGame,
} from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import type { BotRunner } from "../bots/botRunner";
import { createJsThreadRunner } from "../bots/jsThreadRunner";

import { type GameSession, type GameSnapshot, createGameSession } from "./gameSession";

function testConfig(rounds = 3): GameConfig {
  const result = createGameConfig({ end: { type: "rounds", rounds } });
  if (!result.ok) {
    throw new Error("invalid test config");
  }
  return result.config;
}

const allLevels = (level: BotLevel): PerPlayer<BotLevel> => [level, level, level, level];

/** A seeded stand-in for the human: picks a legal move at random. */
function randomHuman(seed: number): (snapshot: GameSnapshot) => Action | undefined {
  let value = seed;
  return (snapshot) => {
    value = (value * 1_103_515_245 + 12_345) % 2 ** 31;
    return snapshot.legalActions[value % snapshot.legalActions.length];
  };
}

interface Played {
  readonly final: GameSnapshot;
  /** Every event the screen was shown, in order. */
  readonly shown: readonly GameEvent[];
}

/**
 * Drives a session the way a screen would: shows (acknowledges) every
 * pending event and lets the human move when they may, until the game ends.
 */
function playOut(
  session: GameSession,
  human?: (snapshot: GameSnapshot) => Action | undefined,
): Promise<Played> {
  const shown: GameEvent[] = [];
  return new Promise((resolve, reject) => {
    let scheduled = false;
    const step = () => {
      scheduled = false;
      const snapshot = session.getSnapshot();
      if (snapshot.pendingEvents.length > 0) {
        shown.push(...snapshot.pendingEvents);
        session.acknowledge(snapshot.pendingEvents.length);
        return;
      }
      if (snapshot.status !== "playing") {
        unsubscribe();
        if (snapshot.status === "failed") {
          reject(new Error(`session failed: ${JSON.stringify(snapshot.failure)}`));
        } else {
          resolve({ final: snapshot, shown });
        }
        return;
      }
      const action = human?.(snapshot);
      if (action !== undefined) {
        const result = session.submit(action);
        if (!result.ok) {
          reject(new Error(`legal move rejected: ${JSON.stringify(result.error)}`));
        }
      }
    };
    // React to changes outside the session's own call stack, as React would.
    const schedule = () => {
      if (!scheduled) {
        scheduled = true;
        queueMicrotask(step);
      }
    };
    const unsubscribe = session.subscribe(schedule);
    schedule();
  });
}

/** Fails the test when a value the test relies on is missing. */
function present<T>(value: T | undefined, what: string): T {
  if (value === undefined) {
    throw new Error(`missing ${what}`);
  }
  return value;
}

/** Lets pending timers and promises run. */
async function settle(rounds = 5): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

function expectMatchesReplay(session: GameSession, played: Played): void {
  const replay = replayGame(session.getRecord());
  if (!replay.ok) {
    throw new Error(`record does not replay: ${JSON.stringify(replay.error)}`);
  }
  expect(played.shown).toEqual(replay.events);
  expect(played.final.view).toEqual(getPlayerView(replay.state, played.final.viewer));
  expect(replay.state.phase).toBe("gameOver");
}

describe("full games through the session", () => {
  it.each(BOT_LEVELS)("plays bots-only games of %s bots to the end", async (level) => {
    for (const seed of [1, 2, 3]) {
      const session = await createGameSession({
        config: testConfig(),
        seed,
        humanSeat: null,
        botLevels: allLevels(level),
        runner: createJsThreadRunner(),
      });
      const played = await playOut(session);
      expect(played.final.status).toBe("gameOver");
      expect(played.final.legalActions).toEqual([]);
      expectMatchesReplay(session, played);
      session.dispose();
    }
  });

  it("plays games with a human in every seat", async () => {
    for (const humanSeat of [0, 1, 2, 3] as const) {
      const session = await createGameSession({
        config: testConfig(2),
        seed: 10 + humanSeat,
        humanSeat,
        botLevels: allLevels("random"),
        runner: createJsThreadRunner(),
      });
      const played = await playOut(session, randomHuman(humanSeat));
      expect(played.final.viewer).toBe(humanSeat);
      expectMatchesReplay(session, played);
      session.dispose();
    }
  });

  it("plays through a frisch, where the human and the bots choose at the same time", async () => {
    // Easy bots pass with weak hands; a human who always passes makes frisches common.
    const random = randomHuman(3);
    const passer = (snapshot: GameSnapshot) =>
      snapshot.legalActions.find((action) => action.type === "pass") ?? random(snapshot);
    let humanFrisches = 0;
    for (let seed = 1; seed <= 20 && humanFrisches === 0; seed++) {
      const session = await createGameSession({
        config: testConfig(1),
        seed,
        humanSeat: 2,
        botLevels: allLevels("easy"),
        runner: createJsThreadRunner(),
      });
      const played = await playOut(session, passer);
      expectMatchesReplay(session, played);
      humanFrisches += played.shown.filter(
        (event) => event.type === "frischSelected" && event.player === 2,
      ).length;
      session.dispose();
    }
    expect(humanFrisches).toBeGreaterThan(0);
  });

  it("gives the same game for the same seed and the same human moves", async () => {
    const records = [];
    for (let run = 0; run < 2; run++) {
      const session = await createGameSession({
        config: testConfig(2),
        seed: 42,
        humanSeat: 0,
        botLevels: allLevels("medium"),
        runner: createJsThreadRunner(),
      });
      await playOut(session, randomHuman(7));
      records.push(session.getRecord());
      session.dispose();
    }
    expect(records[1]).toEqual(records[0]);
  });
});

// --- Single behaviours --------------------------------------------------------

/** A runner whose decisions the test controls. */
function manualRunner(): BotRunner & {
  readonly calls: number;
  readonly disposed: boolean;
  resolveNext(pick: (legal: readonly Action[]) => Action): void;
  rejectNext(error: Error): void;
} {
  let resolveChoice: ((action: Action) => void) | undefined;
  let rejectChoice: ((error: Error) => void) | undefined;
  let legalNow: readonly Action[] = [];
  let calls = 0;
  let disposed = false;
  return {
    kind: "jsThread",
    get calls() {
      return calls;
    },
    get disposed() {
      return disposed;
    },
    init: () => Promise.resolve(),
    observe: () => Promise.resolve(),
    choose(_player, _view, legal) {
      calls++;
      legalNow = legal;
      return new Promise<Action>((resolve, reject) => {
        resolveChoice = resolve;
        rejectChoice = reject;
      });
    },
    probeSearch: () => Promise.reject(new Error("not used")),
    dispose() {
      disposed = true;
    },
    resolveNext(pick) {
      resolveChoice?.(pick(legalNow));
    },
    rejectNext(error) {
      rejectChoice?.(error);
    },
  };
}

/** A session with the human in seat 0 where a bot makes the first move. */
async function botOpensSession(runner: BotRunner): Promise<GameSession> {
  for (let seed = 1; ; seed++) {
    const session = await createGameSession({
      config: testConfig(),
      seed,
      humanSeat: 0,
      botLevels: allLevels("random"),
      runner,
    });
    if (session.getSnapshot().activePlayers[0] !== 0) {
      return session;
    }
  }
}

/** A session with the human in seat 0 who makes the first move. */
async function humanOpensSession(): Promise<GameSession> {
  for (let seed = 1; ; seed++) {
    const session = await createGameSession({
      config: testConfig(),
      seed,
      humanSeat: 0,
      botLevels: allLevels("random"),
      runner: createJsThreadRunner(),
    });
    if (session.getSnapshot().activePlayers[0] === 0) {
      return session;
    }
  }
}

describe("GameSession", () => {
  it("rejects a move out of turn or against the rules and changes nothing", async () => {
    const session = await humanOpensSession();
    const before = session.getSnapshot();
    expect(session.submit({ type: "pass", player: 1 })).toEqual({
      ok: false,
      error: { code: "NOT_YOUR_TURN", data: { player: 1 } },
    });
    const illegal = session.submit({ type: "play", player: 0, card: 0 });
    expect(illegal.ok).toBe(false);
    expect(session.getSnapshot()).toBe(before);
    expect(session.getRecord().actions).toEqual([]);
    session.dispose();
  });

  it("shows only the viewer's own cards", async () => {
    const session = await humanOpensSession();
    const snapshot = session.getSnapshot();
    expect(snapshot.view.player).toBe(0);
    expect(Object.keys(snapshot.view)).not.toContain("hands");
    expect(Object.keys(snapshot)).not.toContain("state");
    session.dispose();
  });

  it("lets bots move only after the screen acknowledges the events", async () => {
    const session = await botOpensSession(createJsThreadRunner());
    await settle();
    expect(session.getSnapshot().pendingEvents.length).toBeGreaterThan(0);
    expect(session.getRecord().actions).toEqual([]);

    session.acknowledge(session.getSnapshot().pendingEvents.length);
    await settle();
    expect(session.getRecord().actions.length).toBe(1);
    // The bot's move is now pending on screen, so the next bot waits again.
    expect(session.getSnapshot().pendingEvents.length).toBeGreaterThan(0);
    session.dispose();
  });

  it("reports which bot is thinking", async () => {
    const runner = manualRunner();
    const session = await botOpensSession(runner);
    session.acknowledge(session.getSnapshot().pendingEvents.length);
    await settle();
    const bot = session.getSnapshot().activePlayers[0];
    expect(session.getSnapshot().thinkingPlayer).toBe(bot);
    runner.resolveNext((legal) => present(legal[0], "legal action"));
    await settle();
    expect(session.getSnapshot().thinkingPlayer).toBeNull();
    session.dispose();
  });

  it("drops a bot move that arrives after dispose", async () => {
    const runner = manualRunner();
    const session = await botOpensSession(runner);
    session.acknowledge(session.getSnapshot().pendingEvents.length);
    await settle();
    expect(runner.calls).toBe(1);
    session.dispose();
    expect(runner.disposed).toBe(true);
    runner.resolveNext((legal) => present(legal[0], "legal action"));
    await settle();
    expect(session.getRecord().actions).toEqual([]);
  });

  it("fails, and stops, when a bot returns an illegal move", async () => {
    const runner = manualRunner();
    const session = await botOpensSession(runner);
    session.acknowledge(session.getSnapshot().pendingEvents.length);
    await settle();
    runner.resolveNext((legal) => ({
      type: "play",
      player: present(legal[0], "legal action").player,
      card: 0,
    }));
    await settle();
    const snapshot = session.getSnapshot();
    expect(snapshot.status).toBe("failed");
    expect(snapshot.failure?.cause.kind).toBe("illegalBotAction");
    expect(snapshot.legalActions).toEqual([]);
    expect(session.getRecord().actions).toEqual([]);
    session.dispose();
  });

  it("fails when the runner throws", async () => {
    const runner = manualRunner();
    const session = await botOpensSession(runner);
    session.acknowledge(session.getSnapshot().pendingEvents.length);
    await settle();
    runner.rejectNext(new Error("worker crashed"));
    await settle();
    expect(session.getSnapshot().failure?.cause.kind).toBe("runnerError");
    session.dispose();
  });

  it("asks a bot again when the human moves while it thinks during a frisch", async () => {
    const runner = manualRunner();
    const passOrFirst = (legal: readonly Action[]) =>
      legal.find((action) => action.type === "pass") ?? present(legal[0], "legal action");
    const session = await createGameSession({
      config: testConfig(),
      seed: 5,
      humanSeat: 0,
      botLevels: allLevels("random"),
      runner,
    });
    // Everyone passes, so the first auction ends in a frisch.
    for (let guard = 0; session.getSnapshot().view.phase !== "frisch"; guard++) {
      expect(guard).toBeLessThan(50);
      const snapshot = session.getSnapshot();
      session.acknowledge(snapshot.pendingEvents.length);
      if (snapshot.legalActions.length > 0) {
        session.submit(passOrFirst(snapshot.legalActions));
      } else {
        runner.resolveNext(passOrFirst);
      }
      await settle();
    }
    session.acknowledge(session.getSnapshot().pendingEvents.length);
    await settle();
    const thinking = session.getSnapshot().thinkingPlayer;
    expect(thinking).not.toBeNull();
    const callsBefore = runner.calls;
    const actionsBefore = session.getRecord().actions.length;

    const humanFrisch = present(session.getSnapshot().legalActions[0], "human move");
    expect(session.submit(humanFrisch)).toEqual({ ok: true });
    runner.resolveNext((legal) => present(legal[0], "legal action"));
    await settle();
    // The stale decision was dropped; the bot is asked again once the screen catches up.
    expect(session.getRecord().actions.slice(actionsBefore)).toEqual([humanFrisch]);
    session.acknowledge(session.getSnapshot().pendingEvents.length);
    await settle();
    expect(runner.calls).toBe(callsBefore + 1);
    expect(session.getSnapshot().thinkingPlayer).toBe(thinking);
    session.dispose();
  });

  it("notifies subscribers with a new snapshot on every change", async () => {
    const session = await humanOpensSession();
    const seen: GameSnapshot[] = [];
    session.subscribe(() => seen.push(session.getSnapshot()));
    const before = session.getSnapshot();
    const move = present(before.legalActions[0], "human move");
    expect(session.submit(move)).toEqual({ ok: true });
    expect(seen.length).toBeGreaterThan(0);
    expect(seen[0]).not.toBe(before);
    expect(session.getRecord().actions).toEqual([move]);
    session.dispose();
  });
});

describe("resuming a saved game", () => {
  /** A stateless human: the same position always gets the same move. Passes, so frisches happen. */
  const steadyHuman = (snapshot: GameSnapshot): Action | undefined =>
    snapshot.legalActions.find((action) => action.type === "pass") ??
    snapshot.legalActions[snapshot.legalActions.length > 1 ? 1 : 0];

  async function fullGame(seed: number): Promise<{ played: Played; actions: readonly Action[] }> {
    const session = await createGameSession({
      config: testConfig(2),
      seed,
      humanSeat: 0,
      botLevels: allLevels("medium"),
      runner: createJsThreadRunner(),
    });
    const played = await playOut(session, steadyHuman);
    const { actions } = session.getRecord();
    session.dispose();
    return { played, actions };
  }

  it("goes on exactly where the game was saved", async () => {
    // The first seed whose game has a frisch, to resume in the middle of one.
    let seed = 1;
    let full = await fullGame(seed);
    while (!full.actions.some((action) => action.type === "frisch") && seed < 30) {
      seed += 1;
      full = await fullGame(seed);
    }
    const frisch = full.actions.findIndex((action) => action.type === "frisch");
    const play = full.actions.findIndex((action) => action.type === "play");
    const cuts = [0, 1, frisch + 1, play + 2, Math.floor(full.actions.length / 2)];
    expect(frisch).toBeGreaterThan(0);

    for (const cut of cuts) {
      const actions = full.actions.slice(0, cut);
      const session = await createGameSession({
        config: testConfig(2),
        seed,
        humanSeat: 0,
        botLevels: allLevels("medium"),
        runner: createJsThreadRunner(),
        actions,
      });
      const replay = replayGame({ config: testConfig(2), seed, actions });
      if (!replay.ok) {
        throw new Error("cut does not replay");
      }
      const start = session.getSnapshot();
      expect(session.history).toEqual(replay.events);
      expect(start.pendingEvents).toEqual([]);
      expect(start.view).toEqual(getPlayerView(replay.state, 0));
      expect(session.getRecord().actions).toEqual(actions);

      // Bots rebuilt from the replayed events play on as if never stopped.
      const played = await playOut(session, steadyHuman);
      expect(played.final.view).toEqual(full.played.final.view);
      session.dispose();
    }
  });

  it("rejects actions that do not replay", async () => {
    const full = await fullGame(21);
    await expect(
      createGameSession({
        config: testConfig(2),
        seed: 21,
        humanSeat: 0,
        botLevels: allLevels("medium"),
        runner: createJsThreadRunner(),
        actions: [full.actions[1], full.actions[0]].filter((a) => a !== undefined),
      }),
    ).rejects.toThrow();
  });
});
