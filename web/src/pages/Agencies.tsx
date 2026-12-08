import { Handshake, Mail, Pencil, Phone, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useFeedback } from '../components/feedback';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBlock,
  Field,
  FormError,
  IconButton,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  SearchInput,
  Table,
  Td,
  Textarea,
  Th,
} from '../components/ui';
import { api, qs } from '../lib/api';
import { useApi, useDebounced, useFormState, useSubmit } from '../lib/hooks';
import { useI18n } from '../lib/i18n';
import type { Agency } from '../types';

function AgencyFormModal({ agency, onClose, onSaved }: { agency?: Agency; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const { values, bind } = useFormState({
    name: agency?.name ?? '',
    tax_id: agency?.tax_id ?? '',
    contact_name: agency?.contact_name ?? '',
    email: agency?.email ?? '',
    phone: agency?.phone ?? '',
    default_fee_percent: agency?.default_fee_percent != null ? String(agency.default_fee_percent) : '',
    notes: agency?.notes ?? '',
  });
  const { saving, error, fieldErrors, run } = useSubmit();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const body = { ...values, default_fee_percent: values.default_fee_percent === '' ? null : Number(values.default_fee_percent) };
      if (agency) await api.patch(`/agencies/${agency.id}`, body);
      else await api.post('/agencies', body);
      onSaved();
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={agency ? t('agencyForm.editTitle') : t('agencyForm.newTitle')}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="agency-form" loading={saving}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form id="agency-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormError message={error} />
        </div>
        <Field label={t('agencyForm.name')} required className="sm:col-span-2" error={fieldErrors.name}>
          <Input {...bind('name')} required />
        </Field>
        <Field label={t('agencyForm.taxId')} hint={t('agencyForm.taxIdHint')} error={fieldErrors.tax_id}>
          <Input {...bind('tax_id')} />
        </Field>
        <Field label={t('agencyForm.defaultFee')} error={fieldErrors.default_fee_percent}>
          <Input {...bind('default_fee_percent')} type="number" min="0" max="100" step="0.1" inputMode="decimal" />
        </Field>
        <Field label={t('agencyForm.contactName')} error={fieldErrors.contact_name}>
          <Input {...bind('contact_name')} />
        </Field>
        <Field label={t('common.phone')} error={fieldErrors.phone}>
          <Input {...bind('phone')} type="tel" />
        </Field>
        <Field label={t('common.email')} className="sm:col-span-2" error={fieldErrors.email}>
          <Input {...bind('email')} type="email" />
        </Field>
        <Field label={t('common.notes')} className="sm:col-span-2" error={fieldErrors.notes}>
          <Textarea {...bind('notes')} />
        </Field>
      </form>
    </Modal>
  );
}

export default function AgenciesPage() {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const { data, error, loading, reload } = useApi<Agency[]>(`/agencies${qs({ q })}`);
  const [form, setForm] = useState<{ agency?: Agency } | null>(null);
  const { toast, confirm } = useFeedback();

  const remove = async (a: Agency) => {
    const ok = await confirm({
      title: t('agencies.deleteTitle'),
      message: (
        <>
          <strong>{a.name}</strong>
          {t('agencies.deleteMessageSuffix')}
        </>
      ),
      confirmLabel: t('common.delete'),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/agencies/${a.id}`);
      toast(t('agencies.deleted'));
      void reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <>
      <PageHeader
        title={t('agencies.title')}
        subtitle={t('agencies.subtitle')}
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setForm({})}>
            {t('agencies.new')}
          </Button>
        }
      />
      <div className="mb-5">
        <SearchInput value={search} onChange={setSearch} placeholder={t('agencies.searchPlaceholder')} />
      </div>
      <Card padded={false}>
        {error && <ErrorBlock message={error} onRetry={reload} />}
        {loading && !data ? (
          <LoadingBlock />
        ) : data?.length === 0 ? (
          <EmptyState icon={<Handshake className="size-5" />} title={t('agencies.empty')} />
        ) : (
          <Table>
            <thead className="bg-slate-50">
              <tr>
                <Th>{t('agencies.singular')}</Th>
                <Th>{t('common.contact')}</Th>
                <Th className="text-right">{t('agencies.col.fee')}</Th>
                <Th>{t('agencies.col.leases')}</Th>
                <Th />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {data?.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <Td>
                    <div className="font-medium text-slate-900">{a.name}</div>
                    {a.tax_id && <div className="text-xs text-slate-500">{a.tax_id}</div>}
                    {a.notes && <div className="mt-0.5 line-clamp-1 max-w-sm text-xs text-slate-400">{a.notes}</div>}
                  </Td>
                  <Td>
                    <div className="text-slate-800">{a.contact_name ?? '—'}</div>
                    <div className="mt-0.5 flex flex-col gap-0.5 text-xs text-slate-500">
                      {a.email && (
                        <a href={`mailto:${a.email}`} className="inline-flex items-center gap-1 hover:text-indigo-600">
                          <Mail className="size-3" />
                          {a.email}
                        </a>
                      )}
                      {a.phone && (
                        <a href={`tel:${a.phone}`} className="inline-flex items-center gap-1 hover:text-indigo-600">
                          <Phone className="size-3" />
                          {a.phone}
                        </a>
                      )}
                    </div>
                  </Td>
                  <Td className="text-right tabular-nums">{a.default_fee_percent != null ? `${a.default_fee_percent}%` : '—'}</Td>
                  <Td>
                    <Badge tone={a.active_leases_count ? 'green' : 'gray'}>
                      {t('agencies.activeCount', { count: a.active_leases_count })}
                    </Badge>
                    {a.leases_count > a.active_leases_count && (
                      <span className="ml-1.5 text-xs text-slate-500">{t('agencies.totalCount', { count: a.leases_count })}</span>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-right">
                    <IconButton label={t('common.edit')} onClick={() => setForm({ agency: a })}>
                      <Pencil className="size-4" />
                    </IconButton>
                    <IconButton label={t('common.delete')} tone="danger" onClick={() => void remove(a)}>
                      <Trash2 className="size-4" />
                    </IconButton>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      {form && (
        <AgencyFormModal
          agency={form.agency}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            toast(t('agencies.saved'));
            void reload();
          }}
        />
      )}
    </>
  );
}
