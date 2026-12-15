import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { MIN_TOUCH_SIZE, useMaxFontScale, useTheme } from "../theme";

/** Dims the felt behind a panel so its controls stand out. */
const PANEL_BACKDROP = "rgba(0, 0, 0, 0.22)";
const DISABLED_OPACITY = 0.35;
const PRESSED_OPACITY = 0.7;

interface TablePanelProps {
  readonly children: ReactNode;
  readonly testID?: string;
}

/**
 * A panel on the felt for the human's choices: the bid picker (A-12), the
 * frisch (A-13), the declaration (A-14), the round summary and the end of
 * the game (A-15).
 */
export function TablePanel({ children, testID }: TablePanelProps) {
  const { radius, spacing } = useTheme();
  return (
    <View
      testID={testID}
      style={[styles.panel, { borderRadius: radius.md, padding: spacing.sm, gap: spacing.sm }]}
    >
      {children}
    </View>
  );
}

interface TableButtonProps {
  readonly title: string;
  readonly accessibilityLabel: string;
  readonly onPress: () => void;
  readonly primary?: boolean;
  readonly disabled?: boolean;
  readonly testID: string;
}

/** A button on the felt: `primary` in the highlight colour, the rest outlined. */
export function TableButton({
  title,
  accessibilityLabel,
  onPress,
  primary = false,
  disabled = false,
  testID,
}: TableButtonProps) {
  const { colors, radius, typography } = useTheme();
  const maxFontScale = useMaxFontScale();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          borderRadius: radius.md,
          backgroundColor: primary ? colors.tableHighlight : "transparent",
          borderColor: colors.onTable,
          borderWidth: primary ? 0 : StyleSheet.hairlineWidth * 2,
          opacity: disabled ? DISABLED_OPACITY : pressed ? PRESSED_OPACITY : 1,
        },
      ]}
    >
      <Text
        maxFontSizeMultiplier={maxFontScale}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[typography.button, { color: primary ? "#1b1b1b" : colors.onTable }]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

/** One number or strain: white like a card, the chosen one in the highlight colour. */
interface PickerButtonProps {
  readonly label: string;
  readonly accessibilityLabel: string;
  readonly labelColor?: string | undefined;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly onPress: () => void;
  readonly testID: string;
}

export function PickerButton({
  label,
  accessibilityLabel,
  labelColor,
  selected,
  disabled,
  onPress,
  testID,
}: PickerButtonProps) {
  const { colors, radius, typography } = useTheme();
  const maxFontScale = useMaxFontScale();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.picker,
        {
          borderRadius: radius.sm,
          backgroundColor: selected ? colors.tableHighlight : "#ffffff",
          opacity: disabled ? DISABLED_OPACITY : pressed ? PRESSED_OPACITY : 1,
        },
      ]}
    >
      <Text
        maxFontSizeMultiplier={maxFontScale}
        style={[typography.button, { color: labelColor ?? "#1b1b1b" }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: { alignSelf: "stretch", backgroundColor: PANEL_BACKDROP },
  picker: {
    flex: 1,
    maxWidth: 52,
    minHeight: MIN_TOUCH_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  button: {
    flex: 1,
    minHeight: MIN_TOUCH_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
});
