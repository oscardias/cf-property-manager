import { Hono } from 'hono';
import { insertRow, Where } from '../lib/db';
import { ApiError, notFound } from '../lib/errors';
import { optionalId, parseId, validate, type Row } from '../lib/validate';
import { DOCUMENT_CATEGORIES, type AppEnv } from '../types';

/** Max upload size. Workers Free plan accepts request bodies up to 100 MB. */
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  heic: 'image/heic',
  txt: 'text/plain',
  csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

/** Types that are safe to render in the browser (no script execution). Keep in sync with the frontend. */
const INLINE_SAFE_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'text/plain',
]);

export const DOCUMENT_SELECT = `SELECT d.*,
    p.nickname AS property_nickname,
    t.full_name AS tenant_name,
    u.name AS uploaded_by_name,
    u.email AS uploaded_by_email
  FROM documents d
  JOIN properties p ON p.id = d.property_id
  LEFT JOIN tenants t ON t.id = d.tenant_id
  LEFT JOIN users u ON u.id = d.uploaded_by`;

const uploadSchema = {
  property_id: { type: 'id', required: true },
  lease_id: { type: 'id' },
  tenant_id: { type: 'id' },
  category: { type: 'enum', values: DOCUMENT_CATEGORIES, default: 'other' },
} as const;

function sanitizeFileName(name: string): string {
  const cleaned = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w.\- ]+/g, '_')
    .trim()
    .slice(-150);
  return cleaned || 'file';
}

function contentDisposition(type: 'attachment' | 'inline', fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

const documents = new Hono<AppEnv>();

documents.get('/', async (c) => {
  const q = c.req.query();
  const where = new Where()
    .eq('d.property_id', optionalId(q.property_id, 'property_id'))
    .eq('d.lease_id', optionalId(q.lease_id, 'lease_id'))
    .eq('d.tenant_id', optionalId(q.tenant_id, 'tenant_id'))
    .search(['d.file_name'], q.q);
  if (q.category) {
    if (!(DOCUMENT_CATEGORIES as readonly string[]).includes(q.category)) throw new ApiError(400, 'Invalid category');
    where.eq('d.category', q.category);
  }
  const { results } = await c.env.DB.prepare(`${DOCUMENT_SELECT}${where} ORDER BY d.created_at DESC, d.id DESC`)
    .bind(...where.params)
    .all<Row>();
  return c.json(results);
});

documents.get('/:id', async (c) => {
  const row = await c.env.DB.prepare(`${DOCUMENT_SELECT} WHERE d.id = ?`).bind(parseId(c.req.param('id'))).first();
  return row ? c.json(row) : notFound('Document');
});

documents.post('/', async (c) => {
  const declared = Number(c.req.header('Content-Length') ?? 0);
  if (declared > MAX_UPLOAD_BYTES + 1024 * 1024) throw new ApiError(413, 'File is too large (max 50 MB)');

  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    throw new ApiError(400, 'Expected multipart/form-data');
  }
  const file = form.get('file');
  if (!file || typeof file === 'string') throw new ApiError(400, 'file is required');
  if (file.size === 0) throw new ApiError(400, 'File is empty');
  if (file.size > MAX_UPLOAD_BYTES) throw new ApiError(413, 'File is too large (max 50 MB)');

  const meta = validate(
    {
      property_id: form.get('property_id') ?? undefined,
      lease_id: form.get('lease_id') ?? undefined,
      tenant_id: form.get('tenant_id') ?? undefined,
      category: form.get('category') ?? undefined,
    },
    uploadSchema,
  );

  const db = c.env.DB;
  if (!(await db.prepare('SELECT 1 FROM properties WHERE id = ?').bind(meta.property_id).first())) {
    throw new ApiError(400, 'Property not found');
  }
  if (meta.lease_id) {
    const lease = await db.prepare('SELECT property_id FROM leases WHERE id = ?').bind(meta.lease_id).first<{ property_id: number }>();
    if (!lease) throw new ApiError(400, 'Lease not found');
    if (lease.property_id !== meta.property_id) throw new ApiError(400, 'Lease does not belong to this property');
  }
  if (meta.tenant_id && !(await db.prepare('SELECT 1 FROM tenants WHERE id = ?').bind(meta.tenant_id).first())) {
    throw new ApiError(400, 'Tenant not found');
  }

  const fileName = (file.name || 'file').slice(0, 255);
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  const mimeType = file.type || MIME_BY_EXT[ext] || 'application/octet-stream';
  const r2Key = `properties/${meta.property_id}/${crypto.randomUUID()}/${sanitizeFileName(fileName)}`;

  await c.env.BUCKET.put(r2Key, file, {
    httpMetadata: { contentType: mimeType },
    customMetadata: { originalName: encodeURIComponent(fileName), uploadedBy: c.get('user').email },
  });

  try {
    const id = await insertRow(db, 'documents', {
      ...meta,
      file_name: fileName,
      mime_type: mimeType,
      size_bytes: file.size,
      r2_key: r2Key,
      uploaded_by: c.get('user').id,
    });
    const row = await db.prepare(`${DOCUMENT_SELECT} WHERE d.id = ?`).bind(id).first();
    return c.json(row, 201);
  } catch (err) {
    await c.env.BUCKET.delete(r2Key); // don't leave orphaned objects
    throw err;
  }
});

documents.get('/:id/download', async (c) => {
  const doc = await c.env.DB.prepare('SELECT * FROM documents WHERE id = ?')
    .bind(parseId(c.req.param('id')))
    .first<{ file_name: string; mime_type: string; r2_key: string }>();
  if (!doc) notFound('Document');
  const obj = await c.env.BUCKET.get(doc!.r2_key);
  if (!obj) throw new ApiError(404, 'File is missing from storage');

  // The stored MIME type comes from the uploader, so only render known-safe types inline.
  // Anything else (HTML, SVG, …) is forced to download so it can't run script on our origin.
  const mimeType = doc!.mime_type || 'application/octet-stream';
  const inline = c.req.query('inline') === '1' && INLINE_SAFE_TYPES.has(mimeType);
  const headers = new Headers();
  headers.set('Content-Type', mimeType);
  headers.set('Content-Length', String(obj.size));
  headers.set('Content-Disposition', contentDisposition(inline ? 'inline' : 'attachment', doc!.file_name));
  headers.set('Cache-Control', 'private, max-age=0, must-revalidate');
  headers.set('X-Content-Type-Options', 'nosniff');
  // Defense in depth. Skipped for PDFs because Chrome's PDF viewer won't render under a sandbox CSP.
  if (mimeType !== 'application/pdf') headers.set('Content-Security-Policy', 'sandbox');
  headers.set('ETag', obj.httpEtag);
  return new Response(obj.body, { headers });
});

documents.delete('/:id', async (c) => {
  const id = parseId(c.req.param('id'));
  const doc = await c.env.DB.prepare('SELECT r2_key FROM documents WHERE id = ?').bind(id).first<{ r2_key: string }>();
  if (!doc) notFound('Document');
  // Delete the record first: if the R2 delete then fails we leave an unreferenced object,
  // rather than a record pointing at a missing file.
  await c.env.DB.prepare('DELETE FROM documents WHERE id = ?').bind(id).run();
  try {
    await c.env.BUCKET.delete(doc!.r2_key);
  } catch (err) {
    console.error('Failed to delete R2 object', doc!.r2_key, err);
  }
  return c.json({ ok: true });
});

export default documents;
