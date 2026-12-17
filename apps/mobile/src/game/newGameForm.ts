import {
  type BotLevel,
  type ConfigError,
  DEFAULT_RULES,
  type EndCondition,
  type GameConfig,
  type PerPlayer,
  type Player,
  ROUND_PRESETS,
  type RulesConfig,
  TARGET_PRESETS,
  createGameConfig,
  perPlayer,
} from "@frisch-whist/engine";

import { NO_NAMES, type PlayerNames, normalizeName } from "../names/names";
import type { GameSetup } from "../settings";

/**
 * The game setup screen's state (A-08), kept apart from React so it can be
 * tested on its own. House rules are not part of it: they are a general
 * setting (`Settings.houseRules`) and are added when the game starts. The screen only edits this form; whether a setup is
 * valid is decided by the engine's `createGameConfig`, never here.
 */

export type EndMode = EndCondition["type"];

/** One end-of-game value: a preset, or text the player typed. */
export interface EndValueField {
  /** The chosen preset, or null when the custom value is used. */
  readonly preset: number | null;
  readonly customText: string;
}

export interface NewGameForm {
  readonly endMode: EndMode;
  /** Each mode keeps its own value, so switching back restores it. */
  readonly rounds: EndValueField;
  readonly target: EndValueField;
  readonly botLevels: PerPlayer<BotLevel>;
  /** The opponents' names as typed; the human's entry is unused. */
  readonly names: PerPlayer<string>;
}

/**
 * The human always sits in seat 0. The first dealer is random, so the seat
 * changes nothing in a game against bots.
 */
export const HUMAN_SEAT: Player = 0;

/** The seats the bots play, in the order the screen lists them. */
export const BOT_SEATS: readonly Player[] = [1, 2, 3];

/** Levels a player can pick. `random` is a testing bot and stays hidden. */
export const SELECTABLE_BOT_LEVELS = ["easy", "medium"] as const satisfies readonly BotLevel[];

const DEFAULT_BOT_LEVEL: BotLevel = "medium";
const DEFAULT_ROUNDS = 10;
const DEFAULT_TARGET = 100;

/** The first game's setup. RULES.md has no default game length; 10 rounds was chosen. */
export const DEFAULT_GAME_SETUP: GameSetup = {
  config: { end: { type: "rounds", rounds: DEFAULT_ROUNDS }, rules: DEFAULT_RULES },
  humanSeat: HUMAN_SEAT,
  botLevels: [DEFAULT_BOT_LEVEL, DEFAULT_BOT_LEVEL, DEFAULT_BOT_LEVEL, DEFAULT_BOT_LEVEL],
  names: NO_NAMES,
};

function endValueField(value: number, presets: readonly number[]): EndValueField {
  return presets.includes(value)
    ? { preset: value, customText: "" }
    : { preset: null, customText: String(value) };
}

/**
 * Names for the bot seats, in `BOT_SEATS` order, as a per-player list; a
 * seat left without a name stays empty.
 */
export function botNames(names: readonly string[]): PlayerNames {
  const byPlayer = [...NO_NAMES];
  BOT_SEATS.forEach((seat, index) => {
    byPlayer[seat] = names[index] ?? "";
  });
  const [a, b, c, d] = byPlayer;
  return [a ?? "", b ?? "", c ?? "", d ?? ""];
}

/**
 * The form for a saved setup, or for the first game when there is none.
 * Names are not taken from the setup: every new game gets `names`, freshly
 * drawn (A-21).
 */
export function formFromSetup(setup: GameSetup | null, names: PlayerNames = NO_NAMES): NewGameForm {
  const { config, botLevels } = setup ?? DEFAULT_GAME_SETUP;
  const { end } = config;
  return {
    endMode: end.type,
    rounds: endValueField(end.type === "rounds" ? end.rounds : DEFAULT_ROUNDS, ROUND_PRESETS),
    target: endValueField(end.type === "targetScore" ? end.target : DEFAULT_TARGET, TARGET_PRESETS),
    // A level the screen does not offer (only reachable by editing storage) becomes the default.
    botLevels: [
      selectable(botLevels[0]),
      selectable(botLevels[1]),
      selectable(botLevels[2]),
      selectable(botLevels[3]),
    ],
    names,
  };
}

function selectable(level: BotLevel): BotLevel {
  return (SELECTABLE_BOT_LEVELS as readonly BotLevel[]).includes(level) ? level : DEFAULT_BOT_LEVEL;
}

export function setBotLevel(form: NewGameForm, seat: Player, level: BotLevel): NewGameForm {
  const levels = [...form.botLevels];
  levels[seat] = level;
  const [a, b, c, d] = levels;
  return a === undefined || b === undefined || c === undefined || d === undefined
    ? form
    : { ...form, botLevels: [a, b, c, d] };
}

export function setName(form: NewGameForm, seat: Player, text: string): NewGameForm {
  const names = [...form.names];
  names[seat] = text;
  const [a, b, c, d] = names;
  return a === undefined || b === undefined || c === undefined || d === undefined
    ? form
    : { ...form, names: [a, b, c, d] };
}

export function setAllBotLevels(form: NewGameForm, level: BotLevel): NewGameForm {
  return { ...form, botLevels: [level, level, level, level] };
}

/** The level every bot has, or null when they differ. */
export function commonBotLevel(form: NewGameForm): BotLevel | null {
  const [first, ...rest] = BOT_SEATS.map((seat) => form.botLevels[seat]);
  return first !== undefined && rest.every((level) => level === first) ? first : null;
}

/**
 * The number typed in a custom field. Anything that is not a plain number
 * gives NaN, which the engine rejects as not a whole number; fractions and
 * out-of-range values are passed on for the engine to reject too.
 */
export function parseNumberText(text: string): number {
  const trimmed = text.trim();
  return /^-?\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

function fieldValue(field: EndValueField): number {
  return field.preset ?? parseNumberText(field.customText);
}

export function endCondition(form: NewGameForm): EndCondition {
  return form.endMode === "rounds"
    ? { type: "rounds", rounds: fieldValue(form.rounds) }
    : { type: "targetScore", target: fieldValue(form.target) };
}

export type BuildResult =
  | { readonly ok: true; readonly setup: GameSetup; readonly config: GameConfig }
  | { readonly ok: false; readonly errors: readonly ConfigError[] };

/**
 * The names a game starts with: each as typed, normalized, and a spare name
 * for any left empty, skipping spares already in use.
 */
export function finalNames(form: NewGameForm, spareNames: readonly string[]): PlayerNames {
  const typed = perPlayer((seat) => (seat === HUMAN_SEAT ? "" : normalizeName(form.names[seat])));
  const spares = spareNames.filter((name) => !typed.includes(name));
  return perPlayer((seat) =>
    seat === HUMAN_SEAT || typed[seat] !== "" ? typed[seat] : (spares.shift() ?? ""),
  );
}

/**
 * Validates the form and the house rules through the engine and returns the
 * setup to start and save. Names left empty take one of `spareNames`.
 */
export function buildSetup(
  form: NewGameForm,
  houseRules: RulesConfig,
  spareNames: readonly string[] = [],
): BuildResult {
  const result = createGameConfig({ end: endCondition(form), rules: houseRules });
  if (!result.ok) {
    return { ok: false, errors: result.errors };
  }
  return {
    ok: true,
    config: result.config,
    setup: {
      config: { end: result.config.end, rules: result.config.rules },
      humanSeat: HUMAN_SEAT,
      botLevels: form.botLevels,
      names: finalNames(form, spareNames),
    },
  };
}

/** Errors about the game length, shown next to its field; the rest (house rules) by the start button. */
export function splitErrors(errors: readonly ConfigError[]): {
  readonly end: readonly ConfigError[];
  readonly other: readonly ConfigError[];
} {
  return {
    end: errors.filter((error) => error.field.startsWith("end.")),
    other: errors.filter((error) => !error.field.startsWith("end.")),
  };
}

/** A seed for a new game: any safe integer works; 32 bits are plenty. */
export function newGameSeed(random: () => number = Math.random): number {
  return Math.floor(random() * 2 ** 32);
}
