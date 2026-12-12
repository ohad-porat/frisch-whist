import { StyleSheet, Text, type TextProps } from "react-native";

import { useTheme } from "../theme";

export type TextVariant = "title" | "heading" | "body" | "caption";

interface AppTextProps extends TextProps {
  readonly variant?: TextVariant;
  /** Secondary text color. */
  readonly muted?: boolean;
}

/** Text in the theme's typography and colors. */
export function AppText({ variant = "body", muted = false, style, ...props }: AppTextProps) {
  const { colors, typography } = useTheme();
  return (
    <Text
      {...props}
      accessibilityRole={variant === "title" || variant === "heading" ? "header" : undefined}
      style={[
        styles.base,
        typography[variant],
        { color: muted ? colors.textMuted : colors.text },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  // Follows the layout direction: right-aligned in right-to-left languages.
  base: { textAlign: "auto" },
});
