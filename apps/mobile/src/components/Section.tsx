import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { useTheme } from "../theme";

import { AppText } from "./AppText";

interface SectionProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly testID?: string;
}

/**
 * A titled, outlined group of controls, so it is clear where one part of a
 * form ends and the next begins. Controls inside use `label` titles.
 */
export function Section({ title, children, testID }: SectionProps) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View
      testID={testID}
      style={[
        styles.box,
        {
          borderColor: colors.border,
          borderRadius: radius.panel,
          padding: spacing.md,
          gap: spacing.md,
        },
      ]}
    >
      <AppText variant="heading">{title}</AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: StyleSheet.hairlineWidth },
});
