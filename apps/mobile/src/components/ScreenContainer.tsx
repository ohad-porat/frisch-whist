import type { ReactNode } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme } from "../theme";

interface ScreenContainerProps {
  readonly children: ReactNode;
  /** Center the content vertically (short screens such as home). */
  readonly centered?: boolean;
  /** The screen has no header, so pad the top safe area too. */
  readonly headerless?: boolean;
}

/**
 * Scrollable screen body on the theme background. A header already covers
 * the top safe area, so by default only the sides and bottom are padded.
 */
export function ScreenContainer({
  children,
  centered = false,
  headerless = false,
}: ScreenContainerProps) {
  const { colors, spacing } = useTheme();
  return (
    <SafeAreaView
      edges={headerless ? ["top", "left", "right", "bottom"] : ["left", "right", "bottom"]}
      style={[styles.fill, { backgroundColor: colors.background }]}
    >
      <ScrollView
        // A tap on a button works while the keyboard is open (e.g. "Start
        // game" after typing a number); a tap elsewhere still closes it.
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { padding: spacing.lg, gap: spacing.md },
          centered && styles.centered,
        ]}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1 },
  centered: { justifyContent: "center" },
});
