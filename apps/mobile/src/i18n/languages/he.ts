import type { Translations } from "../registry";

// Hebrew. Must match the shape of en.ts exactly (checked by the compiler and
// by i18n.test.ts). Hebrew plurals use the categories one, two and other.
// Other players are referred to in the masculine (no names or genders yet).

export const he = {
  app: {
    title: "ויסט ישראלי",
  },
  placeholder: {
    dealt: {
      one: "בדיקת מנוע: שחקן {player} קיבל קלף אחד",
      two: "בדיקת מנוע: שחקן {player} קיבל שני קלפים",
      other: "בדיקת מנוע: שחקן {player} קיבל {count} קלפים",
    },
    language: "שפה",
    directionStart: "התחלה",
    directionEnd: "סוף",
    botBench: "השוואת הרצת בוטים",
  },
  game: {
    seats: {
      you: "אתה",
      right: "השחקן מימין",
      across: "השחקן ממול",
      left: "השחקן משמאל",
    },
    suits: {
      clubs: "תלתן",
      diamonds: "יהלום",
      hearts: "לב",
      spades: "עלה",
    },
    noTrump: "בלי שליט",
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
  events: {
    dealt: {
      you: "חילקת את הקלפים",
      player: "{player} חילק את הקלפים",
      redealYou: "חילקת שוב",
      redealPlayer: "{player} חילק שוב",
    },
    bid: {
      you: "הצעת {bid}",
      player: "{player} הציע {bid}",
    },
    passed: {
      you: "אמרת פאס",
      player: "{player} אמר פאס",
    },
    auctionWon: {
      you: "זכית במכרז עם {bid}",
      player: "{player} זכה במכרז עם {bid}",
    },
    frischStarted: "כולם אמרו פאס. פריש {number}: מעבירים 3 קלפים {direction}",
    frischSelected: {
      you: "בחרת קלפים",
      player: "{player} בחר קלפים",
    },
    frischCompleted: "הקלפים הועברו. ההצעה המינימלית עכשיו {minimumBid}",
    declared: {
      you: {
        one: "הכרזת על לקיחה אחת",
        two: "הכרזת על שתי לקיחות",
        other: "הכרזת על {count} לקיחות",
      },
      player: {
        one: "{player} הכריז על לקיחה אחת",
        two: "{player} הכריז על שתי לקיחות",
        other: "{player} הכריז על {count} לקיחות",
      },
    },
    declarationsCompleted: {
      over: "סך ההכרזות {total}: סיבוב אובר",
      under: "סך ההכרזות {total}: סיבוב אנדר",
    },
    cardPlayed: {
      you: "שיחקת {card}",
      player: "{player} שיחק {card}",
    },
    trickWon: {
      you: "לקחת את לקיחה מספר {number}",
      player: "{player} לקח את לקיחה מספר {number}",
    },
    roundScored: "הסיבוב נגמר. הניקוד שלך השתנה ב-{change} ועומד על {score}",
    roundCancelled: {
      counted: "אף אחד לא עמד בחוזה. הסיבוב מבוטל אבל נספר",
      notCounted: "אף אחד לא עמד בחוזה. הסיבוב מבוטל ולא נספר",
    },
    gameOver: {
      won: "המשחק נגמר. ניצחת!",
      sharedWin: "המשחק נגמר. אתה חולק את הניצחון עם {players}",
      lost: {
        one: "המשחק נגמר. המנצח: {players}",
        two: "המשחק נגמר. המנצחים: {players}",
        other: "המשחק נגמר. המנצחים: {players}",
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
