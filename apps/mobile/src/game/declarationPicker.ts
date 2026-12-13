import {
  type Action,
  MAX_TRICKS,
  type Player,
  type PlayerView,
  type RoundType,
  roundTypeOf,
  seatAfter,
} from "@frisch-whist/engine";

/**
 * The declaration picker (A-14) as plain data. Which values are open comes
 * from the human's legal actions only, so the "total may not be 13" rule
 * stays in the engine; the rest is arithmetic for the lines around it.
 */

/** Every value a player could ever declare, 0 to 13. */
export const DECLARATION_VALUES: readonly number[] = Array.from(
  { length: MAX_TRICKS + 1 },
  (_, tricks) => tricks,
);

/** The values the human may declare now. */
export function legalDeclarations(legal: readonly Action[]): ReadonlySet<number> {
  const values = new Set<number>();
  for (const action of legal) {
    if (action.type === "declare") {
      values.add(action.tricks);
    }
  }
  return values;
}

/** The one value the human may not declare (they are last), or null. */
export function forbiddenValue(open: ReadonlySet<number>): number | null {
  if (open.size === 0) {
    return null;
  }
  return DECLARATION_VALUES.find((tricks) => !open.has(tricks)) ?? null;
}

/** One declaration so far, in turn order. */
export interface DeclarationEntry {
  readonly player: Player;
  readonly tricks: number;
}

/**
 * The declarations made so far, in the order players declare: the auction
 * winner first (their bid is their declaration), then to the right.
 */
export function declarationsSoFar(view: PlayerView): readonly DeclarationEntry[] {
  if (view.phase !== "declaration") {
    return [];
  }
  const entries: DeclarationEntry[] = [];
  for (let step = 0; step < view.declarations.length; step++) {
    const player = seatAfter(view.contract.player, step);
    const tricks = view.declarations[player];
    if (tricks !== null) {
      entries.push({ player, tricks });
    }
  }
  return entries;
}

/** What a choice would lead to, for the line under the numbers. */
export type DeclarationOutcome =
  /** The human declares last: the total is final, and the round Over or Under. */
  | {
      readonly kind: "final";
      readonly total: number;
      readonly type: RoundType;
      readonly by: number;
    }
  /** Others still declare after the human. */
  | { readonly kind: "partial"; readonly total: number; readonly remaining: number };

export function declarationOutcome(
  view: PlayerView,
  tricks: number | null,
): DeclarationOutcome | null {
  if (view.phase !== "declaration") {
    return null;
  }
  const made = view.declarations.filter((value): value is number => value !== null);
  const total = made.reduce((sum, value) => sum + value, 0) + (tricks ?? 0);
  // Players still to declare after this one.
  const remaining = view.declarations.length - made.length - 1;
  if (remaining > 0 || tricks === null) {
    return { kind: "partial", total, remaining: Math.max(remaining, 0) };
  }
  return {
    kind: "final",
    total,
    type: roundTypeOf(total),
    by: Math.abs(total - MAX_TRICKS),
  };
}
