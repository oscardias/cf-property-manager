import { ApiError } from './errors';

type FieldType = 'string' | 'text' | 'int' | 'number' | 'id' | 'date' | 'datetime' | 'email' | 'enum';

export interface FieldRule {
  type: FieldType;
  required?: boolean;
  /** Max length for strings, max value for numbers. */
  max?: number;
  min?: number;
  values?: readonly string[];
  /** Applied on create when the field is absent. */
  default?: unknown;
}

export type Schema = Record<string, FieldRule>;
export type Row = Record<string, unknown>;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function coerce(key: string, raw: unknown, rule: FieldRule): { value?: unknown; error?: string } {
  switch (rule.type) {
    case 'string':
    case 'text':
    case 'email': {
      if (typeof raw !== 'string' && typeof raw !== 'number') return { error: `${key} must be a string` };
      const s = String(raw).trim();
      if (s === '') return { value: null };
      const max = rule.max ?? (rule.type === 'text' ? 20000 : 500);
      if (s.length > max) return { error: `${key} must be at most ${max} characters` };
      if (rule.type === 'email' && !EMAIL_RE.test(s)) return { error: `${key} must be a valid email` };
      return { value: s };
    }
    case 'int':
    case 'id': {
      const n = typeof raw === 'string' ? Number(raw.trim()) : raw;
      if (typeof n !== 'number' || !Number.isSafeInteger(n)) return { error: `${key} must be an integer` };
      const min = rule.min ?? (rule.type === 'id' ? 1 : undefined);
      if (min !== undefined && n < min) return { error: `${key} must be >= ${min}` };
      if (rule.max !== undefined && n > rule.max) return { error: `${key} must be <= ${rule.max}` };
      return { value: n };
    }
    case 'number': {
      const n = typeof raw === 'string' ? Number(raw.trim()) : raw;
      if (typeof n !== 'number' || !Number.isFinite(n)) return { error: `${key} must be a number` };
      if (rule.min !== undefined && n < rule.min) return { error: `${key} must be >= ${rule.min}` };
      if (rule.max !== undefined && n > rule.max) return { error: `${key} must be <= ${rule.max}` };
      return { value: n };
    }
    case 'date': {
      if (typeof raw !== 'string' || !DATE_RE.test(raw) || Number.isNaN(Date.parse(raw))) {
        return { error: `${key} must be a date (YYYY-MM-DD)` };
      }
      return { value: raw };
    }
    case 'datetime': {
      const t = typeof raw === 'string' ? Date.parse(raw) : NaN;
      if (Number.isNaN(t)) return { error: `${key} must be an ISO-8601 date/time` };
      return { value: new Date(t).toISOString() };
    }
    case 'enum': {
      if (typeof raw !== 'string' || !rule.values?.includes(raw)) {
        return { error: `${key} must be one of: ${rule.values?.join(', ')}` };
      }
      return { value: raw };
    }
  }
}

/**
 * Validates `input` against `schema`. Only keys declared in the schema are returned,
 * so the result is safe to use as column names in SQL. Empty strings become NULL.
 * With `partial`, absent fields are skipped (for PATCH).
 */
export function validate(input: unknown, schema: Schema, { partial = false } = {}): Row {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ApiError(400, 'Request body must be a JSON object');
  }
  const body = input as Row;
  const out: Row = {};
  const errors: Record<string, string> = {};

  for (const [key, rule] of Object.entries(schema)) {
    if (!(key in body) || body[key] === undefined) {
      if (partial) continue;
      if (rule.default !== undefined) out[key] = rule.default;
      else if (rule.required) errors[key] = `${key} is required`;
      continue;
    }
    const raw = body[key];
    if (raw === null || raw === '') {
      if (rule.required) errors[key] = `${key} is required`;
      else out[key] = rule.default !== undefined && rule.type === 'enum' ? rule.default : null;
      continue;
    }
    const { value, error } = coerce(key, raw, rule);
    if (error) errors[key] = error;
    else if (value === null && rule.required) errors[key] = `${key} is required`;
    else out[key] = value;
  }

  if (Object.keys(errors).length) {
    throw new ApiError(400, Object.values(errors)[0], errors);
  }
  return out;
}

export async function readJson(req: { json: () => Promise<unknown> }): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, 'Invalid JSON body');
  }
}

export function parseId(raw: string | undefined, what = 'id'): number {
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 1) throw new ApiError(400, `Invalid ${what}`);
  return n;
}

/** Parses an optional positive integer query parameter. */
export function optionalId(raw: string | undefined, what: string): number | undefined {
  if (raw === undefined || raw === '') return undefined;
  return parseId(raw, what);
}
