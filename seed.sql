-- Sample data for local development. Dates are relative to "now" so the
-- dashboard always shows upcoming renewals. Safe to re-run (INSERT OR IGNORE).
-- No documents are seeded because their files would not exist in R2.

PRAGMA foreign_keys = ON;

INSERT OR IGNORE INTO users (id, email, name, role) VALUES
  (1, 'dev@example.com',       'Dev User',        'admin'),
  (2, 'helena.costa@example.com', 'Helena Costa', 'member');

INSERT OR IGNORE INTO agencies (id, name, tax_id, contact_name, email, phone, default_fee_percent, notes) VALUES
  (1, 'Lopes Prime Rentals',   '12.345.678/0001-90', 'Marcos Lopes',   'marcos@lopesprime.example',  '+55 11 3456-7890', 10,  'Handles our downtown units. Monthly statements on the 10th.'),
  (2, 'Horizonte Imóveis',     '98.765.432/0001-10', 'Patrícia Alves', 'patricia@horizonte.example', '+55 11 2345-6789', 8,   'Lower fee, but slower to answer maintenance requests.'),
  (3, 'Casa Nova Brokers',     '45.678.901/0001-23', 'Rafael Mendes',  'rafael@casanova.example',    '+55 19 99876-5432', 12, 'Commercial specialists (Campinas).');

INSERT OR IGNORE INTO tenants (id, full_name, document_id, email, phone, emergency_contact, notes) VALUES
  (1, 'Ana Beatriz Souza',      '123.456.789-00', 'ana.souza@example.com',    '+55 11 98765-4321', 'Carlos Souza (father) +55 11 97654-3210', 'Always pays on time.'),
  (2, 'João Pedro Martins',     '987.654.321-00', 'joao.martins@example.com', '+55 11 91234-5678', 'Mariana Martins (spouse) +55 11 92345-6789', NULL),
  (3, 'Padaria Bom Dia Ltda.',  '23.456.789/0001-01', 'contato@bomdia.example', '+55 19 3333-4444', 'Sr. Antônio (owner) +55 19 98888-7777', 'Commercial tenant – bakery on the ground floor.'),
  (4, 'Fernanda Lima',          '456.789.123-00', 'fernanda.lima@example.com', '+55 11 99876-1234', 'Paulo Lima (brother) +55 11 98765-1111', 'Has a small dog (approved).'),
  (5, 'Ricardo Oliveira',       '321.654.987-00', 'ricardo.o@example.com',    '+55 11 95555-2222', NULL, 'Previous tenant of Vila Mariana apt.');

INSERT OR IGNORE INTO properties (id, nickname, address, registration_number, estimated_value_cents, valuation_date, status, notes) VALUES
  (1, 'Paulista Apt 1204',  'Av. Paulista, 1578, Apt 1204 – Bela Vista, São Paulo/SP', 'Matrícula 45.123 – 4º CRI SP', 98000000, date('now', '-8 months'), 'rented',      '2 bedrooms, 1 parking spot. Condo fee paid by tenant.'),
  (2, 'Vila Mariana House', 'Rua Domingos de Morais, 321 – Vila Mariana, São Paulo/SP', 'Matrícula 78.456 – 1º CRI SP', 145000000, date('now', '-1 year'), 'rented', '3 bedrooms, small backyard.'),
  (3, 'Campinas Storefront','Rua Barão de Jaguara, 900 – Centro, Campinas/SP', 'Matrícula 12.789 – 2º CRI Campinas', 72000000, date('now', '-5 months'), 'rented', 'Ground-floor commercial unit.'),
  (4, 'Moema Studio',       'Al. dos Maracatins, 55, Apt 31 – Moema, São Paulo/SP', 'Matrícula 99.001 – 14º CRI SP', 52000000, date('now', '-3 months'), 'rented', 'Furnished studio.'),
  (5, 'Pinheiros Apt 82',   'Rua dos Pinheiros, 1200, Apt 82 – Pinheiros, São Paulo/SP', 'Matrícula 33.210 – 10º CRI SP', 87000000, date('now', '-2 months'), 'maintenance', 'Kitchen renovation in progress.'),
  (6, 'Santos Beach Flat',  'Av. Presidente Wilson, 140, Apt 503 – Gonzaga, Santos/SP', 'Matrícula 5.432 – 1º CRI Santos', 64000000, date('now', '-1 year'), 'vacant', 'Listed with Horizonte since last month.');

INSERT OR IGNORE INTO leases (id, property_id, agency_id, tenant_id, rent_amount_cents, adjustment_index, start_date, end_date, renewal_type, renewal_terms, status) VALUES
  (1, 1, 1, 1, 520000,  'IPCA',  date('now', '-11 months', '-15 days'), date('now', '+15 days'), 'addendum_required', 'Renewal requires signed addendum; tenant already signalled interest.', 'active'),
  (2, 2, 2, 2, 780000,  'IGP-M', date('now', '-2 years', '-10 months'), date('now', '+48 days'), 'notice_60d', 'Either party must give 60 days written notice. Otherwise renews for 12 months.', 'active'),
  (3, 3, 3, 3, 650000,  'IPCA',  date('now', '-2 years'),  date('now', '+3 years'),  'notice_30d', 'Commercial lease, 5 years. 30-day notice for early termination with 3-month penalty.', 'active'),
  (4, 4, NULL, 4, 310000, 'IPCA', date('now', '-6 months'), date('now', '+6 months', '+10 days'), 'automatic', 'Renews automatically for 12 months unless either party opts out.', 'active'),
  (5, 5, 1, 5, 450000,  'IGP-M', date('now', '-3 years'), date('now', '-2 months'), 'other', 'Ended by tenant (relocation).', 'ended'),
  (6, 6, 2, 5, 380000,  'IPCA',  date('now', '+20 days'), date('now', '+20 days', '+30 months'), 'notice_30d', 'Pending signature, starting next month.', 'pending');

INSERT OR IGNORE INTO threads (id, title, type, property_id, lease_id, tenant_id, agency_id, status, created_by, created_at, updated_at) VALUES
  (1, 'Paulista 1204 – renewal strategy',     'internal',   1, 1, NULL, NULL, 'open',     1, strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-6 days'),  strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 days')),
  (2, 'Ana Souza – renewal conversation',     'tenant_log', 1, 1, 1,    NULL, 'open',     1, strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-5 days'),  strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-2 days')),
  (3, 'Horizonte – Vila Mariana leaking roof', 'agency_log', 2, 2, NULL, 2,    'open',     2, strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-10 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-3 days')),
  (4, 'Pinheiros kitchen renovation budget',  'internal',   5, NULL, NULL, NULL, 'open',   2, strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-20 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-4 days')),
  (5, 'Lopes Prime – October statement',      'agency_log', 1, 1, NULL, 1,    'resolved', 1, strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-40 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-35 days'));

INSERT OR IGNORE INTO messages (id, thread_id, author_user_id, direction, channel, external_contact_name, body, occurred_at, created_at) VALUES
  (1,  1, 1, 'internal', 'platform', NULL, 'Lease ends in a couple of weeks. Should we propose IPCA-only adjustment or try a small increase above index?', strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-6 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-6 days')),
  (2,  1, 2, 'internal', 'platform', NULL, 'She has been a great tenant. I''d keep IPCA only and lock in another 30 months.', strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-5 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-5 days')),
  (3,  1, 1, 'internal', 'platform', NULL, 'Agreed. I''ll ask Lopes Prime to draft the addendum.', strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 days')),
  (4,  2, 1, 'outbound', 'whatsapp', 'Ana Beatriz Souza', 'Hi Ana, your lease ends soon. We''d be happy to renew with the standard IPCA adjustment. Are you interested?', strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-5 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-5 days')),
  (5,  2, 1, 'inbound',  'whatsapp', 'Ana Beatriz Souza', 'Yes! I''d like to stay for at least two more years.', strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-5 days', '+2 hours'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-4 days')),
  (6,  2, 1, 'inbound',  'phone',    'Ana Beatriz Souza', 'Called to ask whether the parking spot can be included in the new contract at no extra cost. Told her we''d check.', strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-2 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-2 days')),
  (7,  3, 2, 'inbound',  'email',    'Patrícia Alves', 'Tenant reported a leak in the master bedroom ceiling after heavy rain. We have two quotes: R$ 2,800 and R$ 3,400.', strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-10 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-10 days')),
  (8,  3, 2, 'outbound', 'email',    'Patrícia Alves', 'Please go ahead with the R$ 2,800 quote and send photos after the repair.', strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-9 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-9 days')),
  (9,  3, 2, 'inbound',  'phone',    'Patrícia Alves', 'Repair scheduled for Thursday. Roofer needs access to the attic.', strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-3 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-3 days')),
  (10, 4, 2, 'internal', 'platform', NULL, 'Contractor quote came in at R$ 38,000 for cabinets + countertop. Should finish in 4 weeks.', strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-20 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-20 days')),
  (11, 4, 1, 'internal', 'platform', NULL, 'Approved. Let''s list it with Lopes Prime as soon as it''s done — target rent R$ 4,900.', strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-4 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-4 days')),
  (12, 5, 1, 'inbound',  'email',    'Marcos Lopes', 'Statement sent: rent R$ 5,200 minus 10% fee = R$ 4,680 transferred.', strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-40 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-40 days')),
  (13, 5, 1, 'internal', 'platform', NULL, 'Checked against the bank statement — matches. Closing.', strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-35 days'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-35 days'));
