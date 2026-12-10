import { Hono } from 'hono';
import type { AppEnv, Env } from '../types';

/** Languages the frontend ships translations for. */
const LOCALES = ['pt-BR', 'en'] as const;

export interface AppConfig {
  currency: string;
  default_locale: (typeof LOCALES)[number];
  adjustment_indexes: string[];
}

const FALLBACK: AppConfig = { currency: 'BRL', default_locale: 'pt-BR', adjustment_indexes: [] };

function validCurrency(code: string): boolean {
  try {
    new Intl.NumberFormat('en', { style: 'currency', currency: code });
    return /^[A-Z]{3}$/.test(code);
  } catch {
    return false;
  }
}

/** Reads display settings from Worker secrets/vars (see .prod.vars.example), falling back to these defaults. */
export function readConfig(env: Env): AppConfig {
  const currency = env.APP_CURRENCY?.trim().toUpperCase();
  const locale = env.APP_DEFAULT_LOCALE?.trim();
  if (currency && !validCurrency(currency)) console.warn(`Ignoring invalid APP_CURRENCY "${currency}"`);
  if (locale && !(LOCALES as readonly string[]).includes(locale)) {
    console.warn(`Ignoring unsupported APP_DEFAULT_LOCALE "${locale}" (supported: ${LOCALES.join(', ')})`);
  }
  return {
    currency: currency && validCurrency(currency) ? currency : FALLBACK.currency,
    default_locale: (LOCALES as readonly string[]).includes(locale ?? '')
      ? (locale as AppConfig['default_locale'])
      : FALLBACK.default_locale,
    adjustment_indexes: (env.APP_ADJUSTMENT_INDEXES ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 50),
  };
}

const config = new Hono<AppEnv>();
config.get('/', (c) => c.json(readConfig(c.env)));

export default config;
