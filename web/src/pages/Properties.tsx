import { Building2, CalendarClock, MapPin, Plus, UserRound } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import PropertyFormModal from '../components/PropertyFormModal';
import { Badge, Button, EmptyState, ErrorBlock, LoadingBlock, PageHeader, SearchInput, Segmented } from '../components/ui';
import { qs } from '../lib/api';
import { useFormat } from '../lib/format';
import { useApi, useDebounced } from '../lib/hooks';
import { useI18n } from '../lib/i18n';
import type { Property, PropertyStatus } from '../types';

export default function PropertiesPage() {
  const { t } = useI18n();
  const fmt = useFormat();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | PropertyStatus>('');
  const q = useDebounced(search);
  const { data, error, loading, reload } = useApi<Property[]>(`/properties${qs({ q, status })}`);
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  return (
    <>
      <PageHeader
        title={t('properties.title')}
        subtitle={
          data
            ? t(data.length === 1 ? 'properties.countOne' : 'properties.countMany', { count: data.length })
            : undefined
        }
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
            {t('properties.new')}
          </Button>
        }
      />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder={t('properties.searchPlaceholder')} />
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { id: '', label: t('common.all') },
            { id: 'rented', label: fmt.propertyStatus('rented').label },
            { id: 'vacant', label: fmt.propertyStatus('vacant').label },
            { id: 'maintenance', label: fmt.propertyStatus('maintenance').label },
          ]}
        />
      </div>

      {error && <ErrorBlock message={error} onRetry={reload} />}
      {loading && !data ? (
        <LoadingBlock />
      ) : data?.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white">
          <EmptyState
            icon={<Building2 className="size-5" />}
            title={t('properties.empty')}
            action={<Button onClick={() => setCreating(true)}>{t('properties.addOne')}</Button>}
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data?.map((p) => {
            const days = p.active_lease_end_date
              ? Math.round((new Date(p.active_lease_end_date).getTime() - Date.now()) / 86400000)
              : null;
            const statusInfo = fmt.propertyStatus(p.status);
            return (
              <Link
                key={p.id}
                to={`/properties/${p.id}`}
                className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold text-slate-900 group-hover:text-indigo-700">{p.nickname}</h3>
                  <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
                </div>
                <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-500">
                  <MapPin className="mt-0.5 size-3.5 shrink-0" />
                  <span className="line-clamp-2">{p.address}</span>
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm">
                  <div>
                    <div className="text-xs text-slate-500">{t('properties.monthlyRent')}</div>
                    <div className="font-medium tabular-nums text-slate-900">{fmt.formatMoney(p.active_rent_cents)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">{t('properties.estValue')}</div>
                    <div className="font-medium tabular-nums text-slate-900">{fmt.formatMoney(p.estimated_value_cents)}</div>
                  </div>
                </div>
                {p.tenant_name && (
                  <div className="mt-3 space-y-1 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <UserRound className="size-3.5 text-slate-400" />
                      {p.tenant_name}
                      {p.agency_name && <span className="text-slate-400">{t('properties.viaAgency', { agency: p.agency_name })}</span>}
                    </div>
                    {p.active_lease_end_date && (
                      <div className={`flex items-center gap-1.5 ${days != null && days <= 60 ? 'font-medium text-amber-700' : ''}`}>
                        <CalendarClock className="size-3.5 text-slate-400" />
                        {t('properties.leaseEnds', { date: fmt.formatDate(p.active_lease_end_date) })}
                        {days != null && days <= 60 && ` (${fmt.daysLabel(days)})`}
                      </div>
                    )}
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}

      {creating && (
        <PropertyFormModal onClose={() => setCreating(false)} onSaved={(p) => navigate(`/properties/${p.id}`)} />
      )}
    </>
  );
}
