export const adminCaptchaChallengePath = '/altcha/challenge';
export const memberCaptchaChallengePath = '/account/altcha/challenge';

export const accountCaptchaModes = {
  onload: '입력 중 백그라운드 검증',
  onsubmit: '제출할 때 검증',
} as const;

export const accountCaptchaStrengths = {
  light: { label: '낮음', cost: 2_500 },
  standard: { label: '보통', cost: 5_000 },
  strong: { label: '높음', cost: 10_000 },
} as const;

export const captchaScopes = {
  admin_login: '관리자 로그인',
  member_login: '회원 로그인',
  registration: '회원가입',
  order: '고객 주문',
} as const;
export type CaptchaScope = keyof typeof captchaScopes;

export const captchaScopeKey = (scope: CaptchaScope) => `account_captcha_${scope}`;
export const captchaSettingsKeys = ['account_captcha_mode', 'account_captcha_strength',
  ...Object.keys(captchaScopes).map(scope => captchaScopeKey(scope as CaptchaScope))];

export function captchaEnabled(settings: Record<string, string>, scope: CaptchaScope, secretConfigured = false) {
  const configured = settings[captchaScopeKey(scope)];
  if (configured === '1' || configured === '0') return configured === '1';
  if (scope === 'admin_login') return secretConfigured;
  return scope !== 'order';
}

export function accountCaptchaSettings(settings: Record<string, string>) {
  const mode = settings.account_captcha_mode === 'onsubmit' ? 'onsubmit' : 'onload';
  const configuredStrength = settings.account_captcha_strength;
  const strength = configuredStrength === 'light' || configuredStrength === 'strong' ? configuredStrength : 'standard';
  return { mode, strength } as const;
}
