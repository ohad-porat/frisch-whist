import type { Action, PlayerView } from "@frisch-whist/engine";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import {
  DECLARATION_VALUES,
  type DeclarationOutcome,
  declarationOutcome,
  forbiddenValue,
  legalDeclarations,
} from "../game/declarationPicker";
import { type Translate, useI18n } from "../i18n";
import { useTheme } from "../theme";

import { PickerButton, TableButton, TablePanel } from "./TablePanel";
import { TableText } from "./TableText";

/** 0–6 on the first row and 7–13 on the second, so 14 buttons fit a small phone. */
const ROW_LENGTH = 7;

interface DeclarationPanelProps {
  readonly view: PlayerView;
  /** The human's legal actions: a `declare` for every value they may choose. */
  readonly legal: readonly Action[];
  /** The trump, such as "Trump ♠": the panel hides the middle of the table. */
  readonly trump: string;
  /** The declarations so far, as one line, such as "Right 7 · Across 2". */
  readonly soFar: string;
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
 * The human's declaration (A-14): numbers 0 to 13, only the legal ones open,
 * and a Declare button that names the choice. Nothing is chosen at first,
 * so the picker does not hint at a value. One line under the numbers keeps
 * the panel's height steady: before a choice it names the forbidden value
 * (last declarer) or asks for a number; after it, what the choice leads to:
 * the running total, or the final total and whether the round is Over or
 * Under.
 */
export function DeclarationPanel({ view, legal, trump, soFar, onDeclare }: DeclarationPanelProps) {
  const { t, direction } = useI18n();
  const { spacing } = useTheme();
  const open = useMemo(() => legalDeclarations(legal), [legal]);
  const forbidden = forbiddenValue(open);
  const [choice, setChoice] = useState<number | null>(null);
  // Before a choice the line above already shows the total.
  const outcome = choice === null ? null : declarationOutcome(view, choice);
  const row = [
    styles.row,
    { flexDirection: direction === "rtl" ? "row-reverse" : "row", gap: spacing.xs },
  ] as const;
  const rows = [DECLARATION_VALUES.slice(0, ROW_LENGTH), DECLARATION_VALUES.slice(ROW_LENGTH)];

  return (
    <TablePanel testID="declaration-panel">
      <TableText variant="label">{t("gameScreen.declarationPanel.title", { trump })}</TableText>
      {soFar !== "" && <TableText testID="declaration-so-far">{soFar}</TableText>}
      {/* The two rows sit closer than the panel's other lines, to fit a small phone. */}
      <View style={{ gap: spacing.xs }}>
        {rows.map((values) => (
          <View key={values[0]} style={row}>
            {values.map((tricks) => (
              <PickerButton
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
          </View>
        ))}
      </View>
      {/* One line, so the panel keeps its height when a number is chosen. */}
      <TableText testID="declaration-status" highlight={outcome !== null}>
        {outcome !== null
          ? outcomeText(t, outcome)
          : forbidden !== null
            ? t("gameScreen.declarationPanel.forbidden", { value: forbidden })
            : t("gameScreen.declarationPanel.hint")}
      </TableText>
      <TableButton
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
    </TablePanel>
  );
}

const styles = StyleSheet.create({
  row: { justifyContent: "center" },
});
