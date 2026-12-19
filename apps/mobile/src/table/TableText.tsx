import { Text, type TextProps } from "react-native";

import type { TextVariant } from "../components";
import { useFont } from "../fonts";
import { useMaxFontScale, useTheme } from "../theme";

interface TableTextProps extends TextProps {
  readonly variant?: TextVariant;
  /** Draws the text in the table's highlight colour. */
  readonly highlight?: boolean;
  /** Secondary text, such as a seat's tricks line. */
  readonly muted?: boolean;
}

/**
 * Text on the felt, centred. Centred text reads the same in either
 * direction, which suits the table: its layout never flips (see TableView).
 */
export function TableText({
  variant = "caption",
  highlight = false,
  muted = false,
  style,
  ...props
}: TableTextProps) {
  const { colors, typography } = useTheme();
  const maxFontScale = useMaxFontScale();
  const font = useFont();
  return (
    <Text
      maxFontSizeMultiplier={maxFontScale}
      {...props}
      style={[
        typography[variant],
        {
          textAlign: "center",
          color: highlight ? colors.tableHighlight : muted ? colors.onTableMuted : colors.onTable,
        },
        style,
        font(typography[variant].fontWeight, props.children),
      ]}
    />
  );
}
