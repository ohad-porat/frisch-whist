import { type Action, type Bid, NO_TRUMP, STRAINS } from "@frisch-whist/engine";
import { type ReactNode, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { bidGrid, chooseNumber, chooseStrain, initialBid, legalBids } from "../game/bidPicker";
import { suitColor } from "../cards";
import { AppText } from "../components/AppText";
import { useFont } from "../fonts";
import { bidName, strainName, useI18n } from "../i18n";
import { useSettings } from "../settings";
import { useMaxFontScale, useTheme } from "../theme";

import { shortBidText, strainSymbol } from "./bidText";

/** Numbers and strains alike: at most this many choices in a row. */
const PER_ROW = 5;
const CHOICE_HEIGHT = 48;
const ACTION_HEIGHT = 52;
const DISABLED_OPACITY = 0.35;
const PRESSED_OPACITY = 0.7;

interface BidPickerProps {
  /** The human's legal actions: a pass and the bids they may make. */
  readonly legal: readonly Action[];
  /** The bid to beat, or the minimum before anyone bid (A-26). */
  readonly toBeat: string;
  /** The cards received in the frisch just played, as one line; empty if none (A-13). */
  readonly received: string;
  readonly onBid: (bid: Bid) => void;
  readonly onPass: () => void;
}

/**
 * The human's turn in the auction (A-12), as a raised sheet in the page's
 * colours above the hand (A-26): the bid to beat, a grid of numbers, a row
 * of strains from low to high, and Pass or Bid. Only legal choices can be
 * picked; the bid is sent only from the Bid button, which names it, so one
 * stray tap does not commit to a contract.
 *
 * The rows run in the language's reading direction, unlike the table around
 * the sheet, whose sides never flip.
 */
export function BidPicker({ legal, toBeat, received, onBid, onPass }: BidPickerProps) {
  const { t } = useI18n();
  const { colors, radius, spacing } = useTheme();
  const { settings } = useSettings();
  const bids = useMemo(() => legalBids(legal), [legal]);
  const grid = useMemo(() => bidGrid(bids), [bids]);
  const [choice, setChoice] = useState<Bid | null>(() => initialBid(bids));

  return (
    <View
      testID="bid-picker"
      style={[
        styles.sheet,
        {
          backgroundColor: colors.background,
          borderRadius: radius.panel,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
          gap: spacing.md,
        },
      ]}
    >
      <View style={{ gap: spacing.xs }}>
        <AppText variant="heading">{t("gameScreen.bidPicker.title")}</AppText>
        {toBeat !== "" && (
          <AppText testID="bid-to-beat" variant="caption" muted>
            {toBeat}
          </AppText>
        )}
        {received !== "" && (
          <AppText testID="bid-received" variant="caption">
            {received}
          </AppText>
        )}
      </View>
      <Section title={t("gameScreen.bidPicker.tricks")}>
        {rowsOf(grid.numbers).map((numbers) => (
          <ChoiceRow key={numbers[0]}>
            {numbers.map((tricks) => (
              <Choice
                key={tricks}
                testID={`bid-number-${String(tricks)}`}
                label={String(tricks)}
                accessibilityLabel={String(tricks)}
                selected={choice?.tricks === tricks}
                disabled={!grid.isOpenNumber(tricks)}
                onPress={() => {
                  setChoice((current) => chooseNumber(current, tricks, grid));
                }}
              />
            ))}
            {Array.from({ length: PER_ROW - numbers.length }, (_, gap) => (
              <View key={`gap-${String(gap)}`} style={styles.gap} />
            ))}
          </ChoiceRow>
        ))}
      </Section>
      <Section title={t("gameScreen.bidPicker.trump")}>
        <ChoiceRow>
          {STRAINS.map((strain) => (
            <Choice
              key={strain}
              testID={`bid-strain-${String(strain)}`}
              label={strainSymbol(t, strain)}
              // Suits in their colour on the cards, two or four (A-18).
              labelColor={strain === NO_TRUMP ? undefined : suitColor(strain, settings.deckColors)}
              accessibilityLabel={strainName(t, strain)}
              selected={choice?.strain === strain}
              disabled={choice === null || !grid.isLegal({ tricks: choice.tricks, strain })}
              onPress={() => {
                setChoice((current) => chooseStrain(current, strain, grid));
              }}
            />
          ))}
        </ChoiceRow>
      </Section>
      <ChoiceRow>
        <SheetButton
          testID="bid-pass"
          title={t("gameScreen.bidPicker.pass")}
          accessibilityLabel={t("gameScreen.bidPicker.pass")}
          onPress={onPass}
        />
        <SheetButton
          testID="bid-submit"
          primary
          disabled={choice === null}
          title={t("gameScreen.bidPicker.bid", {
            bid: choice === null ? "" : shortBidText(t, choice),
          })}
          accessibilityLabel={t("gameScreen.bidPicker.bid", {
            bid: choice === null ? "" : bidName(t, choice),
          })}
          onPress={() => {
            if (choice !== null) {
              onBid(choice);
            }
          }}
        />
      </ChoiceRow>
    </View>
  );
}

/** `items` in rows of at most `PER_ROW`. */
function rowsOf<T>(items: readonly T[]): readonly (readonly T[])[] {
  const rows: T[][] = [];
  for (let start = 0; start < items.length; start += PER_ROW) {
    rows.push(items.slice(start, start + PER_ROW));
  }
  return rows;
}

function Section({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="tag" muted>
        {title}
      </AppText>
      {children}
    </View>
  );
}

/** A row in the reading direction. */
function ChoiceRow({ children }: { readonly children: ReactNode }) {
  const { direction } = useI18n();
  const { spacing } = useTheme();
  return (
    <View
      style={[
        styles.row,
        { flexDirection: direction === "rtl" ? "row-reverse" : "row", gap: spacing.sm },
      ]}
    >
      {children}
    </View>
  );
}

interface ChoiceProps {
  readonly label: string;
  readonly accessibilityLabel: string;
  readonly labelColor?: string | undefined;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly onPress: () => void;
  readonly testID: string;
}

/** One number or strain: on the surface colour, the chosen one in the accent. */
function Choice({
  label,
  accessibilityLabel,
  labelColor,
  selected,
  disabled,
  onPress,
  testID,
}: ChoiceProps) {
  const { colors, radius, typography } = useTheme();
  const maxFontScale = useMaxFontScale();
  const font = useFont();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        {
          borderRadius: radius.button,
          backgroundColor: selected ? colors.accent : colors.surface,
          borderColor: selected ? colors.accent : colors.border,
          opacity: disabled ? DISABLED_OPACITY : pressed ? PRESSED_OPACITY : 1,
        },
      ]}
    >
      <Text
        maxFontSizeMultiplier={maxFontScale}
        style={[
          typography.button,
          styles.choiceLabel,
          { color: selected ? colors.onAccent : (labelColor ?? colors.text) },
          font(typography.button.fontWeight, label),
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

interface SheetButtonProps {
  readonly title: string;
  readonly accessibilityLabel: string;
  readonly onPress: () => void;
  readonly primary?: boolean;
  readonly disabled?: boolean;
  readonly testID: string;
}

/** Pass, outlined, or Bid in the accent colour and wider, as it names the bid. */
function SheetButton({
  title,
  accessibilityLabel,
  onPress,
  primary = false,
  disabled = false,
  testID,
}: SheetButtonProps) {
  const { colors, radius, typography } = useTheme();
  const maxFontScale = useMaxFontScale();
  const font = useFont();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        {
          flex: primary ? 1.5 : 1,
          borderRadius: radius.button,
          backgroundColor: primary ? colors.accent : "transparent",
          borderColor: colors.textMuted,
          borderWidth: primary ? 0 : 1.5,
          opacity: disabled ? DISABLED_OPACITY : pressed ? PRESSED_OPACITY : 1,
        },
      ]}
    >
      <Text
        maxFontSizeMultiplier={maxFontScale}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          typography.button,
          { color: primary ? colors.onAccent : colors.text },
          font(typography.button.fontWeight, title),
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: {
    alignSelf: "stretch",
    // Raised off the felt.
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 12,
  },
  row: { alignSelf: "stretch" },
  choice: {
    flex: 1,
    height: CHOICE_HEIGHT,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  // Fills a short last row, so its cells line up with the row above.
  gap: { flex: 1 },
  choiceLabel: { fontSize: 19 },
  action: {
    height: ACTION_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
});
