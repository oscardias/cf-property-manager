import { api } from '../lib/api';
import { fromCents, toCents } from '../lib/format';
import { useFormState, useSubmit } from '../lib/hooks';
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
    if (Number.isNaN(cents)) return setError('Estimated value must be a number');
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
      title={property ? 'Edit property' : 'New property'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="property-form" loading={saving}>
            Save
          </Button>
        </>
      }
    >
      <form id="property-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormError message={error} />
        </div>
        <Field label="Nickname" required error={fieldErrors.nickname}>
          <Input {...bind('nickname')} required placeholder="e.g. Paulista Apt 1204" />
        </Field>
        <Field label="Status" error={fieldErrors.status}>
          <Select {...bind('status')}>
            <option value="vacant">Vacant</option>
            <option value="rented">Rented</option>
            <option value="maintenance">Maintenance</option>
          </Select>
        </Field>
        <Field label="Address" required className="sm:col-span-2" error={fieldErrors.address}>
          <Input {...bind('address')} required />
        </Field>
        <Field label="Registration number" hint="Land registry (matrícula) reference" error={fieldErrors.registration_number}>
          <Input {...bind('registration_number')} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Estimated value" error={fieldErrors.estimated_value_cents}>
            <Input {...bind('estimated_value')} type="number" min="0" step="0.01" inputMode="decimal" />
          </Field>
          <Field label="Valuation date" error={fieldErrors.valuation_date}>
            <Input {...bind('valuation_date')} type="date" />
          </Field>
        </div>
        <Field label="Notes" className="sm:col-span-2" error={fieldErrors.notes}>
          <Textarea {...bind('notes')} rows={4} />
        </Field>
      </form>
    </Modal>
  );
}
