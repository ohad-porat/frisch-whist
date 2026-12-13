import type { PerPlayer, Player } from "@frisch-whist/engine";
import { Modal, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { AppButton, AppText } from "../components";
import { type RoundRecord, isCounted, madeContract } from "../game/roundHistory";
import { seatOrder } from "../game/scoreboard";
import { sideOf } from "../game/table";
import { useI18n, useTextLayout } from "../i18n";
import { useTheme } from "../theme";

import { scoreText, signedText, tricksText } from "./bidText";
import { SEAT_NAME_KEYS } from "./SeatPanel";

interface ScoreboardProps {
  readonly visible: boolean;
  readonly rounds: readonly RoundRecord[];
  readonly viewer: Player;
  /** The current totals, for the last row. */
  readonly scores: PerPlayer<number>;
  readonly onClose: () => void;
}

/**
 * Every round of the game so far (A-15), in a full-screen sheet over the
 * table: a row per round and a column per player, in table order. Each cell
 * shows the round's score, then tricks taken out of tricks declared; a made
 * contract is in the app colour. A cancelled round is muted. The column
 * names and the totals stay in place while the rounds scroll.
 */
export function Scoreboard({ visible, rounds, viewer, scores, onClose }: ScoreboardProps) {
  const { t } = useI18n();
  const { rowDirection } = useTextLayout();
  const { colors, spacing } = useTheme();
  const players = seatOrder(viewer);
  const row = [styles.row, { flexDirection: rowDirection, paddingVertical: spacing.xs }] as const;
  const line = { borderColor: colors.border };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {/* A modal is a separate native view: it needs its own safe-area insets. */}
      <SafeAreaProvider>
        <SafeAreaView
          style={[styles.fill, { backgroundColor: colors.background, padding: spacing.md }]}
          testID="scoreboard"
        >
          <View style={{ gap: spacing.sm }}>
            <AppText variant="title">{t("gameScreen.scoreboard.title")}</AppText>
            <AppText variant="caption" muted>
              {t("gameScreen.scoreboard.legend")}
            </AppText>
            <View style={[row, styles.bottomLine, line]}>
              <AppText variant="label" style={[styles.roundCell, styles.centre]}>
                {t("gameScreen.scoreboard.round")}
              </AppText>
              {players.map((player) => (
                <AppText key={player} variant="label" style={[styles.cell, styles.centre]}>
                  {t(SEAT_NAME_KEYS[sideOf(player, viewer)])}
                </AppText>
              ))}
            </View>
          </View>
          <ScrollView style={styles.fill}>
            {rounds.length === 0 ? (
              <AppText muted style={[styles.centre, { marginTop: spacing.lg }]}>
                {t("gameScreen.scoreboard.empty")}
              </AppText>
            ) : (
              rounds.map((record, index) => {
                const counted = isCounted(record);
                const scored = record.result.kind === "scored";
                return (
                  <View
                    // A replayed deal keeps its round number, so the index keys the row.
                    key={index}
                    testID={`scoreboard-round-${String(index)}`}
                    style={[row, styles.bottomLine, line, !scored && styles.muted]}
                  >
                    <View style={styles.roundCell}>
                      <AppText style={styles.centre}>{String(record.round)}</AppText>
                      {!scored && (
                        <AppText variant="caption" muted style={styles.centre}>
                          {counted
                            ? t("gameScreen.scoreboard.cancelled")
                            : `(${t("gameScreen.scoreboard.cancelled")})`}
                        </AppText>
                      )}
                    </View>
                    {players.map((player) => {
                      const made = madeContract(record, player);
                      const change =
                        record.result.kind === "scored" ? record.result.changes[player] : null;
                      return (
                        <View key={player} style={styles.cell}>
                          <AppText
                            variant="label"
                            style={[styles.centre, made && { color: colors.primary }]}
                          >
                            {change === null ? "–" : signedText(change)}
                          </AppText>
                          <AppText variant="caption" muted style={styles.centre}>
                            {tricksText(record.tricksWon[player], record.declarations[player])}
                          </AppText>
                        </View>
                      );
                    })}
                  </View>
                );
              })
            )}
          </ScrollView>
          <View style={{ gap: spacing.md }}>
            <View style={[row, styles.topLine, line]} testID="scoreboard-totals">
              <AppText variant="label" style={[styles.roundCell, styles.centre]}>
                {t("gameScreen.scoreboard.total")}
              </AppText>
              {players.map((player) => (
                <AppText key={player} variant="heading" style={[styles.cell, styles.centre]}>
                  {scoreText(scores[player])}
                </AppText>
              ))}
            </View>
            <AppButton
              testID="scoreboard-close"
              variant="primary"
              title={t("gameScreen.scoreboard.close")}
              onPress={onClose}
            />
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { alignItems: "center" },
  roundCell: { flex: 0.8 },
  cell: { flex: 1 },
  centre: { textAlign: "center" },
  bottomLine: { borderBottomWidth: StyleSheet.hairlineWidth },
  topLine: { borderTopWidth: StyleSheet.hairlineWidth },
  muted: { opacity: 0.6 },
});
