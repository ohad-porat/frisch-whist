import {
  ACTION_ERROR_CODES,
  type Action,
  type ActionError,
  CONFIG_ERROR_CODES,
  type ConfigError,
  DECK_SIZE,
  GAME_EVENT_TYPES,
  type GameEvent,
  type GameEventType,
  type GameState,
  ILLEGAL_ACTION_REASONS,
  MAX_TRICKS,
  NO_TRUMP,
  PLAYERS,
  type Player,
  RECORD_ERROR_CODES,
  STRAINS,
  Suit,
  applyAction,
  createGame,
  createGameConfig,
  getActivePlayers,
  getLegalActions,
  makeCard,
  replayGame,
} from "@frisch-whist/engine";
import { describe, expect, it } from "vitest";

import {
  bidName,
  cardName,
  describeActionError,
  describeConfigError,
  describeEvent,
  describeRecordError,
  seatName,
} from "./engineText";
import { LANGUAGES, LANGUAGE_CODES } from "./registry";
import { createTranslator } from "./translate";

/** Fails the test when a value the test relies on is missing. */
function present<T>(value: T | undefined, what: string): T {
  if (value === undefined) {
    throw new Error(`missing ${what}`);
  }
  return value;
}

/** A message nobody filled in: a leftover `{name}` or a raw key returned as a fallback. */
function expectFinished(text: string): void {
  expect(text.trim()).not.toBe("");
  expect(text).not.toMatch(/\{\w+\}/);
  expect(text).not.toMatch(/^(events|errors|game)\./);
}

describe.each(LANGUAGE_CODES)("engine code translations in %s", (code) => {
  const messages = LANGUAGES[code].messages;

  it.each(GAME_EVENT_TYPES)("translates event %s", (type) => {
    expect(messages.events[type]).toBeDefined();
  });

  it.each(ACTION_ERROR_CODES)("translates action error %s", (errorCode) => {
    expect(messages.errors.action[errorCode]).toBeDefined();
  });

  it.each(ILLEGAL_ACTION_REASONS)("translates illegal action reason %s", (reason) => {
    expect(messages.errors.illegal[reason]).toBeDefined();
  });

  it.each(CONFIG_ERROR_CODES)("translates config error %s", (errorCode) => {
    expect(messages.errors.config[errorCode]).toBeDefined();
  });

  it.each(RECORD_ERROR_CODES)("translates record error %s", (errorCode) => {
    expect(messages.errors.record[errorCode]).toBeDefined();
  });
});

// --- Events -----------------------------------------------------------------

const scores = [30, -10, 0, 12] as const;

/** Every event type, with each variant the text depends on. */
const EVENT_FIXTURES: Record<GameEventType, readonly GameEvent[]> = {
  dealt: [
    { type: "dealt", dealer: 0, redeal: false },
    { type: "dealt", dealer: 1, redeal: true },
  ],
  bid: [
    { type: "bid", player: 2, bid: { tricks: 5, strain: Suit.Hearts } },
    { type: "bid", player: 0, bid: { tricks: 7, strain: NO_TRUMP } },
  ],
  passed: [{ type: "passed", player: 3 }],
  auctionWon: [{ type: "auctionWon", contract: { player: 1, bid: { tricks: 6, strain: 0 } } }],
  frischStarted: [
    { type: "frischStarted", frischCount: 1, direction: "right" },
    { type: "frischStarted", frischCount: 2, direction: "across" },
    { type: "frischStarted", frischCount: 3, direction: "left" },
  ],
  frischSelected: [{ type: "frischSelected", player: 0 }],
  frischCompleted: [{ type: "frischCompleted", frischCount: 1, minimumBid: 6 }],
  declared: [0, 1, 2, 5].map((tricks) => ({ type: "declared", player: 2, tricks })),
  declarationsCompleted: [
    { type: "declarationsCompleted", total: 15, roundType: "over" },
    { type: "declarationsCompleted", total: 11, roundType: "under" },
  ],
  cardPlayed: [{ type: "cardPlayed", player: 3, card: makeCard(Suit.Spades, 12) }],
  trickWon: [{ type: "trickWon", player: 1, trickNumber: 4 }],
  roundScored: [{ type: "roundScored", tricksWon: [5, 3, 2, 3], scoreChanges: scores, scores }],
  roundCancelled: [
    { type: "roundCancelled", tricksWon: [4, 3, 3, 3], counted: true },
    { type: "roundCancelled", tricksWon: [4, 3, 3, 3], counted: false },
  ],
  gameOver: [
    { type: "gameOver", winners: [0], scores },
    { type: "gameOver", winners: [0, 2], scores },
    { type: "gameOver", winners: [1, 2, 3], scores },
  ],
};

describe.each(LANGUAGE_CODES)("describeEvent in %s", (code) => {
  const t = createTranslator(code);

  it.each(GAME_EVENT_TYPES)("describes every %s event for every viewer", (type) => {
    for (const event of EVENT_FIXTURES[type]) {
      for (const viewer of PLAYERS) {
        expectFinished(describeEvent(t, event, viewer));
      }
    }
  });

  it("uses a different wording when the viewer is the player", () => {
    const event: GameEvent = { type: "passed", player: 1 };
    expect(describeEvent(t, event, 1)).not.toBe(describeEvent(t, event, 0));
  });
});

describe("describeEvent in English", () => {
  const t = createTranslator("en");

  it("names players relative to the viewer, with the next player on the right", () => {
    const event: GameEvent = { type: "passed", player: 2 };
    expect(describeEvent(t, event, 1)).toBe("Player on the right passed");
    expect(describeEvent(t, event, 0)).toBe("Player across passed");
    expect(describeEvent(t, event, 3)).toBe("Player on the left passed");
    expect(describeEvent(t, event, 2)).toBe("You passed");
  });

  it("names bids, cards and score changes", () => {
    expect(
      describeEvent(t, { type: "bid", player: 0, bid: { tricks: 7, strain: NO_TRUMP } }, 0),
    ).toBe("You bid 7 no trump");
    expect(describeEvent(t, { type: "cardPlayed", player: 1, card: 51 }, 0)).toBe(
      "Player on the right played the Ace of spades",
    );
    expect(describeEvent(t, present(EVENT_FIXTURES.roundScored[0], "fixture"), 0)).toBe(
      "Round over. Your score changed by +30 and is now 30",
    );
  });

  it("tells the viewer whether they won, shared the win or lost", () => {
    const [won, shared, lost] = EVENT_FIXTURES.gameOver as [GameEvent, GameEvent, GameEvent];
    expect(describeEvent(t, won, 0)).toBe("Game over. You won!");
    expect(describeEvent(t, shared, 0)).toBe("Game over. You share the win with Player across");
    expect(describeEvent(t, lost, 0)).toBe(
      "Game over. The winners: Player on the right, Player across, Player on the left",
    );
  });
});

describe("describeEvent in Hebrew", () => {
  const t = createTranslator("he");

  it("uses the one, two and other forms for declarations", () => {
    const declared = (tricks: number): GameEvent => ({ type: "declared", player: 1, tricks });
    expect(describeEvent(t, declared(0), 1)).toBe("הכרזת על 0 לקיחות");
    expect(describeEvent(t, declared(1), 1)).toBe("הכרזת על לקיחה אחת");
    expect(describeEvent(t, declared(2), 1)).toBe("הכרזת על שתי לקיחות");
    expect(describeEvent(t, declared(5), 0)).toBe("השחקן מימין: הכרזה על 5 לקיחות");
  });

  it("speaks to the viewer without grammatical gender", () => {
    const [, shared] = EVENT_FIXTURES.gameOver as [GameEvent, GameEvent, GameEvent];
    expect(describeEvent(t, shared, 0)).toBe("המשחק נגמר. ניצחת יחד עם השחקן ממול");
    expect(seatName(t, 0, 0)).toBe("אני");
  });
});

describe.each(LANGUAGE_CODES)("names in %s", (code) => {
  const t = createTranslator(code);

  it("names every card, bid and seat", () => {
    const names = new Set<string>();
    for (let card = 0; card < DECK_SIZE; card++) {
      const name = cardName(t, card);
      expectFinished(name);
      names.add(name);
    }
    expect(names.size).toBe(DECK_SIZE);
    for (const strain of STRAINS) {
      expectFinished(bidName(t, { tricks: 5, strain }));
    }
    const seats = new Set(PLAYERS.map((player) => seatName(t, player, 0)));
    expect(seats.size).toBe(PLAYERS.length);
  });
});

// --- Errors -----------------------------------------------------------------

function defaultConfig() {
  const result = createGameConfig({ end: { type: "rounds", rounds: 2 } });
  if (!result.ok) {
    throw new Error("default config is invalid");
  }
  return result.config;
}

/** Actions that are mostly wrong for `player` in `state`, to provoke every rejection. */
function probes(player: Player): Action[] {
  const actions: Action[] = [
    { type: "pass", player },
    { type: "frisch", player, cards: [] },
    { type: "frisch", player, cards: [0, 1, 2] },
    { type: "play", player, card: DECK_SIZE },
    { type: "bid", player, bid: { tricks: MAX_TRICKS + 1, strain: NO_TRUMP } },
    { type: "declare", player, tricks: MAX_TRICKS + 1 },
  ];
  for (let tricks = 0; tricks <= MAX_TRICKS; tricks++) {
    actions.push({ type: "declare", player, tricks });
    for (const strain of STRAINS) {
      actions.push({ type: "bid", player, bid: { tricks, strain } });
    }
  }
  for (let card = 0; card < DECK_SIZE; card++) {
    actions.push({ type: "play", player, card });
  }
  return actions;
}

/**
 * Real errors from the engine, one per code or reason, collected by trying
 * wrong actions all through a game. Using real errors keeps the `data` the
 * describers read honest.
 */
function collectActionErrors(): Map<string, ActionError> {
  const found = new Map<string, ActionError>();
  const record = (error: ActionError) => {
    const keys = [
      error.code,
      ...(error.code === "ILLEGAL_ACTION" ? [String(error.data.reason)] : []),
    ];
    for (const key of keys) {
      if (!found.has(key)) {
        found.set(key, error);
      }
    }
  };
  const wanted: readonly string[] = [...ACTION_ERROR_CODES, ...ILLEGAL_ACTION_REASONS];
  for (let seed = 1; seed <= 50 && wanted.some((key) => !found.has(key)); seed++) {
    let state: GameState = createGame(defaultConfig(), seed).state;
    record(rejectionOf(state, { type: "shuffle", player: 0 } as unknown as Action));
    record(rejectionOf(state, { type: "pass", player: 9 } as unknown as Action));
    let frischSeen = false;
    for (let step = 0; state.phase !== "gameOver"; step++) {
      frischSeen ||= state.phase === "frisch";
      for (const player of PLAYERS) {
        for (const action of probes(player)) {
          const result = applyAction(state, action);
          if (!result.ok) {
            record(result.error);
          }
        }
      }
      const player = present(getActivePlayers(state)[0], "active player");
      const legal = getLegalActions(state, player);
      // Everyone passes until the first frisch; later, bid now and then so auctions end.
      const bidNow = frischSeen && step % 3 === 0;
      const pass = bidNow ? undefined : legal.find((action) => action.type === "pass");
      state = expectOk(
        applyAction(state, pass ?? present(legal[step % legal.length], "legal action")),
      );
    }
    record(rejectionOf(state, { type: "pass", player: 0 }));
  }
  return found;
}

function rejectionOf(state: GameState, action: Action): ActionError {
  const result = applyAction(state, action);
  if (result.ok) {
    throw new Error(`expected ${JSON.stringify(action)} to be rejected`);
  }
  return result.error;
}

function expectOk(result: ReturnType<typeof applyAction>): GameState {
  if (!result.ok) {
    throw new Error(JSON.stringify(result.error));
  }
  return result.state;
}

const actionErrors = collectActionErrors();

function configErrors(): ConfigError[] {
  const inputs = [
    { end: { type: "rounds", rounds: 1.5 } },
    { end: { type: "rounds", rounds: 0 } },
    { end: { type: "never" } },
    { end: { type: "rounds", rounds: 2 }, rules: { noSuchRule: true } },
  ] as unknown as Parameters<typeof createGameConfig>[0][];
  return inputs.flatMap((input) => {
    const result = createGameConfig(input);
    return result.ok ? [] : result.errors;
  });
}

describe.each(LANGUAGE_CODES)("error descriptions in %s", (code) => {
  const t = createTranslator(code);
  const generic = t("errors.action.ILLEGAL_ACTION");

  it.each(ACTION_ERROR_CODES)("describes the real %s error", (errorCode) => {
    const error = present(actionErrors.get(errorCode), `provoked ${errorCode} error`);
    expectFinished(describeActionError(t, error));
  });

  it.each(ILLEGAL_ACTION_REASONS)("describes the real %s reason in its own words", (reason) => {
    const error = present(actionErrors.get(reason), `provoked ${reason} error`);
    const text = describeActionError(t, error);
    expectFinished(text);
    expect(text).not.toBe(generic);
  });

  it("falls back to the generic text for an unknown reason or missing data", () => {
    const unknown: ActionError = { code: "ILLEGAL_ACTION", data: { reason: "NEW_REASON" } };
    const noData: ActionError = { code: "ILLEGAL_ACTION", data: { reason: "MUST_FOLLOW_SUIT" } };
    expect(describeActionError(t, unknown)).toBe(generic);
    expect(describeActionError(t, noData)).toBe(generic);
  });

  it("describes every real config error", () => {
    const errors = configErrors();
    expect(new Set(errors.map((error) => error.code))).toEqual(new Set(CONFIG_ERROR_CODES));
    for (const error of errors) {
      expectFinished(describeConfigError(t, error));
    }
  });

  it("describes a real record error", () => {
    const config = defaultConfig();
    const result = replayGame({ config, seed: -1.5, actions: [] });
    expect(result.ok).toBe(false);
    if (!result.ok && result.error.code === "INVALID_RECORD") {
      expectFinished(describeRecordError(t, result.error));
    } else {
      throw new Error("expected INVALID_RECORD");
    }
  });
});

describe("error descriptions in English", () => {
  const t = createTranslator("en");

  it("includes the details the engine sends", () => {
    expect(describeActionError(t, present(actionErrors.get("MUST_FOLLOW_SUIT"), "error"))).toMatch(
      /^You must follow suit: play (clubs|diamonds|hearts|spades)$/,
    );
    expect(
      describeConfigError(t, {
        code: "OUT_OF_RANGE",
        field: "end.rounds",
        data: { min: 1, max: 20 },
      }),
    ).toBe("Must be between 1 and 20");
  });
});
