import { Hono } from 'hono';
import { insertRow, nowIso, updateRow, Where } from '../lib/db';
import { ApiError, notFound } from '../lib/errors';
import { optionalId, parseId, readJson, validate, type Row, type Schema } from '../lib/validate';
import {
  MESSAGE_CHANNELS,
  MESSAGE_DIRECTIONS,
  THREAD_STATUSES,
  THREAD_TYPES,
  type AppEnv,
} from '../types';

export const THREAD_SELECT = `SELECT th.*,
    p.nickname AS property_nickname,
    t.full_name AS tenant_name,
    a.name AS agency_name,
    u.name AS created_by_name,
    (SELECT COUNT(*) FROM messages m WHERE m.thread_id = th.id) AS message_count,
    (SELECT m.body FROM messages m WHERE m.thread_id = th.id ORDER BY m.occurred_at DESC, m.id DESC LIMIT 1) AS last_message_body,
    (SELECT MAX(m.occurred_at) FROM messages m WHERE m.thread_id = th.id) AS last_message_at
  FROM threads th
  LEFT JOIN properties p ON p.id = th.property_id
  LEFT JOIN tenants t ON t.id = th.tenant_id
  LEFT JOIN agencies a ON a.id = th.agency_id
  LEFT JOIN users u ON u.id = th.created_by`;

const MESSAGE_SELECT = `SELECT m.*,
    u.name AS author_name,
    u.email AS author_email,
    d.file_name AS attachment_file_name,
    d.mime_type AS attachment_mime_type,
    d.size_bytes AS attachment_size_bytes
  FROM messages m
  LEFT JOIN users u ON u.id = m.author_user_id
  LEFT JOIN documents d ON d.id = m.attachment_document_id`;

const linkSchema: Schema = {
  property_id: { type: 'id' },
  lease_id: { type: 'id' },
  tenant_id: { type: 'id' },
  agency_id: { type: 'id' },
};

const threadCreateSchema: Schema = {
  title: { type: 'string', required: true, max: 200 },
  type: { type: 'enum', values: THREAD_TYPES, required: true },
  status: { type: 'enum', values: THREAD_STATUSES, default: 'open' },
  ...linkSchema,
};

const threadUpdateSchema: Schema = {
  title: { type: 'string', required: true, max: 200 },
  status: { type: 'enum', values: THREAD_STATUSES, required: true },
  ...linkSchema,
};

const messageSchema: Schema = {
  body: { type: 'text', max: 20000 },
  direction: { type: 'enum', values: MESSAGE_DIRECTIONS },
  channel: { type: 'enum', values: MESSAGE_CHANNELS },
  external_contact_name: { type: 'string', max: 200 },
  occurred_at: { type: 'datetime' },
  attachment_document_id: { type: 'id' },
};

const threads = new Hono<AppEnv>();

const getThread = (db: D1Database, id: number) =>
  db.prepare(`${THREAD_SELECT} WHERE th.id = ?`).bind(id).first<Row>();

/** Validates and inserts a message into a thread, bumping the thread's updated_at. */
async function addMessage(db: D1Database, thread: Row, input: unknown, userId: number) {
  const data = validate(input, messageSchema);
  if (!data.body && !data.attachment_document_id) throw new ApiError(400, 'Message body or attachment is required');

  // Sensible defaults: internal threads hold internal notes; log threads default to inbound logs.
  data.direction ??= thread.type === 'internal' ? 'internal' : 'inbound';
  data.channel ??= data.direction === 'internal' ? 'platform' : 'whatsapp';
  data.occurred_at ??= nowIso();
  data.body ??= '';
  if (data.direction === 'internal') data.external_contact_name = null;

  if (data.attachment_document_id) {
    const doc = await db.prepare('SELECT 1 FROM documents WHERE id = ?').bind(data.attachment_document_id).first();
    if (!doc) throw new ApiError(400, 'Attachment document not found');
  }

  const id = await insertRow(db, 'messages', { ...data, thread_id: thread.id, author_user_id: userId });
  await db.prepare('UPDATE threads SET updated_at = ? WHERE id = ?').bind(nowIso(), thread.id).run();
  return db.prepare(`${MESSAGE_SELECT} WHERE m.id = ?`).bind(id).first<Row>();
}

threads.get('/', async (c) => {
  const q = c.req.query();
  const where = new Where()
    .eq('th.property_id', optionalId(q.property_id, 'property_id'))
    .eq('th.agency_id', optionalId(q.agency_id, 'agency_id'))
    .eq('th.tenant_id', optionalId(q.tenant_id, 'tenant_id'))
    .eq('th.lease_id', optionalId(q.lease_id, 'lease_id'))
    .search(['th.title', 'p.nickname', 't.full_name', 'a.name'], q.q);
  if (q.type) {
    if (!(THREAD_TYPES as readonly string[]).includes(q.type)) throw new ApiError(400, 'Invalid type');
    where.eq('th.type', q.type);
  }
  if (q.status) {
    if (!(THREAD_STATUSES as readonly string[]).includes(q.status)) throw new ApiError(400, 'Invalid status');
    where.eq('th.status', q.status);
  }
  const limit = Math.min(Math.max(Number(q.limit) || 200, 1), 500);
  const { results } = await c.env.DB.prepare(`${THREAD_SELECT}${where} ORDER BY th.updated_at DESC, th.id DESC LIMIT ?`)
    .bind(...where.params, limit)
    .all<Row>();
  return c.json(results);
});

threads.get('/:id', async (c) => {
  const row = await getThread(c.env.DB, parseId(c.req.param('id')));
  return row ? c.json(row) : notFound('Thread');
});

threads.post('/', async (c) => {
  const body = (await readJson(c.req)) as Row;
  const data = validate(body, threadCreateSchema);
  const user = c.get('user');
  const id = await insertRow(c.env.DB, 'threads', { ...data, created_by: user.id });
  const thread = (await getThread(c.env.DB, id))!;
  // Optional first message, e.g. { "message": { "body": "...", "direction": "inbound", ... } }
  if (body && typeof body === 'object' && body.message) {
    try {
      await addMessage(c.env.DB, thread, body.message, user.id);
    } catch (err) {
      await c.env.DB.prepare('DELETE FROM threads WHERE id = ?').bind(id).run();
      throw err;
    }
  }
  return c.json(await getThread(c.env.DB, id), 201);
});

threads.patch('/:id', async (c) => {
  const id = parseId(c.req.param('id'));
  const data = validate(await readJson(c.req), threadUpdateSchema, { partial: true });
  if (!(await updateRow(c.env.DB, 'threads', id, data))) notFound('Thread');
  return c.json(await getThread(c.env.DB, id));
});

threads.delete('/:id', async (c) => {
  const res = await c.env.DB.prepare('DELETE FROM threads WHERE id = ?').bind(parseId(c.req.param('id'))).run();
  if (!res.meta.changes) notFound('Thread');
  return c.json({ ok: true });
});

threads.get('/:id/messages', async (c) => {
  const id = parseId(c.req.param('id'));
  if (!(await c.env.DB.prepare('SELECT 1 FROM threads WHERE id = ?').bind(id).first())) notFound('Thread');
  const { results } = await c.env.DB.prepare(`${MESSAGE_SELECT} WHERE m.thread_id = ? ORDER BY m.occurred_at ASC, m.id ASC`)
    .bind(id)
    .all<Row>();
  return c.json(results);
});

threads.post('/:id/messages', async (c) => {
  const id = parseId(c.req.param('id'));
  const thread = await c.env.DB.prepare('SELECT * FROM threads WHERE id = ?').bind(id).first<Row>();
  if (!thread) notFound('Thread');
  const msg = await addMessage(c.env.DB, thread!, await readJson(c.req), c.get('user').id);
  return c.json(msg, 201);
});

export default threads;
