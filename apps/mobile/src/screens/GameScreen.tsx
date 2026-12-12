import { StyleSheet, View } from "react-native";

import { AppText, ScreenContainer } from "../components";
import { useI18n } from "../i18n";
import { useTheme } from "../theme";

// Placeholder until the table layout (A-10).
export function GameScreen() {
  const { t } = useI18n();
  const { colors, radius, spacing } = useTheme();
  return (
    <ScreenContainer>
      <View
        style={[
          styles.table,
          { backgroundColor: colors.table, borderRadius: radius.md, padding: spacing.lg },
        ]}
      >
        <AppText style={[styles.centerText, { color: colors.onTable }]}>
          {t("gameScreen.comingSoon")}
        </AppText>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  table: { flex: 1, alignItems: "center", justifyContent: "center" },
  centerText: { textAlign: "center" },
});
