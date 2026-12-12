import appJson from "../../app.json";
import { AppButton, AppText, ScreenContainer } from "../components";
import { useI18n } from "../i18n";
import type { ScreenProps } from "../navigation/types";

export function AboutScreen({ navigation }: ScreenProps<"About">) {
  const { t } = useI18n();
  return (
    <ScreenContainer>
      <AppText variant="heading">{t("app.title")}</AppText>
      <AppText>{t("about.description")}</AppText>
      <AppText muted>{t("about.cardCredit")}</AppText>
      <AppText muted>{t("about.version", { version: appJson.expo.version })}</AppText>
      {__DEV__ && (
        <>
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
