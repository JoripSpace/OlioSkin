import assert from 'node:assert/strict';
import test from 'node:test';
import { solveAccountChallenge } from './support/altcha.ts';
import { Hono } from 'hono';
import worker from '../src/index.ts';
import { hashPassword, issueAdminSession } from '../src/security.ts';
import type { AppEnv } from '../src/types.ts';
import { memoryD1 } from './support/sqlite.ts';

test('member details edit the profile without unlinking records or keeping old login access', async () => {
  const { db, sqlite, close } = memoryD1();
  try {
    const password = 'fixture-password-123';
    const { salt, hash } = await hashPassword(password);
    const insertUser = sqlite.prepare(`INSERT INTO users
      (id,email,name,password_salt,password_hash,status,email_verified_at,created_at,updated_at)
      VALUES(?,?,?,?,?,?,1,1,1)`);
    insertUser.run('member', 'before@example.test', '기존 회원', salt, hash, 'active');
    insertUser.run('other', 'taken@example.test', '다른 회원', salt, hash, 'active');
    insertUser.run('withdrawn', 'withdrawn@example.test', '탈퇴 회원', null, null, 'withdrawn');
    sqlite.exec(`
      INSERT INTO site_settings(setting_key,setting_value,updated_at)
      VALUES('enabled_modules','["dashboard","users","settings"]',1)
      ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
      INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed)
      VALUES('admin','fixture','fixture',1,'super_admin','active',1),
            ('support','fixture','fixture',1,'support','active',1),
            ('viewer','fixture','fixture',1,'viewer','active',1);
      INSERT INTO orders(id,order_number,user_id,status,total_amount,created_at,updated_at)
      VALUES('order-fixture','ORDER-FIXTURE','member','pending',0,1,1);
      INSERT INTO user_sessions(session_hash,user_id,expires_at,last_used_at,created_at)
      VALUES('session-fixture','member',9999999999999,1,1);
      INSERT INTO user_auth_tokens(id,user_id,token_hash,purpose,expires_at,created_at)
      VALUES('token-fixture','member','old-token','reset_password',9999999999999,1);
    `);

    const env = { DB: db, SESSION_HASH_SALT: 'test', DATA_ENCRYPTION_KEY: 'test', ALTCHA_SECRET: 'fixture-altcha-secret' } as AppEnv['Bindings'];
    const ctx = { waitUntil() {}, passThroughOnException() {} } as ExecutionContext;
    const login = new Hono<AppEnv>();
    login.get('/:username', async c => {
      await issueAdminSession(c, c.req.param('username'));
      return c.text('ok');
    });
    const cookieFor = async (username: string) => {
      const response = await login.fetch(new Request('https://example.test/' + username), env, ctx);
      return response.headers.get('set-cookie')!.split(';')[0];
    };
    const [adminCookie, supportCookie, viewerCookie] = await Promise.all(['admin', 'support', 'viewer'].map(cookieFor));
    const get = (id: string, cookie: string) => worker.fetch(
      new Request('https://example.test/admin/users?drawer=edit&entity=member&id=' + id, { headers: { cookie } }), env, ctx,
    );
    const adminRequest = (path: string, body: unknown, cookie = adminCookie, method = 'PATCH') => worker.fetch(
      new Request('https://example.test/api/admin/' + path, {
        method,
        headers: { cookie, origin: 'https://example.test', 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }), env, ctx,
    );
    const patch = (id: string, body: unknown, cookie = adminCookie) => adminRequest('users/' + id, body, cookie);
    const adminPage = await (await get('member', adminCookie)).text();
    assert.match(adminPage, /data-member-profile/);
    assert.match(adminPage, /data-member-security/);
    assert.match(adminPage, /<form[^>]*data-member-security[^>]*data-initial-verified="true"[^>]*data-url="\/api\/admin\/users\/member\/security"/);
    assert.match(adminPage, /name="verified"/);
    assert.match(adminPage, /일반 회원/);
    assert.doesNotMatch(adminPage, /id="admin-edit-role"/);
    assert.match(adminPage, /로그인 아이디 \(이메일\)/);
    assert.match(adminPage, /class="drawer-section-actions"><button[^>]*data-user-revoke-sessions/);
    assert.match(await (await get('member', supportCookie)).text(), /id="member-edit-email"[^>]*readonly/);
    assert.doesNotMatch(await (await get('member', viewerCookie)).text(), /<form data-member-profile/);
    assert.doesNotMatch(await (await get('withdrawn', adminCookie)).text(), /<form data-member-profile/);

    assert.equal((await patch('member', { name: '조회 전용 변경' }, viewerCookie)).status, 403);
    assert.equal((await patch('member', { name: '다른 주소', email: 'new@example.test' }, supportCookie)).status, 403);
    assert.equal((await patch('withdrawn', { name: '탈퇴 수정' })).status, 409);
    assert.equal((await patch('member', { name: '형식 검증', email: '잘못된 이메일' })).status, 400);
    assert.equal((await patch('member', { name: '중복 검증', email: 'taken@example.test' })).status, 409);
    assert.equal((await patch('member', { name: '이름만 변경' }, supportCookie)).status, 200);
    assert.ok(sqlite.prepare("SELECT 1 FROM user_sessions WHERE user_id='member'").get());
    assert.ok(sqlite.prepare("SELECT 1 FROM user_auth_tokens WHERE user_id='member'").get());

    assert.equal((await patch('member', { name: '수정한 이름', email: '  AFTER@example.test  ' })).status, 200);
    assert.deepEqual({ ...sqlite.prepare("SELECT email,name FROM users WHERE id='member'").get() }, {
      email: 'after@example.test', name: '수정한 이름',
    });
    assert.equal(sqlite.prepare("SELECT 1 FROM user_sessions WHERE user_id='member'").get(), undefined);
    assert.equal(sqlite.prepare("SELECT 1 FROM user_auth_tokens WHERE user_id='member'").get(), undefined);
    assert.equal(sqlite.prepare("SELECT user_id FROM orders WHERE id='order-fixture'").get()!.user_id, 'member');
    assert.match(await (await get('member', adminCookie)).text(), /after@example\.test/);

    const memberLogin = async (email: string, credential = password) => worker.fetch(new Request('https://example.test/account/login', {
      method: 'POST', headers: { origin: 'https://example.test' }, body: new URLSearchParams({ email, password: credential, altcha: await solveAccountChallenge(env) }),
    }), env, ctx);
    assert.equal((await memberLogin('before@example.test')).status, 401);
    const loggedIn = await memberLogin('after@example.test');
    assert.equal(loggedIn.status, 303);
    assert.ok(loggedIn.headers.get('set-cookie'));

    const newPassword = 'new-test-password-456';
    const changeSecurity = (data: object, cookie = adminCookie) => patch('member/security', { email: 'after@example.test', ...data }, cookie);
    assert.equal((await changeSecurity({ verified: false }, supportCookie)).status, 403);
    assert.equal((await changeSecurity({ verified: 'false' })).status, 400);
    assert.equal((await changeSecurity({ email: 'before@example.test', verified: false })).status, 409);
    assert.equal((await changeSecurity({ newPassword, passwordConfirm: 'mismatched-12345' })).status, 400);
    assert.equal((await patch('withdrawn/security', { email: 'withdrawn@example.test', verified: true })).status, 409);
    assert.equal((await changeSecurity({ verified: false })).status, 200);
    const unverifiedPage = await (await get('member', adminCookie)).text();
    const passwordForm = unverifiedPage.match(/<form[^>]*data-member-security[^>]*data-initial-verified="false"[^>]*data-url="(\/api\/admin\/users\/member\/security)"/);
    assert.ok(passwordForm);
    assert.equal(sqlite.prepare("SELECT 1 FROM user_sessions WHERE user_id='member'").get(), undefined);
    assert.equal((await memberLogin('after@example.test')).status, 403);
    assert.equal((await adminRequest(passwordForm[1].slice('/api/admin/'.length), {
      email: 'after@example.test', newPassword, passwordConfirm: newPassword,
    })).status, 200);
    assert.equal((await memberLogin('after@example.test', newPassword)).status, 403);
    assert.equal((await changeSecurity({ verified: true })).status, 200);
    assert.equal((await memberLogin('after@example.test')).status, 401);
    assert.equal((await memberLogin('after@example.test', newPassword)).status, 303);

    const adminDrawer = async (username: string) => (await worker.fetch(
      new Request('https://example.test/admin/users?drawer=edit&entity=admin&username=' + username, { headers: { cookie: adminCookie } }),
      env, ctx,
    )).text();
    assert.match(await adminDrawer('admin'), /data-own-password/);
    assert.match(await adminDrawer('support'), /name="role"/);
    assert.doesNotMatch(await adminDrawer('support'), /name="currentPassword"/);
    const credentials = { newPassword, passwordConfirm: newPassword };
    assert.equal((await adminRequest('admins/support/password', credentials, supportCookie)).status, 403);
    assert.equal((await adminRequest('admins/admin/password', credentials)).status, 400);
    assert.equal((await adminRequest('admins/support/password', credentials)).status, 200);
    assert.equal(sqlite.prepare("SELECT 1 FROM admin_sessions WHERE admin_username='support'").get(), undefined);
    assert.equal((await adminRequest('admins/support', { username: 'support', displayName: '운영 관리자', role: 'manager' })).status, 200);
    assert.equal(sqlite.prepare("SELECT role FROM admin_accounts WHERE username='support'").get()!.role, 'manager');
    assert.equal((await adminRequest('admins/admin', { username: 'admin', displayName: '관리자', role: 'manager' })).status, 409);
    const supportProof = await solveAccountChallenge(env, undefined, '/altcha/challenge?scope=admin_login');
    assert.equal((await adminRequest('login', { username: 'support', password: newPassword, altcha: supportProof }, '', 'POST')).status, 200);

    sqlite.prepare("UPDATE admin_accounts SET password_salt=?,password_hash=? WHERE username='admin'").run(salt, hash);
    assert.equal((await adminRequest('password', { ...credentials, currentPassword: 'incorrect' }, adminCookie, 'POST')).status, 401);
    assert.equal((await adminRequest('password', { ...credentials, currentPassword: password }, adminCookie, 'POST')).status, 200);
    assert.equal(sqlite.prepare("SELECT 1 FROM admin_sessions WHERE admin_username='admin'").get(), undefined);
    const adminProof = await solveAccountChallenge(env, undefined, '/altcha/challenge?scope=admin_login');
    assert.equal((await adminRequest('login', { username: 'admin', password: newPassword, altcha: adminProof }, '', 'POST')).status, 200);
  } finally {
    close();
  }
});
