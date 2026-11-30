import { createGameConfig } from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import type { SimGame } from "./runGame.js";
import { type GameSetup, simulateOne } from "./simulation.js";
import { bidText, checkReplay, writeTranscript } from "./transcript.js";

function setup(overrides: Partial<GameSetup> = {}): GameSetup {
  const result = createGameConfig({ end: { type: "rounds", rounds: 1 } });
  if (!result.ok) {
    throw new Error("invalid test config");
  }
  return {
    config: result.config,
    bots: ["random", "random", "random", "random"],
    passProbability: 0.5,
    maxConsecutiveRedeals: 100,
    maxRounds: 200,
    ...overrides,
  };
}

const trickLines = (text: string): string[] =>
  text.split("\n").filter((line) => line.startsWith("Trick "));

describe("writeTranscript", () => {
  it("matches the golden transcript of seed 42", async () => {
    // Changes when the transcript format or the engine's behavior changes;
    // after an intended change, update it with `vitest -u`.
    const text = writeTranscript(simulateOne(setup(), 42), setup());
    await expect(`${text}\n`).toMatchFileSnapshot("__snapshots__/transcript-seed-42.txt");
  });

  it("shows 13 tricks for every deal that is played out", () => {
    const text = writeTranscript(simulateOne(setup(), 42), setup());
    const playedOut = text
      .split("\n")
      .filter((line) => line.startsWith("Round scored") || line.startsWith("Round cancelled"));
    expect(playedOut.length).toBeGreaterThan(0);
    expect(trickLines(text)).toHaveLength(13 * playedOut.length);
  });

  it("shows every hand at each deal and the cards passed in a frisch", () => {
    // Bots that always pass when allowed make every deal start with a frisch.
    const s = setup({ passProbability: 1, maxConsecutiveRedeals: 0 });
    const text = writeTranscript(simulateOne(s, 3), s);
    expect(text).toMatch(/^ {2}P0 {2}(\S+ ){12}\S+$/m);
    expect(text).toContain("Frisch 1 (right):");
    expect(text).toMatch(/^ {2}P3 → P0 {2}\S+ \S+ \S+$/m);
    expect(text).toContain("minimum bid now 6");
  });

  it("ends a capped game with the cap that stopped it", () => {
    const s = setup({ passProbability: 1, maxConsecutiveRedeals: 0 });
    const game = simulateOne(s, 3);
    expect(game.outcome).toBe("redealCap");
    expect(writeTranscript(game, s)).toMatch(
      /Stopped by the safety cap: more than 0 redeals in a row/,
    );
  });
});

describe("bidText", () => {
  it("writes tricks then strain, with NT for No Trump", () => {
    expect(bidText({ tricks: 7, strain: 3 })).toBe("7S");
    expect(bidText({ tricks: 5, strain: -1 })).toBe("5NT");
    expect(bidText({ tricks: 13, strain: 0 })).toBe("13C");
  });
});

describe("checkReplay", () => {
  const game = simulateOne(setup(), 42);

  it("passes for an untouched game", () => {
    expect(checkReplay(game)).toEqual({
      ok: true,
      actions: game.record.actions.length,
      events: game.events.length,
    });
  });

  it("finds the first event that differs from the log", () => {
    const events = [...game.events];
    const index = events.findIndex((event) => event.type === "cardPlayed");
    const original = events[index];
    if (original?.type !== "cardPlayed") {
      throw new Error("no card played");
    }
    events[index] = { ...original, card: (original.card + 1) % 52 };
    const check = checkReplay({ ...game, events });
    expect(check.ok).toBe(false);
    expect(check.ok ? "" : check.message).toContain(`event ${String(index)} differs`);
  });

  it("fails when the log is missing events", () => {
    const check = checkReplay({ ...game, events: game.events.slice(0, -1) });
    expect(check.ok).toBe(false);
  });

  it("fails when an action in the record is changed", () => {
    const actions = [...game.record.actions];
    const last = actions.at(-1);
    if (last?.type !== "play") {
      throw new Error("expected the last action to be a card");
    }
    actions[actions.length - 1] = { ...last, player: ((last.player + 1) % 4) as 0 | 1 | 2 | 3 };
    const tampered: SimGame = { ...game, record: { ...game.record, actions } };
    const check = checkReplay(tampered);
    expect(check.ok).toBe(false);
    expect(check.ok ? "" : check.message).toContain("rejected action");
  });
});
