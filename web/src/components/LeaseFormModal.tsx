import { api } from '../lib/api';
import { ADJUSTMENT_INDEXES, RENEWAL_TYPE, fromCents, toCents } from '../lib/format';
import { useApi, useFormState, useSubmit } from '../lib/hooks';
import type { Agency, Lease, Property, Tenant } from '../types';
import { Button, Field, FormError, Input, Modal, Select, Textarea } from './ui';

export default function LeaseFormModal({
  lease,
  defaults,
  onClose,
  onSaved,
}: {
  lease?: Lease;
  defaults?: { property_id?: number; tenant_id?: number; agency_id?: number };
  onClose: () => void;
  onSaved: (l: Lease) => void;
}) {
  const properties = useApi<Property[]>('/properties');
  const tenants = useApi<Tenant[]>('/tenants');
  const agencies = useApi<Agency[]>('/agencies');

  const { values, bind } = useFormState({
    property_id: String(lease?.property_id ?? defaults?.property_id ?? ''),
    tenant_id: String(lease?.tenant_id ?? defaults?.tenant_id ?? ''),
    agency_id: String(lease?.agency_id ?? defaults?.agency_id ?? ''),
    rent: fromCents(lease?.rent_amount_cents),
    adjustment_index: lease?.adjustment_index ?? 'IPCA',
    start_date: lease?.start_date ?? '',
    end_date: lease?.end_date ?? '',
    renewal_type: (lease?.renewal_type ?? 'automatic') as string,
    renewal_terms: lease?.renewal_terms ?? '',
    status: (lease?.status ?? 'active') as string,
  });
  const { saving, error, fieldErrors, run, setError } = useSubmit();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const rent = toCents(values.rent);
    if (rent === null || Number.isNaN(rent)) return setError('Rent amount is required and must be a number');
    if (values.end_date && values.start_date && values.end_date < values.start_date) {
      return setError('End date must be on or after the start date');
    }
    void run(async () => {
      const body = {
        property_id: Number(values.property_id),
        tenant_id: Number(values.tenant_id),
        agency_id: values.agency_id ? Number(values.agency_id) : null,
        rent_amount_cents: rent,
        adjustment_index: values.adjustment_index,
        start_date: values.start_date,
        end_date: values.end_date,
        renewal_type: values.renewal_type,
        renewal_terms: values.renewal_terms,
        status: values.status,
      };
      const saved = lease ? await api.patch<Lease>(`/leases/${lease.id}`, body) : await api.post<Lease>('/leases', body);
      onSaved(saved);
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={lease ? 'Edit lease' : 'New lease'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="lease-form" loading={saving}>
            Save
          </Button>
        </>
      }
    >
      <form id="lease-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormError message={error} />
        </div>
        <Field label="Property" required error={fieldErrors.property_id}>
          <Select {...bind('property_id')} required>
            <option value="">Select a property…</option>
            {properties.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nickname}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Tenant" required error={fieldErrors.tenant_id}>
          <Select {...bind('tenant_id')} required>
            <option value="">Select a tenant…</option>
            {tenants.data?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Agency" hint="Leave empty for direct rentals" error={fieldErrors.agency_id}>
          <Select {...bind('agency_id')}>
            <option value="">No agency (direct)</option>
            {agencies.data?.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
                {a.default_fee_percent != null ? ` (${a.default_fee_percent}%)` : ''}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Status" error={fieldErrors.status}>
          <Select {...bind('status')}>
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="ended">Ended</option>
          </Select>
        </Field>
        <Field label="Monthly rent" required error={fieldErrors.rent_amount_cents}>
          <Input {...bind('rent')} type="number" min="0" step="0.01" inputMode="decimal" required />
        </Field>
        <Field label="Adjustment index" error={fieldErrors.adjustment_index}>
          <Input {...bind('adjustment_index')} list="adjustment-indexes" />
          <datalist id="adjustment-indexes">
            {ADJUSTMENT_INDEXES.map((i) => (
              <option key={i} value={i} />
            ))}
          </datalist>
        </Field>
        <Field label="Start date" required error={fieldErrors.start_date}>
          <Input {...bind('start_date')} type="date" required />
        </Field>
        <Field label="End date" hint="Leave empty for an open-ended lease" error={fieldErrors.end_date}>
          <Input {...bind('end_date')} type="date" min={values.start_date || undefined} />
        </Field>
        <Field label="Renewal type" error={fieldErrors.renewal_type}>
          <Select {...bind('renewal_type')}>
            {Object.entries(RENEWAL_TYPE).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Renewal terms" className="sm:col-span-2" error={fieldErrors.renewal_terms}>
          <Textarea {...bind('renewal_terms')} rows={3} placeholder="Notice periods, penalties, conditions…" />
        </Field>
      </form>
    </Modal>
  );
}
