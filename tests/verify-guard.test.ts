import assert from 'node:assert/strict';
import test from 'node:test';
import { consumerChecks, defaultConsumerChecks } from '../scripts/sync-consumers.mjs';

test('consumer sync runs the shared verify command unless a consumer lists its own checks', () => {
  assert.deepEqual(defaultConsumerChecks, ['npm run verify']);
  assert.deepEqual(consumerChecks({ id: 'new-site' }), ['npm run verify']);
  assert.deepEqual(consumerChecks({ id: 'empty', checks: [] }), ['npm run verify']);
  assert.deepEqual(consumerChecks({ id: 'custom', checks: ['npm run custom'] }), ['npm run custom']);
});
