import type {
  ActionErrorCode,
  ConfigErrorCode,
  GameEventType,
  IllegalActionReason,
  RecordErrorCode,
} from "@frisch-whist/engine";

// English: the source of truth for every translation file.
//
// Placeholders are written {name}. A message that depends on a number is a
// plural object keyed by CLDR category (`one`, `two`, ..., `other`) and is
// called with a `count` parameter.
//
// Engine codes: `events`, `errors.action`, `errors.illegal`, `errors.config`
// and `errors.record` must name every engine code; the compiler checks it
// here, and i18n tests check every language. An event about a player has a
// `you` wording (the viewer did it) and a `player` wording, because many
// languages (Hebrew among them) conjugate the verb differently.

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
  game: {
    seats: {
      you: "You",
      right: "Right player",
      across: "Player across",
      left: "Left player",
    },
    suits: {
      clubs: "clubs",
      diamonds: "diamonds",
      hearts: "hearts",
      spades: "spades",
    },
    noTrump: "no trump",
    ranks: {
      jack: "Jack",
      queen: "Queen",
      king: "King",
      ace: "Ace",
    },
    card: "{rank} of {suit}",
    bid: "{tricks} {strain}",
    frischDirections: {
      right: "to the right",
      across: "across",
      left: "to the left",
    },
    listSeparator: ", ",
  },
  events: {
    dealt: {
      you: "You dealt the cards",
      player: "{player} dealt the cards",
      redealYou: "You dealt again",
      redealPlayer: "{player} dealt again",
    },
    bid: {
      you: "You bid {bid}",
      player: "{player} bid {bid}",
    },
    passed: {
      you: "You passed",
      player: "{player} passed",
    },
    auctionWon: {
      you: "You won the auction with {bid}",
      player: "{player} won the auction with {bid}",
    },
    frischStarted: "Everyone passed. Frisch {number}: pass 3 cards {direction}",
    frischSelected: {
      you: "You chose your cards",
      player: "{player} chose their cards",
    },
    frischCompleted: "Cards passed. The minimum bid is now {minimumBid}",
    declared: {
      you: {
        one: "You declared {count} trick",
        other: "You declared {count} tricks",
      },
      player: {
        one: "{player} declared {count} trick",
        other: "{player} declared {count} tricks",
      },
    },
    declarationsCompleted: {
      over: "Declarations total {total}: an over round",
      under: "Declarations total {total}: an under round",
    },
    cardPlayed: {
      you: "You played the {card}",
      player: "{player} played the {card}",
    },
    trickWon: {
      you: "You took trick {number}",
      player: "{player} took trick {number}",
    },
    roundScored: "Round over. Your score changed by {change} and is now {score}",
    roundCancelled: {
      counted: "Nobody made their contract. The round is cancelled but counts as played",
      notCounted: "Nobody made their contract. The round is cancelled and does not count",
    },
    gameOver: {
      won: "Game over. You won!",
      sharedWin: "Game over. You share the win with {players}",
      lost: {
        one: "Game over. The winner: {players}",
        other: "Game over. The winners: {players}",
      },
    },
  } satisfies Record<GameEventType, unknown>,
  errors: {
    unexpected: "Something went wrong",
    action: {
      GAME_OVER: "The game is over",
      WRONG_PHASE: "You can't do that now",
      NOT_YOUR_TURN: "It's not your turn",
      ILLEGAL_ACTION: "That move is not allowed",
    } satisfies Record<ActionErrorCode, string>,
    illegal: {
      UNKNOWN_ACTION_TYPE: "Unknown move",
      UNKNOWN_PLAYER: "Unknown player",
      INVALID_BID: "That bid is not valid",
      BID_TOO_LOW: {
        belowMinimum: "Bid at least {minimum} tricks",
        notHigher: "Bid higher than {bid}",
      },
      INVALID_FRISCH_CARDS: "Choose exactly 3 of your cards",
      CARD_NOT_IN_HAND: "That card is not in your hand",
      INVALID_DECLARATION: "Declare between 0 and {max} tricks",
      DECLARATION_MAKES_THIRTEEN:
        "The declarations can't total {max}, so you can't declare {forbidden}",
      INVALID_CARD: "That is not a valid card",
      MUST_FOLLOW_SUIT: "You must follow suit: play {suit}",
    } satisfies Record<IllegalActionReason, unknown>,
    config: {
      NOT_INTEGER: "Must be a whole number",
      OUT_OF_RANGE: "Must be between {min} and {max}",
      INVALID_VALUE: "Not one of the allowed values",
      UNKNOWN_FIELD: "Unknown setting",
    } satisfies Record<ConfigErrorCode, string>,
    record: {
      INVALID_RECORD: "This saved game is damaged and can't be loaded",
    } satisfies Record<RecordErrorCode, string>,
  },
} as const;
