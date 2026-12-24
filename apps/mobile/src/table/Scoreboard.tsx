import type { PerPlayer, Player } from "@frisch-whist/engine";
import { Modal, Pressable, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { AppText } from "../components";
import { type RoundRecord, isCounted } from "../game/roundHistory";
import { places, seatOrder, standings } from "../game/scoreboard";
import { type Translate, useI18n, useTextLayout } from "../i18n";
import { MIN_TOUCH_SIZE, useTheme } from "../theme";

import { scoreText, signedText, tricksText } from "./bidText";
import { useTableName } from "./PlayerNames";

const PLACES = ["first", "second", "third", "fourth"] as const;
const BACK_ICON_SIZE = 24;
const STANDING_HEIGHT = 50;
/** The leader's row: a wash of the highlight colour over the card. */
const LEADER_TINT = 0.14;

interface ScoreboardProps {
  readonly visible: boolean;
  readonly rounds: readonly RoundRecord[];
  readonly viewer: Player;
  /** The current totals, for the standings and the last row. */
  readonly scores: PerPlayer<number>;
  /** Such as "Round 7 of 10", beside the title. */
  readonly progress: string;
  readonly onClose: () => void;
}

/** A standing for screen readers, such as "Tied for 1st, Dana, 84 pts". */
function standingLabel(t: Translate, place: number, tied: boolean, name: string, score: number) {
  const key = PLACES[Math.min(place, PLACES.length) - 1] ?? "first";
  return [
    t(tied ? `home.summary.tiedFor.${key}` : `home.summary.place.${key}`),
    name,
    t("gameScreen.score", { score: scoreText(score) }),
  ].join(t("game.listSeparator"));
}

/**
 * Every round of the game so far (A-15), in a full-screen sheet over the
 * table, restyled from the new design (A-27). Under the title, a card of
 * standings: place, name and total, from the highest down, the leader
 * highlighted. Below it, a row per round and a column per player in table
 * order: each cell shows the round's score, green when positive and red when
 * negative, then tricks taken out of tricks declared. A cancelled round is
 * muted. The standings, the column names and the totals stay in place while
 * the rounds scroll.
 */
export function Scoreboard({
  visible,
  rounds,
  viewer,
  scores,
  progress,
  onClose,
}: ScoreboardProps) {
  const { t, direction } = useI18n();
  const nameOf = useTableName();
  const { rowDirection } = useTextLayout();
  const { colors, radius, scheme, spacing } = useTheme();
  const players = seatOrder(viewer);
  const sorted = standings(scores, [], viewer);
  const placeOf = places(sorted);
  const row = [
    styles.row,
    { flexDirection: rowDirection, paddingVertical: spacing.sm, gap: spacing.xs },
  ] as const;
  const line = { borderColor: colors.divider };
  const signColor = (value: number) =>
    value > 0 ? colors.positive : value < 0 ? colors.negative : colors.text;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      onShow={() => {
        // On Android the modal's window can open with the status bar's icons
        // in the wrong colour; this sets them on every open window.
        StatusBar.setBarStyle(scheme === "dark" ? "light-content" : "dark-content");
      }}
    >
      {/* A modal is a separate native view: it needs its own safe-area insets. */}
      <SafeAreaProvider>
        <SafeAreaView
          style={[
            styles.fill,
            {
              backgroundColor: colors.background,
              paddingHorizontal: spacing.md,
              paddingBottom: spacing.md,
              gap: spacing.md,
            },
          ]}
          testID="scoreboard"
        >
          <View style={[styles.row, { flexDirection: rowDirection, gap: spacing.sm }]}>
            <Pressable
              testID="scoreboard-close"
              accessibilityRole="button"
              accessibilityLabel={t("gameScreen.scoreboard.close")}
              onPress={onClose}
              style={({ pressed }) => [styles.back, pressed && styles.pressed]}
            >
              <Svg
                width={BACK_ICON_SIZE}
                height={BACK_ICON_SIZE}
                viewBox="0 0 24 24"
                // The arrow points back: to the right in a right-to-left language.
                style={direction === "rtl" ? styles.mirrored : undefined}
              >
                <Path
                  d="M19 12H5M12 19l-7-7 7-7"
                  stroke={colors.text}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </Svg>
            </Pressable>
            <AppText variant="heading" style={styles.fill}>
              {t("gameScreen.scoreboard.title")}
            </AppText>
            <AppText variant="caption" muted>
              {progress}
            </AppText>
          </View>

          <View
            testID="scoreboard-standings"
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.panel,
              },
            ]}
          >
            {sorted.map(({ player, score }, index) => {
              const place = placeOf[index] ?? 1;
              const leader = place === 1;
              const tied = placeOf.filter((other) => other === place).length > 1;
              const name = nameOf(player, viewer);
              return (
                <View
                  key={player}
                  testID={`scoreboard-standing-${String(index)}`}
                  accessible
                  accessibilityLabel={standingLabel(t, place, tied, name, score)}
                  style={[
                    styles.standing,
                    line,
                    {
                      flexDirection: rowDirection,
                      gap: spacing.sm,
                      paddingHorizontal: spacing.md,
                      borderTopWidth: index === 0 ? 0 : StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  {leader && (
                    <View
                      style={[
                        StyleSheet.absoluteFill,
                        { backgroundColor: colors.highlight, opacity: LEADER_TINT },
                      ]}
                    />
                  )}
                  <AppText
                    variant="button"
                    style={[styles.place, { color: leader ? colors.highlight : colors.textMuted }]}
                  >
                    {String(place)}
                  </AppText>
                  <AppText
                    variant={leader ? "button" : "label"}
                    numberOfLines={1}
                    style={styles.fill}
                  >
                    {name}
                  </AppText>
                  <AppText
                    variant="button"
                    style={[styles.standingScore, score < 0 && { color: colors.negative }]}
                  >
                    {scoreText(score)}
                  </AppText>
                </View>
              );
            })}
          </View>

          <View style={styles.fill}>
            <View style={[row, styles.bottomLine, line]}>
              <AppText
                variant="label"
                numberOfLines={1}
                adjustsFontSizeToFit
                style={styles.roundCell}
              >
                {t("gameScreen.scoreboard.round")}
              </AppText>
              {players.map((player) => (
                <AppText
                  key={player}
                  variant="label"
                  numberOfLines={1}
                  style={[styles.cell, styles.centre]}
                >
                  {nameOf(player, viewer)}
                </AppText>
              ))}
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
                        <AppText variant="label" muted>
                          {String(record.round)}
                        </AppText>
                        {!scored && (
                          <AppText variant="caption" muted>
                            {counted
                              ? t("gameScreen.scoreboard.cancelled")
                              : `(${t("gameScreen.scoreboard.cancelled")})`}
                          </AppText>
                        )}
                      </View>
                      {players.map((player) => {
                        const change =
                          record.result.kind === "scored" ? record.result.changes[player] : null;
                        return (
                          <View key={player} style={styles.cell}>
                            <AppText
                              variant="button"
                              style={[
                                styles.centre,
                                styles.roundScore,
                                change !== null && { color: signColor(change) },
                              ]}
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
            <View style={[row, styles.topLine, line]} testID="scoreboard-totals">
              <AppText variant="label" style={styles.roundCell}>
                {t("gameScreen.scoreboard.total")}
              </AppText>
              {players.map((player) => (
                <AppText
                  key={player}
                  variant="heading"
                  style={[
                    styles.cell,
                    styles.centre,
                    scores[player] < 0 && { color: colors.negative },
                  ]}
                >
                  {scoreText(scores[player])}
                </AppText>
              ))}
            </View>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { alignItems: "center" },
  back: {
    width: MIN_TOUCH_SIZE,
    height: MIN_TOUCH_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.6 },
  mirrored: { transform: [{ scaleX: -1 }] },
  card: { borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  standing: { height: STANDING_HEIGHT, alignItems: "center" },
  place: { width: 18, fontSize: 20, textAlign: "center" },
  standingScore: { fontSize: 20 },
  roundCell: { width: 50 },
  cell: { flex: 1 },
  centre: { textAlign: "center" },
  roundScore: { fontSize: 16 },
  bottomLine: { borderBottomWidth: StyleSheet.hairlineWidth },
  topLine: { borderTopWidth: StyleSheet.hairlineWidth },
  muted: { opacity: 0.6 },
});
