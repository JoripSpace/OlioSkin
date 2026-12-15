export const ADMIN_ORDER_ENTRY_JS = String.raw`
all('[data-order-entry]').forEach(root => {
  const form = one('[data-order-entry-form]', root);
  const memberStep = one('[data-member-step]', root);
  const memberInput = one('[data-member-input]', form);
  const search = one('[data-member-search]', memberStep);
  const searchInput = one('input[name=q]', search);
  const results = one('[data-member-results]', memberStep);
  const amount = one('[data-amount]', form);
  const amountHint = one('[data-amount-hint]', form);
  const start = one('[data-period-start]', form);
  const end = one('[data-period-end]', form);
  const preview = one('[data-period-preview]', form);
  const reason = one('textarea[name=reason]', form);
  const warning = one('[data-duplicate-warning]', root);
  const summary = key => one('[data-summary="' + key + '"]', root);
  const DAY = 86400000;
  let ownedCourses = new Map(all('[data-member-grants] li', memberStep).map(li => [li.dataset.courseId, one('span', li).textContent]));
  let amountTouched = amount.value !== '';

  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const won = value => Number(value).toLocaleString('ko-KR') + '원';
  const kst = time => new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(new Date(time));
  const localTime = value => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? Date.parse(value + ':00+09:00') : null;
  const product = () => one('input[name=productId]:checked', form);
  const filter = one('[data-product-filter]', form);
  const quantity = one('[name=quantity]', form);
  const shippingAmount = one('[name=shippingAmount]', form);
  const variant = one('[data-entry-variant]', form);
  let lastProduct = null;
  const entryType = () => one('input[name=entryType]:checked', form)?.value || 'external_paid';

  const periodText = () => {
    const selected = product();
    const startsAt = localTime(start.value) ?? Date.now();
    const startLabel = start.value ? kst(startsAt) : '등록 즉시';
    const expiresAt = localTime(end.value);
    if (expiresAt !== null) return expiresAt <= startsAt ? null : startLabel + ' ~ ' + kst(expiresAt) + ' (' + Math.ceil((expiresAt - startsAt) / DAY) + '일)';
    if (!selected) return '';
    const min = Number(selected.dataset.minDays) || 0, max = Number(selected.dataset.maxDays) || 0, unlimited = Number(selected.dataset.unlimited) || 0;
    if (!min && !max) return startLabel + ' 시작 · 기간 제한 없음';
    if (min === max && !unlimited) return startLabel + ' ~ ' + kst(startsAt + min * DAY) + ' (기본 ' + min + '일)';
    return startLabel + ' 시작 · 강의별 기본 기간 ' + min + '~' + max + '일' + (unlimited ? ', 일부 강의 제한 없음' : '');
  };

  const syncProductFields = selected => {
    const kind = selected?.dataset.kind ?? '';
    const shipping = selected?.dataset.shipping === '1';
    const fields = { learning:kind==='vod', physical:kind==='physical', shipping, digital:kind==='digital' };
    all('[data-product-fulfillment]', root).forEach(section => {
      section.hidden = !fields[section.dataset.productFulfillment];
    });
    quantity.disabled = !fields.physical;
    start.disabled = end.disabled = !fields.learning;
    all('[data-product-fulfillment=shipping] input', form).forEach(input => { input.disabled = !shipping; });
    shippingAmount.disabled = !shipping || entryType() === 'complimentary';
    one('[aria-labelledby=order-entry-reason-title] .order-entry-step-no', form).textContent = fields.learning || fields.physical || fields.digital ? '5' : '4';
    if (lastProduct !== selected) {
      const variants = fields.physical ? JSON.parse(selected.dataset.variants || '[]') : [];
      variant.replaceChildren();
      if (variants.length) {
        variant.append(el('option', '', '옵션 선택'));
        variant.options[0].value = '';
        variants.forEach(item => {
          const option = el('option', '', Object.values(JSON.parse(item.options)).join(' / '));
          option.value = item.id;
          option.dataset.adjustment = item.adjustment;
          variant.append(option);
        });
        variant.value = variant.dataset.value || '';
        if (variant.selectedIndex < 0) variant.selectedIndex = 0;
      }
      delete variant.dataset.value;
      variant.required = variants.length > 0;
      variant.disabled = !variant.required;
      one('[data-order-variants]', form).hidden = variant.disabled;
      lastProduct = selected;
    }
    if (kind === 'digital') {
      const days = Number(selected.dataset.downloadDays);
      one('[data-order-download-period]', form).textContent = days ? '결제일부터 ' + days + '일' : '기간 제한 없음';
    }
    const count = fields.physical ? Number(quantity.value) || 1 : 1;
    const unit = Math.max(0, Number(selected?.dataset.price || 0) + (Number(variant.selectedOptions[0]?.dataset.adjustment) || 0));
    return unit * count + (!shippingAmount.disabled ? Number(shippingAmount.value) || 0 : 0);
  };

  const sync = () => {
    const selected = product();
    const suggestedAmount = syncProductFields(selected);
    const free = entryType() === 'complimentary';
    if (free) amount.value = '0';
    else if (selected && !amountTouched) amount.value = String(suggestedAmount);
    amount.readOnly = free;
    amountHint.textContent = free ? '무료 제공은 0원으로 기록합니다.' : selected ? '기본 금액 ' + won(suggestedAmount) + '. 할인했다면 실제 받은 금액으로 고치세요.' : '상품을 선택하면 정가가 채워집니다.';
    summary('product').textContent = selected ? selected.dataset.name : '선택 전';
    summary('type').textContent = free ? '무료 제공' : '외부 결제 확인';
    summary('amount').textContent = amount.value === '' ? '-' : won(amount.value);
    const period = periodText();
    preview.textContent = period === null ? '종료일시가 시작일시보다 늦어야 합니다.' : period || '상품을 선택하면 적용 기간이 표시됩니다.';
    preview.classList.toggle('is-invalid', period === null);
    summary('period').textContent = period || '-';
    const duplicates = selected?.dataset.kind === 'vod' ? selected.dataset.courses.split(',').filter(id => ownedCourses.has(id)).map(id => ownedCourses.get(id)) : [];
    warning.hidden = !duplicates.length;
    warning.textContent = duplicates.length ? '이미 이용 중인 강의가 포함되어 있습니다: ' + duplicates.join(', ') + '. 등록하면 수강권이 하나 더 지급됩니다.' : '';
  };

  const renderGrants = (target, grants) => {
    target.replaceChildren(el('p', '', grants.length ? '이용 중인 수강권 ' + grants.length + '건' : '이용 중인 수강권이 없습니다.'));
    if (!grants.length) return;
    const list = el('ul');
    grants.forEach(grant => { const item = el('li'); item.dataset.courseId = grant.courseId; item.append(el('span', '', grant.title), el('small', '', grant.expiresAt ? kst(grant.expiresAt) + '까지' : '기간 제한 없음')); list.append(item); });
    target.append(list);
  };

  const selectMember = async member => {
    memberInput.value = member.id;
    one('[data-member-card]', memberStep)?.remove();
    const card = el('div', 'order-entry-member'); card.dataset.memberCard = '';
    const main = el('div', 'order-entry-member-main'), who = el('div');
    who.append(el('strong', '', member.name), el('span', '', member.email));
    const change = el('a', 'button secondary small', '변경'); change.href = location.pathname; change.dataset.memberChange = '';
    const grants = el('div', 'order-entry-member-grants', '수강권을 확인하는 중입니다.'); grants.dataset.memberGrants = '';
    grants.dataset.productFulfillment = 'learning';
    grants.hidden = true;
    main.append(who, change); card.append(main, grants);
    search.before(card);
    search.hidden = true; results.hidden = true;
    one('#order-entry-member-error')?.remove(); searchInput.removeAttribute('aria-invalid'); searchInput.removeAttribute('aria-describedby');
    summary('member').textContent = member.name + ' · ' + member.email;
    history.replaceState(null, '', location.pathname + '?userId=' + encodeURIComponent(member.id));
    ownedCourses = new Map(); sync();
    try {
      const data = await request('/api/admin/commerce/members/' + encodeURIComponent(member.id));
      if (memberInput.value !== member.id) return;
      renderGrants(grants, data.grants);
      ownedCourses = new Map(data.grants.map(grant => [grant.courseId, grant.title])); sync();
    } catch (error) { grants.textContent = '수강권 정보를 불러오지 못했습니다. 등록은 계속할 수 있습니다.'; }
    (product() || filter)?.focus();
  };

  memberStep.addEventListener('click', event => {
    const option = event.target.closest('[data-member-option]');
    if (option) { event.preventDefault(); selectMember({ id: option.dataset.id, name: option.dataset.name, email: option.dataset.email }); return; }
    if (event.target.closest('[data-member-change]')) {
      event.preventDefault();
      one('[data-member-card]', memberStep)?.remove();
      memberInput.value = ''; ownedCourses = new Map();
      summary('member').textContent = '선택 전';
      search.hidden = false; results.hidden = false;
      history.replaceState(null, '', location.pathname);
      sync(); searchInput.focus(); searchInput.select();
    }
  });

  const filterProducts = () => {
    if (!filter) return;
    const query = filter.value.trim().toLowerCase();
    let hasMatch = false;
    all('[data-product-option]', form).forEach(option => {
      const matches = Boolean(query) && option.dataset.search.includes(query);
      option.hidden = !matches && !one('input', option).checked;
      hasMatch ||= matches;
    });
    one('[data-product-empty]', form).hidden = !query || hasMatch;
  };
  filter?.addEventListener('input', filterProducts);
  filter?.addEventListener('keydown', event => { if (event.key === 'Enter') event.preventDefault(); });

  form.addEventListener('change', event => {
    if (event.target.name === 'productId') filterProducts();
    if (event.target.name === 'productId' || event.target.name === 'entryType' && event.target.value === 'external_paid') { amountTouched = false; amount.value = ''; }
    sync();
  });
  amount.addEventListener('input', () => { amountTouched = true; sync(); });
  addEventListener('pageshow', () => { one('[data-entry-submit]', root).disabled = false; });
  [start, end, quantity, shippingAmount].forEach(input => input.addEventListener('input', sync));
  all('[data-reason-preset]', form).forEach(button => button.addEventListener('click', () => {
    const text = button.dataset.reasonPreset, current = reason.value.trim();
    reason.value = current && !current.startsWith(text) ? text + ' - ' + current : current || text;
    reason.focus(); reason.setSelectionRange(reason.value.length, reason.value.length);
  }));
  form.addEventListener('submit', event => {
    if (memberInput.value) {
      if (!product()) {
        event.preventDefault();
        showFormErrorModal(form, '주문할 상품을 선택해 주세요.');
        return;
      }
      setAdminDirty(form, false);
      one('[data-entry-submit]', root).disabled = true;
      return;
    }
    event.preventDefault();
    if (!one('#order-entry-member-error')) memberStep.append(el('small', 'order-entry-error', '주문을 등록할 회원을 먼저 선택하세요.'));
    one('#order-entry-member-error, .order-entry-error', memberStep).id = 'order-entry-member-error';
    searchInput.setAttribute('aria-invalid', 'true');
    searchInput.setAttribute('aria-describedby', 'order-entry-member-error');
    memberStep.scrollIntoView({ behavior: 'smooth', block: 'center' });
    searchInput.focus();
  });
  sync();
});
`;
