import type { Card } from "@frisch-whist/engine";
import { StyleSheet, View } from "react-native";

import { CARD_ASPECT_RATIO, PlayingCard } from "../cards";
import { type TableSizes, handWidth } from "../game/tableSizes";

interface HandRowProps {
  readonly cards: readonly Card[];
  readonly sizes: TableSizes;
}

/**
 * The viewer's hand (A-10): overlapping cards in one row, each showing at
 * least its corner. Not interactive yet; playing cards comes in A-11.
 */
export function HandRow({ cards, sizes }: HandRowProps) {
  const { handCardWidth, handStep } = sizes;
  return (
    <View
      testID="hand"
      style={{
        width: handWidth(sizes, cards.length),
        height: handCardWidth * CARD_ASPECT_RATIO,
      }}
    >
      {cards.map((card, index) => (
        <View key={card} style={[styles.card, { left: index * handStep }]}>
          <PlayingCard card={card} width={handCardWidth} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute", top: 0 },
});
