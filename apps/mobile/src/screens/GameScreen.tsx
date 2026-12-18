import { useCallback, useLayoutEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppText } from "../components";
import { frischAction } from "../game/frischSelection";
import { gameProgress, pendingRoundEnd } from "../game/table";
import { useGameSession } from "../game/useGameSession";
import { describeUnexpectedError, useI18n } from "../i18n";
import type { ScreenProps } from "../navigation/types";
import { TableView } from "../table/TableView";
import { progressText } from "../table/progressText";
import { useTheme } from "../theme";

/**
 * The game (A-10 to A-15): runs a session from the route's setup and shows
 * its table; after the game, goes on to a new one or home. The header names
 * the round and opens the scoreboard, leaving the table its whole height.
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
  const [scoreboardOpen, setScoreboardOpen] = useState(false);

  // The round line, once the table is shown; the screen's own title until then.
  const playing = game.kind === "ready" && game.table.game.status !== "failed";
  const title = playing
    ? progressText(
        t,
        gameProgress(game.table.game.view, pendingRoundEnd(game.table.game.pendingEvents)),
      )
    : null;
  useLayoutEffect(() => {
    navigation.setOptions({
      ...(title === null ? {} : { title }),
      // headerRight is on the left in a right-to-left language: always across
      // from the back button.
      headerRight: () =>
        playing ? (
          <Pressable
            testID="open-scoreboard"
            accessibilityRole="button"
            accessibilityLabel={t("gameScreen.scoreboard.openLabel")}
            hitSlop={spacing.sm}
            onPress={() => {
              setScoreboardOpen(true);
            }}
            style={({ pressed }) => [
              styles.scoresChip,
              {
                borderColor: colors.text,
                paddingHorizontal: spacing.sm,
                opacity: pressed ? PRESSED_OPACITY : 1,
              },
            ]}
          >
            <AppText>{t("gameScreen.scoreboard.open")}</AppText>
          </Pressable>
        ) : null,
    });
  }, [navigation, title, playing, t, colors.text, spacing.sm]);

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
          scoreboardOpen={scoreboardOpen}
          onScoreboardOpenChange={setScoreboardOpen}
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

const PRESSED_OPACITY = 0.7;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  message: { padding: 24, textAlign: "center" },
  scoresChip: { borderWidth: 1, borderRadius: 999, overflow: "hidden" },
});
