import {
  type ActionError,
  type Bid,
  type Card,
  type ConfigError,
  type GameEvent,
  MAX_TRICKS,
  NO_TRUMP,
  type Player,
  type RecordError,
  type Strain,
  type Suit,
  SUITS,
  isStrain,
  rankOf,
  seatAfter,
  suitOf,
} from "@frisch-whist/engine";

import { NO_NAMES, type PlayerNames } from "../names/names";

import type { PluralKey, TextKey } from "./registry";
import type { Translate } from "./translate";

/**
 * Turns engine codes (events and errors) into text in the current language.
 * The engine only emits codes plus data; every user-facing word lives in the
 * translation files. The viewer is "you"; other players go by their name
 * for this game (A-21) or, without one, by their place relative to the
 * viewer ("the player to your right").
 */

// --- Building blocks ------------------------------------------------------

const SUIT_KEYS = [
  "game.suits.clubs",
  "game.suits.diamonds",
  "game.suits.hearts",
  "game.suits.spades",
] as const satisfies readonly TextKey[];

/** Rank 9 = Jack ... 12 = Ace; lower ranks are written as numbers (rank 0 = "2"). */
const FACE_RANK_KEYS: Readonly<Record<number, TextKey>> = {
  9: "game.ranks.jack",
  10: "game.ranks.queen",
  11: "game.ranks.king",
  12: "game.ranks.ace",
};

/** Seat names by how many places to the viewer's right the player sits. */
const SEAT_KEYS = [
  "game.seats.you",
  "game.seats.right",
  "game.seats.across",
  "game.seats.left",
] as const satisfies readonly TextKey[];

function placesToRight(player: Player, viewer: Player): number {
  for (let steps = 0; steps < SEAT_KEYS.length; steps++) {
    if (seatAfter(viewer, steps) === player) {
      return steps;
    }
  }
  return 0;
}

/** Where `player` sits as seen by `viewer`: "You", "Player on the right", … */
export function seatPlace(t: Translate, player: Player, viewer: Player): string {
  return t(SEAT_KEYS[placesToRight(player, viewer)] ?? "game.seats.you");
}

/** "You" for the viewer; another player's name, or their place without one. */
export function seatName(
  t: Translate,
  player: Player,
  viewer: Player,
  names: PlayerNames = NO_NAMES,
): string {
  const name = player === viewer ? "" : names[player];
  return name === "" ? seatPlace(t, player, viewer) : name;
}

export function suitName(t: Translate, suit: Suit): string {
  return t(SUIT_KEYS[suit]);
}

export function strainName(t: Translate, strain: Strain): string {
  return strain === NO_TRUMP ? t("game.noTrump") : suitName(t, strain);
}

export function cardName(t: Translate, card: Card): string {
  const rank = rankOf(card);
  const faceKey = FACE_RANK_KEYS[rank];
  return t("game.card", {
    rank: faceKey === undefined ? String(rank + 2) : t(faceKey),
    suit: suitName(t, suitOf(card)),
  });
}

export function bidName(t: Translate, bid: Bid): string {
  return t("game.bid", { tricks: bid.tricks, strain: strainName(t, bid.strain) });
}

function playerList(
  t: Translate,
  players: readonly Player[],
  viewer: Player,
  names: PlayerNames,
): string {
  return players.map((player) => seatName(t, player, viewer, names)).join(t("game.listSeparator"));
}

/** A score change with its sign, e.g. "+30" or "-10". */
function signed(value: number): string {
  return value > 0 ? `+${String(value)}` : String(value);
}

// --- Events ---------------------------------------------------------------

interface ByPlayer {
  readonly you: TextKey;
  readonly player: TextKey;
}

/** Picks the "you" or the "player" wording of an event about `player`. */
function aboutPlayer(
  t: Translate,
  keys: ByPlayer,
  player: Player,
  viewer: Player,
  names: PlayerNames,
  params: Readonly<Record<string, string | number>> = {},
): string {
  return player === viewer
    ? t(keys.you, params)
    : t(keys.player, { ...params, player: seatName(t, player, viewer, names) });
}

/** Describes an engine event as seen by `viewer`, naming players by `names`. */
export function describeEvent(
  t: Translate,
  event: GameEvent,
  viewer: Player,
  names: PlayerNames = NO_NAMES,
): string {
  switch (event.type) {
    case "dealt":
      return event.redeal
        ? aboutPlayer(
            t,
            { you: "events.dealt.redealYou", player: "events.dealt.redealPlayer" },
            event.dealer,
            viewer,
            names,
          )
        : aboutPlayer(
            t,
            { you: "events.dealt.you", player: "events.dealt.player" },
            event.dealer,
            viewer,
            names,
          );
    case "bid":
      return aboutPlayer(
        t,
        { you: "events.bid.you", player: "events.bid.player" },
        event.player,
        viewer,
        names,
        { bid: bidName(t, event.bid) },
      );
    case "passed":
      return aboutPlayer(
        t,
        { you: "events.passed.you", player: "events.passed.player" },
        event.player,
        viewer,
        names,
      );
    case "auctionWon":
      return aboutPlayer(
        t,
        { you: "events.auctionWon.you", player: "events.auctionWon.player" },
        event.contract.player,
        viewer,
        names,
        { bid: bidName(t, event.contract.bid) },
      );
    case "frischStarted":
      return t("events.frischStarted", {
        number: event.frischCount,
        direction: t(`game.frischDirections.${event.direction}`),
      });
    case "frischSelected":
      return aboutPlayer(
        t,
        { you: "events.frischSelected.you", player: "events.frischSelected.player" },
        event.player,
        viewer,
        names,
      );
    case "frischCompleted":
      return t("events.frischCompleted", { minimumBid: event.minimumBid });
    case "declared": {
      const key: PluralKey =
        event.player === viewer ? "events.declared.you" : "events.declared.player";
      return t(key, { count: event.tricks, player: seatName(t, event.player, viewer, names) });
    }
    case "declarationsCompleted":
      return t(`events.declarationsCompleted.${event.roundType}`, { total: event.total });
    case "cardPlayed":
      return aboutPlayer(
        t,
        { you: "events.cardPlayed.you", player: "events.cardPlayed.player" },
        event.player,
        viewer,
        names,
        { card: cardName(t, event.card) },
      );
    case "trickWon":
      return aboutPlayer(
        t,
        { you: "events.trickWon.you", player: "events.trickWon.player" },
        event.player,
        viewer,
        names,
        { number: event.trickNumber },
      );
    case "roundScored":
      return t("events.roundScored", {
        change: signed(event.scoreChanges[viewer]),
        score: event.scores[viewer],
      });
    case "roundCancelled":
      return t(
        event.counted ? "events.roundCancelled.counted" : "events.roundCancelled.notCounted",
      );
    case "gameOver":
      return describeGameOver(t, event.winners, viewer, names);
    default:
      return unreachable(event);
  }
}

function describeGameOver(
  t: Translate,
  winners: readonly Player[],
  viewer: Player,
  names: PlayerNames,
): string {
  if (!winners.includes(viewer)) {
    return t("events.gameOver.lost", {
      count: winners.length,
      players: playerList(t, winners, viewer, names),
    });
  }
  const others = winners.filter((player) => player !== viewer);
  return others.length === 0
    ? t("events.gameOver.won")
    : t("events.gameOver.sharedWin", { players: playerList(t, others, viewer, names) });
}

// --- Errors ---------------------------------------------------------------

/** Error `data` is loosely typed; read each field defensively. */
function numberField(data: Readonly<Record<string, unknown>>, name: string): number | undefined {
  const value = data[name];
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function bidField(data: Readonly<Record<string, unknown>>, name: string): Bid | undefined {
  const value = data[name];
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const { tricks, strain } = value as { tricks?: unknown; strain?: unknown };
  return typeof tricks === "number" && isStrain(strain) ? { tricks, strain } : undefined;
}

function suitField(data: Readonly<Record<string, unknown>>, name: string): Suit | undefined {
  const value = data[name];
  return SUITS.find((suit) => suit === value);
}

/** Describes why the engine rejected an action. */
export function describeActionError(t: Translate, error: ActionError): string {
  if (error.code !== "ILLEGAL_ACTION") {
    return t(`errors.action.${error.code}`);
  }
  return describeIllegalAction(t, error.data) ?? t("errors.action.ILLEGAL_ACTION");
}

/** The text for an `ILLEGAL_ACTION` reason, or undefined if the data is not understood. */
function describeIllegalAction(
  t: Translate,
  data: Readonly<Record<string, unknown>>,
): string | undefined {
  const reason = data.reason;
  switch (reason) {
    case "UNKNOWN_ACTION_TYPE":
    case "UNKNOWN_PLAYER":
    case "INVALID_BID":
    case "INVALID_FRISCH_CARDS":
    case "CARD_NOT_IN_HAND":
    case "INVALID_CARD":
      return t(`errors.illegal.${reason}`);
    case "BID_TOO_LOW": {
      const minimum = numberField(data, "minimumTricks");
      if (minimum !== undefined) {
        return t("errors.illegal.BID_TOO_LOW.belowMinimum", { minimum });
      }
      const highest = bidField(data, "highestBid");
      return highest === undefined
        ? undefined
        : t("errors.illegal.BID_TOO_LOW.notHigher", { bid: bidName(t, highest) });
    }
    case "INVALID_DECLARATION":
      return t("errors.illegal.INVALID_DECLARATION", { max: MAX_TRICKS });
    case "DECLARATION_MAKES_THIRTEEN": {
      const forbidden = numberField(data, "forbidden");
      return forbidden === undefined
        ? undefined
        : t("errors.illegal.DECLARATION_MAKES_THIRTEEN", { max: MAX_TRICKS, forbidden });
    }
    case "MUST_FOLLOW_SUIT": {
      const suit = suitField(data, "ledSuit");
      return suit === undefined
        ? undefined
        : t("errors.illegal.MUST_FOLLOW_SUIT", { suit: suitName(t, suit) });
    }
    default:
      return undefined;
  }
}

/** Describes one problem with a game setup; the UI shows it next to `error.field`. */
export function describeConfigError(t: Translate, error: ConfigError): string {
  if (error.code === "OUT_OF_RANGE") {
    const min = numberField(error.data, "min");
    const max = numberField(error.data, "max");
    if (min !== undefined && max !== undefined) {
      return t("errors.config.OUT_OF_RANGE", { min, max });
    }
    return t("errors.config.INVALID_VALUE");
  }
  return t(`errors.config.${error.code}`);
}

export function describeRecordError(t: Translate, error: RecordError): string {
  return t(`errors.record.${error.code}`);
}

/** For engine errors that are bugs (`EngineError`), not player mistakes. */
export function describeUnexpectedError(t: Translate): string {
  return t("errors.unexpected");
}

function unreachable(value: never): never {
  throw new Error(`Unhandled engine event: ${JSON.stringify(value)}`);
}
