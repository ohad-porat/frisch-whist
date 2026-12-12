import { NO_TRUMP, Suit } from "@frisch-whist/engine";
import { useMemo } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";

import {
  type GameProgress,
  type TableCentre,
  gameProgress,
  handOrder,
  tableCentre,
  tableSeats,
  trickCards,
} from "../game/table";
import type { TableSnapshot } from "../game/tableFeed";
import { tableSizes } from "../game/tableSizes";
import { type Translate, useI18n } from "../i18n";
import { useSettings } from "../settings";
import { useTheme } from "../theme";

import { HandRow } from "./HandRow";
import { SeatPanel } from "./SeatPanel";
import { TableText } from "./TableText";
import { TRICK_AREA_WIDTH, TrickArea } from "./TrickArea";

function progressText(t: Translate, progress: GameProgress): string {
  return progress.kind === "rounds"
    ? t("gameScreen.progress.rounds", { round: progress.round, rounds: progress.rounds })
    : t("gameScreen.progress.targetScore", { round: progress.round, target: progress.target });
}

/**
 * Suit symbols for the trump line. U+FE0E asks for the plain text glyph, so
 * iOS does not draw hearts and diamonds as coloured emoji.
 */
const SUIT_SYMBOLS: Readonly<Record<Suit, string>> = {
  [Suit.Clubs]: "\u2663\uFE0E",
  [Suit.Diamonds]: "\u2666\uFE0E",
  [Suit.Hearts]: "\u2665\uFE0E",
  [Suit.Spades]: "\u2660\uFE0E",
};

function centreText(t: Translate, centre: TableCentre): string {
  switch (centre.kind) {
    case "auction":
      return t("gameScreen.auction");
    case "frisch":
      return t("gameScreen.frisch");
    case "gameOver":
      return t("gameScreen.gameOver");
    case "trump": {
      const trump =
        centre.strain === NO_TRUMP
          ? t("game.noTrump")
          : t("gameScreen.trump", { suit: SUIT_SYMBOLS[centre.strain] });
      if (centre.balance === null) {
        return trump;
      }
      const balance = t(centre.balance.type === "over" ? "gameScreen.over" : "gameScreen.under", {
        by: centre.balance.by,
      });
      return t("gameScreen.trumpAndBalance", { trump, balance });
    }
  }
}

interface TableViewProps {
  readonly table: TableSnapshot;
}

/**
 * The game table (A-10): the viewer at the bottom with their hand, the
 * other three players around, the trick and the contract in the middle.
 *
 * The table is laid out left to right in every language: "right" is the
 * player on the viewer's right, as at a real table, so the sides must not
 * flip in a right-to-left language. Text inside is centred.
 */
export function TableView({ table }: TableViewProps) {
  const { t } = useI18n();
  const { settings } = useSettings();
  const { colors, spacing } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const padding = spacing.md;
  const sizes = tableSizes(screenWidth - 2 * padding);
  const { game, auctionLog } = table;
  const { view } = game;

  const seats = tableSeats({
    view,
    activePlayers: game.activePlayers,
    thinkingPlayer: game.thinkingPlayer,
    viewerCanAct: game.legalActions.length > 0,
    auctionLog,
  });
  const [bottom, right, top, left] = seats;
  const hand = useMemo(() => handOrder(view.hand), [view.hand]);
  const back = { backColor: settings.cardBack, backWidth: sizes.seatBackWidth };

  return (
    <View
      testID="table"
      style={[styles.table, { backgroundColor: colors.table, padding, gap: spacing.sm }]}
    >
      <TableText>{progressText(t, gameProgress(view))}</TableText>
      <View style={styles.centred}>
        {top !== undefined && <SeatPanel seat={top} width={sizes.sidePanelWidth * 1.4} {...back} />}
      </View>
      <View style={styles.middle}>
        {left !== undefined && <SeatPanel seat={left} width={sizes.sidePanelWidth} {...back} />}
        <View
          style={[
            styles.centre,
            { gap: spacing.sm, minWidth: sizes.trickCardWidth * TRICK_AREA_WIDTH },
          ]}
        >
          <TableText variant="label" testID="table-centre">
            {centreText(t, tableCentre(view))}
          </TableText>
          <TrickArea cards={trickCards(view)} cardWidth={sizes.trickCardWidth} />
        </View>
        {right !== undefined && <SeatPanel seat={right} width={sizes.sidePanelWidth} {...back} />}
      </View>
      {bottom !== undefined && <SeatPanel seat={bottom} horizontal {...back} />}
      <View style={styles.centred}>
        <HandRow cards={hand} sizes={sizes} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Physical sides: never mirrored, whatever the language (see above).
  table: { flex: 1, direction: "ltr" },
  centred: { alignItems: "center" },
  middle: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  centre: { flex: 1, alignItems: "center" },
});
