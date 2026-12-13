'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { AppLang, localizeDistrict, localizeDivision } from './i18n/locations';
import { bn } from './i18n/bn';
import { en } from './i18n/en';

export type { AppLang };
export { localizeDistrict, localizeDivision };

const STORAGE_KEY = 'deyney_lang';

const TRANSLATIONS = {
  bn,
  en,
} as const;

interface LanguageContextValue {
  lang: AppLang;
  setLang: (lang: AppLang) => void;
  t: (typeof TRANSLATIONS)['bn'] | (typeof TRANSLATIONS)['en'];
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'bn',
  setLang: () => undefined,
  t: TRANSLATIONS.bn,
});

export function LanguageProvider({
  children,
  initialLang = 'bn',
}: {
  children: React.ReactNode;
  initialLang?: AppLang;
}) {
  const [lang, setLangState] = useState<AppLang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = (next: AppLang) => {
    setLangState(next);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, next);
      document.cookie = `${STORAGE_KEY}=${next}; path=/; SameSite=Lax`;
      document.documentElement.lang = next;
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: TRANSLATIONS[lang] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

