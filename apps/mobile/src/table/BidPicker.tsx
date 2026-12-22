import { type Action, type Bid, NO_TRUMP, STRAINS } from "@frisch-whist/engine";
import { useMemo, useState } from "react";

import { bidGrid, chooseNumber, chooseStrain, initialBid, legalBids } from "../game/bidPicker";
import { suitColorOn } from "../cards";
import { AppText } from "../components/AppText";
import { bidName, strainName, useI18n } from "../i18n";
import { useSettings } from "../settings";
import { useTheme } from "../theme";

import { shortBidText, strainSymbol } from "./bidText";
import {
  ChoiceGap,
  ChoiceRow,
  Sheet,
  SheetButton,
  SheetChoice,
  SheetHeader,
  SheetSection,
} from "./Sheet";

/** Numbers and strains alike: at most this many choices in a row. */
const PER_ROW = 5;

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
  const { settings } = useSettings();
  const { scheme } = useTheme();
  const bids = useMemo(() => legalBids(legal), [legal]);
  const grid = useMemo(() => bidGrid(bids), [bids]);
  const [choice, setChoice] = useState<Bid | null>(() => initialBid(bids));

  return (
    <Sheet testID="bid-picker">
      <SheetHeader>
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
      </SheetHeader>
      <SheetSection title={t("gameScreen.bidPicker.tricks")}>
        {rowsOf(grid.numbers).map((numbers) => (
          <ChoiceRow key={numbers[0]}>
            {numbers.map((tricks) => (
              <SheetChoice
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
              <ChoiceGap key={`gap-${String(gap)}`} />
            ))}
          </ChoiceRow>
        ))}
      </SheetSection>
      <SheetSection title={t("gameScreen.bidPicker.trump")}>
        <ChoiceRow>
          {STRAINS.map((strain) => (
            <SheetChoice
              key={strain}
              testID={`bid-strain-${String(strain)}`}
              label={strainSymbol(t, strain)}
              // Suits in their colours, two or four (A-18), in shades that show on the button.
              labelColor={
                strain === NO_TRUMP
                  ? undefined
                  : suitColorOn(
                      choice?.strain === strain ? "gold" : scheme,
                      strain,
                      settings.deckColors,
                    )
              }
              accessibilityLabel={strainName(t, strain)}
              selected={choice?.strain === strain}
              disabled={choice === null || !grid.isLegal({ tricks: choice.tricks, strain })}
              onPress={() => {
                setChoice((current) => chooseStrain(current, strain, grid));
              }}
            />
          ))}
        </ChoiceRow>
      </SheetSection>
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
    </Sheet>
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
