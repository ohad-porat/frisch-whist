import { View } from "react-native";
import { SvgXml } from "react-native-svg";

import { MASCOT_ASPECT, MASCOT_SVG } from "./mascot.generated";

interface MascotProps {
  /** Drawn height in points; the width follows the drawing's shape. */
  readonly height: number;
  readonly testID?: string;
}

/**
 * The app's character holding its card (A-24), from assets/brand/mascot.svg.
 * Decoration only: screen readers skip it.
 */
export function Mascot({ height, testID }: MascotProps) {
  const width = Math.round(height * MASCOT_ASPECT);
  return (
    <View
      testID={testID}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width, height }}
    >
      <SvgXml xml={MASCOT_SVG} width={width} height={height} />
    </View>
  );
}
