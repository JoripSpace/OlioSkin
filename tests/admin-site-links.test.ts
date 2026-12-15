import assert from 'node:assert/strict';
import test from 'node:test';
import { adminLayout, adminViewOnSiteLink } from '../src/admin/ui.ts';
import { html } from 'hono/html';
import { productEditorPage } from '../src/modules/shop/admin.ts';
import { courseEditorPage } from '../src/modules/lms/admin.ts';

test('the admin sidebar links to the public site in a new tab', () => {
  const page = String(adminLayout('대시보드', html`<p>본문</p>`, '/admin'));
  assert.match(page, /<a class="admin-site-link" aria-label="사이트 보기" href="\/" target="_blank" rel="noopener">/);
});

test('editors link items on sale to their public page and leave drafts without one', () => {
  assert.equal(adminViewOnSiteLink(null), '');
  const product = { id: 'p', name: '교재', slug: 'book', status: 'active', catalog_type: 'physical', product_type: 'physical', price: 1000, stock_quantity: 1, reserved_quantity: 0, tags_json: '[]' } as Parameters<typeof productEditorPage>[0];
  assert.match(String(productEditorPage(product)), /class="button ghost admin-view-on-site" href="\/shop\/book" target="_blank"/);
  assert.doesNotMatch(String(productEditorPage({ ...product!, status: 'draft' })), /admin-view-on-site/);
  const course = { id: 'c'.repeat(32), slug: 'sat', title: 'SAT', description: '', status: 'published', access_type: 'free', image_key: null, created_at: 1, updated_at: 1 } as Parameters<typeof courseEditorPage>[0];
  assert.match(String(courseEditorPage(course)), /admin-view-on-site" href="\/courses\/sat"/);
  assert.doesNotMatch(String(courseEditorPage({ ...course!, status: 'draft' })), /admin-view-on-site/);
});
