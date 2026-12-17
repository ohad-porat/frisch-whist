import { useCallback } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppText } from "../components";
import { frischAction } from "../game/frischSelection";
import { useGameSession } from "../game/useGameSession";
import { describeUnexpectedError, useI18n } from "../i18n";
import type { ScreenProps } from "../navigation/types";
import { TableView } from "../table/TableView";
import { useTheme } from "../theme";

/**
 * The game (A-10 to A-15): runs a session from the route's setup and shows
 * its table; after the game, goes on to a new one or home.
 */
export function GameScreen({ route, navigation }: ScreenProps<"Game">) {
  const { t } = useI18n();
  const { colors, spacing } = useTheme();
  const game = useGameSession(route.params);
  // Stable, so the table's animation timer is not restarted on every render.
  const feed = game.kind === "ready" ? game.feed : null;
  const onAnimationDone = useCallback(
    (id: number) => {
      feed?.finish(id);
    },
    [feed],
  );

  let content;
  if (game.kind === "ready") {
    content =
      game.table.game.status === "failed" ? (
        <AppText style={styles.message}>{describeUnexpectedError(t)}</AppText>
      ) : (
        <TableView
          table={game.table}
          onPlay={(card) => {
            game.session.submit({ type: "play", player: game.table.game.viewer, card });
          }}
          onBid={(bid) => {
            game.session.submit({ type: "bid", player: game.table.game.viewer, bid });
          }}
          onPass={() => {
            game.session.submit({ type: "pass", player: game.table.game.viewer });
          }}
          onFrisch={(cards) => {
            const action = frischAction(game.table.game.viewer, cards);
            if (action !== null) {
              game.session.submit(action);
            }
          }}
          onDeclare={(tricks) => {
            game.session.submit({ type: "declare", player: game.table.game.viewer, tricks });
          }}
          onAnimationDone={onAnimationDone}
          onNewGame={() => {
            // The setup screen starts from the last setup (A-08).
            navigation.replace("NewGame");
          }}
          onHome={() => {
            navigation.popToTop();
          }}
          autoContinue={route.params.botsOnly === true}
          names={route.params.setup.names}
        />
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
