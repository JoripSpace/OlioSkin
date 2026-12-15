import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { postSlugValue, slugValue } from '../src/lib/validation.ts';
import { readPostInput, uniquePostSlug, saveWithUniquePostSlug } from '../src/modules/posts/service.ts';
import { CLIENT_JS } from '../src/client.ts';
import worker from '../src/index.ts';

test('빈 슬러그는 제목에서 만들고 기존 슬러그를 생략하면 보존한다', () => {
  const data = {title: '서울 세무사회_특강', body: '본문 안내', slug: ''};
  assert.equal(readPostInput(data)?.slug, '서울-세무사회_특강');
  assert.equal(readPostInput({...data, slug: '  '})?.slug, '서울-세무사회_특강');
  const current = {...readPostInput({...data, slug: '기존-주소'})!, id: 42, published_at: null};
  assert.equal(readPostInput({title: data.title, body: data.body}, current)?.slug, '기존-주소');
});

test('중복은 -1, -2로 증가하고 자신을 제외하며 길이를 제한한다', async () => {
  const rows = [{id: 1, slug: '특강'}, {id: 2, slug: '특강-1'}];
  const db = {prepare() {return {exclude: 0, bind(id: number) {this.exclude = id; return this;}, async all() {return {results: rows.filter(row => row.id !== this.exclude)};}};}} as unknown as D1Database;
  assert.equal(await uniquePostSlug(db, '특강'), '특강-2');
  assert.equal(await uniquePostSlug(db, '특강', 1), '특강');
  assert.equal(await uniquePostSlug(db, '새글'), '새글');
  rows.push({id: 3, slug: '가'.repeat(100)});
  const slug = await uniquePostSlug(db, '가'.repeat(100));
  assert.equal(slug.length, 100);
  assert.ok(slug.endsWith('-1'));
});

test('동시에 저장해 충돌해도 다음 번호로 재시도하고 다른 오류는 재시도하지 않는다', async () => {
  const rows: {slug: string}[] = [];
  const db = {prepare() {return {bind() {return this;}, async all() {return {results: rows};}};}} as unknown as D1Database;
  const input = {slug: '특강'};
  let attempts = 0;
  await saveWithUniquePostSlug(db, input, 0, async () => {
    if (++attempts < 3) {rows.push({slug: input.slug}); throw new Error('UNIQUE constraint failed: posts.slug');}
    return true;
  });
  assert.equal(input.slug, '특강-2');
  assert.equal(attempts, 3);
  let failures = 0;
  await assert.rejects(saveWithUniquePostSlug(db, {slug: '새글'}, 0, async () => {failures++; throw new Error('database unavailable');}));
  assert.equal(failures, 1);
});

test('한글과 밑줄을 저장하고 분해된 한글을 NFC로 통일한다', () => {
  assert.equal(postSlugValue('세제개편_특강-2026'), '세제개편_특강-2026');
  assert.equal(postSlugValue('서울'.normalize('NFD')), '서울');
  assert.ok(readPostInput({slug: '세제개편_특강', title: '특강 안내', body: '본문 안내'}));
  assert.equal(slugValue('게시판_한글'), null);
  for (const slug of ['a/b', '../a', 'a?b', 'a#b', '%ED%95%9C', 'a b', '가'.repeat(101)]) {
    assert.equal(postSlugValue(slug), null);
  }
});

test('제목 자동 생성에서 한글과 밑줄을 보존한다', () => {
  const start = CLIENT_JS.indexOf('const normalizePostSlug=');
  const end = CLIENT_JS.indexOf('const slugFromTitle=', start);
  const normalize = vm.runInNewContext(CLIENT_JS.slice(start, end) + ';normalizePostSlug');
  assert.equal(normalize('서울지방세무사회 세제개편안_특강'), '서울지방세무사회-세제개편안_특강');
  assert.equal(normalize('한글_'), '한글_');
});

test('인코딩된 한글 공개 URL을 디코딩해 DB에서 조회한다', async () => {
  for (const base of ['/notices/', '/cases/']) {
    let queried = false;
    const db = {prepare(sql: string) {
      let boundValues: unknown[] = [];
      return {bind(...values: unknown[]) {
        boundValues = values;
        if (sql.includes('WHERE slug=?')) {
          if (sql.includes('FROM posts')) {
            assert.equal(values[0], '한글_특강'); queried = true;
          }
        }
        return this;
      }, async first() {
        if (sql.includes('FROM boards')) return {
          slug: String(boundValues[0]), name: '공개 게시판', board_type: boundValues[0] === 'case' ? 'case' : 'post', description: '', enabled: 1,
          admin_menu_posts_enabled: 0, categories_enabled: 1, comments_enabled: 0,
          attachments_enabled: 1, private_enabled: 0, member_only: 0, paid_access_enabled: 0,
          search_enabled: 1, write_access: 'admin', comment_access: 'disabled', approval_policy: 'none',
          posts_per_page: 20, default_sort: 'updated_desc', date_format: 'YYYY.MM.DD', editor_type: 'plain',
          max_attachment_bytes: 10485760, captcha_enabled: 0, seo_title: '', seo_description: '', created_at: 0, updated_at: 0,
        };
        return null;
      }, async all() {return {results: []};}, async run() {return {};}};
    }};
    const response = await worker.fetch(new Request('http://127.0.0.1' + base + encodeURIComponent('한글_특강')), {DB: db} as any, {} as any);
    assert.equal(response.status, 404);
    assert.ok(queried);
  }
});
