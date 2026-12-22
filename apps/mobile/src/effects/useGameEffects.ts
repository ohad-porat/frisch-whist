import { useEffect, useRef } from "react";

import { madeContract } from "../game/roundHistory";
import { type TableSnapshot, eventsSince } from "../game/tableFeed";
import { useSettings } from "../settings";

import { effectOf, turnIsFelt } from "./gameEffects";
import { playHaptic } from "./haptics";
import { usePlaySound } from "./SoundProvider";

/**
 * Plays the sounds and haptics of the game as the table shows it (R-05),
 * each only while its setting is on. A new game's first deal is shown before
 * the table mounts and is played then; a resumed game's past is not in
 * `shown.recent`, so it is silent. `trickPauseMs` is how long a won trick stays
 * before it is collected: its effect waits for that.
 */
export function useGameEffects(
  { shown, rounds, game }: TableSnapshot,
  yourTurn: boolean,
  trickPauseMs: number,
): void {
  const { settings } = useSettings();
  const { haptics } = settings;
  const playSound = usePlaySound();
  const viewer = game.view.player;
  const lastCount = useRef(shown.count - shown.recent.length);
  const wasYourTurn = useRef(yourTurn);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const waiting = timers.current;
    return () => {
      waiting.forEach(clearTimeout);
      waiting.clear();
    };
  }, []);

  useEffect(() => {
    const events = eventsSince(shown, lastCount.current);
    lastCount.current = shown.count;
    const turnStarted = yourTurn && !wasYourTurn.current;
    wasYourTurn.current = yourTurn;

    const lastRound = rounds.rounds.at(-1);
    const made = lastRound !== undefined && madeContract(lastRound, viewer);
    for (const event of events) {
      const effect = effectOf(event, viewer, made);
      if (effect === null) {
        continue;
      }
      const play = () => {
        if (effect.sound !== null) {
          playSound(effect.sound);
        }
        if (effect.haptic !== null && haptics) {
          playHaptic(effect.haptic);
        }
      };
      if (event.type === "trickWon") {
        const timer = setTimeout(() => {
          timers.current.delete(timer);
          play();
        }, trickPauseMs);
        timers.current.add(timer);
      } else {
        play();
      }
    }
    if (turnStarted && haptics && turnIsFelt(shown.recent.at(-1), viewer)) {
      playHaptic("tap");
    }
  }, [shown, rounds, viewer, yourTurn, haptics, playSound, trickPauseMs]);
}
