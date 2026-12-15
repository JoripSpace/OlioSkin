import assert from 'node:assert/strict';
import test from 'node:test';
import { paymentsPage } from '../src/modules/shop/operations.ts';
import { listCheckoutPaymentMethods } from '../src/modules/shop/service.ts';

test('PG 설정은 결제사별 활성화 스위치를 제공하고 기본 결제수단을 요구하지 않는다', () => {
  const settings = {
    bankName: '테스트 은행',
    bankAccount: '000-0000',
    bankHolder: '테스트',
    bankDepositHours: 24,
  } as unknown as Parameters<typeof paymentsPage>[0];
  const page = String(paymentsPage(settings, {
    webhook: false,
    tossTest: false,
    tossLive: false,
    nicepayTest: false,
    nicepayLive: false,
  }, [], []));

  assert.match(page, /고객 결제수단/);
  assert.match(page, /활성화하고 연결 정보가 준비된 수단은 결제 단계에서 고객이 직접 선택합니다/);
  assert.match(page, /data-payment-provider="manual"/);
  assert.doesNotMatch(page, /data-payment-provider="manual" open/);
  assert.match(page, /data-payment-provider="toss_payments_v2"/);
  assert.match(page, /data-payment-provider="nicepay"/);
  assert.match(page, /data-payment-provider="webhook"/);
  assert.doesNotMatch(page, /기본 결제수단/);
  assert.match(page, /role="switch" name="enabled" value="1"/);
  assert.match(page, /고객이 선택할 결제수단으로 사용/);
  assert.match(page, /action="\/admin\/shop\/payments\/toss\/config"/);
  assert.match(page, /action="\/admin\/shop\/payments\/nicepay\/config"/);
  assert.match(page, /name="testClientId"/);
  assert.match(page, /name="testSecretKey" type="password"/);
  assert.match(page, /name="liveClientId"/);
  assert.match(page, /name="liveSecretKey" type="password"/);
  assert.match(page, /NICEPAY Client ID와 Secret Key는 CMS에 암호화해 저장합니다/);
  assert.match(page, /action="\/admin\/shop\/payments\/manual\/config"/);
  assert.match(page, /action="\/admin\/shop\/payments\/webhook\/config"/);
});

test('NICEPAY Client ID는 관리자 화면에 표시하고 Secret Key는 상태만 표시한다', () => {
  const settings = {
    bankName: '', bankAccount: '', bankHolder: '', bankDepositHours: 24,
  } as unknown as Parameters<typeof paymentsPage>[0];
  const page = String(paymentsPage(settings, {
    webhook: false, tossTest: false, tossLive: false,
    nicepayTest: true, nicepayLive: false,
    nicepayTestClientId: 'S2_testclient123', nicepayLiveClientId: 'R1_liveclient123',
  }, [{
    provider: 'nicepay', environment: 'test', status: 'configured', enabled: 1, public_client_key: 'S2_testclient123',
    last_tested_at: null, last_test_status: null, last_error_code: null, last_webhook_at: null,
  }], []));

  assert.match(page, /name="testClientId" value="S2_testclient123"/);
  assert.match(page, /name="liveClientId" value="R1_liveclient123"/);
  assert.match(page, /Secret Key<\/dt><dd>등록됨/);
  assert.match(page, /name="testSecretKey" type="password"/);
  assert.doesNotMatch(page, /value="(?:sample|test)_secret/);
  assert.ok(page.includes('/api/payments/nicepay/return'));
  assert.doesNotMatch(page, /payment-notify\/api\/payments\/nicepay\/return/);
});

test('고객 결제수단 목록에는 활성화되고 연결된 PG만 포함하며 내부 Webhook은 제외한다', async () => {
  const database = {
    prepare(sql: string) {
      return {
        bind() {
          return this;
        },
        async all() {
          if (sql.includes('FROM site_settings')) return { results: [
            { setting_key: 'shop_bank_name', setting_value: '테스트 은행' },
            { setting_key: 'shop_bank_account', setting_value: '000-0000' },
            { setting_key: 'shop_bank_holder', setting_value: '테스트' },
          ] };
          return { results: [
            { provider: 'manual', environment: 'live', status: 'configured', enabled: 1, public_client_key: null, credentials_cipher: null },
            { provider: 'webhook', environment: 'test', status: 'configured', enabled: 1, public_client_key: null, credentials_cipher: null },
            { provider: 'toss_payments_v2', environment: 'test', status: 'configured', enabled: 0, public_client_key: 'test_gck_public', credentials_cipher: null },
          ] };
        },
      };
    },
  };
  const methods = await listCheckoutPaymentMethods({ DB: database } as never);
  assert.deepEqual(methods.map((method) => method.provider), ['manual']);
});
