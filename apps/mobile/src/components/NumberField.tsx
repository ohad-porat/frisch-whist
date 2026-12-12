import { StyleSheet, TextInput, View } from "react-native";

import { MIN_TOUCH_SIZE, useTheme } from "../theme";

import { AppText } from "./AppText";

interface NumberFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  /** Shown under the field, in the error color, and read out with it. */
  readonly error?: string | undefined;
  readonly testID?: string;
}

/**
 * A field for a whole number. It keeps the raw text: whether the number is
 * valid is for the caller (and the engine) to decide.
 */
export function NumberField({ label, value, onChangeText, error, testID }: NumberFieldProps) {
  const { colors, radius, spacing, typography } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        accessibilityHint={error}
        placeholder={label}
        placeholderTextColor={colors.textMuted}
        value={value}
        onChangeText={onChangeText}
        keyboardType="number-pad"
        returnKeyType="done"
        maxLength={4}
        style={[
          styles.input,
          typography.body,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: error === undefined ? colors.border : colors.danger,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
          },
        ]}
      />
      {error === undefined ? null : (
        <AppText accessibilityLiveRegion="polite" style={{ color: colors.danger }}>
          {error}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: MIN_TOUCH_SIZE,
    borderWidth: StyleSheet.hairlineWidth,
    // Digits read the same in both directions; keep them where the label starts.
    textAlign: "auto",
  },
});
