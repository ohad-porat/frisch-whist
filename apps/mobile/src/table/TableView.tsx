import {
  type Bid,
  type Card,
  FRISCH_CARD_COUNT,
  MAX_TRICKS,
  NO_TRUMP,
  type Player,
  type PlayerView,
  type Strain,
} from "@frisch-whist/engine";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { GestureDetector, useTapGesture } from "react-native-gesture-handler";
import { useReducedMotion } from "react-native-reanimated";

import { type Selection, keepSelection, playableCards, tapCard } from "../game/cardSelection";
import {
  type FrischChoice,
  NO_FRISCH_CHOICE,
  type ReceivedCards,
  frischInfo,
  keepFrischChoice,
  receivedCards,
  toggleFrischCard,
} from "../game/frischSelection";
import {
  type AuctionHistory,
  type GameProgress,
  type RoundBalance,
  type TableCentre,
  gameProgress,
  handOrder,
  sideOf,
  tableCentre,
  tableSeats,
  trickCards,
} from "../game/table";
import type { RoundRecord } from "../game/roundHistory";
import type { TableSnapshot } from "../game/tableFeed";
import { tableSizes } from "../game/tableSizes";
import { declarationsSoFar } from "../game/declarationPicker";
import { type Translate, useI18n } from "../i18n";
import { animationDurationFactor, useSettings } from "../settings";
import { useTheme } from "../theme";

import { BidPicker } from "./BidPicker";
import { DeclarationPanel } from "./DeclarationPanel";
import { GameOverPanel } from "./GameOverPanel";
import { RoundSummaryPanel } from "./RoundSummaryPanel";
import { Scoreboard } from "./Scoreboard";
import { SUIT_SYMBOLS, cardListText, shortBidText } from "./bidText";
import { FrischPanel } from "./FrischPanel";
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
      const trump = trumpText(t, centre.strain);
      return centre.balance === null
        ? trump
        : t("gameScreen.trumpAndBalance", { trump, balance: balanceText(t, centre.balance) });
    }
  }
}

function trumpText(t: Translate, strain: Strain): string {
  return strain === NO_TRUMP
    ? t("game.noTrump")
    : t("gameScreen.trump", { suit: SUIT_SYMBOLS[strain] });
}

function balanceText(t: Translate, balance: RoundBalance): string {
  return t(balance.type === "over" ? "gameScreen.over" : "gameScreen.under", { by: balance.by });
}

/** Such as "Round 3 · Trump ♠ · Over by 2", for the round summary. */
function roundTitle(t: Translate, record: RoundRecord): string {
  const total = record.declarations.reduce((sum, tricks) => sum + tricks, 0);
  const balance = { type: record.roundType, by: Math.abs(total - MAX_TRICKS) };
  return t("gameScreen.roundSummary.title", {
    round: record.round,
    details: t("gameScreen.trumpAndBalance", {
      trump: trumpText(t, record.contract.bid.strain),
      balance: balanceText(t, balance),
    }),
  });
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

/** The declarations so far, such as "Right 7 · Across 2 · total 9"; empty before any. */
function declarationsText(t: Translate, view: PlayerView): string {
  const entries = declarationsSoFar(view);
  if (entries.length === 0) {
    return "";
  }
  return t("gameScreen.declarationPanel.soFar", {
    entries: entries
      .map(
        ({ player, tricks }) =>
          `${t(SEAT_NAME_KEYS[sideOf(player, view.player)])} ${String(tricks)}`,
      )
      .join(" · "),
    total: entries.reduce((sum, entry) => sum + entry.tricks, 0),
  });
}

/** Translation keys for "received from", by the giver's side. */
const RECEIVED_FROM_KEYS = {
  right: "gameScreen.receivedFrom.right",
  top: "gameScreen.receivedFrom.across",
  left: "gameScreen.receivedFrom.left",
} as const;

/** "From the left: A♠ 7♥ 3♣", or empty when nothing was received. */
function receivedLine(
  t: Translate,
  received: ReceivedCards | null,
  viewer: Player,
  hand: readonly Card[],
): string {
  if (received === null) {
    return "";
  }
  const side = sideOf(received.from, viewer);
  // Cards always come from another player, never from the viewer's own seat.
  if (side === "bottom") {
    return "";
  }
  // In the hand's order, so the line reads like the hand below it.
  const inHandOrder = hand.filter((card) => received.cards.includes(card));
  return t(RECEIVED_FROM_KEYS[side], { cards: cardListText(inHandOrder) });
}

const NO_CARDS: ReadonlySet<Card> = new Set();
const NO_HAND: readonly Card[] = [];
const PRESSED_OPACITY = 0.7;

interface TableViewProps {
  readonly table: TableSnapshot;
  /** The human plays `card`. */
  readonly onPlay: (card: Card) => void;
  /** The human bids `bid` in the auction. */
  readonly onBid: (bid: Bid) => void;
  /** The human passes in the auction. */
  readonly onPass: () => void;
  /** The human passes these 3 cards in a frisch. */
  readonly onFrisch: (cards: readonly Card[]) => void;
  /** The human declares `tricks`. */
  readonly onDeclare: (tricks: number) => void;
  /** The table has shown animation `id`, or the human read round end `id`. */
  readonly onAnimationDone: (id: number) => void;
  /** After the game: start another, or go home. */
  readonly onNewGame: () => void;
  readonly onHome: () => void;
  /** Development (bots only): round summaries go on by themselves. */
  readonly autoContinue?: boolean;
}

/** How long a round summary stays when it goes on by itself, at normal speed. */
const AUTO_CONTINUE_MS = 2500;

/**
 * The game table (A-10 to A-15): the viewer at the bottom with their hand,
 * the other three players around, the trick and the trump in the middle.
 * When the human is to bid, choose frisch cards or declare, a picker takes
 * the middle row; so do the round summary and the end of the game. The
 * round line at the top opens the scoreboard.
 *
 * The table is laid out left to right in every language: "right" is the
 * player on the viewer's right, as at a real table, so the sides must not
 * flip in a right-to-left language. Text inside is centred.
 *
 * It also shows each event the feed holds (`table.animation`) and reports
 * when that is done, after the event's `animationDuration`. The human may
 * pick a card only when nothing is being shown.
 */
export function TableView({
  table,
  onPlay,
  onBid,
  onPass,
  onFrisch,
  onDeclare,
  onAnimationDone,
  onNewGame,
  onHome,
  autoContinue = false,
}: TableViewProps) {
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
  const { game, auctionLog, auctionHistory, animation, trick, deal, rounds, roundEnd } = table;
  const { view } = game;
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const lastRound = rounds.rounds.at(-1);

  // Bots only (development): the summary goes on by itself.
  useEffect(() => {
    if (!autoContinue || roundEnd === null || view.phase === "gameOver") {
      return undefined;
    }
    const timer = setTimeout(
      () => {
        onAnimationDone(roundEnd.id);
      },
      AUTO_CONTINUE_MS * animationDurationFactor(settings.animationSpeed),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [autoContinue, roundEnd, view.phase, settings.animationSpeed, onAnimationDone]);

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

  const canDeclare =
    view.phase === "declaration" && animation === null && game.legalActions.length > 0;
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

  // A frisch (A-13): up to 3 raised cards, kept until the human passes them.
  const canFrisch = view.phase === "frisch" && animation === null && game.legalActions.length > 0;
  const [frischPicked, setFrischPicked] = useState<FrischChoice>(NO_FRISCH_CHOICE);
  const frischChoice = canFrisch ? keepFrischChoice(frischPicked, hand) : NO_FRISCH_CHOICE;
  // Once passed, the engine keeps the choice; it stays raised while the others choose.
  const passedCards = view.phase === "frisch" ? view.selection : null;
  const raised = useMemo(
    () =>
      new Set<Card>(
        passedCards ?? (canFrisch ? frischChoice : selection === null ? [] : [selection]),
      ),
    [passedCards, canFrisch, frischChoice, selection],
  );
  const received = useMemo(() => receivedCards(view), [view]);
  const receivedSet = useMemo(() => new Set<Card>(received?.cards ?? []), [received]);
  const disabled = useMemo(
    () => (canPlay ? new Set(hand.filter((card) => !playable.has(card))) : NO_CARDS),
    [canPlay, hand, playable],
  );

  const frisch = frischInfo(view);
  const receivedText = receivedLine(t, received, view.player, hand);

  const gestures = useHandGestures({
    cards: hand,
    sizes,
    draggable: playable,
    onTap: (card) => {
      if (canFrisch) {
        if (card !== null) {
          setFrischPicked(toggleFrischCard(frischChoice, card));
        }
        return;
      }
      if (card === null) {
        setChosen(null);
        return;
      }
      const result = tapCard(selection, card, playable);
      setChosen(result.selection);
      if (result.play !== null) {
        onPlay(result.play);
      }
    },
    onDragPlay: (card) => {
      setChosen(null);
      onPlay(card);
    },
  });
  // A tap anywhere else on the table puts the raised card back (in play only:
  // frisch cards are lowered one by one).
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
    paused: roundEnd !== null && view.phase !== "gameOver",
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
        <Pressable
          testID="open-scoreboard"
          accessibilityRole="button"
          accessibilityLabel={t("gameScreen.scoreboard.openLabel")}
          hitSlop={spacing.sm}
          onPress={() => {
            setScoreboardOpen(true);
          }}
          style={({ pressed }) => [
            styles.progress,
            { gap: spacing.sm, opacity: pressed ? PRESSED_OPACITY : 1 },
          ]}
        >
          <TableText>{progressText(t, gameProgress(view))}</TableText>
          <TableText
            style={[
              styles.scoresChip,
              { borderColor: colors.onTable, paddingHorizontal: spacing.sm },
            ]}
          >
            {t("gameScreen.scoreboard.open")}
          </TableText>
        </Pressable>
        <View style={styles.centred}>
          {top !== undefined && (
            <SeatPanel seat={top} width={sizes.sidePanelWidth * 1.4} {...back} />
          )}
        </View>
        {view.phase === "gameOver" ? (
          <View style={styles.pickerRow}>
            <GameOverPanel
              viewer={view.player}
              scores={view.scores}
              winners={view.winners}
              onScoreboard={() => {
                setScoreboardOpen(true);
              }}
              onNewGame={onNewGame}
              onHome={onHome}
            />
          </View>
        ) : roundEnd !== null && lastRound !== undefined ? (
          // The game waits here until the human goes on.
          <View style={styles.pickerRow}>
            <RoundSummaryPanel
              record={lastRound}
              viewer={view.player}
              scores={view.scores}
              title={roundTitle(t, lastRound)}
              onContinue={() => {
                onAnimationDone(roundEnd.id);
              }}
            />
          </View>
        ) : canBid ? (
          // The picker takes the middle row while the human bids: a small
          // phone has no room for both, and its history line already shows
          // every call the side panels would.
          <View style={styles.pickerRow}>
            <BidPicker
              // A fresh choice on every turn: the legal bids have changed.
              key={auctionHistory.length}
              legal={game.legalActions}
              history={historyText(t, auctionHistory, view.player)}
              received={receivedText}
              onBid={onBid}
              onPass={onPass}
            />
          </View>
        ) : canDeclare ? (
          <View style={styles.pickerRow}>
            <DeclarationPanel
              view={view}
              legal={game.legalActions}
              trump={centreText(t, tableCentre(view), view.player)}
              soFar={declarationsText(t, view)}
              onDeclare={onDeclare}
            />
          </View>
        ) : canFrisch && frisch !== null ? (
          // Like the bid picker; the cards are chosen in the hand below.
          <View style={styles.pickerRow}>
            <FrischPanel
              frisch={frisch}
              chosen={frischChoice.length}
              onConfirm={() => {
                if (frischChoice.length === FRISCH_CARD_COUNT) {
                  onFrisch(frischChoice);
                  setFrischPicked(NO_FRISCH_CHOICE);
                }
              }}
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
                {passedCards === null
                  ? centreText(t, tableCentre(view), view.player)
                  : t("gameScreen.frischPanel.waiting")}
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
            // The next deal's cards are already in the view; they come in
            // with its animation, once the human leaves the summary.
            cards={roundEnd === null ? hand : NO_HAND}
            sizes={sizes}
            gestures={gestures}
            disabled={disabled}
            raised={raised}
            received={receivedSet}
            deal={deal}
            timings={timings}
          />
        </View>
        <Scoreboard
          visible={scoreboardOpen}
          rounds={rounds.rounds}
          viewer={view.player}
          scores={view.scores}
          onClose={() => {
            setScoreboardOpen(false);
          }}
        />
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
  progress: { flexDirection: "row", alignSelf: "center", alignItems: "center" },
  scoresChip: { borderWidth: 1, borderRadius: 999, overflow: "hidden" },
});
