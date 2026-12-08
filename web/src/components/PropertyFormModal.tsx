import { api } from '../lib/api';
import { fromCents, toCents, useFormat } from '../lib/format';
import { useFormState, useSubmit } from '../lib/hooks';
import { useI18n } from '../lib/i18n';
import type { Property, PropertyStatus } from '../types';
import { Button, Field, FormError, Input, Modal, Select, Textarea } from './ui';

export default function PropertyFormModal({
  property,
  onClose,
  onSaved,
}: {
  property?: Property;
  onClose: () => void;
  onSaved: (p: Property) => void;
}) {
  const { t } = useI18n();
  const fmt = useFormat();
  const { values, bind } = useFormState({
    nickname: property?.nickname ?? '',
    address: property?.address ?? '',
    registration_number: property?.registration_number ?? '',
    estimated_value: fromCents(property?.estimated_value_cents),
    valuation_date: property?.valuation_date ?? '',
    status: (property?.status ?? 'vacant') as string,
    notes: property?.notes ?? '',
  });
  const { saving, error, fieldErrors, run, setError } = useSubmit();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cents = toCents(values.estimated_value);
    if (Number.isNaN(cents)) return setError(t('propertyForm.errorValueNumber'));
    void run(async () => {
      const body = {
        nickname: values.nickname,
        address: values.address,
        registration_number: values.registration_number,
        estimated_value_cents: cents,
        valuation_date: values.valuation_date,
        status: values.status as PropertyStatus,
        notes: values.notes,
      };
      const saved = property
        ? await api.patch<Property>(`/properties/${property.id}`, body)
        : await api.post<Property>('/properties', body);
      onSaved(saved);
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={property ? t('propertyForm.editTitle') : t('propertyForm.newTitle')}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="property-form" loading={saving}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form id="property-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormError message={error} />
        </div>
        <Field label={t('propertyForm.nickname')} required error={fieldErrors.nickname}>
          <Input {...bind('nickname')} required placeholder={t('propertyForm.nicknamePlaceholder')} />
        </Field>
        <Field label={t('common.status')} error={fieldErrors.status}>
          <Select {...bind('status')}>
            <option value="vacant">{fmt.propertyStatus('vacant').label}</option>
            <option value="rented">{fmt.propertyStatus('rented').label}</option>
            <option value="maintenance">{fmt.propertyStatus('maintenance').label}</option>
          </Select>
        </Field>
        <Field label={t('propertyForm.address')} required className="sm:col-span-2" error={fieldErrors.address}>
          <Input {...bind('address')} required />
        </Field>
        <Field
          label={t('propertyForm.registrationNumber')}
          hint={t('propertyForm.registrationHint')}
          error={fieldErrors.registration_number}
        >
          <Input {...bind('registration_number')} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('propertyForm.estimatedValue')} error={fieldErrors.estimated_value_cents}>
            <Input {...bind('estimated_value')} type="number" min="0" step="0.01" inputMode="decimal" />
          </Field>
          <Field label={t('propertyForm.valuationDate')} error={fieldErrors.valuation_date}>
            <Input {...bind('valuation_date')} type="date" />
          </Field>
        </div>
        <Field label={t('common.notes')} className="sm:col-span-2" error={fieldErrors.notes}>
          <Textarea {...bind('notes')} rows={4} />
        </Field>
      </form>
    </Modal>
  );
}
