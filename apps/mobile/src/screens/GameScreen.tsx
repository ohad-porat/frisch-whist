import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppText } from "../components";
import { useGameSession } from "../game/useGameSession";
import { describeUnexpectedError, useI18n } from "../i18n";
import type { ScreenProps } from "../navigation/types";
import { TableView } from "../table/TableView";
import { useTheme } from "../theme";

/** The game (A-10): runs a session from the route's setup and shows its table. */
export function GameScreen({ route }: ScreenProps<"Game">) {
  const { t } = useI18n();
  const { colors, spacing } = useTheme();
  const game = useGameSession(route.params);

  let content;
  if (game.kind === "ready") {
    content =
      game.table.game.status === "failed" ? (
        <AppText style={styles.message}>{describeUnexpectedError(t)}</AppText>
      ) : (
        <TableView table={game.table} />
      );
  } else if (game.kind === "error") {
    content = <AppText style={styles.message}>{describeUnexpectedError(t)}</AppText>;
  } else {
    content = (
      <View style={[styles.loading, { gap: spacing.md }]}>
        <ActivityIndicator color={colors.onTable} />
        <AppText style={{ color: colors.onTable, textAlign: "center" }}>
          {t("gameScreen.loading")}
        </AppText>
      </View>
    );
  }

  return (
    <SafeAreaView
      edges={["bottom", "left", "right"]}
      style={[styles.screen, { backgroundColor: colors.table }]}
    >
      {content}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  message: { padding: 24, textAlign: "center" },
});
