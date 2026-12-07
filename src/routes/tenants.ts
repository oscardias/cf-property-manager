import { crudRouter } from '../lib/crud';

export default crudRouter({
  table: 'tenants',
  label: 'Tenant',
  schema: {
    full_name: { type: 'string', required: true, max: 200 },
    document_id: { type: 'string', max: 60 },
    email: { type: 'email', max: 200 },
    phone: { type: 'string', max: 60 },
    emergency_contact: { type: 'string', max: 300 },
    notes: { type: 'text' },
  },
  selectSql: `SELECT t.*,
      (SELECT COUNT(*) FROM leases l WHERE l.tenant_id = t.id AND l.status = 'active') AS active_leases_count,
      (SELECT COUNT(*) FROM leases l WHERE l.tenant_id = t.id) AS leases_count,
      (SELECT COUNT(*) FROM documents d WHERE d.tenant_id = t.id) AS documents_count
    FROM tenants t`,
  idColumn: 't.id',
  orderBy: 't.full_name COLLATE NOCASE',
  searchColumns: ['t.full_name', 't.email', 't.document_id', 't.phone'],
  dependents: [{ sql: 'SELECT COUNT(*) AS n FROM leases WHERE tenant_id = ?', label: 'lease(s)' }],
});
