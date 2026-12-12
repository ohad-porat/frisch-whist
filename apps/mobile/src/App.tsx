import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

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
    <SafeAreaProvider>
      <SettingsProvider>
        <ThemeProvider>
          <I18nProvider>
            <RootNavigator />
            <ThemedStatusBar />
          </I18nProvider>
        </ThemeProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}
