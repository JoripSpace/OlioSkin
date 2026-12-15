import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.ts';
import type { AppEnv } from '../src/types.ts';

test('CMS template exposes the versioned delivery API without a frontend route', async () => {
  const db = {
    prepare() {
      return { async first() { return null; } };
    },
  } as unknown as D1Database;
  const env = { DB: db } as unknown as AppEnv['Bindings'];
  const delivery = await worker.request('https://example.com/api/cms/v1', undefined, env);
  assert.equal(delivery.status, 200);
  assert.equal((await delivery.json() as { meta: { apiVersion: string } }).meta.apiVersion, 'v1');

  const frontend = await worker.request('https://example.com/services', undefined, env);
  assert.equal(frontend.status, 404);
});
