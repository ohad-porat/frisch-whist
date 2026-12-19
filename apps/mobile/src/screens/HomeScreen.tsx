import { StyleSheet, View, useWindowDimensions } from "react-native";

import { Mascot } from "../brand";
import { AppButton, AppText, ScreenContainer } from "../components";
import { useSavedGame } from "../game/savedGames";
import { useI18n, useTextLayout } from "../i18n";
import type { ScreenProps } from "../navigation/types";
import { useTheme } from "../theme";

import { savedGameText } from "./savedGameText";

/** The mascot's height in the design (A-24); smaller on a short screen. */
const MASCOT_HEIGHT = 264;
/** The most of the screen's height the mascot takes, so the menu fits without scrolling. */
const MASCOT_SHARE = 0.3;

export function HomeScreen({ navigation }: ScreenProps<"Home">) {
  const { t } = useI18n();
  const { spacing } = useTheme();
  const { height } = useWindowDimensions();
  const { rowDirection } = useTextLayout();
  // A game in progress (A-16) becomes the main choice.
  const savedGame = useSavedGame();
  return (
    <ScreenContainer headerless>
      <View style={[styles.header, { gap: spacing.sm, paddingVertical: spacing.lg }]}>
        <Mascot testID="home-mascot" height={Math.min(MASCOT_HEIGHT, height * MASCOT_SHARE)} />
        <AppText variant="title" style={styles.centerText}>
          {t("app.title")}
        </AppText>
        <AppText muted style={styles.centerText}>
          {t("home.subtitle")}
        </AppText>
      </View>
      <View style={{ gap: spacing.sm }}>
        {savedGame == null ? null : (
          <AppButton
            testID="home-continue"
            variant="primary"
            size="large"
            title={t("home.continue")}
            subtitle={savedGameText(t, savedGame.summary)}
            onPress={() => {
              navigation.navigate("Game", savedGame.game);
            }}
          />
        )}
        <AppButton
          testID="home-new-game"
          variant={savedGame == null ? "primary" : "secondary"}
          size="large"
          title={t("screens.newGame")}
          onPress={() => {
            navigation.navigate("NewGame");
          }}
        />
        {/* In reading order: Rules first, on the side text starts. */}
        <View style={{ flexDirection: rowDirection, gap: spacing.sm }}>
          <View style={styles.cell}>
            <AppButton
              testID="home-rules"
              size="medium"
              title={t("screens.rules")}
              onPress={() => {
                navigation.navigate("Rules");
              }}
            />
          </View>
          <View style={styles.cell}>
            <AppButton
              testID="home-settings"
              size="medium"
              title={t("screens.settings")}
              onPress={() => {
                navigation.navigate("Settings");
              }}
            />
          </View>
          <View style={styles.cell}>
            <AppButton
              testID="home-about"
              size="medium"
              title={t("screens.about")}
              onPress={() => {
                navigation.navigate("About");
              }}
            />
          </View>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  // Takes the height the menu leaves, with its content in the middle.
  header: { flex: 1, alignItems: "center", justifyContent: "center" },
  centerText: { textAlign: "center" },
  cell: { flex: 1 },
});
