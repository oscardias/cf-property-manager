import { api } from '../lib/api';
import { RENEWAL_TYPES, fromCents, toCents, useFormat } from '../lib/format';
import { useApi, useFormState, useSubmit } from '../lib/hooks';
import { useI18n } from '../lib/i18n';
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
  const { t } = useI18n();
  const fmt = useFormat();
  const properties = useApi<Property[]>('/properties');
  const tenants = useApi<Tenant[]>('/tenants');
  const agencies = useApi<Agency[]>('/agencies');

  const { values, bind } = useFormState({
    property_id: String(lease?.property_id ?? defaults?.property_id ?? ''),
    tenant_id: String(lease?.tenant_id ?? defaults?.tenant_id ?? ''),
    agency_id: String(lease?.agency_id ?? defaults?.agency_id ?? ''),
    rent: fromCents(lease?.rent_amount_cents),
    adjustment_index: lease?.adjustment_index ?? fmt.adjustmentIndexes[0] ?? '',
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
    if (rent === null || Number.isNaN(rent)) return setError(t('leaseForm.errorRentRequired'));
    if (values.end_date && values.start_date && values.end_date < values.start_date) {
      return setError(t('leaseForm.errorEndBeforeStart'));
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
      title={lease ? t('leaseForm.editTitle') : t('leaseForm.newTitle')}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="lease-form" loading={saving}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form id="lease-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormError message={error} />
        </div>
        <Field label={t('leases.col.property')} required error={fieldErrors.property_id}>
          <Select {...bind('property_id')} required>
            <option value="">{t('leaseForm.selectProperty')}</option>
            {properties.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nickname}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('leases.col.tenant')} required error={fieldErrors.tenant_id}>
          <Select {...bind('tenant_id')} required>
            <option value="">{t('leaseForm.selectTenant')}</option>
            {tenants.data?.map((tn) => (
              <option key={tn.id} value={tn.id}>
                {tn.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('leases.col.agency')} hint={t('leaseForm.agencyHint')} error={fieldErrors.agency_id}>
          <Select {...bind('agency_id')}>
            <option value="">{t('leaseForm.noAgency')}</option>
            {agencies.data?.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
                {a.default_fee_percent != null ? ` (${a.default_fee_percent}%)` : ''}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('common.status')} error={fieldErrors.status}>
          <Select {...bind('status')}>
            <option value="active">{fmt.leaseStatus('active').label}</option>
            <option value="pending">{fmt.leaseStatus('pending').label}</option>
            <option value="ended">{fmt.leaseStatus('ended').label}</option>
          </Select>
        </Field>
        <Field label={t('leaseForm.monthlyRent')} required error={fieldErrors.rent_amount_cents}>
          <Input {...bind('rent')} type="number" min="0" step="0.01" inputMode="decimal" required />
        </Field>
        <Field label={t('leaseForm.adjustmentIndex')} error={fieldErrors.adjustment_index}>
          <Input {...bind('adjustment_index')} list="adjustment-indexes" />
          <datalist id="adjustment-indexes">
            {fmt.adjustmentIndexes.map((i) => (
              <option key={i} value={i} />
            ))}
          </datalist>
        </Field>
        <Field label={t('leaseForm.startDate')} required error={fieldErrors.start_date}>
          <Input {...bind('start_date')} type="date" required />
        </Field>
        <Field label={t('leaseForm.endDate')} hint={t('leaseForm.endDateHint')} error={fieldErrors.end_date}>
          <Input {...bind('end_date')} type="date" min={values.start_date || undefined} />
        </Field>
        <Field label={t('leaseForm.renewalType')} error={fieldErrors.renewal_type}>
          <Select {...bind('renewal_type')}>
            {RENEWAL_TYPES.map((k) => (
              <option key={k} value={k}>
                {fmt.renewalType(k)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('leaseForm.renewalTerms')} className="sm:col-span-2" error={fieldErrors.renewal_terms}>
          <Textarea {...bind('renewal_terms')} rows={3} placeholder={t('leaseForm.renewalTermsPlaceholder')} />
        </Field>
      </form>
    </Modal>
  );
}
