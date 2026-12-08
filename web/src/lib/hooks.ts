import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { useI18n } from './i18n';

/** Fetches `path` (re-fetching when it changes). Pass null to skip. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(path !== null);
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (path === null) return;
    const id = ++seq.current;
    setLoading(true);
    try {
      const result = await api.get<T>(path);
      if (id === seq.current) {
        setData(result);
        setError(null);
      }
    } catch (e) {
      if (id === seq.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    void load();
  }, [load]);

  return { data, error, loading, reload: load, setData };
}

export function useDebounced<T>(value: T, ms = 250): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Simple string-valued form state with input binding helpers. */
export function useFormState<T extends Record<string, string>>(initial: T) {
  const [values, setValues] = useState<T>(initial);
  const set = (key: keyof T, value: string) => setValues((v) => ({ ...v, [key]: value }));
  const bind = (key: keyof T) => ({
    value: values[key],
    onChange: (e: { target: { value: string } }) => set(key, e.target.value),
  });
  return { values, set, bind, setValues };
}

/** Wraps an async submit with saving / error / per-field error state. */
export function useSubmit() {
  const { t } = useI18n();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const run = useCallback(async (fn: () => Promise<void>) => {
    setSaving(true);
    setError(null);
    setFieldErrors({});
    try {
      await fn();
    } catch (e) {
      const err = e as { message?: string; details?: Record<string, string> };
      setError(err.message ?? t('common.somethingWentWrong'));
      if (err.details && typeof err.details === 'object') setFieldErrors(err.details);
    } finally {
      setSaving(false);
    }
  }, [t]);

  return { saving, error, fieldErrors, run, setError };
}
