import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Locale } from '../types';
import { TranslationKey, Translations, en } from './en';
import { id } from './id';

const STORAGE_KEY = 'nominal-locale';

const DICTIONARIES: Record<Locale, Translations> = {
  EN: en,
  ID: id,
};

export type TranslateVars = Record<string, string | number>;
export type TranslateFn = (key: TranslationKey, vars?: TranslateVars) => string;

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: TranslateFn;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readInitialLocale(): Locale {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'ID' ? 'ID' : 'EN';
  } catch {
    return 'EN';
  }
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocale] = useState<Locale>(readInitialLocale);

  useEffect(() => {
    document.documentElement.lang = locale === 'ID' ? 'id' : 'en';
    try {
      localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Ignore storage errors (e.g. private browsing restrictions).
    }
  }, [locale]);

  const t = useCallback<TranslateFn>(
    (key, vars) => {
      const template = DICTIONARIES[locale][key] ?? en[key] ?? key;
      if (!vars) return template;
      return template.replace(/\{(\w+)\}/g, (_, token: string) =>
        Object.prototype.hasOwnProperty.call(vars, token) ? String(vars[token]) : `{${token}}`
      );
    },
    [locale]
  );

  const value = useMemo<I18nContextValue>(() => ({ locale, setLocale, t }), [locale, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}

export type { TranslationKey, Translations };
