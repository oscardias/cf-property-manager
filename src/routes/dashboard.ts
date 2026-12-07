import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { LEASE_SELECT } from './leases';
import { THREAD_SELECT } from './threads';

const dashboard = new Hono<AppEnv>();

dashboard.get('/', async (c) => {
  const db = c.env.DB;
  const [props, rent, expiring, renewals, threads] = await db.batch([
    db.prepare(`SELECT COUNT(*) AS total,
        COALESCE(SUM(status = 'rented'), 0) AS rented,
        COALESCE(SUM(status = 'vacant'), 0) AS vacant,
        COALESCE(SUM(status = 'maintenance'), 0) AS maintenance,
        COALESCE(SUM(estimated_value_cents), 0) AS portfolio_value_cents
      FROM properties`),
    db.prepare(`SELECT COUNT(*) AS active_leases, COALESCE(SUM(rent_amount_cents), 0) AS monthly_rent_cents
      FROM leases WHERE status = 'active'`),
    db.prepare(`SELECT
        COALESCE(SUM(end_date >= date('now') AND end_date <= date('now', '+60 days')), 0) AS within_60_days,
        COALESCE(SUM(end_date < date('now')), 0) AS overdue
      FROM leases WHERE status = 'active' AND end_date IS NOT NULL`),
    // Upcoming renewals: active leases ending within 180 days (or already past their end date).
    db.prepare(`${LEASE_SELECT}
      WHERE l.status = 'active' AND l.end_date IS NOT NULL AND l.end_date <= date('now', '+180 days')
      ORDER BY l.end_date ASC LIMIT 20`),
    db.prepare(`${THREAD_SELECT} ORDER BY th.updated_at DESC LIMIT 6`),
  ]);

  const p = props.results[0] as Record<string, number>;
  const r = rent.results[0] as Record<string, number>;
  const e = expiring.results[0] as Record<string, number>;

  return c.json({
    total_properties: p.total,
    rented_count: p.rented,
    vacant_count: p.vacant,
    maintenance_count: p.maintenance,
    total_estimated_value_cents: p.portfolio_value_cents,
    active_leases_count: r.active_leases,
    total_monthly_rent_cents: r.monthly_rent_cents,
    expiring_within_60_days: e.within_60_days,
    overdue_leases: e.overdue,
    upcoming_renewals: renewals.results,
    recent_threads: threads.results,
  });
});

export default dashboard;
