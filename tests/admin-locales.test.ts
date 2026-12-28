import assert from 'node:assert/strict';
import test from 'node:test';
import { Script } from 'node:vm';
import worker from '../src/index.ts';
import { siteConfig } from '../src/site-config.ts';
import { adminHtml, withAdminLocale } from '../src/admin/locale.ts';
import { localizedAdminClient } from '../src/admin/client-locale.ts';
import { memoryD1 } from './support/sqlite.ts';

const base = 'http://localhost';
const context = { waitUntil() {}, passThroughOnException() {} } as ExecutionContext;

test('admin locale controls language, preserves stored text, and survives a new session', async () => {
  const { db, sqlite, close } = memoryD1();
  const env = { DB: db, SESSION_HASH_SALT: 'fixture-admin-locale', DATA_ENCRYPTION_KEY: 'fixture-admin-locale-data', STORAGE: {} as R2Bucket };
  const request = (path: string, init?: RequestInit) => worker.fetch(new Request(base + path, init), env, context);
  const headers = { Origin: base, 'Content-Type': 'application/json' };
  const password = 'LocaleFixturePassword123!';
  const credentials = { username: 'locale-admin', displayName: '관리자', password, passwordConfirm: password };
  const get = (path: string, cookie: string) => request(path, { headers: { Cookie: cookie } });
  const json = (path: string, value: object, cookie = '') => request(path, {
    method: 'POST', headers: { ...headers, ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(value),
  });
  const setLanguage = (locale: string, returnTo: string, cookie = '', origin = base) => request('/admin/language', {
    method: 'POST', headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}) },
    body: new URLSearchParams({ locale, returnTo }),
  });
  const firstCookie = (res: Response) => res.headers.get('Set-Cookie')!.split(';')[0];

  try {
    const englishLogin = await setLanguage('en', '/admin/login?returnTo=%2Fadmin%2Fposts');
    assert.equal(englishLogin.status, 303);
    assert.equal(englishLogin.headers.get('Location'), '/admin/login?returnTo=%2Fadmin%2Fposts');
    const browserPreference = firstCookie(englishLogin);
    const englishLoginPage = await get('/admin/login', browserPreference);
    assert.equal(englishLoginPage.headers.get('Content-Language'), 'en');
    assert.match(await englishLoginPage.text(), /Admin sign-in/);

    const setup = await json('/api/admin/setup', credentials);
    assert.equal(setup.status, 200);
    const session = firstCookie(setup);
    const onboarding = await json('/api/admin/onboarding', {
      displayName: '관리자', modules: ['posts', 'users', 'settings', 'shop', 'media', 'forms', 'lms', 'inquiries', 'operations'],
    }, session);
    assert.equal(onboarding.status, 200);
    const board = await json('/api/admin/boards', { slug: 'locale-board', name: '게시판 관리' }, session);
    assert.equal(board.status, 201);
    const post = sqlite.prepare(`INSERT INTO posts(slug,title,body,published,created_at,updated_at,board,status,type)
      VALUES(?,?,?,0,1,1,'locale-board','draft','post')`).run('stored-title','게시글 관리','한국어로 저장한 본문입니다.');

    assert.equal((await setLanguage('zz', '/admin', session)).status, 400);
    assert.equal((await setLanguage('en', '/admin', session, 'https://other.test')).status, 403);
    const change = await setLanguage('en', '/admin/posts?board=locale-board&status=draft', session);
    assert.equal(change.status, 303);
    assert.equal(change.headers.get('Location'), '/admin/posts?board=locale-board&status=draft');
    assert.equal(sqlite.prepare('SELECT interface_locale FROM admin_accounts WHERE username=?').get(credentials.username)?.interface_locale, 'en');

    const list = await get('/admin/posts?board=locale-board', session);
    const markup = await list.text();
    assert.equal(list.headers.get('Content-Language'), 'en');
    assert.match(markup, /<h2>Posts<\/h2>/);
    assert.match(markup, /Post status|Publication status/);
    assert.match(markup, /<strong>게시글 관리<\/strong>/);
    assert.match(markup, /value=locale-board selected>게시판 관리<\/option>/);
    assert.match(markup, /\/assets\/admin\.js\?v=[^"]+&lang=en/);
    assert.doesNotMatch(markup, /class="admin-locale"/);
    const languageSettings = await get('/admin/settings/language', session);
    assert.equal(languageSettings.status, 200);
    assert.match(await languageSettings.text(), /Language settings[^]*name="locale"[^]*value="en" lang="en" selected/);
    assert.equal((await setLanguage('en', '//other.test/admin', session)).headers.get('Location'), '/admin');


    assert.equal((await get('/admin', session)).headers.get('Location'), '/admin/shop/orders');
    const pages = [
      '/admin/dashboard', '/admin/forms/submissions', '/admin/inquiries/settings', '/admin/boards',
      '/admin/boards/locale-board/settings', '/admin/boards/locale-board/new',
      '/admin/boards/locale-board/order', '/admin/boards/locale-board/' + post.lastInsertRowid, '/admin/posts',
      '/admin/comments', '/admin/settings', '/admin/settings/contact', '/admin/settings/media',
      '/admin/settings/captcha', '/admin/media', '/admin/modules', '/admin/forms',
      '/admin/lms', '/admin/lms/courses/new', '/admin/lms/learning',
      '/admin/operations', '/admin/shop', '/admin/shop/orders',
      '/admin/shop/products/new?type=physical', '/admin/shop/products/new?type=digital',
      '/admin/shop/products/new?type=service', '/admin/shop/categories', '/admin/shop/refunds',
      '/admin/shop/settings', '/admin/shop/orders/new', '/admin/shop/payments', '/admin/shop/dashboard',
      '/admin/shop/variants', '/admin/shop/shipping', '/admin/shop/returns', '/admin/shop/taxes',
      '/admin/shop?type=booking', '/admin/shop/products/new?type=booking', '/admin/shop/orders?type=booking', '/admin/shop/categories?type=booking',
      '/admin/shop/bookings/schedule', '/admin/shop/bookings/closures', '/admin/shop/bookings/settings',
      '/admin/lms/access', '/admin/users/settings', '/admin/users/settings?tab=legal', '/admin/users',
    ];
    const videoProviders = (siteConfig as { lmsVideoProviders?: readonly string[] }).lmsVideoProviders;
    if (videoProviders?.includes('cloudflare-stream')) pages.push('/admin/lms/video-settings');
    const storedText = [
      'SELECT name,description FROM boards',
      'SELECT field_label,description FROM board_fields',
      'SELECT title,body,excerpt FROM posts',
      'SELECT title,description FROM courses',
      'SELECT name,description FROM products',
      'SELECT title,description FROM forms',
      'SELECT display_name FROM admin_accounts',
    ].flatMap(sql => sqlite.prepare(sql).all().flatMap(row => Object.values(row)))
      .filter((value): value is string => typeof value === 'string' && /[가-힣]/.test(value))
      .sort((a, b) => b.length - a.length);
    for (const page of pages) {
      const response = await get(page, session);
      assert.equal(response.status, 200, page);
      assert.equal(response.headers.get('Content-Language'), 'en', page);
      const html = await response.text();
      assert.match(html, /<html lang="en">/, page);
      const unexpectedText = [...html.matchAll(/>([^<>]+)</g)]
        .map(match => match[1].trim())
        .filter(text => /[가-힣]/.test(text) && text !== '한국어')
        .filter(text => {
          const decoded = text.replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>');
          return /[가-힣]/.test(storedText.reduce((value, stored) => value.replaceAll(stored, ''), decoded));
        });
      assert.deepEqual([...new Set(unexpectedText)], [], page);
    }
    const signIn = await json('/api/admin/login', credentials);
    assert.equal(signIn.status, 200);
    const won = await get('/admin/settings', firstCookie(signIn));
    assert.equal(won.headers.get('Content-Language'), 'en');
    assert.match(await won.text(), /General settings/);
    assert.equal((await setLanguage('ko', '/admin/posts', session)).status, 303);
    assert.equal((await get('/admin/posts', session)).headers.get('Content-Language'), 'ko');
  } finally {
    close();
  }
});

test('translation applies only to authored text and leaves CSS data hooks stable', () => {
  const content = '게시글 제목';
  const view = withAdminLocale('en', () => adminHtml`<td data-label="게시물" title="게시글 제목"><strong>${content}</strong>저장</td>`);
  assert.equal(String(view), '<td data-label="게시물" data-label-en="Post" title="Post title"><strong>게시글 제목</strong>Save</td>');
  assert.equal(String(adminHtml`<p>저장</p>`), '<p>저장</p>');
  assert.doesNotThrow(() => new Script(localizedAdminClient(true)));
  const english = localizedAdminClient(true);
  assert.match(english, /Post order saved/);
  assert.doesNotMatch(english.replaceAll('가-힣', ''), /[가-힣]/);
});
