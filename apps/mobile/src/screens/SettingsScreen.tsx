import { DEFAULT_RULES } from "@frisch-whist/engine";
import { View } from "react-native";

import { AppButton, ChoiceGroup, ScreenContainer, Section } from "../components";
import { LANGUAGES, LANGUAGE_CODES, useI18n } from "../i18n";
import { ANIMATION_SPEEDS, APPEARANCES, DECK_COLORS, useSettings } from "../settings";
import { useTheme } from "../theme";

import { CardBackPicker } from "./CardBackPicker";
import { HouseRulesPicker } from "./HouseRulesPicker";

export function SettingsScreen() {
  const { t, language, setLanguage } = useI18n();
  const { settings, update } = useSettings();
  const { spacing } = useTheme();
  return (
    <ScreenContainer>
      <View style={{ gap: spacing.xl }}>
        <ChoiceGroup
          testID="settings-language"
          title={t("settings.language")}
          choices={LANGUAGE_CODES.map((code) => ({
            value: code,
            label: LANGUAGES[code].nativeName,
          }))}
          selected={language}
          onSelect={(code) => void setLanguage(code)}
        />
        <ChoiceGroup
          testID="settings-appearance"
          title={t("settings.appearance.title")}
          choices={APPEARANCES.map((value) => ({
            value,
            label: t(`settings.appearance.${value}`),
          }))}
          selected={settings.appearance}
          onSelect={(appearance) => {
            update({ appearance });
          }}
        />
        <ChoiceGroup
          testID="settings-animation-speed"
          title={t("settings.animationSpeed.title")}
          choices={ANIMATION_SPEEDS.map((value) => ({
            value,
            label: t(`settings.animationSpeed.${value}`),
          }))}
          selected={settings.animationSpeed}
          onSelect={(animationSpeed) => {
            update({ animationSpeed });
          }}
        />
        {(["sound", "haptics"] as const).map((setting) => (
          <ChoiceGroup
            key={setting}
            testID={`settings-${setting}`}
            title={t(`settings.${setting}`)}
            layout="row"
            choices={[
              { value: "on", label: t("settings.on") },
              { value: "off", label: t("settings.off") },
            ]}
            selected={settings[setting] ? "on" : "off"}
            onSelect={(value) => {
              update({ [setting]: value === "on" });
            }}
          />
        ))}
        <Section testID="settings-tips" title={t("settings.tips.title")}>
          <AppButton
            testID="settings-tips-again"
            title={t("settings.tips.showAgain")}
            // Nothing seen yet: they will all show anyway.
            disabled={settings.seenTips.length === 0}
            onPress={() => {
              update({ seenTips: [] });
            }}
          />
        </Section>
        <CardBackPicker
          t={t}
          selected={settings.cardBack}
          onSelect={(cardBack) => {
            update({ cardBack });
          }}
        />
        <ChoiceGroup
          testID="settings-deck-colors"
          title={t("settings.deckColors.title")}
          choices={DECK_COLORS.map((value) => ({
            value,
            label: t(`settings.deckColors.${value}`),
          }))}
          selected={settings.deckColors}
          onSelect={(deckColors) => {
            update({ deckColors });
          }}
        />
        <Section testID="settings-house-rules" title={t("settings.houseRules.title")}>
          <HouseRulesPicker
            t={t}
            rules={settings.houseRules}
            onChange={(rule, value) => {
              update({ houseRules: { ...settings.houseRules, [rule]: value } });
            }}
            onReset={() => {
              update({ houseRules: DEFAULT_RULES });
            }}
          />
        </Section>
      </View>
    </ScreenContainer>
  );
}
