import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { en, type TranslationKey, type Translations } from './locales/en';
import { ptBR } from './locales/pt-BR';

export type Locale = 'pt-BR' | 'en';
export type { TranslationKey };

const STORAGE_KEY = 'property-manager:locale';
const DEFAULT_LOCALE: Locale = 'pt-BR';

const DICTIONARIES: Record<Locale, Translations> = {
  'pt-BR': ptBR,
  en,
};

export const INTL_LOCALE: Record<Locale, string> = {
  'pt-BR': 'pt-BR',
  en: 'en-US',
};

function readSavedLocale(): Locale | null {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'pt-BR' || saved === 'en') return saved;
  } catch {
    // Ignore storage access errors (private mode, etc.)
  }
  return null;
}

/** Until /api/config loads, use the saved choice or the build default. */
function readInitialLocale(): Locale {
  return readSavedLocale() ?? DEFAULT_LOCALE;
}

export function translate(locale: Locale, key: TranslationKey, vars?: Record<string, string | number>): string {
  const template = DICTIONARIES[locale][key];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

interface I18nCtx {
  locale: Locale;
  intlLocale: string;
  setLocale: (locale: Locale) => void;
  /** Applies the deployment's default language unless the user already picked one. */
  applyDefaultLocale: (locale: Locale) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const Ctx = createContext<I18nCtx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const applyDefaultLocale = useCallback((next: Locale) => {
    if (!readSavedLocale()) setLocaleState(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = DICTIONARIES[locale]['app.title'];
  }, [locale]);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => translate(locale, key, vars),
    [locale],
  );

  const value = useMemo<I18nCtx>(
    () => ({ locale, intlLocale: INTL_LOCALE[locale], setLocale, applyDefaultLocale, t }),
    [locale, setLocale, applyDefaultLocale, t],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18nCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
