import { FRISCH_CARD_COUNT } from "@frisch-whist/engine";

import type { FrischInfo } from "../game/frischSelection";
import { useI18n } from "../i18n";

import { TableButton, TablePanel } from "./TablePanel";
import { TableText } from "./TableText";

interface FrischPanelProps {
  readonly frisch: FrischInfo;
  /** How many cards are raised in the hand. */
  readonly chosen: number;
  readonly onConfirm: () => void;
}

/**
 * The human's choice in a frisch (A-13): which frisch, where the cards go,
 * how many are chosen, and the button that passes them. The cards
 * themselves are picked in the hand below, so they stay in view.
 */
export function FrischPanel({ frisch, chosen, onConfirm }: FrischPanelProps) {
  const { t } = useI18n();
  return (
    <TablePanel testID="frisch-panel">
      <TableText variant="label">
        {t("gameScreen.frischPanel.title", {
          number: frisch.number,
          direction: t(`game.frischDirections.${frisch.direction}`),
        })}
      </TableText>
      <TableText>{t("gameScreen.frischPanel.hint")}</TableText>
      <TableText testID="frisch-count" highlight={chosen === FRISCH_CARD_COUNT}>
        {t("gameScreen.frischPanel.count", { count: chosen, total: FRISCH_CARD_COUNT })}
      </TableText>
      <TableButton
        testID="frisch-confirm"
        primary
        disabled={chosen !== FRISCH_CARD_COUNT}
        title={t("gameScreen.frischPanel.confirm")}
        accessibilityLabel={t("gameScreen.frischPanel.confirm")}
        onPress={onConfirm}
      />
    </TablePanel>
  );
}
