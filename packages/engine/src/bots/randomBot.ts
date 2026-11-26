import type { Action } from "../actions.js";
import { EngineError } from "../errors.js";
import { type RngState, createRng, nextInt, nextUint32 } from "../rng.js";
import type { PlayerView } from "../view.js";
import type { Bot } from "./bot.js";

export interface RandomBotOptions {
  /**
   * When passing is legal, pass with this probability (0–1) and otherwise
   * pick uniformly among the other legal actions.
   *
   * Omitted: pass is just one of the legal actions, picked uniformly like the
   * rest. Since an auction offers dozens of bids and one pass, all four
   * players then almost never pass, so frisches practically never happen.
   */
  readonly passProbability?: number;
}

const UINT32_RANGE = 2 ** 32;

/**
 * A bot that picks at random among the legal actions.
 *
 * It ignores the view entirely; it exists as a baseline and as a fuzzer for
 * the engine. Its choices come from its own seeded RNG, so the same seed and
 * the same sequence of calls always give the same choices.
 */
export function createRandomBot(seed: number, options: RandomBotOptions = {}): Bot {
  const { passProbability } = options;
  if (
    passProbability !== undefined &&
    !(Number.isFinite(passProbability) && passProbability >= 0 && passProbability <= 1)
  ) {
    throw new EngineError("INVALID_PASS_PROBABILITY", { passProbability });
  }
  let rng: RngState = createRng(seed);

  const pickUniform = (actions: readonly Action[]): Action => {
    const draw = nextInt(rng, actions.length);
    rng = draw.rng;
    const action = actions[draw.value];
    if (action === undefined) {
      // Unreachable: draw.value is in 0..actions.length-1.
      throw new EngineError("UNREACHABLE", { index: draw.value, count: actions.length });
    }
    return action;
  };

  return {
    chooseAction(view: PlayerView, legal: readonly Action[]): Action {
      if (legal.length === 0) {
        throw new EngineError("NO_LEGAL_ACTIONS", { player: view.player, phase: view.phase });
      }
      if (passProbability === undefined) {
        return pickUniform(legal);
      }
      const pass = legal.find((action) => action.type === "pass");
      const others = legal.filter((action) => action.type !== "pass");
      if (pass === undefined || others.length === 0) {
        return pickUniform(legal);
      }
      const draw = nextUint32(rng);
      rng = draw.rng;
      return draw.value / UINT32_RANGE < passProbability ? pass : pickUniform(others);
    },
  };
}
