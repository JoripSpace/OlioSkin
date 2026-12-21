export const ADMIN_PRODUCT_FORM_JS = String.raw`
const productEditorForm = one('[data-product-form]');
if (productEditorForm) {
  const form = productEditorForm;
  const id = form.dataset.id;
  const submitButtons = [...document.querySelectorAll('[data-product-submit]')];
  const submit = { set disabled(value) { submitButtons.forEach(button => { button.disabled = value; }); } };
  const file = one('[name=digital_file]', form);
  const saleHint = one('[data-product-sale-hint]', form);
  const stock = form.elements.namedItem('stock_quantity');
  const originalStock = one('[data-product-original-stock]', form);
  let saving = false;

  // A download product can be put on sale only once a file is attached.
  const syncSaleWithFile = attached => {
    if (!saleHint) return;
    const status = one('[name=status]', form);
    const active = one('option[value=active]', status);
    active.disabled = !attached;
    if (active.disabled && status.value === 'active') status.value = 'draft';
    saleHint.hidden = attached;
  };
  if (file) {
    file.addEventListener('change', () => syncSaleWithFile(file.files.length > 0));
    syncSaleWithFile(file.files.length > 0);
  }

  const downloadForm = one('[data-product-download-form]');
  if (downloadForm) {
    const downloadSubmit = one('[data-digital-submit]');
    downloadForm.addEventListener('submit', async event => {
      event.preventDefault();
      const replacement = one('#digital-file');
      if (replacement?.files[0]?.size > 10 * 1024 * 1024) {
        showFormErrorModal(null, '다운로드 파일은 10MB 이하여야 합니다.');
        return;
      }
      downloadSubmit.disabled = true;
      showFormStatusModal(null, '다운로드 설정을 저장하고 있습니다.');
      try {
        const result = await request(downloadForm.action, {method:'POST', body:new FormData(downloadForm)});
        if (result.fileName) {
          one('[data-digital-file-name]').textContent = result.fileName;
          replacement.value = '';
          syncSaleWithFile(true);
        }
        showFormStatusModal(null, result.message || '다운로드 설정을 저장했습니다.', 'success');
      } catch (error) {
        showFormErrorModal(null, error.message);
      } finally {
        downloadSubmit.disabled = false;
      }
    });
  }

  const bookingMode = one('[data-booking-mode]', form);
  const timesSection = one('[data-booking-times-section]', form);
  const timesInput = one('[data-booking-times-input]', form);
  const timesChips = one('[data-booking-times-chips]', form);
  const timePicker = one('[data-booking-time-picker]', form);
  const timeAdd = one('[data-booking-time-add]', form);
  if (bookingMode && timesSection) {
    const syncMode = () => { timesSection.hidden = bookingMode.value === 'daily'; };
    bookingMode.addEventListener('change', syncMode);
    syncMode();
  }
  if (timesInput && timesChips) {
    const readTimes = () => [...new Set((timesInput.value || '').split(/[\s,]+/).filter(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort();
    const renderTimes = (list) => {
      const sorted = [...new Set(list)].sort();
      timesInput.value = sorted.join(', ');
      timesChips.innerHTML = '';
      if (!sorted.length) {
        const empty = document.createElement('span');
        empty.className = 'booking-times-empty';
        empty.textContent = timesChips.dataset.emptyText || '';
        timesChips.appendChild(empty);
      } else {
        for (const t of sorted) {
          const chip = document.createElement('span');
          chip.className = 'booking-time-chip';
          chip.dataset.time = t;
          const strong = document.createElement('strong');
          strong.textContent = t;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.setAttribute('data-booking-time-remove', t);
          btn.setAttribute('aria-label', t + ' ' + (timesChips.dataset.removeAria || ''));
          btn.textContent = '×';
          chip.append(strong, btn);
          timesChips.appendChild(chip);
        }
      }
      all('[data-booking-time-preset]', form).forEach(btn => {
        const active = sorted.includes(btn.getAttribute('data-booking-time-preset'));
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    };
    const addTime = (value) => {
      const trimmed = String(value || '').trim().slice(0, 5);
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed)) return;
      const list = readTimes();
      if (list.includes(trimmed) || list.length >= 24) return;
      list.push(trimmed);
      renderTimes(list);
      setAdminDirty(form, true);
    };
    timeAdd?.addEventListener('click', () => addTime(timePicker?.value));
    timePicker?.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        addTime(timePicker.value);
      }
    });
    timesChips.addEventListener('click', event => {
      const btn = event.target.closest('[data-booking-time-remove]');
      if (!btn) return;
      const target = btn.getAttribute('data-booking-time-remove');
      renderTimes(readTimes().filter(t => t !== target));
      setAdminDirty(form, true);
    });
    timesSection?.addEventListener('click', event => {
      const intervalTab = event.target.closest('[data-booking-interval-tab]');
      if (intervalTab) {
        const step = Number(intervalTab.getAttribute('data-booking-interval-tab')) || 60;
        all('[data-booking-interval-tab]', timesSection).forEach(tab => {
          const on = tab === intervalTab;
          tab.classList.toggle('is-active', on);
          tab.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        const grid = one('[data-booking-preset-grid]', timesSection);
        if (grid) {
          const current = readTimes();
          grid.innerHTML = '';
          for (let mins = 9 * 60; mins <= 21 * 60; mins += step) {
            const hh = String(Math.floor(mins / 60)).padStart(2, '0');
            const mm = String(mins % 60).padStart(2, '0');
            const value = hh + ':' + mm;
            const active = current.includes(value);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'booking-time-preset' + (active ? ' is-active' : '');
            btn.setAttribute('data-booking-time-preset', value);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
            btn.textContent = value;
            grid.appendChild(btn);
          }
        }
        return;
      }
      const btn = event.target.closest('[data-booking-time-preset]');
      if (!btn) return;
      const value = btn.getAttribute('data-booking-time-preset');
      const list = readTimes();
      if (list.includes(value)) renderTimes(list.filter(t => t !== value));
      else if (list.length < 24) renderTimes([...list, value]);
      setAdminDirty(form, true);
    });
  }

  const extraList = one('[data-booking-extra-list]', form);
  const extraInput = one('[data-booking-extra-input]', form);
  const extraAdd = one('[data-booking-extra-add]', form);
  const syncExtraFields = () => {
    if (!extraList || !extraInput) return true;
    const rows = [];
    for (const row of all('[data-booking-extra-row]', extraList)) {
      const label = (one('[data-booking-extra-label]', row)?.value || '').trim();
      const value = (one('[data-booking-extra-value]', row)?.value || '').trim();
      if (!label && !value) continue;
      if (!label || !value) return false;
      rows.push({ label, value });
    }
    extraInput.value = JSON.stringify(rows);
    return true;
  };
  if (extraList && extraAdd) {
    extraAdd.addEventListener('click', () => {
      if (all('[data-booking-extra-row]', extraList).length >= 20) return;
      const row = document.createElement('div');
      row.className = 'booking-extra-fields__row';
      row.setAttribute('data-booking-extra-row', '');
      const labelInput = document.createElement('input');
      labelInput.type = 'text';
      labelInput.maxLength = 40;
      labelInput.placeholder = extraList.dataset.labelPlaceholder || '';
      labelInput.setAttribute('aria-label', extraList.dataset.labelAria || '');
      labelInput.setAttribute('data-booking-extra-label', '');
      const valueInput = document.createElement('input');
      valueInput.type = 'text';
      valueInput.maxLength = 300;
      valueInput.placeholder = extraList.dataset.valuePlaceholder || '';
      valueInput.setAttribute('aria-label', extraList.dataset.valueAria || '');
      valueInput.setAttribute('data-booking-extra-value', '');
      const removeBtn = document.createElement('button');
      removeBtn.className = 'button ghost';
      removeBtn.type = 'button';
      removeBtn.setAttribute('data-booking-extra-remove', '');
      removeBtn.setAttribute('aria-label', extraList.dataset.removeAria || '');
      removeBtn.textContent = extraList.dataset.removeLabel || '×';
      row.append(labelInput, valueInput, removeBtn);
      extraList.appendChild(row);
      labelInput.focus();
      setAdminDirty(form, true);
    });
    extraList.addEventListener('click', event => {
      const btn = event.target.closest('[data-booking-extra-remove]');
      if (!btn) return;
      btn.closest('[data-booking-extra-row]')?.remove();
      setAdminDirty(form, true);
    });
  }

  form.addEventListener('invalid', event => {
    const details = event.target.closest('details');
    if (details) details.open = true;
  }, true);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (saving) return;
    if (form.elements.namedItem('name').value.trim().length < 2) {
      showFormErrorModal(form, '상품명을 2자 이상 입력해 주세요.');
      return;
    }
    if (!syncExtraFields()) {
      showFormErrorModal(form, extraList?.dataset.errorMsg || 'Invalid details.');
      return;
    }
    if (file?.files[0]?.size > 10 * 1024 * 1024) {
      showFormErrorModal(form, '다운로드 파일은 10MB 이하여야 합니다.');
      return;
    }
    all('[data-rich-editor]', form).forEach(editor => editor._richSync?.());
    saving = true;
    submit.disabled = true;
    try {
      const body = new FormData(form);
      if (id) {
        const data = Object.fromEntries(body);
        data.category_ids = body.getAll('category_ids');
        const result = await request('/api/admin/shop/products/' + encodeURIComponent(id), {method:'PATCH', body:JSON.stringify(data)});
        // Show the stored stock, which already reflects orders placed while the page was open.
        if (typeof result.stock === 'number' && stock && originalStock) stock.value = originalStock.value = String(result.stock);
        message(form, '상품을 저장했습니다.', 'success');
        return;
      }
      showFormStatusModal(form, '상품을 등록하고 있습니다.');
      const result = await request('/api/admin/shop/products', {method:'POST', body});
      if (!result.id) throw new Error('등록한 상품을 찾을 수 없습니다.');
      setAdminDirty(form, false);
      location.assign('/admin/shop?product=' + encodeURIComponent(result.id) + '&created=1&type=' + encodeURIComponent(form.dataset.catalogType));
    } catch (error) {
      if (id) message(form, error.message, 'error');
      else showFormErrorModal(form, error.message);
    } finally {
      saving = false;
      submit.disabled = false;
    }
  });
}

const newProductRow = one('[data-product-created]');
if (newProductRow) {
  const url = new URL(location.href);
  url.searchParams.delete('created');
  history.replaceState(history.state, '', url);
  one('.table-title', newProductRow)?.focus();
  showFormStatusModal(null, '상품을 등록했습니다.', 'success');
}
if (one('[data-course-created]')) {
  const url = new URL(location.href);
  url.searchParams.delete('created');
  history.replaceState(history.state, '', url);
  one('#course-panel-lessons summary')?.focus();
  showFormStatusModal(null, '강의를 등록했습니다. 첫 차시의 제목과 영상 주소를 입력하세요.', 'success');
}
`;
