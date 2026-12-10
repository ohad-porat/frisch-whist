import type {
  Action,
  BotLevel,
  GameEvent,
  GameState,
  Player,
  PlayerView,
} from "@frisch-whist/engine";

/**
 * Runs the bots of one game somewhere other than the React render path, so
 * a slow bot never blocks the UI (A-02, see docs/ARCHITECTURE.md).
 *
 * Bots keep memory (the card tracker), so the runner owns the bot instances
 * and receives every public event, not just the `PlayerView` at decision
 * time. The interface is async so that one runner can live on another
 * thread and another can time-slice on the JS thread.
 */
export interface BotRunner {
  readonly kind: BotRunnerKind;
  /** Creates one bot per seat. Replaces any bots from an earlier game. */
  init(seats: readonly SeatSetup[]): Promise<void>;
  /** Passes public events, in order, to every bot that observes events. */
  observe(events: readonly GameEvent[]): Promise<void>;
  /** Asks the bot in `player`'s seat for a move. */
  choose(player: Player, view: PlayerView, legal: readonly Action[]): Promise<Action>;
  /**
   * Benchmark only: random playouts from `state` for `budgetMs`, standing in
   * for the Hard bot's search until it exists. A real search bot would build
   * its own sampled states from the view; it would never receive `state`.
   */
  probeSearch(state: GameState, budgetMs: number): Promise<SearchProbe>;
  /** Releases the runner's resources (e.g. its thread). */
  dispose(): void;
}

export type BotRunnerKind = "jsThread" | "workerRuntime";

export interface SeatSetup {
  readonly player: Player;
  readonly level: BotLevel;
  readonly seed: number;
}

export interface SearchProbe {
  readonly playouts: number;
  /** Wall time from the call until the result arrived on the JS thread. */
  readonly elapsedMs: number;
}
