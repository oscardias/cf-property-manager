import { ArrowLeft, FileText, Info, MapPin, MessagesSquare, Pencil, Plus, ScrollText, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import DocumentsPanel from '../components/DocumentsPanel';
import { useFeedback } from '../components/feedback';
import LeaseFormModal from '../components/LeaseFormModal';
import LeasesTable from '../components/LeasesTable';
import PropertyFormModal from '../components/PropertyFormModal';
import ThreadsWorkspace from '../components/Threads';
import {
  Badge,
  Button,
  Card,
  DetailItem,
  EmptyState,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Tabs,
} from '../components/ui';
import { api, qs } from '../lib/api';
import { LEASE_STATUS, PROPERTY_STATUS, RENEWAL_TYPE, daysLabel, formatDate, formatMoney } from '../lib/format';
import { useApi } from '../lib/hooks';
import type { Lease, Property } from '../types';

type Tab = 'overview' | 'leases' | 'documents' | 'messages';

export default function PropertyDetailPage() {
  const id = Number(useParams().id);
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'overview';
  const setTab = (t: Tab) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true });

  const property = useApi<Property>(`/properties/${id}`);
  const leases = useApi<Lease[]>(`/leases${qs({ property_id: id })}`);
  const [editing, setEditing] = useState(false);
  const [leaseForm, setLeaseForm] = useState<{ lease?: Lease } | null>(null);
  const [threadId, setThreadId] = useState<number | null>(null);
  const { toast, confirm } = useFeedback();
  const navigate = useNavigate();

  if (property.error) return <ErrorBlock message={property.error} onRetry={property.reload} />;
  const p = property.data;
  if (!p) return <LoadingBlock />;

  const activeLease = leases.data?.find((l) => l.status === 'active');

  const deleteProperty = async () => {
    const ok = await confirm({
      title: 'Delete property?',
      message: (
        <>
          <strong>{p.nickname}</strong> will be permanently deleted. Properties with leases or documents cannot be deleted.
        </>
      ),
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/properties/${p.id}`);
      toast('Property deleted');
      navigate('/properties');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const deleteLease = async (l: Lease) => {
    const ok = await confirm({
      title: 'Delete lease?',
      message: `The lease with ${l.tenant_name} will be deleted. Linked documents and threads are kept but unlinked.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/leases/${l.id}`);
      toast('Lease deleted');
      void leases.reload();
      void property.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <>
      <Link to="/properties" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Properties
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {p.nickname}
            <Badge tone={PROPERTY_STATUS[p.status].tone}>{PROPERTY_STATUS[p.status].label}</Badge>
          </span>
        }
        subtitle={
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3.5" />
            {p.address}
          </span>
        }
        actions={
          <>
            <Button variant="secondary" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button variant="secondary" icon={<Trash2 className="size-4" />} onClick={() => void deleteProperty()}>
              Delete
            </Button>
          </>
        }
      />

      <div className="mb-6">
        <Tabs<Tab>
          active={tab}
          onChange={setTab}
          tabs={[
            { id: 'overview', label: 'Overview', icon: <Info className="size-4" /> },
            { id: 'leases', label: 'Leases', icon: <ScrollText className="size-4" />, count: leases.data?.length },
            { id: 'documents', label: 'Documents', icon: <FileText className="size-4" />, count: p.documents_count },
            { id: 'messages', label: 'Messages & Logs', icon: <MessagesSquare className="size-4" />, count: p.open_threads_count || undefined },
          ]}
        />
      </div>

      {tab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Property details" className="lg:col-span-2">
            <dl className="grid gap-5 sm:grid-cols-2">
              <DetailItem label="Registration number">{p.registration_number}</DetailItem>
              <DetailItem label="Status">{PROPERTY_STATUS[p.status].label}</DetailItem>
              <DetailItem label="Estimated value">{formatMoney(p.estimated_value_cents)}</DetailItem>
              <DetailItem label="Valuation date">{formatDate(p.valuation_date)}</DetailItem>
              <div className="sm:col-span-2">
                <DetailItem label="Notes">
                  {p.notes && <span className="whitespace-pre-wrap">{p.notes}</span>}
                </DetailItem>
              </div>
            </dl>
          </Card>
          <Card title="Current lease">
            {activeLease ? (
              <dl className="space-y-4">
                <DetailItem label="Tenant">{activeLease.tenant_name}</DetailItem>
                <DetailItem label="Agency">{activeLease.agency_name ?? 'Direct (no agency)'}</DetailItem>
                <DetailItem label="Monthly rent">
                  <span className="text-lg font-semibold">{formatMoney(activeLease.rent_amount_cents)}</span>
                  <span className="ml-2 text-xs text-slate-500">adjusted by {activeLease.adjustment_index}</span>
                </DetailItem>
                <DetailItem label="Term">
                  {formatDate(activeLease.start_date)} → {activeLease.end_date ? formatDate(activeLease.end_date) : 'open-ended'}
                  {activeLease.days_until_end != null && (
                    <span
                      className={
                        activeLease.days_until_end <= 60 ? 'ml-2 text-xs font-medium text-amber-700' : 'ml-2 text-xs text-slate-500'
                      }
                    >
                      ({daysLabel(activeLease.days_until_end)})
                    </span>
                  )}
                </DetailItem>
                <DetailItem label="Renewal">
                  {RENEWAL_TYPE[activeLease.renewal_type]}
                  {activeLease.renewal_terms && <p className="mt-1 text-xs text-slate-500">{activeLease.renewal_terms}</p>}
                </DetailItem>
              </dl>
            ) : (
              <EmptyState
                icon={<ScrollText className="size-5" />}
                title="No active lease"
                action={
                  <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setLeaseForm({})}>
                    New lease
                  </Button>
                }
              />
            )}
          </Card>
          {leases.data && leases.data.some((l) => l.status !== 'active') && (
            <Card title="Lease history" className="lg:col-span-3" padded={false}>
              <ul className="divide-y divide-slate-100">
                {leases.data
                  .filter((l) => l.status !== 'active')
                  .map((l) => (
                    <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                      <span className="font-medium text-slate-800">{l.tenant_name}</span>
                      <span className="text-slate-500">
                        {formatDate(l.start_date)} → {formatDate(l.end_date)}
                      </span>
                      <span className="tabular-nums">{formatMoney(l.rent_amount_cents)}</span>
                      <Badge tone={LEASE_STATUS[l.status].tone}>{LEASE_STATUS[l.status].label}</Badge>
                    </li>
                  ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      {tab === 'leases' && (
        <Card
          title="Leases"
          padded={false}
          actions={
            <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setLeaseForm({})}>
              New lease
            </Button>
          }
        >
          {leases.error && <ErrorBlock message={leases.error} onRetry={leases.reload} />}
          {!leases.data ? (
            <LoadingBlock />
          ) : leases.data.length === 0 ? (
            <EmptyState icon={<ScrollText className="size-5" />} title="No leases for this property yet" />
          ) : (
            <LeasesTable
              leases={leases.data}
              hide={['property']}
              onEdit={(l) => setLeaseForm({ lease: l })}
              onDelete={(l) => void deleteLease(l)}
            />
          )}
        </Card>
      )}

      {tab === 'documents' && (
        <Card>
          <DocumentsPanel scope={{ property_id: p.id }} />
        </Card>
      )}

      {tab === 'messages' && (
        <ThreadsWorkspace
          baseFilter={{ property_id: p.id }}
          selectedId={threadId}
          onSelect={setThreadId}
          heightClass="h-[calc(100vh-18rem)]"
        />
      )}

      {editing && (
        <PropertyFormModal
          property={p}
          onClose={() => setEditing(false)}
          onSaved={(saved) => {
            setEditing(false);
            property.setData({ ...p, ...saved });
            toast('Property saved');
          }}
        />
      )}
      {leaseForm && (
        <LeaseFormModal
          lease={leaseForm.lease}
          defaults={{ property_id: p.id }}
          onClose={() => setLeaseForm(null)}
          onSaved={() => {
            setLeaseForm(null);
            toast('Lease saved');
            void leases.reload();
            void property.reload();
          }}
        />
      )}
    </>
  );
}
