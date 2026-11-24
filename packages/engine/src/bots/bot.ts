import type { Action } from "../actions.js";
import type { PlayerView } from "../view.js";

/**
 * A computer player.
 *
 * A bot sees only its own `PlayerView`, never the full `GameState`, so it
 * cannot read hidden cards. Whoever runs the bot (the simulator, the app, the
 * server) computes the legal actions from the real state and passes them in:
 * they derive only from the bot's own hand and public information, so they
 * reveal nothing hidden, and the rules stay in one place instead of being
 * re-implemented on top of the view.
 *
 * The interface is synchronous. Running a bot off the UI thread and bounding
 * its thinking time is the caller's job (e.g. a worker in the app).
 */
export interface Bot {
  /**
   * Picks one of `legal`. Called only when the bot's player has a move, so
   * `legal` is never empty. The returned action must be an element of `legal`.
   */
  chooseAction(view: PlayerView, legal: readonly Action[]): Action;
}
