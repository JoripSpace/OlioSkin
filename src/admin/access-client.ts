export const ADMIN_ACCESS_JS = String.raw`
const accessManagement = one('.access-management');
if (accessManagement) {
  if (one('[data-access-saved]', accessManagement)) {
    const url = new URL(location.href);
    url.searchParams.delete('saved');
    history.replaceState(history.state, '', url);
    showFormStatusModal(null, '수강 권한을 저장했습니다.', 'success');
  }
  for (const trigger of all('[data-access-open]', accessManagement)) {
    trigger.addEventListener('click', () => {
      const dialog = one('[data-access-dialog="' + trigger.dataset.accessOpen + '"]', accessManagement);
      if (!dialog) return;
      const form = one('[data-access-form]', dialog);
      form.reset();
      if (trigger.dataset.accessOpen === 'edit') {
        for (const [field, value] of Object.entries({
          grantId: trigger.dataset.grantId,
          starts_at: trigger.dataset.startsAt,
          expires_at: trigger.dataset.expiresAt,
        })) form.elements.namedItem(field).value = value;
        one('[data-access-subject]', dialog).textContent = trigger.dataset.grantTitle;
      }
      dialog.showModal();
    });
  }
  for (const form of all('[data-access-form]', accessManagement)) {
    const dialog = form.closest('dialog');
    const submit = one('button[type="submit"]', form);
    const cancel = one('[data-access-close]', form);
    cancel.addEventListener('click', () => dialog.close());
    dialog.addEventListener('cancel', event => {
      if (submit.disabled) event.preventDefault();
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = cancel.disabled = true;
      try {
        const result = await request(form.getAttribute('action'), {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(new FormData(form)),
        });
        setAdminDirty(form, false);
        dialog.close();
        location.assign(result.redirect);
      } catch (error) {
        submit.disabled = cancel.disabled = false;
        showFormErrorModal(form, error.message);
      }
    });
  }
}
`;
