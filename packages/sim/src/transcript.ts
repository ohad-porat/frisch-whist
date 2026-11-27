import { isDeepStrictEqual } from "node:util";

import {
  type Action,
  type Bid,
  type Card,
  type GameEvent,
  type GameRecord,
  type GameState,
  NO_TRUMP,
  PLAYERS,
  type PerPlayer,
  type Player,
  applyAction,
  createGame,
  formatCard,
  formatHand,
  giverTo,
  replayGame,
} from "@frisch-whist/engine";

import { describeSetup } from "./format.js";
import type { SimGame } from "./runGame.js";
import type { GameSetup } from "./simulation.js";

/**
 * Readable transcripts of one game, and a check that its record replays to
 * the same event log.
 *
 * A transcript is a debugging tool, so it shows everything: every hand at
 * each deal and the cards passed in each frisch. Events deliberately carry no
 * cards, so those come from the replayed state; everything else is told from
 * the events.
 */

// --- Stepping through a record ---------------------------------------------

/** One step of a replay: the action (null for the game start) and its result. */
interface Step {
  readonly index: number;
  readonly action: Action | null;
  readonly events: readonly GameEvent[];
  /** The state after the step. */
  readonly state: GameState;
}

interface Replayed {
  readonly steps: readonly Step[];
  /** Index of the first action the engine rejected, or null if all were accepted. */
  readonly rejectedAt: number | null;
}

/** Replays `record` one action at a time, keeping every step (one game is small). */
function replaySteps(record: GameRecord): Replayed {
  const start = createGame(record.config, record.seed);
  let state = start.state;
  const steps: Step[] = [{ index: -1, action: null, events: start.events, state }];
  for (const [index, action] of record.actions.entries()) {
    const result = applyAction(state, action);
    if (!result.ok) {
      return { steps, rejectedAt: index };
    }
    state = result.state;
    steps.push({ index, action, events: result.events, state });
  }
  return { steps, rejectedAt: null };
}

// --- Replay check ----------------------------------------------------------

export type ReplayCheck =
  | { readonly ok: true; readonly actions: number; readonly events: number }
  | { readonly ok: false; readonly message: string };

/**
 * Replays the game's record and checks that, step by step, it produces
 * exactly the event log recorded while the game was played, and ends in the
 * same state.
 */
export function checkReplay(game: SimGame): ReplayCheck {
  const logged = game.events;
  const { steps, rejectedAt } = replaySteps(game.record);
  if (rejectedAt !== null) {
    return { ok: false, message: `the engine rejected action ${String(rejectedAt)} on replay` };
  }
  let cursor = 0;
  for (const { index, events } of steps) {
    for (const event of events) {
      if (!isDeepStrictEqual(event, logged[cursor])) {
        const where = index < 0 ? "the game start" : `action ${String(index)}`;
        return {
          ok: false,
          message:
            `event ${String(cursor)} differs after ${where}: ` +
            `replayed ${JSON.stringify(event)}, logged ${JSON.stringify(logged[cursor] ?? null)}`,
        };
      }
      cursor++;
    }
  }
  if (cursor !== logged.length) {
    return {
      ok: false,
      message: `the log has ${String(logged.length)} events but the replay produced ${String(cursor)}`,
    };
  }
  const replay = replayGame(game.record);
  if (!replay.ok || !isDeepStrictEqual(replay.state, game.state)) {
    return { ok: false, message: "the replay ends in a different state" };
  }
  return { ok: true, actions: game.record.actions.length, events: logged.length };
}

// --- Transcript ------------------------------------------------------------

/** Long auctions wrap at this width. */
const LINE_WIDTH = 100;

export function writeTranscript(game: SimGame, setup: GameSetup): string {
  const lines: string[] = [`Game seed ${String(game.record.seed)} · ${describeSetup(setup)}`];
  let deal = 0;
  let auction: string[] = [];
  let trick: string[] = [];

  const flushAuction = (): void => {
    if (auction.length > 0) {
      lines.push(...wrap("Auction: ", auction));
      auction = [];
    }
  };

  const tell = (event: GameEvent, state: GameState): void => {
    switch (event.type) {
      case "dealt":
        flushAuction();
        deal++;
        lines.push(
          "",
          `=== Deal ${String(deal)} · round ${String(state.roundsPlayed + 1)} · dealer ${seat(event.dealer)}${event.redeal ? " · redeal" : ""} ===`,
          ...PLAYERS.map((p) => `  ${seat(p)}  ${formatHand(state.hands[p])}`),
        );
        break;
      case "bid":
        auction.push(`${seat(event.player)} ${bidText(event.bid)}`);
        break;
      case "passed":
        auction.push(`${seat(event.player)} pass`);
        break;
      case "auctionWon":
        flushAuction();
        lines.push(`Contract: ${seat(event.contract.player)} ${bidText(event.contract.bid)}`);
        break;
      case "frischStarted":
        flushAuction();
        lines.push(`Frisch ${String(event.frischCount)} (${event.direction}):`);
        break;
      case "frischSelected":
        break;
      case "frischCompleted": {
        const record = state.frisches.at(-1);
        if (record !== undefined) {
          lines.push(
            ...PLAYERS.map((receiver) => {
              const giver = giverTo(receiver, record.direction);
              return `  ${seat(giver)} → ${seat(receiver)}  ${cardsText(record.passed[giver])}`;
            }),
          );
        }
        lines.push(`  minimum bid now ${String(event.minimumBid)}`);
        break;
      }
      case "declared":
        break;
      case "declarationsCompleted": {
        const declarations =
          state.phase === "play"
            ? PLAYERS.map((p) => `${seat(p)} ${String(state.declarations[p])}`).join(", ")
            : "";
        lines.push(
          `Declarations: ${declarations} (total ${String(event.total)}, ${event.roundType})`,
        );
        break;
      }
      case "cardPlayed":
        trick.push(`${seat(event.player)} ${formatCard(event.card).padEnd(3)}`);
        break;
      case "trickWon":
        lines.push(
          `Trick ${String(event.trickNumber).padStart(2)}  ${trick.join("  ")}  → ${seat(event.player)}`,
        );
        trick = [];
        break;
      case "roundScored":
        lines.push(
          `Round scored  tricks ${slashed(event.tricksWon)}  change ${slashed(event.scoreChanges, true)}  scores ${slashed(event.scores)}`,
        );
        break;
      case "roundCancelled":
        lines.push(
          `Round cancelled (nobody made their contract; ${event.counted ? "counts as a round" : "replayed"})  tricks ${slashed(event.tricksWon)}`,
        );
        break;
      case "gameOver":
        lines.push(
          "",
          `=== Game over · ${event.winners.length > 1 ? "winners" : "winner"} ${event.winners.map(seat).join(", ")} · scores ${slashed(event.scores)} ===`,
        );
        break;
    }
  };

  for (const { events, state } of replaySteps(game.record).steps) {
    for (const event of events) {
      tell(event, state);
    }
  }
  flushAuction();

  if (game.outcome !== "finished") {
    const cap =
      game.outcome === "redealCap"
        ? `more than ${String(setup.maxConsecutiveRedeals)} redeals in a row`
        : `${String(setup.maxRounds)} rounds`;
    lines.push("", `=== Stopped by the safety cap: ${cap} ===`);
  }
  return lines.join("\n");
}

const seat = (player: Player): string => `P${String(player)}`;

const STRAIN_TEXT = ["C", "D", "H", "S"] as const;

/** A bid as tricks + strain, e.g. `"7S"`, `"5NT"`. */
export function bidText(bid: Bid): string {
  const strain = bid.strain === NO_TRUMP ? "NT" : STRAIN_TEXT[bid.strain];
  return `${String(bid.tricks)}${strain}`;
}

const cardsText = (cards: readonly Card[]): string => cards.map(formatCard).join(" ");

/** Four per-seat numbers joined by slashes; `signed` adds a plus sign to gains. */
function slashed(values: PerPlayer<number>, signed = false): string {
  return values.map((v) => (signed && v > 0 ? `+${String(v)}` : String(v))).join("/");
}

/** Joins items with commas, starting a new indented line before `LINE_WIDTH`. */
function wrap(prefix: string, items: readonly string[]): string[] {
  const indent = " ".repeat(prefix.length);
  const lines: string[] = [];
  let line = prefix;
  for (const [i, item] of items.entries()) {
    const piece = i < items.length - 1 ? `${item}, ` : item;
    if (line.length + piece.length > LINE_WIDTH && line.trim() !== prefix.trim()) {
      lines.push(line.trimEnd());
      line = indent;
    }
    line += piece;
  }
  lines.push(line);
  return lines;
}
