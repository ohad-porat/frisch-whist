import { StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { useTheme } from "../theme";

/** The brass band at the felt's edge, and the thin line of page colour inside it. */
const BRASS_WIDTH = 4;
const INNER_LINE_WIDTH = 2;

/**
 * The felt under the table (A-25a): a radial blend of three greens, lighter
 * a little above the middle, with a brass edge. The same in light and dark
 * mode, but for the thin line inside the brass, which takes the page colour.
 * Drawn behind the table's content and never touched.
 */
export function Felt() {
  const { colors } = useTheme();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          {/* In the box's own units, so the blend is an ellipse the shape of the table. */}
          <RadialGradient id="felt" cx="50%" cy="40%" rx="65%" ry="60%" fx="50%" fy="40%">
            <Stop offset="0" stopColor={colors.tableCentre} />
            <Stop offset="0.55" stopColor={colors.table} />
            <Stop offset="1" stopColor={colors.tableEdge} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#felt)" />
      </Svg>
      <View
        style={[StyleSheet.absoluteFill, { borderWidth: BRASS_WIDTH, borderColor: colors.brass }]}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            margin: BRASS_WIDTH,
            borderWidth: INNER_LINE_WIDTH,
            borderColor: colors.background,
          },
        ]}
      />
    </View>
  );
}
