import assert from 'node:assert/strict';
import test from 'node:test';
import { adminReturnTo } from '../src/admin/access.ts';
import worker from '../src/index.ts';
import { hashPassword } from '../src/security.ts';
import { memoryD1 } from './support/sqlite.ts';

test('admin return destinations accept only internal admin pages', () => {
  assert.equal(adminReturnTo('/admin/shop?type=vod&q=SAT%20Reading'), '/admin/shop?type=vod&q=SAT%20Reading');
  for (const target of [null, 'https://example.test/admin/shop', '//example.test/admin', '/shop', '/administrator', '/admin/../shop', '/admin/login', '/admin/%6Cogin', '/admin/onboarding', '/admin/setup']) {
    assert.equal(adminReturnTo(target), '/admin');
  }
});

test('admin login keeps the original page and query through sign-in and onboarding', async () => {
  const { db, sqlite, close } = memoryD1();
  try {
    const account = await hashPassword('fixture-password-2026');
    const insert = sqlite.prepare("INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed) VALUES(?,?,?,1,'super_admin','active',?)");
    insert.run('configured', account.salt, account.hash, 1);
    insert.run('new-admin', account.salt, account.hash, 0);
    sqlite.prepare("INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed) VALUES(?,?,?,1,'editor','active',1)")
      .run('editor', account.salt, account.hash);
    sqlite.exec(`INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('enabled_modules','["dashboard","media","shop","posts","modules","settings"]',1) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;`);
    const origin = 'https://example.test';
    const env = { DB: db, STORAGE: {} as R2Bucket, SESSION_HASH_SALT: 'test', DATA_ENCRYPTION_KEY: 'test' };
    const ctx = { waitUntil() {}, passThroughOnException() {} } as ExecutionContext;
    const get = (path: string, cookie = '') => worker.fetch(new Request(origin + path, { headers: { cookie } }), env, ctx);
    const post = (path: string, body: object, cookie = '') => worker.fetch(new Request(origin + path, {
      method: 'POST', headers: { origin, cookie, 'content-type': 'application/json' }, body: JSON.stringify(body),
    }), env, ctx);
    const target = '/admin/shop?type=physical&q=SAT%20Reading';
    const initial = await get(target);
    assert.equal(initial.status, 302);
    const loginUrl = initial.headers.get('location')!;
    assert.equal(new URL(loginUrl, origin).searchParams.get('returnTo'), target);
    const login = await get(loginUrl);
    assert.ok((await login.text()).includes('name="returnTo" value="/admin/shop?type=physical&amp;q=SAT%20Reading"'));

    const signedIn = await post('/api/admin/login', { username: 'configured', password: 'fixture-password-2026', returnTo: target });
    assert.equal(signedIn.status, 200);
    assert.equal((await signedIn.json() as { redirectTo: string }).redirectTo, target);
    const cookie = signedIn.headers.get('set-cookie')!.split(';')[0];
    assert.equal((await get(loginUrl, cookie)).headers.get('location'), target);
    assert.equal((await get(target, cookie)).status, 200);

    assert.equal((await get('/admin', cookie)).headers.get('location'), '/admin/shop/orders');
    assert.match(await (await get('/admin/settings', cookie)).text(), /<select id="admin-landing-page" name="admin_landing_page"/);
    assert.equal((await post('/api/admin/settings', { admin_landing_page: '//other.example' }, cookie)).status, 400);
    assert.equal((await post('/api/admin/settings', { admin_landing_page: 'posts' }, cookie)).status, 200);
    assert.match(await (await get('/admin/settings', cookie)).text(), /<option value="posts" selected>게시글 관리/);
    assert.equal((await get('/admin', cookie)).headers.get('location'), '/admin/posts');
    assert.equal((await get(loginUrl, cookie)).headers.get('location'), target);

    const editorSignIn = await post('/api/admin/login', { username: 'editor', password: 'fixture-password-2026' });
    assert.equal((await editorSignIn.json() as { redirectTo: string }).redirectTo, '/admin');
    const editorCookie = editorSignIn.headers.get('set-cookie')!.split(';')[0];
    assert.equal((await get('/admin', editorCookie)).headers.get('location'), '/admin/posts');
    assert.equal((await post('/api/admin/settings', { admin_landing_page: 'orders' }, editorCookie)).status, 403);
    assert.equal((await post('/api/admin/settings', { admin_landing_page: 'orders' }, cookie)).status, 200);
    assert.equal((await get('/admin', editorCookie)).headers.get('location'), '/admin/posts');

    assert.equal((await post('/api/admin/settings', { admin_landing_page: 'posts' }, cookie)).status, 200);
    sqlite.prepare("UPDATE site_settings SET setting_value=? WHERE setting_key='enabled_modules'")
      .run('["dashboard","media","shop","modules","settings"]');
    assert.equal((await get('/admin', cookie)).headers.get('location'), '/admin/shop/orders');
    assert.match(await (await get('/admin/settings', cookie)).text(), /<option value="posts" selected>게시글 관리 · 현재 사용 불가/);
    assert.equal((await post('/api/admin/settings', { admin_landing_page: '' }, cookie)).status, 200);
    assert.equal((await get('/admin', cookie)).headers.get('location'), '/admin/shop/orders');

    const incomplete = await post('/api/admin/login', { username: 'new-admin', password: 'fixture-password-2026', returnTo: target });
    assert.equal(incomplete.status, 200);
    const next = new URL((await incomplete.json() as { redirectTo: string }).redirectTo, origin);
    assert.equal(next.pathname, '/admin/onboarding');
    assert.equal(next.searchParams.get('returnTo'), target);
    const onboardingCookie = incomplete.headers.get('set-cookie')!.split(';')[0];
    const onboarding = await get(next.pathname + next.search, onboardingCookie);
    assert.ok((await onboarding.text()).includes('name="returnTo" value="/admin/shop?type=physical&amp;q=SAT%20Reading"'));
    const saved = await post('/api/admin/onboarding', { displayName: '테스트 관리자', modules: ['shop', 'media'], returnTo: target }, onboardingCookie);
    assert.equal((await saved.json() as { redirectTo: string }).redirectTo, target);
  } finally {
    close();
  }
});
