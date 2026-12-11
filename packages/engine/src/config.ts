/**
 * Game configuration: house rules (`RulesConfig`) and the end-of-game
 * condition, combined into a validated `GameConfig`.
 *
 * Defaults follow docs/RULES.md ("House rules" and "End of game"). Values
 * that are fixed rules rather than house rules (the base minimum bid, scoring
 * values) are not configurable and live in their own modules.
 */

// --- House rules ----------------------------------------------------------

export type OpeningBidder = "rightOfDealer" | "dealer";
export type FrischDirection = "right" | "left" | "rotating";
export type CancelledRoundMode = "replay" | "count";

export interface RulesConfig {
  /** Who opens the auction: the player to the dealer's right, or the dealer. */
  readonly openingBidder: OpeningBidder;
  /** Where frisch cards go; "rotating" passes right, then across, then left. */
  readonly frischDirection: FrischDirection;
  /** How many frisches are allowed before an all-pass forces a redeal. */
  readonly frischesBeforeRedeal: 2 | 3;
  /** Whether the minimum bid rises by 1 after each frisch (otherwise it stays at 5). */
  readonly raiseMinimumBidAfterFrisch: boolean;
  /**
   * A round where nobody made their contract is always cancelled (nobody scores).
   * This decides whether it counts: "replay" = not counted, the same dealer
   * deals again; "count" = counted as a round, the dealer passes right.
   */
  readonly cancelledRound: CancelledRoundMode;
}

export const DEFAULT_RULES: RulesConfig = Object.freeze({
  openingBidder: "rightOfDealer",
  frischDirection: "right",
  frischesBeforeRedeal: 3,
  raiseMinimumBidAfterFrisch: true,
  cancelledRound: "replay",
});

/** Allowed values for every house rule, used for runtime validation. */
export const RULE_OPTIONS = {
  openingBidder: ["rightOfDealer", "dealer"],
  frischDirection: ["right", "left", "rotating"],
  frischesBeforeRedeal: [2, 3],
  raiseMinimumBidAfterFrisch: [true, false],
  cancelledRound: ["replay", "count"],
} as const satisfies { readonly [K in keyof RulesConfig]: readonly RulesConfig[K][] };

// --- End of game ----------------------------------------------------------

export const ROUNDS_MIN = 1;
export const ROUNDS_MAX = 20;
export const TARGET_MIN = 50;
export const TARGET_MAX = 500;

/** Preset choices offered in the setup screen; any whole number in range is also allowed. */
export const ROUND_PRESETS: readonly number[] = [5, 10];
export const TARGET_PRESETS: readonly number[] = [50, 100];

export type EndCondition =
  | { readonly type: "rounds"; readonly rounds: number }
  | { readonly type: "targetScore"; readonly target: number };

// --- Game config ----------------------------------------------------------

export interface GameConfig {
  readonly end: EndCondition;
  readonly rules: RulesConfig;
}

export interface GameConfigInput {
  readonly end: EndCondition;
  /** House rules to override; anything omitted uses `DEFAULT_RULES`. */
  readonly rules?: Partial<RulesConfig>;
}

/** Every code a `ConfigError` can carry. Apps translate each one. */
export const CONFIG_ERROR_CODES = [
  "NOT_INTEGER",
  "OUT_OF_RANGE",
  "INVALID_VALUE",
  "UNKNOWN_FIELD",
] as const;

export type ConfigErrorCode = (typeof CONFIG_ERROR_CODES)[number];

/** A validation problem, with a dotted `field` path (e.g. `"end.rounds"`) for the UI. */
export interface ConfigError {
  readonly code: ConfigErrorCode;
  readonly field: string;
  readonly data: Readonly<Record<string, unknown>>;
}

export type ConfigResult =
  | { readonly ok: true; readonly config: GameConfig }
  | { readonly ok: false; readonly errors: readonly ConfigError[] };

/**
 * Builds a `GameConfig` from user input: fills omitted house rules with
 * defaults and validates everything. Returns all problems at once instead of
 * throwing, so the setup screen can show each next to its field.
 *
 * Validates at runtime as well as by type, since input may later arrive as
 * JSON over the network.
 */
export function createGameConfig(input: GameConfigInput): ConfigResult {
  // Read rules as loose data: JSON input may hold explicit undefineds or unknown keys.
  const rawRules: Readonly<Record<string, unknown>> = input.rules ?? {};
  const errors: ConfigError[] = [...validateEnd(input.end), ...validateRules(rawRules)];
  if (errors.length > 0) {
    return { ok: false, errors };
  }
  const overrides = Object.fromEntries(
    Object.entries(rawRules).filter(([, value]) => value !== undefined),
  );
  const config: GameConfig = Object.freeze({
    end: Object.freeze({ ...input.end }),
    rules: Object.freeze({ ...DEFAULT_RULES, ...overrides }),
  });
  return { ok: true, config };
}

function validateEnd(end: EndCondition): ConfigError[] {
  // Read through a loose view: the static type rules out bad shapes, JSON input does not.
  const loose = end as { type?: unknown; rounds?: unknown; target?: unknown };
  switch (loose.type) {
    case "rounds":
      return validateWholeNumber("end.rounds", loose.rounds, ROUNDS_MIN, ROUNDS_MAX);
    case "targetScore":
      return validateWholeNumber("end.target", loose.target, TARGET_MIN, TARGET_MAX);
    default:
      return [
        {
          code: "INVALID_VALUE",
          field: "end.type",
          data: { value: loose.type, allowed: ["rounds", "targetScore"] },
        },
      ];
  }
}

function validateWholeNumber(
  field: string,
  value: unknown,
  min: number,
  max: number,
): ConfigError[] {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return [{ code: "NOT_INTEGER", field, data: { value } }];
  }
  if (value < min || value > max) {
    return [{ code: "OUT_OF_RANGE", field, data: { value, min, max } }];
  }
  return [];
}

function validateRules(rules: Readonly<Record<string, unknown>>): ConfigError[] {
  const errors: ConfigError[] = [];
  for (const [key, value] of Object.entries(rules)) {
    const field = `rules.${key}`;
    if (!isRuleKey(key)) {
      errors.push({ code: "UNKNOWN_FIELD", field, data: {} });
      continue;
    }
    const allowed: readonly unknown[] = RULE_OPTIONS[key];
    if (value !== undefined && !allowed.includes(value)) {
      errors.push({ code: "INVALID_VALUE", field, data: { value, allowed } });
    }
  }
  return errors;
}

function isRuleKey(key: string): key is keyof RulesConfig {
  return Object.hasOwn(RULE_OPTIONS, key);
}
