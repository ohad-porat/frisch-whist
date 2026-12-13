import type { Card } from "@frisch-whist/engine";
import { memo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { type JsxAST, SvgAst, parse } from "react-native-svg";

import { cardName, useI18n } from "../i18n";
import { useTheme } from "../theme";

import { cardFaceKey } from "./cardFaceKey";
import { CARD_FACE_SVGS } from "./cardFaces.generated";
import { CARD_ASPECT_RATIO, cardCornerRadius } from "./cardGeometry";

/**
 * A card face (A-09). The faces are SVG strings; each is parsed once, on
 * first use, and the parsed tree is shared by every card drawn after that,
 * so a hand of 13 does not parse 13 documents on each mount.
 */

const parsedFaces = new Map<Card, JsxAST | null>();

function faceTree(card: Card): JsxAST | null {
  let tree = parsedFaces.get(card);
  if (tree === undefined) {
    tree = parse(CARD_FACE_SVGS[cardFaceKey(card)] ?? "");
    parsedFaces.set(card, tree);
  }
  return tree;
}

/**
 * `selected`: the card the player picked to play. It looks the same; the
 * hand shows the choice by raising it (A-11), and screen readers announce
 * it. `disabled`: not playable now (A-11), greyed out.
 */
export type CardState = "normal" | "selected" | "disabled";

/**
 * Greys out a disabled card while keeping it readable. A shade on top rather
 * than transparency, so a card overlapping another in the hand does not show
 * the one beneath.
 */
const DISABLED_SHADE = "rgba(60, 60, 60, 0.45)";
/** Darkens the white face a little in dark mode so it does not glare. */
const DARK_MODE_SHADE = "rgba(0, 0, 0, 0.12)";

/** The frame around a marked card: the table's highlight colour. */
const MARK_WIDTH_SHARE = 0.045;

export interface PlayingCardProps {
  readonly card: Card;
  readonly width: number;
  readonly state?: CardState;
  /**
   * Frames the card in the highlight colour, such as a card just received
   * in a frisch (A-13). Independent of `state`.
   */
  readonly marked?: boolean;
  /** How long the frame takes to fade in or out; 0 (the default) shows it at once. */
  readonly markFadeMs?: number;
  readonly testID?: string | undefined;
}

export const PlayingCard = memo(function PlayingCard({
  card,
  width,
  state = "normal",
  marked = false,
  markFadeMs = 0,
  testID,
}: PlayingCardProps) {
  const { t } = useI18n();
  const { colors, scheme } = useTheme();
  const height = width * CARD_ASPECT_RATIO;
  const radius = cardCornerRadius(width);
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={cardName(t, card)}
      accessibilityState={{ selected: state === "selected", disabled: state === "disabled" }}
      style={{
        width,
        height,
        borderRadius: radius,
      }}
    >
      <SvgAst ast={faceTree(card)} override={{ width, height }} />
      {scheme === "dark" && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: radius, backgroundColor: DARK_MODE_SHADE },
          ]}
        />
      )}
      {marked && (
        <Animated.View
          {...(markFadeMs > 0 && {
            entering: FadeIn.duration(markFadeMs),
            exiting: FadeOut.duration(markFadeMs),
          })}
          testID={testID === undefined ? undefined : `${testID}-marked`}
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: radius,
              borderWidth: Math.max(2, Math.round(width * MARK_WIDTH_SHARE)),
              borderColor: colors.tableHighlight,
            },
          ]}
        />
      )}
      {state === "disabled" && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: radius, backgroundColor: DISABLED_SHADE },
          ]}
        />
      )}
    </View>
  );
});
