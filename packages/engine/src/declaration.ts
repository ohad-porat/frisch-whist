import { type Action, type ActionResult, type DeclareAction, illegal } from "./actions.js";
import { MAX_TRICKS } from "./bid.js";
import type { GameEvent, RoundType } from "./events.js";
import { baseOf } from "./round.js";
import { type PerPlayer, perPlayer, playerToRight } from "./seating.js";
import type { DeclarationState, PlayState } from "./state.js";

/**
 * Declarations (RULES.md §3).
 *
 * The auction winner's declaration is fixed at their bid. The others declare
 * in turn, starting to the winner's right, any value from 0 to 13. The last
 * one may not make the total exactly 13, so every round is Over or Under.
 */

/**
 * The value the current player may not declare, or null when nothing is
 * forbidden: only the last declarer is restricted, and only when the value
 * that completes 13 is still reachable (the others total 13 or less).
 */
export function forbiddenDeclaration(state: DeclarationState): number | null {
  const declared = state.declarations.filter((tricks) => tricks !== null);
  if (declared.length !== state.declarations.length - 1) {
    return null;
  }
  const forbidden = MAX_TRICKS - sum(declared);
  return forbidden >= 0 ? forbidden : null;
}

/** Every value from 0 to 13 the current player may declare. */
export function getDeclarationActions(state: DeclarationState): Action[] {
  const forbidden = forbiddenDeclaration(state);
  const actions: Action[] = [];
  for (let tricks = 0; tricks <= MAX_TRICKS; tricks++) {
    if (tricks !== forbidden) {
      actions.push({ type: "declare", player: state.toAct, tricks });
    }
  }
  return actions;
}

/** Records a declaration; after the last one, starts trick play. */
export function applyDeclarationAction(
  state: DeclarationState,
  action: DeclareAction,
): ActionResult {
  // Read loosely: the value may arrive as untrusted JSON.
  const tricks: unknown = action.tricks;
  if (
    typeof tricks !== "number" ||
    !Number.isInteger(tricks) ||
    tricks < 0 ||
    tricks > MAX_TRICKS
  ) {
    return illegal("INVALID_DECLARATION", { tricks });
  }
  const forbidden = forbiddenDeclaration(state);
  if (tricks === forbidden) {
    return illegal("DECLARATION_MAKES_THIRTEEN", { tricks, forbidden });
  }

  const declarations = perPlayer((p) => (p === action.player ? tricks : state.declarations[p]));
  const events: GameEvent[] = [{ type: "declared", player: action.player, tricks }];
  const complete = allDeclared(declarations);
  if (complete === null) {
    let toAct = playerToRight(state.toAct);
    while (declarations[toAct] !== null) {
      toAct = playerToRight(toAct);
    }
    return { ok: true, state: { ...state, declarations, toAct }, events };
  }
  return startPlay(state, complete, events);
}

/** The Over/Under type of a round from its declarations total (never 13). */
export function roundTypeOf(total: number): RoundType {
  return total > MAX_TRICKS ? "over" : "under";
}

/** All declarations are in: the auction winner leads the first trick. */
function startPlay(
  state: DeclarationState,
  declarations: PerPlayer<number>,
  events: GameEvent[],
): ActionResult {
  const leader = state.contract.player;
  const next: PlayState = {
    ...baseOf(state),
    phase: "play",
    contract: state.contract,
    declarations,
    trick: { leader, cards: [] },
    tricksWon: [0, 0, 0, 0],
    toAct: leader,
  };
  const total = sum(declarations);
  return {
    ok: true,
    state: next,
    events: [...events, { type: "declarationsCompleted", total, roundType: roundTypeOf(total) }],
  };
}

/** The declarations as a complete tuple, or null while anyone has yet to declare. */
function allDeclared(declarations: PerPlayer<number | null>): PerPlayer<number> | null {
  const [a, b, c, d] = declarations;
  return a !== null && b !== null && c !== null && d !== null ? [a, b, c, d] : null;
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
