import { type Bid, type Card, NO_TRUMP, type Player } from "@frisch-whist/engine";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { GestureDetector, useTapGesture } from "react-native-gesture-handler";
import { useReducedMotion } from "react-native-reanimated";

import { type Selection, keepSelection, playableCards } from "../game/cardSelection";
import {
  type AuctionHistory,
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

import { BidPicker } from "./BidPicker";
import { SUIT_SYMBOLS, shortBidText } from "./bidText";
import { HandRow, useHandGestures } from "./HandRow";
import { SEAT_NAME_KEYS, SeatPanel } from "./SeatPanel";
import { TableText } from "./TableText";
import { TRICK_AREA_WIDTH, TrickArea } from "./TrickArea";
import { animationDuration, tableTimings } from "./tableTimings";

function progressText(t: Translate, progress: GameProgress): string {
  return progress.kind === "rounds"
    ? t("gameScreen.progress.rounds", { round: progress.round, rounds: progress.rounds })
    : t("gameScreen.progress.targetScore", { round: progress.round, target: progress.target });
}

function centreText(t: Translate, centre: TableCentre, viewer: Player): string {
  switch (centre.kind) {
    case "auction":
      return centre.highest === null
        ? t("gameScreen.auctionMinimum", { tricks: centre.minimum })
        : t("gameScreen.auctionHighest", {
            bid: shortBidText(t, centre.highest.bid),
            player: t(SEAT_NAME_KEYS[sideOf(centre.highest.player, viewer)]),
          });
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

/** The calls of the auction so far, such as "Right 5♣ · Across Pass". */
function historyText(t: Translate, history: AuctionHistory, viewer: Player): string {
  return history
    .map(({ player, call }) =>
      t("gameScreen.bidPicker.history", {
        player: t(SEAT_NAME_KEYS[sideOf(player, viewer)]),
        call: call.kind === "pass" ? t("gameScreen.pass") : shortBidText(t, call.bid),
      }),
    )
    .join(" · ");
}

const NO_CARDS: ReadonlySet<Card> = new Set();

interface TableViewProps {
  readonly table: TableSnapshot;
  /** The human plays `card`. */
  readonly onPlay: (card: Card) => void;
  /** The human bids `bid` in the auction. */
  readonly onBid: (bid: Bid) => void;
  /** The human passes in the auction. */
  readonly onPass: () => void;
  /** The table has shown animation `id`. */
  readonly onAnimationDone: (id: number) => void;
}

/**
 * The game table (A-10 to A-12): the viewer at the bottom with their hand,
 * the other three players around, the trick and the trump in the middle, and
 * the bid picker in place of the middle row when they are to bid.
 *
 * The table is laid out left to right in every language: "right" is the
 * player on the viewer's right, as at a real table, so the sides must not
 * flip in a right-to-left language. Text inside is centred.
 *
 * It also shows each event the feed holds (`table.animation`) and reports
 * when that is done, after the event's `animationDuration`. The human may
 * pick a card only when nothing is being shown.
 */
export function TableView({ table, onPlay, onBid, onPass, onAnimationDone }: TableViewProps) {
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
  const { game, auctionLog, auctionHistory, animation, trick, deal } = table;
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

  const canBid = view.phase === "auction" && animation === null && game.legalActions.length > 0;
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
        {canBid ? (
          // The picker takes the middle row while the human bids: a small
          // phone has no room for both, and its history line already shows
          // every call the side panels would.
          <View style={styles.pickerRow}>
            <BidPicker
              // A fresh choice on every turn: the legal bids have changed.
              key={auctionHistory.length}
              legal={game.legalActions}
              history={historyText(t, auctionHistory, view.player)}
              onBid={onBid}
              onPass={onPass}
            />
          </View>
        ) : (
          <View style={styles.middle}>
            {left !== undefined && <SeatPanel seat={left} width={sizes.sidePanelWidth} {...back} />}
            <View
              style={[
                styles.centre,
                { gap: spacing.sm, minWidth: sizes.trickCardWidth * TRICK_AREA_WIDTH },
              ]}
            >
              <TableText variant="label" testID="table-centre">
                {centreText(t, tableCentre(view), view.player)}
              </TableText>
              <TrickArea
                cards={trickCards(trick, view.player)}
                cardWidth={sizes.trickCardWidth}
                flying={flying}
                collectTo={collectTo}
                timings={timings}
              />
            </View>
            {right !== undefined && (
              <SeatPanel seat={right} width={sizes.sidePanelWidth} {...back} />
            )}
          </View>
        )}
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
  pickerRow: { flex: 1, justifyContent: "center" },
});
