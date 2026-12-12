import {
  type BotLevel,
  type ConfigError,
  DEFAULT_RULES,
  ROUND_PRESETS,
  ROUNDS_MAX,
  ROUNDS_MIN,
  RULE_OPTIONS,
  type RulesConfig,
  TARGET_MAX,
  TARGET_MIN,
  TARGET_PRESETS,
} from "@frisch-whist/engine";
import { useState } from "react";
import { View } from "react-native";

import { AppButton, AppText, ChoiceGroup, NumberField, ScreenContainer } from "../components";
import {
  BOT_SEATS,
  type EndMode,
  type EndValueField,
  HUMAN_SEAT,
  type NewGameForm,
  SELECTABLE_BOT_LEVELS,
  buildSetup,
  commonBotLevel,
  formFromSetup,
  newGameSeed,
  setAllBotLevels,
  setBotLevel,
  setRule,
  splitErrors,
} from "../game/newGameForm";
import { type Translate, describeConfigError, seatName, useI18n } from "../i18n";
import type { ScreenProps } from "../navigation/types";
import { useSettings } from "../settings";
import { useTheme } from "../theme";

const CUSTOM = "custom";
const END_MODES: readonly EndMode[] = ["rounds", "targetScore"];

/**
 * Game setup (A-08): game length, opponents and house rules. Starts from
 * the last setup used. The engine validates the setup; this screen only
 * shows its errors.
 */
export function NewGameScreen({ navigation }: ScreenProps<"NewGame">) {
  const { t } = useI18n();
  const { settings, update } = useSettings();
  const { spacing } = useTheme();
  const [form, setForm] = useState(() => formFromSetup(settings.lastGameSetup));
  const [errors, setErrors] = useState<readonly ConfigError[]>([]);
  const [showRules, setShowRules] = useState(false);

  // Any edit clears the errors; they come back on the next start.
  const edit = (change: (current: NewGameForm) => NewGameForm) => {
    setForm(change);
    setErrors([]);
  };

  const start = () => {
    const result = buildSetup(form);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    update({ lastGameSetup: result.setup });
    navigation.navigate("Game", { setup: result.setup, seed: newGameSeed() });
  };

  const { end: endErrors, other: otherErrors } = splitErrors(errors);
  const rounds = form.endMode === "rounds";
  const levelLabel = (level: BotLevel) =>
    level === "easy" ? t("newGame.opponents.levels.easy") : t("newGame.opponents.levels.medium");

  return (
    <ScreenContainer>
      <View style={{ gap: spacing.xl }}>
        <View style={{ gap: spacing.md }}>
          <ChoiceGroup
            testID="new-game-mode"
            title={t("newGame.length.title")}
            layout="row"
            choices={END_MODES.map((mode) => ({
              value: mode,
              label:
                mode === "rounds" ? t("newGame.length.rounds") : t("newGame.length.targetScore"),
            }))}
            selected={form.endMode}
            onSelect={(endMode) => {
              edit((current) => ({ ...current, endMode }));
            }}
          />
          <EndValueChoice
            t={t}
            hint={
              rounds
                ? t("newGame.length.roundsHint", { min: ROUNDS_MIN, max: ROUNDS_MAX })
                : t("newGame.length.targetHint", { min: TARGET_MIN, max: TARGET_MAX })
            }
            customLabel={
              rounds ? t("newGame.length.customRounds") : t("newGame.length.customTarget")
            }
            presets={rounds ? ROUND_PRESETS : TARGET_PRESETS}
            field={rounds ? form.rounds : form.target}
            errors={endErrors}
            onChange={(field) => {
              edit((current) =>
                current.endMode === "rounds"
                  ? { ...current, rounds: field }
                  : { ...current, target: field },
              );
            }}
          />
        </View>

        <View style={{ gap: spacing.md }}>
          <AppText variant="heading">{t("newGame.opponents.title")}</AppText>
          <ChoiceGroup
            testID="new-game-bots-all"
            title={t("newGame.opponents.all")}
            layout="row"
            choices={SELECTABLE_BOT_LEVELS.map((level) => ({
              value: level,
              label: levelLabel(level),
            }))}
            selected={commonBotLevel(form)}
            onSelect={(level) => {
              edit((current) => setAllBotLevels(current, level));
            }}
          />
          {BOT_SEATS.map((seat) => (
            <ChoiceGroup
              key={seat}
              testID={`new-game-bot-${String(seat)}`}
              title={seatName(t, seat, HUMAN_SEAT)}
              layout="row"
              choices={SELECTABLE_BOT_LEVELS.map((level) => ({
                value: level,
                label: levelLabel(level),
              }))}
              selected={form.botLevels[seat]}
              onSelect={(level) => {
                edit((current) => setBotLevel(current, seat, level));
              }}
            />
          ))}
        </View>

        <View style={{ gap: spacing.md }}>
          <AppButton
            testID="new-game-house-rules"
            title={showRules ? t("newGame.houseRules.hide") : t("newGame.houseRules.show")}
            onPress={() => {
              setShowRules((shown) => !shown);
            }}
          />
          {showRules ? (
            <HouseRules
              t={t}
              rules={form.rules}
              onChange={(rule, value) => {
                edit((current) => setRule(current, rule, value));
              }}
              onReset={() => {
                edit((current) => ({ ...current, rules: DEFAULT_RULES }));
              }}
            />
          ) : null}
        </View>

        <View style={{ gap: spacing.sm }}>
          <ErrorList t={t} errors={otherErrors} />
          <AppButton
            testID="new-game-start"
            variant="primary"
            title={t("newGame.start")}
            onPress={start}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

interface EndValueChoiceProps {
  readonly t: Translate;
  readonly hint: string;
  readonly customLabel: string;
  readonly presets: readonly number[];
  readonly field: EndValueField;
  readonly errors: readonly ConfigError[];
  readonly onChange: (field: EndValueField) => void;
}

/** The presets for the game length, plus a custom number. */
function EndValueChoice({
  t,
  hint,
  customLabel,
  presets,
  field,
  errors,
  onChange,
}: EndValueChoiceProps) {
  const { spacing } = useTheme();
  const [firstError] = errors;
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText muted>{hint}</AppText>
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        {[...presets.map(String), CUSTOM].map((choice) => {
          const selected =
            choice === CUSTOM ? field.preset === null : field.preset === Number(choice);
          return (
            <View key={choice} style={{ flex: 1 }}>
              <AppButton
                testID={`new-game-length-${choice}`}
                title={choice === CUSTOM ? t("newGame.length.custom") : choice}
                variant={selected ? "primary" : "secondary"}
                selected={selected}
                onPress={() => {
                  onChange({
                    ...field,
                    preset: choice === CUSTOM ? null : Number(choice),
                  });
                }}
              />
            </View>
          );
        })}
      </View>
      {field.preset === null ? (
        <NumberField
          testID="new-game-length-input"
          label={customLabel}
          value={field.customText}
          onChangeText={(customText) => {
            onChange({ ...field, customText });
          }}
          error={firstError === undefined ? undefined : describeConfigError(t, firstError)}
        />
      ) : null}
    </View>
  );
}

interface RuleChoiceProps<Value extends string | number | boolean> {
  readonly rule: keyof RulesConfig;
  readonly title: string;
  readonly hint?: string;
  readonly options: readonly Value[];
  readonly selected: Value;
  readonly standard: Value;
  readonly label: (value: Value) => string;
  readonly onSelect: (value: Value) => void;
  readonly t: Translate;
}

/** One house rule: its options, with the standard one marked. Text options get a row each; numbers and yes/no fit side by side. */
function RuleChoice<Value extends string | number | boolean>({
  rule,
  title,
  hint,
  options,
  selected,
  standard,
  label,
  onSelect,
  t,
}: RuleChoiceProps<Value>) {
  return (
    <ChoiceGroup
      testID={`new-game-rule-${rule}`}
      title={title}
      {...(hint === undefined ? {} : { hint })}
      layout={options.every((option) => typeof option === "string") ? "column" : "row"}
      choices={options.map((option) => ({
        value: String(option),
        label:
          option === standard
            ? t("newGame.houseRules.default", { value: label(option) })
            : label(option),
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

interface HouseRulesProps {
  readonly t: Translate;
  readonly rules: RulesConfig;
  readonly onChange: <K extends keyof RulesConfig>(rule: K, value: RulesConfig[K]) => void;
  readonly onReset: () => void;
}

function HouseRules({ t, rules, onChange, onReset }: HouseRulesProps) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.lg }}>
      <RuleChoice
        t={t}
        rule="openingBidder"
        title={t("newGame.houseRules.openingBidder.title")}
        options={RULE_OPTIONS.openingBidder}
        selected={rules.openingBidder}
        standard={DEFAULT_RULES.openingBidder}
        label={(value) => t(`newGame.houseRules.openingBidder.${value}`)}
        onSelect={(value) => {
          onChange("openingBidder", value);
        }}
      />
      <RuleChoice
        t={t}
        rule="frischDirection"
        title={t("newGame.houseRules.frischDirection.title")}
        hint={t("newGame.houseRules.frischDirection.hint")}
        options={RULE_OPTIONS.frischDirection}
        selected={rules.frischDirection}
        standard={DEFAULT_RULES.frischDirection}
        label={(value) => t(`newGame.houseRules.frischDirection.${value}`)}
        onSelect={(value) => {
          onChange("frischDirection", value);
        }}
      />
      <RuleChoice
        t={t}
        rule="frischesBeforeRedeal"
        title={t("newGame.houseRules.frischesBeforeRedeal.title")}
        options={RULE_OPTIONS.frischesBeforeRedeal}
        selected={rules.frischesBeforeRedeal}
        standard={DEFAULT_RULES.frischesBeforeRedeal}
        label={String}
        onSelect={(value) => {
          onChange("frischesBeforeRedeal", value);
        }}
      />
      <RuleChoice
        t={t}
        rule="raiseMinimumBidAfterFrisch"
        title={t("newGame.houseRules.raiseMinimumBidAfterFrisch.title")}
        options={RULE_OPTIONS.raiseMinimumBidAfterFrisch}
        selected={rules.raiseMinimumBidAfterFrisch}
        standard={DEFAULT_RULES.raiseMinimumBidAfterFrisch}
        label={(value) =>
          value
            ? t("newGame.houseRules.raiseMinimumBidAfterFrisch.yes")
            : t("newGame.houseRules.raiseMinimumBidAfterFrisch.no")
        }
        onSelect={(value) => {
          onChange("raiseMinimumBidAfterFrisch", value);
        }}
      />
      <RuleChoice
        t={t}
        rule="cancelledRound"
        title={t("newGame.houseRules.cancelledRound.title")}
        hint={t("newGame.houseRules.cancelledRound.hint")}
        options={RULE_OPTIONS.cancelledRound}
        selected={rules.cancelledRound}
        standard={DEFAULT_RULES.cancelledRound}
        label={(value) => t(`newGame.houseRules.cancelledRound.${value}`)}
        onSelect={(value) => {
          onChange("cancelledRound", value);
        }}
      />
      <AppButton
        testID="new-game-rules-reset"
        title={t("newGame.houseRules.reset")}
        onPress={onReset}
      />
    </View>
  );
}

function ErrorList({
  t,
  errors,
}: {
  readonly t: Translate;
  readonly errors: readonly ConfigError[];
}) {
  const { colors } = useTheme();
  return errors.map((error) => (
    <AppText
      key={`${error.field}-${error.code}`}
      accessibilityLiveRegion="polite"
      style={{ color: colors.danger }}
    >
      {describeConfigError(t, error)}
    </AppText>
  ));
}
