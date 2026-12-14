import { getLocales } from "expo-localization";
import { type ReactNode, createContext, useContext, useEffect, useMemo, useState } from "react";

import {
  loadReloadAttempted,
  loadStoredLanguage,
  storeLanguage,
  storeReloadAttempted,
} from "./languageStore";
import { isLayoutRtl, setLayoutDirection } from "./layoutDirection";
import { LANGUAGES, type LanguageCode, type TextDirection } from "./registry";
import { decideStartup, needsDirectionChange } from "./startup";
import { type Translate, createTranslator } from "./translate";

export interface I18n {
  readonly language: LanguageCode;
  readonly direction: TextDirection;
  readonly t: Translate;
  /** Saves the choice; reloads the app first if the layout direction changes. */
  readonly setLanguage: (language: LanguageCode) => Promise<void>;
}

const I18nContext = createContext<I18n | null>(null);

/**
 * Switches to `language`, flipping the layout direction if needed. Resolves
 * to false when the app is about to reload instead.
 */
async function applyLanguage(language: LanguageCode): Promise<boolean> {
  if (needsDirectionChange(language, isLayoutRtl())) {
    await storeReloadAttempted(true);
    const result = await setLayoutDirection(LANGUAGES[language].direction, language);
    if (result === "reloading") {
      return false;
    }
  }
  await storeReloadAttempted(false);
  return true;
}

async function startUp(): Promise<LanguageCode | null> {
  const [stored, reloadAttempted] = await Promise.all([
    loadStoredLanguage(),
    loadReloadAttempted(),
  ]);
  const decision = decideStartup({
    stored,
    deviceLocales: getLocales(),
    isRtl: isLayoutRtl(),
    reloadAttempted,
  });
  if (decision.kind === "reload") {
    return (await applyLanguage(decision.language)) ? decision.language : null;
  }
  if (reloadAttempted) {
    // The direction is right now, or the platform refused it; either way, stop retrying.
    await storeReloadAttempted(false);
  }
  return decision.language;
}

/** Picks the language at startup and provides `t` to the app. Renders nothing until ready. */
export function I18nProvider({ children }: { readonly children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode | null>(null);

  useEffect(() => {
    let active = true;
    void startUp().then((startLanguage) => {
      if (active && startLanguage !== null) {
        setLanguageState(startLanguage);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<I18n | null>(() => {
    if (language === null) {
      return null;
    }
    return {
      language,
      direction: LANGUAGES[language].direction,
      t: createTranslator(language),
      setLanguage: async (next) => {
        await storeLanguage(next);
        if (await applyLanguage(next)) {
          setLanguageState(next);
        }
      },
    };
  }, [language]);

  if (value === null) {
    return null;
  }
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/**
 * A fixed language, without the startup choice or a direction change:
 * for component tests, where the layout direction never flips.
 */
export function FixedLanguageProvider({
  language,
  children,
}: {
  readonly language: LanguageCode;
  readonly children: ReactNode;
}) {
  const value = useMemo<I18n>(
    () => ({
      language,
      direction: LANGUAGES[language].direction,
      t: createTranslator(language),
      setLanguage: () => Promise.resolve(),
    }),
    [language],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const i18n = useContext(I18nContext);
  if (i18n === null) {
    throw new Error("useI18n must be used inside <I18nProvider>");
  }
  return i18n;
}
