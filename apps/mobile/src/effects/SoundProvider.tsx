import { type ReactNode, createContext, useCallback, useContext, useEffect, useRef } from "react";

import { useSettings } from "../settings";

import type { SoundName } from "./gameEffects";
import { type SoundBoard, createSoundBoard } from "./soundBoard";

type PlaySound = (name: SoundName) => void;

const SoundContext = createContext<PlaySound>(() => undefined);

/**
 * Keeps the sounds loaded while the sound setting is on. It sits at the root
 * of the app, not on the table, so they are ready before a game's first deal.
 */
export function SoundProvider({ children }: { readonly children: ReactNode }) {
  const { sound } = useSettings().settings;
  const board = useRef<SoundBoard | null>(null);

  useEffect(() => {
    if (!sound) {
      return undefined;
    }
    const created = createSoundBoard();
    board.current = created;
    return () => {
      board.current = null;
      created.release();
    };
  }, [sound]);

  const play = useCallback<PlaySound>((name) => {
    board.current?.play(name);
  }, []);
  return <SoundContext.Provider value={play}>{children}</SoundContext.Provider>;
}

/** Plays a sound; does nothing while the setting is off or outside the provider. */
export function usePlaySound(): PlaySound {
  return useContext(SoundContext);
}
