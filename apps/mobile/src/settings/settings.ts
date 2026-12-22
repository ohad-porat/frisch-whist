import {
  BOT_LEVELS,
  type BotLevel,
  DEFAULT_RULES,
  type GameConfigInput,
  type PerPlayer,
  type Player,
  ROUNDS_MIN,
  RULE_OPTIONS,
  type RulesConfig,
  createGameConfig,
  isPlayer,
} from "@frisch-whist/engine";

import { type PlayerNames, parsePlayerNames } from "../names/names";
import { NO_TIPS_SEEN, type TipId, parseSeenTips } from "../tips/tips";

/**
 * The player's saved settings (A-07): their types, defaults and the parser
 * that turns whatever is in storage back into valid settings. Pure: storage
 * lives in `settingsStore.ts`. The language is stored on its own by the i18n
 * module, because it is needed before the first render and across the reload
 * a direction change triggers.
 */

export const APPEARANCES = ["system", "light", "dark"] as const;
/** Follow the device, or force light or dark. */
export type Appearance = (typeof APPEARANCES)[number];

export const ANIMATION_SPEEDS = ["slow", "normal", "fast"] as const;
export type AnimationSpeed = (typeof ANIMATION_SPEEDS)[number];

/** Colour of the card backs (A-09). */
export const CARD_BACKS = ["red", "blue"] as const;
export type CardBack = (typeof CARD_BACKS)[number];

/**
 * The deck's suit colours (A-18): the usual red and black, or four colours,
 * diamonds blue and clubs green, so each suit is told apart at a glance.
 */
export const DECK_COLORS = ["two", "four"] as const;
export type DeckColors = (typeof DECK_COLORS)[number];

/**
 * The setup of the last game started, offered again by the new-game screen
 * (A-08). Its house rules are the ones that game used; new games take them
 * from `Settings.houseRules`.
 */
export interface GameSetup {
  readonly config: GameConfigInput;
  readonly humanSeat: Player;
  /** Level of the bot in each seat; the human's entry is ignored. */
  readonly botLevels: PerPlayer<BotLevel>;
  /**
   * The opponents' names for this game (A-21); the human's entry is
   * ignored. A new game draws fresh ones, so the new-game screen does not
   * reuse them. Empty in setups saved before names existed.
   */
  readonly names: PlayerNames;
}

export interface Settings {
  readonly appearance: Appearance;
  readonly animationSpeed: AnimationSpeed;
  readonly cardBack: CardBack;
  readonly deckColors: DeckColors;
  /** How this player's group plays; every new game uses them. */
  readonly houseRules: RulesConfig;
  /** Sound effects on the table (R-05). */
  readonly sound: boolean;
  /** Vibration on the table (R-05). */
  readonly haptics: boolean;
  /** The first-game tips not to show again (R-05). */
  readonly seenTips: readonly TipId[];
  readonly lastGameSetup: GameSetup | null;
}

/** Bump when a stored field changes meaning; older data then falls back to defaults. */
export const SETTINGS_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = Object.freeze({
  appearance: "system",
  animationSpeed: "normal",
  cardBack: "red",
  deckColors: "two",
  houseRules: DEFAULT_RULES,
  sound: true,
  haptics: true,
  seenTips: NO_TIPS_SEEN,
  lastGameSetup: null,
});

/** Multiplies every animation duration. */
const ANIMATION_DURATION_FACTOR: Readonly<Record<AnimationSpeed, number>> = {
  slow: 1.5,
  normal: 1,
  fast: 0.5,
};

/** Pause before each bot move at normal speed, so play is easy to follow. */
const BASE_BOT_DELAY_MS = 600;

export function animationDurationFactor(speed: AnimationSpeed): number {
  return ANIMATION_DURATION_FACTOR[speed];
}

/** The game session's `botDelayMs` for an animation speed. */
export function botDelayMs(speed: AnimationSpeed): number {
  return Math.round(BASE_BOT_DELAY_MS * ANIMATION_DURATION_FACTOR[speed]);
}

/** The palette to use: the forced one, or the device's. */
export function resolveColorScheme(
  appearance: Appearance,
  deviceScheme: string | null | undefined,
): "light" | "dark" {
  if (appearance !== "system") {
    return appearance;
  }
  return deviceScheme === "dark" ? "dark" : "light";
}

/** The shape written to storage. */
export function serializeSettings(settings: Settings): string {
  return JSON.stringify({ version: SETTINGS_VERSION, ...settings });
}

/**
 * Settings from a stored string. Never throws: missing, broken or
 * unknown-version data gives the defaults, and each invalid field falls back
 * to its own default without discarding the others.
 */
export function parseSettings(stored: string | null): Settings {
  if (stored === null) {
    return DEFAULT_SETTINGS;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(stored);
  } catch {
    return DEFAULT_SETTINGS;
  }
  if (!isRecord(raw) || raw.version !== SETTINGS_VERSION) {
    return DEFAULT_SETTINGS;
  }
  return {
    appearance: oneOf(APPEARANCES, raw.appearance) ?? DEFAULT_SETTINGS.appearance,
    animationSpeed: oneOf(ANIMATION_SPEEDS, raw.animationSpeed) ?? DEFAULT_SETTINGS.animationSpeed,
    cardBack: oneOf(CARD_BACKS, raw.cardBack) ?? DEFAULT_SETTINGS.cardBack,
    deckColors: oneOf(DECK_COLORS, raw.deckColors) ?? DEFAULT_SETTINGS.deckColors,
    houseRules: parseHouseRules(raw.houseRules) ?? DEFAULT_SETTINGS.houseRules,
    sound: typeof raw.sound === "boolean" ? raw.sound : DEFAULT_SETTINGS.sound,
    haptics: typeof raw.haptics === "boolean" ? raw.haptics : DEFAULT_SETTINGS.haptics,
    seenTips: parseSeenTips(raw.seenTips),
    lastGameSetup: parseGameSetup(raw.lastGameSetup),
  };
}

/**
 * Stored house rules, checked by the engine, or null if they are missing or
 * no longer valid. Rules missing from the stored object take the standard
 * value, so a rule added later does not discard the others.
 */
export function parseHouseRules(raw: unknown): RulesConfig | null {
  if (!isRecord(raw)) {
    return null;
  }
  // The engine validates rules as part of a game config; any valid end will do.
  const result = createGameConfig({
    end: { type: "rounds", rounds: ROUNDS_MIN },
    rules: raw,
  });
  return result.ok ? result.config.rules : null;
}

/** How many house rules differ from the standard ones. */
export function changedRuleCount(rules: RulesConfig): number {
  return (Object.keys(RULE_OPTIONS) as (keyof RulesConfig)[]).filter(
    (rule) => rules[rule] !== DEFAULT_RULES[rule],
  ).length;
}

/**
 * A stored game setup, checked by the engine's own validation, or null if
 * it is missing or no longer valid (for example after a rules change).
 */
export function parseGameSetup(raw: unknown): GameSetup | null {
  if (!isRecord(raw) || !isPlayer(raw.humanSeat)) {
    return null;
  }
  const botLevels = parseBotLevels(raw.botLevels);
  const config = raw.config;
  if (botLevels === null || !isRecord(config) || !isRecord(config.end)) {
    return null;
  }
  if (config.rules !== undefined && !isRecord(config.rules)) {
    return null;
  }
  // The checks above rule out shapes that would crash it; it validates the rest.
  const result = createGameConfig(config as unknown as GameConfigInput);
  if (!result.ok) {
    return null;
  }
  return {
    config: { end: result.config.end, rules: result.config.rules },
    humanSeat: raw.humanSeat,
    botLevels,
    names: parsePlayerNames(raw.names),
  };
}

function parseBotLevels(raw: unknown): PerPlayer<BotLevel> | null {
  if (!Array.isArray(raw) || raw.length !== 4) {
    return null;
  }
  const [a, b, c, d] = [0, 1, 2, 3].map((seat) => oneOf(BOT_LEVELS, raw[seat]));
  if (a == null || b == null || c == null || d == null) {
    return null;
  }
  return [a, b, c, d];
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function oneOf<const T extends string>(options: readonly T[], value: unknown): T | null {
  return options.find((option) => option === value) ?? null;
}
