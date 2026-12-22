import { Pressable, StyleSheet, Text } from "react-native";

import { useFont } from "../fonts";
import { MIN_TOUCH_SIZE, useMaxFontScale, useTheme } from "../theme";

interface AppButtonProps {
  readonly title: string;
  readonly onPress: () => void;
  /** `primary` for the main action on a screen, `secondary` for the rest. */
  readonly variant?: "primary" | "secondary";
  readonly disabled?: boolean;
  /** For a choice among options (such as a language): marks the current one. */
  readonly selected?: boolean;
  readonly testID?: string | undefined;
  /** A second, smaller line under the title, such as where a saved game stands. */
  readonly subtitle?: string | undefined;
  /** `regular` everywhere but the home screen's menu (A-24). */
  readonly size?: ButtonSize;
  /** The button shares a row with others: its title stays on one line. */
  readonly inRow?: boolean;
}

export type ButtonSize = "regular" | "medium" | "large";

/** Least height of each size; text larger than that grows the button. */
const BUTTON_HEIGHTS: Readonly<Record<ButtonSize, number>> = {
  regular: MIN_TOUCH_SIZE,
  medium: 52,
  large: 56,
};
/**
 * Buttons that share a row are narrow:
 * less side padding, and a title kept on one line, shrunk to fit rather
 * than broken inside a word ("Setting/s").
 */
const ROW_BUTTON_MIN_SCALE = 0.7;
/** Least height of a button with a subtitle, whatever its size. */
const TWO_LINE_HEIGHT = 68;

const PRESSED_OPACITY = 0.7;
const DISABLED_OPACITY = 0.4;

export function AppButton({
  title,
  onPress,
  variant = "secondary",
  disabled = false,
  selected,
  testID,
  subtitle,
  size = "regular",
  inRow = false,
}: AppButtonProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const maxFontScale = useMaxFontScale();
  const font = useFont();
  const primary = variant === "primary";
  const color = primary ? colors.onAccent : colors.text;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={selected === undefined ? { disabled } : { disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: subtitle === undefined ? BUTTON_HEIGHTS[size] : TWO_LINE_HEIGHT,
          paddingVertical: subtitle === undefined ? 0 : spacing.sm,
          borderRadius: radius.button,
          paddingHorizontal: inRow ? spacing.sm : spacing.lg,
          backgroundColor: primary ? colors.accent : colors.surface,
          borderColor: primary ? colors.accent : colors.border,
          opacity: disabled ? DISABLED_OPACITY : pressed ? PRESSED_OPACITY : 1,
        },
      ]}
    >
      <Text
        maxFontSizeMultiplier={maxFontScale}
        {...(inRow && {
          numberOfLines: 1,
          adjustsFontSizeToFit: true,
          minimumFontScale: ROW_BUTTON_MIN_SCALE,
        })}
        style={[
          typography.button,
          styles.centred,
          { color },
          font(typography.button.fontWeight, title),
        ]}
      >
        {title}
      </Text>
      {subtitle === undefined ? null : (
        <Text
          maxFontSizeMultiplier={maxFontScale}
          style={[
            typography.caption,
            styles.centred,
            { color },
            font(typography.caption.fontWeight, subtitle),
          ]}
        >
          {subtitle}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
  },
  centred: { textAlign: "center" },
});
