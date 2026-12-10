import {
  FALLBACK_LANGUAGE,
  LANGUAGES,
  type LanguageCode,
  type PluralKey,
  type TextKey,
} from "./registry";
import type { MessageParams, Plural, PluralCategory } from "./types";

export interface Translate {
  (key: TextKey, params?: MessageParams): string;
  (key: PluralKey, params: MessageParams & { readonly count: number }): string;
}

const PLACEHOLDER = /\{(\w+)\}/g;

/** Replaces `{name}` with `params.name`; unknown placeholders stay as written. */
export function interpolate(message: string, params: MessageParams = {}): string {
  return message.replace(PLACEHOLDER, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

function lookup(language: LanguageCode, key: string): unknown {
  let node: unknown = LANGUAGES[language].messages;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) {
      return undefined;
    }
    node = (node as Record<string, unknown>)[part];
  }
  return node;
}

function isPlural(node: unknown): node is Plural {
  return typeof node === "object" && node !== null && typeof (node as Plural).other === "string";
}

function pluralSelector(language: LanguageCode): (count: number) => PluralCategory {
  if (typeof Intl === "object" && typeof Intl.PluralRules === "function") {
    const rules = new Intl.PluralRules(language);
    return (count) => rules.select(count);
  }
  // No Intl support: English-like rules are the least bad guess.
  return (count) => (count === 1 ? "one" : "other");
}

function resolve(
  language: LanguageCode,
  key: string,
  params: MessageParams | undefined,
  selectPlural: (count: number) => PluralCategory,
): string | undefined {
  const node = lookup(language, key);
  if (typeof node === "string") {
    return interpolate(node, params);
  }
  if (isPlural(node)) {
    const count = params?.count;
    const category = typeof count === "number" ? selectPlural(count) : "other";
    return interpolate(node[category] ?? node.other, params);
  }
  return undefined;
}

/**
 * Builds the `t` function for one language. Keys are checked at compile
 * time; at run time a key missing from a language falls back to English,
 * and then to the key itself, so a gap never crashes the app.
 */
export function createTranslator(language: LanguageCode): Translate {
  const selectPlural = pluralSelector(language);
  const selectFallbackPlural = pluralSelector(FALLBACK_LANGUAGE);
  return (key: string, params?: MessageParams) =>
    resolve(language, key, params, selectPlural) ??
    resolve(FALLBACK_LANGUAGE, key, params, selectFallbackPlural) ??
    key;
}
