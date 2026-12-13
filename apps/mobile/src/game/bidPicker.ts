import { type Action, type Bid, STRAINS, type Strain, compareBids } from "@frisch-whist/engine";

/**
 * The bid picker (A-12) as plain data: which numbers and strains the human
 * may pick, worked out from their legal actions only, so the rules stay in
 * the engine. The picker shows a row of numbers and a row of strains; a
 * number is open when some legal bid has it, a strain when the bid made of
 * the chosen number and that strain is legal.
 */

/** The legal bids among `legal`, low to high. */
export function legalBids(legal: readonly Action[]): readonly Bid[] {
  const bids: Bid[] = [];
  for (const action of legal) {
    if (action.type === "bid") {
      bids.push(action.bid);
    }
  }
  return bids.sort(compareBids);
}

export interface BidGrid {
  /** Every number shown, open or not: from the lowest legal number to 13. */
  readonly numbers: readonly number[];
  isOpenNumber(tricks: number): boolean;
  isLegal(bid: Bid): boolean;
}

export function bidGrid(bids: readonly Bid[]): BidGrid {
  const keys = new Set(bids.map(bidKey));
  const openNumbers = new Set(bids.map((bid) => bid.tricks));
  const lowest = bids[0]?.tricks;
  const highest = bids.at(-1)?.tricks;
  const numbers: number[] = [];
  if (lowest !== undefined && highest !== undefined) {
    for (let tricks = lowest; tricks <= highest; tricks++) {
      numbers.push(tricks);
    }
  }
  return {
    numbers,
    isOpenNumber: (tricks) => openNumbers.has(tricks),
    isLegal: (bid) => keys.has(bidKey(bid)),
  };
}

function bidKey(bid: Bid): string {
  return `${String(bid.tricks)}:${String(bid.strain)}`;
}

/** The bid chosen when the picker opens: the lowest legal one. */
export function initialBid(bids: readonly Bid[]): Bid | null {
  return bids[0] ?? null;
}

/**
 * The choice after picking another number: the same strain if that bid is
 * legal, otherwise the lowest legal strain for the number.
 */
export function chooseNumber(current: Bid | null, tricks: number, grid: BidGrid): Bid | null {
  if (!grid.isOpenNumber(tricks)) {
    return current;
  }
  if (current !== null && grid.isLegal({ tricks, strain: current.strain })) {
    return { tricks, strain: current.strain };
  }
  const strain = STRAINS.find((candidate) => grid.isLegal({ tricks, strain: candidate }));
  return strain === undefined ? current : { tricks, strain };
}

/** The choice after picking a strain: ignored unless that bid is legal. */
export function chooseStrain(current: Bid | null, strain: Strain, grid: BidGrid): Bid | null {
  if (current === null) {
    return null;
  }
  const bid = { tricks: current.tricks, strain };
  return grid.isLegal(bid) ? bid : current;
}
