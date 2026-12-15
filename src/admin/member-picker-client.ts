export const ADMIN_MEMBER_PICKER_JS = String.raw`
all('[data-member-picker]').forEach(picker => {
  const form = one('[data-picker-search]', picker);
  const input = one('input[name=q]', form);
  const results = one('[data-member-results]', picker);
  let timer;
  let generation = 0;
  let nextPage = null;
  let loadedQuery;
  let loading = false;

  const load = async (page, version) => {
    const query = input.value.trim();
    loading = true;
    results.hidden = false;
    results.setAttribute('aria-busy', 'true');
    try {
      const data = await request('/api/admin/lms/member-picker?' + new URLSearchParams({ q: query, page: String(page) }));
      if (version !== generation) return;
      if (page === 1) {
        results.replaceChildren();
        results.scrollTop = 0;
      }
      one('[data-member-more]', results)?.remove();
      for (const member of data.members) {
        const link = document.createElement('a');
        const url = new URL(form.action, location.href);
        url.searchParams.set('userId', member.id);
        if (query) url.searchParams.set('q', query);
        link.href = url.pathname + url.search;
        link.className = 'access-member-result';
        link.dataset.memberOption = '';
        link.dataset.id = member.id;
        link.dataset.name = member.name;
        link.dataset.email = member.email;
        const identity = document.createElement('span');
        const name = document.createElement('strong');
        name.textContent = member.name || member.email;
        identity.append(name);
        if (member.name) {
          const email = document.createElement('small');
          email.textContent = member.email;
          identity.append(email);
        }
        const select = document.createElement('span');
        select.textContent = '선택';
        link.append(identity, select);
        results.append(link);
      }
      if (page === 1 && data.members.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'member-picker-empty';
        empty.textContent = '일치하는 회원이 없습니다.';
        results.append(empty);
      }
      loadedQuery = query;
      nextPage = data.nextPage;
      if (nextPage !== null) {
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'button ghost small';
        more.dataset.memberMore = '';
        more.textContent = '회원 더 보기';
        results.append(more);
      }
    } catch (error) {
      if (version === generation) {
        nextPage = null;
        loadedQuery = query;
        showFormErrorModal(null, error.message);
      }
    } finally {
      if (version === generation) {
        loading = false;
        results.removeAttribute('aria-busy');
      }
    }
  };

  const search = () => {
    clearTimeout(timer);
    nextPage = null;
    load(1, ++generation);
  };
  const loadMore = () => {
    if (!loading && nextPage !== null && loadedQuery === input.value.trim()) load(nextPage, generation);
  };
  form.addEventListener('submit', event => { event.preventDefault(); search(); });
  input.addEventListener('focus', () => {
    if (!loading && loadedQuery !== input.value.trim()) search();
  });
  input.addEventListener('input', () => {
    clearTimeout(timer);
    generation++;
    nextPage = null;
    loadedQuery = undefined;
    results.replaceChildren();
    timer = setTimeout(search, 200);
  });
  results.addEventListener('click', event => {
    if (event.target.closest('[data-member-more]')) loadMore();
  });
  results.addEventListener('scroll', () => {
    if (results.scrollHeight - results.clientHeight - results.scrollTop < 48) loadMore();
  }, { passive: true });
});
`;
