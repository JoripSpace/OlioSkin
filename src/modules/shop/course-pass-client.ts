export const ADMIN_COURSE_PASS_JS = String.raw`
const coursePassForm = one('[data-course-pass-form]');
if (one('[data-course-pass-created]')) {
  notify('수강권을 등록했습니다.');
  const url = new URL(location.href);
  url.searchParams.delete('created');
  history.replaceState(null, '', url);
}
if (coursePassForm) {
  let saving = false;
  const search = one('[data-pass-course-search]', coursePassForm);
  const options = all('[data-pass-option]', coursePassForm);
  const results = one('[data-pass-results]', coursePassForm);
  const tags = one('[data-pass-tags]', coursePassForm);
  const template = one('[data-pass-tag-template]', coursePassForm);
  const inputs = () => all('[name=course_ids]', tags);
  const refresh = () => {
    const query = search.value.trim().toLowerCase();
    const selected = new Set(inputs().map(input => input.value));
    results.hidden = !query;
    options.forEach(option => {
      option.parentElement.hidden = !query || selected.has(option.dataset.id) || !option.textContent.trim().toLowerCase().includes(query);
    });
    one('[data-pass-no-results]', coursePassForm).hidden = !query || options.some(option => !option.parentElement.hidden);
  };
  const selectCourse = option => {
    if (inputs().length >= 50) {
      showFormErrorModal(coursePassForm, '강의는 최대 50개까지 선택할 수 있습니다.');
      return;
    }
    const tag = template.content.cloneNode(true);
    one('input', tag).value = option.dataset.id;
    const title = option.textContent.trim();
    const link = one('a', tag);
    link.textContent = title;
    link.href = option.dataset.lessonUrl;
    const remove = one('[data-pass-remove]', tag);
    remove.setAttribute('aria-label', title + ' · ' + remove.getAttribute('aria-label'));
    tags.append(tag);
    setAdminDirty(coursePassForm, true);
    search.value = '';
    refresh();
    search.focus();
  };
  results.addEventListener('click', event => {
    const option = event.target.closest('[data-pass-option]');
    if (option) selectCourse(option);
  });
  tags.addEventListener('click', event => {
    const remove = event.target.closest('[data-pass-remove]');
    if (!remove) return;
    remove.closest('[data-pass-tag]').remove();
    setAdminDirty(coursePassForm, true);
    refresh();
    search.focus();
  });
  search.addEventListener('input', refresh);
  search.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      search.value = '';
      refresh();
    } else if (event.key === 'Enter' || event.key === 'ArrowDown') {
      event.preventDefault();
      const first = options.find(option => !option.parentElement.hidden);
      if (first && event.key === 'Enter') selectCourse(first);
      else first?.focus();
    }
  });
  coursePassForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (saving) return;
    all('[data-rich-editor]', coursePassForm).forEach(editor => editor._richSync?.());
    const formData = new FormData(coursePassForm);
    const courseIds = formData.getAll('course_ids');
    if (!courseIds.length) {
      showFormErrorModal(coursePassForm, '포함할 강의를 선택해 주세요.');
      return;
    }
    const id = coursePassForm.dataset.id;
    const submit = event.submitter;
    saving = true;
    if (submit) submit.disabled = true;
    showFormStatusModal(coursePassForm, '수강권을 저장하고 있습니다.');
    try {
      const result = await request('/api/admin/shop/passes/' + (id ? encodeURIComponent(id) : 'new'), {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify({
          ...Object.fromEntries(formData),
          course_ids: courseIds,
          category_ids: one('[name=category_ids]', coursePassForm) ? formData.getAll('category_ids') : undefined,
        }),
      });
      if (!id) {
        setAdminDirty(coursePassForm, false);
        if (!result.id) throw new Error('수강권을 찾을 수 없습니다.');
        location.assign('/admin/shop/passes?created=1');
      } else {
        message(coursePassForm, '수강권을 저장했습니다.', 'success');
      }
    } catch (error) {
      showFormErrorModal(coursePassForm, error.message);
    } finally {
      saving = false;
      if (submit) submit.disabled = false;
    }
  });
}
`;
