import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import type { GameSetup } from "../settings";

/**
 * Every screen and the parameters it takes. Parameters are plain data:
 * the game screen gets a validated setup and a seed, and creates the live
 * game session itself (A-10).
 */
// A type alias, not an interface: React Navigation needs the param list to
// be assignable to Record<string, object | undefined>, which interfaces are not.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
export type RootStackParamList = {
  Home: undefined;
  NewGame: undefined;
  /** `botsOnly` (development only): bots take every seat, including the human's. */
  Game: { readonly setup: GameSetup; readonly seed: number; readonly botsOnly?: boolean };
  Settings: undefined;
  Rules: undefined;
  About: undefined;
  /** Developer tool from A-02; registered in development builds only. */
  BotBench: undefined;
  /** Developer tool from A-09; registered in development builds only. */
  CardGallery: undefined;
};

export type ScreenName = keyof RootStackParamList;

export type ScreenProps<Name extends ScreenName> = NativeStackScreenProps<RootStackParamList, Name>;
