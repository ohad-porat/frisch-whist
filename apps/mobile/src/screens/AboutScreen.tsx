import appJson from "../../app.json";
import { AppButton, AppText, ScreenContainer } from "../components";
import { DEFAULT_GAME_SETUP, newGameSeed } from "../game/newGameForm";
import { useI18n } from "../i18n";
import type { ScreenProps } from "../navigation/types";
import { useSettings } from "../settings";

export function AboutScreen({ navigation }: ScreenProps<"About">) {
  const { t } = useI18n();
  const { settings } = useSettings();
  return (
    <ScreenContainer>
      <AppText variant="heading">{t("app.title")}</AppText>
      <AppText>{t("about.description")}</AppText>
      <AppText muted>{t("about.cardCredit")}</AppText>
      <AppText muted>{t("about.fontCredit")}</AppText>
      <AppText muted>{t("about.version", { version: appJson.expo.version })}</AppText>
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
