import type { Action, PlayerView } from "@frisch-whist/engine";
import { useMemo, useState } from "react";

import {
  DECLARATION_VALUES,
  type DeclarationOutcome,
  declarationOutcome,
  declarationsSoFar,
  forbiddenValue,
  legalDeclarations,
} from "../game/declarationPicker";
import { AppText } from "../components/AppText";
import { type Translate, useI18n } from "../i18n";

import { ChoiceRow, ChoiceRows, Sheet, SheetButton, SheetChoice, SheetHeader } from "./Sheet";

/** 0–6 on the first row and 7–13 on the second, so 14 buttons fit a small phone. */
const ROW_LENGTH = 7;

interface DeclarationPanelProps {
  readonly view: PlayerView;
  /** The human's legal actions: a `declare` for every value they may choose. */
  readonly legal: readonly Action[];
  /** The trump, such as "Trump ♠": the sheet hides the middle of the table. */
  readonly trump: string;
  readonly onDeclare: (tricks: number) => void;
}

function outcomeText(t: Translate, outcome: DeclarationOutcome): string {
  if (outcome.kind === "partial") {
    return t("gameScreen.declarationPanel.partial", {
      total: outcome.total,
      count: outcome.remaining,
    });
  }
  return t(
    outcome.type === "over"
      ? "gameScreen.declarationPanel.finalOver"
      : "gameScreen.declarationPanel.finalUnder",
    { total: outcome.total, by: outcome.by },
  );
}

/**
 * The human's declaration (A-14), on a sheet like the bid's (A-26): the
 * total declared so far (who declared what is on the opponents' pills),
 * then numbers 0 to 13, only the legal ones open,
 * and a Declare button that names the choice. Nothing is chosen at first,
 * so the picker does not hint at a value. One line under the numbers keeps
 * the panel's height steady: before a choice it names the forbidden value
 * (last declarer) or asks for a number; after it, what the choice leads to:
 * the running total, or the final total and whether the round is Over or
 * Under.
 */
export function DeclarationPanel({ view, legal, trump, onDeclare }: DeclarationPanelProps) {
  const { t } = useI18n();
  const declared = declarationsSoFar(view);
  const total = declared.reduce((sum, entry) => sum + entry.tricks, 0);
  const open = useMemo(() => legalDeclarations(legal), [legal]);
  const forbidden = forbiddenValue(open);
  const [choice, setChoice] = useState<number | null>(null);
  // Before a choice the line above already shows the total.
  const outcome = choice === null ? null : declarationOutcome(view, choice);
  const rows = [DECLARATION_VALUES.slice(0, ROW_LENGTH), DECLARATION_VALUES.slice(ROW_LENGTH)];

  return (
    <Sheet testID="declaration-panel">
      <SheetHeader>
        <AppText variant="heading">{t("gameScreen.declarationPanel.title", { trump })}</AppText>
        {declared.length > 0 && (
          <AppText testID="declaration-so-far" variant="caption" muted>
            {t("gameScreen.declarationPanel.totalSoFar", { total })}
          </AppText>
        )}
      </SheetHeader>
      <ChoiceRows>
        {rows.map((values) => (
          <ChoiceRow key={values[0]}>
            {values.map((tricks) => (
              <SheetChoice
                key={tricks}
                testID={`declare-${String(tricks)}`}
                label={String(tricks)}
                accessibilityLabel={String(tricks)}
                selected={choice === tricks}
                disabled={!open.has(tricks)}
                onPress={() => {
                  setChoice(tricks);
                }}
              />
            ))}
          </ChoiceRow>
        ))}
      </ChoiceRows>
      {/* One line, so the sheet keeps its height when a number is chosen. */}
      <AppText testID="declaration-status" variant="caption" muted={outcome === null}>
        {outcome !== null
          ? outcomeText(t, outcome)
          : forbidden !== null
            ? t("gameScreen.declarationPanel.forbidden", { value: forbidden })
            : t("gameScreen.declarationPanel.hint")}
      </AppText>
      <ChoiceRow>
        <SheetButton
          testID="declaration-submit"
          primary
          disabled={choice === null}
          title={
            choice === null
              ? t("gameScreen.declarationPanel.choose")
              : t("gameScreen.declarationPanel.declare", { count: choice })
          }
          accessibilityLabel={
            choice === null
              ? t("gameScreen.declarationPanel.choose")
              : t("gameScreen.declarationPanel.declare", { count: choice })
          }
          onPress={() => {
            if (choice !== null) {
              onDeclare(choice);
            }
          }}
        />
      </ChoiceRow>
    </Sheet>
  );
}
