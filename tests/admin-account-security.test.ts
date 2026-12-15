import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { ADMIN_ACCOUNT_SECURITY_JS } from '../src/admin/account-security-client.ts';

test('account security requires a confirmed save and presents actionable request failures', async () => {
  const password = 'fixture-admin-password';
  const form = {
    dataset: { url: '/api/admin/users/fixture/security', initialVerified: 'true', email: 'member@example.test' },
    hasAttribute: (name: string) => name === 'data-member-security',
    addEventListener: (_event: string, listener: typeof submitForm) => { submitForm = listener; },
  };
  const submit = { disabled: false };
  const fields = [{ value: password }, { value: password }];
  let submitForm: (event: { preventDefault(): void }) => Promise<void>;
  let result: Response | Error = Response.json({ ok: true });
  let confirmed = true;
  const saved: string[] = [];
  const failures: string[] = [];
  let requests = 0;

  runInNewContext(ADMIN_ACCOUNT_SECURITY_JS, {
    one: () => submit,
    all: (selector: string) => selector === '[data-account-security]' ? [form] : fields,
    FormData: class {
      *[Symbol.iterator]() {
        yield ['verified', 'true'];
        yield ['newPassword', fields[0].value];
        yield ['passwordConfirm', fields[1].value];
      }
    },
    fetch: async (url: string, options: RequestInit) => {
      requests += 1;
      assert.equal(url, form.dataset.url);
      assert.equal(options.method, 'PATCH');
      assert.equal(options.redirect, 'manual');
      assert.equal(submit.disabled, true);
      assert.deepEqual(JSON.parse(String(options.body)), {
        newPassword: password, passwordConfirm: password, email: form.dataset.email,
      });
      if (result instanceof Error) throw result;
      return result;
    },
    confirmAdminDelete: async (_title: string, _detail: string, save: () => Promise<void>) => {
      if (!confirmed) return false;
      try {
        await save();
        return true;
      } catch (error) {
        failures.push((error as Error).message);
        return false;
      }
    },
    showFormErrorModal: (_form: unknown, message: string) => failures.push(message),
    showAdminSaveModal: (_form: unknown, message: string) => saved.push(message),
  });

  const send = () => submitForm({ preventDefault() {} });
  confirmed = false;
  await send();
  assert.equal(requests, 0);
  confirmed = true;

  fields[1].value = 'different-fixture-password';
  await send();
  assert.match(failures.pop() ?? '', /일치하지 않습니다/);
  assert.equal(requests, 0);
  fields[1].value = password;

  const url = form.dataset.url;
  form.dataset.url = '';
  await send();
  assert.match(failures.pop() ?? '', /새로고침/);
  assert.equal(requests, 0);
  form.dataset.url = url;

  for (const [response, message] of [
    [new Response('<html>Bad gateway</html>', { status: 502, headers: { 'CF-Ray': 'abc123-ICN' } }), /저장 결과를 확인할 수 없습니다/],
    [new Response('<html>Login</html>'), /저장 결과를 확인할 수 없습니다/],
    [Response.json({ error: 'login_required' }, { status: 401 }), /다시 로그인/],
    [Response.json({ error: 'invalid_password', message: '입력값을 확인해 주세요.' }, { status: 400 }), /입력값을 확인/],
    [new Error('Failed to fetch'), /연결이 끊겨/],
  ] as const) {
    result = response;
    await send();
    const failure = failures.pop() ?? '';
    assert.match(failure, message);
    assert.doesNotMatch(failure, /HTTP|abc123-ICN/);
    assert.deepEqual(saved, []);
    assert.equal(fields[0].value, password);
    assert.equal(submit.disabled, false);
  }

  result = Response.json({ ok: true });
  await send();
  assert.equal(saved.length, 1);
  assert.equal(fields[0].value, '');
  assert.equal(fields[1].value, '');
});
