import { AppButton, AppText, ScreenContainer } from "../components";
import { useI18n } from "../i18n";
import type { ScreenProps } from "../navigation/types";

// Placeholder until the game setup screen (A-08).
export function NewGameScreen({ navigation }: ScreenProps<"NewGame">) {
  const { t } = useI18n();
  return (
    <ScreenContainer>
      <AppText muted>{t("newGame.comingSoon")}</AppText>
      <AppButton
        testID="new-game-start"
        variant="primary"
        title={t("newGame.start")}
        onPress={() => {
          navigation.navigate("Game");
        }}
      />
    </ScreenContainer>
  );
}
