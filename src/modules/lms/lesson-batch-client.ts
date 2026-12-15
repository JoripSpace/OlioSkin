export const ADMIN_LESSON_BATCH_JS = String.raw`
document.addEventListener('change', event => {
  const mode = event.target;
  if (!mode.matches?.('[data-quiz-answer-mode]')) return;
  const question = mode.closest('[data-question-index]');
  const controls = all('[data-quiz-correct]', question);
  const selected = controls.filter(control => control.checked);
  const multiple = mode.value === 'multiple';
  const group = 'question_' + question.dataset.questionIndex + '_correct';
  controls.forEach(control => {
    const option = control.dataset.quizCorrect;
    control.checked = false;
    control.type = multiple ? 'checkbox' : 'radio';
    control.name = multiple ? group + '_' + option : group;
    control.value = multiple ? 'yes' : option;
  });
  (multiple ? selected : selected.slice(0, 1)).forEach(control => { control.checked = true; });
});

all('[data-quiz-form]').forEach(form => form.addEventListener('submit', () => {
  all('[data-rich-editor]', form).forEach(editor => editor._richSync?.());
}));

document.addEventListener('click', event => {
  const add = event.target.closest?.('[data-quiz-add-option]');
  if (!add || add.disabled) return;
  const question = add.closest('[data-question-index]');
  const list = one('[data-quiz-options]', question);
  const index = list.children.length;
  const max = Number(add.dataset.quizAddOption);
  if (index >= max) return;
  const row = list.firstElementChild.cloneNode(true);
  const letter = 'ABCDEF'[index];
  one('.lms-option-letter', row).textContent = letter;
  const text = one('input[type=text]', row);
  const correct = one('[data-quiz-correct]', row);
  const group = 'question_' + question.dataset.questionIndex + '_correct';
  text.name = 'question_' + question.dataset.questionIndex + '_option_' + index;
  text.value = '';
  for (const attr of ['placeholder', 'aria-label']) {
    text.setAttribute(attr, text.getAttribute(attr).replace(/\d+$/, String(index + 1)));
  }
  correct.dataset.quizCorrect = String(index);
  correct.name = correct.type === 'checkbox' ? group + '_' + index : group;
  correct.value = correct.type === 'checkbox' ? 'yes' : String(index);
  correct.checked = false;
  correct.setAttribute('aria-label', correct.getAttribute('aria-label').replace(/^[A-F]/, letter));
  list.append(row);
  add.disabled = list.children.length >= max;
  text.focus();
});

all('[data-lesson-batch]').forEach(panel => {
  const list = one('[data-lesson-list]', panel);
  const template = one('[data-lesson-template]', panel);
  const save = one('[data-lesson-batch-save]', panel);
  const add = one('[data-lesson-add]', panel);
  const lessonForms = () => all('[data-lesson-form]', list);
  let saving = false;

  add.addEventListener('click', () => {
    if (courseForm?.getAttribute('aria-busy') === 'true') return;
    if (!save && lessonForms().length >= 50) {
      showFormErrorModal(null, '차시는 한 번에 최대 50개까지 저장할 수 있습니다.');
      return;
    }
    const key = crypto.randomUUID().replaceAll('-', '');
    const fragment = template.content.cloneNode(true);
    const form = one('[data-lesson-form]', fragment);
    all('[id],[for],[aria-controls]', fragment).forEach(element => {
      for (const attr of ['id', 'for', 'aria-controls']) {
        if (element.hasAttribute(attr)) element.setAttribute(attr, element.getAttribute(attr).replace('batch-new', key));
      }
    });
    const quiz = one('[data-lesson-quiz-draft]', form);
    const quizToggle = one('[data-lesson-quiz-toggle]', form);
    const setQuizOpen = open => {
      quiz.hidden = !open;
      quizToggle.setAttribute('aria-expanded', String(open));
    };
    quizToggle.addEventListener('click', () => setQuizOpen(quiz.hidden));
    const questionList = one('[data-quiz-questions]', quiz);
    const addQuestion = one('[data-quiz-add-question]', quiz);
    quiz.addEventListener('input', () => { quiz.dataset.edited = '1'; });
    quiz.addEventListener('change', () => { quiz.dataset.edited = '1'; });
    quiz.addEventListener('invalid', () => setQuizOpen(true), true);
    addQuestion.addEventListener('click', () => {
      const index = questionList.children.length;
      const question = one('[data-quiz-question-template]', quiz).content.cloneNode(true);
      one('[data-question-index]', question).dataset.questionIndex = String(index);
      all('[name],[id],[for]', question).forEach(element => {
        for (const attr of ['name', 'id', 'for']) {
          if (element.hasAttribute(attr)) {
            element.setAttribute(attr, element.getAttribute(attr).replace('batch-new', key).replace('question_99_', 'question_' + index + '_').replace('-99-', '-' + index + '-'));
          }
        }
      });
      all('[aria-label]', question).forEach(element => element.setAttribute('aria-label', element.getAttribute('aria-label').replace('100', String(index + 1))));
      const newQuestion = question.firstElementChild;
      questionList.append(question);
      all('[data-rich-editor]', newQuestion).forEach(initRichEditor);
      addQuestion.disabled = questionList.children.length >= 15;
      one('[contenteditable=true]', newQuestion)?.focus();
    });
    form.dataset.newLesson = key;
    const maxOrder = Math.max(0, ...lessonForms().map(lesson => Number(one('[name=sort_order]', lesson).value) || 0));
    one('[name=sort_order]', form).value = String(Math.min(1000000, maxOrder + 1));
    list.append(fragment);
    initAdminDirty(form);
    all('[data-rich-editor]', form).forEach(initRichEditor);
    initLessonVideo(form);
    setAdminDirty(form, true);
    one('[name=title]', form).focus();
  });

  const saveLessons = async () => {
    if (saving) return;
    const changed = lessonForms().filter(form => form.dataset.newLesson || form.classList.contains('is-dirty'));
    if (!changed.length) {
      notify('저장할 차시 변경사항이 없습니다.');
      return;
    }
    if (changed.length > 50) {
      showFormErrorModal(null, '차시는 한 번에 최대 50개까지 저장할 수 있습니다.');
      return;
    }
    const invalid = changed.find(form => !form.checkValidity());
    if (invalid) {
      invalid.closest('details').open = true;
      showFormErrorModal(invalid, '차시명, 순서와 영상 주소를 확인해 주세요.');
      return;
    }
    const payload = changed.map(form => ({ ...lessonFormData(form), id: form.dataset.id || form.dataset.newLesson, create: Boolean(form.dataset.newLesson) }));
    saving = true;
    save.disabled = add.disabled = true;
    showFormStatusModal(null, '차시를 저장하고 있습니다.');
    try {
      await request('/api/admin/lms/courses/' + encodeURIComponent(panel.dataset.courseId) + '/lessons/batch', {
        method: 'POST', body: JSON.stringify({ lessons: payload }),
      });
      changed.forEach((form, index) => {
        const data = payload[index];
        const row = form.closest('details');
        const unchanged = JSON.stringify(lessonFormData(form)) === JSON.stringify(Object.fromEntries(Object.entries(data).filter(([key]) => key !== 'id' && key !== 'create')));
        one('[data-lesson-quiz-draft]', form)?.remove();
        form.dataset.id = data.id;
        delete form.dataset.newLesson;
        one('[data-lesson-summary]', row).textContent = data.sort_order + '. ' + data.title.trim();
        one('[data-lesson-state]', row).textContent = [
          data.status === 'published' ? '공개' : '임시저장',
          data.is_required ? '필수 차시' : '선택 차시',
          ...(data.is_preview ? ['무료 맛보기'] : []),
        ].join(' · ');
        const quizToggle = one('[data-lesson-quiz-toggle]', form);
        if (quizToggle) {
          const link = document.createElement('a');
          link.className = quizToggle.className;
          link.textContent = quizToggle.textContent;
          link.href = '/admin/lms/courses/' + encodeURIComponent(panel.dataset.courseId) + '/lessons/' + encodeURIComponent(data.id) + '/assessment';
          quizToggle.replaceWith(link);
        }
        const remove = one('[data-lesson-delete]', form);
        remove.dataset.id = data.id;
        if (unchanged) setAdminDirty(form, false);
      });
      notify('차시 변경사항을 저장했습니다.');
    } catch (error) {
      showFormErrorModal(null, error.message);
    } finally {
      saving = false;
      save.disabled = add.disabled = false;
    }
  };
  save?.addEventListener('click', saveLessons);
  panel.addEventListener('submit', event => {
    event.preventDefault();
    if (save) saveLessons();
    else courseForm?.requestSubmit();
  });
  panel.addEventListener('click', async event => {
    const remove = event.target.closest('[data-lesson-delete]');
    if (!remove || saving || courseForm?.getAttribute('aria-busy') === 'true' || remove.disabled) return;
    const row = remove.closest('details');
    if (!remove.dataset.id) {
      row.remove();
      return;
    }
    const confirmed = await confirmAdminDelete('이 차시를 삭제하시겠습니까?', undefined, () => request(
      '/api/admin/lms/courses/' + encodeURIComponent(panel.dataset.courseId) + '/lessons/' + encodeURIComponent(remove.dataset.id),
      {method:'DELETE',body:'{}'},
    ).then(result => { remove.dataset.archived = String(Boolean(result.archived)); }));
    if (!confirmed) return;
    if (remove.dataset.archived === 'true') {
      const form = remove.closest('form');
      one('[name=published]', form).checked = false;
      one('[data-lesson-state]', row).textContent = '보관됨';
      remove.textContent = '보관됨';
      remove.disabled = true;
    } else {
      row.remove();
    }
  });
});
`;
