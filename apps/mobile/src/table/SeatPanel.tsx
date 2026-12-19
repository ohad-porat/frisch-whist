import { type ReactNode, memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { CardBack } from "../cards";
import type { SeatInfo } from "../game/table";
import { useI18n } from "../i18n";
import type { CardBack as CardBackColor } from "../settings";
import { useTheme } from "../theme";

import { scoreText } from "./bidText";
import { usePlayerNames, useSeatBadges } from "./PlayerNames";
import {
  type PillTone,
  activeText,
  seatLabel,
  seatPills,
  seatTricksText,
  tableName,
} from "./seatText";
import { useCountUp } from "./useCountUp";
import { TableText } from "./TableText";

const ACTIVE_BORDER_WIDTH = 2;
/** The round badge with the player's initial or number. */
const BADGE_SIZE = 32;
/** The badge area keeps this height, so a pill coming or going never moves the lines below. */
const PILL_AREA_HEIGHT = 48;

interface SeatPanelProps {
  readonly seat: SeatInfo;
  readonly width?: number;
  /** Opponents show their card count on a card back; the viewer sees their own hand. */
  readonly backColor: CardBackColor;
  readonly backWidth: number;
  /** Lays the parts out in one row, for the viewer's panel above the hand. */
  readonly horizontal?: boolean;
  /** How long calls and the turn outline take to fade in (A-20); 0 shows them at once. */
  readonly fadeMs?: number;
  /** How long a new score takes to count to its total (A-20); 0 shows it at once. */
  readonly countMs?: number;
  /** Leaves out the round badge, on a screen too short for it (A-25a). */
  readonly compact?: boolean;
}

/**
 * One player's place at the table (A-10, restyled in A-25a). An opponent's
 * panel has a fixed layout, from the top: a round badge, the name, an area
 * of fixed height for pills (dealer, contract or call), the tricks line,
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
  fadeMs = 0,
  countMs = 0,
  compact = false,
}: SeatPanelProps) {
  const { t, direction } = useI18n();
  const names = usePlayerNames();
  const badges = useSeatBadges();
  const { colors, radius, spacing } = useTheme();
  const pills = seatPills(t, seat);
  const tricks = seatTricksText(t, seat.status);
  // Only the viewer's own turn is written out; other players' turns show as the gold border.
  const active = seat.isYourTurn ? activeText(t, seat) : null;
  return (
    <View
      testID={`seat-${seat.side}`}
      accessible
      // One sentence for the whole seat (A-18); its parts would be read
      // piecemeal, the score's sign in the wrong place.
      accessibilityLabel={seatLabel(t, seat, names)}
      style={[
        styles.panel,
        // The table is laid out left to right; a row of text follows the language.
        horizontal && [
          styles.horizontal,
          { flexDirection: direction === "rtl" ? "row-reverse" : "row" },
        ],
        {
          width,
          padding: spacing.sm,
          gap: horizontal ? spacing.md : spacing.xs / 2,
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
      {!horizontal && !compact && (
        <View
          style={[styles.initial, { borderRadius: radius.pill, backgroundColor: colors.avatar }]}
        >
          <TableText variant="label" style={{ color: colors.onAvatar }}>
            {badges[seat.player]}
          </TableText>
        </View>
      )}
      <TableText variant="label" numberOfLines={1} ellipsizeMode="tail">
        {tableName(t, seat.side, seat.player, names)}
      </TableText>
      <View
        style={[
          styles.pills,
          { gap: spacing.xs },
          horizontal ? styles.pillsInRow : { height: PILL_AREA_HEIGHT },
        ]}
      >
        {pills.map((pill) => (
          <FadeInText key={pill.text} fadeMs={fadeMs}>
            <Pill text={pill.text} tone={pill.tone} />
          </FadeInText>
        ))}
      </View>
      {/* Kept when empty, so the score and cards stay where they are. */}
      <TableText muted>{tricks ?? " "}</TableText>
      {active !== null && (
        <FadeInText key={active} fadeMs={fadeMs}>
          <TableText highlight>{active}</TableText>
        </FadeInText>
      )}
      <ScoreLine score={seat.score} countMs={countMs} />
      {!seat.isViewer && (
        <View
          style={[styles.backRow, { gap: spacing.xs }]}
          accessibilityLabel={t("gameScreen.cardsLeft", { count: seat.cardsLeft })}
        >
          {seat.cardsLeft > 0 && <CardBack color={backColor} width={backWidth} />}
          <TableText variant="label">{String(seat.cardsLeft)}</TableText>
        </View>
      )}
    </View>
  );
});

/** A pill in a seat's badge area: gold for a contract or bid, a small tag for the dealer. */
function Pill({ text, tone }: { readonly text: string; readonly tone: PillTone }) {
  const { colors, radius, spacing } = useTheme();
  const gold = tone === "gold";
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
        variant={tone === "tag" ? "tag" : "label"}
        numberOfLines={1}
        style={gold ? { color: colors.onTableHighlight } : undefined}
      >
        {text}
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
  horizontal: { flexWrap: "wrap", justifyContent: "center" },
  initial: {
    width: BADGE_SIZE,
    height: BADGE_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  pills: { alignItems: "center", justifyContent: "center" },
  pillsInRow: { flexDirection: "row" },
  backRow: { flexDirection: "row", alignItems: "center" },
});
