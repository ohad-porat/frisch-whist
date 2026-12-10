import { createGame, createGameConfig, formatHand, getPlayerView } from "@frisch-whist/engine";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Button, StyleSheet, Text, View } from "react-native";

import { BotBenchScreen } from "./dev/BotBenchScreen";

// Placeholder screen for A-01: proves the engine runs inside the app.
// Text is hardcoded until the i18n foundation (A-03) lands; replaced by the real screens.

const PLACEHOLDER_SEED = 1;

function dealPlaceholderHand(): string {
  const result = createGameConfig({ end: { type: "rounds", rounds: 10 } });
  if (!result.ok) {
    throw new Error("Default game config is invalid");
  }
  const { state } = createGame(result.config, PLACEHOLDER_SEED);
  return formatHand(getPlayerView(state, 0).hand);
}

export default function App() {
  const [showBench, setShowBench] = useState(false);
  if (showBench) {
    return <BotBenchScreen />;
  }
  const hand = dealPlaceholderHand();
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Israeli Whist</Text>
      <Text>Engine check: player 0 was dealt</Text>
      <Text testID="placeholder-hand" style={styles.hand}>
        {hand}
      </Text>
      <Button
        title="Bot runner bench"
        onPress={() => {
          setShowBench(true);
        }}
      />
      <StatusBar style="auto" />
    </View>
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
  },
});
