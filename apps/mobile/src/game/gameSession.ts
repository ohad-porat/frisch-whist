import {
  type Action,
  type ActionError,
  type BotLevel,
  type GameConfig,
  type GameEvent,
  type GameRecord,
  type GameState,
  PLAYERS,
  type PerPlayer,
  type Player,
  type PlayerView,
  applyAction,
  botSeed,
  createGame,
  getActivePlayers,
  getLegalActions,
  getPlayerView,
  replayGame,
} from "@frisch-whist/engine";

import type { BotRunner } from "../bots/botRunner";

/**
 * One game, from the first deal to game over, as the app sees it (A-05).
 *
 * The session holds the real `GameState` and never hands it out: screens get
 * the human's `PlayerView`, the human's legal actions and a queue of events
 * to animate. Human moves come in through `submit`; bot moves are asked from
 * the `BotRunner` (A-02) whenever a bot is to act and the screen has caught
 * up with the events (see `acknowledge`). No React here: a hook wraps it
 * with `useSyncExternalStore` when the game screen arrives (A-10).
 */

export interface GameSessionOptions {
  readonly config: GameConfig;
  /** All randomness of the game and its bots derives from this seed. */
  readonly seed: number;
  /** The human's seat, or null for a game between bots only. */
  readonly humanSeat: Player | null;
  /** Level of the bot in each seat; the human's entry is ignored. */
  readonly botLevels: PerPlayer<BotLevel>;
  /** Runs the bots. The session owns it from now on and disposes it. */
  readonly runner: BotRunner;
  /** Pause before each bot move, so play is easy to follow. Default 0. */
  readonly botDelayMs?: number;
  /**
   * Resumes a saved game (A-16): these actions are replayed before play
   * goes on. Their events count as already shown (see `GameSession.history`).
   */
  readonly actions?: readonly Action[];
}

/** Why the session stopped: a bug, never a player mistake. */
export interface SessionFailure {
  readonly player: Player;
  /** The illegal action a bot returned, or the error its runner raised. */
  readonly cause:
    | { readonly kind: "illegalBotAction"; readonly error: ActionError }
    | {
        readonly kind: "runnerError";
        readonly error: unknown;
      };
}

export type SessionStatus = "playing" | "gameOver" | "failed";

/** Everything a screen may read. A new object whenever anything changes. */
export interface GameSnapshot {
  readonly status: SessionStatus;
  /** The seat the screen shows: the human's, or seat 0 in a bots-only game. */
  readonly viewer: Player;
  readonly view: PlayerView;
  /** The human's legal moves now; empty when it is not their turn. */
  readonly legalActions: readonly Action[];
  /** Players the game is waiting for (several during a frisch). */
  readonly activePlayers: readonly Player[];
  /** The bot whose move is being computed, if any. */
  readonly thinkingPlayer: Player | null;
  /** Events not yet acknowledged by the screen, oldest first. */
  readonly pendingEvents: readonly GameEvent[];
  readonly failure: SessionFailure | null;
}

export type SubmitResult =
  { readonly ok: true } | { readonly ok: false; readonly error: ActionError };

export interface GameSession {
  /**
   * Events of a resumed game up to where it was saved, oldest first: shown
   * before this session, so never pending. Empty for a new game.
   */
  readonly history: readonly GameEvent[];
  getSnapshot(): GameSnapshot;
  /** Calls `listener` after every change; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** Applies a move of the human. Rejected moves leave the game unchanged. */
  submit(action: Action): SubmitResult;
  /**
   * The screen has shown the oldest `count` pending events. Bots move only
   * when no event is pending, so play never runs ahead of the animations.
   */
  acknowledge(count: number): void;
  /** Config, seed and accepted actions: enough to rebuild the game (A-16). */
  getRecord(): GameRecord;
  /** Stops the bots; a bot move still being computed is dropped. */
  dispose(): void;
}

/** The game's opening state and the events that led to it. */
function begin(
  config: GameConfig,
  seed: number,
  actions: readonly Action[] | undefined,
): { readonly state: GameState; readonly events: readonly GameEvent[] } {
  if (actions === undefined) {
    return createGame(config, seed);
  }
  const replay = replayGame({ config, seed, actions });
  if (!replay.ok) {
    throw new Error(`saved game does not replay: ${replay.error.code}`);
  }
  return replay;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Starts a game: deals, or replays the given actions, sets up the bots and,
 * if a bot is to move, starts it thinking. Rejects if the actions do not
 * replay.
 */
export async function createGameSession(options: GameSessionOptions): Promise<GameSession> {
  const { config, seed, humanSeat, botLevels, runner, botDelayMs = 0 } = options;
  const viewer: Player = humanSeat ?? 0;
  const start = begin(config, seed, options.actions);

  let state: GameState = start.state;
  const actions: Action[] = [...(options.actions ?? [])];
  const history = options.actions === undefined ? [] : start.events;
  let pending: GameEvent[] = options.actions === undefined ? [...start.events] : [];
  let thinkingPlayer: Player | null = null;
  let failure: SessionFailure | null = null;
  let disposed = false;
  let pumping = false;
  const listeners = new Set<() => void>();

  // Events reach the runner in order, before any later decision.
  let observed: Promise<void> = Promise.resolve();
  function observe(events: readonly GameEvent[]): void {
    observed = observed.then(() => runner.observe(events));
  }

  await runner.init(
    PLAYERS.filter((player) => player !== humanSeat).map((player) => ({
      player,
      level: botLevels[player],
      seed: botSeed(seed, player),
    })),
  );
  observe(start.events);

  let snapshot = buildSnapshot();

  function buildSnapshot(): GameSnapshot {
    const status: SessionStatus =
      failure !== null ? "failed" : state.phase === "gameOver" ? "gameOver" : "playing";
    return {
      status,
      viewer,
      view: getPlayerView(state, viewer),
      legalActions:
        humanSeat === null || status !== "playing" ? [] : getLegalActions(state, humanSeat),
      activePlayers: getActivePlayers(state),
      thinkingPlayer,
      pendingEvents: pending,
      failure,
    };
  }

  function changed(): void {
    snapshot = buildSnapshot();
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function commit(action: Action, next: GameState, events: readonly GameEvent[]): void {
    state = next;
    actions.push(action);
    pending = [...pending, ...events];
    observe(events);
  }

  /** A function, not the variable: TypeScript would assume it unchanged across `await`. */
  function isDisposed(): boolean {
    return disposed;
  }

  function nextBot(): Player | undefined {
    return getActivePlayers(state).find((player) => player !== humanSeat);
  }

  function fail(player: Player, cause: SessionFailure["cause"]): void {
    failure = { player, cause };
  }

  /** Lets bots move, one at a time, until the human or the screen is needed. */
  async function pump(): Promise<void> {
    if (pumping) {
      return;
    }
    pumping = true;
    try {
      for (;;) {
        const player = nextBot();
        if (disposed || failure !== null || pending.length > 0 || player === undefined) {
          break;
        }
        thinkingPlayer = player;
        changed();
        if (botDelayMs > 0) {
          await delay(botDelayMs);
        }
        let before: GameState;
        let action: Action;
        try {
          await observed;
          if (isDisposed()) {
            break;
          }
          before = state;
          action = await runner.choose(
            player,
            getPlayerView(state, player),
            getLegalActions(state, player),
          );
        } catch (error) {
          if (!isDisposed()) {
            fail(player, { kind: "runnerError", error });
          }
          break;
        }
        if (isDisposed()) {
          break;
        }
        if (state !== before) {
          // The human moved meanwhile (frisch): decide again on the new state.
          continue;
        }
        const result = applyAction(state, action);
        if (!result.ok) {
          fail(player, { kind: "illegalBotAction", error: result.error });
          break;
        }
        thinkingPlayer = null;
        commit(action, result.state, result.events);
        changed();
      }
    } finally {
      pumping = false;
      thinkingPlayer = null;
      if (!disposed) {
        changed();
      }
    }
  }

  function startBots(): void {
    void pump();
  }

  const session: GameSession = {
    history,
    getSnapshot: () => snapshot,

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    submit(action) {
      if (disposed || failure !== null) {
        return { ok: false, error: { code: "GAME_OVER", data: {} } };
      }
      if (humanSeat === null || action.player !== humanSeat) {
        return { ok: false, error: { code: "NOT_YOUR_TURN", data: { player: action.player } } };
      }
      const result = applyAction(state, action);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }
      commit(action, result.state, result.events);
      changed();
      startBots();
      return { ok: true };
    },

    acknowledge(count) {
      if (count <= 0 || pending.length === 0) {
        return;
      }
      pending = pending.slice(Math.min(count, pending.length));
      changed();
      startBots();
    },

    getRecord: () => ({ config, seed, actions: [...actions] }),

    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      listeners.clear();
      runner.dispose();
    },
  };

  startBots();
  return session;
}
