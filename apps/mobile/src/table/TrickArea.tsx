import { StyleSheet, View } from "react-native";

import { CARD_ASPECT_RATIO, PlayingCard } from "../cards";
import type { TableSide, TrickCard } from "../game/table";

/** The trick area is a cross: this many card widths across, card heights down. */
export const TRICK_AREA_WIDTH = 2.1;
const TRICK_AREA_HEIGHT = 1.75;

interface TrickAreaProps {
  readonly cards: readonly TrickCard[];
  readonly cardWidth: number;
}

/**
 * The current trick (A-10): each card lies on the side of the player who
 * played it, later cards on top of earlier ones.
 */
export function TrickArea({ cards, cardWidth }: TrickAreaProps) {
  const cardHeight = cardWidth * CARD_ASPECT_RATIO;
  const width = cardWidth * TRICK_AREA_WIDTH;
  const height = cardHeight * TRICK_AREA_HEIGHT;
  const positions: Readonly<Record<TableSide, { left: number; top: number }>> = {
    top: { left: (width - cardWidth) / 2, top: 0 },
    bottom: { left: (width - cardWidth) / 2, top: height - cardHeight },
    left: { left: 0, top: (height - cardHeight) / 2 },
    right: { left: width - cardWidth, top: (height - cardHeight) / 2 },
  };
  return (
    <View testID="trick" style={{ width, height }}>
      {cards.map(({ card, side }) => (
        <View key={card} style={[styles.card, positions[side]]}>
          <PlayingCard card={card} width={cardWidth} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute" },
});
