import assert from 'node:assert/strict';
import { solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/web/pbkdf2';
import type { Challenge } from 'altcha-lib/types';
import worker from '../../src/index.ts';
import type { AppEnv } from '../../src/types.ts';

const context = { waitUntil() {}, passThroughOnException() {} } as ExecutionContext;

export async function solveAccountChallenge(env: AppEnv['Bindings'], expectedCost?: number, path = '/account/altcha/challenge') {
  const response = await worker.fetch(new Request('https://example.test' + path), env, context);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('Cache-Control') || '', /no-store/);
  const challenge = await response.json() as Challenge;
  if (expectedCost !== undefined) assert.equal(challenge.parameters.cost, expectedCost);
  const solution = await solveChallenge({ challenge, deriveKey, timeout: 30_000 });
  assert.ok(solution);
  const payload = JSON.stringify({ challenge, solution });
  return btoa(String.fromCharCode(...new TextEncoder().encode(payload)));
}
