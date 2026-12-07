import {
  type Action,
  type Bot,
  type GameConfig,
  type GameEvent,
  type GameRecord,
  type GameState,
  type PerPlayer,
  applyAction,
  broadcastEvents,
  createGame,
  getActivePlayers,
  getLegalActions,
  getPlayerView,
} from "@frisch-whist/engine";

/**
 * Plays one bot-vs-bot game to the end.
 *
 * Bots see only their `PlayerView` plus the legal actions computed here from
 * the real state, and bots that observe events get every (public) event. During a frisch several players are active at once; they
 * choose in seat order, which is fine because no one sees another's choice.
 */

export interface RunGameOptions {
  readonly config: GameConfig;
  readonly seed: number;
  readonly bots: PerPlayer<Bot>;
  /**
   * Stop the game after this many consecutive redeals (an all-pass after the
   * last allowed frisch, or a cancelled round that is replayed) with no
   * counted round in between. A simulator safety net against bots that never
   * get a round going, not a game rule.
   */
  readonly maxConsecutiveRedeals: number;
  /**
   * Stop the game after this many counted rounds. Another safety net: bots
   * that mostly lose points may never reach a target score.
   */
  readonly maxRounds: number;
}

/** Whether the game ended, or which safety cap stopped it first. */
export type GameOutcome = "finished" | "redealCap" | "roundCap";

export interface SimGame {
  readonly outcome: GameOutcome;
  /** Replays the game exactly, up to where it stopped. */
  readonly record: GameRecord;
  /** The full event log, starting with the first deal. */
  readonly events: readonly GameEvent[];
  /** The last state reached: `gameOver` when finished. */
  readonly state: GameState;
}

export function runGame(options: RunGameOptions): SimGame {
  const { config, seed, bots, maxConsecutiveRedeals, maxRounds } = options;
  const start = createGame(config, seed);
  let state = start.state;
  const actions: Action[] = [];
  const events: GameEvent[] = [...start.events];
  broadcastEvents(bots, start.events);
  let redeals = 0;

  const finish = (outcome: GameOutcome): SimGame => ({
    outcome,
    record: { config, seed, actions },
    events,
    state,
  });

  while (state.phase !== "gameOver") {
    const player = getActivePlayers(state)[0];
    if (player === undefined) {
      throw new Error(`no active player in phase ${state.phase} (seed ${String(seed)})`);
    }
    const legal = getLegalActions(state, player);
    const action = bots[player].chooseAction(getPlayerView(state, player), legal);
    const result = applyAction(state, action);
    if (!result.ok) {
      throw new Error(
        `engine rejected ${JSON.stringify(action)} (seed ${String(seed)}): ${JSON.stringify(result.error)}`,
      );
    }
    actions.push(action);
    events.push(...result.events);
    broadcastEvents(bots, result.events);
    state = result.state;

    for (const event of result.events) {
      if (event.type === "dealt") {
        redeals = event.redeal ? redeals + 1 : 0;
      }
    }
    if (redeals > maxConsecutiveRedeals) {
      return finish("redealCap");
    }
    if (state.phase !== "gameOver" && state.roundsPlayed >= maxRounds) {
      return finish("roundCap");
    }
  }
  return finish("finished");
}
