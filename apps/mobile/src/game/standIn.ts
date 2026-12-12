import { type Action, type Phase, type PlayerView, createBot } from "@frisch-whist/engine";

/**
 * A temporary stand-in for the human (A-11). Card play has a UI, but the
 * auction, frisch and declarations get theirs only in A-12 to A-14; until
 * then an easy bot decides those moves for the human, so a normal game
 * reaches the cards. Each of those tickets removes its phase from
 * `STAND_IN_PHASES`, and A-14 deletes this module.
 *
 * The stand-in sees only the human's own `PlayerView` and picks one of the
 * human's legal actions, exactly as a bot in that seat would.
 */
export const STAND_IN_PHASES: ReadonlySet<Phase> = new Set<Phase>([
  "auction",
  "frisch",
  "declaration",
]);

/** The easy bot keeps no memory, so one instance serves every decision. */
const standInBot = createBot("easy", 0);

/** The stand-in's move, or null when the human decides (a phase with a UI). */
export function standInAction(view: PlayerView, legal: readonly Action[]): Action | null {
  if (legal.length === 0 || !STAND_IN_PHASES.has(view.phase)) {
    return null;
  }
  return standInBot.chooseAction(view, legal);
}
