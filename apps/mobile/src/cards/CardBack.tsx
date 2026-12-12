import { memo } from "react";
import Svg, { Defs, Path, Pattern, Rect } from "react-native-svg";

import type { CardBack as CardBackColor } from "../settings";

import {
  CARD_ASPECT_RATIO,
  CARD_CORNER_RADIUS,
  CARD_VIEW_BOX,
  roundedRectPath,
} from "./cardGeometry";

/**
 * Our own card back (A-09): a white border around a diamond lattice, in the
 * classic red or blue. Drawn on the same 360×540 grid as the faces, with the
 * same corners, so backs and faces line up. The colours are fixed, like a
 * printed deck, and do not follow the light or dark theme.
 */

export const CARD_BACK_COLORS: Readonly<Record<CardBackColor, string>> = {
  red: "#b3202a",
  blue: "#1f4e9c",
};

const WHITE = "#ffffff";

/** Side of one lattice tile, in card units. */
const TILE = 24;

/** One tile: a diamond outline touching the tile's edges, and a solid diamond inside. */
const LATTICE_OUTLINE = "M0 12 L12 0 L24 12 L12 24 Z";
const LATTICE_DOT = "M12 8 L16 12 L12 16 L8 12 Z";

const OUTER = roundedRectPath(0.5, 0.5, 359, 539, CARD_CORNER_RADIUS);
const COLOURED_BORDER = roundedRectPath(20, 20, 320, 500, 14);
const LATTICE_AREA = roundedRectPath(28, 28, 304, 484, 8);

export interface CardBackProps {
  readonly color: CardBackColor;
  readonly width: number;
}

export const CardBack = memo(function CardBack({ color, width }: CardBackProps) {
  const fill = CARD_BACK_COLORS[color];
  return (
    <Svg width={width} height={width * CARD_ASPECT_RATIO} viewBox={CARD_VIEW_BOX}>
      <Defs>
        <Pattern id="lattice" patternUnits="userSpaceOnUse" width={TILE} height={TILE}>
          <Rect width={TILE} height={TILE} fill={fill} />
          <Path d={LATTICE_OUTLINE} fill="none" stroke={WHITE} strokeWidth={1.5} />
          <Path d={LATTICE_DOT} fill={WHITE} />
        </Pattern>
      </Defs>
      <Path d={OUTER} fill={WHITE} stroke="#000000" strokeWidth={1} />
      <Path d={COLOURED_BORDER} fill={fill} />
      <Path d={LATTICE_AREA} fill="url(#lattice)" stroke={WHITE} strokeWidth={2} />
    </Svg>
  );
});
