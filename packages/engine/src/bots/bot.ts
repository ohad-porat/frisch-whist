import type { Action } from "../actions.js";
import type { GameEvent } from "../events.js";
import type { PerPlayer } from "../seating.js";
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
 * A bot that remembers what happened (cards played, who is void in a suit)
 * also implements `observe`: the caller passes it every game event, in
 * order. Events carry public information only (see `events.ts`), so every
 * bot receives the same stream without learning any hidden card.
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

  /**
   * Optional: receives every game event in order, starting with the events
   * of `createGame` (the first deal). Called before the bot's next
   * `chooseAction`, so its memory is up to date when it chooses.
   */
  observe?(event: GameEvent): void;
}

/** Passes `events`, in order, to every bot that observes events. */
export function broadcastEvents(bots: PerPlayer<Bot>, events: readonly GameEvent[]): void {
  for (const event of events) {
    for (const bot of bots) {
      bot.observe?.(event);
    }
  }
}
