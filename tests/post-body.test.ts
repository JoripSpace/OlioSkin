import assert from 'node:assert/strict';
import test from 'node:test';
import { readPostInput } from '../src/modules/posts/service.ts';
const input = (body: string) => ({ slug: 'sample', title: '테스트 게시글', body });
test('짧은 본문의 HTML이 30,000자를 넘어도 저장한다', () => {
  const body = '<p>' + '<span style="color:#123456">가</span>'.repeat(1200) + '</p>';
  assert.ok(body.length > 30000);
  assert.ok(readPostInput(input(body)));
});
test('이미지 주소를 본문 글자 수에서 제외하고 보존한다', () => {
  const body = '<p>사진 안내</p>' + '<img src="/media/site/uploads/example.webp" alt="사진">'.repeat(1000);
  const result = readPostInput(input(body));
  assert.ok(result);
  assert.equal((result.body.match(/<img/g) || []).length, 1000);
});
test('실제 텍스트 30,000자 경계와 HTML 크기 상한을 검사한다', () => {
  assert.ok(readPostInput(input('<p>' + '가'.repeat(30000) + '</p>')));
  assert.equal(readPostInput(input('<p>' + '가'.repeat(30001) + '</p>')), null);
  assert.ok(readPostInput(input('<p>' + '&#44032;'.repeat(30000) + '</p>')));
  assert.equal(readPostInput(input('<p>' + '&#44032;'.repeat(30001) + '</p>')), null);
  assert.equal(readPostInput(input('<p>' + '가'.repeat(512001) + '</p>')), null);
});
