import assert from 'node:assert/strict';
import test from 'node:test';
import { confirmNicePayPaymentApi, confirmTossPaymentApi, paymentProvider, validNicePayClientId, verifyNicePayAuthResult, verifyNicePayResponseSignature, type NicePayCredentialPair } from '../src/modules/shop/payment.ts';
import { decryptJson, encryptJson } from '../src/security.ts';

const env = {
  TOSS_PAYMENTS_TEST_SECRET_KEY: 'test_sk_unit_secret',
} as never;

test('토스 승인 API는 Secret을 Basic 인증에만 사용하고 서버 금액을 전송한다', async () => {
  const originalFetch = globalThis.fetch;
  let request: { url: string; init?: RequestInit } | undefined;
  globalThis.fetch = (async (url, init) => {
    request = { url: String(url), init };
    return new Response(JSON.stringify({
      paymentKey: 'payment-key', orderId: 'ORD-123456', status: 'DONE', totalAmount: 12000,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  try {
    const result = await confirmTossPaymentApi(env, 'test', { paymentKey: 'payment-key', orderId: 'ORD-123456', amount: 12000 });
    assert.equal(result.status, 'DONE');
    assert.equal(request?.url, 'https://api.tosspayments.com/v1/payments/confirm');
    assert.equal(request?.init?.method, 'POST');
    assert.equal(JSON.parse(String(request?.init?.body)).amount, 12000);
    const headers = request?.init?.headers as Record<string,string>;
    assert.equal(headers.Authorization, `Basic ${btoa('test_sk_unit_secret:')}`);
    assert.doesNotMatch(String(request?.init?.body), /test_sk_unit_secret/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('토스 부분환불은 환불 ID를 멱등키로 전달하고 완료 거래키를 반환한다', async () => {
  const originalFetch = globalThis.fetch;
  let request: { url: string; init?: RequestInit } | undefined;
  globalThis.fetch = (async (url, init) => {
    request = { url: String(url), init };
    return new Response(JSON.stringify({
      paymentKey: 'payment-key', orderId: 'ORD-123456', status: 'PARTIAL_CANCELED', totalAmount: 12000,
      cancels: [{ transactionKey: 'cancel-transaction', cancelStatus: 'DONE', cancelAmount: 3000 }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  try {
    const result = await paymentProvider('toss_payments_v2', env, 'test').requestRefund({
      paymentId: 'payment-key', refundId: 'refund-id', amount: 3000, reason: '고객 요청',
    });
    assert.deepEqual(result, { accepted: true, completed: true, providerRefundId: 'cancel-transaction' });
    assert.equal(request?.url, 'https://api.tosspayments.com/v1/payments/payment-key/cancel');
    const headers = request?.init?.headers as Record<string,string>;
    assert.equal(headers['Idempotency-Key'], 'refund-id');
    assert.deepEqual(JSON.parse(String(request?.init?.body)), { cancelReason: '고객 요청', cancelAmount: 3000 });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('무통장입금 Provider는 외부 호출 없이 입금 대기 거래를 만든다',async()=>{
  const intent=await paymentProvider('manual').createIntent({orderId:'order-id',orderNumber:'ORD-123456',amount:22000,currency:'KRW'});
  assert.deepEqual(intent,{provider:'manual',providerPaymentId:'bank_order-id',amount:22000,currency:'KRW'});
});

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

test('나이스페이 테스트/운영 Client ID 형식을 구분한다', () => {
  assert.equal(validNicePayClientId('test', 'S2_testclient123'), true);
  assert.equal(validNicePayClientId('test', 'S1_testclient123'), true);
  assert.equal(validNicePayClientId('test', 'R1_liveclient123'), false);
  assert.equal(validNicePayClientId('live', 'R2_liveclient123'), true);
  assert.equal(validNicePayClientId('live', 'S2_testclient123'), false);
});

test('나이스페이 승인 요청은 Client ID와 Secret을 Basic 인증에만 넣고 서버 주문금액을 보낸다', async () => {
  const originalFetch = globalThis.fetch;
  const credentials: NicePayCredentialPair = { clientId: 'S2_testclient123', secretKey: 'sample_test_secret' };
  let request: { url: string; init?: RequestInit } | undefined;
  globalThis.fetch = (async (url, init) => {
    request = { url: String(url), init };
    return new Response(JSON.stringify({ resultCode: '0000', tid: 'tid-123', orderId: 'ORD-123', amount: 12000 }), { status: 200 });
  }) as typeof fetch;
  try {
    const result = await confirmNicePayPaymentApi('test', credentials, 'tid-123', 12000);
    assert.equal(result.resultCode, '0000');
    assert.equal(request?.url, 'https://sandbox-api.nicepay.co.kr/v1/payments/tid-123');
    assert.equal(request?.init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(request?.init?.body)), { amount: 12000 });
    const headers = request?.init?.headers as Record<string, string>;
    assert.equal(headers.Authorization, `Basic ${btoa(`${credentials.clientId}:${credentials.secretKey}`)}`);
    assert.doesNotMatch(String(request?.init?.body), /sample_test_secret/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('나이스페이 인증 콜백과 승인 응답은 공식 결합 서명을 검증한다', async () => {
  const secret = 'sample_test_secret';
  assert.equal(await verifyNicePayAuthResult(secret, {
    authToken: 'auth-token', clientId: 'S2_testclient123', amount: '12000',
    signature: await sha256(`auth-tokenS2_testclient12312000${secret}`),
  }), true);
  assert.equal(await verifyNicePayResponseSignature(secret, {
    transactionId: 'tid-123', amount: '12000', ediDate: '20261106123000',
    signature: await sha256(`tid-1231200020261106123000${secret}`),
  }), true);
  assert.equal(await verifyNicePayAuthResult(secret, {
    authToken: 'auth-token', clientId: 'S2_testclient123', amount: '12000', signature: '0'.repeat(64),
  }), false);
});

test('CMS NICEPAY 자격 증명은 암호화해 저장하고 서버에서만 복호화한다', async () => {
  const value = { test: { clientId: 'S2_testclient123', secretKey: 'sample_test_secret' } };
  const cipher = await encryptJson(value, 'unit-encryption-key');
  assert.doesNotMatch(cipher, /sample_test_secret|S2_testclient123/);
  assert.deepEqual(await decryptJson(cipher, 'unit-encryption-key'), value);
});

test('나이스페이 환불은 서명 검증된 Postart 취소 API 응답을 반환한다', async () => {
  const originalFetch = globalThis.fetch;
  const credentials: NicePayCredentialPair = { clientId: 'S2_testclient123', secretKey: 'sample_test_secret' };
  let request: { url: string; init?: RequestInit } | undefined;
  const signature = await sha256(`tid-1231200020261106123000${credentials.secretKey}`);
  globalThis.fetch = (async (url, init) => {
    request = { url: String(url), init };
    return new Response(JSON.stringify({ resultCode: '0000', tid: 'tid-123', cancelledTid: 'cancel-1', orderId: 'refund-1', status: 'cancelled', amount: 12000, ediDate: '20261106123000', signature }), { status: 200 });
  }) as typeof fetch;
  try {
    const result = await paymentProvider('nicepay', undefined, 'test', { nicePayCredentials: credentials }).requestRefund({
      paymentId: 'tid-123', refundId: 'refund-1', amount: 12000, reason: '고객 요청', isFullRefund: true,
    });
    assert.deepEqual(result, { accepted: true, completed: true, providerRefundId: 'cancel-1' });
    assert.equal(request?.url, 'https://sandbox-api.nicepay.co.kr/v1/payments/tid-123/cancel');
    assert.deepEqual(JSON.parse(String(request?.init?.body)), { reason: '고객 요청', orderId: 'refund-1' });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
