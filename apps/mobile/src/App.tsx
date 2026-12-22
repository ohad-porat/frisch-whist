import { StatusBar } from "expo-status-bar";
import { StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { SoundProvider } from "./effects";
import { FontsProvider } from "./fonts";
import { I18nProvider } from "./i18n";
import { RootNavigator } from "./navigation/RootNavigator";
import { SettingsProvider } from "./settings";
import { ThemeProvider, useTheme } from "./theme";

function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === "dark" ? "light" : "dark"} />;
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <FontsProvider>
          <SettingsProvider>
            <SoundProvider>
              <ThemeProvider>
                <I18nProvider>
                  <RootNavigator />
                  <ThemedStatusBar />
                </I18nProvider>
              </ThemeProvider>
            </SoundProvider>
          </SettingsProvider>
        </FontsProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
