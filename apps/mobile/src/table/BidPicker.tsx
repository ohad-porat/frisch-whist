import { type Action, type Bid, STRAINS, type Strain, Suit } from "@frisch-whist/engine";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { bidGrid, chooseNumber, chooseStrain, initialBid, legalBids } from "../game/bidPicker";
import { bidName, strainName, useI18n } from "../i18n";
import { MIN_TOUCH_SIZE, useTheme } from "../theme";

import { shortBidText, strainSymbol } from "./bidText";
import { TableButton, TablePanel } from "./TablePanel";
import { TableText } from "./TableText";

/** Red suits get the card colour, so the symbols read as on the cards. */
const RED_SUIT = "#c62828";
const DISABLED_OPACITY = 0.35;
const PRESSED_OPACITY = 0.7;

interface BidPickerProps {
  /** The human's legal actions: a pass and the bids they may make. */
  readonly legal: readonly Action[];
  /** The calls of this auction so far, as one line; empty before the first. */
  readonly history: string;
  /** The cards received in the frisch just played, as one line; empty if none (A-13). */
  readonly received: string;
  readonly onBid: (bid: Bid) => void;
  readonly onPass: () => void;
}

/**
 * The human's turn in the auction (A-12): a row of numbers, a row of
 * strains, and Pass or Bid. Only legal choices can be picked; the bid is
 * sent only from the Bid button, which names it, so one stray tap does not
 * commit to a contract.
 *
 * The rows run in the language's reading direction, unlike the table around
 * them, whose sides never flip.
 */
export function BidPicker({ legal, history, received, onBid, onPass }: BidPickerProps) {
  const { t, direction } = useI18n();
  const { spacing } = useTheme();
  const bids = useMemo(() => legalBids(legal), [legal]);
  const grid = useMemo(() => bidGrid(bids), [bids]);
  const [choice, setChoice] = useState<Bid | null>(() => initialBid(bids));
  const rowDirection = direction === "rtl" ? "row-reverse" : "row";
  const row = [styles.row, { flexDirection: rowDirection, gap: spacing.xs }] as const;

  return (
    <TablePanel testID="bid-picker">
      <TableText variant="label">{t("gameScreen.bidPicker.title")}</TableText>
      {received !== "" && (
        <TableText testID="bid-received" highlight>
          {received}
        </TableText>
      )}
      {history !== "" && <TableText testID="bid-history">{history}</TableText>}
      <View style={row}>
        {grid.numbers.map((tricks) => (
          <PickerButton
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
      </View>
      <View style={row}>
        {STRAINS.map((strain) => (
          <PickerButton
            key={strain}
            testID={`bid-strain-${String(strain)}`}
            label={strainSymbol(t, strain)}
            labelColor={isRed(strain) ? RED_SUIT : undefined}
            accessibilityLabel={strainName(t, strain)}
            selected={choice?.strain === strain}
            disabled={choice === null || !grid.isLegal({ tricks: choice.tricks, strain })}
            onPress={() => {
              setChoice((current) => chooseStrain(current, strain, grid));
            }}
          />
        ))}
      </View>
      <View style={row}>
        <TableButton
          testID="bid-pass"
          title={t("gameScreen.bidPicker.pass")}
          accessibilityLabel={t("gameScreen.bidPicker.pass")}
          onPress={onPass}
        />
        <TableButton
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
      </View>
    </TablePanel>
  );
}

function isRed(strain: Strain): boolean {
  return strain === Suit.Hearts || strain === Suit.Diamonds;
}

interface PickerButtonProps {
  readonly label: string;
  readonly accessibilityLabel: string;
  readonly labelColor?: string | undefined;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly onPress: () => void;
  readonly testID: string;
}

/** One number or strain: white like a card, the chosen one in the app colour. */
function PickerButton({
  label,
  accessibilityLabel,
  labelColor,
  selected,
  disabled,
  onPress,
  testID,
}: PickerButtonProps) {
  const { colors, radius, typography } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pickerButton,
        {
          borderRadius: radius.sm,
          backgroundColor: selected ? colors.tableHighlight : "#ffffff",
          opacity: disabled ? DISABLED_OPACITY : pressed ? PRESSED_OPACITY : 1,
        },
      ]}
    >
      <Text style={[typography.button, { color: labelColor ?? "#1b1b1b" }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { justifyContent: "center" },
  pickerButton: {
    flex: 1,
    maxWidth: 52,
    minHeight: MIN_TOUCH_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
});
