import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { FixedLanguageProvider } from "../i18n";
import type { LanguageCode } from "../i18n/registry";
import { SettingsProvider } from "../settings";
import { ThemeProvider } from "../theme";

/**
 * Renders `ui` inside the app's providers, the way App.tsx does, in a fixed
 * language (A-17). Settings load from the AsyncStorage mock, so the helper
 * waits until they have and the content is on screen.
 */
export async function renderInApp(
  ui: ReactElement,
  { language = "en" }: { readonly language?: LanguageCode } = {},
): Promise<Awaited<ReturnType<typeof render>>> {
  const result = await render(
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}
      >
        <SettingsProvider>
          <ThemeProvider>
            <FixedLanguageProvider language={language}>
              <View testID="test-root">{ui}</View>
            </FixedLanguageProvider>
          </ThemeProvider>
        </SettingsProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>,
  );
  await screen.findByTestId("test-root");
  return result;
}

const styles = StyleSheet.create({ root: { flex: 1 } });
