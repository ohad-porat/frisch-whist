import {
  type Hand,
  countCards,
  createGame,
  createGameConfig,
  formatHand,
  getPlayerView,
} from "@frisch-whist/engine";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Button, StyleSheet, Text, View } from "react-native";

import { BotBenchScreen } from "./dev/BotBenchScreen";
import { I18nProvider, LANGUAGES, LANGUAGE_CODES, useI18n } from "./i18n";

// Placeholder screen: proves the engine runs inside the app (A-01) and that
// text and layout direction follow the language (A-03). Replaced by the real
// screens; the language buttons move to settings (A-07).

const PLACEHOLDER_SEED = 1;
const PLACEHOLDER_PLAYER = 0;

function dealPlaceholderHand(): Hand {
  const result = createGameConfig({ end: { type: "rounds", rounds: 10 } });
  if (!result.ok) {
    throw new Error("Default game config is invalid");
  }
  const { state } = createGame(result.config, PLACEHOLDER_SEED);
  return getPlayerView(state, PLACEHOLDER_PLAYER).hand;
}

function PlaceholderScreen({ onOpenBench }: { readonly onOpenBench: () => void }) {
  const { t, language, setLanguage } = useI18n();
  const hand = dealPlaceholderHand();
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t("app.title")}</Text>
      <Text>{t("placeholder.dealt", { player: PLACEHOLDER_PLAYER, count: countCards(hand) })}</Text>
      <Text testID="placeholder-hand" style={styles.hand}>
        {formatHand(hand)}
      </Text>
      <View style={styles.directionRow} testID="direction-row">
        <Text style={styles.directionLabel}>{t("placeholder.directionStart")}</Text>
        <Text style={styles.directionLabel}>{t("placeholder.directionEnd")}</Text>
      </View>
      <Text>{t("placeholder.language")}</Text>
      <View style={styles.languageRow}>
        {LANGUAGE_CODES.map((code) => (
          <Button
            key={code}
            title={LANGUAGES[code].nativeName}
            disabled={code === language}
            onPress={() => {
              void setLanguage(code);
            }}
          />
        ))}
      </View>
      <Button title={t("placeholder.botBench")} onPress={onOpenBench} />
      <StatusBar style="auto" />
    </View>
  );
}

export default function App() {
  const [showBench, setShowBench] = useState(false);
  return (
    <I18nProvider>
      {showBench ? (
        <BotBenchScreen />
      ) : (
        <PlaceholderScreen
          onOpenBench={() => {
            setShowBench(true);
          }}
        />
      )}
    </I18nProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
  },
  hand: {
    fontFamily: "monospace",
    textAlign: "center",
    // Card codes are notation, not prose: always left to right.
    writingDirection: "ltr",
  },
  directionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignSelf: "stretch",
    paddingHorizontal: 24,
  },
  directionLabel: {
    fontWeight: "bold",
  },
  languageRow: {
    flexDirection: "row",
    gap: 8,
  },
});
