import type { ComponentProps, ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AppText } from "../components/AppText";
import { useFont } from "../fonts";
import { useI18n } from "../i18n";
import { MIN_TOUCH_SIZE, useMaxFontScale, useTheme } from "../theme";

import { useCompactTable } from "./density";
import { useSuitText } from "./useSuitText";

const CHOICE_HEIGHT = 48;
const ACTION_HEIGHT = 52;
const DISABLED_OPACITY = 0.35;
const PRESSED_OPACITY = 0.7;

/**
 * A raised sheet in the page's colours above the hand (A-26), for the
 * human's bid and declaration: the felt around it stays the table, the sheet
 * is where they choose.
 */
export function Sheet({
  testID,
  children,
}: {
  readonly testID: string;
  readonly children: ReactNode;
}) {
  const { colors, radius, spacing } = useTheme();
  const compact = useCompactTable();
  return (
    <View
      testID={testID}
      style={[
        styles.sheet,
        {
          backgroundColor: colors.background,
          borderRadius: radius.panel,
          padding: compact ? spacing.sm : spacing.md,
          gap: compact ? spacing.sm : spacing.md,
        },
      ]}
    >
      {children}
    </View>
  );
}

/** The sheet's title and the lines under it, beside the title on a short screen. */
export function SheetHeader({ children }: { readonly children: ReactNode }) {
  const { direction } = useI18n();
  const { spacing } = useTheme();
  const compact = useCompactTable();
  return (
    <View
      style={
        compact
          ? [
              styles.compactHeader,
              {
                flexDirection: direction === "rtl" ? "row-reverse" : "row",
                columnGap: spacing.sm,
              },
            ]
          : { gap: spacing.xs }
      }
    >
      {children}
    </View>
  );
}

/**
 * Text on the sheet, from the language's side. The table around the sheet is
 * left to right in every language, so text left to itself starts on the left.
 */
export function SheetText({ style, ...props }: ComponentProps<typeof AppText>) {
  const { direction } = useI18n();
  return <AppText {...props} style={[direction === "rtl" ? styles.rtl : styles.ltr, style]} />;
}

/** Rows of choices that belong together, such as a declaration's numbers. */
export function ChoiceRows({ children }: { readonly children: ReactNode }) {
  const { spacing } = useTheme();
  return <View style={{ gap: spacing.xs }}>{children}</View>;
}

/** A spacer the size of one choice, so a short last row lines up with the row above. */
export function ChoiceGap() {
  return <View style={styles.gap} />;
}

export function SheetSection({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const { spacing } = useTheme();
  const compact = useCompactTable();
  return (
    <View style={{ gap: compact ? spacing.xs : spacing.sm }}>
      <SheetText variant="tag" muted>
        {title}
      </SheetText>
      {children}
    </View>
  );
}

/** A row in the reading direction. */
export function ChoiceRow({ children }: { readonly children: ReactNode }) {
  const { direction } = useI18n();
  const { spacing } = useTheme();
  return (
    <View
      style={[
        styles.row,
        { flexDirection: direction === "rtl" ? "row-reverse" : "row", gap: spacing.sm },
      ]}
    >
      {children}
    </View>
  );
}

interface ChoiceProps {
  readonly label: string;
  readonly accessibilityLabel: string;
  /** Must show on the button as it is now, selected or not. */
  readonly labelColor?: string | undefined;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly onPress: () => void;
  readonly testID: string;
}

/** One number or strain: on the surface colour, the chosen one in the accent. */
export function SheetChoice({
  label,
  accessibilityLabel,
  labelColor,
  selected,
  disabled,
  onPress,
  testID,
}: ChoiceProps) {
  const { colors, radius, typography } = useTheme();
  const maxFontScale = useMaxFontScale();
  const font = useFont();
  const compact = useCompactTable();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        {
          height: compact ? MIN_TOUCH_SIZE : CHOICE_HEIGHT,
          borderRadius: radius.button,
          backgroundColor: selected ? colors.accent : colors.surface,
          borderColor: selected ? colors.accent : colors.border,
          opacity: disabled ? DISABLED_OPACITY : pressed ? PRESSED_OPACITY : 1,
        },
      ]}
    >
      <Text
        maxFontSizeMultiplier={maxFontScale}
        style={[
          typography.button,
          styles.choiceLabel,
          { color: labelColor ?? (selected ? colors.onAccent : colors.text) },
          font(typography.button.fontWeight, label),
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

interface SheetButtonProps {
  readonly title: string;
  readonly accessibilityLabel: string;
  readonly onPress: () => void;
  readonly primary?: boolean;
  readonly disabled?: boolean;
  readonly testID: string;
}

/** Pass, outlined, or Bid in the accent colour and wider, as it names the bid. */
export function SheetButton({
  title,
  accessibilityLabel,
  onPress,
  primary = false,
  disabled = false,
  testID,
}: SheetButtonProps) {
  const { colors, radius, typography } = useTheme();
  const maxFontScale = useMaxFontScale();
  const font = useFont();
  const suitText = useSuitText("gold");
  const compact = useCompactTable();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        {
          height: compact ? MIN_TOUCH_SIZE : ACTION_HEIGHT,
          flex: primary ? 1.5 : 1,
          borderRadius: radius.button,
          backgroundColor: primary ? colors.accent : "transparent",
          borderColor: colors.textMuted,
          borderWidth: primary ? 0 : 1.5,
          opacity: disabled ? DISABLED_OPACITY : pressed ? PRESSED_OPACITY : 1,
        },
      ]}
    >
      <Text
        maxFontSizeMultiplier={maxFontScale}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          typography.button,
          { color: primary ? colors.onAccent : colors.text },
          font(typography.button.fontWeight, title),
        ]}
      >
        {primary ? suitText(title) : title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: {
    alignSelf: "stretch",
    // Raised off the felt.
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 12,
  },
  ltr: { textAlign: "left" },
  rtl: { textAlign: "right" },
  row: { alignSelf: "stretch" },
  compactHeader: { flexWrap: "wrap", alignItems: "baseline" },
  choice: {
    flex: 1,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  gap: { flex: 1 },
  choiceLabel: { fontSize: 19 },
  action: {
    alignItems: "center",
    justifyContent: "center",
  },
});
