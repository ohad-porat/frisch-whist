import { View } from "react-native";

import { AppText, ScreenContainer } from "../components";
import { useI18n } from "../i18n";
import { useTheme } from "../theme";

/** Sections of the rules summary, in reading order (keys under `rules`). */
const RULE_SECTIONS = [
  "overview",
  "auction",
  "frisch",
  "declarations",
  "play",
  "scoring",
  "cancelled",
  "end",
] as const;

// A short summary of docs/RULES.md with the default rules.
export function RulesScreen() {
  const { t } = useI18n();
  const { spacing } = useTheme();
  return (
    <ScreenContainer>
      <AppText muted>{t("rules.intro")}</AppText>
      {RULE_SECTIONS.map((section) => (
        <View key={section} style={{ gap: spacing.xs }}>
          <AppText variant="heading">{t(`rules.${section}.title`)}</AppText>
          <AppText>{t(`rules.${section}.body`)}</AppText>
        </View>
      ))}
    </ScreenContainer>
  );
}
