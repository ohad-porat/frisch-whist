import type { Action } from "../actions.js";
import { EngineError } from "../errors.js";
import { type RngState, createRng, nextInt } from "../rng.js";
import type { PlayerView } from "../view.js";
import type { Bot } from "./bot.js";

/**
 * A bot that picks uniformly at random among the legal actions.
 *
 * It ignores the view entirely; it exists as a baseline and as a fuzzer for
 * the engine. Its choices come from its own seeded RNG, so the same seed and
 * the same sequence of calls always give the same choices.
 */
export function createRandomBot(seed: number): Bot {
  let rng: RngState = createRng(seed);
  return {
    chooseAction(view: PlayerView, legal: readonly Action[]): Action {
      if (legal.length === 0) {
        throw new EngineError("NO_LEGAL_ACTIONS", { player: view.player, phase: view.phase });
      }
      const draw = nextInt(rng, legal.length);
      rng = draw.rng;
      const action = legal[draw.value];
      if (action === undefined) {
        // Unreachable: draw.value is in 0..legal.length-1.
        throw new EngineError("UNREACHABLE", { index: draw.value, count: legal.length });
      }
      return action;
    },
  };
}
