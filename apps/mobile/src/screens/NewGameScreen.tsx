import {
  type BotLevel,
  type ConfigError,
  ROUND_PRESETS,
  ROUNDS_MAX,
  ROUNDS_MIN,
  TARGET_MAX,
  TARGET_MIN,
  TARGET_PRESETS,
} from "@frisch-whist/engine";
import { useState } from "react";
import { Alert, View } from "react-native";

import {
  AppButton,
  AppText,
  ChoiceGroup,
  NumberField,
  ScreenContainer,
  Section,
  TextField,
} from "../components";
import {
  BOT_SEATS,
  type EndMode,
  type EndValueField,
  HUMAN_SEAT,
  type NewGameForm,
  SELECTABLE_BOT_LEVELS,
  botNames,
  buildSetup,
  commonBotLevel,
  formFromSetup,
  newGameSeed,
  setAllBotLevels,
  setBotLevel,
  setName,
  splitErrors,
} from "../game/newGameForm";
import { useSavedGame } from "../game/savedGames";
import { type Translate, describeConfigError, seatPlace, useI18n, useTextLayout } from "../i18n";
import { MAX_NAME_LENGTH, pickNames } from "../names";
import type { ScreenProps } from "../navigation/types";
import { changedRuleCount, useSettings } from "../settings";
import { useTheme } from "../theme";

const CUSTOM = "custom";
const END_MODES: readonly EndMode[] = ["rounds", "targetScore"];

/**
 * Game setup (A-08): game length and opponents, starting from the last
 * setup used. House rules are a general setting; this screen shows whether
 * they differ from the standard ones and links to them. The engine validates the setup; this screen only
 * shows its errors.
 */
export function NewGameScreen({ navigation }: ScreenProps<"NewGame">) {
  const { t, language } = useI18n();
  const { settings, update } = useSettings();
  const { spacing } = useTheme();
  // Every new game gets fresh names (A-21); they stay for the whole game.
  const drawNames = () => botNames(pickNames(t, language, BOT_SEATS.length));
  const [form, setForm] = useState(() => formFromSetup(settings.lastGameSetup, drawNames()));
  const [errors, setErrors] = useState<readonly ConfigError[]>([]);
  const savedGame = useSavedGame();

  // Any edit clears the errors; they come back on the next start.
  const edit = (change: (current: NewGameForm) => NewGameForm) => {
    setForm(change);
    setErrors([]);
  };

  const start = () => {
    // Spare names for any field left empty.
    const spares = pickNames(t, language, BOT_SEATS.length, { avoid: form.names });
    const result = buildSetup(form, settings.houseRules, spares);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    const begin = () => {
      update({ lastGameSetup: result.setup });
      navigation.navigate("Game", { setup: result.setup, seed: newGameSeed() });
    };
    // A new game replaces the saved one (A-16), so ask first.
    if (savedGame == null) {
      begin();
      return;
    }
    Alert.alert(t("newGame.replaceSaved.title"), t("newGame.replaceSaved.message"), [
      { text: t("newGame.replaceSaved.cancel"), style: "cancel" },
      { text: t("newGame.replaceSaved.confirm"), style: "destructive", onPress: begin },
    ]);
  };

  const { end: endErrors, other: otherErrors } = splitErrors(errors);
  const changed = changedRuleCount(settings.houseRules);
  const rounds = form.endMode === "rounds";
  const levelLabel = (level: BotLevel) =>
    level === "easy" ? t("newGame.opponents.levels.easy") : t("newGame.opponents.levels.medium");

  return (
    <ScreenContainer>
      <View style={{ gap: spacing.lg }}>
        <Section testID="new-game-length" title={t("newGame.length.title")}>
          <ChoiceGroup
            testID="new-game-mode"
            title={t("newGame.length.title")}
            showTitle={false}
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
        </Section>

        <Section testID="new-game-opponents" title={t("newGame.opponents.title")}>
          <ChoiceGroup
            testID="new-game-bots-all"
            title={t("newGame.opponents.all")}
            titleVariant="label"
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
          {BOT_SEATS.map((seat) => {
            const place = seatPlace(t, seat, HUMAN_SEAT);
            return (
              <View key={seat} style={{ gap: spacing.sm }}>
                <AppText variant="label">{place}</AppText>
                <TextField
                  testID={`new-game-name-${String(seat)}`}
                  label={t("newGame.opponents.name", { seat: place })}
                  value={form.names[seat]}
                  maxLength={MAX_NAME_LENGTH}
                  // A player's name in the game is not personal data to
                  // suggest or save, so autofill stays out of it.
                  input={{
                    autoCapitalize: "words",
                    autoCorrect: false,
                    autoComplete: "off",
                    importantForAutofill: "no",
                  }}
                  onChangeText={(text) => {
                    edit((current) => setName(current, seat, text));
                  }}
                />
                <ChoiceGroup
                  testID={`new-game-bot-${String(seat)}`}
                  title={place}
                  showTitle={false}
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
              </View>
            );
          })}
          <AppButton
            testID="new-game-new-names"
            title={t("newGame.opponents.newNames")}
            onPress={() => {
              edit((current) => ({ ...current, names: drawNames() }));
            }}
          />
        </Section>

        <Section testID="new-game-rules" title={t("newGame.houseRules.title")}>
          <AppText muted>
            {changed === 0
              ? t("newGame.houseRules.standard")
              : t("newGame.houseRules.changed", { count: changed })}
          </AppText>
          <AppButton
            testID="new-game-house-rules"
            title={t("newGame.houseRules.edit")}
            onPress={() => {
              navigation.navigate("Settings");
            }}
          />
        </Section>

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
  const { rowDirection } = useTextLayout();
  const [firstError] = errors;
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText muted>{hint}</AppText>
      <View style={{ flexDirection: rowDirection, gap: spacing.sm }}>
        {[...presets.map(String), CUSTOM].map((choice) => {
          const selected =
            choice === CUSTOM ? field.preset === null : field.preset === Number(choice);
          return (
            <View key={choice} style={{ flex: 1 }}>
              <AppButton
                testID={`new-game-length-${choice}`}
                inRow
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
