import { Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { LEASE_STATUS, RENEWAL_TYPE, daysLabel, formatDate, formatMoney } from '../lib/format';
import type { Lease } from '../types';
import { Badge, IconButton, Table, Td, Th, cx } from './ui';

export function EndDateCell({ lease }: { lease: Lease }) {
  const d = lease.days_until_end;
  const watch = lease.status === 'active' && d != null && d <= 60;
  return (
    <div>
      <div className={cx(watch && 'font-medium', watch && (d! < 0 ? 'text-red-700' : 'text-amber-700'))}>
        {lease.end_date ? formatDate(lease.end_date) : 'Open-ended'}
      </div>
      {lease.status === 'active' && d != null && d <= 180 && (
        <div className={cx('text-xs', d < 0 ? 'text-red-600' : d <= 60 ? 'text-amber-600' : 'text-slate-500')}>
          {daysLabel(d)}
        </div>
      )}
    </div>
  );
}

export default function LeasesTable({
  leases,
  hide = [],
  onEdit,
  onDelete,
}: {
  leases: Lease[];
  hide?: ('property' | 'tenant' | 'agency')[];
  onEdit?: (l: Lease) => void;
  onDelete?: (l: Lease) => void;
}) {
  return (
    <Table>
      <thead className="bg-slate-50">
        <tr>
          {!hide.includes('property') && <Th>Property</Th>}
          {!hide.includes('tenant') && <Th>Tenant</Th>}
          {!hide.includes('agency') && <Th>Agency</Th>}
          <Th className="text-right">Rent</Th>
          <Th>Index</Th>
          <Th>Term</Th>
          <Th>Renewal</Th>
          <Th>Status</Th>
          {(onEdit || onDelete) && <Th />}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 bg-white">
        {leases.map((l) => {
          const d = l.days_until_end;
          const highlight = l.status === 'active' && d != null && d <= 60;
          return (
            <tr key={l.id} className={cx(highlight ? (d! < 0 ? 'bg-red-50/60' : 'bg-amber-50/60') : 'hover:bg-slate-50')}>
              {!hide.includes('property') && (
                <Td>
                  <Link to={`/properties/${l.property_id}`} className="font-medium text-slate-900 hover:text-indigo-600">
                    {l.property_nickname}
                  </Link>
                </Td>
              )}
              {!hide.includes('tenant') && <Td>{l.tenant_name}</Td>}
              {!hide.includes('agency') && <Td>{l.agency_name ?? <span className="text-slate-400">Direct</span>}</Td>}
              <Td className="whitespace-nowrap text-right font-medium tabular-nums text-slate-900">
                {formatMoney(l.rent_amount_cents)}
              </Td>
              <Td>
                <Badge>{l.adjustment_index}</Badge>
              </Td>
              <Td className="whitespace-nowrap">
                <div className="text-xs text-slate-500">from {formatDate(l.start_date)}</div>
                <EndDateCell lease={l} />
              </Td>
              <Td className="max-w-xs">
                <div className="font-medium text-slate-800">{RENEWAL_TYPE[l.renewal_type]}</div>
                {l.renewal_terms && (
                  <div className="line-clamp-2 text-xs text-slate-500" title={l.renewal_terms}>
                    {l.renewal_terms}
                  </div>
                )}
              </Td>
              <Td>
                <Badge tone={LEASE_STATUS[l.status].tone}>{LEASE_STATUS[l.status].label}</Badge>
              </Td>
              {(onEdit || onDelete) && (
                <Td className="whitespace-nowrap text-right">
                  {onEdit && (
                    <IconButton label="Edit lease" onClick={() => onEdit(l)}>
                      <Pencil className="size-4" />
                    </IconButton>
                  )}
                  {onDelete && (
                    <IconButton label="Delete lease" tone="danger" onClick={() => onDelete(l)}>
                      <Trash2 className="size-4" />
                    </IconButton>
                  )}
                </Td>
              )}
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
