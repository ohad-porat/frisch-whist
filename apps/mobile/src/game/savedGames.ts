import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";

import { type SavedGameState, createSavedGameStore } from "./savedGameStore";

/** The app's one saved game, in AsyncStorage (A-16). */
export const savedGames = createSavedGameStore(AsyncStorage);

const subscribe = (listener: () => void) => savedGames.subscribe(listener);
const getSavedGame = () => savedGames.get();

/** The saved game, `undefined` while it is still being read. */
export function useSavedGame(): SavedGameState {
  useEffect(() => {
    void savedGames.load();
  }, []);
  return useSyncExternalStore(subscribe, getSavedGame);
}
