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
    title: "Frisch Whist",
  },
  screens: {
    home: "Home",
    newGame: "New game",
    game: "Game",
    settings: "Settings",
    rules: "Rules",
    about: "About",
  },
  home: {
    continue: "Continue game",
    summary: {
      line: "{round} · {place} · {score}",
      round: "Round {round}",
      score: "{score} pts",
      place: { first: "1st place", second: "2nd place", third: "3rd place", fourth: "4th place" },
      tiedFor: {
        first: "Tied for 1st",
        second: "Tied for 2nd",
        third: "Tied for 3rd",
        fourth: "Tied for 4th",
      },
    },
  },
  newGame: {
    length: {
      title: "Game length",
      rounds: "Rounds",
      targetScore: "Target score",
      roundsHint: "The game ends after this many rounds ({min}–{max}).",
      targetHint: "The game ends when a player reaches this score ({min}–{max}).",
      custom: "Other",
      customRounds: "Number of rounds",
      customTarget: "Target score",
    },
    opponents: {
      title: "Opponents",
      all: "All opponents",
      levels: {
        easy: "Easy",
        medium: "Medium",
      },
      name: "{seat}: name",
      newNames: "New names",
    },
    houseRules: {
      title: "House rules",
      standard: "The standard rules.",
      changed: {
        one: "1 rule differs from the standard rules.",
        other: "{count} rules differ from the standard rules.",
      },
      edit: "Change in settings",
    },
    start: "Start game",
    replaceSaved: {
      title: "Start a new game?",
      message: "The game in progress will be lost.",
      confirm: "Start over",
      cancel: "Cancel",
    },
  },
  gameScreen: {
    loading: "Dealing the cards…",
    gameOver: "Game over",
    progress: {
      rounds: "Round {round} of {rounds}",
      targetScore: "Round {round} · first to {target} points",
    },
    auction: "Auction",
    auctionMinimum: "Minimum bid {tricks}",
    auctionHighest: "Highest: {bid} ({player})",
    frisch: "Frisch: choosing cards to pass",
    trump: "Trump {suit}",
    trumpAndBalance: "{trump} · {balance}",
    over: "Over by {by}",
    under: "Under by {by}",
    seats: {
      you: "You",
      right: "Right",
      across: "Across",
      left: "Left",
    },
    dealer: "Dealer",
    contractor: "Contract",
    callBid: "Bid {bid}",
    passed: "Passed",
    notCalled: "Waiting",
    yourTurn: "Your turn",
    yourTurnLead: "Your turn · lead",
    yourTurnFollow: "Your turn · follow {suit}",
    thinking: "Thinking…",
    waiting: "Choosing…",
    pass: "Pass",
    chosen: "Cards chosen",
    chosenCount: "{count} chosen",
    declared: "Declared {count}",
    tricks: "Tricks {won}/{declared}",
    score: "{score} pts",
    bidPicker: {
      title: "Your bid",
      noTrump: "NT",
      pass: "Pass",
      bid: "Bid {bid}",
      toBeat: "To beat: {bid} from {player}",
      tricks: "Tricks",
      trump: "Trump · low to high",
    },
    frischPanel: {
      title: "Frisch {number}: choose 3 cards to pass {direction}",
      hint: "Tap a card in your hand to choose it, tap again to put it back.",
      count: "{count} of {total} chosen",
      confirm: "Pass the cards",
      waiting: "Waiting for the others to choose",
    },
    receivedFrom: {
      right: "From the right: {cards}",
      across: "From across: {cards}",
      left: "From the left: {cards}",
    },
    roundSummary: {
      title: "Round {round} · {details}",
      tricks: "Tricks",
      change: "Round",
      total: "Total",
      cancelled: "Nobody made their contract: the round is canceled",
      notCounted: "It does not count; the same dealer deals again",
      counted: "It counts as a round, with no score for anyone",
      continue: "Continue",
    },
    gameOverPanel: {
      newGame: "New game",
      scoreboard: "Scoreboard",
      home: "Home",
    },
    scoreboard: {
      title: "Scoreboard",
      open: "Scores",
      openLabel: "Open the scoreboard",
      round: "Round",
      total: "Total",
      cancelled: "canceled",
      empty: "No round has ended yet.",
      close: "Close",
    },
    declarationPanel: {
      title: "Your declaration · {trump}",
      totalSoFar: "Total so far: {total}",
      partial: {
        one: "Total so far {total} · 1 more to declare",
        other: "Total so far {total} · {count} more to declare",
      },
      finalOver: "Total {total} · Over by {by}",
      finalUnder: "Total {total} · Under by {by}",
      forbidden: "Not {value}: the total would be exactly 13",
      hint: "How many tricks will you take?",
      choose: "Choose a number",
      declare: "Declare {count}",
    },
    trickLabel: "Trick: {cards}",
    trickCard: "{player} {card}",
    cardHint: {
      play: "Plays the card",
      frisch: "Chooses the card to pass, or puts it back",
    },
    cardsLeft: {
      one: "1 card",
      other: "{count} cards",
    },
  },
  settings: {
    language: "Language",
    appearance: {
      title: "Appearance",
      system: "Match device",
      light: "Light",
      dark: "Dark",
    },
    animationSpeed: {
      title: "Animation speed",
      slow: "Slow",
      normal: "Normal",
      fast: "Fast",
    },
    sound: "Sounds",
    haptics: "Vibration",
    on: "On",
    off: "Off",
    tips: {
      title: "Tutorial",
      showAgain: "Show again",
    },
    cardBack: {
      title: "Card back",
      red: "Red",
      blue: "Blue",
    },
    deckColors: {
      title: "Suit colors",
      two: "Two colors",
      four: "Four colors",
    },
    houseRules: {
      title: "House rules",
      reset: "Default",
      openingBidder: {
        title: "Who opens the auction",
        rightOfDealer: "Right of the dealer",
        dealer: "The dealer",
      },
      frischDirection: {
        title: "Frisch cards go",
        right: "Right",
        left: "Left",
        rotating: "Rotating",
        hint: "Rotating passes right, then across, then left.",
      },
      frischesBeforeRedeal: {
        title: "Frisches before a redeal",
      },
      raiseMinimumBidAfterFrisch: {
        title: "Minimum bid rises after a frisch",
        yes: "Yes",
        no: "No",
      },
      cancelledRound: {
        title: "A round where nobody made their contract",
        replay: "Replayed",
        count: "Counted",
        hint: "Nobody scores either way. Replayed: the same dealer deals again and the round doesn't count toward the game length.",
      },
    },
  },
  // Shown one at a time in the first game (R-05). House rules can change the
  // numbers in the rules, so the tips leave those out.
  tips: {
    close: "Got it",
    skip: "Skip tutorial",
    auction: {
      title: "Trump auction",
      body: "The highest bid chooses the trump suit. A bid is a number of tricks and a suit, and whoever wins the auction must take exactly that many. Weak hand? You can pass, but then you are out of this auction.",
    },
    frisch: {
      title: "Frisch",
      body: "Everyone passed, so each player swaps 3 cards before a new auction. It is a chance to improve your hand, for example by getting rid of a short suit.",
    },
    declaration: {
      title: "Declaration",
      body: "How many tricks will you take, exactly? One too many is a miss, just like one too few. The declarations of all four players may not add up to 13.",
    },
    play: {
      title: "Playing cards",
      body: "Tap a card to raise it, and tap it again to play it. Follow the suit led if you can; if not, play any card, trump included. The aim is to take exactly what you declared.",
    },
    summary: {
      title: "Scoring",
      body: "An exact hit scores the number of tricks squared, plus 10. A miss costs 10 points per trick of difference. Declaring zero has its own scoring. The full rules are on the home screen.",
    },
  },
  rules: {
    intro: "The standard rules. House rules can change some details.",
    overview: {
      title: "The game",
      body: "Four players, each playing for themselves, with a standard 52-card deck. Everyone gets 13 cards. Turns and the deal pass to the right. In every round each player commits to an exact number of tricks, and only an exact hit scores well.",
    },
    auction: {
      title: "Trump auction",
      body: "Starting to the right of the dealer, players bid a number of tricks and a trump suit, or pass. The minimum bid is 5. A higher bid has more tricks, or the same number in a higher suit: no trump, clubs, diamonds, hearts, spades. A pass is final. The last player left with a bid wins the auction, sets trump and must take exactly that many tricks.",
    },
    frisch: {
      title: "Frisch",
      body: "If all four players pass, everyone chooses 3 cards and passes them to the player on the right, all at once. The auction starts again and the minimum bid goes up by 1. After 3 frisches with no bid, the same dealer deals again.",
    },
    declarations: {
      title: "Declarations",
      body: "Starting to the right of the auction winner, every other player declares how many tricks they will take, from 0 to 13. The total may not be exactly 13, so the last player may be blocked from one number. A total above 13 makes an over round, below 13 an under round.",
    },
    play: {
      title: "Playing tricks",
      body: "The auction winner leads the first trick, and whoever wins a trick leads the next. Follow the suit led if you can; otherwise play any card, trump included. The highest trump wins the trick, or else the highest card of the suit led.",
    },
    scoring: {
      title: "Scoring",
      body: "A made contract of 1 to 13 scores the number of tricks squared plus 10 (4 tricks: 26). A missed contract costs 10 per trick of difference. A made zero scores 50 in an under round and 25 in an over round. A failed zero scores −50, plus 10 for each trick after the first.",
    },
    cancelled: {
      title: "Canceled round",
      body: "If nobody makes their contract, the round is canceled: nobody scores, and the same dealer deals again.",
    },
    end: {
      title: "End of game",
      body: "The game ends after a set number of rounds, or when someone reaches a target score. The highest score wins, and a tie means several winners.",
    },
  },
  about: {
    description: "A trump auction, frisch and exact contracts. Play against computer players.",
    cardCredit: "Card faces by Dmitry Fomin, released into the public domain (CC0).",
    fontCredit:
      "Fonts: Inter by Rasmus Andersson and Heebo by Oded Ezer, under the SIL Open Font License 1.1.",
    version: "Version {version}",
    privacy: "Privacy policy",
    cardGallery: "Card gallery (developers)",
    watchBots: "Bots-only game (developers)",
    botBench: "Bot runner bench (developers)",
  },
  game: {
    seats: {
      you: "You",
      right: "Player on the right",
      across: "Player across",
      left: "Player on the left",
      numbered: "Player {number}",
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
      counted: "Nobody made their contract. The round is canceled but counts as played",
      notCounted: "Nobody made their contract. The round is canceled and does not count",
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
