// English: the source of truth for every translation file.
//
// Placeholders are written {name}. A message that depends on a number is a
// plural object keyed by CLDR category (`one`, `two`, ..., `other`) and is
// called with a `count` parameter.

export const en = {
  app: {
    title: "Israeli Whist",
  },
  placeholder: {
    dealt: {
      one: "Engine check: player {player} was dealt {count} card",
      other: "Engine check: player {player} was dealt {count} cards",
    },
    language: "Language",
    directionStart: "Start",
    directionEnd: "End",
    botBench: "Bot runner bench",
  },
} as const;
