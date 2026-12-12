import { Pressable, View } from "react-native";

import { CardBack } from "../cards";
import { AppText } from "../components";
import { type Translate, useTextLayout } from "../i18n";
import { CARD_BACKS, type CardBack as CardBackColor } from "../settings";
import { useTheme } from "../theme";

const PREVIEW_WIDTH = 72;
/** Room for the outline around the selected back. */
const OUTLINE_WIDTH = 3;
const OUTLINE_GAP = 3;

interface CardBackPickerProps {
  readonly t: Translate;
  readonly selected: CardBackColor;
  readonly onSelect: (color: CardBackColor) => void;
}

/**
 * The card back setting (A-09): the backs themselves are the choices. The
 * selected one is outlined in the primary colour and its name is bold.
 */
export function CardBackPicker({ t, selected, onSelect }: CardBackPickerProps) {
  const { colors, spacing, radius } = useTheme();
  const { rowDirection } = useTextLayout();
  const title = t("settings.cardBack.title");
  return (
    <View style={{ gap: spacing.sm }} accessibilityRole="radiogroup" accessibilityLabel={title}>
      <AppText variant="heading">{title}</AppText>
      <View style={{ flexDirection: rowDirection, gap: spacing.lg }}>
        {CARD_BACKS.map((color) => {
          const isSelected = color === selected;
          return (
            <Pressable
              key={color}
              testID={`settings-card-back-${color}`}
              accessibilityRole="radio"
              accessibilityLabel={t(`settings.cardBack.${color}`)}
              accessibilityState={{ selected: isSelected, checked: isSelected }}
              onPress={() => {
                if (!isSelected) {
                  onSelect(color);
                }
              }}
              style={({ pressed }) => ({
                alignItems: "center",
                gap: spacing.xs,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <View
                style={{
                  padding: OUTLINE_GAP,
                  borderWidth: OUTLINE_WIDTH,
                  borderRadius: radius.md,
                  borderColor: isSelected ? colors.primary : "transparent",
                }}
              >
                <CardBack color={color} width={PREVIEW_WIDTH} />
              </View>
              <AppText variant={isSelected ? "label" : "body"} muted={!isSelected}>
                {t(`settings.cardBack.${color}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
