import { StyleSheet, View } from "react-native";

import { useTextLayout } from "../i18n";
import { useTheme } from "../theme";

import { AppButton } from "./AppButton";
import { AppText, type TextVariant } from "./AppText";

export interface Choice<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

interface ChoiceGroupProps<Value extends string> {
  readonly title: string;
  readonly choices: readonly Choice<Value>[];
  /** The current choice, or null when none applies (such as mixed values). */
  readonly selected: Value | null;
  /** Called only when a different choice is picked. */
  readonly onSelect: (value: Value) => void;
  /** A hint under the title. */
  readonly hint?: string;
  /** Title size: `heading` on its own, `label` inside a `Section`. Default `heading`. */
  readonly titleVariant?: Extract<TextVariant, "heading" | "label">;
  /** Hide the title when a surrounding heading already says it; screen readers still get it. */
  readonly showTitle?: boolean;
  /** `row` puts short choices side by side. Default `column`. */
  readonly layout?: "column" | "row";
  /** Each button gets `${testID}-${value}`. */
  readonly testID?: string;
}

/** A titled set of buttons where at most one is selected, such as a setting. */
export function ChoiceGroup<Value extends string>({
  title,
  choices,
  selected,
  onSelect,
  hint,
  layout = "column",
  titleVariant = "heading",
  showTitle = true,
  testID,
}: ChoiceGroupProps<Value>) {
  const { spacing } = useTheme();
  const { rowDirection } = useTextLayout();
  const row = layout === "row";
  return (
    <View style={{ gap: spacing.sm }} accessibilityRole="radiogroup" accessibilityLabel={title}>
      {showTitle ? <AppText variant={titleVariant}>{title}</AppText> : null}
      {hint === undefined ? null : <AppText muted>{hint}</AppText>}
      <View style={row ? { flexDirection: rowDirection, gap: spacing.sm } : { gap: spacing.sm }}>
        {choices.map(({ value, label }) => (
          <View key={value} style={row ? styles.rowItem : undefined}>
            <AppButton
              testID={testID === undefined ? undefined : `${testID}-${value}`}
              title={label}
              inRow={row}
              variant={value === selected ? "primary" : "secondary"}
              selected={value === selected}
              onPress={() => {
                if (value !== selected) {
                  onSelect(value);
                }
              }}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rowItem: { flex: 1 },
});
