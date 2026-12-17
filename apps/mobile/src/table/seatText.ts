import type { Player } from "@frisch-whist/engine";

import type { SeatInfo, SeatStatus, TableSide, TrickCard } from "../game/table";
import { bidName, cardName } from "../i18n/engineText";
import type { Translate } from "../i18n/translate";
import type { PlayerNames } from "../names/names";

/**
 * The words of the table's seats and trick (A-10, A-18, A-21): players'
 * names, what a seat panel shows, and the one sentence a screen reader
 * reads for a seat or for the trick. No React here, so it is tested on its
 * own.
 */

/** Short seat names for the table, by side. */
export const SEAT_NAME_KEYS = {
  bottom: "gameScreen.seats.you",
  right: "gameScreen.seats.right",
  top: "gameScreen.seats.across",
  left: "gameScreen.seats.left",
} as const;

/** Where a side's player sits, in words, for screen readers. */
const SEAT_PLACE_KEYS = {
  bottom: "game.seats.you",
  right: "game.seats.right",
  top: "game.seats.across",
  left: "game.seats.left",
} as const;

/**
 * A player's name at the table: "You" for the viewer (the bottom side),
 * another player's name for this game, or their side without one.
 */
export function tableName(
  t: Translate,
  side: TableSide,
  player: Player,
  names: PlayerNames,
): string {
  const name = side === "bottom" ? "" : names[player];
  return name === "" ? t(SEAT_NAME_KEYS[side]) : name;
}

export function seatStatusText(t: Translate, status: SeatStatus): string | null {
  switch (status.kind) {
    case "none":
      return null;
    case "call":
      return status.call.kind === "pass" ? t("gameScreen.pass") : bidName(t, status.call.bid);
    case "choosing":
      return null;
    case "chosen":
      return t("gameScreen.chosen");
    case "declared":
      return t("gameScreen.declared", { count: status.tricks });
    case "tricks":
      return t("gameScreen.tricks", { won: status.won, declared: status.declared });
  }
}

/**
 * What the active line says: the human's turn, a bot thinking, or waiting
 * (a frisch choice, or a bot between moves). The viewer's seat is a bot in a
 * bots-only game, so "your turn" needs actual legal moves, not just the seat.
 */
export function activeText(t: Translate, seat: SeatInfo): string | null {
  if (!seat.isActive) {
    return null;
  }
  if (seat.isYourTurn) {
    return t("gameScreen.yourTurn");
  }
  return seat.isThinking ? t("gameScreen.thinking") : t("gameScreen.waiting");
}

/**
 * A seat in one sentence, for screen readers: name, where it sits (a name
 * alone does not say), badges, the phase's status, whose turn it is, the
 * score and, for opponents, the cards left.
 */
export function seatLabel(t: Translate, seat: SeatInfo, names: PlayerNames): string {
  const name = seat.side === "bottom" ? "" : names[seat.player];
  const parts = [
    name === "" ? t(SEAT_NAME_KEYS[seat.side]) : name,
    name === "" ? null : t(SEAT_PLACE_KEYS[seat.side]),
    seat.isDealer ? t("gameScreen.dealer") : null,
    seat.isContractor ? t("gameScreen.contractor") : null,
    seatStatusText(t, seat.status),
    activeText(t, seat),
    t("gameScreen.score", { score: seat.score }),
    seat.isViewer ? null : t("gameScreen.cardsLeft", { count: seat.cardsLeft }),
  ];
  return parts.filter((part) => part !== null).join(t("game.listSeparator"));
}

/** The trick in one sentence, for screen readers: who played what, in order. */
export function trickLabel(t: Translate, cards: readonly TrickCard[], names: PlayerNames): string {
  return t("gameScreen.trickLabel", {
    cards: cards
      .map(({ card, side, player }) =>
        t("gameScreen.trickCard", {
          player: tableName(t, side, player, names),
          card: cardName(t, card),
        }),
      )
      .join(t("game.listSeparator")),
  });
}
