import { memo } from "react";
import { StyleSheet, View } from "react-native";

import { CardBack } from "../cards";
import type { SeatInfo, SeatStatus } from "../game/table";
import { type Translate, bidName, useI18n } from "../i18n";
import type { CardBack as CardBackColor } from "../settings";
import { useTheme } from "../theme";

import { scoreText } from "./bidText";
import { TableText } from "./TableText";

/** Short seat names for the table, by side. */
export const SEAT_NAME_KEYS = {
  bottom: "gameScreen.seats.you",
  right: "gameScreen.seats.right",
  top: "gameScreen.seats.across",
  left: "gameScreen.seats.left",
} as const;

/** Dims the panel's backdrop so its text stands out from the felt. */
const PANEL_BACKDROP = "rgba(0, 0, 0, 0.18)";
const ACTIVE_BORDER_WIDTH = 2;

export function seatStatusText(t: Translate, status: SeatStatus): string | null {
  switch (status.kind) {
    case "none":
      return null;
    case "call":
      return status.call.kind === "pass" ? t("gameScreen.pass") : bidName(t, status.call.bid);
    case "choosing":
      return null;
    case "chosen":
      return t("gameScreen.chosen");
    case "declared":
      return t("gameScreen.declared", { count: status.tricks });
    case "tricks":
      return t("gameScreen.tricks", { won: status.won, declared: status.declared });
  }
}

/**
 * What the active line says: the human's turn, a bot thinking, or waiting
 * (a frisch choice, or a bot between moves). The viewer's seat is a bot in a
 * bots-only game, so "your turn" needs actual legal moves, not just the seat.
 */
function activeText(t: Translate, seat: SeatInfo): string | null {
  if (!seat.isActive) {
    return null;
  }
  if (seat.isYourTurn) {
    return t("gameScreen.yourTurn");
  }
  return seat.isThinking ? t("gameScreen.thinking") : t("gameScreen.waiting");
}

interface SeatPanelProps {
  readonly seat: SeatInfo;
  readonly width?: number;
  /** Opponents show their card count on a card back; the viewer sees their own hand. */
  readonly backColor: CardBackColor;
  readonly backWidth: number;
  /** Lays the parts out in one row, for the viewer's panel above the hand. */
  readonly horizontal?: boolean;
}

/**
 * One player's place at the table (A-10): name and badges, the status of
 * the current phase, the score and, for opponents, how many cards they
 * hold. The player the game waits for is outlined.
 */
export const SeatPanel = memo(function SeatPanel({
  seat,
  width,
  backColor,
  backWidth,
  horizontal = false,
}: SeatPanelProps) {
  const { t, direction } = useI18n();
  const { colors, radius, spacing } = useTheme();
  const status = seatStatusText(t, seat.status);
  const active = activeText(t, seat);
  const badges = [
    seat.isDealer ? t("gameScreen.dealer") : null,
    seat.isContractor ? t("gameScreen.contractor") : null,
  ].filter((badge) => badge !== null);
  return (
    <View
      testID={`seat-${seat.side}`}
      accessible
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
          borderRadius: radius.md,
          borderColor: seat.isActive ? colors.tableHighlight : "transparent",
        },
      ]}
    >
      <TableText variant="label">{t(SEAT_NAME_KEYS[seat.side])}</TableText>
      {badges.length > 0 && (
        <View style={[styles.badges, { gap: spacing.xs }]}>
          {badges.map((badge) => (
            <View
              key={badge}
              style={[
                styles.badge,
                {
                  borderRadius: radius.sm,
                  borderColor: colors.onTable,
                  paddingHorizontal: spacing.xs,
                },
              ]}
            >
              <TableText>{badge}</TableText>
            </View>
          ))}
        </View>
      )}
      {status !== null && <TableText variant="body">{status}</TableText>}
      {active !== null && <TableText highlight>{active}</TableText>}
      <ScoreLine score={seat.score} />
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

/** Stands in for the score, to split the translated line around it. */
const SCORE_SLOT = "\u0000";

/**
 * "−10 pts", with the number in a text of its own. In one Hebrew line, a
 * minus at the start goes to the far right, after the digits (Unicode
 * bidi); left-to-right marks around the number fix the minus but turn the
 * whole line left to right, so the unit comes first. The translation still
 * decides where the number goes; the row follows the language's direction.
 */
function ScoreLine({ score }: { readonly score: number }) {
  const { t, direction } = useI18n();
  const { spacing } = useTheme();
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
      <TableText>{scoreText(score)}</TableText>
      {after.trim() !== "" && <TableText>{after.trim()}</TableText>}
    </View>
  );
}

const styles = StyleSheet.create({
  scoreLine: { justifyContent: "center", alignItems: "baseline" },
  panel: {
    alignItems: "center",
    backgroundColor: PANEL_BACKDROP,
    borderWidth: ACTIVE_BORDER_WIDTH,
  },
  horizontal: { flexWrap: "wrap", justifyContent: "center" },
  badges: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center" },
  badge: { borderWidth: StyleSheet.hairlineWidth },
  backRow: { flexDirection: "row", alignItems: "center" },
});
