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
}

const PRESSED_OPACITY = 0.7;
const DISABLED_OPACITY = 0.4;

export function AppButton({
  title,
  onPress,
  variant = "secondary",
  disabled = false,
  selected,
  testID,
}: AppButtonProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const maxFontScale = useMaxFontScale();
  const font = useFont();
  const primary = variant === "primary";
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
          borderRadius: radius.button,
          paddingHorizontal: spacing.lg,
          backgroundColor: primary ? colors.accent : colors.surface,
          borderColor: primary ? colors.accent : colors.border,
          opacity: disabled ? DISABLED_OPACITY : pressed ? PRESSED_OPACITY : 1,
        },
      ]}
    >
      <Text
        maxFontSizeMultiplier={maxFontScale}
        style={[
          typography.button,
          { color: primary ? colors.onAccent : colors.text },
          font(typography.button.fontWeight, title),
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
  },
});
