import type { GameSetup } from "../settings";
import { parseGameSetup } from "../settings/settings";

/** A valid game setup, as it reads back from storage (config defaults filled in). */
export const SAVED_SETUP: GameSetup = (() => {
  const setup = parseGameSetup({
    config: { end: { type: "rounds", rounds: 3 } },
    humanSeat: 0,
    botLevels: ["easy", "easy", "easy", "easy"],
  });
  if (setup === null) {
    throw new Error("invalid test setup");
  }
  return setup;
})();
