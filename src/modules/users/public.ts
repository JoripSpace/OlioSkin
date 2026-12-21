import { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH, isValidNewPassword } from '../../lib/password-policy.ts';
import { Hono } from 'hono';
import { html } from 'hono/html';
import { moduleIsEnabled } from '../../admin/modules.ts';
import { outboxStatement, processOutboxBatch } from '../../platform/outbox.ts';
import {
  clearUserSession,
  consumeRateLimit,
  decryptJson,
  encryptJson,
  hashOpaqueToken,
  hashPassword,
  isSameOrigin,
  issueUserSession,
  randomHex,
  rateLimitKey,
  readUserSession,
  verifyPassword,
} from '../../security.ts';
import { layout } from '../../site.ts';
import type { AppEnv } from '../../types.ts';
import { memberCaptchaChallengePath, captchaEnabled, captchaSettingsKeys } from './captcha-settings.ts';
import { accountCaptchaWidget, captchaChallenge, createAccountCaptcha, verifyAccountCaptcha } from './captcha.ts';
import {
  fieldOptions,
  listRegistrationMetaFields,
  rawUserMetaValues,
  unknownUserMetaKeys,
  userMetaWriteStatements,
  type UserMetaField,
} from './meta.ts';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type UserAuthRow = {
  id: string;
  email: string;
  name: string;
  password_salt: string | null;
  password_hash: string | null;
  status: 'active' | 'blocked' | 'withdrawn';
  email_verified_at: number | null;
};

function normalizeEmail(value: unknown) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email.length <= 254 && emailPattern.test(email) ? email : null;
}

function localRequest(c: { req: { url: string } }) {
  const hostname = new URL(c.req.url).hostname;
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

function deliveryAvailable(c: { env: AppEnv['Bindings']; req: { url: string } }) {
  if (c.env.EMAIL_DELIVERY_MODE === 'preview') return localRequest(c);
  return c.env.EMAIL_DELIVERY_MODE === 'webhook'
    && Boolean(c.env.EMAIL_WEBHOOK_URL && c.env.EMAIL_WEBHOOK_TOKEN);
}

type MemberSettings = Record<string, string>;

async function readMemberSettings(db: D1Database): Promise<MemberSettings> {
  const keys = [
    'registration_enabled', 'registration_message', 'registration_email_verification_required',
    ...captchaSettingsKeys,
    'terms_title', 'terms_version', 'terms_content',
    'privacy_title', 'privacy_version', 'privacy_content',
  ];
  const { results } = await db.prepare(
    `SELECT setting_key,setting_value FROM site_settings WHERE setting_key IN (${keys.map(() => '?').join(',')})`,
  ).bind(...keys).all<{ setting_key: string; setting_value: string }>();
  return Object.fromEntries(results.map((row) => [row.setting_key, row.setting_value]));
}

function registrationConfigured(settings: MemberSettings) {
  return settings.registration_enabled === '1'
    && Boolean(settings.terms_version?.trim())
    && Boolean(settings.terms_content?.trim())
    && Boolean(settings.privacy_version?.trim())
    && Boolean(settings.privacy_content?.trim());
}

function emailVerificationRequired(settings: MemberSettings) {
  return settings.registration_email_verification_required !== '0';
}

function registrationAvailable(settings: MemberSettings, c: { env: AppEnv['Bindings']; req: { url: string } }) {
  return registrationConfigured(settings)
    && (!captchaEnabled(settings, 'registration') || Boolean(c.env.ALTCHA_SECRET?.trim()))
    && (!emailVerificationRequired(settings) || deliveryAvailable(c));
}

function accountShell(title: string, content: ReturnType<typeof html>) {
  return layout(title, html`<section class="section account-section"><div class="container"><div class="account-shell">${content}</div></div></section>`);
}

function alert(message: string, kind: 'error' | 'success' = 'error') {
  return html`<p class=${`form-alert ${kind}`} role=${kind === 'error' ? 'alert' : 'status'}>${message}</p>`;
}

function registrationMetaFields(fields: UserMetaField[], values: Record<string, unknown>) {
  return fields.map((field) => {
    const id = `register-meta-${field.field_key}`;
    const value = typeof values[field.field_key] === 'string' ? String(values[field.field_key]) : '';
    const required = field.required_on_registration ? 'required' : '';
    const label = `${field.field_label}${field.required_on_registration ? ' *' : ''}`;
    const control = field.field_type === 'textarea'
      ? html`<textarea id=${id} name=${`meta_${field.field_key}`} maxlength="20000" placeholder=${field.placeholder} ${required}>${value}</textarea>`
      : field.field_type === 'select'
        ? html`<select id=${id} name=${`meta_${field.field_key}`} ${required}><option value="">선택하세요</option>${fieldOptions(field).map((option) => html`<option value=${option}${value === option ? html` selected` : ''}>${option}</option>`)}</select>`
        : html`<input id=${id} name=${`meta_${field.field_key}`} type=${field.field_type} value=${value} maxlength="500" placeholder=${field.placeholder} ${required}/>`;
    return html`<div class=${`field ${field.field_type === 'textarea' ? 'full' : ''}`}><label for=${id}>${label}</label>${control}${field.description ? html`<small>${field.description}</small>` : ''}</div>`;
  });
}

function registerPage(settings: MemberSettings, message = '', previewUrl = '', metaFields: UserMetaField[] = [], metaValues: Record<string, unknown> = {}) {
  const enabled = registrationConfigured(settings);
  const termsTitle = settings.terms_title?.trim() || '이용약관';
  const privacyTitle = settings.privacy_title?.trim() || '개인정보처리방침';
  return accountShell('회원가입', html`<div class="account-heading"><h1>회원가입</h1><p>주문과 수강 내역을 한 곳에서 확인할 수 있습니다.</p></div>${message ? alert(message, previewUrl ? 'success' : 'error') : ''}${settings.registration_message && enabled ? html`<p class="notice">${settings.registration_message}</p>` : ''}${previewUrl ? html`<p class="preview-link"><a class="button" href=${previewUrl}>이메일 인증 계속하기</a></p>` : ''}${enabled && !previewUrl ? html`<form class="panel account-form" method="post" action="/account/register"><div class="field"><label for="register-name">이름</label><input id="register-name" name="name" value="${typeof metaValues.name === 'string' ? metaValues.name : ''}" maxlength="80" autocomplete="name" required/></div><div class="field"><label for="register-email">이메일</label><input id="register-email" name="email" value="${typeof metaValues.email === 'string' ? metaValues.email : ''}" type="email" maxlength="254" autocomplete="email" required/></div><div class="field"><label for="register-password">비밀번호</label><input id="register-password" name="password" type="password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" autocomplete="new-password" required/><small>8자 이상 입력하세요.</small></div><div class="field"><label for="register-confirm">비밀번호 확인</label><input id="register-confirm" name="passwordConfirm" type="password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" autocomplete="new-password" required/></div>${accountCaptchaWidget(settings, 'registration')}${metaFields.length ? html`<div class="field-grid account-meta-fields">${registrationMetaFields(metaFields, metaValues)}</div>` : ''}<div class="registration-consent-row"><label class="checkbox"><input name="terms" type="checkbox" value="yes" required/><span>${termsTitle}에 동의합니다. (필수)</span></label><a class="registration-consent-view" href="/terms" target="_blank" rel="noopener noreferrer" aria-label="${termsTitle} 본문 확인">본문 확인</a></div><div class="registration-consent-row"><label class="checkbox"><input name="privacy" type="checkbox" value="yes" required/><span>${privacyTitle}에 동의합니다. (필수)</span></label><a class="registration-consent-view" href="/privacy" target="_blank" rel="noopener noreferrer" aria-label="${privacyTitle} 본문 확인">본문 확인</a></div><button class="button" type="submit">가입하기</button></form>` : !previewUrl ? html`<div class="panel empty"><strong>현재 회원가입을 받지 않습니다.</strong><p>서비스 이용에 관한 문의는 운영자에게 남겨 주세요.</p></div>` : ''}<p class="account-links"><a href="/account/login">이미 계정이 있나요? 로그인</a></p>`);
}

function loginPage(settings: MemberSettings, message = '', success = false, available = true) {
  return accountShell('로그인', html`<div class="account-heading"><h1>로그인</h1><p>계정이 있다면 로그인해 주세요.</p></div>${message ? alert(message, success ? 'success' : 'error') : ''}${available ? html`<form class="panel account-form" method="post" action="/account/login"><div class="field"><label for="login-email">이메일</label><input id="login-email" name="email" type="email" maxlength="254" autocomplete="email" required/></div><div class="field"><label for="login-password">비밀번호</label><input id="login-password" name="password" type="password" maxlength="72" autocomplete="current-password" required/></div>${accountCaptchaWidget(settings, 'member_login')}<button class="button" type="submit">로그인</button></form>` : ''}<p class="account-links"><a href="/account/forgot-password">비밀번호를 잊으셨나요?</a><a href="/account/register">회원가입</a></p>`);
}

function forgotPage(message = '', previewUrl = '') {
  return accountShell('비밀번호 재설정', html`<div class="account-heading"><h1>비밀번호 재설정</h1><p>가입한 이메일로 일회용 변경 링크를 보냅니다.</p></div>${message ? alert(message, 'success') : ''}${previewUrl ? html`<p class="preview-link"><a class="button" href=${previewUrl}>비밀번호 변경 계속하기</a></p>` : html`<form class="panel account-form" method="post" action="/account/forgot-password"><div class="field"><label for="forgot-email">이메일</label><input id="forgot-email" name="email" type="email" maxlength="254" autocomplete="email" required/></div><button class="button" type="submit">재설정 링크 요청</button></form>`}<p class="account-links"><a href="/account/login">로그인으로 돌아가기</a></p>`);
}

function resetPage(token: string, message = '') {
  return accountShell('새 비밀번호 설정', html`<div class="account-heading"><h1>새 비밀번호 설정</h1><p>새 비밀번호를 저장하면 기존 로그인은 모두 종료됩니다.</p></div>${message ? alert(message) : ''}<form class="panel account-form" method="post" action="/account/reset-password"><input type="hidden" name="token" value=${token} /><div class="field"><label for="reset-password">새 비밀번호</label><input id="reset-password" name="password" type="password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" autocomplete="new-password" required/></div><div class="field"><label for="reset-confirm">새 비밀번호 확인</label><input id="reset-confirm" name="passwordConfirm" type="password" minlength="${PASSWORD_MIN_LENGTH}" maxlength="${PASSWORD_MAX_LENGTH}" autocomplete="new-password" required/></div><button class="button" type="submit">비밀번호 변경</button></form>`);
}

function dashboardPage(user: { name: string; email: string }, orders: number, enrollments: number) {
  return accountShell('내 정보', html`<div class="account-heading"><h1>${user.name}님</h1><p>${user.email}</p></div><div class="account-summary"><a class="panel" href="/account/orders" aria-label=${`주문 내역 ${orders}건 보기`} style="color:inherit;text-decoration:none"><span>주문 내역</span><strong>${orders}건</strong></a><section class="panel"><span>수강 중인 강의</span><strong>${enrollments}개</strong></section></div><form method="post" action="/account/logout"><button class="button ghost" type="submit">로그아웃</button></form>`);
}

async function formData(c: { req: { parseBody: () => Promise<Record<string, string | File | (string | File)[]>> } }) {
  return c.req.parseBody();
}

async function accountRateAllowed(c: Parameters<typeof rateLimitKey>[0], action: string, email: string) {
  const [ipAllowed, accountAllowed] = await Promise.all([
    consumeRateLimit(c.env.DB, await rateLimitKey(c, action), 10, 15 * 60_000),
    consumeRateLimit(c.env.DB, `${action}:account:${await hashOpaqueToken(email, c.env.SESSION_HASH_SALT)}`, 8, 15 * 60_000),
  ]);
  return ipAllowed && accountAllowed;
}

async function tokenData(c: Parameters<typeof rateLimitKey>[0], token: string, purpose: 'verify_email' | 'reset_password') {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  return c.env.DB.prepare(
    `SELECT t.id,t.user_id FROM user_auth_tokens t
     JOIN users u ON u.id=t.user_id
     WHERE t.token_hash=? AND t.purpose=? AND t.consumed_at IS NULL
       AND t.expires_at>? AND u.status='active' AND (t.purpose='verify_email' OR u.email_verified_at IS NOT NULL)`,
  ).bind(await hashOpaqueToken(token, c.env.SESSION_HASH_SALT), purpose, Date.now())
    .first<{ id: string; user_id: string }>();
}

export async function processAccountEmailOutbox(env: AppEnv['Bindings']) {
  if (env.EMAIL_DELIVERY_MODE !== 'webhook' || !env.EMAIL_WEBHOOK_URL || !env.EMAIL_WEBHOOK_TOKEN) return { examined: 0, completed: 0 };
  const webhookUrl = env.EMAIL_WEBHOOK_URL;
  const webhookToken = env.EMAIL_WEBHOOK_TOKEN;
  const encryptionKey = env.DATA_ENCRYPTION_KEY;
  return processOutboxBatch(env.DB, {
    'email.account_action': async (event) => {
      const action = await decryptJson<{ to: string; template: string; actionUrl: string }>(
        String(event.payload.cipher || ''),
        encryptionKey,
      );
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${webhookToken}` },
        body: JSON.stringify(action),
      });
      if (!response.ok) throw new Error(`email_webhook_${response.status}`);
    },
  }, 10);
}

async function actionTokenStatements(
  c: Parameters<typeof rateLimitKey>[0],
  userId: string,
  email: string,
  purpose: 'verify_email' | 'reset_password',
) {
  const token = randomHex(32);
  const now = Date.now();
  const path = purpose === 'verify_email' ? '/account/verify' : '/account/reset-password';
  const actionUrl = `${new URL(c.req.url).origin}${path}?token=${token}`;
  const statements = [
    c.env.DB.prepare(
      `UPDATE user_auth_tokens SET consumed_at=?
       WHERE user_id=? AND purpose=? AND consumed_at IS NULL
         AND EXISTS (SELECT 1 FROM users WHERE id=? AND email=? AND status='active' AND (? OR email_verified_at IS NOT NULL))`,
    ).bind(now, userId, purpose, userId, email, purpose === 'verify_email' ? 1 : 0),
    c.env.DB.prepare(
      `INSERT INTO user_auth_tokens(id,user_id,token_hash,purpose,expires_at,created_at)
       SELECT ?,?,?,?,?,? FROM users WHERE id=? AND email=? AND status='active' AND (? OR email_verified_at IS NOT NULL)`,
    ).bind(
      randomHex(16),
      userId,
      await hashOpaqueToken(token, c.env.SESSION_HASH_SALT),
      purpose,
      now + (purpose === 'verify_email' ? 24 * 60 * 60_000 : 60 * 60_000),
      now,
      userId,
      email,
      purpose === 'verify_email' ? 1 : 0,
    ),
  ];
  if (c.env.EMAIL_DELIVERY_MODE === 'webhook') {
    const cipher = await encryptJson({
      to: email,
      template: purpose,
      actionUrl,
    }, c.env.DATA_ENCRYPTION_KEY);
    statements.push(outboxStatement(c.env.DB, {
      eventType: 'email.account_action',
      aggregateType: 'user',
      aggregateId: userId,
      payload: { cipher },
    }));
  }
  return { token, actionUrl, statements };
}

export function registerUserPublicRoutes(app: Hono<AppEnv>) {
  const usersGate = async (c: Parameters<typeof readUserSession>[0], next: () => Promise<void>) => {
    const enabledModules = c.get('enabledModuleIds');
    if (!(enabledModules ? enabledModules.has('users') : moduleIsEnabled('users'))) return c.notFound();
    await next();
  };
  app.use('/account', usersGate);
  app.use('/account/*', usersGate);
  app.get('/account/register', async (c) => {
    if (!moduleIsEnabled('users')) return c.notFound();
    if (await readUserSession(c)) return c.redirect('/account');
    const settings = await readMemberSettings(c.env.DB);
    const metaFields = await listRegistrationMetaFields(c.env.DB);
    const enabled = registrationAvailable(settings, c);
    return c.html(registerPage(enabled ? settings : { ...settings, registration_enabled: '0' }, '', '', metaFields));
  });

  app.get(memberCaptchaChallengePath, async (c) => {
    if (!moduleIsEnabled('users')) return c.notFound();
    const scope = c.req.query('scope') ?? 'registration';
    if (scope !== 'member_login' && scope !== 'registration') return c.notFound();
    return captchaChallenge(c, await readMemberSettings(c.env.DB), scope);
  });

  app.post('/account/register', async (c) => {
    if (!moduleIsEnabled('users')) return c.notFound();
    const settings = await readMemberSettings(c.env.DB);
    const metaFields = await listRegistrationMetaFields(c.env.DB);
    const enabled = registrationAvailable(settings, c);
    if (!isSameOrigin(c)) return c.html(registerPage(enabled ? settings : { ...settings, registration_enabled: '0' }, '요청 출처를 확인할 수 없습니다.', '', metaFields), 403);
    if (!enabled) return c.html(registerPage({ ...settings, registration_enabled: '0' }, '현재 회원가입을 받을 수 없습니다.', '', metaFields), 503);
    const enabledCaptcha = captchaEnabled(settings, 'registration');
    const captcha = enabledCaptcha ? await createAccountCaptcha(c.env, settings, 'registration') : null;
    if (enabledCaptcha && !captcha) return c.html(registerPage({ ...settings, registration_enabled: '0' }, '자동 가입 방지 설정을 확인할 수 없습니다.', '', metaFields), 503);
    const verificationRequired = emailVerificationRequired(settings);
    const data = await formData(c);
    if (captcha && !(await verifyAccountCaptcha(c, captcha, data.altcha))) {
      const values = { ...rawUserMetaValues(data as Record<string, unknown>), name: data.name, email: data.email };
      return c.html(registerPage(settings, '자동 가입 방지 확인을 완료해 주세요.', '', metaFields, values), 400);
    }
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    const email = normalizeEmail(data.email);
    const password = typeof data.password === 'string' ? data.password : '';
    const metaValues = rawUserMetaValues(data as Record<string, unknown>);
    const metaValidation = userMetaWriteStatements(c.env.DB, 'member', 'pending', metaFields, metaValues, true).validation;
    const unknownMetaKeys = unknownUserMetaKeys(metaFields, metaValues);
    if (!email || name.length < 2 || name.length > 80 || !isValidNewPassword(password)
      || password !== data.passwordConfirm || data.terms !== 'yes' || data.privacy !== 'yes'
      || unknownMetaKeys.length || metaValidation.errors.length) {
      return c.html(registerPage(settings, '입력값과 필수 동의를 확인해 주세요.', '', metaFields, { ...metaValues, name: typeof data.name === 'string' ? data.name : '', email: typeof data.email === 'string' ? data.email : '' }), 400);
    }
    if (!(await accountRateAllowed(c, 'register', email))) {
      return c.html(registerPage(settings, '잠시 후 다시 시도해 주세요.', '', metaFields, { ...metaValues, name, email }), 429);
    }
    const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first();
    if (existing) return c.html(registerPage(settings, '이미 가입된 이메일입니다. 로그인 또는 비밀번호 재설정을 이용해 주세요.', '', metaFields, { ...metaValues, name, email }), 409);
    const id = randomHex(16);
    const now = Date.now();
    const passwordHash = await hashPassword(password);
    const action = verificationRequired
      ? await actionTokenStatements(c, id, email, 'verify_email')
      : { statements: [], actionUrl: '' };
    const metaWrites = userMetaWriteStatements(c.env.DB, 'member', id, metaFields, metaValues, true);
    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO users(id,email,name,password_salt,password_hash,status,email_verified_at,created_at,updated_at)
         VALUES(?,?,?,?,?,'active',?,?,?)`,
      ).bind(id, email, name, passwordHash.salt, passwordHash.hash, verificationRequired ? null : now, now, now),
      c.env.DB.prepare(
        `INSERT INTO user_consents(id,user_id,consent_type,consent_version,agreed_at)
         VALUES(?,?,?,?,?)`,
      ).bind(randomHex(16), id, 'terms', settings.terms_version.trim(), now),
      c.env.DB.prepare(
        `INSERT INTO user_consents(id,user_id,consent_type,consent_version,agreed_at)
         VALUES(?,?,?,?,?)`,
      ).bind(randomHex(16), id, 'privacy', settings.privacy_version.trim(), now),
      ...metaWrites.statements,
      ...action.statements,
    ]);
    if (!verificationRequired) return c.redirect('/account/login?registered=1', 303);
    await processAccountEmailOutbox(c.env);
    return c.html(registerPage(settings, '인증 링크를 발급했습니다.', localRequest(c) ? action.actionUrl : '', metaFields));
  });

  app.get('/account/verify', async (c) => {
    if (!moduleIsEnabled('users')) return c.notFound();
    const token = c.req.query('token') || '';
    const found = await tokenData(c, token, 'verify_email');
    if (!found) return c.html(accountShell('이메일 인증', html`${alert('유효하지 않거나 만료된 인증 링크입니다.')}<p class="account-links"><a href="/account/register">회원가입으로 돌아가기</a></p>`), 400);
    const now = Date.now();
    const results = await c.env.DB.batch([
      c.env.DB.prepare('UPDATE user_auth_tokens SET consumed_at=? WHERE id=? AND consumed_at IS NULL').bind(now, found.id),
      c.env.DB.prepare(
        `UPDATE users SET email_verified_at=?,updated_at=? WHERE id=?
         AND EXISTS(SELECT 1 FROM user_auth_tokens WHERE id=? AND consumed_at=?)`,
      ).bind(now, now, found.user_id, found.id, now),
    ]);
    if (!results[0].meta.changes) return c.html(accountShell('이메일 인증', alert('이미 사용한 인증 링크입니다.')), 409);
    return c.redirect('/account/login?verified=1');
  });

  app.get('/account/login', async (c) => {
    if (!moduleIsEnabled('users')) return c.notFound();
    if (await readUserSession(c)) return c.redirect('/account');
    const settings = await readMemberSettings(c.env.DB);
    if (captchaEnabled(settings, 'member_login') && !c.env.ALTCHA_SECRET?.trim()) return c.html(loginPage(settings, '현재 로그인할 수 없습니다.', false, false), 503);
    const verified = c.req.query('verified') === '1';
    const registered = c.req.query('registered') === '1';
    const reset = c.req.query('reset') === '1';
    return c.html(loginPage(
      settings,
      verified ? '이메일 인증이 완료되었습니다. 로그인해 주세요.' : registered ? '가입이 완료되었습니다. 로그인해 주세요.' : reset ? '비밀번호가 변경되었습니다. 새 비밀번호로 로그인해 주세요.' : '',
      verified || registered || reset,
    ));
  });

  app.post('/account/login', async (c) => {
    if (!moduleIsEnabled('users')) return c.notFound();
    const settings = await readMemberSettings(c.env.DB);
    if (!isSameOrigin(c)) return c.html(loginPage(settings, '요청 출처를 확인할 수 없습니다.'), 403);
    const enabledCaptcha = captchaEnabled(settings, 'member_login');
    const captcha = enabledCaptcha ? await createAccountCaptcha(c.env, settings, 'member_login') : null;
    if (enabledCaptcha && !captcha) return c.html(loginPage(settings, '현재 로그인할 수 없습니다.', false, false), 503);
    const data = await formData(c);
    if (captcha && !(await verifyAccountCaptcha(c, captcha, data.altcha))) {
      return c.html(loginPage(settings, '자동 로그인 방지 확인을 완료해 주세요.'), 400);
    }
    const email = normalizeEmail(data.email);
    const password = typeof data.password === 'string' ? data.password : '';
    if (!email || !password) return c.html(loginPage(settings, '이메일 또는 비밀번호를 확인해 주세요.'), 400);
    if (!(await accountRateAllowed(c, 'login', email))) {
      return c.html(loginPage(settings, '잠시 후 다시 시도해 주세요.'), 429);
    }
    const user = await c.env.DB.prepare(
      `SELECT id,email,name,password_salt,password_hash,status,email_verified_at FROM users WHERE email=?`,
    ).bind(email).first<UserAuthRow>();
    if (!user || !user.password_salt || !user.password_hash
      || !(await verifyPassword(password, user.password_salt, user.password_hash))) {
      return c.html(loginPage(settings, '이메일 또는 비밀번호를 확인해 주세요.'), 401);
    }
    if (user.status !== 'active') return c.html(loginPage(settings, '사용할 수 없는 계정입니다.'), 403);
    if (!user.email_verified_at) return c.html(loginPage(settings, '이메일 인증을 먼저 완료해 주세요.'), 403);
    if (!(await issueUserSession(c, user.id, { email, passwordHash: user.password_hash }))) {
      return c.html(loginPage(settings, '이메일 또는 비밀번호를 확인해 주세요.'), 401);
    }
    const now = Date.now();
    await c.env.DB.prepare('UPDATE users SET last_login_at=?,updated_at=? WHERE id=?').bind(now, now, user.id).run();
    return c.redirect('/account', 303);
  });

  app.get('/account/forgot-password', (c) => {
    if (!moduleIsEnabled('users')) return c.notFound();
    return c.html(forgotPage());
  });

  app.post('/account/forgot-password', async (c) => {
    if (!moduleIsEnabled('users')) return c.notFound();
    if (!isSameOrigin(c)) return c.html(forgotPage('요청을 처리할 수 없습니다.'), 403);
    if (!deliveryAvailable(c)) return c.html(forgotPage('현재 이메일 발송 기능을 사용할 수 없습니다.'), 503);
    const data = await formData(c);
    const email = normalizeEmail(data.email);
    if (!email || !(await accountRateAllowed(c, 'password-reset', email))) {
      return c.html(forgotPage('입력한 이메일을 확인하거나 잠시 후 다시 시도해 주세요.'), email ? 429 : 400);
    }
    const user = await c.env.DB.prepare(
      `SELECT id,email FROM users WHERE email=? AND status='active' AND email_verified_at IS NOT NULL`,
    ).bind(email).first<{ id: string; email: string }>();
    let previewUrl = '';
    if (user) {
      const action = await actionTokenStatements(c, user.id, user.email, 'reset_password');
      await c.env.DB.batch(action.statements);
      await processAccountEmailOutbox(c.env);
      if (localRequest(c)) previewUrl = action.actionUrl;
    }
    return c.html(forgotPage('가입된 계정이 있다면 비밀번호 변경 링크를 발급했습니다.', previewUrl));
  });

  app.get('/account/reset-password', async (c) => {
    if (!moduleIsEnabled('users')) return c.notFound();
    const token = c.req.query('token') || '';
    if (!(await tokenData(c, token, 'reset_password'))) {
      return c.html(accountShell('비밀번호 재설정', html`${alert('유효하지 않거나 만료된 링크입니다.')}<p class="account-links"><a href="/account/forgot-password">새 링크 요청</a></p>`), 400);
    }
    return c.html(resetPage(token));
  });

  app.post('/account/reset-password', async (c) => {
    if (!moduleIsEnabled('users')) return c.notFound();
    if (!isSameOrigin(c)) return c.html(resetPage('', '요청 출처를 확인할 수 없습니다.'), 403);
    const data = await formData(c);
    const token = typeof data.token === 'string' ? data.token : '';
    const password = typeof data.password === 'string' ? data.password : '';
    const found = await tokenData(c, token, 'reset_password');
    if (!found) return c.html(resetPage(token, '비밀번호 재설정 링크를 확인해 주세요.'), 400);
    if (!isValidNewPassword(password) || password !== data.passwordConfirm) {
      return c.html(resetPage(token, `새 비밀번호를 ${PASSWORD_MIN_LENGTH}자 이상 입력하고 확인란에 동일하게 입력해 주세요.`), 400);
    }
    const next = await hashPassword(password);
    const now = Date.now();
    const results = await c.env.DB.batch([
      c.env.DB.prepare('UPDATE user_auth_tokens SET consumed_at=? WHERE id=? AND consumed_at IS NULL').bind(now, found.id),
      c.env.DB.prepare(
        `UPDATE users SET password_salt=?,password_hash=?,updated_at=? WHERE id=?
         AND EXISTS(SELECT 1 FROM user_auth_tokens WHERE id=? AND consumed_at=?)`,
      ).bind(next.salt, next.hash, now, found.user_id, found.id, now),
      c.env.DB.prepare('DELETE FROM user_sessions WHERE user_id=?').bind(found.user_id),
    ]);
    if (!results[0].meta.changes) return c.html(resetPage('', '이미 사용한 링크입니다.'), 409);
    return c.redirect('/account/login?reset=1', 303);
  });

  app.get('/account', async (c) => {
    if (!moduleIsEnabled('users')) return c.notFound();
    const actor = await readUserSession(c);
    if (!actor) return c.redirect('/account/login');
    const [orders, enrollments] = await Promise.all([
      c.env.DB.prepare('SELECT COUNT(*) count FROM orders WHERE user_id=?').bind(actor.id).first<{ count: number }>(),
      c.env.DB.prepare("SELECT COUNT(*) count FROM enrollments WHERE user_id=? AND status='active'").bind(actor.id).first<{ count: number }>(),
    ]);
    return c.html(dashboardPage(actor, Number(orders?.count || 0), Number(enrollments?.count || 0)));
  });

  app.post('/account/logout', async (c) => {
    if (!moduleIsEnabled('users')) return c.notFound();
    if (!isSameOrigin(c)) return c.text('invalid_origin', 403);
    await clearUserSession(c);
    return c.redirect('/account/login', 303);
  });
}
