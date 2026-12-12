import type { Card } from "@frisch-whist/engine";
import { StyleSheet } from "react-native";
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
  LinearTransition,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { CARD_ASPECT_RATIO, type CardState, PlayingCard } from "../cards";
import { type Selection, cardIndexAt, tapCard } from "../game/cardSelection";
import { type TableSizes, handWidth } from "../game/tableSizes";

import type { TableTimings } from "./tableTimings";

/** How far the chosen card rises, as a share of the card height. */
const RAISE = 0.18;
/** How far up a card must be dragged to play it, as a share of the card height. */
const DRAG_TO_PLAY = 0.35;

interface HandGestureInput {
  readonly cards: readonly Card[];
  readonly sizes: TableSizes;
  readonly playable: ReadonlySet<Card>;
  readonly selection: Selection;
  readonly onSelect: (selection: Selection) => void;
  readonly onPlay: (card: Card) => void;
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
 * card found from where the touch starts (`cardIndexAt`). A tap goes through
 * `tapCard`: the first raises a card, the second plays it. Dragging a
 * playable card up past `DRAG_TO_PLAY` plays it at once; a shorter drag
 * puts it back. They run on the JS thread: they only change React state and
 * two shared values, which is quick enough for a drag of one card.
 */
export function useHandGestures(input: HandGestureInput): HandGestures {
  const { cards, sizes, playable, selection, onSelect, onPlay } = input;
  const cardHeight = sizes.handCardWidth * CARD_ASPECT_RATIO;
  const dragIndex = useSharedValue(-1);
  const dragY = useSharedValue(0);

  const indexAt = (x: number): number | null =>
    cardIndexAt(x, cards.length, sizes.handStep, sizes.handCardWidth);

  const tap = useTapGesture({
    runOnJS: true,
    onActivate: (event) => {
      const index = indexAt(event.x);
      const card = index === null ? undefined : cards[index];
      if (card === undefined) {
        onSelect(null);
        return;
      }
      const result = tapCard(selection, card, playable);
      if (result.play !== null) {
        onPlay(result.play);
      }
      onSelect(result.selection);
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
      dragIndex.set(index !== null && card !== undefined && playable.has(card) ? index : -1);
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
        onSelect(null);
        onPlay(card);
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
  readonly playable: ReadonlySet<Card>;
  /** Whether to grey out the unplayable cards: only when the human is to play. */
  readonly showPlayable: boolean;
  readonly selection: Selection;
  /** Changes with every deal, so a new deal's cards come in again. */
  readonly deal: number;
  readonly timings: TableTimings;
}

/**
 * The viewer's hand (A-10, A-11): overlapping cards in one row, each showing
 * at least its corner. When the human is to play, the cards they may not
 * play are greyed out and the chosen card is raised. Cards come in one by
 * one on a deal and close up when one is played.
 */
export function HandRow(props: HandRowProps) {
  const { cards, sizes, gestures, playable, showPlayable, selection, deal, timings } = props;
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
          if (card === selection) {
            state = "selected";
          } else if (showPlayable && !playable.has(card)) {
            state = "disabled";
          }
          return (
            <HandCard
              key={`${String(deal)}-${String(card)}`}
              card={card}
              index={index}
              left={index * handStep}
              top={card === selection ? 0 : raise}
              width={handCardWidth}
              state={state}
              gestures={gestures}
              timings={timings}
            />
          );
        })}
      </Animated.View>
    </GestureDetector>
  );
}

interface HandCardProps {
  readonly card: Card;
  readonly index: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly state: CardState;
  readonly gestures: HandGestures;
  readonly timings: TableTimings;
}

function HandCard({ card, index, left, top, width, state, gestures, timings }: HandCardProps) {
  const { dragIndex, dragY } = gestures;
  const dragStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: dragIndex.get() === index ? dragY.get() : 0 }],
  }));
  // Under reduced motion (zero durations) cards neither come in nor slide.
  const animations = {
    ...(timings.dealCardMs > 0 && {
      entering: FadeInUp.duration(timings.dealCardMs).delay(index * timings.dealStaggerMs),
    }),
    ...(timings.flightMs > 0 && { layout: LinearTransition.duration(timings.flightMs) }),
  };
  return (
    // Layout and deal animations on the outer view, the drag on the inner
    // one, so neither overwrites the other's transform.
    <Animated.View {...animations} style={[styles.card, { left, top }]}>
      <Animated.View style={dragStyle}>
        <PlayingCard card={card} width={width} state={state} testID={`hand-card-${String(card)}`} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute" },
});
