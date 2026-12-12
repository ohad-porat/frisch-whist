import { View } from "react-native";

import { useTheme } from "../theme";

import { AppButton } from "./AppButton";
import { AppText } from "./AppText";

export interface Choice<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

interface ChoiceGroupProps<Value extends string> {
  readonly title: string;
  readonly choices: readonly Choice<Value>[];
  readonly selected: Value;
  /** Called only when a different choice is picked. */
  readonly onSelect: (value: Value) => void;
  /** Each button gets `${testID}-${value}`. */
  readonly testID?: string;
}

/** A titled set of buttons where exactly one is selected, such as a setting. */
export function ChoiceGroup<Value extends string>({
  title,
  choices,
  selected,
  onSelect,
  testID,
}: ChoiceGroupProps<Value>) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }} accessibilityRole="radiogroup" accessibilityLabel={title}>
      <AppText variant="heading">{title}</AppText>
      {choices.map(({ value, label }) => (
        <AppButton
          key={value}
          testID={testID === undefined ? undefined : `${testID}-${value}`}
          title={label}
          variant={value === selected ? "primary" : "secondary"}
          selected={value === selected}
          onPress={() => {
            if (value !== selected) {
              onSelect(value);
            }
          }}
        />
      ))}
    </View>
  );
}
