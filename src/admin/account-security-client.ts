export const ADMIN_ACCOUNT_SECURITY_JS = `
async function saveAdminAccountSecurity(form, data, own) {
  const url = form.dataset.url;
  if (!url) throw new Error('페이지를 새로고침한 뒤 다시 시도해 주세요.');
  let response;
  try {
    response = await fetch(url, {
      method: own ? 'POST' : 'PATCH',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data),
      redirect: 'manual',
    });
  } catch {
    throw new Error('서버와 연결이 끊겨 저장 결과를 확인할 수 없습니다. 연결 상태를 확인해 주세요.');
  }

  const result = await response.json().catch(() => null);
  if (response.ok && result?.ok === true) return;
  if (result?.error === 'login_required' || (response.status === 401 && !result)) {
    throw new Error('관리자 로그인 세션이 만료되었습니다. 다시 로그인한 뒤 변경해 주세요.');
  }
  if (response.status === 403 && !result?.message) {
    throw new Error('계정 변경 권한을 확인한 뒤 다시 시도해 주세요.');
  }
  if (response.status === 429) {
    throw new Error('요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.');
  }
  if (response.status >= 400 && response.status < 500 && typeof result?.message === 'string') {
    throw new Error(result.message);
  }

  throw new Error('저장 결과를 확인할 수 없습니다. 잠시 후 다시 확인해 주세요.');
}

all('[data-account-security]').forEach(form => form.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = one('button[type=submit]', form);
  if (submit.disabled) return;
  const data = Object.fromEntries(new FormData(form));
  const member = form.hasAttribute('data-member-security');
  const own = form.hasAttribute('data-own-password');
  const passwordChanged = Boolean(data.newPassword || data.passwordConfirm);
  if (passwordChanged && data.newPassword !== data.passwordConfirm) {
    showFormErrorModal(form, '새 비밀번호와 확인값이 일치하지 않습니다.');
    return;
  }
  if (member) {
    if (!passwordChanged && data.verified === form.dataset.initialVerified) {
      showFormStatusModal(form, '변경된 내용이 없습니다.', 'success');
      return;
    }
    if (data.verified === form.dataset.initialVerified) delete data.verified;
    else data.verified = data.verified === 'true';
    data.email = form.dataset.email;
    if (!passwordChanged) {
      delete data.newPassword;
      delete data.passwordConfirm;
    }
  }

  submit.disabled = true;
  try {
    const saved = await confirmAdminDelete(
      '로그인 정보를 변경할까요?',
      '이 계정의 기존 로그인 세션이 모두 종료됩니다.',
      () => saveAdminAccountSecurity(form, data, own),
      '변경',
    );
    if (!saved) return;
    for (const input of all('input[type=password]', form)) input.value = '';
    const success = own ? '비밀번호를 변경했습니다. 새 비밀번호로 다시 로그인해 주세요.'
      : member && !passwordChanged ? '이메일 인증 상태를 저장했습니다.'
      : member && data.verified !== undefined ? '비밀번호와 이메일 인증 상태를 변경했습니다.'
      : '비밀번호를 변경했습니다.';
    showAdminSaveModal(form, success, () => own ? location.assign('/admin/login') : location.reload());
  } finally {
    submit.disabled = false;
  }
}));
`;
