import type { Card } from "@frisch-whist/engine";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { CARD_ASPECT_RATIO, CardBack, PlayingCard } from "../cards";
import type { CardBack as CardBackColor } from "../settings";
import type { TableSide, TrickCard } from "../game/table";
import { useI18n } from "../i18n";

import { usePlayerNames } from "./PlayerNames";
import { trickLabel } from "./seatText";
import { TABLE_EASING } from "./motion";
import type { TableTimings } from "./tableTimings";

/** The trick area is a cross: this many card widths across, card heights down. */
export const TRICK_AREA_WIDTH = 2.1;
const TRICK_AREA_HEIGHT = 1.75;

/** Which way each side lies from the middle of the table. */
const DIRECTIONS: Readonly<Record<TableSide, { readonly x: number; readonly y: number }>> = {
  bottom: { x: 0, y: 1 },
  top: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** How far a card flies in from its player, in card widths (sides) or heights. */
const FLIGHT_DISTANCE: Readonly<Record<TableSide, number>> = {
  bottom: 2.4,
  top: 1.6,
  left: 1.8,
  right: 1.8,
};
/** How far a won trick slides towards its winner. */
const COLLECT_DISTANCE = 1.4;

interface TrickAreaProps {
  readonly cards: readonly TrickCard[];
  readonly cardWidth: number;
  /** The card now flying in, if any. */
  readonly flying: Card | null;
  /** The winner's side while a won trick is being collected. */
  readonly collectTo: TableSide | null;
  readonly timings: TableTimings;
}

/**
 * The current trick (A-10, A-11): each card lies on the side of the player
 * who played it, later cards on top of earlier ones. A new card flies in from
 * its player; a won trick stays for a moment, then slides to its winner.
 */
interface Position {
  readonly left: number;
  readonly top: number;
}

/** The trick area's size and where a card lies on each side of it. */
function crossLayout(cardWidth: number) {
  const cardHeight = cardWidth * CARD_ASPECT_RATIO;
  const width = cardWidth * TRICK_AREA_WIDTH;
  const height = cardHeight * TRICK_AREA_HEIGHT;
  const positions: Readonly<Record<TableSide, Position>> = {
    top: { left: (width - cardWidth) / 2, top: 0 },
    bottom: { left: (width - cardWidth) / 2, top: height - cardHeight },
    left: { left: 0, top: (height - cardHeight) / 2 },
    right: { left: width - cardWidth, top: (height - cardHeight) / 2 },
  };
  return { width, height, cardHeight, positions };
}

export function TrickArea({ cards, cardWidth, flying, collectTo, timings }: TrickAreaProps) {
  const { t } = useI18n();
  const names = usePlayerNames();
  const { width, height, cardHeight, positions } = crossLayout(cardWidth);
  const size = { width: cardWidth, height: cardHeight };
  return (
    <View
      testID="trick"
      // Read as one sentence (A-18); the cards inside are not read again.
      {...(cards.length > 0 && {
        accessible: true,
        accessibilityLabel: trickLabel(t, cards, names),
      })}
      style={{ width, height }}
    >
      {cards.map(({ card, side }) => (
        <TrickCardView
          key={card}
          card={card}
          position={positions[side]}
          from={offset(side, FLIGHT_DISTANCE[side], size)}
          flightMs={card === flying ? timings.flightMs : 0}
          collectTo={collectTo === null ? null : offset(collectTo, COLLECT_DISTANCE, size)}
          timings={timings}
          cardWidth={cardWidth}
        />
      ))}
    </View>
  );
}

function offset(
  side: TableSide,
  distance: number,
  size: { readonly width: number; readonly height: number },
): { readonly x: number; readonly y: number } {
  const direction = DIRECTIONS[side];
  return {
    x: direction.x * distance * size.width,
    y: direction.y * distance * size.height,
  };
}

interface TrickCardViewProps {
  readonly card: Card;
  readonly position: { readonly left: number; readonly top: number };
  /** Where the card starts its flight, relative to its place. */
  readonly from: { readonly x: number; readonly y: number };
  /** 0: the card is simply there. */
  readonly flightMs: number;
  /** Where the card goes when the trick is collected, relative to its place. */
  readonly collectTo: { readonly x: number; readonly y: number } | null;
  readonly timings: TableTimings;
  readonly cardWidth: number;
}

function TrickCardView(props: TrickCardViewProps) {
  const { card, position, from, flightMs, collectTo, timings, cardWidth } = props;
  // Flight: 0 at the player, 1 in place. Read at mount only: a card flies once.
  const flight = useSharedValue(flightMs > 0 ? 0 : 1);
  // Collection: 0 in place, 1 gone to the winner.
  const collect = useSharedValue(0);

  useEffect(() => {
    if (flightMs > 0) {
      flight.set(withTiming(1, { duration: flightMs, easing: TABLE_EASING }));
    }
    // Mount only, see above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const collecting = collectTo !== null;
  useEffect(() => {
    if (collecting) {
      collect.set(
        withDelay(
          timings.trickPauseMs,
          withTiming(1, { duration: timings.collectMs, easing: TABLE_EASING }),
        ),
      );
    }
  }, [collecting, collect, timings.trickPauseMs, timings.collectMs]);

  const targetX = collectTo?.x ?? 0;
  const targetY = collectTo?.y ?? 0;
  const style = useAnimatedStyle(() => ({
    opacity: 1 - collect.get(),
    transform: [
      { translateX: from.x * (1 - flight.get()) + targetX * collect.get() },
      { translateY: from.y * (1 - flight.get()) + targetY * collect.get() },
    ],
  }));

  return (
    <Animated.View style={[styles.card, position, style]}>
      <PlayingCard card={card} width={cardWidth} />
    </Animated.View>
  );
}

/** One player's frisch cards on their way: from one side to another. */
export interface FrischPass {
  readonly from: TableSide;
  readonly to: TableSide;
}

interface FrischPassAreaProps {
  readonly passes: readonly FrischPass[];
  readonly cardWidth: number;
  readonly backColor: CardBackColor;
  readonly timings: TableTimings;
}

/** How far apart the 3 cards of a frisch lie, in card widths. */
const FRISCH_FAN = 0.12;

/**
 * The frisch's cards changing hands (A-20), in place of the trick: each
 * other player's 3 cards, face down, come out of their seat, cross the
 * table to the receiver's seat and fade into it. The viewer's own cards leave from
 * the hand instead (`HandRow`).
 */
export function FrischPassArea({ passes, cardWidth, backColor, timings }: FrischPassAreaProps) {
  const { width, height, cardHeight, positions } = crossLayout(cardWidth);
  const size = { width: cardWidth, height: cardHeight };
  // From beside the giver's seat to beside the receiver's, like a played card.
  const seatPoint = (side: TableSide) => {
    const away = offset(side, FLIGHT_DISTANCE[side], size);
    return { x: positions[side].left + away.x, y: positions[side].top + away.y };
  };
  return (
    <View testID="frisch-pass" style={{ width, height }}>
      {passes.map(({ from, to }) => (
        <FrischStack
          key={from}
          position={{ left: seatPoint(from).x, top: seatPoint(from).y }}
          target={{
            x: seatPoint(to).x - seatPoint(from).x,
            y: seatPoint(to).y - seatPoint(from).y,
          }}
          cardWidth={cardWidth}
          backColor={backColor}
          durationMs={timings.frischMs}
        />
      ))}
    </View>
  );
}

interface FrischStackProps {
  readonly position: Position;
  /** Where the stack goes, relative to where it starts. */
  readonly target: { readonly x: number; readonly y: number };
  readonly cardWidth: number;
  readonly backColor: CardBackColor;
  readonly durationMs: number;
}

function FrischStack({ position, target, cardWidth, backColor, durationMs }: FrischStackProps) {
  // 0 at the giver, 1 at the receiver. Runs once, at mount.
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(1, { duration: durationMs, easing: TABLE_EASING }));
    // Mount only: the stack moves once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => {
    const t = progress.get();
    return {
      // Comes out of the giver's seat and fades into the receiver's.
      opacity: Math.min(1, 4 * t, 4 * (1 - t)),
      transform: [{ translateX: target.x * t }, { translateY: target.y * t }],
    };
  });
  const fan = cardWidth * FRISCH_FAN;
  return (
    <Animated.View style={[styles.card, position, style]}>
      {[0, 1, 2].map((index) => (
        <View
          key={index}
          style={[styles.card, { left: (index - 1) * fan, top: (index - 1) * fan * 0.3 }]}
        >
          <CardBack color={backColor} width={cardWidth} />
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute" },
});
