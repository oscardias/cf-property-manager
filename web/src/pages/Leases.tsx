import { Plus, ScrollText } from 'lucide-react';
import { useState } from 'react';
import { useFeedback } from '../components/feedback';
import LeaseFormModal from '../components/LeaseFormModal';
import LeasesTable from '../components/LeasesTable';
import { Button, Card, EmptyState, ErrorBlock, LoadingBlock, PageHeader, SearchInput, Segmented, Select } from '../components/ui';
import { api, qs } from '../lib/api';
import { formatMoney } from '../lib/format';
import { useApi, useDebounced } from '../lib/hooks';
import type { Agency, Lease, LeaseStatus, Property } from '../types';

export default function LeasesPage() {
  const [status, setStatus] = useState<'' | LeaseStatus>('active');
  const [propertyId, setPropertyId] = useState('');
  const [agencyId, setAgencyId] = useState('');
  const [expiring, setExpiring] = useState(false);
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const { data, error, loading, reload } = useApi<Lease[]>(
    `/leases${qs({ status, property_id: propertyId, agency_id: agencyId, q, expiring_within_days: expiring ? 60 : '' })}`,
  );
  const properties = useApi<Property[]>('/properties');
  const agencies = useApi<Agency[]>('/agencies');
  const [form, setForm] = useState<{ lease?: Lease } | null>(null);
  const { toast, confirm } = useFeedback();

  const total = data?.filter((l) => l.status === 'active').reduce((s, l) => s + l.rent_amount_cents, 0) ?? 0;

  const remove = async (l: Lease) => {
    const ok = await confirm({
      title: 'Delete lease?',
      message: `The lease of ${l.property_nickname} with ${l.tenant_name} will be deleted. Linked documents and threads are kept but unlinked.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/leases/${l.id}`);
      toast('Lease deleted');
      void reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Leases"
        subtitle={data && total > 0 ? `${formatMoney(total)} / month across active leases shown` : undefined}
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setForm({})}>
            New lease
          </Button>
        }
      />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { id: 'active', label: 'Active' },
            { id: 'pending', label: 'Pending' },
            { id: 'ended', label: 'Ended' },
            { id: '', label: 'All' },
          ]}
        />
        <Select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className="w-auto min-w-40" aria-label="Property">
          <option value="">All properties</option>
          {properties.data?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nickname}
            </option>
          ))}
        </Select>
        <Select value={agencyId} onChange={(e) => setAgencyId(e.target.value)} className="w-auto min-w-40" aria-label="Agency">
          <option value="">All agencies</option>
          {agencies.data?.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={expiring} onChange={(e) => setExpiring(e.target.checked)} className="rounded border-slate-300" />
          Ending within 60 days
        </label>
        <div className="sm:ml-auto">
          <SearchInput value={search} onChange={setSearch} placeholder="Search property, tenant…" />
        </div>
      </div>

      <Card padded={false}>
        {error && <ErrorBlock message={error} onRetry={reload} />}
        {loading && !data ? (
          <LoadingBlock />
        ) : data?.length === 0 ? (
          <EmptyState icon={<ScrollText className="size-5" />} title="No leases match these filters" />
        ) : (
          data && <LeasesTable leases={data} onEdit={(l) => setForm({ lease: l })} onDelete={(l) => void remove(l)} />
        )}
      </Card>

      {form && (
        <LeaseFormModal
          lease={form.lease}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            toast('Lease saved');
            void reload();
          }}
        />
      )}
    </>
  );
}
