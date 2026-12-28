export const APPLICATION_ADMIN_JS = String.raw`
all('[data-definition-form]').forEach(form => {
  const fields = one('[data-definition-fields]', form);
  const add = one('[data-definition-add]', form);
  const empty = one('[data-definition-empty]', form);
  const template = one('[data-definition-template]', form);
  const submit = one('button[type=submit]', form);
  const rows = () => all('[data-definition-field]', fields);
  const input = (row, name) => one('[name=field_' + name + ']', row);
  const usedKeys = new Set(rows().map(row => input(row, 'key').value));
  let nextKey = 0;

  function syncRows() {
    add.disabled = rows().length >= 16;
    empty.hidden = rows().length > 0;
  }

  add.addEventListener('click', () => {
    if (add.disabled) return;
    const row = template.content.firstElementChild.cloneNode(true);
    let key;
    do { key = 'field_' + (++nextKey); } while (usedKeys.has(key));
    usedKeys.add(key);
    input(row, 'key').value = key;
    fields.append(row);
    syncRows();
    input(row, 'label').focus();
    setAdminDirty(form, true);
  });
  fields.addEventListener('click', event => {
    const remove = event.target.closest('[data-definition-remove]');
    if (!remove) return;
    const row = remove.closest('[data-definition-field]');
    const adjacent = row.nextElementSibling || row.previousElementSibling;
    usedKeys.add(input(row, 'key').value);
    row.remove();
    syncRows();
    (adjacent ? input(adjacent, 'label') : add).focus();
    setAdminDirty(form, true);
  });
  fields.addEventListener('change', event => {
    if (event.target.name === 'field_type') {
      one('[data-definition-options]', event.target.closest('[data-definition-field]')).hidden = event.target.value !== 'select';
    }
  });
  syncRows();

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;

    const invalid = one('input:invalid, select:invalid, textarea:invalid', form);
    if (invalid) {
      const details = invalid.closest('details');
      if (details) details.open = true;
      message(form, invalid.validationMessage, 'error');
      return;
    }

    const data = Object.fromEntries(Array.from(new FormData(form)).filter(([name]) => !name.startsWith('field_')));
    data.fields = rows().map(row => ({
      key: input(row, 'key').value.trim(),
      label: input(row, 'label').value.trim(),
      type: input(row, 'type').value,
      required: input(row, 'required').checked,
      options: input(row, 'type').value === 'select' ? input(row, 'options').value.split(/\r?\n/).map(option => option.trim()).filter(Boolean) : [],
    }));
    if (!data.fields.length) return message(form, '신청자가 입력할 항목을 하나 이상 추가해 주세요.', 'error');
    if (new Set(data.fields.map(field => field.key)).size !== data.fields.length) return message(form, '겹치는 항목 키를 바꿔 주세요.', 'error');
    if (data.fields.some(field => field.type === 'select' && !field.options.length)) return message(form, '선택 목록의 항목을 한 줄에 하나씩 입력해 주세요.', 'error');

    data.version = Number(form.dataset.version);
    data.enabled = data.enabled === '1';
    data.reply_enabled = form.elements.reply_enabled.checked;
    data.notify_enabled = form.elements.notify_enabled.checked;
    if (data.enabled && !data.consent_text.trim()) return message(form, '접수를 열려면 개인정보 수집·이용 동의 안내를 입력해 주세요.', 'error');
    for (const key of ['opens_at', 'closes_at', 'event_at']) data[key] = data[key] ? new Date(data[key]).toISOString() : null;
    if (data.opens_at && data.closes_at && data.closes_at <= data.opens_at) return message(form, '접수 종료를 시작 이후로 설정해 주세요.', 'error');

    const id = form.dataset.id;
    submit.disabled = true;
    try {
      const result = await request('/api/admin/forms' + (id ? '/' + encodeURIComponent(id) : ''), {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(data),
      });
      form.dataset.id = result.id;
      form.dataset.version = String(result.version);
      showAdminSaveModal(form, '폼을 저장했습니다.', () => location.assign('/admin/forms/' + encodeURIComponent(result.id) + '/edit'));
    } catch (error) {
      message(form, error.message, 'error');
    } finally {
      submit.disabled = false;
    }
  });
});

all('[data-submission-form]').forEach(form => form.addEventListener('submit', async event => {
  event.preventDefault();
  try {
    await request('/api/admin/forms/submissions/' + form.dataset.id, {
      method: 'PATCH',
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    showAdminSaveModal(form, '처리 내용을 저장했습니다.', () => location.reload());
  } catch (error) {
    message(form, error.message, 'error');
  }
}));
all('[data-submission-reply]').forEach(form => form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = one('button',form);
  if (button.disabled) return;
  button.disabled = true;
  try {
    await request('/api/admin/forms/submissions/' + encodeURIComponent(form.dataset.id) + '/replies', {
      method: 'POST', body: JSON.stringify({body: form.elements.body.value})
    });
    showAdminSaveModal(form, '답변을 등록했습니다.', () => location.reload());
  } catch (error) {
    button.disabled = false;
    message(form, error.message, 'error');
  }
}));
`;
