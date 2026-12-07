import type { Row } from './validate';

export const nowIso = () => new Date().toISOString();

/** Inserts a row whose keys come from a validated schema. Returns the new id. */
export async function insertRow(db: D1Database, table: string, data: Row): Promise<number> {
  const keys = Object.keys(data);
  const sql = keys.length
    ? `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')}) RETURNING id`
    : `INSERT INTO ${table} DEFAULT VALUES RETURNING id`;
  const row = await db
    .prepare(sql)
    .bind(...keys.map((k) => data[k]))
    .first<{ id: number }>();
  return row!.id;
}

/** Updates a row (keys from a validated schema). Returns false when no row matched. */
export async function updateRow(
  db: D1Database,
  table: string,
  id: number,
  data: Row,
  { touch = true } = {},
): Promise<boolean> {
  const sets = Object.keys(data).map((k) => `${k} = ?`);
  const values = Object.values(data);
  if (touch) {
    sets.push('updated_at = ?');
    values.push(nowIso());
  }
  if (!sets.length) {
    return !!(await db.prepare(`SELECT 1 FROM ${table} WHERE id = ?`).bind(id).first());
  }
  const res = await db
    .prepare(`UPDATE ${table} SET ${sets.join(', ')} WHERE id = ?`)
    .bind(...values, id)
    .run();
  return res.meta.changes > 0;
}

/** Small helper to build WHERE clauses with bound parameters. */
export class Where {
  clauses: string[] = [];
  params: unknown[] = [];

  add(clause: string, ...params: unknown[]) {
    this.clauses.push(clause);
    this.params.push(...params);
    return this;
  }

  /** Adds `column = ?` when value is defined. */
  eq(column: string, value: unknown) {
    if (value !== undefined && value !== '') this.add(`${column} = ?`, value);
    return this;
  }

  /** Adds a LIKE search across columns when `q` is non-empty. */
  search(columns: string[], q: string | undefined) {
    const term = q?.trim();
    if (term) {
      const like = `%${term.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
      this.add(`(${columns.map((col) => `${col} LIKE ? ESCAPE '\\'`).join(' OR ')})`, ...columns.map(() => like));
    }
    return this;
  }

  toString() {
    return this.clauses.length ? ` WHERE ${this.clauses.join(' AND ')}` : '';
  }
}
