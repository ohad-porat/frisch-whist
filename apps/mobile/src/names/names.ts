import type { PerPlayer } from "@frisch-whist/engine";

import type { LanguageCode } from "../i18n/registry";
import type { Translate } from "../i18n/translate";

import { NAME_BANKS } from "./banks";

/**
 * Opponents' names (A-21). Names are app data: the engine knows players
 * only by seat. Every new game draws fresh names; they are part of the
 * game's setup, so they stay the same for the whole game and in a resumed
 * one. `pickNames` is the only way to the bank, so the bank can move to a
 * server later without changing its callers.
 */

/** A name for each seat; empty means none (the seat's place name is shown). */
export type PlayerNames = PerPlayer<string>;

export const NO_NAMES: PlayerNames = ["", "", "", ""];

/** Longest name a player can type, so names fit the seat panels. */
export const MAX_NAME_LENGTH = 16;

/**
 * A name as stored: surrounding and repeated spaces removed, cut to
 * `MAX_NAME_LENGTH` characters (counted as code points, so letters outside
 * the basic plane are not split). Empty means "no name".
 */
export function normalizeName(text: string): string {
  return Array.from(text.trim().replace(/\s+/g, " ")).slice(0, MAX_NAME_LENGTH).join("").trim();
}

/**
 * `count` different names for `language`, none of them in `avoid`: drawn
 * from the language's bank, or numbered ("Player 2", "Player 3", …) when it
 * has none. Returns fewer only if the bank runs out.
 */
export function pickNames(
  t: Translate,
  language: LanguageCode,
  count: number,
  { random = Math.random, avoid = [] }: { random?: () => number; avoid?: readonly string[] } = {},
): string[] {
  const bank = NAME_BANKS[language];
  if (bank === undefined) {
    // Opponents are players 2 to 4; the human is player 1.
    return Array.from({ length: count }, (_, index) =>
      t("game.seats.numbered", { number: index + 2 }),
    );
  }
  const left = bank.filter((name) => !avoid.includes(name));
  const picked: string[] = [];
  while (picked.length < count && left.length > 0) {
    const [name] = left.splice(Math.floor(random() * left.length), 1);
    if (name !== undefined) {
      picked.push(name);
    }
  }
  return picked;
}

/** Stored names, normalized; anything malformed becomes no name. */
export function parsePlayerNames(raw: unknown): PlayerNames {
  if (!Array.isArray(raw) || raw.length !== 4) {
    return NO_NAMES;
  }
  const [a, b, c, d] = [0, 1, 2, 3].map((seat) => {
    const name: unknown = raw[seat];
    return typeof name === "string" ? normalizeName(name) : "";
  });
  return [a ?? "", b ?? "", c ?? "", d ?? ""];
}
