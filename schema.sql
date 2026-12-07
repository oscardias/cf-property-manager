-- Property Management schema (Cloudflare D1 / SQLite)
-- Money: integer cents (*_cents). Dates: ISO-8601 TEXT (YYYY-MM-DD for dates,
-- full ISO timestamps for *_at columns). Safe to re-run (IF NOT EXISTS).

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name        TEXT,
  role        TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS agencies (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  name                 TEXT NOT NULL,
  tax_id               TEXT,
  contact_name         TEXT,
  email                TEXT,
  phone                TEXT,
  default_fee_percent  REAL CHECK (default_fee_percent IS NULL OR (default_fee_percent >= 0 AND default_fee_percent <= 100)),
  notes                TEXT,
  created_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS tenants (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name          TEXT NOT NULL,
  document_id        TEXT,
  email              TEXT,
  phone              TEXT,
  emergency_contact  TEXT,
  notes              TEXT,
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS properties (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname               TEXT NOT NULL,
  address                TEXT NOT NULL,
  registration_number    TEXT,
  estimated_value_cents  INTEGER CHECK (estimated_value_cents IS NULL OR estimated_value_cents >= 0),
  valuation_date         TEXT,
  status                 TEXT NOT NULL DEFAULT 'vacant' CHECK (status IN ('rented', 'vacant', 'maintenance')),
  notes                  TEXT,
  created_at             TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at             TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS leases (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id        INTEGER NOT NULL REFERENCES properties(id) ON DELETE RESTRICT,
  agency_id          INTEGER REFERENCES agencies(id) ON DELETE RESTRICT,
  tenant_id          INTEGER NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  rent_amount_cents  INTEGER NOT NULL CHECK (rent_amount_cents >= 0),
  adjustment_index   TEXT NOT NULL DEFAULT 'IPCA',
  start_date         TEXT NOT NULL,
  end_date           TEXT,
  renewal_type       TEXT NOT NULL DEFAULT 'automatic'
                     CHECK (renewal_type IN ('automatic', 'addendum_required', 'notice_30d', 'notice_60d', 'other')),
  renewal_terms      TEXT,
  status             TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended', 'pending')),
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS documents (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  property_id  INTEGER NOT NULL REFERENCES properties(id) ON DELETE RESTRICT,
  lease_id     INTEGER REFERENCES leases(id) ON DELETE SET NULL,
  tenant_id    INTEGER REFERENCES tenants(id) ON DELETE SET NULL,
  category     TEXT NOT NULL DEFAULT 'other'
               CHECK (category IN ('lease', 'addendum', 'deed', 'inspection', 'tax', 'correspondence', 'other')),
  file_name    TEXT NOT NULL,
  mime_type    TEXT NOT NULL,
  size_bytes   INTEGER NOT NULL,
  r2_key       TEXT NOT NULL UNIQUE,
  uploaded_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS threads (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT NOT NULL,
  type         TEXT NOT NULL CHECK (type IN ('internal', 'tenant_log', 'agency_log')),
  property_id  INTEGER REFERENCES properties(id) ON DELETE SET NULL,
  lease_id     INTEGER REFERENCES leases(id) ON DELETE SET NULL,
  tenant_id    INTEGER REFERENCES tenants(id) ON DELETE SET NULL,
  agency_id    INTEGER REFERENCES agencies(id) ON DELETE SET NULL,
  status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS messages (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_id               INTEGER NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  author_user_id          INTEGER REFERENCES users(id) ON DELETE SET NULL,
  direction               TEXT NOT NULL DEFAULT 'internal' CHECK (direction IN ('internal', 'outbound', 'inbound')),
  channel                 TEXT NOT NULL DEFAULT 'platform' CHECK (channel IN ('platform', 'whatsapp', 'email', 'phone', 'in_person')),
  external_contact_name   TEXT,
  body                    TEXT NOT NULL DEFAULT '',
  attachment_document_id  INTEGER REFERENCES documents(id) ON DELETE SET NULL,
  occurred_at             TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_leases_property_id      ON leases(property_id);
CREATE INDEX IF NOT EXISTS idx_leases_end_date         ON leases(end_date);
CREATE INDEX IF NOT EXISTS idx_leases_tenant_id        ON leases(tenant_id);
CREATE INDEX IF NOT EXISTS idx_leases_agency_id        ON leases(agency_id);
CREATE INDEX IF NOT EXISTS idx_documents_property_id   ON documents(property_id);
CREATE INDEX IF NOT EXISTS idx_documents_tenant_id     ON documents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_documents_lease_id      ON documents(lease_id);
CREATE INDEX IF NOT EXISTS idx_threads_property_id     ON threads(property_id);
CREATE INDEX IF NOT EXISTS idx_threads_updated_at      ON threads(updated_at);
CREATE INDEX IF NOT EXISTS idx_messages_thread_occurred ON messages(thread_id, occurred_at);
