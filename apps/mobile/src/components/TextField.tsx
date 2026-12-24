import { type ComponentRef, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";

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

/**
 * A one-line text field in the app's style, aligned to the language's side.
 *
 * On Android a text field keeps every touch it could scroll sideways with,
 * and one holding right-to-left text always counts as such: the screen
 * could not be dragged by a Hebrew name. So there the field gets touches
 * only while it is edited. Until then they go to the pressable around it: a
 * tap starts editing, and a drag scrolls the screen.
 */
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
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const [editing, setEditing] = useState(false);
  const touchesPass = Platform.OS === "android" && !editing;
  return (
    <View style={{ gap: spacing.xs }}>
      {/* Not a control of its own: screen readers go straight to the field. */}
      <Pressable
        accessible={false}
        disabled={!touchesPass}
        onPress={() => {
          field.current?.focus();
        }}
      >
        {/* Kept as a native view: were it dropped when editing starts, the field
            would move to a new parent and lose its focus to another field. */}
        <View collapsable={false} pointerEvents={touchesPass ? "none" : "auto"}>
          <TextInput
            ref={field}
            onFocus={() => {
              setEditing(true);
            }}
            onBlur={() => {
              setEditing(false);
            }}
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
        </View>
      </Pressable>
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
