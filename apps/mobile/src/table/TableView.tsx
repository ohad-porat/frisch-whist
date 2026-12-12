import { type Card, NO_TRUMP, Suit } from "@frisch-whist/engine";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { GestureDetector, useTapGesture } from "react-native-gesture-handler";
import { useReducedMotion } from "react-native-reanimated";

import { type Selection, keepSelection, playableCards } from "../game/cardSelection";
import {
  type GameProgress,
  type TableCentre,
  gameProgress,
  handOrder,
  sideOf,
  tableCentre,
  tableSeats,
  trickCards,
} from "../game/table";
import type { TableSnapshot } from "../game/tableFeed";
import { tableSizes } from "../game/tableSizes";
import { type Translate, useI18n } from "../i18n";
import { animationDurationFactor, useSettings } from "../settings";
import { useTheme } from "../theme";

import { HandRow, useHandGestures } from "./HandRow";
import { SeatPanel } from "./SeatPanel";
import { TableText } from "./TableText";
import { TRICK_AREA_WIDTH, TrickArea } from "./TrickArea";
import { animationDuration, tableTimings } from "./tableTimings";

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

const NO_CARDS: ReadonlySet<Card> = new Set();

interface TableViewProps {
  readonly table: TableSnapshot;
  /** The human plays `card`. */
  readonly onPlay: (card: Card) => void;
  /** The table has shown animation `id`. */
  readonly onAnimationDone: (id: number) => void;
}

/**
 * The game table (A-10, A-11): the viewer at the bottom with their hand, the
 * other three players around, the trick and the trump in the middle.
 *
 * The table is laid out left to right in every language: "right" is the
 * player on the viewer's right, as at a real table, so the sides must not
 * flip in a right-to-left language. Text inside is centred.
 *
 * It also shows each event the feed holds (`table.animation`) and reports
 * when that is done, after the event's `animationDuration`. The human may
 * pick a card only when nothing is being shown.
 */
export function TableView({ table, onPlay, onAnimationDone }: TableViewProps) {
  const { t } = useI18n();
  const { settings } = useSettings();
  const { colors, spacing } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const padding = spacing.md;
  const sizes = tableSizes(screenWidth - 2 * padding);
  const timings = useMemo(
    () => tableTimings(animationDurationFactor(settings.animationSpeed), reduceMotion),
    [settings.animationSpeed, reduceMotion],
  );
  const { game, auctionLog, animation, trick, deal } = table;
  const { view } = game;

  // Report each held event once its animation has run.
  useEffect(() => {
    if (animation === null) {
      return undefined;
    }
    const timer = setTimeout(
      () => {
        onAnimationDone(animation.id);
      },
      animationDuration(animation.event, timings),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [animation, timings, onAnimationDone]);

  const canPlay = view.phase === "play" && animation === null && game.legalActions.length > 0;
  const playable = useMemo(
    () => (canPlay ? playableCards(game.legalActions) : NO_CARDS),
    [canPlay, game.legalActions],
  );
  const [chosen, setChosen] = useState<Selection>(null);
  // A choice that can no longer be played (the turn passed) is dropped.
  const selection = keepSelection(chosen, playable);

  const hand = useMemo(() => handOrder(view.hand), [view.hand]);
  const gestures = useHandGestures({
    cards: hand,
    sizes,
    playable,
    selection,
    onSelect: setChosen,
    onPlay,
  });
  // A tap anywhere else on the table puts the raised card back.
  const clearTap = useTapGesture({
    runOnJS: true,
    requireToFail: [gestures.tap, gestures.pan],
    onActivate: () => {
      setChosen(null);
    },
  });

  const seats = tableSeats({
    view,
    activePlayers: game.activePlayers,
    thinkingPlayer: game.thinkingPlayer,
    viewerCanAct: game.legalActions.length > 0,
    auctionLog,
  });
  const [bottom, right, top, left] = seats;
  const back = { backColor: settings.cardBack, backWidth: sizes.seatBackWidth };
  const flying = animation?.event.type === "cardPlayed" ? animation.event.card : null;
  const collectTo =
    animation?.event.type === "trickWon" ? sideOf(animation.event.player, view.player) : null;

  return (
    <GestureDetector gesture={clearTap}>
      <View
        testID="table"
        style={[styles.table, { backgroundColor: colors.table, padding, gap: spacing.sm }]}
      >
        <TableText>{progressText(t, gameProgress(view))}</TableText>
        <View style={styles.centred}>
          {top !== undefined && (
            <SeatPanel seat={top} width={sizes.sidePanelWidth * 1.4} {...back} />
          )}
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
            <TrickArea
              cards={trickCards(trick, view.player)}
              cardWidth={sizes.trickCardWidth}
              flying={flying}
              collectTo={collectTo}
              timings={timings}
            />
          </View>
          {right !== undefined && <SeatPanel seat={right} width={sizes.sidePanelWidth} {...back} />}
        </View>
        {bottom !== undefined && <SeatPanel seat={bottom} horizontal {...back} />}
        <View style={styles.centred}>
          <HandRow
            cards={hand}
            sizes={sizes}
            gestures={gestures}
            playable={playable}
            showPlayable={canPlay}
            selection={selection}
            deal={deal}
            timings={timings}
          />
        </View>
      </View>
    </GestureDetector>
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
