import type { Contract, GameEvent, PerPlayer, Player, RoundType } from "@frisch-whist/engine";

/**
 * The rounds of a game so far (A-15), built from the engine's events: the
 * `PlayerView` keeps only the current scores, while the round summary and
 * the scoreboard need every round. Plain data, folded one event at a time
 * by the table feed. A game rebuilt by replay (A-16) replays the same
 * events, so the history comes back with it.
 */

export type RoundResult =
  | {
      readonly kind: "scored";
      readonly changes: PerPlayer<number>;
      /** Totals after this round. */
      readonly scores: PerPlayer<number>;
    }
  | {
      readonly kind: "cancelled";
      /** House rule: whether the cancelled round still counts as a round. */
      readonly counted: boolean;
    };

export interface RoundRecord {
  /** The round's number: counted rounds before it, plus one. A replayed deal keeps the number. */
  readonly round: number;
  readonly contract: Contract;
  readonly declarations: PerPlayer<number>;
  readonly roundType: RoundType;
  readonly tricksWon: PerPlayer<number>;
  readonly result: RoundResult;
}

/** What is known of the round in progress. */
interface RoundInProgress {
  readonly contract: Contract | null;
  readonly declarations: PerPlayer<number | null>;
  readonly roundType: RoundType | null;
}

export interface RoundHistory {
  /** Finished rounds, oldest first, cancelled ones included. */
  readonly rounds: readonly RoundRecord[];
  readonly current: RoundInProgress;
}

const NO_ROUND: RoundInProgress = {
  contract: null,
  declarations: [null, null, null, null],
  roundType: null,
};

export const EMPTY_ROUND_HISTORY: RoundHistory = { rounds: [], current: NO_ROUND };

/** Whether a finished round counts toward the number of rounds. */
export function isCounted(record: RoundRecord): boolean {
  return record.result.kind === "scored" || record.result.counted;
}

/** Whether `player` took exactly the tricks they declared. */
export function madeContract(record: RoundRecord, player: Player): boolean {
  return record.tricksWon[player] === record.declarations[player];
}

function withValue(
  values: PerPlayer<number | null>,
  player: Player,
  value: number,
): PerPlayer<number | null> {
  const next: [number | null, number | null, number | null, number | null] = [...values];
  next[player] = value;
  return next;
}

function finish(
  history: RoundHistory,
  tricksWon: PerPlayer<number>,
  result: RoundResult,
): RoundHistory {
  const { contract, roundType } = history.current;
  const [a, b, c, d] = history.current.declarations;
  if (
    contract === null ||
    roundType === null ||
    a === null ||
    b === null ||
    c === null ||
    d === null
  ) {
    // Cannot happen with engine events: a round is scored only after
    // the auction and every declaration.
    return { ...history, current: NO_ROUND };
  }
  const record: RoundRecord = {
    round: history.rounds.filter(isCounted).length + 1,
    contract,
    declarations: [a, b, c, d],
    roundType,
    tricksWon,
    result,
  };
  return { rounds: [...history.rounds, record], current: NO_ROUND };
}

export function updateRoundHistory(history: RoundHistory, event: GameEvent): RoundHistory {
  switch (event.type) {
    case "dealt":
      return { ...history, current: NO_ROUND };
    case "auctionWon": {
      // The winner's bid is their declaration; the engine sends no `declared` for it.
      const declarations = withValue(
        NO_ROUND.declarations,
        event.contract.player,
        event.contract.bid.tricks,
      );
      return {
        ...history,
        current: { ...history.current, contract: event.contract, declarations },
      };
    }
    case "declared": {
      const declarations = withValue(history.current.declarations, event.player, event.tricks);
      return { ...history, current: { ...history.current, declarations } };
    }
    case "declarationsCompleted":
      return { ...history, current: { ...history.current, roundType: event.roundType } };
    case "roundScored":
      return finish(history, event.tricksWon, {
        kind: "scored",
        changes: event.scoreChanges,
        scores: event.scores,
      });
    case "roundCancelled":
      return finish(history, event.tricksWon, { kind: "cancelled", counted: event.counted });
    default:
      return history;
  }
}
