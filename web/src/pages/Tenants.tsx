import { Mail, Pencil, Phone, Plus, Trash2, UserRound, Users } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import DocumentsPanel from '../components/DocumentsPanel';
import { useFeedback } from '../components/feedback';
import LeasesTable from '../components/LeasesTable';
import {
  Badge,
  Button,
  Card,
  DetailItem,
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
  Tabs,
  Td,
  Textarea,
  Th,
} from '../components/ui';
import { api, qs } from '../lib/api';
import { useApi, useDebounced, useFormState, useSubmit } from '../lib/hooks';
import { useI18n } from '../lib/i18n';
import type { Lease, Tenant } from '../types';

function TenantFormModal({ tenant, onClose, onSaved }: { tenant?: Tenant; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const { values, bind } = useFormState({
    full_name: tenant?.full_name ?? '',
    document_id: tenant?.document_id ?? '',
    email: tenant?.email ?? '',
    phone: tenant?.phone ?? '',
    emergency_contact: tenant?.emergency_contact ?? '',
    notes: tenant?.notes ?? '',
  });
  const { saving, error, fieldErrors, run } = useSubmit();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (tenant) await api.patch(`/tenants/${tenant.id}`, values);
      else await api.post('/tenants', values);
      onSaved();
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={tenant ? t('tenantForm.editTitle') : t('tenantForm.newTitle')}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="tenant-form" loading={saving}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form id="tenant-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormError message={error} />
        </div>
        <Field label={t('tenantForm.fullName')} required className="sm:col-span-2" error={fieldErrors.full_name}>
          <Input {...bind('full_name')} required />
        </Field>
        <Field label={t('tenantForm.documentId')} hint={t('tenantForm.documentIdHint')} error={fieldErrors.document_id}>
          <Input {...bind('document_id')} />
        </Field>
        <Field label={t('common.phone')} error={fieldErrors.phone}>
          <Input {...bind('phone')} type="tel" />
        </Field>
        <Field label={t('common.email')} className="sm:col-span-2" error={fieldErrors.email}>
          <Input {...bind('email')} type="email" />
        </Field>
        <Field label={t('tenantForm.emergencyContact')} className="sm:col-span-2" error={fieldErrors.emergency_contact}>
          <Input {...bind('emergency_contact')} placeholder={t('tenantForm.emergencyContactPlaceholder')} />
        </Field>
        <Field label={t('common.notes')} className="sm:col-span-2" error={fieldErrors.notes}>
          <Textarea {...bind('notes')} />
        </Field>
      </form>
    </Modal>
  );
}

function TenantDetailModal({ tenantId, onClose, onEdit }: { tenantId: number; onClose: () => void; onEdit: (t: Tenant) => void }) {
  const { t: tr } = useI18n();
  const tenant = useApi<Tenant>(`/tenants/${tenantId}`);
  const leases = useApi<Lease[]>(`/leases${qs({ tenant_id: tenantId })}`);
  const [tab, setTab] = useState<'leases' | 'documents'>('leases');
  const t = tenant.data;

  return (
    <Modal open onClose={onClose} title={t?.full_name ?? tr('tenants.singular')} size="xl">
      {tenant.error && <ErrorBlock message={tenant.error} />}
      {!t ? (
        <LoadingBlock />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <dl className="grid flex-1 gap-4 sm:grid-cols-3">
              <DetailItem label={tr('tenantForm.documentId')}>{t.document_id}</DetailItem>
              <DetailItem label={tr('common.email')}>{t.email && <a href={`mailto:${t.email}`} className="text-indigo-600">{t.email}</a>}</DetailItem>
              <DetailItem label={tr('common.phone')}>{t.phone}</DetailItem>
              <DetailItem label={tr('tenantForm.emergencyContact')}>{t.emergency_contact}</DetailItem>
              <div className="sm:col-span-2">
                <DetailItem label={tr('common.notes')}>{t.notes && <span className="whitespace-pre-wrap">{t.notes}</span>}</DetailItem>
              </div>
            </dl>
            <Button variant="secondary" size="sm" icon={<Pencil className="size-3.5" />} onClick={() => onEdit(t)}>
              {tr('common.edit')}
            </Button>
          </div>
          <div>
            <Tabs
              active={tab}
              onChange={setTab}
              tabs={[
                { id: 'leases', label: tr('tenants.col.leases'), count: leases.data?.length },
                { id: 'documents', label: tr('tenants.col.documents'), count: t.documents_count },
              ]}
            />
            <div className="mt-4">
              {tab === 'leases' &&
                (!leases.data ? (
                  <LoadingBlock />
                ) : leases.data.length === 0 ? (
                  <EmptyState title={tr('tenants.noLeases')} />
                ) : (
                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <LeasesTable leases={leases.data} hide={['tenant']} />
                  </div>
                ))}
              {tab === 'documents' && <DocumentsPanel scope={{ tenant_id: t.id }} showProperty />}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function TenantsPage() {
  const { t: tr } = useI18n();
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const { data, error, loading, reload } = useApi<Tenant[]>(`/tenants${qs({ q })}`);
  const [form, setForm] = useState<{ tenant?: Tenant } | null>(null);
  const [params, setParams] = useSearchParams();
  const openId = Number(params.get('open')) || null;
  const setOpenId = (id: number | null) => setParams(id ? { open: String(id) } : {}, { replace: true });
  const { toast, confirm } = useFeedback();

  const remove = async (t: Tenant) => {
    const ok = await confirm({
      title: tr('tenants.deleteTitle'),
      message: (
        <>
          <strong>{t.full_name}</strong>
          {tr('tenants.deleteMessageSuffix')}
        </>
      ),
      confirmLabel: tr('common.delete'),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/tenants/${t.id}`);
      toast(tr('tenants.deleted'));
      void reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <>
      <PageHeader
        title={tr('tenants.title')}
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setForm({})}>
            {tr('tenants.new')}
          </Button>
        }
      />
      <div className="mb-5">
        <SearchInput value={search} onChange={setSearch} placeholder={tr('tenants.searchPlaceholder')} />
      </div>
      <Card padded={false}>
        {error && <ErrorBlock message={error} onRetry={reload} />}
        {loading && !data ? (
          <LoadingBlock />
        ) : data?.length === 0 ? (
          <EmptyState icon={<Users className="size-5" />} title={tr('tenants.empty')} />
        ) : (
          <Table>
            <thead className="bg-slate-50">
              <tr>
                <Th>{tr('tenants.singular')}</Th>
                <Th>{tr('common.contact')}</Th>
                <Th>{tr('tenants.col.leases')}</Th>
                <Th>{tr('tenants.col.documents')}</Th>
                <Th />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {data?.map((t) => (
                <tr key={t.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setOpenId(t.id)}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                        <UserRound className="size-4" />
                      </div>
                      <div>
                        <div className="font-medium text-slate-900">{t.full_name}</div>
                        {t.document_id && <div className="text-xs text-slate-500">{t.document_id}</div>}
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <div className="flex flex-col gap-0.5 text-xs text-slate-600">
                      {t.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="size-3" />
                          {t.email}
                        </span>
                      )}
                      {t.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="size-3" />
                          {t.phone}
                        </span>
                      )}
                    </div>
                  </Td>
                  <Td>
                    <Badge tone={t.active_leases_count ? 'green' : 'gray'}>
                      {tr('tenants.activeCount', { count: t.active_leases_count })}
                    </Badge>
                  </Td>
                  <Td className="tabular-nums">{t.documents_count}</Td>
                  <Td className="whitespace-nowrap text-right">
                    <span onClick={(e) => e.stopPropagation()}>
                      <IconButton label={tr('common.edit')} onClick={() => setForm({ tenant: t })}>
                        <Pencil className="size-4" />
                      </IconButton>
                      <IconButton label={tr('common.delete')} tone="danger" onClick={() => void remove(t)}>
                        <Trash2 className="size-4" />
                      </IconButton>
                    </span>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {openId && !form && (
        <TenantDetailModal tenantId={openId} onClose={() => setOpenId(null)} onEdit={(t) => setForm({ tenant: t })} />
      )}
      {form && (
        <TenantFormModal
          tenant={form.tenant}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            toast(tr('tenants.saved'));
            void reload();
          }}
        />
      )}
    </>
  );
}
