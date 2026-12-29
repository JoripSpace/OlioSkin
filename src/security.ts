import { previewUser, midnight } from '../cms/extensions/preview-config.ts';
import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { readAdminLocale } from './admin/locale.ts';
import { isAdminRole } from './admin/permissions.ts';
import type { AdminActor, AppEnv, UserActor } from './types.ts';

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const PASSWORD_ITERATIONS = 150_000;

function hex(bytes: ArrayBuffer | Uint8Array) {
  return Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

function unhex(value: string) {
  if (!/^[a-f0-9]+$/i.test(value) || value.length % 2) throw new Error('invalid_hex');
  return Uint8Array.from(value.match(/.{2}/g) ?? [], (pair) => Number.parseInt(pair, 16));
}

export function randomHex(bytes = 32) {
  return hex(crypto.getRandomValues(new Uint8Array(bytes)));
}

export function randomPublicCode() {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const raw = Array.from(bytes, (value) => alphabet[value % alphabet.length]).join('');
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8)}`;
}

export async function hashPassword(password: string, saltHex = randomHex(16)) {
  const derived = await pbkdf2Async(sha256, encoder.encode(password), unhex(saltHex), {
    c: PASSWORD_ITERATIONS,
    dkLen: 32,
    asyncTick: 8,
  });
  return { salt: saltHex, hash: hex(derived) };
}

export async function verifyPassword(password: string, salt: string, expected: string) {
  const actual = (await hashPassword(password, salt)).hash;
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) {
    difference |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return difference === 0;
}

async function hmac(value: string, secret: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}

export function hashOpaqueToken(value: string, secret: string) {
  return hmac(value, secret);
}

async function encryptionKey(secret: string) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(secret));
  return crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function encryptJson(value: unknown, secret: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await encryptionKey(secret),
    encoder.encode(JSON.stringify(value)),
  );
  return `${hex(iv)}.${hex(encrypted)}`;
}

export async function decryptJson<T>(value: string, secret: string): Promise<T> {
  const [iv, encrypted] = value.split('.');
  if (!iv || !encrypted) throw new Error('invalid_ciphertext');
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: unhex(iv) },
    await encryptionKey(secret),
    unhex(encrypted),
  );
  return JSON.parse(decoder.decode(plain)) as T;
}

function sessionCookieName(url: string) {
  const hostname = new URL(url).hostname;
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
    ? 'admin_session'
    : '__Host-admin_session';
}

function userSessionCookieName(url: string) {
  const hostname = new URL(url).hostname;
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
    ? 'user_session'
    : '__Host-user_session';
}

export function isSameOrigin(c: Context<AppEnv>) {
  return c.req.header('Origin') === new URL(c.req.url).origin;
}

export async function readAdminSession(c: Context<AppEnv>, settingKeys: readonly string[] = []) {
  if (!c.env?.DB) return null;
  const token = getCookie(c, sessionCookieName(c.req.url));
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const sessionHash = await hmac(token, c.env.SESSION_HASH_SALT);
  // Only the admin middleware requests these small, allowlisted settings.
  // Keep them on this request, separate from the authenticated actor.
  const settingsColumn = settingKeys.length
    ? `,(SELECT json_group_object(setting_key,setting_value) FROM site_settings WHERE setting_key IN (${settingKeys.map(() => '?').join(',')})) admin_settings`
    : '';
  const session = await c.env.DB.prepare(
    `SELECT s.session_hash,a.username,a.role,a.setup_completed,a.interface_locale${settingsColumn}
     FROM admin_sessions s
     JOIN admin_accounts a ON a.username=s.admin_username
     WHERE s.session_hash=? AND s.expires_at>? AND a.status='active'`,
  )
    .bind(...settingKeys, sessionHash, Date.now())
    .first<{ session_hash: string; username: string; role: string; setup_completed: number; interface_locale: string | null; admin_settings?: string }>();
  if (!session || !isAdminRole(session.role)) return null;
  if (settingKeys.length) {
    c.set('adminSettings', JSON.parse(session.admin_settings ?? '{}'));
    c.set('adminLocale', readAdminLocale(c, session.interface_locale));
  }
  return {
    username: session.username,
    role: session.role,
    sessionHash: session.session_hash,
    setupCompleted: Number(session.setup_completed),
  } satisfies AdminActor;
}

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!['GET', 'HEAD'].includes(c.req.method) && !isSameOrigin(c)) {
    return c.json({ error: 'invalid_origin' }, 403);
  }
  const actor = c.get('adminActor') || await readAdminSession(c);
  if (!actor) return c.json({ error: 'login_required' }, 401);
  c.set('adminSessionHash', actor.sessionHash);
  c.set('adminActor', actor);
  await next();
};

export async function issueAdminSession(c: Context<AppEnv>, username: string, passwordHash?: string) {
  const token = randomHex(32);
  const sessionHash = await hmac(token, c.env.SESSION_HASH_SALT);
  const now = Date.now();
  const maxAge = username === previewUser ? Math.floor((midnight(now) + 86400000 - now) / 1000) : 60 * 60 * 8;
  const insert = 'INSERT INTO admin_sessions(session_hash,expires_at,created_at,admin_username)';
  const values = [sessionHash, now + maxAge * 1000, now, username] as const;
  const result = await (passwordHash === undefined
    ? c.env.DB.prepare(`${insert} VALUES(?,?,?,?)`).bind(...values)
    : c.env.DB.prepare(`${insert} SELECT ?,?,?,? FROM admin_accounts WHERE username=? AND password_hash=? AND status='active'`)
      .bind(...values, username, passwordHash)).run();
  if (!result.meta.changes) return false;
  setCookie(c, sessionCookieName(c.req.url), token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/',
    maxAge,
  });
  return true;
}

export async function clearAdminSession(c: Context<AppEnv>) {
  const token = getCookie(c, sessionCookieName(c.req.url));
  if (token && /^[a-f0-9]{64}$/.test(token)) {
    await c.env.DB.prepare('DELETE FROM admin_sessions WHERE session_hash=?')
      .bind(await hmac(token, c.env.SESSION_HASH_SALT))
      .run();
  }
  deleteCookie(c, sessionCookieName(c.req.url), {
    path: '/',
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
  });
}

export function readUserSession(c: Context<AppEnv>) {
  const existing = c.get('userSession');
  if (existing) return existing;
  const session = loadUserSession(c);
  c.set('userSession', session);
  return session;
}

async function loadUserSession(c: Context<AppEnv>) {
  const token = getCookie(c, userSessionCookieName(c.req.url));
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const sessionHash = await hmac(token, c.env.SESSION_HASH_SALT);
  const session = await c.env.DB.prepare(
    `SELECT s.session_hash,s.last_used_at,u.id,u.email,u.name
     FROM user_sessions s
     JOIN users u ON u.id=s.user_id
     WHERE s.session_hash=? AND s.expires_at>? AND u.status='active'`,
  ).bind(sessionHash, Date.now()).first<{
    session_hash: string;
    last_used_at: number;
    id: string;
    email: string;
    name: string;
  }>();
  if (!session) return null;
  const now = Date.now();
  const threshold = now - 5 * 60_000;
  if (session.last_used_at < threshold) {
    await c.env.DB.prepare(
      'UPDATE user_sessions SET last_used_at=? WHERE session_hash=? AND last_used_at<?',
    ).bind(now, session.session_hash, threshold).run();
  }
  return {
    id: session.id,
    email: session.email,
    name: session.name,
    sessionHash: session.session_hash,
  } satisfies UserActor;
}

export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!['GET', 'HEAD'].includes(c.req.method) && !isSameOrigin(c)) {
    return c.json({ error: 'invalid_origin' }, 403);
  }
  const actor = await readUserSession(c);
  if (!actor) return c.json({ error: 'login_required' }, 401);
  c.set('userActor', actor);
  await next();
};

export async function issueUserSession(
  c: Context<AppEnv>,
  userId: string,
  credentials?: { email: string; passwordHash: string },
) {
  const token = randomHex(32);
  const sessionHash = await hmac(token, c.env.SESSION_HASH_SALT);
  const now = Date.now();
  const maxAge = 60 * 60 * 24 * 30;
  const sessionValues = [sessionHash, userId, now + maxAge * 1000, now, now] as const;
  const insert = 'INSERT INTO user_sessions(session_hash,user_id,expires_at,last_used_at,created_at)';
  const result = await (credentials
    ? c.env.DB.prepare(`${insert}
      SELECT ?,?,?,?,? FROM users WHERE id=? AND email=? AND password_hash=? AND status='active' AND email_verified_at IS NOT NULL`)
      .bind(...sessionValues, userId, credentials.email, credentials.passwordHash)
    : c.env.DB.prepare(`${insert} VALUES(?,?,?,?,?)`).bind(...sessionValues)).run();
  if (result.meta.changes === 0) return false;
  setCookie(c, userSessionCookieName(c.req.url), token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/',
    maxAge,
  });
  return true;
}

export async function clearUserSession(c: Context<AppEnv>) {
  c.set('userSession', Promise.resolve(null));
  const token = getCookie(c, userSessionCookieName(c.req.url));
  if (token && /^[a-f0-9]{64}$/.test(token)) {
    await c.env.DB.prepare('DELETE FROM user_sessions WHERE session_hash=?')
      .bind(await hmac(token, c.env.SESSION_HASH_SALT)).run();
  }
  deleteCookie(c, userSessionCookieName(c.req.url), {
    path: '/',
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
  });
}

export async function rateLimitKey(c: Context<AppEnv>, action: string) {
  const ip = (c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'unknown')
    .split(',')[0]
    .trim();
  return `${action}:${await hmac(ip, c.env.SESSION_HASH_SALT)}`;
}

export async function consumeRateLimit(
  db: D1Database,
  key: string,
  limit: number,
  windowMs: number,
) {
  const now = Date.now();
  const threshold = now - windowMs;
  const row = await db
    .prepare(
      `INSERT INTO request_limits(rate_key,window_start,request_count) VALUES(?,?,1)
       ON CONFLICT(rate_key) DO UPDATE SET
         request_count=CASE WHEN window_start<? THEN 1 ELSE request_count+1 END,
         window_start=CASE WHEN window_start<? THEN excluded.window_start ELSE window_start END
       RETURNING request_count`,
    )
    .bind(key, now, threshold, threshold)
    .first<{ request_count: number }>();
  return (row?.request_count ?? limit + 1) <= limit;
}
