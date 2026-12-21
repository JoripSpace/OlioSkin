import test from 'node:test';
import assert from 'node:assert/strict';
import { html } from 'hono/html';
import { adminCreateDrawer, adminCreateDrawerHref } from '../src/admin/ui.ts';
import { shippingPage, taxesPage } from '../src/modules/shop/operations.ts';

const render = async (value: unknown) => String(await value);

test('create drawer href keeps the existing list query', () => {
  assert.equal(adminCreateDrawerHref('/admin/shop/categories?type=booking'), '/admin/shop/categories?type=booking&drawer=add');
  assert.equal(adminCreateDrawerHref('/admin/shop/taxes'), '/admin/shop/taxes?drawer=add');
});

test('create drawer renders hidden unless requested open', async () => {
  const options = { id: 'demo-create', label: '추가', href: '/admin/demo?drawer=add', body: html`<form></form>` };
  const closed = adminCreateDrawer({ ...options, open: false });
  const open = adminCreateDrawer({ ...options, open: true });
  assert.match(await render(closed.drawer), /data-admin-drawer="?demo-create"?[^>]*hidden/);
  assert.doesNotMatch(await render(open.drawer), /data-admin-drawer="?demo-create"?[^>]*hidden/);
  assert.match(await render(closed.trigger), /data-admin-drawer-open="?demo-create"?/);
  assert.match(await render(closed.trigger), /href="?\/admin\/demo\?drawer=add"?/);
});

test('shipping and tax pages use the create drawer instead of an inline box', async () => {
  const shipping = await render(shippingPage([], '', true, false));
  const taxes = await render(taxesPage({ pricesIncludeTax: true } as never, [], [], '', true));
  for (const [page, id] of [[shipping, 'shipping-create'], [taxes, 'tax-rate-create']] as const) {
    assert.doesNotMatch(page, /admin-create-panel/);
    assert.match(page, new RegExp(`data-admin-drawer="?${id}"?`));
    // heading button + empty-state button
    assert.equal(page.match(new RegExp(`data-admin-drawer-open="?${id}"?`, 'g'))?.length, 2);
  }
  assert.doesNotMatch(taxes, /data-admin-drawer="?tax-rate-create"?[^>]*hidden/);
});
