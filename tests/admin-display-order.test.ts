import assert from 'node:assert/strict';
import test from 'node:test';
import app from '../src/index.ts';
import { readDisplayOrder, updatedDisplayOrder } from '../src/admin/display-order.ts';

function fixture() {
  const settings = new Map([
    ['enabled_modules', JSON.stringify(['dashboard','modules','settings','shop','media','users','inquiries','posts','operations'])],
    ['admin_product_menu_types', '["booking"]'],
  ]);
  const actor = { username: 'test', role: 'super_admin', setup_completed: 1 };
  const DB = {
    prepare(sql: string) {
      return {
        values: [] as string[],
        bind(...params: string[]) { this.values = params; return this; },
        async first() {
          if (sql.includes('FROM admin_sessions')) return { ...actor, admin_settings: JSON.stringify(Object.fromEntries(settings)) };
          if (sql.includes("setting_key='enabled_modules'")) return { setting_value: settings.get('enabled_modules') };
          return null;
        },
        async all() {
          return { results: sql.includes('FROM site_settings') ? this.values.map(setting_key => ({ setting_key, setting_value: settings.get(setting_key) })) : [] };
        },
        run() {
          if (sql.startsWith('INSERT INTO site_settings')) settings.set(this.values[0], this.values[1]);
        },
      };
    },
    async batch(statements: {run(): void}[]) { return statements.map(statement => { statement.run(); return { results: [] }; }); },
  };
  const env = { DB, SESSION_HASH_SALT: 'local-test' };
  const request = (path: string, data?: object) => app.request('http://localhost' + path, {
    method: data ? 'POST' : 'GET',
    headers: { Origin: 'http://localhost', Cookie: 'admin_session=' + 'a'.repeat(64), 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
  }, env);
  return { settings, actor, request };
}

const ids = (page: string) => [...page.matchAll(/data-board-order-id="([^"]+)"/g)].map(m => m[1]);

test('menu groups and items persist separately from feature order and enabled flags', async () => {
  const { request, settings } = fixture();
  const saved = new Map(settings);
  const menu = ids(await (await request('/admin/modules?order=menu')).text());
  assert.deepEqual(menu.slice(0, 7), ['group-home','group-sales','shop-orders','product-booking','group-customers','forms','users']);
  const moved = [menu[0], ...menu.slice(4,7), menu[1], menu[3], menu[2], ...menu.slice(7)];
  const save = (previousIds: string[], ids: string[]) => request('/api/admin/modules/order/menu', { previousIds, ids });
  assert.equal((await save(menu, moved)).status, 200);
  assert.deepEqual(ids(await (await request('/admin/modules?order=menu')).text()), moved);
  assert.equal((await save(menu, menu)).status, 409);
  const features = ids(await (await request('/admin/modules?order=features')).text());
  assert.deepEqual(features.slice(0,3), ['forms','users','shop']);
  assert.ok(features.includes('product-booking') && features.includes('forms'));
  const reversed = [...features].reverse();
  assert.equal((await request('/api/admin/modules/order/features', { previousIds: features, ids: reversed })).status, 200);
  const page = await (await request('/admin/modules')).text();
  assert.match(page, /href="\/admin\/modules\?order=menu">관리자 메뉴 순서/);
  assert.match(page, /href="\/admin\/modules\?order=features">기능 구성 순서/);
  const nav = page.match(/<nav class="admin-nav"[\s\S]*?<\/nav>/)?.[0] ?? '';
  assert.match(nav, /고객 관리[\s\S]*판매 관리[\s\S]*예약 상품[\s\S]*주문 관리/);
  assert.doesNotMatch(nav, /신청 접수|강의 관리/);
  const flags = [...page.matchAll(/name="(modules|productMenuTypes)" value="([^"]+)"/g)].map(m => (m[1] === 'modules' ? '' : 'product-') + m[2]);
  assert.deepEqual(flags, reversed);
  for (const [key, value] of saved) assert.equal(settings.get(key), value);
});

test('reset clears only the selected order and features follow menu order until customized', async () => {
  const { request, settings } = fixture();
  settings.set('admin_product_menu_types', '["physical","booking","digital","service"]');
  const get = async (scope: string) => ids(await (await request('/admin/modules?order=' + scope)).text());
  const save = async (scope: string, previousIds: string[], ids: string[], reset = false) =>
    (await request('/api/admin/modules/order/' + scope, { previousIds, ids, reset })).status;
  const menu = await get('menu');
  const features = await get('features');
  assert.deepEqual(features, ['shop','product-booking','product-physical','product-digital','product-service','lms','forms','users','posts','media','operations']);
  const moved = [...menu];
  const i = moved.indexOf('product-booking');
  [moved[i], moved[i+1]] = [moved[i+1], moved[i]];
  assert.equal(await save('menu', menu, moved), 200);
  const aligned = await get('features');
  assert.deepEqual(aligned.slice(1,3), ['product-physical','product-booking']);
  const custom = [...aligned].reverse();
  assert.equal(await save('features', aligned, custom), 200);
  const editor = await (await request('/admin/modules?order=features')).text();
  assert.match(editor, /data-order-reset/);
  assert.equal(editor.match(/data-default-order="([^"]+)"/)?.[1], aligned.join(' '));
  assert.equal(await save('features', custom, features, true), 409);
  assert.equal(await save('features', custom, aligned, true), 200);
  assert.equal(settings.get('admin_feature_order'), '[]');
  assert.deepEqual(await get('menu'), moved);
  assert.deepEqual(await get('features'), aligned);
  assert.equal(await save('menu', moved, menu, true), 200);
  assert.equal(settings.get('admin_menu_order'), '[]');
  assert.deepEqual(await get('features'), features);
  assert.deepEqual(await get('menu'), menu);
});

test('saved menu order keeps existing entries when splitting courses and learners', async () => {
  const { request, settings } = fixture();
  settings.set('enabled_modules', JSON.stringify([...JSON.parse(settings.get('enabled_modules')!), 'lms']));
  settings.set('admin_menu_order', JSON.stringify(['group-home','group-customers','users','inquiries','group-learning','lms-operations','group-sales','product-booking','shop-orders']));
  const read = async () => ids(await (await request('/admin/modules?order=menu')).text());
  const before = await read();
  assert.deepEqual(before.slice(0,9), ['group-home','group-customers','users','forms','lms-students','group-sales','product-booking','shop-orders','product-vod']);
  assert.ok(!before.includes('group-learning') && !before.includes('lms-operations'));
  const moved = [...before];
  [moved[3], moved[4]] = [moved[4], moved[3]];
  [moved[7], moved[8]] = [moved[8], moved[7]];
  assert.equal((await request('/api/admin/modules/order/menu', { previousIds: before, ids: moved })).status, 200);
  assert.deepEqual(await read(), moved);
  const features = await (await request('/admin/modules?order=features')).text();
  assert.equal(ids(features).filter(id => id === 'lms').length, 1);
});

test('order validation rejects unknown, repeated and misplaced IDs and preserves hidden entries', () => {
  const rows = [{ id: 'a', label: 'A', items: [{ id: 'x', label: 'X' }] }, { id: 'b', label: 'B' }];
  const previous = ['a','x','b'];
  for (const next of [['a','b','x'], ['a','x','x'], ['a','x','unknown'], ['a'], null]) {
    assert.equal(updatedDisplayOrder(rows, [], previous, next), null);
  }
  assert.deepEqual(updatedDisplayOrder(rows, ['a','x','hidden','b'], previous, ['b','a','x']), ['b','a','hidden','x']);
  assert.deepEqual(readDisplayOrder('invalid'), []);
});

test('only super admins can manage display order', async () => {
  const { request, actor, settings } = fixture();
  actor.role = 'viewer';
  for (const scope of ['menu', 'features']) {
    assert.ok([403,404].includes((await request('/admin/modules?order=' + scope)).status));
    assert.ok([403,404].includes((await request('/api/admin/modules/order/' + scope, {})).status));
  }
  assert.equal(settings.size, 2);
});
