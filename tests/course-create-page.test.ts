import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { Hono } from 'hono';
import { ADMIN_CLIENT_JS } from '../src/admin/client.ts';
import { courseEditorPage, coursesPage, courseInputResult, courseSlugFromTitle, uniqueCourseSlug, registerLmsAdminApi } from '../src/modules/lms/admin.ts';
import type { AppEnv } from '../src/types.ts';

test('강의 목록의 등록 버튼은 옆 패널 대신 전체 화면 등록 페이지로 이동한다', () => {
  const page = String(coursesPage([], 1, 0, 30));
  assert.match(page, /<a class="button" href="\/admin\/lms\/courses\/new">강의 등록<\/a>/);
  assert.ok(!page.includes('data-admin-drawer-open="course-create"'));
  assert.ok(!page.includes('id="course-create"'));
});

test('새 강의 주소는 자동 생성되고 편집에서 주소를 바꿀 수 있다', () => {
  const page = String(courseEditorPage());
  assert.match(page, /<h2>강의 등록<\/h2>/);
  assert.doesNotMatch(page, /name="slug"/);
  assert.match(page, /aria-labelledby="course-address-heading"[^>]*>[\s\S]*?강의명으로 주소를 자동 생성합니다/);
  assert.match(page, /data-course-save>강의 등록/);
  assert.equal((page.match(/role="tab"/g)||[]).length,2);
  assert.match(page, /data-lesson-add>새 차시 추가/);
  assert.match(page, /<template data-lesson-template>/);
  const editing = String(courseEditorPage({ id: 'c'.repeat(32), slug: 'course', title: '강의', description: '', status: 'draft', access_type: 'free', image_key: null, created_at: 1, updated_at: 1 }));
  assert.match(editing, /<section[^>]*aria-labelledby="course-image-heading"[^>]*>[\s\S]*?name="image_key"[\s\S]*?<\/section>/);
  assert.doesNotMatch(editing, /<summary>(대표 이미지|강의 주소)<\/summary>/);
  assert.match(editing, /<input id="course-slug" name="slug" value="course" pattern="\[a-z0-9\\-\]\+" required\/>/);
});

test('강의명에서 영문 주소를 만들고 영문이 없으면 course를 쓴다', () => {
  assert.equal(courseSlugFromTitle('SAT Reading & Writing 입문반'), 'sat-reading-writing');
  assert.equal(courseSlugFromTitle('  TOEFL  실전 2026 '), 'toefl-2026');
  assert.equal(courseSlugFromTitle('토플 기초반'), 'course');
  assert.equal(courseSlugFromTitle('a'.repeat(120)).length, 80);
});

test('중복 주소는 -2, -3으로 증가하고 길이를 제한한다', async () => {
  const rows = ['sat', 'sat-2', 'b'.repeat(100)];
  const db = { prepare() { return { args: [] as unknown[], bind(...args: unknown[]) { this.args = args; return this; }, async all() { const prefix = String(this.args[1]); return { results: rows.filter(slug => slug.startsWith(prefix)).map(slug => ({ slug })) }; } }; } } as unknown as D1Database;
  assert.equal(await uniqueCourseSlug(db, 'sat'), 'sat-3');
  assert.equal(await uniqueCourseSlug(db, 'new'), 'new');
  const long = await uniqueCourseSlug(db, 'b'.repeat(100));
  assert.equal(long.length, 100);
  assert.ok(long.endsWith('-2'));
});

test('강의 입력 오류는 고칠 항목을 한국어로 알려준다', () => {
  const base = { title: 'SAT 입문반', description: '', status: 'draft', access_type: 'free', image_key: '', product_id: '' };
  assert.equal(courseInputResult({ ...base, slug: '' }, true).input?.slug, '');
  assert.match(courseInputResult({ ...base, slug: '' }, false).message ?? '', /강의 주소를 입력/);
  assert.match(courseInputResult({ ...base, slug: 'https://vimeo.com/123' }, true).message ?? '', /영문 소문자, 숫자, 하이픈.*영상 주소는 차시/);
  assert.match(courseInputResult({ ...base, slug: 'ok', title: 'A' }, true).message ?? '', /강의명/);
  assert.equal(courseInputResult({ ...base, slug: 'sat-basic' }, true).input?.slug, 'sat-basic');
});

test('강의를 새로 등록하면 차시 구성 탭으로 이동한다', () => {
  assert.ok(ADMIN_CLIENT_JS.includes("location.href='/admin/lms/courses/'+result.id+'?tab=lessons&created=1'"));
});

function courseApi() {
  const slugs = new Set(['sat-reading-writing']);
  const inserted: string[] = [];
  const statement = (sql: string) => ({ sql, args: [] as unknown[], bind(...args: unknown[]) { this.args = args; return this; }, async all() { const prefix = String(this.args[1] ?? ''); return { results: [...slugs].filter(slug => slug.startsWith(prefix)).map(slug => ({ slug })) }; }, async run() { return { meta: { changes: 1 } }; }, async first() { return sql.includes('FROM courses c WHERE c.id=?')?{id:this.args[0]}:null; } });
  const db = { prepare: statement, async batch(statements: Array<{ sql: string; args: unknown[] }>) {
    const [first] = statements;
    if (first.sql.startsWith('INSERT INTO courses')) { const slug = String(first.args[1]); if (slugs.has(slug)) throw new Error('D1_ERROR: UNIQUE constraint failed: courses.slug: SQLITE_CONSTRAINT'); slugs.add(slug); inserted.push(slug); }
    if (first.sql.startsWith('UPDATE courses')) { const slug = String(first.args[0]); if (slugs.has(slug)) throw new Error('D1_ERROR: UNIQUE constraint failed: courses.slug: SQLITE_CONSTRAINT'); }
    return statements.map(() => ({ meta: { changes: 1 } }));
  } };
  const app = new Hono<AppEnv>();
  app.use('*', async (c, next) => { c.set('enabledModuleIds', new Set(['lms'])); c.set('adminActor', { username: 'admin', role: 'owner' } as never); await next(); });
  registerLmsAdminApi(app);
  const send = (method: string, path: string, body: Record<string, unknown>) => app.request(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, { DB: db } as never);
  return { send, inserted };
}

test('주소를 비우고 등록하면 강의명으로 주소를 만들고 겹치면 번호를 붙인다', async () => {
  const { send, inserted } = courseApi();
  const base = { title: 'SAT Reading & Writing 입문반', description: '', status: 'draft', access_type: 'free', image_key: '', product_id: '', slug: '' };
  assert.equal((await send('POST', '/api/admin/lms/courses', base)).status, 201);
  assert.equal((await send('POST', '/api/admin/lms/courses', { ...base, title: '토플 기초반' })).status, 201);
  assert.deepEqual(inserted, ['sat-reading-writing-2', 'course']);
});

test('직접 입력한 주소가 겹치거나 형식이 틀리면 이유를 알려준다', async () => {
  const { send } = courseApi();
  const base = { title: 'SAT 입문반', description: '', status: 'draft', access_type: 'free', image_key: '', product_id: '' };
  const conflict = await send('POST', '/api/admin/lms/courses', { ...base, slug: 'sat-reading-writing' });
  assert.equal(conflict.status, 409);
  assert.match((await conflict.json() as { message: string }).message, /이미 사용 중인 강의 주소/);
  const invalid = await send('POST', '/api/admin/lms/courses', { ...base, slug: 'https://vimeo.com/123' });
  assert.equal(invalid.status, 400);
  assert.match((await invalid.json() as { message: string }).message, /영상 주소는 차시 구성 탭/);
  const update = await send('PATCH', '/api/admin/lms/courses/' + 'c'.repeat(32), { ...base, slug: 'sat-reading-writing' });
  assert.equal(update.status, 409);
});

test('강의를 새로 등록하면 이동하기 전에 저장 전 변경 표시를 지워 나가기 경고가 뜨지 않는다', async () => {
  const start = ADMIN_CLIENT_JS.indexOf('const courseForm=');
  const end = ADMIN_CLIENT_JS.indexOf("\nall('[data-course-delete]')", start);
  const calls: string[] = [];
  let submit: ((event: { preventDefault(): void }) => Promise<void>) | undefined;
  const attributes = new Map<string, string>();
  const form = {
    dataset: { id: '' },
    addEventListener(_: string, handler: typeof submit) { submit = handler; },
    getAttribute(name: string) { return attributes.get(name); },
    setAttribute(name: string, value: string) { attributes.set(name, value); },
    removeAttribute(name: string) { attributes.delete(name); },
  };
  const location = { set href(value: string) { calls.push('navigate:' + value); } };
  const context = {
    one: (selector: string) => selector === '[data-course-form]' ? form : null,
    all: (selector: string) => selector === '[data-rich-editor]' ? [{_richSync: () => calls.push('sync description')}] : [],
    FormData: class { constructor() { return [['title', '강의']]; } }, Object, JSON, location,
    request: async () => ({ id: 'abc' }), setAdminDirty: (_: unknown, dirty: boolean) => calls.push('dirty:' + dirty),
    message: () => calls.push('message'), notify: () => calls.push('notify'),
  };
  vm.runInNewContext(ADMIN_CLIENT_JS.slice(start, end), context);
  await submit!({ preventDefault() {} });
  assert.deepEqual(calls, ['sync description', 'dirty:false', "navigate:/admin/lms/courses/abc?tab=lessons&created=1"]);
});

test('새 차시의 퀴즈 설정은 차시 상태와 구분해 전송한다', () => {
  const start = ADMIN_CLIENT_JS.indexOf('function lessonFormData(');
  const end = ADMIN_CLIENT_JS.indexOf("courseForm?.addEventListener", start);
  const quiz = { dataset: {} as { edited?: string } };
  const fields = [
    ['title', '차시 제목'], ['quiz_title', ''], ['quiz_status', 'published'], ['quiz_pass_percent', '80'],
    ['question_0_prompt', '<p><br></p>'], ['question_0_option_0', '정답'],
  ];
  const context = {
    all: (selector: string) => selector === '[data-question-index]' ? [{}] : [],
    one: (selector: string) => selector === '[data-lesson-quiz-draft]' ? quiz : null,
    FormData: class { constructor() { return fields; } },
  };
  const readLesson = vm.runInNewContext(ADMIN_CLIENT_JS.slice(start, end) + 'lessonFormData', context) as (form: object) => Record<string, unknown>;
  assert.equal(readLesson({}).quiz, undefined);
  fields.find(([name]) => name === 'question_0_prompt')![1] = '<p><strong>확인 문제</strong></p>';
  const data = readLesson({});
  assert.equal(data.status, 'draft');
  assert.equal(data.quiz_status, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(data.quiz)), {
    title: '차시 제목', status: 'published', pass_percent: '80', question_count: 1,
    question_0_prompt: '<p><strong>확인 문제</strong></p>', question_0_option_0: '정답',
  });
});

test('저장 후 다른 페이지로 이동하는 관리자 폼은 이동 전에 변경 표시를 지운다', () => {
  for (const [form, navigation] of [
    ['form', "location.assign('/admin/shop?product=' + encodeURIComponent(result.id)"],
    ['boardForm', "location.href=editing?location.href:"],
    ['adminCreateForm', "const url=new URL(location.href);url.searchParams.delete('drawer')"],
  ]) {
    const at = ADMIN_CLIENT_JS.indexOf(navigation);
    assert.ok(at > 0, navigation);
    assert.match(ADMIN_CLIENT_JS.slice(at - 80, at), new RegExp(`setAdminDirty\\(${form},\\s*false\\);`));
  }
  assert.match(ADMIN_CLIENT_JS, /showAdminSaveModal=\(form,text,onClose,[^\n]*setAdminDirty\(form,false\)[^\n]*onClose\?\.\(\)/);
  assert.ok(ADMIN_CLIENT_JS.includes("showAdminSaveModal(form,'관리자 정보를 저장했습니다.',()=>location.assign(url))"));
  assert.ok(ADMIN_CLIENT_JS.includes("showAdminSaveModal(form,'회원 정보를 저장했습니다.',()=>location.reload())"));
});
