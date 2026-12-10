import type { Translations } from "../registry";

// Hebrew. Must match the shape of en.ts exactly (checked by the compiler and
// by i18n.test.ts). Hebrew plurals use the categories one, two and other.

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
} as const satisfies Translations;
