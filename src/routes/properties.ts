import { crudRouter } from '../lib/crud';
import { PROPERTY_STATUSES } from '../types';

export default crudRouter({
  table: 'properties',
  label: 'Property',
  schema: {
    nickname: { type: 'string', required: true, max: 120 },
    address: { type: 'string', required: true, max: 300 },
    registration_number: { type: 'string', max: 120 },
    estimated_value_cents: { type: 'int', min: 0 },
    valuation_date: { type: 'date' },
    status: { type: 'enum', values: PROPERTY_STATUSES, default: 'vacant' },
    notes: { type: 'text' },
  },
  // Joins the current active lease (most recent start) for display.
  selectSql: `SELECT p.*,
      l.id AS active_lease_id,
      l.rent_amount_cents AS active_rent_cents,
      l.end_date AS active_lease_end_date,
      t.id AS active_tenant_id,
      t.full_name AS tenant_name,
      a.id AS active_agency_id,
      a.name AS agency_name,
      (SELECT COUNT(*) FROM documents d WHERE d.property_id = p.id) AS documents_count,
      (SELECT COUNT(*) FROM threads th WHERE th.property_id = p.id AND th.status = 'open') AS open_threads_count
    FROM properties p
    LEFT JOIN leases l ON l.id = (
      SELECT id FROM leases WHERE property_id = p.id AND status = 'active' ORDER BY start_date DESC LIMIT 1)
    LEFT JOIN tenants t ON t.id = l.tenant_id
    LEFT JOIN agencies a ON a.id = l.agency_id`,
  idColumn: 'p.id',
  orderBy: 'p.nickname COLLATE NOCASE',
  searchColumns: ['p.nickname', 'p.address', 'p.registration_number'],
  filters: (w, q) => {
    if (q.status && (PROPERTY_STATUSES as readonly string[]).includes(q.status)) w.eq('p.status', q.status);
  },
  dependents: [
    { sql: 'SELECT COUNT(*) AS n FROM leases WHERE property_id = ?', label: 'lease(s)' },
    { sql: 'SELECT COUNT(*) AS n FROM documents WHERE property_id = ?', label: 'document(s)' },
  ],
});
