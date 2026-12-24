import { type ReactNode, memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { CardBack } from "../cards";
import type { SeatInfo, TurnHint } from "../game/table";
import { useI18n } from "../i18n";
import type { CardBack as CardBackColor } from "../settings";
import { useTheme } from "../theme";

import { scoreText } from "./bidText";
import { usePlayerNames } from "./PlayerNames";
import {
  type PillTone,
  seatLabel,
  seatPills,
  seatTricksText,
  tableName,
  turnPillText,
} from "./seatText";
import { useCompactTable } from "./density";
import { useCountUp } from "./useCountUp";
import { useSuitText } from "./useSuitText";
import { TableText } from "./TableText";

const ACTIVE_BORDER_WIDTH = 2;
/**
 * The badge area has room for two pills, so one coming or going never moves
 * the lines below. Only a larger device text size makes it grow.
 */
const PILL_AREA_MIN_HEIGHT = 56;
/** The same on a short screen (`useCompactTable`): two pills, closer together. */
const COMPACT_PILL_AREA_MIN_HEIGHT = 46;

interface SeatPanelProps {
  readonly seat: SeatInfo;
  readonly width?: number;
  /** Opponents show their card count on a card back; the viewer sees their own hand. */
  readonly backColor: CardBackColor;
  readonly backWidth: number;
  /**
   * The viewer's bar above the hand (A-25b): the same parts, in two lines
   * beside a turn pill. On a short screen the player across has one too,
   * with their cards left in place of the pill.
   */
  readonly horizontal?: boolean;
  /**
   * In the auction's row of opponents (A-26): the name, the pills and the
   * score, without the tricks line or the cards (13 each in the auction).
   */
  readonly inRow?: boolean;
  /** For the viewer's bar: what their turn in play asks of them. */
  readonly turn?: TurnHint | null;
  /** How long calls and the turn outline take to fade in (A-20); 0 shows them at once. */
  readonly fadeMs?: number;
  /** How long a new score takes to count to its total (A-20); 0 shows it at once. */
  readonly countMs?: number;
}

/**
 * One player's place at the table (A-10, restyled in A-25a). An opponent's
 * panel has a fixed layout, from the top: the name, an area
 * for two pills (dealer, contract or call), the tricks line,
 * the score and the cards left. The viewer's panel lays the same parts out
 * in a row. A brass border turns gold for the player the game waits for,
 * fading from one player to the next (A-20); a bot's "Thinking…" is left to
 * the screen reader, since the border already shows it.
 */
export const SeatPanel = memo(function SeatPanel({
  seat,
  width,
  backColor,
  backWidth,
  horizontal = false,
  turn = null,
  inRow = false,
  fadeMs = 0,
  countMs = 0,
}: SeatPanelProps) {
  const { t, direction } = useI18n();
  const names = usePlayerNames();
  const { colors, radius, spacing } = useTheme();
  const compact = useCompactTable();
  const pills = seatPills(t, seat);
  const tricks = seatTricksText(t, seat.status);
  const row = direction === "rtl" ? "row-reverse" : "row";
  const cardsLeft = !seat.isViewer && !inRow && (
    <View
      style={[styles.backRow, { gap: spacing.xs }]}
      accessibilityLabel={t("gameScreen.cardsLeft", { count: seat.cardsLeft })}
    >
      {seat.cardsLeft > 0 && <CardBack color={backColor} width={backWidth} />}
      <TableText variant="label">{String(seat.cardsLeft)}</TableText>
    </View>
  );
  if (horizontal) {
    return (
      <View
        testID={`seat-${seat.side}`}
        accessible
        accessibilityLabel={seatLabel(t, seat, names)}
        style={[
          styles.panel,
          styles.bar,
          {
            // The table is laid out left to right; the bar follows the language.
            flexDirection: row,
            paddingVertical: compact ? spacing.xs : spacing.sm,
            paddingHorizontal: spacing.md,
            gap: seat.isViewer ? spacing.sm : spacing.md,
            borderRadius: radius.panel,
            borderColor: colors.brass,
            backgroundColor: colors.seatBackdrop,
          },
        ]}
      >
        <ActiveOutline
          active={seat.isActive}
          color={colors.tableHighlight}
          radius={radius.panel}
          fadeMs={fadeMs}
        />
        <View style={[styles.barText, { gap: spacing.xs / 2 }]}>
          <View style={[styles.barLine, { flexDirection: row, gap: spacing.sm }]}>
            <TableText variant="button">{tableName(t, seat.side, seat.player, names)}</TableText>
            {pills.map((pill) => (
              <FadeInText key={pill.text} fadeMs={fadeMs}>
                <Pill text={pill.text} tone={pill.tone} />
              </FadeInText>
            ))}
          </View>
          <View style={[styles.barLine, { flexDirection: row, gap: spacing.xs }]}>
            {tricks !== null && <TableText muted>{`${tricks} ·`}</TableText>}
            <ScoreLine score={seat.score} countMs={countMs} />
          </View>
        </View>
        {cardsLeft}
        {seat.isYourTurn && (
          <FadeInText key={turnPillText(t, turn)} fadeMs={fadeMs}>
            <Pill text={turnPillText(t, turn)} tone="gold" />
          </FadeInText>
        )}
      </View>
    );
  }
  return (
    <View
      testID={`seat-${seat.side}`}
      accessible
      // One sentence for the whole seat (A-18); its parts would be read
      // piecemeal, the score's sign in the wrong place.
      accessibilityLabel={seatLabel(t, seat, names)}
      style={[
        styles.panel,
        {
          width,
          padding: compact ? spacing.xs : spacing.sm,
          gap: compact ? 0 : spacing.xs / 2,
          borderRadius: radius.panel,
          borderColor: colors.brass,
          // Dims the felt behind the seat so its text stands out.
          backgroundColor: colors.seatBackdrop,
        },
      ]}
    >
      <ActiveOutline
        active={seat.isActive}
        color={colors.tableHighlight}
        radius={radius.panel}
        fadeMs={fadeMs}
      />
      <TableText variant="label" numberOfLines={1} ellipsizeMode="tail">
        {tableName(t, seat.side, seat.player, names)}
      </TableText>
      <View
        style={[
          styles.pills,
          {
            gap: compact ? spacing.xs / 2 : spacing.xs,
            minHeight: compact ? COMPACT_PILL_AREA_MIN_HEIGHT : PILL_AREA_MIN_HEIGHT,
          },
        ]}
      >
        {pills.map((pill) => (
          <FadeInText key={pill.text} fadeMs={fadeMs}>
            <Pill text={pill.text} tone={pill.tone} />
          </FadeInText>
        ))}
      </View>
      {/* Kept when empty, so the score and cards stay where they are. */}
      {!inRow && <TableText muted>{tricks ?? " "}</TableText>}
      <ScoreLine score={seat.score} countMs={countMs} />
      {cardsLeft}
    </View>
  );
});

/**
 * A pill in a seat's badge area. Every pill has the same size and type;
 * only the colour differs: gold for the contract or a bid, muted text for
 * a player yet to call in the auction.
 */
function Pill({ text, tone }: { readonly text: string; readonly tone: PillTone }) {
  const { colors, radius, spacing } = useTheme();
  const gold = tone === "gold";
  const suitText = useSuitText("gold");
  return (
    <View
      style={{
        borderRadius: radius.pill,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs / 2,
        backgroundColor: gold ? colors.tableHighlight : colors.tableChip,
      }}
    >
      <TableText
        variant="label"
        numberOfLines={1}
        style={[
          styles.pillText,
          gold && { color: colors.onTableHighlight },
          tone === "muted" && { color: colors.onTableMuted },
        ]}
      >
        {gold ? suitText(text) : text}
      </TableText>
    </View>
  );
}

/** Stands in for the score, to split the translated line around it. */
const SCORE_SLOT = "\u0000";

/**
 * "−10 pts", with the number in a text of its own. In one Hebrew line, a
 * minus at the start goes to the far right, after the digits (Unicode
 * bidi); left-to-right marks around the number fix the minus but turn the
 * whole line left to right, so the unit comes first. The translation still
 * decides where the number goes; the row follows the language's direction.
 */
function ScoreLine({ score, countMs }: { readonly score: number; readonly countMs: number }) {
  const { t, direction } = useI18n();
  const { spacing } = useTheme();
  // Counts to a new total at the end of a round, highlighted while it rises.
  const shown = useCountUp(score, countMs);
  const rising = shown < score;
  const [before = "", after = ""] = t("gameScreen.score", { score: SCORE_SLOT }).split(SCORE_SLOT);
  return (
    <View
      accessible
      accessibilityLabel={t("gameScreen.score", { score })}
      style={[
        styles.scoreLine,
        { flexDirection: direction === "rtl" ? "row-reverse" : "row", gap: spacing.xs / 2 },
      ]}
    >
      {before.trim() !== "" && <TableText>{before.trim()}</TableText>}
      <TableText highlight={rising}>{scoreText(shown)}</TableText>
      {after.trim() !== "" && <TableText>{after.trim()}</TableText>}
    </View>
  );
}

/** Fades its text in when it first shows; keyed by the text, so a new one fades in again. */
function FadeInText({
  fadeMs,
  children,
}: {
  readonly fadeMs: number;
  readonly children: ReactNode;
}) {
  return (
    <Animated.View {...(fadeMs > 0 && { entering: FadeIn.duration(fadeMs) })}>
      {children}
    </Animated.View>
  );
}

interface ActiveOutlineProps {
  readonly active: boolean;
  readonly color: string;
  readonly radius: number;
  readonly fadeMs: number;
}

/** The outline of the player the game waits for, fading in and out. */
function ActiveOutline({ active, color, radius, fadeMs }: ActiveOutlineProps) {
  const shown = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    shown.set(withTiming(active ? 1 : 0, { duration: fadeMs }));
  }, [active, fadeMs, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        styles.outline,
        { borderRadius: radius, borderColor: color, margin: -ACTIVE_BORDER_WIDTH },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  scoreLine: { justifyContent: "center", alignItems: "baseline" },
  panel: {
    alignItems: "center",
    // Brass; the gold outline of the player on turn covers it.
    borderWidth: ACTIVE_BORDER_WIDTH,
  },
  outline: { borderWidth: ACTIVE_BORDER_WIDTH },
  bar: { alignItems: "center", justifyContent: "space-between" },
  barText: { flexShrink: 1 },
  barLine: { alignItems: "center", flexWrap: "wrap" },
  pills: { alignItems: "center", justifyContent: "center" },
  // Smaller than a label, so "Cards chosen" fits the narrow panel.
  pillText: { fontSize: 13 },
  backRow: { flexDirection: "row", alignItems: "center" },
});
