import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { MIN_TOUCH_SIZE, useTheme } from "../theme";

/** Dims the felt behind a panel so its controls stand out. */
const PANEL_BACKDROP = "rgba(0, 0, 0, 0.22)";
const DISABLED_OPACITY = 0.35;
const PRESSED_OPACITY = 0.7;

interface TablePanelProps {
  readonly children: ReactNode;
  readonly testID?: string;
}

/** A panel on the felt for the human's choices: the bid picker (A-12), the frisch (A-13). */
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
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[typography.button, { color: primary ? "#1b1b1b" : colors.onTable }]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: { alignSelf: "stretch", backgroundColor: PANEL_BACKDROP },
  button: {
    flex: 1,
    minHeight: MIN_TOUCH_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
});
