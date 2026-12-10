export interface Env {
  DB: D1Database;
  BUCKET: R2Bucket;
  ASSETS: Fetcher;
  /** Cloudflare Access application audience tag (enables JWT verification together with the team domain). */
  CF_ACCESS_AUD?: string;
  /** e.g. "yourteam.cloudflareaccess.com" */
  CF_ACCESS_TEAM_DOMAIN?: string;
  /** Local development only (.dev.vars): user to authenticate as when no Access header is present. */
  DEV_USER_EMAIL?: string;
  /** ISO 4217 currency code used to display amounts, e.g. "BRL", "USD", "EUR". Default: BRL. */
  APP_CURRENCY?: string;
  /** Interface language for users who haven't picked one: "pt-BR" or "en". Default: pt-BR. */
  APP_DEFAULT_LOCALE?: string;
  /** Comma-separated rent adjustment indexes suggested in the lease form, e.g. "IPCA,IGP-M" or "CPI". */
  APP_ADJUSTMENT_INDEXES?: string;
}

export interface User {
  id: number;
  email: string;
  name: string | null;
  role: 'admin' | 'member';
  created_at: string;
}

export type AppEnv = {
  Bindings: Env;
  Variables: { user: User };
};

export const PROPERTY_STATUSES = ['rented', 'vacant', 'maintenance'] as const;
export const LEASE_STATUSES = ['active', 'ended', 'pending'] as const;
export const RENEWAL_TYPES = ['automatic', 'addendum_required', 'notice_30d', 'notice_60d', 'other'] as const;
export const DOCUMENT_CATEGORIES = ['lease', 'addendum', 'deed', 'inspection', 'tax', 'correspondence', 'other'] as const;
export const THREAD_TYPES = ['internal', 'tenant_log', 'agency_log'] as const;
export const THREAD_STATUSES = ['open', 'resolved'] as const;
export const MESSAGE_DIRECTIONS = ['internal', 'outbound', 'inbound'] as const;
export const MESSAGE_CHANNELS = ['platform', 'whatsapp', 'email', 'phone', 'in_person'] as const;
