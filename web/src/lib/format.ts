import type {
  Channel,
  DocumentCategory,
  Direction,
  LeaseStatus,
  PropertyStatus,
  RenewalType,
  ThreadType,
} from '../types';

/** Display currency. Amounts are stored in integer cents. */
export const CURRENCY = 'BRL';
const LOCALE = 'en-US';

const money = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY });
const moneyCompact = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  notation: 'compact',
  maximumFractionDigits: 1,
});

export const formatMoney = (cents: number | null | undefined) => (cents == null ? '—' : money.format(cents / 100));
export const formatMoneyCompact = (cents: number | null | undefined) =>
  cents == null ? '—' : moneyCompact.format(cents / 100);

/** "1234.56" -> 123456; empty -> null */
export function toCents(value: string): number | null {
  const v = value.trim().replace(/,/g, '');
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}
export const fromCents = (cents: number | null | undefined) => (cents == null ? '' : (cents / 100).toFixed(2));

/** Formats a YYYY-MM-DD date without timezone shifts. */
export function formatDate(date: string | null | undefined): string {
  if (!date) return '—';
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(LOCALE, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
}

export function formatRelative(iso: string | null | undefined): string {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(iso.slice(0, 10));
}

export function formatBytes(n: number | null | undefined): string {
  if (n == null) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function daysLabel(days: number | null | undefined): string {
  if (days == null) return '';
  if (days < 0) return `${-days}d overdue`;
  if (days === 0) return 'today';
  return `in ${days}d`;
}

/** Local datetime-local input value for "now". */
export function nowLocalInput(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export type Tone = 'gray' | 'green' | 'amber' | 'red' | 'blue' | 'indigo' | 'violet' | 'emerald' | 'sky';

export const PROPERTY_STATUS: Record<PropertyStatus, { label: string; tone: Tone }> = {
  rented: { label: 'Rented', tone: 'green' },
  vacant: { label: 'Vacant', tone: 'amber' },
  maintenance: { label: 'Maintenance', tone: 'violet' },
};

export const LEASE_STATUS: Record<LeaseStatus, { label: string; tone: Tone }> = {
  active: { label: 'Active', tone: 'green' },
  pending: { label: 'Pending', tone: 'blue' },
  ended: { label: 'Ended', tone: 'gray' },
};

export const RENEWAL_TYPE: Record<RenewalType, string> = {
  automatic: 'Automatic',
  addendum_required: 'Addendum required',
  notice_30d: '30-day notice',
  notice_60d: '60-day notice',
  other: 'Other',
};

export const DOC_CATEGORY: Record<DocumentCategory, string> = {
  lease: 'Lease',
  addendum: 'Addendum',
  deed: 'Deed',
  inspection: 'Inspection',
  tax: 'Tax',
  correspondence: 'Correspondence',
  other: 'Other',
};

export const THREAD_TYPE: Record<ThreadType, { label: string; tone: Tone }> = {
  internal: { label: 'Internal', tone: 'indigo' },
  tenant_log: { label: 'Tenant log', tone: 'emerald' },
  agency_log: { label: 'Agency log', tone: 'sky' },
};

export const DIRECTION: Record<Direction, string> = {
  internal: 'Internal note',
  outbound: 'Outbound',
  inbound: 'Inbound',
};

export const CHANNEL: Record<Channel, string> = {
  platform: 'Platform',
  whatsapp: 'WhatsApp',
  email: 'Email',
  phone: 'Phone',
  in_person: 'In person',
};

export const ADJUSTMENT_INDEXES = ['IPCA', 'IGP-M', 'INPC', 'IVAR', 'IGP-DI', 'Fixed'];
