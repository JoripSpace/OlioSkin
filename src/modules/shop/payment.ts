import { decryptJson, randomHex } from '../../security.ts';
import type { AppEnv } from '../../types.ts';

type Bindings = AppEnv['Bindings'];

export type PaymentIntent = {
  provider: string;
  providerPaymentId: string;
  amount: number;
  currency: string;
  checkoutUrl?: string;
};

export type PaymentProvider = {
  id: string;
  createIntent(input: { orderId: string; orderNumber: string; amount: number; currency: string }): Promise<PaymentIntent>;
  requestRefund(input: { paymentId: string; refundId: string; amount: number; reason: string; isFullRefund?: boolean }): Promise<{
    accepted: boolean;
    completed?: boolean;
    providerRefundId?: string;
    errorCode?: string;
  }>;
};

export class PaymentProviderError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, status: number, message: string) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

type TossPayment = {
  paymentKey: string;
  orderId: string;
  status: string;
  totalAmount: number;
  method?: string;
  receipt?: { url?: string } | null;
  cancels?: Array<{ transactionKey?: string; cancelStatus?: string; cancelAmount?: number }> | null;
};

type NicePayResponse = {
  resultCode?: string;
  resultMsg?: string;
  tid?: string;
  cancelledTid?: string;
  orderId?: string;
  status?: string;
  amount?: number | string;
  balanceAmt?: number | string;
  ediDate?: string;
  signature?: string;
  payMethod?: string;
};

export type NicePayCredentialPair = { clientId: string; secretKey: string };
export type NicePayCredentials = Partial<Record<'test' | 'live', NicePayCredentialPair>>;

export async function decryptNicePayCredentials(cipher: string | null | undefined, encryptionKey: string): Promise<NicePayCredentials> {
  if (!cipher) return {};
  const value = await decryptJson<unknown>(cipher, encryptionKey);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid_nicepay_credentials');
  const result: NicePayCredentials = {};
  for (const environment of ['test', 'live'] as const) {
    const pair = (value as Record<string, unknown>)[environment];
    if (!pair || typeof pair !== 'object' || Array.isArray(pair)) continue;
    const clientId = (pair as Record<string, unknown>).clientId;
    const secretKey = (pair as Record<string, unknown>).secretKey;
    if (typeof clientId === 'string' && typeof secretKey === 'string') result[environment] = { clientId, secretKey };
  }
  return result;
}

export function validNicePayClientId(environment: 'test' | 'live', clientId: string) {
  return environment === 'test'
    ? /^S[12]_[A-Za-z0-9_-]{8,47}$/.test(clientId)
    : /^R[12]_[A-Za-z0-9_-]{8,47}$/.test(clientId);
}

async function nicePaySign(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function sameSignature(expected: string, actual: string) {
  if (!/^[a-f0-9]{64}$/i.test(actual)) return false;
  actual = actual.toLowerCase();
  let difference = expected.length ^ actual.length;
  for (let index = 0; index < expected.length; index += 1) difference |= expected.charCodeAt(index) ^ (actual.charCodeAt(index) || 0);
  return difference === 0;
}

function utf8Prefix(value: string, maxBytes: number) {
  const encoder = new TextEncoder();
  let result = '';
  for (const character of value) {
    if (encoder.encode(result + character).length > maxBytes) break;
    result += character;
  }
  return result;
}

function nicePayApiBase(environment: 'test' | 'live') {
  return environment === 'live' ? 'https://api.nicepay.co.kr' : 'https://sandbox-api.nicepay.co.kr';
}

async function nicePayApi(environment: 'test' | 'live', credentials: NicePayCredentialPair, path: string, init: RequestInit) {
  let response: Response;
  try {
    response = await fetch(`${nicePayApiBase(environment)}${path}`, {
      ...init,
      headers: {
        Authorization: `Basic ${btoa(`${credentials.clientId}:${credentials.secretKey}`)}`,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
  } catch {
    throw new PaymentProviderError('provider_unavailable', 502, '나이스페이 요청에 실패했습니다.');
  }
  const body = await response.json().catch(() => null) as NicePayResponse | null;
  if (!response.ok || !body) throw new PaymentProviderError(body?.resultCode || 'provider_error', 502, body?.resultMsg || '나이스페이 응답을 확인하지 못했습니다.');
  return body;
}

export async function verifyNicePayAuthResult(secretKey: string, input: { authToken: string; clientId: string; amount: string; signature: string }) {
  return sameSignature(await nicePaySign(`${input.authToken}${input.clientId}${input.amount}${secretKey}`), input.signature);
}

export async function verifyNicePayResponseSignature(secretKey: string, input: { transactionId: string; amount: string; ediDate: string; signature: string }) {
  return sameSignature(await nicePaySign(`${input.transactionId}${input.amount}${input.ediDate}${secretKey}`), input.signature);
}

export async function confirmNicePayPaymentApi(environment: 'test' | 'live', credentials: NicePayCredentialPair, transactionId: string, amount: number) {
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(transactionId)) throw new PaymentProviderError('invalid_transaction_id', 400, '나이스페이 거래 정보를 확인할 수 없습니다.');
  return nicePayApi(environment, credentials, `/v1/payments/${encodeURIComponent(transactionId)}`, {
    method: 'POST',
    body: JSON.stringify({ amount }),
  });
}

function tossSecret(env: Bindings, environment: 'test' | 'live') {
  return environment === 'live' ? env.TOSS_PAYMENTS_LIVE_SECRET_KEY : env.TOSS_PAYMENTS_TEST_SECRET_KEY;
}

async function tossApi(env: Bindings, environment: 'test' | 'live', path: string, init: RequestInit) {
  const secret = tossSecret(env, environment);
  if (!secret) throw new PaymentProviderError('secret_not_configured', 503, '토스페이먼츠 Secret이 설정되지 않았습니다.');
  const response = await fetch(`https://api.tosspayments.com${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${btoa(`${secret}:`)}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const body = await response.json().catch(() => ({})) as TossPayment & { code?: string; message?: string };
  if (!response.ok) throw new PaymentProviderError(body.code || 'provider_error', response.status, body.message || '토스페이먼츠 요청에 실패했습니다.');
  return body;
}

export async function confirmTossPaymentApi(env: Bindings, environment: 'test' | 'live', input: { paymentKey: string; orderId: string; amount: number }) {
  return tossApi(env, environment, '/v1/payments/confirm', { method: 'POST', body: JSON.stringify(input) });
}

export async function getTossPaymentApi(env: Bindings, environment: 'test' | 'live', paymentKey: string) {
  return tossApi(env, environment, `/v1/payments/${encodeURIComponent(paymentKey)}`, { method: 'GET' });
}

const webhookProvider: PaymentProvider = {
  id: 'webhook',
  async createIntent(input) {
    return {
      provider: 'webhook',
      providerPaymentId: `pay_${randomHex(12)}`,
      amount: input.amount,
      currency: input.currency,
    };
  },
  async requestRefund() {
    return { accepted: true };
  },
};

const manualProvider: PaymentProvider = {
  id: 'manual',
  async createIntent(input) {
    return {
      provider: 'manual',
      providerPaymentId: `bank_${input.orderId}`,
      amount: input.amount,
      currency: input.currency,
    };
  },
  async requestRefund() {
    // 계좌 환불은 관리자 확인이 필요한 수동 처리다.
    return { accepted: true };
  },
};

function tossProvider(env: Bindings, environment: 'test' | 'live'): PaymentProvider {
  return {
    id: 'toss_payments_v2',
    async createIntent(input) {
      return {
        provider: 'toss_payments_v2',
        providerPaymentId: `pending_${input.orderId}`,
        amount: input.amount,
        currency: input.currency,
        checkoutUrl: `/shop/payments/toss/${input.orderId}`,
      };
    },
    async requestRefund(input) {
      try {
        const payment = await tossApi(env, environment, `/v1/payments/${encodeURIComponent(input.paymentId)}/cancel`, {
          method: 'POST',
          headers: { 'Idempotency-Key': input.refundId },
          body: JSON.stringify({ cancelReason: input.reason, cancelAmount: input.amount }),
        });
        const cancel = payment.cancels?.at(-1);
        return {
          accepted: true,
          completed: cancel?.cancelStatus === 'DONE',
          providerRefundId: cancel?.transactionKey,
        };
      } catch (error) {
        if (error instanceof PaymentProviderError) return { accepted: false, errorCode: error.code };
        throw error;
      }
    },
  };
}

function nicePayProvider(environment: 'test' | 'live', credentials?: NicePayCredentialPair): PaymentProvider {
  return {
    id: 'nicepay',
    async createIntent(input) {
      return {
        provider: 'nicepay',
        providerPaymentId: `pending_${input.orderId}`,
        amount: input.amount,
        currency: input.currency,
        checkoutUrl: `/shop/payments/nicepay/${input.orderId}`,
      };
    },
    async requestRefund(input) {
      if (!credentials?.clientId || !credentials.secretKey) return { accepted: false, errorCode: 'provider_not_configured' };
      try {
        const result = await nicePayApi(environment, credentials, `/v1/payments/${encodeURIComponent(input.paymentId)}/cancel`, {
          method: 'POST',
          body: JSON.stringify({
            reason: utf8Prefix(input.reason, 100),
            orderId: input.refundId,
            ...(input.isFullRefund ? {} : { cancelAmt: input.amount }),
          }),
        });
        if (result.resultCode !== '0000' || result.tid !== input.paymentId || result.orderId !== input.refundId
          || !result.ediDate || result.amount === undefined || !result.signature
          || !await verifyNicePayResponseSignature(credentials.secretKey, {
            transactionId: result.tid,
            amount: String(result.amount),
            ediDate: result.ediDate,
            signature: result.signature,
          })) {
          return { accepted: false, errorCode: 'invalid_provider_response' };
        }
        const expectedStatus = input.isFullRefund ? 'cancelled' : 'partialCancelled';
        return result.status === expectedStatus
          ? { accepted: true, completed: true, providerRefundId: result.cancelledTid || input.refundId }
          : { accepted: false, errorCode: result.resultCode || 'provider_rejected' };
      } catch (error) {
        if (error instanceof PaymentProviderError) return { accepted: false, errorCode: error.code };
        return { accepted: false, errorCode: 'provider_unavailable' };
      }
    },
  };
}

export function paymentProvider(id: string, env?: Bindings, environment: 'test' | 'live' = 'test', config?: { nicePayCredentials?: NicePayCredentialPair }): PaymentProvider {
  if (id === webhookProvider.id) return webhookProvider;
  if (id === manualProvider.id) return manualProvider;
  if (id === 'toss_payments_v2' && env) return tossProvider(env, environment);
  if (id === 'nicepay') return nicePayProvider(environment, config?.nicePayCredentials);
  throw new PaymentProviderError('unsupported_provider', 400, '지원하지 않는 결제 Provider입니다.');
}
