import type { ErrorHandler } from 'hono';
import type { AppEnv } from '../types';

export class ApiError extends Error {
  constructor(
    public status: 400 | 401 | 403 | 404 | 409 | 413 | 500,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const notFound = (what = 'Resource'): never => {
  throw new ApiError(404, `${what} not found`);
};

export const errorHandler: ErrorHandler<AppEnv> = (err, c) => {
  if (err instanceof ApiError) {
    return c.json({ error: err.message, details: err.details }, err.status);
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('FOREIGN KEY constraint failed')) {
    return c.req.method === 'DELETE'
      ? c.json({ error: 'This record is still referenced by other records and cannot be deleted.' }, 409)
      : c.json({ error: 'A referenced record does not exist.' }, 400);
  }
  if (msg.includes('UNIQUE constraint failed')) {
    return c.json({ error: 'A record with the same unique value already exists.' }, 409);
  }
  if (msg.includes('CHECK constraint failed')) {
    return c.json({ error: 'One or more values are not allowed.' }, 400);
  }
  console.error('Unhandled error', err);
  return c.json({ error: 'Internal server error' }, 500);
};
