import { AlertTriangle, Building2, CalendarClock, MessagesSquare, TrendingUp, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { EndDateCell } from '../components/LeasesTable';
import { ThreadListItem } from '../components/Threads';
import { Badge, Card, EmptyState, ErrorBlock, LoadingBlock, PageHeader, Table, Td, Th, cx } from '../components/ui';
import { RENEWAL_TYPE, formatMoney, formatMoneyCompact } from '../lib/format';
import { useApi } from '../lib/hooks';
import { useUser } from '../lib/user';
import type { DashboardData } from '../types';

function Kpi({
  label,
  value,
  sub,
  icon,
  tone = 'indigo',
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon: ReactNode;
  tone?: 'indigo' | 'green' | 'sky' | 'amber';
}) {
  const tones = {
    indigo: 'bg-indigo-50 text-indigo-600',
    green: 'bg-green-50 text-green-600',
    sky: 'bg-sky-50 text-sky-600',
    amber: 'bg-amber-50 text-amber-600',
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-500">{label}</span>
        <span className={cx('flex size-9 items-center justify-center rounded-lg', tones[tone])}>{icon}</span>
      </div>
      <div className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export default function DashboardPage() {
  const user = useUser();
  const { data, error, loading, reload } = useApi<DashboardData>('/dashboard');
  const navigate = useNavigate();

  if (error) return <ErrorBlock message={error} onRetry={reload} />;
  if (loading && !data) return <LoadingBlock />;
  if (!data) return null;

  const occupancy = data.total_properties ? Math.round((data.rented_count / data.total_properties) * 100) : 0;

  return (
    <>
      <PageHeader title={`Welcome back${user.name ? `, ${user.name.split(' ')[0]}` : ''}`} subtitle="Portfolio overview" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Properties"
          value={data.total_properties}
          icon={<Building2 className="size-5" />}
          sub={
            <span className="flex flex-wrap gap-x-3">
              <span className="text-green-700">{data.rented_count} rented</span>
              <span className="text-amber-700">{data.vacant_count} vacant</span>
              {data.maintenance_count > 0 && <span className="text-violet-700">{data.maintenance_count} maintenance</span>}
            </span>
          }
        />
        <Kpi
          label="Monthly rent (active)"
          value={formatMoney(data.total_monthly_rent_cents)}
          icon={<Wallet className="size-5" />}
          tone="green"
          sub={`${data.active_leases_count} active lease${data.active_leases_count === 1 ? '' : 's'} · ${occupancy}% occupancy`}
        />
        <Kpi
          label="Portfolio value"
          value={formatMoneyCompact(data.total_estimated_value_cents)}
          icon={<TrendingUp className="size-5" />}
          tone="sky"
          sub={formatMoney(data.total_estimated_value_cents)}
        />
        <Kpi
          label="Expiring ≤ 60 days"
          value={data.expiring_within_60_days}
          icon={<CalendarClock className="size-5" />}
          tone="amber"
          sub={
            data.overdue_leases > 0 ? (
              <span className="inline-flex items-center gap-1 text-red-600">
                <AlertTriangle className="size-3" /> {data.overdue_leases} past end date
              </span>
            ) : (
              'Leases needing attention soon'
            )
          }
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card
          title="Upcoming lease renewals"
          className="xl:col-span-2"
          padded={false}
          actions={
            <Link to="/leases" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
              All leases
            </Link>
          }
        >
          {data.upcoming_renewals.length === 0 ? (
            <EmptyState icon={<CalendarClock className="size-5" />} title="No renewals in the next 6 months" />
          ) : (
            <Table>
              <thead className="bg-slate-50">
                <tr>
                  <Th>Property</Th>
                  <Th>Tenant</Th>
                  <Th className="text-right">Rent</Th>
                  <Th>Ends</Th>
                  <Th>Renewal</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.upcoming_renewals.map((l) => {
                  const d = l.days_until_end ?? 999;
                  return (
                    <tr
                      key={l.id}
                      onClick={() => navigate(`/properties/${l.property_id}?tab=leases`)}
                      className={cx('cursor-pointer', d < 0 ? 'bg-red-50/70' : d <= 60 ? 'bg-amber-50/70' : 'hover:bg-slate-50')}
                    >
                      <Td>
                        <div className="flex items-center gap-2 font-medium text-slate-900">
                          {d <= 60 && <AlertTriangle className={cx('size-4 shrink-0', d < 0 ? 'text-red-500' : 'text-amber-500')} />}
                          {l.property_nickname}
                        </div>
                        <div className="text-xs text-slate-500">{l.agency_name ?? 'Direct'}</div>
                      </Td>
                      <Td>{l.tenant_name}</Td>
                      <Td className="whitespace-nowrap text-right tabular-nums">{formatMoney(l.rent_amount_cents)}</Td>
                      <Td className="whitespace-nowrap">
                        <EndDateCell lease={l} />
                      </Td>
                      <Td>
                        <Badge tone={d <= 60 ? 'amber' : 'gray'}>{RENEWAL_TYPE[l.renewal_type]}</Badge>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </Card>

        <Card
          title="Recent threads"
          padded={false}
          actions={
            <Link to="/messages" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
              Open inbox
            </Link>
          }
        >
          {data.recent_threads.length === 0 ? (
            <EmptyState icon={<MessagesSquare className="size-5" />} title="No conversations yet" />
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recent_threads.map((t) => (
                <ThreadListItem key={t.id} thread={t} onClick={() => navigate(`/messages?thread=${t.id}`)} />
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
