import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from "expo-audio";

import cardSound from "../../assets/sounds/card.wav";
import dealSound from "../../assets/sounds/deal.wav";
import frischSound from "../../assets/sounds/frisch.wav";
import gameOverSound from "../../assets/sounds/game-over.wav";
import roundMadeSound from "../../assets/sounds/round-made.wav";
import roundMissedSound from "../../assets/sounds/round-missed.wav";
import trickSound from "../../assets/sounds/trick.wav";

import { SOUND_NAMES, type SoundName } from "./gameEffects";

const SOUND_FILES: Readonly<Record<SoundName, number>> = {
  deal: dealSound,
  card: cardSound,
  trick: trickSound,
  frisch: frischSound,
  roundMade: roundMadeSound,
  roundMissed: roundMissedSound,
  gameOver: gameOverSound,
};

export interface SoundBoard {
  play(name: SoundName): void;
  /** Frees the native players; the board plays nothing afterwards. */
  release(): void;
}

/** A missing sound must never stop the game; it is only logged in development. */
function warn(error: unknown): void {
  if (__DEV__) {
    console.warn("Sound failed", error);
  }
}

/**
 * Loads every sound and runs each once muted: on Android the first sound an
 * app plays can be lost while the phone's audio output starts.
 */
export function createSoundBoard(): SoundBoard {
  const players = new Map<SoundName, AudioPlayer>();
  // The player's own music goes on, and the phone's silent switch is obeyed.
  setAudioModeAsync({
    interruptionMode: "mixWithOthers",
    playsInSilentMode: false,
    shouldPlayInBackground: false,
  }).catch(warn);
  try {
    for (const name of SOUND_NAMES) {
      const player = createAudioPlayer(SOUND_FILES[name]);
      players.set(name, player);
      player.volume = 0;
      player.play();
    }
  } catch (error) {
    warn(error);
  }
  return {
    play(name) {
      const player = players.get(name);
      if (player === undefined) {
        return;
      }
      try {
        player.volume = 1;
        // A finished player stays at its end: go back to the start first.
        player.seekTo(0).catch(warn);
        player.play();
      } catch (error) {
        warn(error);
      }
    },
    release() {
      for (const player of players.values()) {
        player.remove();
      }
      players.clear();
    },
  };
}
