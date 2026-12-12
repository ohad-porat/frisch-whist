import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  type Theme as NavigationTheme,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { ComponentType } from "react";
import { useMemo } from "react";

import { BotBenchScreen } from "../dev/BotBenchScreen";
import { CardGalleryScreen } from "../dev/CardGalleryScreen";
import { type TextKey, type Translate, useI18n } from "../i18n";
import { isLayoutRtl } from "../i18n/layoutDirection";
import {
  AboutScreen,
  GameScreen,
  HomeScreen,
  NewGameScreen,
  RulesScreen,
  SettingsScreen,
} from "../screens";
import { type Theme, useTheme } from "../theme";
import type { RootStackParamList, ScreenName, ScreenProps } from "./types";

interface ScreenEntry<Name extends ScreenName> {
  readonly component: ComponentType<ScreenProps<Name>>;
  /** Header title, also used by the next screen's back button. */
  readonly title: TextKey;
  /** Hide the header (screens that draw their own top area). */
  readonly headerless?: boolean;
  /** Registered in development builds only. */
  readonly devOnly?: boolean;
}

type ScreenTable = { readonly [Name in ScreenName]: ScreenEntry<Name> };

/**
 * Every screen in `RootStackParamList`, in registration order (the first is
 * the start screen). The type fails to compile if a screen in the param list
 * is missing here.
 */
const SCREENS: ScreenTable = {
  Home: { component: HomeScreen, title: "screens.home", headerless: true },
  NewGame: { component: NewGameScreen, title: "screens.newGame" },
  Game: { component: GameScreen, title: "screens.game" },
  Settings: { component: SettingsScreen, title: "screens.settings" },
  Rules: { component: RulesScreen, title: "screens.rules" },
  About: { component: AboutScreen, title: "screens.about" },
  BotBench: { component: BotBenchScreen, title: "about.botBench", devOnly: true },
  CardGallery: { component: CardGalleryScreen, title: "about.cardGallery", devOnly: true },
};

const Stack = createNativeStackNavigator<RootStackParamList>();

/** React Navigation's theme (headers, backgrounds) from the app theme. */
function navigationTheme({ scheme, colors }: Theme): NavigationTheme {
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
      notification: colors.danger,
    },
  };
}

// Generic so that each screen's component is checked against its own route
// params; the rule cannot see that the parameter links `name` and `entry`.
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
function renderScreen<Name extends ScreenName>(name: Name, t: Translate) {
  const entry: ScreenEntry<Name> = SCREENS[name];
  if (entry.devOnly === true && !__DEV__) {
    return null;
  }
  const { title, headerless = false } = entry;
  return (
    <Stack.Screen
      key={name}
      name={name}
      component={entry.component}
      options={{ title: t(title), headerShown: !headerless }}
    />
  );
}

export function RootNavigator() {
  const { t } = useI18n();
  const theme = useTheme();
  const navTheme = useMemo(() => navigationTheme(theme), [theme]);
  // The layout's actual direction, which can differ from the language's
  // until the app reloads (and always in Expo Go; see layoutDirection.ts).
  // Read on every render: this component re-renders when the language
  // changes, and on web the direction flips without a reload.
  const direction = isLayoutRtl() ? "rtl" : "ltr";

  return (
    <NavigationContainer theme={navTheme} direction={direction}>
      {/* Arrow-only back buttons: a back title is fixed when a screen is
          pushed, so it would keep the old language after a switch. */}
      <Stack.Navigator
        screenOptions={{ headerShadowVisible: false, headerBackButtonDisplayMode: "minimal" }}
      >
        {(Object.keys(SCREENS) as ScreenName[]).map((name) => renderScreen(name, t))}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
