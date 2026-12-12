import { DECK_SIZE, Rank, Suit, makeCard } from "@frisch-whist/engine";
import { Profiler, type ProfilerOnRenderCallback, useCallback, useState } from "react";
import { Button, StyleSheet, Text, View } from "react-native";

import { CARD_BACK_COLORS, CardBack, PlayingCard } from "../cards";
import { ScreenContainer } from "../components";
import { useTheme } from "../theme";

// Developer tool for A-09: every card face and back at the sizes the table
// will use, the card states, and how long a deck and a hand take to draw.
// English only and not part of the player-facing app, so it skips the
// translation files.

const WIDTHS = [40, 64, 110] as const;
const HAND_CARD_WIDTH = 64;
/** How much of each card in the hand stays visible under the next one. */
const HAND_VISIBLE_FRACTION = 0.3;
/** A sample 13-card hand with every court card shape and a few pips. */
const HAND = [
  makeCard(Suit.Spades, Rank.Ace),
  makeCard(Suit.Spades, Rank.King),
  makeCard(Suit.Spades, Rank.Ten),
  makeCard(Suit.Hearts, Rank.Queen),
  makeCard(Suit.Hearts, Rank.Jack),
  makeCard(Suit.Hearts, Rank.Seven),
  makeCard(Suit.Hearts, Rank.Two),
  makeCard(Suit.Clubs, Rank.King),
  makeCard(Suit.Clubs, Rank.Five),
  makeCard(Suit.Diamonds, Rank.Ace),
  makeCard(Suit.Diamonds, Rank.Queen),
  makeCard(Suit.Diamonds, Rank.Nine),
  makeCard(Suit.Diamonds, Rank.Three),
];

interface Timings {
  readonly deck?: number;
  readonly hand?: number;
}

export function CardGalleryScreen() {
  const { colors } = useTheme();
  const [width, setWidth] = useState<number>(WIDTHS[1]);
  const [mountKey, setMountKey] = useState(0);
  const [timings, setTimings] = useState<Timings>({});

  // Only the first commit of each tree counts: later commits are updates.
  const onRender = useCallback<ProfilerOnRenderCallback>((id, phase, actualDuration) => {
    if (phase === "mount") {
      setTimings((previous) => ({ ...previous, [id]: actualDuration }));
    }
  }, []);

  const textStyle = { color: colors.text };
  return (
    <ScreenContainer>
      <Text style={textStyle}>
        Mount time: deck {formatMs(timings.deck)}, hand {formatMs(timings.hand)} (development build,
        so slower than release)
      </Text>
      <View style={styles.row}>
        {WIDTHS.map((option) => (
          <Button
            key={option}
            title={`${String(option)} pt${option === width ? " ✓" : ""}`}
            onPress={() => {
              setWidth(option);
            }}
          />
        ))}
        <Button
          title="Remount"
          onPress={() => {
            setTimings({});
            setMountKey((key) => key + 1);
          }}
        />
      </View>

      <Text style={textStyle}>Backs</Text>
      <View style={styles.wrap}>
        {(Object.keys(CARD_BACK_COLORS) as (keyof typeof CARD_BACK_COLORS)[]).map((color) => (
          <CardBack key={color} color={color} width={width} />
        ))}
      </View>

      <Text style={textStyle}>Hand: selected, normal and disabled</Text>
      <Profiler key={`hand-${String(mountKey)}`} id="hand" onRender={onRender}>
        <View style={[styles.hand, { backgroundColor: colors.table }]}>
          {HAND.map((card, index) => (
            <View
              key={card}
              style={{
                marginEnd:
                  index === HAND.length - 1 ? 0 : -HAND_CARD_WIDTH * (1 - HAND_VISIBLE_FRACTION),
                marginTop: index === 2 ? 0 : 12,
              }}
            >
              <PlayingCard
                card={card}
                width={HAND_CARD_WIDTH}
                state={index === 2 ? "selected" : index >= 9 ? "disabled" : "normal"}
              />
            </View>
          ))}
        </View>
      </Profiler>

      <Text style={textStyle}>All {String(DECK_SIZE)} cards</Text>
      <Profiler key={`deck-${String(mountKey)}`} id="deck" onRender={onRender}>
        <View style={styles.wrap}>
          {Array.from({ length: DECK_SIZE }, (_, card) => (
            <PlayingCard key={card} card={card} width={width} />
          ))}
        </View>
      </Profiler>
    </ScreenContainer>
  );
}

function formatMs(ms: number | undefined): string {
  return ms === undefined ? "…" : `${ms.toFixed(1)} ms`;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  hand: { flexDirection: "row", padding: 12, borderRadius: 12 },
});
