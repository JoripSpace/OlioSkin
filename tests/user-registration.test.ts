import assert from 'node:assert/strict';
import test from 'node:test';
import { solveAccountChallenge } from './support/altcha.ts';
import worker from '../src/index.ts';
import { memoryD1 } from './support/sqlite.ts';

const context = { waitUntil() {}, passThroughOnException() {} } as ExecutionContext;
function setup(required?: boolean) {
  const { db, sqlite, close } = memoryD1();
  const settings: Array<[string, string]> = [
    ['enabled_modules', JSON.stringify(['dashboard', 'users', 'settings'])],
    ['registration_enabled', '1'],
    ['terms_title', 'QA 테스트 약관'],
    ['terms_version', 'qa-1'],
    ['terms_content', '테스트용 약관입니다.'],
    ['privacy_title', 'QA 테스트 개인정보 안내'],
    ['privacy_version', 'qa-1'],
    ['privacy_content', '테스트용 개인정보 안내입니다.'],
  ];
  if (required !== undefined) settings.push(['registration_email_verification_required', required ? '1' : '0']);
  const insert = sqlite.prepare('INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES(?,?,1) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value');
  for (const [key, value] of settings) insert.run(key, value);
  const env = {
    DB: db,
    STORAGE: {} as R2Bucket,
    ADMIN_SETUP_TOKEN:crypto.randomUUID(),SESSION_HASH_SALT: 'fixture-salt',
    DATA_ENCRYPTION_KEY: 'fixture-encryption-key',
    ALTCHA_SECRET: 'fixture-altcha-secret',
  };
  return { env, sqlite, close };
}
function signupRequest(email: string, altcha?: string) {
  const form = new URLSearchParams({
    name: 'QA 회원',
    email,
    password: 'StrongTestPassword123!',
    passwordConfirm: 'StrongTestPassword123!',
    terms: 'yes',
    privacy: 'yes',
  });
  if (altcha) form.set('altcha', altcha);
  return new Request('https://example.test/account/register', {
    method: 'POST',
    headers: { Origin: 'https://example.test', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
  });
}

test('회원가입 이메일 인증 옵션 기본값은 필수이며 메일 미설정이면 가입을 막는다', async () => {
  const { env, sqlite, close } = setup();
  try {
    const page = await worker.fetch(new Request('https://example.test/account/register'), env, context);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /현재 회원가입을 받지 않습니다/);
    const response = await worker.fetch(signupRequest('default@example.test'), env, context);
    assert.equal(response.status, 503);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM users').get()!.count, 0);
  } finally {
    close();
  }
});

test('ALTCHA proof 없이 가입할 수 없고 유효한 proof는 1회만 허용한다', async () => {
  const { env, sqlite, close } = setup(false);
  try {
    const page = await worker.fetch(new Request('https://example.test/account/register'), env, context);
    assert.equal(page.status, 200);
    const pageHtml = await page.text();
    assert.match(pageHtml, /name="password"/);
    assert.match(pageHtml, /altcha-widget/);
    assert.match(pageHtml, /auto="onload"/);
    assert.match(pageHtml, /<div class="registration-consent-row"><label class="checkbox"><input name="terms"[^>]*><span>QA 테스트 약관에 동의합니다\. \(필수\)<\/span><\/label><a class="registration-consent-view" href="\/terms"[^>]*>본문 확인<\/a><\/div>/);
    assert.match(pageHtml, /<div class="registration-consent-row"><label class="checkbox"><input name="privacy"[^>]*><span>QA 테스트 개인정보 안내에 동의합니다\. \(필수\)<\/span><\/label><a class="registration-consent-view" href="\/privacy"[^>]*>본문 확인<\/a><\/div>/);

    const missingProof = await worker.fetch(signupRequest('missing@example.test'), env, context);
    assert.equal(missingProof.status, 400);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM users').get()!.count, 0);

    const proof = await solveAccountChallenge(env);
    const response = await worker.fetch(signupRequest('skip@example.test', proof), env, context);
    assert.equal(response.status, 303);
    assert.equal(response.headers.get('Location'), '/account/login?registered=1');

    const replay = await worker.fetch(signupRequest('replay@example.test', proof), env, context);
    assert.equal(replay.status, 400);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM users').get()!.count, 1);

    const user = sqlite.prepare('SELECT id,email_verified_at FROM users WHERE email=?').get('skip@example.test') as { id: string; email_verified_at: number | null } | undefined;
    assert.ok(user?.email_verified_at);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM user_auth_tokens WHERE user_id=? AND purpose='verify_email'").get(user!.id)!.count, 0);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM user_consents WHERE user_id=?').get(user!.id)!.count, 2);

    const loginPage = await worker.fetch(new Request('https://example.test/account/login'), env, context);
    assert.match(await loginPage.text(), /<altcha-widget[^>]*auto="off"/);
    assert.match(loginPage.headers.get('Content-Security-Policy') || '', /worker-src 'self' blob:/);
    const loginWith = (altcha?: string) => worker.fetch(new Request('https://example.test/account/login', {
      method: 'POST',
      headers: { Origin: 'https://example.test', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ email: 'skip@example.test', password: 'StrongTestPassword123!', ...(altcha ? { altcha } : {}) }),
    }), env, context);
    assert.equal((await loginWith()).status, 400);
    assert.equal((await loginWith(proof)).status, 400);
    const loginProof = await solveAccountChallenge(env, 5_000);
    const parallel = await Promise.all([loginWith(loginProof), loginWith(loginProof)]);
    assert.deepEqual(parallel.map(result => result.status).sort(), [303, 400]);
    const login = parallel.find(result => result.status === 303)!;
    assert.equal(login.headers.get('Location'), '/account');
    assert.ok(login.headers.get('Set-Cookie'));
  } finally {
    close();
  }
});

test('ALTCHA secret이 없으면 회원가입과 challenge 발급을 닫는다', async () => {
  const { env, sqlite, close } = setup(false);
  delete (env as { ALTCHA_SECRET?: string }).ALTCHA_SECRET;
  try {
    const login = await worker.fetch(new Request('https://example.test/account/login'), env, context);
    assert.equal(login.status, 503);
    assert.doesNotMatch(await login.text(), /altcha-widget/);
    const page = await worker.fetch(new Request('https://example.test/account/register'), env, context);
    assert.match(await page.text(), /현재 회원가입을 받지 않습니다/);
    const challenge = await worker.fetch(new Request('https://example.test/account/altcha/challenge'), env, context);
    assert.equal(challenge.status, 503);
    const response = await worker.fetch(signupRequest('nosecret@example.test'), env, context);
    assert.equal(response.status, 503);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM users').get()!.count, 0);
  } finally {
    close();
  }
});

test('관리자 ALTCHA 설정이 회원 로그인·회원가입과 챌린지 생성에 반영된다', async () => {
  const { env, sqlite, close } = setup(false);
  try {
    const request = (path: string, init?: RequestInit) => worker.fetch(new Request('https://example.test' + path, init), env, context);
    const password = 'FixtureAdminPassword123!';
    const headers = { Origin: 'https://example.test', 'Content-Type': 'application/json' };
    const setupAdmin = await request('/api/admin/setup', {
      method: 'POST', headers,
      body: JSON.stringify({ username: 'fixture-admin', displayName: '관리자', setupToken:env.ADMIN_SETUP_TOKEN,password,passwordConfirm: password }),
    });
    assert.equal(setupAdmin.status, 200);
    const cookie = setupAdmin.headers.get('Set-Cookie')!.split(';')[0];
    const onboarding = await request('/api/admin/onboarding', {
      method: 'POST', headers: { ...headers, Cookie: cookie },
      body: JSON.stringify({ displayName: '관리자', modules: ['users', 'settings', 'media', 'shop'] }),
    });
    assert.equal(onboarding.status, 200);

    const save = (data: object, authenticated = true) => request('/api/admin/settings', {
      method: 'POST', headers: { ...headers, ...(authenticated ? { Cookie: cookie } : {}) }, body: JSON.stringify(data),
    });
    assert.equal((await save({ account_captcha_mode: 'onsubmit' }, false)).status, 401);
    assert.equal((await save({ account_captcha_mode: 'off' })).status, 400);
    assert.equal((await save({ account_captcha_strength: 'invalid' })).status, 400);
    assert.equal((await save({ account_captcha_mode: 'onsubmit', account_captcha_strength: 'strong' })).status, 200);

    const settings = await request('/admin/settings/captcha', { headers: { Cookie: cookie } });
    assert.equal(settings.status, 200);
    const settingsHtml = await settings.text();
    assert.match(settingsHtml, /name="account_captcha_mode">.*value="onsubmit" selected/);
    assert.match(settingsHtml, /name="account_captcha_strength">.*value="strong" selected/);
    assert.match(settingsHtml, /href=\/admin\/settings\/captcha aria-current=page/);
    for (const path of ['/account/login', '/account/register']) {
      const page = await request(path);
      assert.match(await page.text(), path === '/account/login' ? /<altcha-widget[^>]*auto="off"/ : /<altcha-widget[^>]*auto="onsubmit"/);
    }
    const challenge = await request('/account/altcha/challenge');
    assert.equal(challenge.status, 200);
    assert.equal((await challenge.json() as { parameters: { cost: number } }).parameters.cost, 10_000);

    for (const scope of ['admin_login', 'member_login', 'registration', 'order']) {
      assert.match(settingsHtml, new RegExp(`name="?account_captcha_${scope}"?`));
    }
    assert.equal((await save({ account_captcha_order: 'yes' })).status, 400);
    assert.equal((await save({ account_captcha_mode: 'onload', account_captcha_strength: 'light',
      account_captcha_admin_login: '1', account_captcha_member_login: '0', account_captcha_registration: '0', account_captcha_order: '1' })).status, 200);
    for (const path of ['/account/login', '/account/register']) {
      assert.doesNotMatch(await (await request(path)).text(), /altcha-widget/);
    }
    const adminPage = await request('/admin/login');
    const adminMarkup = await adminPage.text();
    const adminChallenge = adminMarkup.match(/<altcha-widget challenge="([^"]+)"/)?.[1].replaceAll('&amp;', '&');
    assert.equal(adminChallenge, '/altcha/challenge?scope=admin_login&v=2');
    assert.match(adminPage.headers.get('Content-Security-Policy') || '', /worker-src 'self' blob:/);
    const nativeLogin = (altcha = '') => request('/admin/login', {
      method: 'POST', headers: { Origin: headers.Origin },
      body: new URLSearchParams({ username: 'fixture-admin', password, returnTo: '/admin/boards', altcha }),
    });
    const missingProof = await nativeLogin();
    assert.equal(missingProof.status, 400);
    assert.match(await missingProof.text(), /data-admin-login-error/);
    const orderProof = await solveAccountChallenge(env, 2_500, '/altcha/challenge?scope=order');
    assert.equal((await nativeLogin(orderProof)).status, 400);
    sqlite.exec(`INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('shop_guest_checkout','1',1)
      ON CONFLICT(setting_key) DO UPDATE SET setting_value='1';
      INSERT INTO products(id,slug,name,price,stock_quantity,status,catalog_type,created_at,updated_at)
      VALUES('captcha-product','captcha-product','교재',1000,3,'active','physical',1,1);`);
    const add = await request('/cart/items', {
      method: 'POST', headers: { Origin: headers.Origin },
      body: new URLSearchParams({ productId: 'captcha-product', quantity: '1' }),
    });
    assert.equal(add.status, 303);
    const cartCookie = add.headers.get('Set-Cookie')!.split(';')[0];
    const checkout = (altcha = '') => request('/shop/checkout', {
      method: 'POST', headers: { Origin: headers.Origin, Cookie: cartCookie },
      body: new URLSearchParams({ altcha }),
    });
    const blockedOrder = await checkout();
    assert.equal(blockedOrder.status, 400);
    assert.match(await blockedOrder.text(), /자동 주문 방지 확인을 완료해 주세요/);
    assert.doesNotMatch(await (await checkout(orderProof)).text(), /자동 주문 방지 확인을 완료해 주세요/);
    const adminProof = await solveAccountChallenge(env, 2_500, adminChallenge);
    const signedIn = await nativeLogin(adminProof);
    assert.equal(signedIn.status, 303);
    assert.equal(signedIn.headers.get('Location'), '/admin/boards');
    assert.ok(signedIn.headers.get('Set-Cookie'));
    assert.equal((await nativeLogin(adminProof)).status, 400);
    assert.equal((await save({ account_captcha_admin_login: '0', account_captcha_order: '0' })).status, 200);
    assert.equal((await request('/altcha/challenge?scope=order')).status, 404);
    assert.equal((await nativeLogin()).status, 303);
  } finally {
    close();
  }
});
