import type { GameEvent, Player } from "@frisch-whist/engine";

/**
 * Which sound and which haptic go with each game event (R-05). Pure: the
 * hook in `useGameEffects.ts` plays them.
 *
 * Every card and trick is heard, but only what the human did or won is
 * felt, so the phone does not buzz through the bots' moves.
 */

export const SOUND_NAMES = [
  "deal",
  "card",
  "trick",
  "frisch",
  "roundMade",
  "roundMissed",
  "gameOver",
] as const;
export type SoundName = (typeof SOUND_NAMES)[number];

/** `tap`: a light touch; the others mark a result. */
export type HapticName = "tap" | "success" | "failure";

export interface GameEffect {
  readonly sound: SoundName | null;
  readonly haptic: HapticName | null;
}

/**
 * The effect of `event` for `viewer`, or null. `madeContract` says whether
 * the viewer made their contract in the last finished round.
 */
export function effectOf(
  event: GameEvent,
  viewer: Player,
  madeContract: boolean,
): GameEffect | null {
  switch (event.type) {
    case "dealt":
      return { sound: "deal", haptic: null };
    case "cardPlayed":
      return { sound: "card", haptic: event.player === viewer ? "tap" : null };
    case "trickWon":
      return { sound: "trick", haptic: event.player === viewer ? "tap" : null };
    case "frischCompleted":
      return { sound: "frisch", haptic: null };
    // In a cancelled round nobody made their contract.
    case "roundScored":
    case "roundCancelled":
      return madeContract
        ? { sound: "roundMade", haptic: "success" }
        : { sound: "roundMissed", haptic: "failure" };
    case "gameOver":
      return { sound: "gameOver", haptic: event.winners.includes(viewer) ? "success" : null };
    default:
      return null;
  }
}

/**
 * Whether the start of the human's turn is felt. Not right after a trick
 * they won: that was just felt, and winning it means they lead.
 */
export function turnIsFelt(lastEvent: GameEvent | undefined, viewer: Player): boolean {
  return !(lastEvent?.type === "trickWon" && lastEvent.player === viewer);
}
