import { Linking } from "react-native";

import appJson from "../../app.json";
import { AppButton, AppText, ScreenContainer } from "../components";
import { DEFAULT_GAME_SETUP, newGameSeed } from "../game/newGameForm";
import { useI18n } from "../i18n";
import type { ScreenProps } from "../navigation/types";
import { useSettings } from "../settings";

/** Published from `site/privacy`; each language has its own part of the page. */
const PRIVACY_POLICY_URL = "https://ohad-porat.github.io/frisch-whist/privacy/";

export function AboutScreen({ navigation }: ScreenProps<"About">) {
  const { t, language } = useI18n();
  const { settings } = useSettings();
  return (
    <ScreenContainer>
      <AppText variant="heading">{t("app.title")}</AppText>
      <AppText>{t("about.description")}</AppText>
      <AppText muted>{t("about.cardCredit")}</AppText>
      <AppText muted>{t("about.fontCredit")}</AppText>
      <AppText muted>{t("about.version", { version: appJson.expo.version })}</AppText>
      <AppButton
        testID="about-privacy"
        title={t("about.privacy")}
        onPress={() => {
          Linking.openURL(`${PRIVACY_POLICY_URL}#${language}`).catch((error: unknown) => {
            if (__DEV__) {
              console.warn("Could not open the privacy policy", error);
            }
          });
        }}
      />
      {__DEV__ && (
        <>
          <AppButton
            testID="about-watch-bots"
            title={t("about.watchBots")}
            onPress={() => {
              const setup = settings.lastGameSetup ?? DEFAULT_GAME_SETUP;
              navigation.navigate("Game", {
                setup: { ...setup, config: { ...setup.config, rules: settings.houseRules } },
                seed: newGameSeed(),
                botsOnly: true,
              });
            }}
          />
          <AppButton
            testID="about-card-gallery"
            title={t("about.cardGallery")}
            onPress={() => {
              navigation.navigate("CardGallery");
            }}
          />
          <AppButton
            testID="about-bot-bench"
            title={t("about.botBench")}
            onPress={() => {
              navigation.navigate("BotBench");
            }}
          />
        </>
      )}
    </ScreenContainer>
  );
}
