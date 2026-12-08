import { Plus, ScrollText } from 'lucide-react';
import { useState } from 'react';
import { useFeedback } from '../components/feedback';
import LeaseFormModal from '../components/LeaseFormModal';
import LeasesTable from '../components/LeasesTable';
import { Button, Card, EmptyState, ErrorBlock, LoadingBlock, PageHeader, SearchInput, Segmented, Select } from '../components/ui';
import { api, qs } from '../lib/api';
import { useFormat } from '../lib/format';
import { useApi, useDebounced } from '../lib/hooks';
import { useI18n } from '../lib/i18n';
import type { Agency, Lease, LeaseStatus, Property } from '../types';

export default function LeasesPage() {
  const { t } = useI18n();
  const fmt = useFormat();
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
      title: t('leases.deleteTitle'),
      message: t('leases.deleteMessageGlobal', { property: l.property_nickname, tenant: l.tenant_name }),
      confirmLabel: t('common.delete'),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/leases/${l.id}`);
      toast(t('leases.deleted'));
      void reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <>
      <PageHeader
        title={t('leases.title')}
        subtitle={data && total > 0 ? t('leases.activeTotalSubtitle', { amount: fmt.formatMoney(total) }) : undefined}
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setForm({})}>
            {t('leases.new')}
          </Button>
        }
      />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { id: 'active', label: fmt.leaseStatus('active').label },
            { id: 'pending', label: fmt.leaseStatus('pending').label },
            { id: 'ended', label: fmt.leaseStatus('ended').label },
            { id: '', label: t('common.all') },
          ]}
        />
        <Select
          value={propertyId}
          onChange={(e) => setPropertyId(e.target.value)}
          className="w-auto min-w-40"
          aria-label={t('leases.col.property')}
        >
          <option value="">{t('leases.allProperties')}</option>
          {properties.data?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nickname}
            </option>
          ))}
        </Select>
        <Select
          value={agencyId}
          onChange={(e) => setAgencyId(e.target.value)}
          className="w-auto min-w-40"
          aria-label={t('leases.col.agency')}
        >
          <option value="">{t('leases.allAgencies')}</option>
          {agencies.data?.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={expiring} onChange={(e) => setExpiring(e.target.checked)} className="rounded border-slate-300" />
          {t('leases.endingWithin60')}
        </label>
        <div className="sm:ml-auto">
          <SearchInput value={search} onChange={setSearch} placeholder={t('leases.searchPlaceholder')} />
        </div>
      </div>

      <Card padded={false}>
        {error && <ErrorBlock message={error} onRetry={reload} />}
        {loading && !data ? (
          <LoadingBlock />
        ) : data?.length === 0 ? (
          <EmptyState icon={<ScrollText className="size-5" />} title={t('leases.empty')} />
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
            toast(t('leases.saved'));
            void reload();
          }}
        />
      )}
    </>
  );
}
