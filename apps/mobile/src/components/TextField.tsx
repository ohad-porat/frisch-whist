import { StyleSheet, TextInput, type TextInputProps, View } from "react-native";

import { useFont } from "../fonts";
import { useTextLayout } from "../i18n";
import { MIN_TOUCH_SIZE, useTheme } from "../theme";

import { AppText } from "./AppText";

export interface TextFieldProps {
  /** Read by screen readers, and shown as the placeholder when empty. */
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  /** Shown under the field, in the error color, and read out with it. */
  readonly error?: string | undefined;
  readonly maxLength?: number;
  readonly testID?: string;
  /** Input details for the kind of text: keyboard, selection, capitals, autofill. */
  readonly input?: Pick<
    TextInputProps,
    | "keyboardType"
    | "selectTextOnFocus"
    | "autoCapitalize"
    | "autoCorrect"
    | "autoComplete"
    | "importantForAutofill"
  >;
}

/** A one-line text field in the app's style, aligned to the language's side. */
export function TextField({
  label,
  value,
  onChangeText,
  error,
  maxLength,
  testID,
  input,
}: TextFieldProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const { textAlign } = useTextLayout();
  const font = useFont();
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
        returnKeyType="done"
        maxLength={maxLength}
        {...input}
        style={[
          styles.input,
          typography.body,
          {
            textAlign,
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: error === undefined ? colors.border : colors.danger,
            borderRadius: radius.button,
            paddingHorizontal: spacing.md,
          },
          // A Hebrew name typed in the English app switches to Heebo.
          font(undefined, value === "" ? label : value),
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
  },
});
