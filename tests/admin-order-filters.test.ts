import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import app from '../src/index.ts';

function orderFixture() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE orders(id TEXT, order_number TEXT, workflow_status TEXT, total_amount INT, created_at INT, user_id TEXT, customer_snapshot_cipher TEXT, currency TEXT);
    CREATE TABLE order_items(id TEXT, order_id TEXT, product_name TEXT, quantity INT, product_type TEXT, requires_shipping INT);
    CREATE TABLE order_item_bookings(order_item_id TEXT, order_id TEXT, visit_date TEXT, session_time TEXT, attendance TEXT DEFAULT 'pending');
    CREATE TABLE order_item_course_snapshots(order_item_id TEXT);
    CREATE TABLE users(id TEXT, email TEXT);
    CREATE TABLE payments(id TEXT, order_id TEXT, provider TEXT, status TEXT, refund_pending_amount INT, created_at INT);
    CREATE TABLE refunds(order_id TEXT, status TEXT);
    INSERT INTO order_items VALUES
      ('a','a','오프라인 수업',1,'no_shipping',0), ('b','b','오프라인 수업',1,'no_shipping',0),
      ('c','c','상담',1,'no_shipping',0), ('d','d','온라인 강의',1,'digital',0),
      ('e','e','PDF',1,'digital',0), ('f','f','배송 상품',1,'physical',1),
      ('g','f','PDF',1,'digital',0);
    INSERT INTO orders SELECT DISTINCT order_id, 'TEST-'||order_id,
      CASE WHEN order_id='a' THEN 'pending_payment' ELSE 'paid' END, 30000,
      unixepoch('2026-12-01 15:00:00')*1000, NULL,NULL,'KRW' FROM order_items;
    INSERT INTO order_item_bookings(order_item_id,order_id,visit_date,session_time) VALUES ('a','a','2027-01-02','10:00'), ('b','b','2027-01-03','14:00');
    INSERT INTO order_item_course_snapshots VALUES ('d');
    INSERT INTO payments VALUES ('1','a','manual','requested',0,1),('2','a','manual','requested',0,2);
    INSERT INTO refunds VALUES ('c','requested');
  `);
  const enabled = new Set(['dashboard','shop','lms','settings','media','modules','users']);
  const types = new Set(['booking','physical','digital','service']);
  const DB = {
    batch(queries: {all(): Promise<unknown>}[]) { return Promise.all(queries.map(q => q.all())); },
    prepare(sql: string) {
      assert.match(sql.trim(), /^SELECT/i);
      return {
        args: [] as (string | number)[],
        bind(...args: (string | number)[]) { this.args = args; return this; },
        async first() {
          if (sql.includes('FROM admin_sessions')) return { username: 'test', role: 'super_admin', setup_completed: 1,
            admin_settings: JSON.stringify({ enabled_modules: JSON.stringify([...enabled]), admin_product_menu_types: JSON.stringify([...types]) }) };
          if (sql.includes('site_settings')) return { setting_value: JSON.stringify(sql.includes('enabled_modules') ? [...enabled] : [...types]) };
          if (sql.includes('FROM orders o')) return db.prepare(sql).get(...this.args);
          return null;
        },
        async all() {
          if (sql.includes('site_settings')) return { results: [{ setting_key: 'admin_product_menu_types', setting_value: JSON.stringify([...types]) }] };
          return { results: sql.includes('FROM orders o') ? db.prepare(sql).all(...this.args) : [] };
        },
      };
    },
  };
  const request = (path: string) => app.request('http://localhost' + path, {
    headers: { Cookie: 'admin_session=' + 'b'.repeat(64) },
  }, { DB, SESSION_HASH_SALT: 'test' });
  return { request, types, enabled, db };
}

test('order list and CSV agree on product type, status, KST order day and visit day', async () => {
  const { request } = orderFixture();
  for (const [query, expected] of [
    ['type=booking', 'ab'], ['type=service', 'c'], ['type=vod', 'd'], ['type=digital', 'ef'], ['type=physical', 'f'],
    ['type=booking&status=pending_payment', 'a'], ['type=booking&status=paid', 'b'],
    ['type=booking&from=2026-12-02&to=2026-12-02', 'ab'], ['type=booking&to=2026-12-01', ''],
    ['type=booking&dateBy=visit&from=2027-01-02&to=2027-01-02', 'a'],
    ['type=booking&dateBy=visit&from=2027-01-03&status=pending_payment', ''],
    ['group=cancel', 'c'], ['type=service&group=cancel', 'c'],
  ]) {
    for (const path of ['/admin/shop/orders?', '/admin/shop/orders/export.csv?']) {
      const response = await request(path + query);
      assert.equal(response.status, 200);
      const text = await response.text();
      const found = [...text.matchAll(/TEST-([a-f])/g)].map(m => m[1]);
      assert.equal([...new Set(found)].sort().join(''), expected, path + query);
      if (path.includes('csv')) assert.equal(found.length, expected.length);
    }
  }
});

test('filter tabs respect module visibility and carry valid filters to other views', async () => {
  const { request, types, enabled } = orderFixture();
  const page = await (await request('/admin/shop/orders?type=booking&status=paid&dateBy=visit&from=2027-01-03')).text();
  assert.match(page, /orders\/export.csv\?type=booking&amp;status=paid&amp;from=2027-01-03&amp;dateBy=visit/);
  assert.match(page, /bookings\/schedule\?date=2027-01-03/);
  assert.match(page, /orders\?type=service&amp;status=paid"/);
  assert.match(page, /<option value="visit" selected>/);
  types.delete('booking');
  enabled.delete('lms');
  const hidden = await (await request('/admin/shop/orders')).text();
  assert.doesNotMatch(hidden, /orders\?type=(booking|vod)|예약 현황|휴무일/);
});

test('order shortcuts and exports filter the recorded outcome, including mixed carts', async()=>{
  const {request,db}=orderFixture();
  db.exec(`UPDATE orders SET workflow_status='completed' WHERE id IN ('a','b');
    UPDATE order_item_bookings SET attendance=CASE WHEN order_id='a' THEN 'attended' ELSE 'no_show' END;
    CREATE TABLE course_access_grants(source_type TEXT,source_id TEXT);
    INSERT INTO course_access_grants VALUES('order','d');
    CREATE TABLE audit_logs(target_type TEXT,target_id TEXT,action TEXT);
    INSERT INTO audit_logs VALUES('order_item','g','digital.download');`);
  for(const [type,status,expected] of [
    ['booking','attended','a'],['booking','no_show','b'],['digital','downloaded','f'],
    ['vod','issued','d'],['service','paid,preparing','c'],['physical','shipped',''],
  ]){
    for(const path of ['/admin/shop/orders?','/admin/shop/orders/export.csv?']){
      const response=await request(path+new URLSearchParams({type,status}));
      assert.equal(response.status,200);
      const text=await response.text();
      assert.equal([...new Set(Array.from(text.matchAll(/TEST-([a-f])/g),m=>m[1]))].sort().join(''),expected,type+' '+status);
    }
  }
});
