import { View } from "react-native";

import { AppButton, AppText, ScreenContainer } from "../components";
import { LANGUAGES, LANGUAGE_CODES, useI18n } from "../i18n";
import { useTheme } from "../theme";

// Language only for now; the other settings come in A-07.
export function SettingsScreen() {
  const { t, language, setLanguage } = useI18n();
  const { spacing } = useTheme();
  return (
    <ScreenContainer>
      <AppText variant="heading">{t("settings.language")}</AppText>
      <View style={{ gap: spacing.sm }}>
        {LANGUAGE_CODES.map((code) => (
          <AppButton
            key={code}
            testID={`settings-language-${code}`}
            title={LANGUAGES[code].nativeName}
            variant={code === language ? "primary" : "secondary"}
            selected={code === language}
            onPress={() => {
              if (code !== language) {
                void setLanguage(code);
              }
            }}
          />
        ))}
      </View>
    </ScreenContainer>
  );
}
