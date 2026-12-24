import { FRISCH_CARD_COUNT, type Player } from "@frisch-whist/engine";

import {
  type SeatInfo,
  type SeatStatus,
  type TableSide,
  type TrickCard,
  type TurnHint,
  playerAt,
} from "../game/table";
import { bidName, cardName } from "../i18n/engineText";
import type { Translate } from "../i18n/translate";
import type { PlayerNames } from "../names/names";

import { SUIT_SYMBOLS, shortBidText } from "./bidText";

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

/** The opponents' sides in the order unnamed ones are numbered: play order, from the viewer. */
const NUMBERED_SIDES = ["right", "top", "left"] as const;

/**
 * Names for the table (A-25a). An opponent with no name is "Player 1",
 * "Player 2"… numbered among the unnamed ones only, in play order from the
 * viewer. The viewer stays unnamed: the table calls them "You".
 */
export function tableNames(t: Translate, given: PlayerNames, viewer: Player): PlayerNames {
  const names: [string, string, string, string] = [...given];
  let unnamed = 0;
  for (const side of NUMBERED_SIDES) {
    const player = playerAt(side, viewer);
    if (given[player].trim() === "") {
      unnamed += 1;
      names[player] = t("game.seats.numbered", { number: unnamed });
    }
  }
  return names;
}

/** How a seat pill is drawn: gold for the contract or a bid, else plain. */
export type PillTone = "gold" | "plain" | "muted";

export interface SeatPill {
  readonly text: string;
  readonly tone: PillTone;
}

/**
 * The pills in a seat's badge area (A-25a): dealer, then the contract once
 * the auction is won, or the player's call, frisch choice or declaration
 * (the contractor's in gold, in place of the contract pill), or Waiting
 * before their turn in the auction or the declaration (A-26). At most two.
 * The contract pill only says who holds it: its tricks are on the tricks
 * line, its trump in the middle of the table. A bid is short ("9♣"), to fit
 * the narrow panel.
 */
export function seatPills(t: Translate, seat: SeatInfo): readonly SeatPill[] {
  const pills: SeatPill[] = [];
  if (seat.isDealer) {
    pills.push({ text: t("gameScreen.dealer"), tone: "plain" });
  }
  if (seat.status.kind === "declared") {
    // In the declaration (A-26): the contractor's own declaration in gold.
    pills.push({
      text: t("gameScreen.declared", { count: seat.status.tricks }),
      tone: seat.isContractor ? "gold" : "plain",
    });
  } else if (seat.isContractor) {
    pills.push({ text: t("gameScreen.contractor"), tone: "gold" });
  } else if (seat.status.kind === "call") {
    const { call } = seat.status;
    pills.push(
      call.kind === "pass"
        ? { text: t("gameScreen.passed"), tone: "plain" }
        : { text: t("gameScreen.callBid", { bid: shortBidText(t, call.bid) }), tone: "gold" },
    );
  } else if (seat.status.kind === "waiting") {
    pills.push({ text: t("gameScreen.notCalled"), tone: "muted" });
  } else if (seat.status.kind === "chosen") {
    pills.push({ text: t("gameScreen.chosenCount", { count: FRISCH_CARD_COUNT }), tone: "plain" });
  }
  return pills;
}

/**
 * The gold pill on the viewer's bar when it is their turn (A-25b): what to
 * do in play ("Your turn · follow ♠"), or just "Your turn". With none of
 * the suit led it says nothing more: any card may be played, and no card
 * in the hand is dimmed.
 */
export function turnPillText(t: Translate, hint: TurnHint | null): string {
  switch (hint?.kind) {
    case "lead":
      return t("gameScreen.yourTurnLead");
    case "follow":
      return t("gameScreen.yourTurnFollow", { suit: SUIT_SYMBOLS[hint.suit] });
    default:
      return t("gameScreen.yourTurn");
  }
}

/** The seat's tricks line: tricks taken out of declared, or the declaration so far. */
export function seatTricksText(t: Translate, status: SeatStatus): string | null {
  switch (status.kind) {
    case "declared":
      return t("gameScreen.declared", { count: status.tricks });
    case "tricks":
      return t("gameScreen.tricks", { won: status.won, declared: status.declared });
    default:
      return null;
  }
}

export function seatStatusText(t: Translate, status: SeatStatus): string | null {
  switch (status.kind) {
    case "none":
    case "waiting":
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
