import type { NativeStackScreenProps } from "@react-navigation/native-stack";

/**
 * Every screen and the parameters it takes. Screens that need a live
 * object (the game screen will take a game setup in A-08) still get plain
 * data here; anything stateful is created inside the screen.
 */
// A type alias, not an interface: React Navigation needs the param list to
// be assignable to Record<string, object | undefined>, which interfaces are not.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
export type RootStackParamList = {
  Home: undefined;
  NewGame: undefined;
  Game: undefined;
  Settings: undefined;
  Rules: undefined;
  About: undefined;
  /** Developer tool from A-02; registered in development builds only. */
  BotBench: undefined;
};

export type ScreenName = keyof RootStackParamList;

export type ScreenProps<Name extends ScreenName> = NativeStackScreenProps<RootStackParamList, Name>;
