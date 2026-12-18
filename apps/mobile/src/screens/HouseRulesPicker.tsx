import { RULE_OPTIONS, type RulesConfig } from "@frisch-whist/engine";
import { View } from "react-native";

import { AppButton, ChoiceGroup } from "../components";
import type { Translate } from "../i18n";
import { useTheme } from "../theme";

/**
 * Every house rule (`RulesConfig`), with a button back to the default
 * rules. Options come from the engine. Shown on the settings screen.
 */

interface RuleChoiceProps<Value extends string | number | boolean> {
  readonly rule: keyof RulesConfig;
  readonly title: string;
  readonly hint?: string;
  readonly options: readonly Value[];
  readonly selected: Value;
  readonly label: (value: Value) => string;
  readonly onSelect: (value: Value) => void;
}

/** One house rule and its options. Text options get a row each; numbers and yes/no fit side by side. */
function RuleChoice<Value extends string | number | boolean>({
  rule,
  title,
  hint,
  options,
  selected,
  label,
  onSelect,
}: RuleChoiceProps<Value>) {
  return (
    <ChoiceGroup
      testID={`settings-rule-${rule}`}
      title={title}
      titleVariant="label"
      {...(hint === undefined ? {} : { hint })}
      layout={options.every((option) => typeof option === "string") ? "column" : "row"}
      choices={options.map((option) => ({
        value: String(option),
        label: label(option),
      }))}
      selected={String(selected)}
      onSelect={(key) => {
        const option = options.find((candidate) => String(candidate) === key);
        if (option !== undefined) {
          onSelect(option);
        }
      }}
    />
  );
}

export interface HouseRulesPickerProps {
  readonly t: Translate;
  readonly rules: RulesConfig;
  readonly onChange: <K extends keyof RulesConfig>(rule: K, value: RulesConfig[K]) => void;
  readonly onReset: () => void;
}

export function HouseRulesPicker({ t, rules, onChange, onReset }: HouseRulesPickerProps) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.lg }}>
      <RuleChoice
        rule="openingBidder"
        title={t("settings.houseRules.openingBidder.title")}
        options={RULE_OPTIONS.openingBidder}
        selected={rules.openingBidder}
        label={(value) => t(`settings.houseRules.openingBidder.${value}`)}
        onSelect={(value) => {
          onChange("openingBidder", value);
        }}
      />
      <RuleChoice
        rule="frischDirection"
        title={t("settings.houseRules.frischDirection.title")}
        hint={t("settings.houseRules.frischDirection.hint")}
        options={RULE_OPTIONS.frischDirection}
        selected={rules.frischDirection}
        label={(value) => t(`settings.houseRules.frischDirection.${value}`)}
        onSelect={(value) => {
          onChange("frischDirection", value);
        }}
      />
      <RuleChoice
        rule="frischesBeforeRedeal"
        title={t("settings.houseRules.frischesBeforeRedeal.title")}
        options={RULE_OPTIONS.frischesBeforeRedeal}
        selected={rules.frischesBeforeRedeal}
        label={String}
        onSelect={(value) => {
          onChange("frischesBeforeRedeal", value);
        }}
      />
      <RuleChoice
        rule="raiseMinimumBidAfterFrisch"
        title={t("settings.houseRules.raiseMinimumBidAfterFrisch.title")}
        options={RULE_OPTIONS.raiseMinimumBidAfterFrisch}
        selected={rules.raiseMinimumBidAfterFrisch}
        label={(value) =>
          value
            ? t("settings.houseRules.raiseMinimumBidAfterFrisch.yes")
            : t("settings.houseRules.raiseMinimumBidAfterFrisch.no")
        }
        onSelect={(value) => {
          onChange("raiseMinimumBidAfterFrisch", value);
        }}
      />
      <RuleChoice
        rule="cancelledRound"
        title={t("settings.houseRules.cancelledRound.title")}
        hint={t("settings.houseRules.cancelledRound.hint")}
        options={RULE_OPTIONS.cancelledRound}
        selected={rules.cancelledRound}
        label={(value) => t(`settings.houseRules.cancelledRound.${value}`)}
        onSelect={(value) => {
          onChange("cancelledRound", value);
        }}
      />
      <AppButton
        testID="settings-rules-reset"
        title={t("settings.houseRules.reset")}
        onPress={onReset}
      />
    </View>
  );
}
