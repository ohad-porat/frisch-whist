import { Text, type TextProps } from "react-native";

import { useFont } from "../fonts";

import { useTextLayout } from "../i18n";
import { useMaxFontScale, useTheme } from "../theme";

/** `label` names a control or a group of controls, below a `heading`; `tag` is a small uppercase badge. */
export type TextVariant = "title" | "heading" | "label" | "body" | "button" | "caption" | "tag";

interface AppTextProps extends TextProps {
  readonly variant?: TextVariant;
  /** Secondary text color. */
  readonly muted?: boolean;
}

/** Text in the theme's typography and colors. */
export function AppText({ variant = "body", muted = false, style, ...props }: AppTextProps) {
  const { colors, typography } = useTheme();
  const { textAlign } = useTextLayout();
  const maxFontScale = useMaxFontScale();
  const font = useFont();
  return (
    <Text
      maxFontSizeMultiplier={maxFontScale}
      {...props}
      accessibilityRole={variant === "title" || variant === "heading" ? "header" : undefined}
      style={[
        { textAlign },
        typography[variant],
        { color: muted ? colors.textMuted : colors.text },
        style,
        font(typography[variant].fontWeight, props.children),
      ]}
    />
  );
}
