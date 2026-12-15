import { Text, type TextProps } from "react-native";

import type { TextVariant } from "../components";
import { useMaxFontScale, useTheme } from "../theme";

interface TableTextProps extends TextProps {
  readonly variant?: TextVariant;
  /** Draws the text in the table's highlight colour. */
  readonly highlight?: boolean;
}

/**
 * Text on the felt, centred. Centred text reads the same in either
 * direction, which suits the table: its layout never flips (see TableView).
 */
export function TableText({
  variant = "caption",
  highlight = false,
  style,
  ...props
}: TableTextProps) {
  const { colors, typography } = useTheme();
  const maxFontScale = useMaxFontScale();
  return (
    <Text
      maxFontSizeMultiplier={maxFontScale}
      {...props}
      style={[
        typography[variant],
        { textAlign: "center", color: highlight ? colors.tableHighlight : colors.onTable },
        style,
      ]}
    />
  );
}
