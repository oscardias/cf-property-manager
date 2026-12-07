import { Hono, type Context } from 'hono';
import type { AppEnv } from '../types';
import { insertRow, updateRow, Where } from './db';
import { ApiError, notFound } from './errors';
import { parseId, readJson, validate, type Row, type Schema } from './validate';

export interface CrudConfig {
  table: string;
  /** Human label used in error messages. */
  label: string;
  schema: Schema;
  /** SELECT ... FROM <table> <alias> [JOIN ...] — without WHERE/ORDER BY. */
  selectSql: string;
  /** Qualified id column, e.g. "a.id". */
  idColumn: string;
  orderBy: string;
  searchColumns: string[];
  /** Adds resource-specific filters from query params. */
  filters?: (where: Where, query: Record<string, string>) => void;
  /** Cross-field validation, given the merged record (existing + changes). */
  check?: (record: Row, c: Context<AppEnv>) => void | Promise<void>;
  /** Queries returning a count of records that block deletion. */
  dependents?: { sql: string; label: string }[];
  afterWrite?: (record: Row, c: Context<AppEnv>) => Promise<void>;
}

/** Builds list/get/create/update/delete routes for a simple resource. */
export function crudRouter(cfg: CrudConfig) {
  const r = new Hono<AppEnv>();

  const fetchOne = (db: D1Database, id: number) =>
    db.prepare(`${cfg.selectSql} WHERE ${cfg.idColumn} = ?`).bind(id).first<Row>();

  r.get('/', async (c) => {
    const query = c.req.query();
    const where = new Where().search(cfg.searchColumns, query.q);
    cfg.filters?.(where, query);
    const { results } = await c.env.DB.prepare(`${cfg.selectSql}${where} ORDER BY ${cfg.orderBy}`)
      .bind(...where.params)
      .all<Row>();
    return c.json(results);
  });

  r.get('/:id', async (c) => {
    const row = await fetchOne(c.env.DB, parseId(c.req.param('id')));
    return row ? c.json(row) : notFound(cfg.label);
  });

  r.post('/', async (c) => {
    const data = validate(await readJson(c.req), cfg.schema);
    await cfg.check?.(data, c);
    const id = await insertRow(c.env.DB, cfg.table, data);
    const row = (await fetchOne(c.env.DB, id))!;
    await cfg.afterWrite?.(row, c);
    return c.json(row, 201);
  });

  const update = async (c: Context<AppEnv>) => {
    const id = parseId(c.req.param('id'));
    const existing = await c.env.DB.prepare(`SELECT * FROM ${cfg.table} WHERE id = ?`).bind(id).first<Row>();
    if (!existing) notFound(cfg.label);
    const data = validate(await readJson(c.req), cfg.schema, { partial: c.req.method === 'PATCH' });
    await cfg.check?.({ ...existing, ...data }, c);
    await updateRow(c.env.DB, cfg.table, id, data);
    const row = (await fetchOne(c.env.DB, id))!;
    await cfg.afterWrite?.(row, c);
    return c.json(row);
  };
  r.patch('/:id', update);
  r.put('/:id', update);

  r.delete('/:id', async (c) => {
    const id = parseId(c.req.param('id'));
    const blockers: string[] = [];
    for (const dep of cfg.dependents ?? []) {
      const row = await c.env.DB.prepare(dep.sql).bind(id).first<{ n: number }>();
      if (row && row.n > 0) blockers.push(`${row.n} ${dep.label}`);
    }
    if (blockers.length) {
      throw new ApiError(409, `Cannot delete this ${cfg.label.toLowerCase()}: it still has ${blockers.join(' and ')}.`);
    }
    const res = await c.env.DB.prepare(`DELETE FROM ${cfg.table} WHERE id = ?`).bind(id).run();
    if (!res.meta.changes) notFound(cfg.label);
    return c.json({ ok: true });
  });

  return r;
}
