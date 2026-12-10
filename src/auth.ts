import type { Context, MiddlewareHandler } from 'hono';
import type { AppEnv, Env, User } from './types';

/**
 * Authentication:
 *  - Production: Cloudflare Access sits in front of the app and injects
 *    `Cf-Access-Jwt-Assertion` + `Cf-Access-Authenticated-User-Email`.
 *    When CF_ACCESS_AUD and CF_ACCESS_TEAM_DOMAIN are set, the JWT is verified
 *    (signature, audience, issuer, expiry) and the email is taken from it.
 *  - Local dev: with no Access header, fall back to DEV_USER_EMAIL (.dev.vars).
 *  - If neither JWT verification nor DEV_USER_EMAIL is configured, every request is refused.
 * Users are auto-provisioned on first request; the very first user becomes admin.
 */
export const authMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  // Fail closed: without JWT verification the email header could be forged by anyone who
  // reaches the Worker outside Access, so unverified mode is only allowed for local dev.
  const verifying = !!(c.env.CF_ACCESS_AUD && normalizeTeamDomain(c.env.CF_ACCESS_TEAM_DOMAIN));
  if (!verifying && !devEmail(c.env)) {
    console.error('Auth misconfigured: set CF_ACCESS_AUD and CF_ACCESS_TEAM_DOMAIN (or DEV_USER_EMAIL for local dev).');
    return c.json({ error: 'Server authentication is not configured' }, 500);
  }
  const email = await resolveEmail(c);
  if (!email) return c.json({ error: 'Unauthorized' }, 401);
  c.set('user', await getOrCreateUser(c.env.DB, email));
  await next();
};

async function resolveEmail(c: Context<AppEnv>): Promise<string | null> {
  const env = c.env;
  const jwt = c.req.header('Cf-Access-Jwt-Assertion');
  const headerEmail = c.req.header('Cf-Access-Authenticated-User-Email');
  const teamDomain = normalizeTeamDomain(env.CF_ACCESS_TEAM_DOMAIN);
  const verify = !!(env.CF_ACCESS_AUD && teamDomain);

  if (verify) {
    if (jwt) {
      const payload = await verifyAccessJwt(jwt, env.CF_ACCESS_AUD!, teamDomain!);
      const email = typeof payload?.email === 'string' ? payload.email : null;
      return email ? email.toLowerCase() : null;
    }
    // No JWT: only acceptable for local development.
    return devEmail(env);
  }

  // Unverified mode: only reached when DEV_USER_EMAIL is set (local dev), see authMiddleware.
  if (headerEmail) return headerEmail.trim().toLowerCase();
  return devEmail(env);
}

function devEmail(env: Env): string | null {
  const e = env.DEV_USER_EMAIL?.trim().toLowerCase();
  return e || null;
}

function normalizeTeamDomain(d?: string): string | null {
  const v = d?.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  return v || null;
}

async function getOrCreateUser(db: D1Database, email: string): Promise<User> {
  const existing = await db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first<User>();
  if (existing) return existing;
  const name = email
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join(' ');
  await db
    .prepare(
      `INSERT INTO users (email, name, role)
       VALUES (?, ?, CASE WHEN (SELECT COUNT(*) FROM users) = 0 THEN 'admin' ELSE 'member' END)
       ON CONFLICT(email) DO NOTHING`,
    )
    .bind(email, name || email)
    .run();
  return (await db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first<User>())!;
}

// ---------------------------------------------------------------------------
// Cloudflare Access JWT verification (RS256 via WebCrypto, JWKS cached per isolate)
// ---------------------------------------------------------------------------

interface JwtPayload {
  aud?: string | string[];
  iss?: string;
  exp?: number;
  nbf?: number;
  email?: unknown;
}

let jwksCache: { url: string; keys: Map<string, CryptoKey>; fetchedAt: number } | null = null;

async function loadJwks(url: string): Promise<Map<string, CryptoKey>> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch Access certs: ${res.status}`);
  const body = (await res.json()) as { keys?: (JsonWebKey & { kid?: string })[] };
  const keys = new Map<string, CryptoKey>();
  for (const jwk of body.keys ?? []) {
    if (!jwk.kid || jwk.kty !== 'RSA') continue;
    const key = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    keys.set(jwk.kid, key);
  }
  jwksCache = { url, keys, fetchedAt: Date.now() };
  return keys;
}

async function getSigningKey(teamDomain: string, kid: string): Promise<CryptoKey | undefined> {
  const url = `https://${teamDomain}/cdn-cgi/access/certs`;
  const age = jwksCache ? Date.now() - jwksCache.fetchedAt : Infinity;
  if (!jwksCache || jwksCache.url !== url || age > 60 * 60 * 1000) {
    return (await loadJwks(url)).get(kid);
  }
  const key = jwksCache.keys.get(kid);
  // Unknown kid: keys may have rotated. Refetch at most once per minute.
  if (!key && age > 60 * 1000) return (await loadJwks(url)).get(kid);
  return key;
}

function b64urlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function verifyAccessJwt(token: string, aud: string, teamDomain: string): Promise<JwtPayload | null> {
  try {
    const [h, p, s] = token.split('.');
    if (!h || !p || !s) return null;
    const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(h))) as { alg?: string; kid?: string };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const key = await getSigningKey(teamDomain, header.kid);
    if (!key) return null;

    const ok = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      b64urlToBytes(s),
      new TextEncoder().encode(`${h}.${p}`),
    );
    if (!ok) return null;

    const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(p))) as JwtPayload;
    const now = Math.floor(Date.now() / 1000);
    const skew = 60;
    if (typeof payload.exp !== 'number' || payload.exp + skew < now) return null;
    if (typeof payload.nbf === 'number' && payload.nbf - skew > now) return null;
    const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!auds.includes(aud)) return null;
    if (payload.iss !== `https://${teamDomain}`) return null;
    return payload;
  } catch (err) {
    console.warn('Access JWT verification failed', err);
    return null;
  }
}
