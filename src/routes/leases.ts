import { crudRouter } from '../lib/crud';
import { nowIso } from '../lib/db';
import { ApiError } from '../lib/errors';
import { optionalId } from '../lib/validate';
import { LEASE_STATUSES, RENEWAL_TYPES } from '../types';

export const LEASE_SELECT = `SELECT l.*,
    p.nickname AS property_nickname,
    p.address AS property_address,
    t.full_name AS tenant_name,
    a.name AS agency_name,
    a.default_fee_percent AS agency_fee_percent,
    CAST(julianday(l.end_date) - julianday(date('now')) AS INTEGER) AS days_until_end
  FROM leases l
  JOIN properties p ON p.id = l.property_id
  JOIN tenants t ON t.id = l.tenant_id
  LEFT JOIN agencies a ON a.id = l.agency_id`;

export default crudRouter({
  table: 'leases',
  label: 'Lease',
  schema: {
    property_id: { type: 'id', required: true },
    agency_id: { type: 'id' },
    tenant_id: { type: 'id', required: true },
    rent_amount_cents: { type: 'int', required: true, min: 0 },
    adjustment_index: { type: 'string', max: 40, default: 'IPCA' },
    start_date: { type: 'date', required: true },
    end_date: { type: 'date' },
    renewal_type: { type: 'enum', values: RENEWAL_TYPES, default: 'automatic' },
    renewal_terms: { type: 'text', max: 5000 },
    status: { type: 'enum', values: LEASE_STATUSES, default: 'active' },
  },
  selectSql: LEASE_SELECT,
  idColumn: 'l.id',
  orderBy: `CASE l.status WHEN 'active' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, l.end_date IS NULL, l.end_date, p.nickname COLLATE NOCASE`,
  searchColumns: ['p.nickname', 'p.address', 't.full_name', 'a.name'],
  filters: (w, q) => {
    if (q.status && (LEASE_STATUSES as readonly string[]).includes(q.status)) w.eq('l.status', q.status);
    w.eq('l.property_id', optionalId(q.property_id, 'property_id'));
    w.eq('l.tenant_id', optionalId(q.tenant_id, 'tenant_id'));
    w.eq('l.agency_id', optionalId(q.agency_id, 'agency_id'));
    if (q.expiring_within_days) {
      const days = Number(q.expiring_within_days);
      if (!Number.isInteger(days) || days < 0 || days > 3650) throw new ApiError(400, 'Invalid expiring_within_days');
      w.add(`l.end_date IS NOT NULL AND l.end_date <= date('now', ?)`, `+${days} days`);
    }
  },
  check: (r) => {
    if (r.end_date && r.start_date && String(r.end_date) < String(r.start_date)) {
      throw new ApiError(400, 'end_date must be on or after start_date', { end_date: 'Must be on or after start date' });
    }
  },
  // Keep property status in sync: an active lease marks a vacant property as rented.
  afterWrite: async (row, c) => {
    if (row.status === 'active') {
      await c.env.DB.prepare(`UPDATE properties SET status = 'rented', updated_at = ? WHERE id = ? AND status = 'vacant'`)
        .bind(nowIso(), row.property_id)
        .run();
    }
  },
});
