import type { Suit } from "@frisch-whist/engine";
import { type ReactNode, useCallback } from "react";
import { Text } from "react-native";

import { type SuitSurface, suitColorOn } from "../cards";
import { useSettings } from "../settings";

import { SUIT_SYMBOLS } from "./bidText";

const SUIT_OF_SYMBOL = new Map<string, Suit>(
  Object.entries(SUIT_SYMBOLS).map(([suit, symbol]) => [symbol, Number(suit) as Suit]),
);
/** Splits a text around its suit symbols, keeping them. */
const SYMBOL_PATTERN = new RegExp(`(${[...SUIT_OF_SYMBOL.keys()].join("|")})`, "u");

/**
 * Returns a function that draws the suit symbols of a text, such as
 * "Bid 7♥", in their suits' colours on `surface`. A text without symbols
 * comes back as it is.
 */
export function useSuitText(surface: SuitSurface): (text: string) => ReactNode {
  const { deckColors } = useSettings().settings;
  return useCallback(
    (text) => {
      const parts = text.split(SYMBOL_PATTERN);
      if (parts.length === 1) {
        return text;
      }
      return parts.map((part, index) => {
        const suit = SUIT_OF_SYMBOL.get(part);
        return suit === undefined ? (
          part
        ) : (
          <Text key={index} style={{ color: suitColorOn(surface, suit, deckColors) }}>
            {part}
          </Text>
        );
      });
    },
    [surface, deckColors],
  );
}
