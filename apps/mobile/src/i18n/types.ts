/**
 * Shapes of the translation files. English (`languages/en.ts`) is the
 * source of truth: every other language must have exactly its shape, which
 * the compiler checks through `satisfies Translations`.
 */

/** CLDR plural categories, as returned by `Intl.PluralRules#select`. */
export type PluralCategory = "zero" | "one" | "two" | "few" | "many" | "other";

/**
 * A message that depends on a count. `other` is required; a language adds
 * the categories its plural rules use (Hebrew: `one`, `two`, `other`).
 */
export type Plural = { readonly other: string } & Partial<
  Readonly<Record<Exclude<PluralCategory, "other">, string>>
>;

/** A section groups messages; it never has a key named `other`. */
export interface Section {
  readonly [key: string]: string | Plural | Section;
}

/** The shape another language must match: same keys, any wording. */
export type TranslationShape<T> = T extends string
  ? string
  : T extends { readonly other: string }
    ? Plural
    : { readonly [K in keyof T]: TranslationShape<T[K]> };

type Join<Prefix extends string, Key extends string> = Prefix extends "" ? Key : `${Prefix}.${Key}`;

/** Dotted paths to every message of type `Leaf` in `T`. */
type PathsTo<T, Leaf, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends Leaf
    ? Join<Prefix, K>
    : T[K] extends string | { readonly other: string }
      ? never
      : PathsTo<T[K], Leaf, Join<Prefix, K>>;
}[keyof T & string];

export type TextKeyOf<T> = PathsTo<T, string>;
export type PluralKeyOf<T> = PathsTo<T, { readonly other: string }>;

/** Values substituted for `{name}` placeholders. */
export type MessageParams = Readonly<Record<string, string | number>>;
