import {
  type Bid,
  type Card,
  FRISCH_CARD_COUNT,
  MAX_TRICKS,
  NO_TRUMP,
  PLAYERS,
  type Player,
  type PlayerView,
  type Strain,
  giverTo,
  receiverFrom,
} from "@frisch-whist/engine";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import {
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
  useWindowDimensions,
} from "react-native";
import { GestureDetector, useTapGesture } from "react-native-gesture-handler";
import Animated, { FadeInDown, FadeOut, useReducedMotion } from "react-native-reanimated";

import { type Selection, keepSelection, playableCards, tapCard } from "../game/cardSelection";
import { useGameEffects } from "../effects";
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
  type RoundBalance,
  type TableCentre,
  handOrder,
  pendingRoundEnd,
  shownScores,
  sideOf,
  tableCentre,
  tableSeats,
  gameProgress,
  trickCards,
  turnHint,
} from "../game/table";
import type { RoundHistory, RoundRecord } from "../game/roundHistory";
import type { TableSnapshot } from "../game/tableFeed";
import { isCompactTable, tableSizes } from "../game/tableSizes";
import { type Translate, useI18n } from "../i18n";
import { animationDurationFactor, useSettings } from "../settings";
import { FirstGameTip, type TipId } from "../tips";
import { MaxFontScale, TABLE_MAX_FONT_SCALE, useTheme } from "../theme";

import { BidPicker } from "./BidPicker";
import { DeclarationPanel } from "./DeclarationPanel";
import { GameOverPanel } from "./GameOverPanel";
import { RoundSummaryPanel } from "./RoundSummaryPanel";
import { progressText } from "./progressText";
import { Scoreboard } from "./Scoreboard";
import { SUIT_SYMBOLS, cardListText, shortBidText } from "./bidText";
import { CompactTable } from "./density";
import { Felt } from "./Felt";
import { FrischPanel } from "./FrischPanel";
import { HandRow, useHandGestures } from "./HandRow";
import { useAnnouncements } from "./useAnnouncements";
import { NO_NAMES, type PlayerNames } from "../names/names";
import { PlayerNamesProvider } from "./PlayerNames";
import { SeatPanel } from "./SeatPanel";
import { tableName, tableNames } from "./seatText";
import { TableText } from "./TableText";
import { type FrischPass, FrischPassArea, TRICK_AREA_WIDTH, TrickArea } from "./TrickArea";
import { TABLE_EASING } from "./motion";
import { type TableTimings, animationDuration, tableTimings } from "./tableTimings";

function centreText(t: Translate, centre: TableCentre, viewer: Player, names: PlayerNames): string {
  switch (centre.kind) {
    case "auction":
      return centre.highest === null
        ? t("gameScreen.auctionMinimum", { tricks: centre.minimum })
        : t("gameScreen.auctionHighest", {
            bid: shortBidText(t, centre.highest.bid),
            player: tableName(
              t,
              sideOf(centre.highest.player, viewer),
              centre.highest.player,
              names,
            ),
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

/** Such as "Trump ♠ · Over by 2", from a round's contract and declarations. */
function contractText(
  t: Translate,
  strain: Strain,
  roundType: RoundBalance["type"] | null,
  declarations: readonly (number | null)[],
): string {
  const trump = trumpText(t, strain);
  if (roundType === null) {
    return trump;
  }
  const total = declarations.reduce<number>((sum, tricks) => sum + (tricks ?? 0), 0);
  const balance = { type: roundType, by: Math.abs(total - MAX_TRICKS) };
  return t("gameScreen.trumpAndBalance", { trump, balance: balanceText(t, balance) });
}

/** The round in progress, while its last trick is still shown (A-20). */
function currentRoundText(t: Translate, current: RoundHistory["current"]): string {
  return current.contract === null
    ? ""
    : contractText(t, current.contract.bid.strain, current.roundType, current.declarations);
}

/** Such as "Round 3 · Trump ♠ · Over by 2", for the round summary. */
function roundTitle(t: Translate, record: RoundRecord): string {
  return t("gameScreen.roundSummary.title", {
    round: record.round,
    details: contractText(t, record.contract.bid.strain, record.roundType, record.declarations),
  });
}

/**
 * The bid the human has to beat, such as "To beat: 9♣ from Dana", or the
 * minimum before anyone has bid (A-26).
 */
function toBeatText(t: Translate, centre: TableCentre, viewer: Player, names: PlayerNames): string {
  if (centre.kind !== "auction") {
    return "";
  }
  if (centre.highest === null) {
    return t("gameScreen.auctionMinimum", { tricks: centre.minimum });
  }
  const { player, bid } = centre.highest;
  return t("gameScreen.bidPicker.toBeat", {
    bid: shortBidText(t, bid),
    player: tableName(t, sideOf(player, viewer), player, names),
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

/** How every other player's frisch cards cross the table (A-20). */
function frischPasses(view: PlayerView): readonly FrischPass[] {
  const last = view.frisches.at(-1);
  if (last === undefined) {
    return [];
  }
  return PLAYERS.filter((player) => player !== view.player).map((player) => ({
    from: sideOf(player, view.player),
    to: sideOf(receiverFrom(player, last.direction), view.player),
  }));
}

const NO_CARDS: ReadonlySet<Card> = new Set();
const NO_HAND: readonly Card[] = [];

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
  /** The players' names for this game (A-21); none shows each seat's place. */
  readonly names?: PlayerNames;
  /** Whether the scoreboard is open; the game screen's header opens it too. */
  readonly scoreboardOpen: boolean;
  /** The human opens or closes the scoreboard. */
  readonly onScoreboardOpenChange: (open: boolean) => void;
}

/**
 * About how much of the window the header and the system bars take: decides
 * the first frame's layout, before the table has been measured.
 */
const CHROME_HEIGHT = 130;

/** How long a round summary stays when it goes on by itself, at normal speed. */
const AUTO_CONTINUE_MS = 2500;

/**
 * The game table (A-10 to A-15): the viewer at the bottom with their hand,
 * the other three players around, the trick and the trump in the middle.
 * When the human is to bid, choose frisch cards or declare, a picker takes
 * the middle row; so do the round summary and the end of the game. The
 * round line and the scoreboard button are in the game screen's header.
 *
 * The table is laid out left to right in every language: "right" is the
 * player on the viewer's right, as at a real table, so the sides must not
 * flip in a right-to-left language. Text inside is centred.
 *
 * On a short screen (`isCompactTable`) everything is closer together, and
 * the player across gets a low bar.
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
  names: givenNames = NO_NAMES,
  scoreboardOpen,
  onScoreboardOpenChange,
}: TableViewProps) {
  const { t } = useI18n();
  const { settings } = useSettings();
  const { colors, spacing } = useTheme();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [measuredHeight, setMeasuredHeight] = useState<number | null>(null);
  const compact = isCompactTable(measuredHeight ?? screenHeight - CHROME_HEIGHT);
  const reduceMotion = useReducedMotion();
  const padding = spacing.md;
  const sizes = tableSizes(screenWidth - 2 * padding);
  const timings = useMemo(
    () => tableTimings(animationDurationFactor(settings.animationSpeed), reduceMotion),
    [settings.animationSpeed, reduceMotion],
  );
  const { game, auctionLog, auctionHistory, animation, trick, deal, rounds, roundEnd } = table;
  const { view } = game;
  // Unnamed opponents are numbered (A-25a); every text below uses these names.
  const names = useMemo(() => tableNames(t, givenNames, view.player), [t, givenNames, view.player]);
  const lastRound = rounds.rounds.at(-1);
  // The round is over once its end is among the events (A-20): its last card
  // and trick are still shown, but the view has moved on to the next deal.
  const ending = pendingRoundEnd(game.pendingEvents);
  const roundOver = ending !== null && view.phase !== "gameOver";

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
  // The view is already in the next auction while the summary of the last round shows.
  const canBid =
    view.phase === "auction" &&
    animation === null &&
    roundEnd === null &&
    game.legalActions.length > 0;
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
  const tappable = useMemo(
    () => (canPlay ? playable : canFrisch ? new Set(hand) : NO_CARDS),
    [canPlay, playable, canFrisch, hand],
  );
  const received = useMemo(() => receivedCards(view), [view]);
  const receivedSet = useMemo(() => new Set<Card>(received?.cards ?? []), [received]);
  const disabled = useMemo(
    () => (canPlay ? new Set(hand.filter((card) => !playable.has(card))) : NO_CARDS),
    [canPlay, hand, playable],
  );

  const frisch = frischInfo(view);
  const receivedText = receivedLine(t, received, view.player, hand);
  // The frisch's cards changing hands (A-20): the viewer's raised cards leave
  // towards their receiver, the received ones come in from their giver.
  const passTo =
    frisch === null ? null : sideOf(receiverFrom(view.player, frisch.direction), view.player);
  const lastFrisch = view.frisches.at(-1);
  const passing = animation?.event.type === "frischCompleted";
  const receiveFrom =
    passing && lastFrisch !== undefined
      ? sideOf(giverTo(view.player, lastFrisch.direction), view.player)
      : null;

  // A screen reader's double tap on a card (A-18): plays it at once, or picks
  // it in a frisch. A first tap only moves VoiceOver's focus, so the
  // raise-then-play of a finger's taps would need three.
  const activateCard = (card: Card) => {
    if (canFrisch) {
      setFrischPicked(toggleFrischCard(frischChoice, card));
    } else if (playable.has(card)) {
      setChosen(null);
      onPlay(card);
    }
  };
  const activateHint = canFrisch
    ? t("gameScreen.cardHint.frisch")
    : canPlay
      ? t("gameScreen.cardHint.play")
      : null;
  const yourTurn = game.legalActions.length > 0 && animation === null && roundEnd === null;
  useAnnouncements(table.shown, view.player, names, yourTurn);
  useGameEffects(table, yourTurn, timings.trickPauseMs);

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
    paused: roundOver,
    scores: shownScores(view.scores, ending, roundEnd !== null),
  });
  const [bottom, right, top, left] = seats;
  // Shared by every seat panel.
  const back = {
    backColor: settings.cardBack,
    backWidth: sizes.seatBackWidth,
    fadeMs: timings.fadeMs,
  };
  const centre = tableCentre(view);
  // The summaries name every player with their score, so they have the table to themselves.
  const seatsHidden = view.phase === "gameOver" || roundEnd !== null;
  // The stage a first-game tip explains (R-05): what the human is to do now.
  const tip: TipId | null = canBid
    ? "auction"
    : canFrisch
      ? "frisch"
      : canDeclare
        ? "declaration"
        : canPlay
          ? "play"
          : roundEnd !== null && view.phase !== "gameOver" && !autoContinue
            ? "summary"
            : null;
  // Before play the opponents sit in a row at the top (A-26). While a
  // frisch's cards change hands they are back around the table, so it shows
  // who passes to whom; the view is already in the next auction by then.
  const opponentsInRow =
    (view.phase === "auction" || view.phase === "frisch" || view.phase === "declaration") &&
    !passing &&
    !roundOver &&
    roundEnd === null;
  const flying = animation?.event.type === "cardPlayed" ? animation.event.card : null;
  const collectTo =
    animation?.event.type === "trickWon" ? sideOf(animation.event.player, view.player) : null;

  return (
    // The table's space is fixed: text grows with the device's text size,
    // up to a cap (A-18).
    <MaxFontScale max={TABLE_MAX_FONT_SCALE}>
      <CompactTable compact={compact}>
        <PlayerNamesProvider names={names}>
          <GestureDetector gesture={clearTap}>
            <View
              testID="table"
              onLayout={(event) => {
                setMeasuredHeight(event.nativeEvent.layout.height);
              }}
              style={[
                styles.table,
                {
                  backgroundColor: colors.table,
                  paddingHorizontal: padding,
                  paddingVertical: compact ? spacing.sm + spacing.xs : padding,
                  gap: spacing.sm,
                },
              ]}
            >
              <Felt />
              {seatsHidden ? null : opponentsInRow ? (
                // The three opponents in their places around the table from
                // left to right, leaving the middle for the picker or sheet.
                <View style={[styles.opponentsRow, { gap: spacing.sm }]}>
                  {[left, top, right].map(
                    (seat) =>
                      seat !== undefined && (
                        <View key={seat.side} style={styles.rowSeat}>
                          <SeatPanel seat={seat} inRow {...back} />
                        </View>
                      ),
                  )}
                </View>
              ) : (
                <View style={styles.centred}>
                  {top !== undefined && (
                    <SeatPanel
                      seat={top}
                      width={sizes.sidePanelWidth}
                      horizontal={compact}
                      {...back}
                    />
                  )}
                </View>
              )}
              {view.phase === "gameOver" ? (
                <MiddleRow key="gameOver" timings={timings}>
                  <GameOverPanel
                    viewer={view.player}
                    scores={view.scores}
                    winners={view.winners}
                    onScoreboard={() => {
                      onScoreboardOpenChange(true);
                    }}
                    onNewGame={onNewGame}
                    onHome={onHome}
                  />
                </MiddleRow>
              ) : roundEnd !== null && lastRound !== undefined ? (
                // The game waits here until the human goes on.
                <MiddleRow key="roundSummary" timings={timings}>
                  <RoundSummaryPanel
                    record={lastRound}
                    viewer={view.player}
                    scores={view.scores}
                    title={roundTitle(t, lastRound)}
                    fadeMs={timings.fadeMs}
                    rowStaggerMs={timings.rowStaggerMs}
                    onContinue={() => {
                      onAnimationDone(roundEnd.id);
                    }}
                  />
                </MiddleRow>
              ) : canFrisch && frisch !== null ? (
                // Like the bid picker; the cards are chosen in the hand below.
                <MiddleRow key="frisch" timings={timings}>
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
                </MiddleRow>
              ) : opponentsInRow ? (
                // The same row whoever acts, so the table does not jump on
                // the human's turns; the sheet below says what to beat or the
                // trump.
                <MiddleRow key="bidding" timings={timings} style={styles.auctionMiddle}>
                  {canBid || canDeclare ? null : centre.kind === "trump" ? (
                    <TrumpCentre centre={centre} />
                  ) : (
                    <TableText variant="label" testID="table-centre">
                      {centreText(t, centre, view.player, names)}
                    </TableText>
                  )}
                </MiddleRow>
              ) : (
                <MiddleRow key="table" timings={timings} style={styles.middle}>
                  {left !== undefined && (
                    <SeatPanel seat={left} width={sizes.sidePanelWidth} {...back} />
                  )}
                  <View
                    style={[
                      styles.centre,
                      { gap: spacing.sm, minWidth: sizes.trickCardWidth * TRICK_AREA_WIDTH },
                    ]}
                  >
                    {!roundOver && passedCards === null && centre.kind === "trump" ? (
                      <TrumpCentre centre={centre} />
                    ) : (
                      <TableText variant="label" testID="table-centre">
                        {roundOver
                          ? currentRoundText(t, rounds.current)
                          : passedCards === null
                            ? centreText(t, centre, view.player, names)
                            : t("gameScreen.frischPanel.waiting")}
                      </TableText>
                    )}
                    {passing ? (
                      <FrischPassArea
                        passes={frischPasses(view)}
                        cardWidth={sizes.trickCardWidth}
                        backColor={settings.cardBack}
                        timings={timings}
                      />
                    ) : (
                      <TrickArea
                        cards={trickCards(trick, view.player)}
                        cardWidth={sizes.trickCardWidth}
                        flying={flying}
                        collectTo={collectTo}
                        timings={timings}
                      />
                    )}
                  </View>
                  {right !== undefined && (
                    <SeatPanel seat={right} width={sizes.sidePanelWidth} {...back} />
                  )}
                </MiddleRow>
              )}
              {canBid ? (
                // The sheets stand in for the viewer's bar: they say it is their turn.
                <BidPicker
                  // A fresh choice on every turn: the legal bids have changed.
                  key={auctionHistory.length}
                  legal={game.legalActions}
                  toBeat={toBeatText(t, centre, view.player, names)}
                  received={receivedText}
                  onBid={onBid}
                  onPass={onPass}
                />
              ) : canDeclare ? (
                <DeclarationPanel
                  view={view}
                  legal={game.legalActions}
                  trump={centreText(t, centre, view.player, names)}
                  onDeclare={onDeclare}
                />
              ) : (
                bottom !== undefined &&
                !seatsHidden && (
                  <SeatPanel seat={bottom} horizontal turn={turnHint(view)} {...back} />
                )
              )}
              <View style={styles.centred}>
                <HandRow
                  // Every card of an ended round is played. The next deal's cards
                  // are already in the view; they come in with its animation, once
                  // the human leaves the summary.
                  cards={roundOver ? NO_HAND : hand}
                  sizes={sizes}
                  gestures={gestures}
                  disabled={disabled}
                  tappable={tappable}
                  onActivate={activateCard}
                  activateHint={activateHint}
                  raised={raised}
                  received={receivedSet}
                  deal={deal}
                  passTo={passTo}
                  receiveFrom={receiveFrom}
                  timings={timings}
                />
              </View>
            </View>
          </GestureDetector>
          {/* Outside the table, whose fixed left-to-right layout a modal would inherit. */}
          {/* One modal at a time: a tip waits while the scoreboard is open. */}
          <FirstGameTip tip={scoreboardOpen ? null : tip} />
          <Scoreboard
            visible={scoreboardOpen}
            rounds={rounds.rounds}
            viewer={view.player}
            scores={view.scores}
            progress={progressText(t, gameProgress(view, ending))}
            onClose={() => {
              onScoreboardOpenChange(false);
            }}
          />
        </PlayerNamesProvider>
      </CompactTable>
    </MaxFontScale>
  );
}

/**
 * The middle of the table once trump is set (A-25b): a chip with the trump,
 * and below it whether the round is Over or Under, once everyone declared.
 * Read as one sentence, the same as the line it replaces.
 */
function TrumpCentre({ centre }: { readonly centre: TrumpCentreInfo }) {
  const { t } = useI18n();
  const { colors, radius, spacing } = useTheme();
  const trump = trumpText(t, centre.strain);
  const balance = centre.balance === null ? null : balanceText(t, centre.balance);
  return (
    <View
      testID="table-centre"
      accessible
      accessibilityLabel={
        balance === null ? trump : t("gameScreen.trumpAndBalance", { trump, balance })
      }
      style={[styles.centred, { gap: spacing.xs }]}
    >
      <View
        style={{
          borderRadius: radius.pill,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.xs,
          backgroundColor: colors.tableChip,
        }}
      >
        <TableText variant="label">{trump}</TableText>
      </View>
      {balance !== null && <TableText muted>{balance}</TableText>}
    </View>
  );
}

type TrumpCentreInfo = Extract<TableCentre, { kind: "trump" }>;

interface MiddleRowProps {
  readonly timings: TableTimings;
  readonly style?: StyleProp<ViewStyle>;
  readonly children: ReactNode;
}

/**
 * The middle row's content (A-20): a picker, a summary or the trick between
 * the side seats. Keyed by what it shows, so a change fades the old content
 * out and the new one in, rising a little, instead of a jump.
 */
function MiddleRow({ timings, style, children }: MiddleRowProps) {
  const ms = timings.panelMs;
  return (
    <Animated.View
      {...(ms > 0 && {
        entering: FadeInDown.duration(ms).easing(TABLE_EASING),
        exiting: FadeOut.duration(ms / 2),
      })}
      style={style ?? styles.pickerRow}
    >
      {children}
    </Animated.View>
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
  opponentsRow: { flexDirection: "row" },
  rowSeat: { flex: 1 },
  auctionMiddle: { flex: 1, alignItems: "center", justifyContent: "center" },
});
