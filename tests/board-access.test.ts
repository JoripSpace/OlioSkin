import assert from 'node:assert/strict';
import test from 'node:test';
import { boardReadAccess } from '../src/modules/posts/access.ts';

test('유료 게시판은 로그인과 유효 이용권을 모두 요구한다', async () => {
  const board = { slug: 'guides', member_only: 0, paid_access_enabled: 1 };
  let queryValues: unknown[] | undefined;
  let entitlement: object | null = null;
  const db = {
    prepare(sql: string) {
      assert.match(sql, /board_entitlements/);
      const statement = {
        bind(...values: unknown[]) {
          queryValues = values;
          return { first: async () => entitlement };
        },
      };
      return statement;
    },
  } as unknown as D1Database;

  assert.equal(await boardReadAccess(db, board, null, 100), 'login_required');
  assert.equal(queryValues, undefined);
  assert.equal(await boardReadAccess(db, board, 'member-1', 100), 'purchase_required');
  assert.deepEqual(queryValues, ['member-1', 'guides', 100, 100]);
  entitlement = { id: 'entitlement-1' };
  assert.equal(await boardReadAccess(db, board, 'member-1', 100), null);
});

test('공개 게시판은 이용권 조회 없이 읽을 수 있다', async () => {
  const db = { prepare() { throw new Error('public_board_should_not_query_entitlements'); } } as unknown as D1Database;
  assert.equal(await boardReadAccess(db, { slug: 'guides', member_only: 0, paid_access_enabled: 0 }, null, 100), null);
});
