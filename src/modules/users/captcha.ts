import type { Context, Hono } from 'hono';
import { html } from 'hono/html';
import { deriveKey } from 'altcha-lib/algorithms/web/pbkdf2';
import { create as createAltcha, deriveHmacKeySecret, randomInt } from 'altcha-lib/frameworks/hono';
import { consumeRateLimit, hashOpaqueToken, rateLimitKey } from '../../security.ts';
import type { AppEnv } from '../../types.ts';
import { adminCaptchaChallengePath, memberCaptchaChallengePath, accountCaptchaSettings, accountCaptchaStrengths, captchaEnabled, captchaSettingsKeys, type CaptchaScope } from './captcha-settings.ts';
const altchaChallengeLifetimeMs = 10 * 60_000;
// The integrity-pinned widget injects this stylesheet into the document.
export const accountCaptchaStyleHash = 'sha256-ZgqGuQlekW98cv0XQjYUGCLTvc3q5MkU+2SkqlFGoTM=';
const altchaWidgetScript = 'https://cdn.jsdelivr.net/npm/altcha@3.5.0/dist/main/altcha.i18n.min.js';
const altchaWidgetIntegrity = 'sha512-7zrfZa3QxZCkmkCco+jZyerYRt6aVL6ihaI55c8F0NxQsRUinPmcXINjAsvKrIvPf9CgUoRsOC19GuHQiU9Ogw==';
const accountCaptchaStyleHref = '/assets/altcha.css';
const accountCaptchaStyles = `
.account-captcha{min-width:0}
.account-captcha altcha-widget{display:block;width:100%;--altcha-max-width:100%;--altcha-border-radius:8px;--altcha-border-color:#ccd9d5;--altcha-color-base:#f6faf8;--altcha-color-base-content:#203c4b;--altcha-color-success:#21714f;--altcha-checkbox-size:20px;--altcha-padding:12px 14px}
.account-captcha .altcha-main>div:first-child{align-items:center}
.account-captcha .altcha-checkbox input[type=checkbox]{appearance:none;width:var(--altcha-checkbox-size);height:var(--altcha-checkbox-size);min-height:0;max-width:none;margin:0;padding:0;background:var(--altcha-input-background-color);border:var(--altcha-checkbox-border-width,2px) solid var(--altcha-checkbox-border-color);border-radius:var(--altcha-checkbox-border-radius);box-shadow:none}
.account-captcha .altcha-checkbox input[type=checkbox]:checked{background:var(--altcha-color-success);border-color:var(--altcha-color-success)}
.account-captcha .altcha-footer{display:none}
`;

export function registerAccountCaptchaStyle(app: Hono<AppEnv>) {
  app.get(accountCaptchaStyleHref, c => {
    c.header('Content-Type', 'text/css; charset=utf-8');
    c.header('Cache-Control', 'no-cache');
    return c.body(accountCaptchaStyles);
  });
}


export async function createAccountCaptcha(env: AppEnv['Bindings'], settings: Record<string, string>, scope: CaptchaScope) {
  const baseSecret = env.ALTCHA_SECRET?.trim();
  if (!baseSecret) return null;
  const secret = scope === 'admin_login' || scope === 'order' ? baseSecret + ':' + scope : baseSecret;
  const storeKey = async (challengeId: string) => `altcha:${await hashOpaqueToken(challengeId, env.SESSION_HASH_SALT)}`;
  return createAltcha({
    hmacSignatureSecret: secret,
    hmacKeySignatureSecret: await deriveHmacKeySecret(secret),
    createChallengeParameters: () => ({
      algorithm: 'PBKDF2/SHA-256',
      cost: accountCaptchaStrengths[accountCaptchaSettings(settings).strength].cost,
      counter: randomInt(1_000, 100),
      expiresAt: new Date(Date.now() + altchaChallengeLifetimeMs),
    }),
    deriveKey,
    store: {
      get: async (challengeId) => {
        const row = await env.DB.prepare(
          'SELECT request_count FROM request_limits WHERE rate_key=? AND window_start>? AND request_count>0',
        ).bind(await storeKey(challengeId), Date.now() - altchaChallengeLifetimeMs)
          .first<{ request_count: number }>();
        return Boolean(row);
      },
      set: async (challengeId, used) => {
        if (used) await consumeRateLimit(env.DB, await storeKey(challengeId), 1, altchaChallengeLifetimeMs);
      },
      setIfAbsent: async (challengeId, used) => {
        if (!used) return false;
        const now = Date.now();
        const result = await env.DB.prepare(
          `INSERT INTO request_limits(rate_key,window_start,request_count) VALUES(?,?,1)
           ON CONFLICT(rate_key) DO UPDATE SET window_start=excluded.window_start,request_count=1
           WHERE window_start<? RETURNING request_count`,
        ).bind(await storeKey(challengeId), now, now - altchaChallengeLifetimeMs).first();
        return Boolean(result);
      },
    },
  });
}

export async function verifyAccountCaptcha(c: Context<AppEnv>, captcha: NonNullable<Awaited<ReturnType<typeof createAccountCaptcha>>>, payload: unknown) {
  if (typeof payload !== 'string' || payload.length > 8192) return false;
  await captcha.middleware<AppEnv, string>({ throwOnFailure: false })(c, async () => {});
  return c.get('altcha')?.verification?.verified === true;
}

export function accountCaptchaWidget(settings: Record<string, string>, scope: CaptchaScope, language = 'ko') {
  if (!captchaEnabled(settings, scope)) return html``;
  const mode = scope === 'admin_login' || scope === 'member_login' ? 'off' : accountCaptchaSettings(settings).mode;
  // Keep authentication on the original host even when browsers cached an older redirect.
  const challengeUrl = scope === 'admin_login' || scope === 'order'
    ? adminCaptchaChallengePath + '?scope=' + scope + '&v=2'
    : memberCaptchaChallengePath + '?scope=' + scope;
  return html`<link rel="stylesheet" href="${accountCaptchaStyleHref}"/><script type="module" src="${altchaWidgetScript}" integrity="${altchaWidgetIntegrity}" crossorigin="anonymous"></script>
    <div class="account-captcha${scope === 'admin_login' ? ' admin-auth-captcha' : ''}"><altcha-widget challenge="${challengeUrl}" language="${language}" type="checkbox" auto="${mode}"></altcha-widget></div>`;
}

export async function readCaptchaSettings(db: D1Database) {
  const { results } = await db.prepare(`SELECT setting_key,setting_value FROM site_settings WHERE setting_key IN (${captchaSettingsKeys.map(() => '?').join(',')})`)
    .bind(...captchaSettingsKeys).all<{setting_key:string;setting_value:string}>();
  return Object.fromEntries(results.map(row => [row.setting_key, row.setting_value]));
}

export async function captchaChallenge(c: Context<AppEnv>, settings: Record<string,string>, scope: CaptchaScope) {
  c.header('Cache-Control', 'no-store');
  const captcha = await createAccountCaptcha(c.env, settings, scope);
  if (!captcha) return c.json({ error: 'captcha_unavailable' }, 503);
  if (!captchaEnabled(settings, scope, true)) return c.notFound();
  if (!(await consumeRateLimit(c.env.DB, await rateLimitKey(c, 'altcha-challenge-' + scope), 30, 15 * 60_000))) {
    return c.json({ error: 'rate_limited' }, 429);
  }
  return captcha.challengeHandler(c);
}
