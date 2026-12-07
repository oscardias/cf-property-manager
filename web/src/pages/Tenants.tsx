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
import type { Lease, Tenant } from '../types';

function TenantFormModal({ tenant, onClose, onSaved }: { tenant?: Tenant; onClose: () => void; onSaved: () => void }) {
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
      title={tenant ? 'Edit tenant' : 'New tenant'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="tenant-form" loading={saving}>
            Save
          </Button>
        </>
      }
    >
      <form id="tenant-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormError message={error} />
        </div>
        <Field label="Full name" required className="sm:col-span-2" error={fieldErrors.full_name}>
          <Input {...bind('full_name')} required />
        </Field>
        <Field label="Document ID" hint="CPF / CNPJ / passport" error={fieldErrors.document_id}>
          <Input {...bind('document_id')} />
        </Field>
        <Field label="Phone" error={fieldErrors.phone}>
          <Input {...bind('phone')} type="tel" />
        </Field>
        <Field label="Email" className="sm:col-span-2" error={fieldErrors.email}>
          <Input {...bind('email')} type="email" />
        </Field>
        <Field label="Emergency contact" className="sm:col-span-2" error={fieldErrors.emergency_contact}>
          <Input {...bind('emergency_contact')} placeholder="Name, relationship, phone" />
        </Field>
        <Field label="Notes" className="sm:col-span-2" error={fieldErrors.notes}>
          <Textarea {...bind('notes')} />
        </Field>
      </form>
    </Modal>
  );
}

function TenantDetailModal({ tenantId, onClose, onEdit }: { tenantId: number; onClose: () => void; onEdit: (t: Tenant) => void }) {
  const tenant = useApi<Tenant>(`/tenants/${tenantId}`);
  const leases = useApi<Lease[]>(`/leases${qs({ tenant_id: tenantId })}`);
  const [tab, setTab] = useState<'leases' | 'documents'>('leases');
  const t = tenant.data;

  return (
    <Modal open onClose={onClose} title={t?.full_name ?? 'Tenant'} size="xl">
      {tenant.error && <ErrorBlock message={tenant.error} />}
      {!t ? (
        <LoadingBlock />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <dl className="grid flex-1 gap-4 sm:grid-cols-3">
              <DetailItem label="Document ID">{t.document_id}</DetailItem>
              <DetailItem label="Email">{t.email && <a href={`mailto:${t.email}`} className="text-indigo-600">{t.email}</a>}</DetailItem>
              <DetailItem label="Phone">{t.phone}</DetailItem>
              <DetailItem label="Emergency contact">{t.emergency_contact}</DetailItem>
              <div className="sm:col-span-2">
                <DetailItem label="Notes">{t.notes && <span className="whitespace-pre-wrap">{t.notes}</span>}</DetailItem>
              </div>
            </dl>
            <Button variant="secondary" size="sm" icon={<Pencil className="size-3.5" />} onClick={() => onEdit(t)}>
              Edit
            </Button>
          </div>
          <div>
            <Tabs
              active={tab}
              onChange={setTab}
              tabs={[
                { id: 'leases', label: 'Leases', count: leases.data?.length },
                { id: 'documents', label: 'Documents', count: t.documents_count },
              ]}
            />
            <div className="mt-4">
              {tab === 'leases' &&
                (!leases.data ? (
                  <LoadingBlock />
                ) : leases.data.length === 0 ? (
                  <EmptyState title="No leases for this tenant" />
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
      title: 'Delete tenant?',
      message: (
        <>
          <strong>{t.full_name}</strong> will be permanently deleted. Tenants with leases cannot be deleted.
        </>
      ),
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/tenants/${t.id}`);
      toast('Tenant deleted');
      void reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Tenants"
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setForm({})}>
            New tenant
          </Button>
        }
      />
      <div className="mb-5">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, email, document…" />
      </div>
      <Card padded={false}>
        {error && <ErrorBlock message={error} onRetry={reload} />}
        {loading && !data ? (
          <LoadingBlock />
        ) : data?.length === 0 ? (
          <EmptyState icon={<Users className="size-5" />} title="No tenants found" />
        ) : (
          <Table>
            <thead className="bg-slate-50">
              <tr>
                <Th>Tenant</Th>
                <Th>Contact</Th>
                <Th>Leases</Th>
                <Th>Documents</Th>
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
                    <Badge tone={t.active_leases_count ? 'green' : 'gray'}>{t.active_leases_count} active</Badge>
                  </Td>
                  <Td className="tabular-nums">{t.documents_count}</Td>
                  <Td className="whitespace-nowrap text-right">
                    <span onClick={(e) => e.stopPropagation()}>
                      <IconButton label="Edit" onClick={() => setForm({ tenant: t })}>
                        <Pencil className="size-4" />
                      </IconButton>
                      <IconButton label="Delete" tone="danger" onClick={() => void remove(t)}>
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
            toast('Tenant saved');
            void reload();
          }}
        />
      )}
    </>
  );
}
