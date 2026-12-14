import type { Card } from "@frisch-whist/engine";
import { StyleSheet, View } from "react-native";
import {
  type PanGesture,
  type TapGesture,
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, {
  FadeInUp,
  Keyframe,
  LinearTransition,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { CARD_ASPECT_RATIO, type CardState, PlayingCard } from "../cards";
import { cardName, useI18n } from "../i18n";
import { cardIndexAt } from "../game/cardSelection";
import type { TableSide } from "../game/table";
import { type TableSizes, handWidth } from "../game/tableSizes";

import { TABLE_EASING } from "./motion";
import type { TableTimings } from "./tableTimings";

/** How far a chosen card rises, as a share of the card height. */
const RAISE = 0.18;
/** How far up a card must be dragged to play it, as a share of the card height. */
const DRAG_TO_PLAY = 0.35;

interface HandGestureInput {
  readonly cards: readonly Card[];
  readonly sizes: TableSizes;
  /** A tap on `card`, or on the row beside every card (null). */
  readonly onTap: (card: Card | null) => void;
  /** The cards that may be dragged up to play them; empty outside card play. */
  readonly draggable: ReadonlySet<Card>;
  readonly onDragPlay: (card: Card) => void;
}

export interface HandGestures {
  readonly tap: TapGesture;
  readonly pan: PanGesture;
  /** Index of the card being dragged, or -1. */
  readonly dragIndex: SharedValue<number>;
  readonly dragY: SharedValue<number>;
}

/**
 * The hand's gestures (A-11): one tap and one drag over the whole row, the
 * card found from where the touch starts (`cardIndexAt`). What a tap means
 * depends on the phase, so it is only reported (`onTap`): the table raises
 * or plays a card in play (A-11), and raises or lowers one in a frisch
 * (A-13). Dragging a draggable card up past `DRAG_TO_PLAY` plays it at once;
 * a shorter drag puts it back. They run on the JS thread: they only change
 * React state and two shared values, which is quick enough for a drag of
 * one card.
 */
export function useHandGestures(input: HandGestureInput): HandGestures {
  const { cards, sizes, onTap, draggable, onDragPlay } = input;
  const cardHeight = sizes.handCardWidth * CARD_ASPECT_RATIO;
  const dragIndex = useSharedValue(-1);
  const dragY = useSharedValue(0);

  const indexAt = (x: number): number | null =>
    cardIndexAt(x, cards.length, sizes.handStep, sizes.handCardWidth);

  const tap = useTapGesture({
    // Lets component tests tap a card (A-17).
    testID: "hand-tap",
    runOnJS: true,
    onActivate: (event) => {
      const index = indexAt(event.x);
      onTap((index === null ? undefined : cards[index]) ?? null);
    },
  });

  const pan = usePanGesture({
    runOnJS: true,
    // Only an upward drag starts it; a sideways one fails, leaving the tap.
    activeOffsetY: [-12, 1000],
    failOffsetX: [-24, 24],
    onActivate: (event) => {
      const index = indexAt(event.x - event.translationX);
      const card = index === null ? undefined : cards[index];
      dragIndex.set(index !== null && card !== undefined && draggable.has(card) ? index : -1);
    },
    onUpdate: (event) => {
      if (dragIndex.get() >= 0) {
        dragY.set(Math.min(0, event.translationY));
      }
    },
    onDeactivate: (event) => {
      const card = cards[dragIndex.get()];
      if (
        !event.canceled &&
        card !== undefined &&
        event.translationY < -cardHeight * DRAG_TO_PLAY
      ) {
        dragIndex.set(-1);
        dragY.set(0);
        onDragPlay(card);
        return;
      }
      dragY.set(withTiming(0, { duration: 150 }));
    },
  });

  return { tap, pan, dragIndex, dragY };
}

interface HandRowProps {
  readonly cards: readonly Card[];
  readonly sizes: TableSizes;
  readonly gestures: HandGestures;
  /** The cards to grey out: those the human may not play, on their turn to play. */
  readonly disabled: ReadonlySet<Card>;
  /** The cards a tap acts on now: playable ones in play, all of them in a frisch. */
  readonly tappable: ReadonlySet<Card>;
  /**
   * A screen reader activates `card` (A-18): a double tap with VoiceOver or
   * TalkBack, which plays the card at once, or picks it in a frisch.
   */
  readonly onActivate: (card: Card) => void;
  /** What activating a card does now, read after its name; null when nothing. */
  readonly activateHint: string | null;
  /** The chosen cards, raised: one to play, or up to 3 in a frisch. */
  readonly raised: ReadonlySet<Card>;
  /** Cards marked as just received in a frisch (A-13). */
  readonly received: ReadonlySet<Card>;
  /** Changes with every deal, so a new deal's cards come in again. */
  readonly deal: number;
  /** In a frisch (A-20): the raised cards leave towards this side. */
  readonly passTo: TableSide | null;
  /** While a frisch's cards change hands: new cards come from this side. */
  readonly receiveFrom: TableSide | null;
  readonly timings: TableTimings;
}

/**
 * The viewer's hand (A-10, A-11, A-13): overlapping cards in one row, each
 * showing at least its corner. Chosen cards are raised; when the human is to
 * play, the cards they may not play are greyed out; cards just received in a
 * frisch are marked. Cards come in one by one on a deal and close up when
 * one leaves. In a frisch, the passed cards fly off towards their receiver
 * and the received ones come in from their giver (A-20).
 */
export function HandRow(props: HandRowProps) {
  const { cards, sizes, gestures, disabled, tappable, raised, received, deal, timings } = props;
  const { onActivate, activateHint } = props;
  const { passTo, receiveFrom } = props;
  const { handCardWidth, handStep } = sizes;
  const cardHeight = handCardWidth * CARD_ASPECT_RATIO;
  const raise = Math.round(cardHeight * RAISE);
  const gesture = useExclusiveGestures(gestures.pan, gestures.tap);

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        testID="hand"
        style={{ width: handWidth(sizes, cards.length), height: cardHeight + raise }}
      >
        {cards.map((card, index) => {
          let state: CardState = "normal";
          if (raised.has(card)) {
            state = "selected";
          } else if (disabled.has(card)) {
            state = "disabled";
          }
          return (
            <HandCard
              key={`${String(deal)}-${String(card)}`}
              card={card}
              index={index}
              left={index * handStep}
              top={raised.has(card) ? 0 : raise}
              width={handCardWidth}
              state={state}
              marked={received.has(card)}
              gestures={gestures}
              timings={timings}
              leaveTo={raised.has(card) ? passTo : null}
              arriveFrom={receiveFrom}
            />
          );
        })}
        {cards.map((card, index) => (
          <CardTarget
            key={`target-${String(card)}`}
            card={card}
            left={index * handStep}
            width={index === cards.length - 1 ? handCardWidth : handStep}
            height={cardHeight + raise}
            enabled={tappable.has(card)}
            selected={raised.has(card)}
            hint={activateHint}
            onActivate={onActivate}
          />
        ))}
      </Animated.View>
    </GestureDetector>
  );
}

const ACTIVATE = [{ name: "activate" }] as const;

/**
 * The card as screen readers and end-to-end tests meet it: an invisible
 * strip over the part of `card` that shows (cards overlap, so a card's
 * centre may lie under the next one). The card drawn under it is hidden
 * from screen readers, so each card is read once: its name, whether it may
 * be used now, whether it is raised. Activating it (a double tap with a
 * screen reader on) calls `onActivate`; touches pass through to the row's
 * gestures. Its test id and disabled state let an end-to-end test (A-17)
 * tap a card once a tap on it does something.
 */
function CardTarget({
  card,
  left,
  width,
  height,
  enabled,
  selected,
  hint,
  onActivate,
}: {
  readonly card: Card;
  readonly left: number;
  readonly width: number;
  readonly height: number;
  readonly enabled: boolean;
  readonly selected: boolean;
  readonly hint: string | null;
  readonly onActivate: (card: Card) => void;
}) {
  const { t } = useI18n();
  return (
    <View
      testID={`hand-tap-${String(card)}`}
      accessible
      accessibilityRole="button"
      accessibilityLabel={cardName(t, card)}
      {...(enabled && hint !== null && { accessibilityHint: hint })}
      accessibilityState={{ disabled: !enabled, selected }}
      accessibilityActions={ACTIVATE}
      onAccessibilityAction={(event) => {
        if (enabled && event.nativeEvent.actionName === "activate") {
          onActivate(card);
        }
      }}
      pointerEvents="none"
      style={[styles.cardTarget, { left, width, height }]}
    />
  );
}

interface HandCardProps {
  readonly card: Card;
  readonly index: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly state: CardState;
  readonly marked: boolean;
  readonly gestures: HandGestures;
  readonly timings: TableTimings;
  /** Where the card goes if it leaves the hand now, if anywhere special. */
  readonly leaveTo: TableSide | null;
  /** Where the card comes from if it joins the hand now (a frisch). */
  readonly arriveFrom: TableSide | null;
}

/** How far a frisch card travels between the hand and a side, in card widths. */
const FRISCH_TRAVEL: Readonly<Record<TableSide, { readonly x: number; readonly y: number }>> = {
  left: { x: -3, y: -3 },
  right: { x: 3, y: -3 },
  top: { x: 0, y: -6 },
  bottom: { x: 0, y: 0 },
};

/** A card moving between the hand and `side`: `away` leaves, else arrives. */
function frischMotion(side: TableSide, width: number, durationMs: number, away: boolean) {
  const far = {
    opacity: 0,
    transform: [
      { translateX: FRISCH_TRAVEL[side].x * width },
      { translateY: FRISCH_TRAVEL[side].y * width },
    ],
  };
  const near = { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }] };
  return new Keyframe({
    0: away ? near : far,
    100: { ...(away ? far : near), easing: TABLE_EASING },
  }).duration(durationMs);
}

function HandCard({
  card,
  index,
  left,
  top,
  width,
  state,
  marked,
  gestures,
  timings,
  leaveTo,
  arriveFrom,
}: HandCardProps) {
  const { dragIndex, dragY } = gestures;
  const dragStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: dragIndex.get() === index ? dragY.get() : 0 }],
  }));
  // Under reduced motion (zero durations) cards neither come in nor slide.
  const frischMs = timings.frischMs;
  const animations = {
    ...(timings.dealCardMs > 0 && {
      entering:
        arriveFrom === null
          ? FadeInUp.duration(timings.dealCardMs).delay(index * timings.dealStaggerMs)
          : frischMotion(arriveFrom, width, frischMs, false),
    }),
    ...(frischMs > 0 &&
      leaveTo !== null && { exiting: frischMotion(leaveTo, width, frischMs, true) }),
    ...(timings.flightMs > 0 && {
      layout: LinearTransition.duration(timings.flightMs).easing(TABLE_EASING),
    }),
  };
  return (
    // Layout and deal animations on the outer view, the drag on the inner
    // one, so neither overwrites the other's transform.
    <Animated.View {...animations} style={[styles.card, { left, top }]}>
      <Animated.View style={dragStyle}>
        <PlayingCard
          card={card}
          width={width}
          state={state}
          marked={marked}
          markFadeMs={timings.fadeMs}
          testID={`hand-card-${String(card)}`}
          hiddenFromScreenReaders
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cardTarget: { position: "absolute", top: 0 },
  card: { position: "absolute" },
});
