import {
  type Action,
  type GameEvent,
  type GameState,
  type Player,
  applyAction,
  createGame,
  createGameConfig,
  getActivePlayers,
  getLegalActions,
  getPlayerView,
} from "@frisch-whist/engine";

import type { GameSnapshot } from "../game/gameSession";
import { EMPTY_ROUND_HISTORY, updateRoundHistory } from "../game/roundHistory";
import {
  EMPTY_AUCTION_LOG,
  shownTrickOf,
  updateAuctionHistory,
  updateAuctionLog,
} from "../game/table";
import type { TableSnapshot } from "../game/tableFeed";

/**
 * Table snapshots built from real engine states, for component tests
 * (A-17): a game is played from a seed until `until` holds, and the
 * snapshot is what the feed would show there, with nothing left to animate.
 */

export type Chooser = (state: GameState, legal: readonly Action[]) => Action | undefined;

/** Bids when it may (so auctions end in a contract), else the first legal action. */
export const bidFirst: Chooser = (_state, legal) =>
  legal.find((action) => action.type === "bid") ?? legal[0];

/** Passes when it may (so auctions end in a frisch), else the first legal action. */
export const passFirst: Chooser = (_state, legal) =>
  legal.find((action) => action.type === "pass") ?? legal[0];

export interface Fixture {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

export function playUntil(
  until: (state: GameState) => boolean,
  {
    seed = 3,
    rounds = 2,
    choose = bidFirst,
  }: { readonly seed?: number; readonly rounds?: number; readonly choose?: Chooser } = {},
): Fixture {
  const config = createGameConfig({ end: { type: "rounds", rounds } });
  if (!config.ok) {
    throw new Error("invalid test config");
  }
  const start = createGame(config.config, seed);
  let state = start.state;
  const events: GameEvent[] = [...start.events];
  for (let step = 0; step < 5000 && !until(state); step++) {
    const player = getActivePlayers(state)[0];
    const action = player === undefined ? undefined : choose(state, getLegalActions(state, player));
    if (action === undefined) {
      break;
    }
    const result = applyAction(state, action);
    if (!result.ok) {
      throw new Error(`illegal test action: ${result.error.code}`);
    }
    state = result.state;
    events.push(...result.events);
  }
  if (!until(state)) {
    throw new Error("test game never reached the wanted state");
  }
  return { state, events };
}

/** What the table shows to `viewer` at the fixture, all events already shown. */
export function tableSnapshot({ state, events }: Fixture, viewer: Player = 0): TableSnapshot {
  const view = getPlayerView(state, viewer);
  const game: GameSnapshot = {
    status: state.phase === "gameOver" ? "gameOver" : "playing",
    viewer,
    view,
    legalActions: state.phase === "gameOver" ? [] : getLegalActions(state, viewer),
    activePlayers: getActivePlayers(state),
    thinkingPlayer: null,
    pendingEvents: [],
    failure: null,
  };
  return {
    game,
    auctionLog: updateAuctionLog(EMPTY_AUCTION_LOG, events),
    auctionHistory: updateAuctionHistory([], events),
    trick: shownTrickOf(view),
    animation: null,
    deal: events.filter((event) => event.type === "dealt").length,
    rounds: events.reduce(updateRoundHistory, EMPTY_ROUND_HISTORY),
    roundEnd: null,
    shown: { count: 0, recent: [] },
  };
}

/** True when it is `player`'s move and the game is in `phase`. */
export const awaits =
  (phase: GameState["phase"], player: Player = 0) =>
  (state: GameState): boolean =>
    state.phase === phase && getActivePlayers(state).includes(player);
