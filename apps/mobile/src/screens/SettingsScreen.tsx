import { View } from "react-native";

import { ChoiceGroup, ScreenContainer } from "../components";
import { LANGUAGES, LANGUAGE_CODES, useI18n } from "../i18n";
import { ANIMATION_SPEEDS, APPEARANCES, useSettings } from "../settings";
import { useTheme } from "../theme";

// The sound setting is saved but not shown until there are sounds (Phase 6).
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
      </View>
    </ScreenContainer>
  );
}
