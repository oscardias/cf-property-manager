import { useMemo } from 'react';
import type {
  Channel,
  Direction,
  DocumentCategory,
  LeaseStatus,
  PropertyStatus,
  RenewalType,
  Role,
  ThreadType,
} from '../types';
import { useConfig } from './config';
import { INTL_LOCALE, translate, useI18n, type Locale } from './i18n';

const moneyFormatters = new Map<string, Intl.NumberFormat>();

function moneyFormatter(locale: Locale, currency: string, compact: boolean): Intl.NumberFormat {
  const key = `${locale}|${currency}|${compact ? 'c' : ''}`;
  let f = moneyFormatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(INTL_LOCALE[locale], {
      style: 'currency',
      currency,
      ...(compact ? { notation: 'compact', maximumFractionDigits: 1 } : {}),
    });
    moneyFormatters.set(key, f);
  }
  return f;
}

/** Amounts are stored in integer cents; the currency comes from the deployment config. */
export const formatMoney = (cents: number | null | undefined, locale: Locale, currency: string) =>
  cents == null ? '—' : moneyFormatter(locale, currency, false).format(cents / 100);

export const formatMoneyCompact = (cents: number | null | undefined, locale: Locale, currency: string) =>
  cents == null ? '—' : moneyFormatter(locale, currency, true).format(cents / 100);

/** "1234.56" -> 123456; empty -> null */
export function toCents(value: string): number | null {
  const v = value.trim().replace(/,/g, '');
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}
export const fromCents = (cents: number | null | undefined) => (cents == null ? '' : (cents / 100).toFixed(2));

/** Formats a YYYY-MM-DD date without timezone shifts. */
export function formatDate(date: string | null | undefined, locale: Locale = 'pt-BR'): string {
  if (!date) return '—';
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(INTL_LOCALE[locale], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(iso: string | null | undefined, locale: Locale = 'pt-BR'): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(INTL_LOCALE[locale], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatTime(iso: string, locale: Locale = 'pt-BR'): string {
  return new Date(iso).toLocaleTimeString(INTL_LOCALE[locale], { hour: 'numeric', minute: '2-digit' });
}

export function formatDayHeading(iso: string, locale: Locale = 'pt-BR'): string {
  return new Date(iso).toLocaleDateString(INTL_LOCALE[locale], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelative(iso: string | null | undefined, locale: Locale = 'pt-BR'): string {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return translate(locale, 'time.justNow');
  if (mins < 60) return translate(locale, 'time.minsAgo', { count: mins });
  const hours = Math.round(mins / 60);
  if (hours < 24) return translate(locale, 'time.hoursAgo', { count: hours });
  const days = Math.round(hours / 24);
  if (days < 30) return translate(locale, 'time.daysAgo', { count: days });
  return formatDate(iso.slice(0, 10), locale);
}

export function formatBytes(n: number | null | undefined): string {
  if (n == null) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function daysLabel(days: number | null | undefined, locale: Locale = 'pt-BR'): string {
  if (days == null) return '';
  if (days < 0) return translate(locale, 'days.overdue', { count: -days });
  if (days === 0) return translate(locale, 'days.today');
  return translate(locale, 'days.in', { count: days });
}

/** Local datetime-local input value for "now". */
export function nowLocalInput(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export type Tone = 'gray' | 'green' | 'amber' | 'red' | 'blue' | 'indigo' | 'violet' | 'emerald' | 'sky';

export const PROPERTY_STATUS_TONE: Record<PropertyStatus, Tone> = {
  rented: 'green',
  vacant: 'amber',
  maintenance: 'violet',
};

export const LEASE_STATUS_TONE: Record<LeaseStatus, Tone> = {
  active: 'green',
  pending: 'blue',
  ended: 'gray',
};

export const THREAD_TYPE_TONE: Record<ThreadType, Tone> = {
  internal: 'indigo',
  tenant_log: 'emerald',
  agency_log: 'sky',
};

export const RENEWAL_TYPES: RenewalType[] = ['automatic', 'addendum_required', 'notice_30d', 'notice_60d', 'other'];

export const DOC_CATEGORIES: DocumentCategory[] = [
  'lease',
  'addendum',
  'deed',
  'inspection',
  'tax',
  'correspondence',
  'other',
];

export function useFormat() {
  const { locale, t } = useI18n();
  const { currency, adjustment_indexes } = useConfig();

  return useMemo(
    () => ({
      formatMoney: (cents: number | null | undefined) => formatMoney(cents, locale, currency),
      formatMoneyCompact: (cents: number | null | undefined) => formatMoneyCompact(cents, locale, currency),
      formatDate: (date: string | null | undefined) => formatDate(date, locale),
      formatDateTime: (iso: string | null | undefined) => formatDateTime(iso, locale),
      formatTime: (iso: string) => formatTime(iso, locale),
      formatDayHeading: (iso: string) => formatDayHeading(iso, locale),
      formatRelative: (iso: string | null | undefined) => formatRelative(iso, locale),
      daysLabel: (days: number | null | undefined) => daysLabel(days, locale),
      propertyStatus: (s: PropertyStatus) => ({ label: t(`propertyStatus.${s}`), tone: PROPERTY_STATUS_TONE[s] }),
      leaseStatus: (s: LeaseStatus) => ({ label: t(`leaseStatus.${s}`), tone: LEASE_STATUS_TONE[s] }),
      renewalType: (r: RenewalType) => t(`renewalType.${r}`),
      docCategory: (c: DocumentCategory) => t(`docCategory.${c}`),
      threadType: (ty: ThreadType) => ({ label: t(`threadType.${ty}`), tone: THREAD_TYPE_TONE[ty] }),
      direction: (d: Direction) => t(`direction.${d}`),
      channel: (c: Channel) => t(`channel.${c}`),
      role: (r: Role) => t(`role.${r}`),
      adjustmentIndexes: [...adjustment_indexes, t('adjustment.fixed')],
    }),
    [locale, t, currency, adjustment_indexes],
  );
}
