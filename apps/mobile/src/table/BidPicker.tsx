import { type Action, type Bid, NO_TRUMP, STRAINS } from "@frisch-whist/engine";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { bidGrid, chooseNumber, chooseStrain, initialBid, legalBids } from "../game/bidPicker";
import { suitColor } from "../cards";
import { bidName, strainName, useI18n } from "../i18n";
import { useSettings } from "../settings";
import { useTheme } from "../theme";

import { shortBidText, strainSymbol } from "./bidText";
import { PickerButton, TableButton, TablePanel } from "./TablePanel";
import { TableText } from "./TableText";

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
  const { settings } = useSettings();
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

const styles = StyleSheet.create({
  row: { justifyContent: "center" },
});
