import { Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { useFormat } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type { Lease } from '../types';
import { Badge, IconButton, Table, Td, Th, cx } from './ui';

export function EndDateCell({ lease }: { lease: Lease }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const d = lease.days_until_end;
  const watch = lease.status === 'active' && d != null && d <= 60;
  return (
    <div>
      <div className={cx(watch && 'font-medium', watch && (d! < 0 ? 'text-red-700' : 'text-amber-700'))}>
        {lease.end_date ? fmt.formatDate(lease.end_date) : t('leases.openEnded')}
      </div>
      {lease.status === 'active' && d != null && d <= 180 && (
        <div className={cx('text-xs', d < 0 ? 'text-red-600' : d <= 60 ? 'text-amber-600' : 'text-slate-500')}>
          {fmt.daysLabel(d)}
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
  const { t } = useI18n();
  const fmt = useFormat();

  return (
    <Table>
      <thead className="bg-slate-50">
        <tr>
          {!hide.includes('property') && <Th>{t('leases.col.property')}</Th>}
          {!hide.includes('tenant') && <Th>{t('leases.col.tenant')}</Th>}
          {!hide.includes('agency') && <Th>{t('leases.col.agency')}</Th>}
          <Th className="text-right">{t('leases.col.rent')}</Th>
          <Th>{t('leases.col.index')}</Th>
          <Th>{t('leases.col.term')}</Th>
          <Th>{t('leases.col.renewal')}</Th>
          <Th>{t('common.status')}</Th>
          {(onEdit || onDelete) && <Th />}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 bg-white">
        {leases.map((l) => {
          const d = l.days_until_end;
          const highlight = l.status === 'active' && d != null && d <= 60;
          const statusInfo = fmt.leaseStatus(l.status);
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
              {!hide.includes('agency') && (
                <Td>{l.agency_name ?? <span className="text-slate-400">{t('common.direct')}</span>}</Td>
              )}
              <Td className="whitespace-nowrap text-right font-medium tabular-nums text-slate-900">
                {fmt.formatMoney(l.rent_amount_cents)}
              </Td>
              <Td>
                <Badge>{l.adjustment_index}</Badge>
              </Td>
              <Td className="whitespace-nowrap">
                <div className="text-xs text-slate-500">{t('leases.fromDate', { date: fmt.formatDate(l.start_date) })}</div>
                <EndDateCell lease={l} />
              </Td>
              <Td className="max-w-xs">
                <div className="font-medium text-slate-800">{fmt.renewalType(l.renewal_type)}</div>
                {l.renewal_terms && (
                  <div className="line-clamp-2 text-xs text-slate-500" title={l.renewal_terms}>
                    {l.renewal_terms}
                  </div>
                )}
              </Td>
              <Td>
                <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
              </Td>
              {(onEdit || onDelete) && (
                <Td className="whitespace-nowrap text-right">
                  {onEdit && (
                    <IconButton label={t('leases.editAction')} onClick={() => onEdit(l)}>
                      <Pencil className="size-4" />
                    </IconButton>
                  )}
                  {onDelete && (
                    <IconButton label={t('leases.deleteAction')} tone="danger" onClick={() => onDelete(l)}>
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
