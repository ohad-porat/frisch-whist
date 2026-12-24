import type { PerPlayer, Player } from "@frisch-whist/engine";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { type RoundRecord, madeContract } from "../game/roundHistory";
import { seatOrder } from "../game/scoreboard";
import { useI18n } from "../i18n";
import { useTheme } from "../theme";

import { scoreText, signedText, tricksText } from "./bidText";
import { useTableName } from "./PlayerNames";
import { TableButton, TablePanel } from "./TablePanel";
import { TableText } from "./TableText";

interface RoundSummaryPanelProps {
  readonly record: RoundRecord;
  readonly viewer: Player;
  /** Totals after the round: the scores the game goes on with. */
  readonly scores: PerPlayer<number>;
  /** Such as "Round 3 · Trump ♠ · Over by 2". */
  readonly title: string;
  readonly onContinue: () => void;
  /** The rows fade in one after another (A-20): each fade, and the gap between rows. */
  readonly fadeMs?: number;
  readonly rowStaggerMs?: number;
}

/**
 * The end of a round (A-15): who took what, the score each player got and
 * their new total. A player who made their contract is highlighted. A
 * cancelled round says so, and whether it still counts. The game waits on
 * this panel until the human goes on.
 */
export function RoundSummaryPanel({
  record,
  viewer,
  scores,
  title,
  onContinue,
  fadeMs = 0,
  rowStaggerMs = 0,
}: RoundSummaryPanelProps) {
  const { t, direction } = useI18n();
  const nameOf = useTableName();
  const { spacing } = useTheme();
  const cancelled = record.result.kind === "cancelled";
  const row = [
    styles.row,
    { flexDirection: direction === "rtl" ? "row-reverse" : "row", gap: spacing.xs },
  ] as const;

  return (
    <TablePanel testID="round-summary">
      <TableText variant="label">{title}</TableText>
      <View style={row}>
        <View style={styles.name} />
        <TableText style={styles.cell}>{t("gameScreen.roundSummary.tricks")}</TableText>
        <TableText style={styles.cell}>{t("gameScreen.roundSummary.change")}</TableText>
        <TableText style={styles.cell}>{t("gameScreen.roundSummary.total")}</TableText>
      </View>
      {seatOrder(viewer).map((player, index) => {
        const made = madeContract(record, player);
        const change = record.result.kind === "scored" ? record.result.changes[player] : 0;
        return (
          <Animated.View
            key={player}
            {...(fadeMs > 0 && {
              entering: FadeIn.duration(fadeMs).delay((index + 1) * rowStaggerMs),
            })}
            style={row}
            testID={`round-summary-${String(player)}`}
          >
            <TableText
              variant="label"
              highlight={made}
              style={styles.name}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {nameOf(player, viewer)}
            </TableText>
            <TableText variant="label" highlight={made} style={styles.cell}>
              {tricksText(record.tricksWon[player], record.declarations[player])}
            </TableText>
            <TableText variant="label" highlight={made} style={styles.cell}>
              {cancelled ? "–" : signedText(change)}
            </TableText>
            <TableText variant="label" style={styles.cell}>
              {scoreText(scores[player])}
            </TableText>
          </Animated.View>
        );
      })}
      {record.result.kind === "cancelled" && (
        <TableText testID="round-summary-cancelled" highlight>
          {`${t("gameScreen.roundSummary.cancelled")}. ${t(
            record.result.counted
              ? "gameScreen.roundSummary.counted"
              : "gameScreen.roundSummary.notCounted",
          )}.`}
        </TableText>
      )}
      <TableButton
        testID="round-summary-continue"
        primary
        title={t("gameScreen.roundSummary.continue")}
        accessibilityLabel={t("gameScreen.roundSummary.continue")}
        onPress={onContinue}
      />
    </TablePanel>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: "center" },
  name: { flex: 1.3 },
  cell: { flex: 1 },
});
