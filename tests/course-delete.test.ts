import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { Hono } from 'hono';
import { ADMIN_CLIENT_JS } from '../src/admin/client.ts';
import { ADMIN_STYLES } from '../src/admin/assets.ts';
import { courseEditorPage, coursesPage, registerLmsAdminApi } from '../src/modules/lms/admin.ts';
import type { AppEnv } from '../src/types.ts';

const course = { id: 'c'.repeat(32), slug: 'sat', title: 'SAT "입문"', description: '', status: 'draft', access_type: 'free', image_key: null, created_at: 1, updated_at: 1, lesson_count: 3, enrollment_count: 0 } as Parameters<typeof coursesPage>[0][number];

test('강의 목록의 각 행에 편집과 삭제 버튼을 둔다', () => {
  const page = String(coursesPage([course], 1, 1, 30));
  assert.match(page, /<div class="table-row-actions"><a class="table-action" href="?\/admin\/lms\/courses\/c{32}"?>편집<\/a><button class="table-action danger" type="button" data-course-delete data-id="c{32}" data-title="SAT &quot;입문&quot;" data-lessons="3" data-enrollments="0">삭제<\/button><\/div>/);
  assert.match(ADMIN_STYLES, /\.admin-body \.admin-table td\{[^}]*text-align:center/);
  assert.match(ADMIN_STYLES, /:is\(\.table-action,\.button\.ghost\)\{background:var\(--admin-accent-soft\)\}/);
  assert.match(ADMIN_STYLES, /:is\(\.table-action\.danger,\.button\.danger-text\)\{[^}]*background:var\(--admin-danger-soft\)/);
});

function deleteApi(state: { course: boolean; enrollments: number }) {
  const runs: Array<{ sql: string; args: unknown[] }> = [];
  const statement = (sql: string) => ({
    sql, args: [] as unknown[],
    bind(...args: unknown[]) { this.args = args; return this; },
    async first() {
      if (sql.includes('FROM courses')) return state.course ? { id: course.id, title: course.title } : null;
      if (sql.includes('FROM enrollments')) return { count: state.enrollments };
      return null;
    },
    async run() { runs.push({ sql: this.sql, args: this.args }); return { meta: { changes: 1 } }; },
  });
  const db = {
    prepare: statement,
    async batch(statements: Array<{ sql: string; args: unknown[] }>) {
      runs.push(...statements.map(({ sql, args }) => ({ sql, args })));
      return statements.map(({ sql }) => ({ meta: { changes: sql.startsWith('DELETE FROM courses') ? (state.course && !state.enrollments ? 1 : 0) : 1 } }));
    },
  };
  const app = new Hono<AppEnv>();
  app.use('*', async (c, next) => { c.set('enabledModuleIds', new Set(['lms'])); c.set('adminActor', { username: 'admin', role: 'owner' } as never); await next(); });
  registerLmsAdminApi(app);
  const send = () => app.request('/api/admin/lms/courses/' + course.id, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: '{}' }, { DB: db } as never);
  return { send, runs };
}

test('수강 기록이 없는 강의는 차시와 함께 삭제한다', async () => {
  const { send, runs } = deleteApi({ course: true, enrollments: 0 });
  const response = await send();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  const remove = runs.find(run => run.sql.startsWith('DELETE FROM courses'));
  assert.ok(remove, 'course delete statement');
  assert.match(remove.sql, /WHERE id=\? AND NOT EXISTS\(SELECT 1 FROM enrollments WHERE course_id=\?\)/);
  assert.deepEqual(remove.args, [course.id, course.id, course.id]);
  assert.ok(runs.some(run => /^DELETE FROM lessons WHERE course_id=\? AND NOT EXISTS\(SELECT 1 FROM enrollments WHERE course_id=\?\)/.test(run.sql)));
  assert.ok(runs.some(run => run.sql.startsWith('DELETE FROM media_usages') && run.args.includes(course.id)));
  assert.ok(runs.some(run => run.sql.includes('audit') && run.args.includes('course.delete')));
});

test('강의를 삭제하면 그 강의만 판매하던 상품도 강의 링크가 끊기기 전에 함께 지운다', async () => {
  const { send, runs } = deleteApi({ course: true, enrollments: 0 });
  assert.equal((await send()).status, 200);
  const at = (pattern: RegExp) => runs.findIndex(run => pattern.test(run.sql));
  const courseDelete = at(/^DELETE FROM courses/);
  const productDelete = at(/^DELETE FROM products WHERE id IN/);
  assert.ok(productDelete >= 0 && productDelete < courseDelete, 'own sale product is removed before course links cascade');
  const sql = runs[productDelete].sql;
  assert.match(sql, /COALESCE\(v\.is_pass,0\)=0/);
  assert.match(sql, /NOT EXISTS\(SELECT 1 FROM course_products other WHERE other\.product_id=cp\.product_id AND other\.course_id<>cp\.course_id\)/);
  assert.match(sql, /NOT EXISTS\(SELECT 1 FROM order_items oi WHERE oi\.product_id=cp\.product_id\)/);
  assert.match(sql, /NOT EXISTS\(SELECT 1 FROM enrollments WHERE course_id=\?\)/);
  for (const table of ['cart_items', 'inventory_reservations', 'inventory_movements']) {
    const index = at(new RegExp('^DELETE FROM ' + table + ' WHERE product_id IN'));
    assert.ok(index >= 0 && index < productDelete, table + ' rows are cleared before the product');
  }
  const archive = at(/^UPDATE products SET status='archived'/);
  assert.ok(archive >= 0 && archive < productDelete, 'a sale product kept for order history is archived');
  assert.ok(runs.some(run => /^DELETE FROM media_usages WHERE owner_type='product'/.test(run.sql)));
});

test('수강 기록이 있는 강의는 삭제하지 않고 판매 종료를 안내한다', async () => {
  const { send, runs } = deleteApi({ course: true, enrollments: 2 });
  const response = await send();
  assert.equal(response.status, 409);
  const body = await response.json() as { error: string; message: string };
  assert.equal(body.error, 'course_has_enrollments');
  assert.match(body.message, /수강 기록이 있는 강의\(2명\)는 삭제할 수 없습니다.*판매 종료/);
  assert.equal(runs.length, 0);
});

test('없는 강의는 404를 돌려준다', async () => {
  const { send } = deleteApi({ course: false, enrollments: 0 });
  assert.equal((await send()).status, 404);
});

test('삭제 버튼은 확인창에서 강의명과 차시 수를 보여주고 성공하면 목록을 새로 고친다', async () => {
  const start = ADMIN_CLIENT_JS.indexOf("all('[data-course-delete]')");
  assert.ok(start > 0);
  const end = ADMIN_CLIENT_JS.indexOf('\n', start);
  let click: (() => Promise<void>) | undefined;
  const button = { dataset: { id: course.id, title: '강의A', lessons: '3', enrollments: '0' }, disabled: false, addEventListener(_: string, handler: typeof click) { click = handler; } };
  const calls: string[] = [];
  const context = {
    all: () => [button], encodeURIComponent,
    confirmAdminDelete: async (title: string, message: string, onConfirm: () => Promise<unknown>) => { calls.push(title, message); await onConfirm(); return true; },
    request: async (url: string, options: { method: string }) => { calls.push(options.method + ' ' + url); return { ok: true }; },
    location: { reload: () => calls.push('reload') },
  };
  vm.runInNewContext(ADMIN_CLIENT_JS.slice(start, end), context);
  await click!();
  assert.equal(calls[0], "'강의A' 강의를 삭제하시겠습니까?");
  assert.match(calls[1], /차시 3개.*함께 삭제.*복구할 수 없습니다/);
  assert.equal(calls[2], 'DELETE /api/admin/lms/courses/' + course.id);
  assert.equal(calls[3], 'reload');
  assert.equal(button.disabled, true);
});

test('강의 편집 기본 정보 탭 오른쪽 사이드바 아래에 강의 삭제 버튼을 두고 새 강의 등록에는 두지 않는다', () => {
  const lessons = [{ id: 'l1' }, { id: 'l2' }] as Parameters<typeof courseEditorPage>[1];
  const page = String(courseEditorPage(course, lessons));
  const basic = page.slice(page.indexOf('id="course-panel-basic"'), page.indexOf('id="course-panel-lessons"'));
  assert.match(basic, /<div class="course-editor-danger-actions">\s*<button class="button danger small" type="button" data-course-delete data-id="c{32}" data-title="SAT &quot;입문&quot;" data-lessons="2" data-redirect="\/admin\/lms">강의 삭제<\/button>\s*<\/div>\s*<\/aside>\s*<\/div>\s*<\/form>/);
  assert.ok(!String(courseEditorPage()).includes('data-course-delete'));
  // Same layout as the product editor: title and description in the main card, settings and featured image in the sidebar.
  const main = basic.slice(basic.indexOf('class="admin-editor-main"'), basic.indexOf('class="admin-inspector"'));
  const sidebar = basic.slice(basic.indexOf('class="admin-inspector"'));
  assert.match(page, /<div class="admin-editor-layout course-basic-layout" id="course-panel-basic"/);
  assert.match(main, /class="field editor-title-field"><label for="course-title">/);
  assert.match(main, /class="field editor-description-field"/);
  for (const id of ['course-sale-settings', 'course-status', 'course-duration', 'course-slug', 'course-image-heading']) assert.match(sidebar, new RegExp('id="' + id + '"'));
  assert.ok(sidebar.indexOf('id="course-sale-settings"') < sidebar.indexOf('id="course-image-heading"'));
  assert.match(ADMIN_STYLES, /\.admin-body \.course-editor-danger-actions\{display:flex;justify-content:flex-end;[^}]*\}/);
});

test('편집 화면에서 강의를 삭제하면 변경 표시를 지우고 강의 목록으로 이동한다', async () => {
  const start = ADMIN_CLIENT_JS.indexOf("all('[data-course-delete]')");
  const end = ADMIN_CLIENT_JS.indexOf('\n', start);
  let click: (() => Promise<void>) | undefined;
  const form = { id: 'course-form' };
  const button = { dataset: { id: course.id, title: '강의A', lessons: '2', redirect: '/admin/lms' }, disabled: false, closest: () => form, addEventListener(_: string, handler: typeof click) { click = handler; } };
  const calls: string[] = [];
  const context = {
    all: () => [button], encodeURIComponent,
    confirmAdminDelete: async (_title: string, _message: string, onConfirm: () => Promise<unknown>) => { await onConfirm(); return true; },
    request: async () => ({ ok: true }),
    setAdminDirty: (target: unknown, dirty: boolean) => calls.push(`dirty:${target === form}:${dirty}`),
    location: { reload: () => calls.push('reload'), set href(value: string) { calls.push('navigate:' + value); } },
  };
  vm.runInNewContext(ADMIN_CLIENT_JS.slice(start, end), context);
  await click!();
  assert.deepEqual(calls, ['dirty:true:false', 'navigate:/admin/lms']);
});
