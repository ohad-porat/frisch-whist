import {
  type Action,
  type ActionResult,
  type BidAction,
  type PassAction,
  illegal,
} from "./actions.js";
import {
  type Bid,
  HIGHEST_BID,
  MAX_TRICKS,
  STRAINS,
  compareBids,
  isHigherBid,
  isStrain,
  minimumBidTricks,
} from "./bid.js";
import type { GameEvent } from "./events.js";
import { baseOf, frischDirection, startDeal } from "./round.js";
import { PLAYERS, type Player, perPlayer, playerToRight } from "./seating.js";
import type { AuctionState, Contract, DeclarationState, FrischState } from "./state.js";

/**
 * The trump auction (RULES.md §1).
 *
 * Players speak in turn to the right, skipping anyone who passed (a pass is
 * final until the next frisch). The auction ends when:
 * - one active player remains and has bid → they win and declarations start;
 * - someone bids 13 spades, which cannot be outbid → they win immediately;
 * - all four pass → a frisch starts, or after the last allowed frisch the
 *   same dealer redeals.
 */

/** Every legal action for the player to act: pass, plus each bid that is high enough. */
export function getAuctionActions(state: AuctionState): Action[] {
  const player = state.toAct;
  const actions: Action[] = [{ type: "pass", player }];
  const minimum = minimumBidTricks(state.config.rules, state.frischCount);
  for (let tricks = minimum; tricks <= MAX_TRICKS; tricks++) {
    for (const strain of STRAINS) {
      const bid: Bid = { tricks, strain };
      if (state.highestBid === null || isHigherBid(bid, state.highestBid.bid)) {
        actions.push({ type: "bid", player, bid });
      }
    }
  }
  return actions;
}

/** Applies a bid or pass. The caller has already checked phase and turn. */
export function applyAuctionAction(
  state: AuctionState,
  action: BidAction | PassAction,
): ActionResult {
  return action.type === "bid" ? applyBid(state, action) : applyPass(state, action.player);
}

function applyBid(state: AuctionState, action: BidAction): ActionResult {
  // Read loosely: the bid may arrive as untrusted JSON.
  const bid = action.bid as Partial<Record<keyof Bid, unknown>> | undefined;
  if (
    typeof bid !== "object" ||
    !Number.isInteger(bid.tricks) ||
    (bid.tricks as number) > MAX_TRICKS ||
    !isStrain(bid.strain)
  ) {
    return illegal("INVALID_BID", { bid: action.bid });
  }
  const valid: Bid = { tricks: bid.tricks as number, strain: bid.strain };
  const minimum = minimumBidTricks(state.config.rules, state.frischCount);
  if (valid.tricks < minimum) {
    return illegal("BID_TOO_LOW", { bid: valid, minimumTricks: minimum });
  }
  if (state.highestBid !== null && !isHigherBid(valid, state.highestBid.bid)) {
    return illegal("BID_TOO_LOW", { bid: valid, highestBid: state.highestBid.bid });
  }

  const contract: Contract = { player: action.player, bid: valid };
  const events: GameEvent[] = [{ type: "bid", player: action.player, bid: valid }];
  if (compareBids(valid, HIGHEST_BID) === 0) {
    return winAuction(state, contract, events);
  }
  return advance({ ...state, highestBid: contract }, events);
}

function applyPass(state: AuctionState, player: Player): ActionResult {
  const passed = perPlayer((p) => p === player || state.passed[p]);
  return advance({ ...state, passed }, [{ type: "passed", player }]);
}

/** After a bid or pass: end the auction if it is over, otherwise move to the next active player. */
function advance(state: AuctionState, events: GameEvent[]): ActionResult {
  const active = PLAYERS.filter((player) => !state.passed[player]);
  const [onlyActive] = active;
  if (onlyActive === undefined) {
    return allPassed(state, events);
  }
  if (active.length === 1 && state.highestBid?.player === onlyActive) {
    return winAuction(state, state.highestBid, events);
  }
  let toAct = playerToRight(state.toAct);
  while (state.passed[toAct]) {
    toAct = playerToRight(toAct);
  }
  return { ok: true, state: { ...state, toAct }, events };
}

function winAuction(state: AuctionState, contract: Contract, events: GameEvent[]): ActionResult {
  const next: DeclarationState = {
    ...baseOf(state),
    phase: "declaration",
    contract,
    declarations: perPlayer((p) => (p === contract.player ? contract.bid.tricks : null)),
    toAct: playerToRight(contract.player),
  };
  return { ok: true, state: next, events: [...events, { type: "auctionWon", contract }] };
}

/** Nobody bid: start the next frisch, or redeal once the allowed frisches are used up. */
function allPassed(state: AuctionState, events: GameEvent[]): ActionResult {
  const { rules } = state.config;
  if (state.frischCount >= rules.frischesBeforeRedeal) {
    const deal = startDeal(baseOf(state), true);
    return { ok: true, state: deal.state, events: [...events, ...deal.events] };
  }
  const frischCount = state.frischCount + 1;
  const next: FrischState = {
    ...baseOf(state),
    phase: "frisch",
    frischCount,
    selections: perPlayer(() => null),
  };
  const direction = frischDirection(rules, frischCount);
  return {
    ok: true,
    state: next,
    events: [...events, { type: "frischStarted", frischCount, direction }],
  };
}
