import type { PerPlayer, Player } from "@frisch-whist/engine";
import { StyleSheet, View } from "react-native";

import { standings } from "../game/scoreboard";
import { describeEvent, useI18n } from "../i18n";
import { useTheme } from "../theme";

import { scoreText } from "./bidText";
import { usePlayerNames, useTableName } from "./PlayerNames";
import { TableButton, TablePanel } from "./TablePanel";
import { TableText } from "./TableText";

interface GameOverPanelProps {
  readonly viewer: Player;
  readonly scores: PerPlayer<number>;
  readonly winners: readonly Player[];
  readonly onScoreboard: () => void;
  readonly onNewGame: () => void;
  readonly onHome: () => void;
}

/**
 * The end of the game (A-15): who won (every player tied on the highest
 * score wins), the final scores from the top down with the winners
 * highlighted, and where to go next.
 */
export function GameOverPanel({
  viewer,
  scores,
  winners,
  onScoreboard,
  onNewGame,
  onHome,
}: GameOverPanelProps) {
  const { t, direction } = useI18n();
  const nameOf = useTableName();
  const names = usePlayerNames();
  const { spacing } = useTheme();
  const row = [
    styles.row,
    { flexDirection: direction === "rtl" ? "row-reverse" : "row", gap: spacing.sm },
  ] as const;

  return (
    <TablePanel testID="game-over">
      <TableText variant="heading" highlight={winners.includes(viewer)}>
        {describeEvent(t, { type: "gameOver", winners, scores }, viewer, names)}
      </TableText>
      {standings(scores, winners, viewer).map(({ player, score, winner }) => (
        <View key={player} style={row} testID={`game-over-${String(player)}`}>
          <TableText
            variant="label"
            highlight={winner}
            style={styles.cell}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {nameOf(player, viewer)}
          </TableText>
          <TableText variant="label" highlight={winner} style={styles.cell}>
            {scoreText(score)}
          </TableText>
        </View>
      ))}
      <TableButton
        testID="game-over-new-game"
        primary
        title={t("gameScreen.gameOverPanel.newGame")}
        accessibilityLabel={t("gameScreen.gameOverPanel.newGame")}
        onPress={onNewGame}
      />
      <View style={row}>
        <View style={styles.cell}>
          <TableButton
            testID="game-over-scoreboard"
            title={t("gameScreen.gameOverPanel.scoreboard")}
            accessibilityLabel={t("gameScreen.gameOverPanel.scoreboard")}
            onPress={onScoreboard}
          />
        </View>
        <View style={styles.cell}>
          <TableButton
            testID="game-over-home"
            title={t("gameScreen.gameOverPanel.home")}
            accessibilityLabel={t("gameScreen.gameOverPanel.home")}
            onPress={onHome}
          />
        </View>
      </View>
    </TablePanel>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: "center" },
  cell: { flex: 1 },
});
