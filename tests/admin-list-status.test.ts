import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { ADMIN_LIST_STATUS_JS } from '../src/admin/list-status-client.ts';

test('list status saves once on change, restores the previous selection on failure, and respects cancellation', async () => {
  const events: string[] = [];
  let change: () => Promise<void> = async () => {};
  let affected = 1;
  const option = { text: 'Draft', dataset: { confirm: '', href: '' } };
  const select = {
    dataset: { endpoint: '/api/admin/boards/example/posts/bulk', method: 'POST', ids: '["17"]', currentStatus: 'published' },
    value: 'draft',
    selectedOptions: [option],
    disabled: false,
    hasAttribute: () => false,
    addEventListener(event: string, listener: () => Promise<void>) {
      assert.equal(event, 'change');
      change = listener;
    },
  };
  runInNewContext(ADMIN_LIST_STATUS_JS, {
    all: () => [select],
    request: async (url: string, options: { method: string; body: string }) => {
      assert.equal(url, select.dataset.endpoint);
      assert.equal(options.method, 'POST');
      assert.equal(select.disabled, true);
      assert.deepEqual(JSON.parse(options.body), { ids: ['17'], action: select.value });
      events.push('request');
      return { updated: affected };
    },
    confirmAdminDelete: async () => false,
    showFormStatusModal: () => events.push('progress'),
    showAdminSaveModal: () => events.push('saved'),
    showFormErrorModal: () => events.push('error'),
  });
  await change();
  assert.equal(select.dataset.currentStatus, 'draft');
  assert.equal(select.disabled, false);
  await change();
  assert.deepEqual(events.splice(0), ['progress', 'request', 'saved']);

  select.value = 'archived';
  affected = 0;
  await change();
  assert.equal(select.value, 'draft');
  assert.equal(select.disabled, false);
  assert.deepEqual(events.splice(0), ['progress', 'request', 'error']);

  option.dataset.confirm = 'Archive this post?';
  select.value = 'archived';
  await change();
  assert.equal(select.value, 'draft');
  assert.deepEqual(events, []);
});
