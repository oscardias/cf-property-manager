import { createContext, useContext } from 'react';
import type { Locale } from './i18n';

/** Deployment display settings, served by GET /api/config (Worker secrets, see .prod.vars.example). */
export interface AppConfig {
  currency: string;
  default_locale: Locale;
  adjustment_indexes: string[];
}

export const DEFAULT_CONFIG: AppConfig = { currency: 'BRL', default_locale: 'pt-BR', adjustment_indexes: [] };

export const ConfigContext = createContext<AppConfig>(DEFAULT_CONFIG);
export const useConfig = () => useContext(ConfigContext);
