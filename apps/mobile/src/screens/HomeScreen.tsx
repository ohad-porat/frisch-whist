import { StyleSheet, View } from "react-native";

import { AppButton, AppText, ScreenContainer } from "../components";
import { useSavedGame } from "../game/savedGames";
import { useI18n } from "../i18n";
import type { ScreenProps } from "../navigation/types";
import { useTheme } from "../theme";

export function HomeScreen({ navigation }: ScreenProps<"Home">) {
  const { t } = useI18n();
  const { spacing } = useTheme();
  // A game in progress (A-16) becomes the main choice.
  const savedGame = useSavedGame();
  const resumable = savedGame != null;
  return (
    <ScreenContainer centered headerless>
      <View style={[styles.header, { gap: spacing.sm, marginBottom: spacing.lg }]}>
        <AppText variant="title" style={styles.centerText}>
          {t("app.title")}
        </AppText>
        <AppText muted style={styles.centerText}>
          {t("home.subtitle")}
        </AppText>
      </View>
      <View style={{ gap: spacing.sm }}>
        {resumable ? (
          <AppButton
            testID="home-continue"
            variant="primary"
            title={t("home.continue")}
            onPress={() => {
              navigation.navigate("Game", savedGame);
            }}
          />
        ) : null}
        <AppButton
          testID="home-new-game"
          variant={resumable ? "secondary" : "primary"}
          title={t("screens.newGame")}
          onPress={() => {
            navigation.navigate("NewGame");
          }}
        />
        <AppButton
          testID="home-rules"
          title={t("screens.rules")}
          onPress={() => {
            navigation.navigate("Rules");
          }}
        />
        <AppButton
          testID="home-settings"
          title={t("screens.settings")}
          onPress={() => {
            navigation.navigate("Settings");
          }}
        />
        <AppButton
          testID="home-about"
          title={t("screens.about")}
          onPress={() => {
            navigation.navigate("About");
          }}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: "center" },
  centerText: { textAlign: "center" },
});
