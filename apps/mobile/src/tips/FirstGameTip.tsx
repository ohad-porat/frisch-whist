import { Modal, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { AppButton, AppText } from "../components";
import { useI18n } from "../i18n";
import { useSettings } from "../settings";
import { useTheme } from "../theme";

import { TIP_IDS, type TipId, withTipSeen } from "./tips";

/**
 * The tip for the stage the human has just reached, unless they have seen it
 * (R-05). It sits at the top, so the hand and the controls it is about stay in
 * view. The game is waiting for the human at every stage, so nothing moves
 * behind it. The first tip can also skip all the others.
 */
export function FirstGameTip({ tip }: { readonly tip: TipId | null }) {
  const { t } = useI18n();
  const { settings, update } = useSettings();
  const { colors, radius, spacing } = useTheme();
  const { seenTips } = settings;
  if (tip === null || seenTips.includes(tip)) {
    return null;
  }
  const close = () => {
    update({ seenTips: withTipSeen(seenTips, tip) });
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      {/* A modal is a separate native view: it needs its own safe-area insets. */}
      <SafeAreaProvider>
        <View style={[StyleSheet.absoluteFill, styles.dim]} />
        <SafeAreaView style={{ padding: spacing.md }}>
          <View
            testID={`tip-${tip}`}
            accessibilityViewIsModal
            style={{
              backgroundColor: colors.background,
              borderRadius: radius.panel,
              padding: spacing.md,
              gap: spacing.md,
            }}
          >
            <AppText variant="heading">{t(`tips.${tip}.title`)}</AppText>
            <AppText>{t(`tips.${tip}.body`)}</AppText>
            <View style={{ gap: spacing.sm }}>
              <AppButton
                testID="tip-close"
                variant="primary"
                title={t("tips.close")}
                onPress={close}
              />
              {seenTips.length === 0 && (
                <AppButton
                  testID="tip-skip"
                  title={t("tips.skip")}
                  onPress={() => {
                    update({ seenTips: TIP_IDS });
                  }}
                />
              )}
            </View>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { backgroundColor: "rgba(0, 0, 0, 0.4)" },
});
