import { Hono } from 'hono';
import { authMiddleware } from './auth';
import { errorHandler } from './lib/errors';
import agencies from './routes/agencies';
import config from './routes/config';
import dashboard from './routes/dashboard';
import documents from './routes/documents';
import leases from './routes/leases';
import properties from './routes/properties';
import tenants from './routes/tenants';
import threads from './routes/threads';
import type { AppEnv } from './types';

const api = new Hono<AppEnv>();

api.use('*', async (c, next) => {
  await next();
  c.header('Cache-Control', c.res.headers.get('Cache-Control') ?? 'no-store');
});
api.use('*', authMiddleware);

api.get('/me', (c) => c.json(c.get('user')));
api.route('/config', config);
api.route('/dashboard', dashboard);
api.route('/properties', properties);
api.route('/agencies', agencies);
api.route('/tenants', tenants);
api.route('/leases', leases);
api.route('/documents', documents);
api.route('/threads', threads);
api.all('*', (c) => c.json({ error: 'Not found' }, 404));

const app = new Hono<AppEnv>();
app.onError(errorHandler);
app.route('/api', api);
// Non-API paths are normally served by Workers Static Assets before reaching the Worker;
// this is a fallback in case the Worker is invoked for them.
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
