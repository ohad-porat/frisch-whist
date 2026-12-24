import type { Translations } from "../registry";

// Hebrew. Must match the shape of en.ts exactly (checked by the compiler and
// by i18n.test.ts). Hebrew plurals use the categories one, two and other.
// No grammatical gender for the human or another player (players have
// names, and a name does not say which form fits): the human is addressed
// in forms that are the same for both in writing ("תורך", "קיבלת") or with
// nouns and infinitives ("בחירת מספר", "להכריז"), never imperatives or
// future tense; other players' states are nouns ("בחשיבה…"). Role and seat
// nouns keep their usual form ("מחלק", "השחקן מימין", "שחקן 1").

export const he = {
  app: {
    title: "וויסט ישראלי",
  },
  screens: {
    home: "בית",
    newGame: "משחק חדש",
    game: "משחק",
    settings: "הגדרות",
    rules: "חוקים",
    about: "אודות",
  },
  home: {
    continue: "המשך משחק",
    summary: {
      line: "{round} · {place} · {score}",
      round: "סיבוב {round}",
      score: "{score} נק׳",
      place: { first: "מקום 1", second: "מקום 2", third: "מקום 3", fourth: "מקום 4" },
      tiedFor: {
        first: "תיקו במקום 1",
        second: "תיקו במקום 2",
        third: "תיקו במקום 3",
        fourth: "תיקו במקום 4",
      },
    },
  },
  newGame: {
    length: {
      title: "אורך המשחק",
      rounds: "סיבובים",
      targetScore: "ניקוד יעד",
      roundsHint: "המשחק נגמר אחרי מספר הסיבובים הזה ({min}–{max}).",
      targetHint: "המשחק נגמר כששחקן מגיע לניקוד הזה ({min}–{max}).",
      custom: "אחר",
      customRounds: "מספר סיבובים",
      customTarget: "ניקוד יעד",
    },
    opponents: {
      title: "יריבים",
      all: "כל היריבים",
      levels: {
        easy: "קל",
        medium: "בינוני",
      },
      name: "{seat}: שם",
      newNames: "שמות חדשים",
    },
    houseRules: {
      title: "חוקי בית",
      standard: "החוקים הרגילים.",
      changed: {
        one: "חוק אחד שונה מהחוקים הרגילים.",
        two: "שני חוקים שונים מהחוקים הרגילים.",
        other: "{count} חוקים שונים מהחוקים הרגילים.",
      },
      edit: "שינוי בהגדרות",
    },
    start: "התחלת משחק",
    replaceSaved: {
      title: "להתחיל משחק חדש?",
      message: "המשחק הנוכחי יימחק.",
      confirm: "התחלה מחדש",
      cancel: "ביטול",
    },
  },
  gameScreen: {
    loading: "מחלקים את הקלפים…",
    gameOver: "המשחק נגמר",
    progress: {
      rounds: "סיבוב {round} מתוך {rounds}",
      targetScore: "סיבוב {round} · עד {target} נקודות",
    },
    auction: "מכרז",
    auctionMinimum: "מינימום {tricks}",
    auctionHighest: "הגבוהה: {bid} ({player})",
    frisch: "פריש: בוחרים קלפים להעביר",
    trump: "חותך {suit}",
    trumpAndBalance: "{trump} · {balance}",
    over: "אובר {by}",
    under: "אנדר {by}",
    seats: {
      you: "אני",
      right: "ימין",
      across: "ממול",
      left: "שמאל",
    },
    dealer: "מחלק",
    contractor: "חוזה",
    callBid: "הצעה {bid}",
    passed: "פאס",
    notCalled: "ממתין",
    yourTurn: "תורך",
    yourTurnLead: "תורך · פתיחה",
    yourTurnFollow: "תורך · סדרת {suit}",
    thinking: "בחשיבה…",
    waiting: "בבחירה…",
    pass: "פאס",
    chosen: "הקלפים נבחרו",
    chosenCount: "נבחרו {count}",
    declared: "הכרזה: {count}",
    tricks: "לקיחות: {won}/{declared}",
    score: "{score} נק׳",
    bidPicker: {
      title: "ההצעה שלך",
      noTrump: "ללא",
      pass: "פאס",
      bid: "הצעה: {bid}",
      toBeat: "צריך לעבור: {bid} של {player}",
      tricks: "לקיחות",
      trump: "חותך · מהנמוך לגבוה",
    },
    frischPanel: {
      title: "פריש {number}: בוחרים 3 קלפים להעברה {direction}",
      hint: "לחיצה על קלף ביד בוחרת אותו, לחיצה נוספת מחזירה.",
      count: "נבחרו {count} מתוך {total}",
      confirm: "להעביר את הקלפים",
      waiting: "מחכים שהשאר יבחרו",
    },
    receivedFrom: {
      right: "קיבלת מימין: {cards}",
      across: "קיבלת מהשחקן ממול: {cards}",
      left: "קיבלת משמאל: {cards}",
    },
    roundSummary: {
      title: "סיבוב {round} · {details}",
      tricks: "לקיחות",
      change: "בסיבוב",
      total: "סה״כ",
      cancelled: "אף אחד לא עמד בחוזה: הסיבוב בוטל",
      notCounted: "הוא לא נספר, ואותו מחלק מחלק שוב",
      counted: "הוא נספר כסיבוב, בלי ניקוד לאף אחד",
      continue: "המשך",
    },
    gameOverPanel: {
      newGame: "משחק חדש",
      scoreboard: "טבלת ניקוד",
      home: "למסך הבית",
    },
    scoreboard: {
      title: "טבלת ניקוד",
      open: "ניקוד",
      openLabel: "פתיחת טבלת הניקוד",
      round: "סיבוב",
      total: "סה״כ",
      cancelled: "בוטל",
      empty: "עוד לא הסתיים אף סיבוב.",
      close: "סגירה",
    },
    declarationPanel: {
      title: "ההכרזה שלך · {trump}",
      totalSoFar: "סה״כ עד כה: {total}",
      partial: {
        one: "סה״כ עד כה {total} · עוד שחקן אחד יכריז",
        two: "סה״כ עד כה {total} · עוד שני שחקנים יכריזו",
        other: "סה״כ עד כה {total} · עוד {count} יכריזו",
      },
      finalOver: "סה״כ {total} · אובר {by}",
      finalUnder: "סה״כ {total} · אנדר {by}",
      forbidden: "אסור {value}: הסכום יהיה בדיוק 13",
      hint: "כמה לקיחות?",
      choose: "בחירת מספר",
      declare: "להכריז {count}",
    },
    trickLabel: "לקיחה: {cards}",
    trickCard: "{player} {card}",
    cardHint: {
      play: "לשחק את הקלף",
      frisch: "לבחור את הקלף להעברה, או להחזיר אותו",
    },
    cardsLeft: {
      one: "קלף אחד",
      two: "שני קלפים",
      other: "{count} קלפים",
    },
  },
  settings: {
    language: "שפה",
    appearance: {
      title: "מראה",
      system: "לפי המכשיר",
      light: "בהיר",
      dark: "כהה",
    },
    animationSpeed: {
      title: "מהירות אנימציה",
      slow: "איטית",
      normal: "רגילה",
      fast: "מהירה",
    },
    sound: "צלילים",
    haptics: "רטט",
    on: "פועל",
    off: "כבוי",
    tips: {
      title: "מדריך",
      showAgain: "להציג שוב",
    },
    cardBack: {
      title: "גב הקלפים",
      red: "אדום",
      blue: "כחול",
    },
    deckColors: {
      title: "צבעי הצורות",
      two: "שני צבעים",
      four: "ארבעה צבעים",
    },
    houseRules: {
      title: "חוקי בית",
      reset: "ברירת מחדל",
      openingBidder: {
        title: "מי פותח את המכרז",
        rightOfDealer: "השחקן מימין למחלק",
        dealer: "המחלק",
      },
      frischDirection: {
        title: "לאן עוברים קלפי הפריש",
        right: "ימינה",
        left: "שמאלה",
        rotating: "מתחלף",
        hint: "מתחלף: ימינה, אחר כך לשחקן ממול, ואז שמאלה.",
      },
      frischesBeforeRedeal: {
        title: "פרישים לפני חלוקה מחדש",
      },
      raiseMinimumBidAfterFrisch: {
        title: "ההצעה המינימלית עולה אחרי פריש",
        yes: "כן",
        no: "לא",
      },
      cancelledRound: {
        title: "סיבוב שבו אף אחד לא עמד בחוזה",
        replay: "משוחק מחדש",
        count: "נספר",
        hint: "בכל מקרה אף אחד לא מקבל נקודות. משוחק מחדש: אותו מחלק מחלק שוב, והסיבוב לא נספר באורך המשחק.",
      },
    },
  },
  tips: {
    close: "הבנתי",
    skip: "דילוג על המדריך",
    auction: {
      title: "מכרז על החותך",
      body: "ההצעה הגבוהה ביותר קובעת את החותך. הצעה היא מספר לקיחות וסדרה, ומי שזוכה במכרז צריך לקחת בדיוק את המספר הזה. היד חלשה? אפשר להגיד פאס, אבל אז יוצאים מהמכרז הזה.",
    },
    frisch: {
      title: "פריש",
      body: "כולם אמרו פאס, אז כל שחקן מעביר 3 קלפים ומקבל 3 לפני מכרז חדש. זו הזדמנות לשפר את היד, למשל להיפטר מסדרה קצרה.",
    },
    declaration: {
      title: "הכרזה",
      body: "כמה לקיחות בדיוק יהיו לך? לקיחה אחת יותר מדי היא פספוס, בדיוק כמו אחת פחות מדי. סכום ההכרזות של כל הארבעה לא יכול להיות 13.",
    },
    play: {
      title: "משחקים קלפים",
      body: "לחיצה על קלף מרימה אותו, ולחיצה נוספת משחקת אותו. חובה לשחק בסדרה שהובלה אם יש לך; אם אין, אפשר לשחק כל קלף, גם חותך. המטרה היא לקחת בדיוק את מה שהכרזת.",
    },
    summary: {
      title: "ניקוד",
      body: "פגיעה מדויקת שווה את מספר הלקיחות בריבוע ועוד 10. פספוס עולה 10 נקודות לכל לקיחה של הפרש. להכרזה על אפס יש ניקוד משלה. החוקים המלאים נמצאים במסך הבית.",
    },
  },
  rules: {
    intro: "החוקים הרגילים. חוקי בית יכולים לשנות חלק מהפרטים.",
    overview: {
      title: "המשחק",
      body: "ארבעה שחקנים, כל אחד לעצמו, עם חפיסה רגילה של 52 קלפים. כל שחקן מקבל 13 קלפים. התור והחלוקה עוברים ימינה. בכל סיבוב כל שחקן מתחייב למספר מדויק של לקיחות, ורק פגיעה מדויקת מביאה ניקוד טוב.",
    },
    auction: {
      title: "מכרז על החותך",
      body: "החל מהשחקן שמימין למחלק, כל שחקן מציע מספר לקיחות וסדרת חותך, או אומר פאס. ההצעה המינימלית היא 5. הצעה גבוהה יותר היא יותר לקיחות, או אותו מספר בסדרה גבוהה יותר: בלי חותך, תלתן, יהלום, לב, עלה. פאס הוא סופי. השחקן האחרון שנשאר עם הצעה זוכה במכרז, קובע את החותך וצריך לקחת בדיוק את מספר הלקיחות שהציע.",
    },
    frisch: {
      title: "פריש",
      body: "אם כל הארבעה אומרים פאס, כל שחקן בוחר 3 קלפים ומעביר אותם לשחקן שמימינו, כולם באותו זמן. המכרז מתחיל מחדש וההצעה המינימלית עולה ב-1. אחרי 3 פרישים בלי הצעה, אותו מחלק מחלק מחדש.",
    },
    declarations: {
      title: "הכרזות",
      body: "החל מהשחקן שמימין לזוכה במכרז, כל שאר השחקנים מכריזים כמה לקיחות ייקחו, מ-0 עד 13. הסכום לא יכול להיות בדיוק 13, ולכן ייתכן שהשחקן האחרון לא יוכל להכריז מספר אחד. סכום מעל 13 הוא סיבוב אובר, ומתחת ל-13 סיבוב אנדר.",
    },
    play: {
      title: "משחק הלקיחות",
      body: "הזוכה במכרז פותח את הלקיחה הראשונה, ומי שלוקח לקיחה פותח את הבאה. חובה לשחק בסדרה שהובלה אם יש לך; אחרת אפשר לשחק כל קלף, גם חותך. החותך הגבוה ביותר לוקח, ואם לא שוחק חותך, הקלף הגבוה ביותר בסדרה שהובלה.",
    },
    scoring: {
      title: "ניקוד",
      body: "חוזה של 1 עד 13 שהושג שווה את מספר הלקיחות בריבוע ועוד 10 (4 לקיחות: 26). חוזה שהוחמץ עולה 10 נקודות לכל לקיחה של הפרש. אפס שהושג שווה 50 בסיבוב אנדר ו-25 בסיבוב אובר. אפס שנכשל שווה −50, ועוד 10 לכל לקיחה אחרי הראשונה.",
    },
    cancelled: {
      title: "סיבוב מבוטל",
      body: "אם אף אחד לא עמד בחוזה שלו, הסיבוב מבוטל: אף אחד לא מקבל ניקוד, ואותו מחלק מחלק שוב.",
    },
    end: {
      title: "סוף המשחק",
      body: "המשחק נגמר אחרי מספר סיבובים שנקבע מראש, או כשמישהו מגיע לניקוד יעד. הניקוד הגבוה ביותר מנצח, ובתיקו יש כמה מנצחים.",
    },
  },
  about: {
    description: "מכרז על החותך, פריש וחוזים מדויקים. משחקים נגד שחקני מחשב.",
    cardCredit: "ציורי הקלפים: דמיטרי פומין, בנחלת הכלל (CC0).",
    fontCredit:
      "גופנים: Inter מאת רסמוס אנדרסון ו-Heebo מאת עודד עזר, ברישיון SIL Open Font License 1.1.",
    version: "גרסה {version}",
    privacy: "מדיניות פרטיות",
    cardGallery: "גלריית קלפים (למפתחים)",
    watchBots: "צפייה במשחק בוטים (למפתחים)",
    botBench: "השוואת הרצת בוטים (למפתחים)",
  },
  game: {
    seats: {
      you: "אני",
      right: "השחקן מימין",
      across: "השחקן ממול",
      left: "השחקן משמאל",
      numbered: "שחקן {number}",
    },
    suits: {
      clubs: "תלתן",
      diamonds: "יהלום",
      hearts: "לב",
      spades: "עלה",
    },
    noTrump: "בלי חותך",
    ranks: {
      jack: "נסיך",
      queen: "מלכה",
      king: "מלך",
      ace: "אס",
    },
    card: "{rank} {suit}",
    bid: "{tricks} {strain}",
    frischDirections: {
      right: "ימינה",
      across: "לשחקן ממול",
      left: "שמאלה",
    },
    listSeparator: ", ",
  },
  // Sentences about another player are worded without grammatical gender:
  // players have names (A-21), and a name does not say which form fits.
  events: {
    dealt: {
      you: "חילקת את הקלפים",
      player: "הקלפים חולקו על ידי {player}",
      redealYou: "חילקת שוב",
      redealPlayer: "הקלפים חולקו שוב על ידי {player}",
    },
    bid: {
      you: "הצעת {bid}",
      player: "{player}: הצעה {bid}",
    },
    passed: {
      you: "אמרת פאס",
      player: "{player}: פאס",
    },
    auctionWon: {
      you: "זכית במכרז עם {bid}",
      player: "המכרז נסגר לטובת {player} עם {bid}",
    },
    frischStarted: "כולם אמרו פאס. פריש {number}: מעבירים 3 קלפים {direction}",
    frischSelected: {
      you: "בחרת קלפים",
      player: "{player}: הקלפים נבחרו",
    },
    frischCompleted: "הקלפים הועברו. ההצעה המינימלית עכשיו {minimumBid}",
    declared: {
      you: {
        one: "הכרזת על לקיחה אחת",
        two: "הכרזת על שתי לקיחות",
        other: "הכרזת על {count} לקיחות",
      },
      player: {
        one: "{player}: הכרזה על לקיחה אחת",
        two: "{player}: הכרזה על שתי לקיחות",
        other: "{player}: הכרזה על {count} לקיחות",
      },
    },
    declarationsCompleted: {
      over: "סך ההכרזות {total}: סיבוב אובר",
      under: "סך ההכרזות {total}: סיבוב אנדר",
    },
    cardPlayed: {
      you: "שיחקת {card}",
      player: "{player}: {card}",
    },
    trickWon: {
      you: "לקחת את לקיחה מספר {number}",
      player: "לקיחה מספר {number}: {player}",
    },
    roundScored: "הסיבוב נגמר. הניקוד שלך השתנה ב-{change} ועומד על {score}",
    roundCancelled: {
      counted: "אף אחד לא עמד בחוזה. הסיבוב מבוטל אבל נספר",
      notCounted: "אף אחד לא עמד בחוזה. הסיבוב מבוטל ולא נספר",
    },
    gameOver: {
      won: "המשחק נגמר. ניצחת!",
      sharedWin: "המשחק נגמר. ניצחת יחד עם {players}",
      lost: {
        one: "המשחק נגמר. ניצחון: {players}",
        two: "המשחק נגמר. ניצחון משותף: {players}",
        other: "המשחק נגמר. ניצחון משותף: {players}",
      },
    },
  },
  errors: {
    unexpected: "משהו השתבש",
    action: {
      GAME_OVER: "המשחק נגמר",
      WRONG_PHASE: "אי אפשר לעשות את זה עכשיו",
      NOT_YOUR_TURN: "זה לא התור שלך",
      ILLEGAL_ACTION: "המהלך הזה לא מותר",
    },
    illegal: {
      UNKNOWN_ACTION_TYPE: "מהלך לא מוכר",
      UNKNOWN_PLAYER: "שחקן לא מוכר",
      INVALID_BID: "ההצעה לא תקינה",
      BID_TOO_LOW: {
        belowMinimum: "צריך להציע לפחות {minimum} לקיחות",
        notHigher: "צריך להציע יותר מ-{bid}",
      },
      INVALID_FRISCH_CARDS: "צריך לבחור בדיוק 3 קלפים מהיד",
      CARD_NOT_IN_HAND: "הקלף הזה לא ביד שלך",
      INVALID_DECLARATION: "צריך להכריז בין 0 ל-{max} לקיחות",
      DECLARATION_MAKES_THIRTEEN: "סך ההכרזות לא יכול להיות {max}, לכן אי אפשר להכריז {forbidden}",
      INVALID_CARD: "הקלף לא תקין",
      MUST_FOLLOW_SUIT: "חובה לשחק בסדרה שהובלה: {suit}",
    },
    config: {
      NOT_INTEGER: "צריך להיות מספר שלם",
      OUT_OF_RANGE: "צריך להיות בין {min} ל-{max}",
      INVALID_VALUE: "זה לא אחד מהערכים המותרים",
      UNKNOWN_FIELD: "הגדרה לא מוכרת",
    },
    record: {
      INVALID_RECORD: "המשחק השמור פגום ואי אפשר לטעון אותו",
    },
  },
} as const satisfies Translations;
