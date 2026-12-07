import { crudRouter } from '../lib/crud';

export default crudRouter({
  table: 'agencies',
  label: 'Agency',
  schema: {
    name: { type: 'string', required: true, max: 200 },
    tax_id: { type: 'string', max: 40 },
    contact_name: { type: 'string', max: 200 },
    email: { type: 'email', max: 200 },
    phone: { type: 'string', max: 60 },
    default_fee_percent: { type: 'number', min: 0, max: 100 },
    notes: { type: 'text' },
  },
  selectSql: `SELECT a.*,
      (SELECT COUNT(*) FROM leases l WHERE l.agency_id = a.id AND l.status = 'active') AS active_leases_count,
      (SELECT COUNT(*) FROM leases l WHERE l.agency_id = a.id) AS leases_count
    FROM agencies a`,
  idColumn: 'a.id',
  orderBy: 'a.name COLLATE NOCASE',
  searchColumns: ['a.name', 'a.contact_name', 'a.email', 'a.tax_id'],
  dependents: [{ sql: 'SELECT COUNT(*) AS n FROM leases WHERE agency_id = ?', label: 'lease(s)' }],
});
