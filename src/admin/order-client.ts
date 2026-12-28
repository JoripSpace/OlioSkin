export const ADMIN_ORDER_JS = String.raw`
all('[data-admin-order-scope]').forEach(scope => {
  const toggle = one('[data-admin-order-toggle]', scope);
  const help = one('[data-admin-order-help]', scope);
  const status = one('[data-admin-order-status]', help);
  const controls = all('[data-admin-order-controls]', scope);
  const rows = all('[data-admin-order-id]', scope);
  const key = 'cms-admin-order:' + scope.dataset.adminOrderScope;
  let pending = false;
  let dragged = null;

  const setMode = enabled => {
    toggle.setAttribute('aria-pressed', String(enabled));
    controls.forEach(control => control.hidden = !enabled);
    help.hidden = !enabled;
    sessionStorage.setItem(key, enabled ? '1' : '0');
  };
  setMode(sessionStorage.getItem(key) === '1');
  toggle.addEventListener('click', () => setMode(toggle.getAttribute('aria-pressed') !== 'true'));
  const movedId = sessionStorage.getItem(key + ':moved');
  if (movedId) {
    sessionStorage.removeItem(key + ':moved');
    const movedRow = rows.find(row => row.dataset.adminOrderId === movedId);
    const position = movedRow && one('[data-admin-order-position]', movedRow);
    (position && !position.closest('[hidden]') ? position : toggle).focus();
    status.textContent = '순서를 저장했습니다.';
  }

  const move = async (control, payload, button) => {
    if (pending) return;
    pending = true;
    const restoreFocus = document.activeElement === button;
    toggle.disabled = true;
    button.disabled = true;
    status.textContent = '순서를 저장하는 중입니다.';
    try {
      await request(control.dataset.endpoint, {method:'POST', body:JSON.stringify(payload)});
      sessionStorage.setItem(key + ':moved', control.closest('[data-admin-order-id]').dataset.adminOrderId);
      location.reload();
    } catch (error) {
      pending = false;
      toggle.disabled = false;
      button.disabled = false;
      if (restoreFocus && document.activeElement === document.body) button.focus();
      status.textContent = '순서를 저장하지 못했습니다. 다시 시도해 주세요.';
      notify(error.message, 'error');
    }
  };
  controls.forEach(control => {
    const input = one('[data-admin-order-position]', control);
    const save = one('[data-admin-order-save]', control);
    const savePosition = () => {
      if (input.reportValidity() && input.value !== input.defaultValue) move(control, {position:input.valueAsNumber}, save);
    };
    save.addEventListener('click', savePosition);
    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      savePosition();
    });
    all('[data-admin-order-move]', control).forEach(button => {
      button.addEventListener('click', () => move(control, {direction:button.dataset.adminOrderMove}, button));
    });
    const handle = one('.post-drag-handle', control);
    handle.addEventListener('dragstart', event => {
      if (pending) { event.preventDefault(); return; }
      dragged = handle.closest('[data-admin-order-id]');
      dragged.classList.add('is-dragging');
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', dragged.dataset.adminOrderId);
    });
    handle.addEventListener('dragend', () => {
      rows.forEach(row => row.classList.remove('is-dragging', 'drop-before', 'drop-after'));
      dragged = null;
    });
  });
  rows.forEach(row => {
    row.addEventListener('dragover', event => {
      if (!dragged || row === dragged) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      const before = event.clientY < row.getBoundingClientRect().top + row.offsetHeight / 2;
      row.classList.toggle('drop-before', before);
      row.classList.toggle('drop-after', !before);
    });
    row.addEventListener('dragleave', event => {
      if (!row.contains(event.relatedTarget)) row.classList.remove('drop-before', 'drop-after');
    });
    row.addEventListener('drop', event => {
      if (!dragged || row === dragged) return;
      event.preventDefault();
      const placement = event.clientY < row.getBoundingClientRect().top + row.offsetHeight / 2 ? 'before' : 'after';
      const source = one('[data-admin-order-controls]', dragged);
      const targetId = JSON.parse(row.dataset.adminOrderId);
      move(source, {targetId, placement}, one('[data-admin-order-save]', source));
    });
  });
});

const boardOrderForm = one('[data-board-order-form]');
if (boardOrderForm) {
  const list = one('[data-board-order-list]', boardOrderForm);
  const save = one('button[type="submit"]', boardOrderForm);
  const cancel = one('[data-board-order-cancel]', boardOrderForm);
  const announcement = one('[data-board-order-announcement]', boardOrderForm);
  const rows = () => all('[data-board-order-id]', list);
  const displayOrder = boardOrderForm.dataset.displayOrder;
  const reset = one('[data-order-reset]', boardOrderForm);
  const defaults = reset?.dataset.defaultOrder.split(' ') ?? [];
  let resetting = false;
  const rowId = row => displayOrder ? row.dataset.boardOrderId : Number(row.dataset.boardOrderId);
  const ids = () => rows().map(rowId);
  let previousIds = ids();
  let selected = null;
  let dragged = null;
  let pending = false;

  function sync() {
    const ordered = rows();
    const dirty = resetting || ordered.some((row, index) => rowId(row) !== previousIds[index]);
    if (reset) reset.disabled = pending || resetting || (!dirty && reset.dataset.customOrder !== 'yes');
    ordered.forEach((row, offset) => {
      const index = displayOrder ? Array.from(row.parentElement.children).indexOf(row) : offset;
      one('[data-board-order-position]', row).textContent = index + 1;
      one('[data-board-order-move="up"]', row).disabled = pending || index === 0;
      one('[data-board-order-move="down"]', row).disabled = pending || !row.nextElementSibling;
    });
    save.disabled = pending || !dirty;
    cancel.disabled = pending;
    setAdminDirty(boardOrderForm, dirty);
    return dirty;
  }

  function select(row) {
    if (!row || row === selected) return;
    selected?.classList.remove('is-selected');
    selected = row;
    selected.classList.add('is-selected');
  }

  function moved(row, focusTarget) {
    resetting = false;
    select(row);
    sync();
    (focusTarget?.isConnected && !focusTarget.disabled ? focusTarget : one('[data-board-order-handle]', row)).focus();
    announcement.textContent = one('strong', row).textContent + ' ' + one('[data-board-order-position]', row).textContent + '번째';
  }

  function move(row, direction, focusTarget) {
    if (pending) return;
    const target = direction === 'up' ? row.previousElementSibling : row.nextElementSibling;
    if (!target) return;
    if (direction === 'up') target.before(row);
    else target.after(row);
    moved(row, focusTarget);
  }

  function clearDrag() {
    rows().forEach(row => row.classList.remove('is-dragging', 'drop-before', 'drop-after'));
    dragged = null;
  }

  list.addEventListener('focusin', event => select(event.target.closest('[data-board-order-id]')));
  list.addEventListener('click', event => {
    const row = event.target.closest('[data-board-order-id]');
    if (!row) return;
    select(row);
    const button = event.target.closest('[data-board-order-move]');
    if (button) move(row, button.dataset.boardOrderMove, button);
  });
  list.addEventListener('keydown', event => {
    const handle = event.target.closest('[data-board-order-handle]');
    if (!handle || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    move(handle.closest('[data-board-order-id]'), event.key === 'ArrowUp' ? 'up' : 'down', handle);
  });
  list.addEventListener('dragstart', event => {
    const handle = event.target.closest('[data-board-order-handle]');
    if (!handle || pending) { event.preventDefault(); return; }
    dragged = handle.closest('[data-board-order-id]');
    select(dragged);
    dragged.classList.add('is-dragging');
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', dragged.dataset.boardOrderId);
  });
  list.addEventListener('dragend', clearDrag);
  const aboveMiddle = (row, event) => {
    const bounds = row.getBoundingClientRect();
    return event.clientY < bounds.top + bounds.height / 2;
  };
  const dropTarget = event => {
    let row = event.target.closest('[data-board-order-id]');
    while (dragged && row && row.parentElement !== dragged.parentElement) {
      row = row.parentElement.closest('[data-board-order-id]');
    }
    return row;
  };
  list.addEventListener('dragover', event => {
    const row = dropTarget(event);
    if (!dragged || !row || row === dragged) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const before = aboveMiddle(row, event);
    row.classList.toggle('drop-before', before);
    row.classList.toggle('drop-after', !before);
  });
  list.addEventListener('dragleave', event => {
    const row = dropTarget(event);
    if (row && !row.contains(event.relatedTarget)) row.classList.remove('drop-before', 'drop-after');
  });
  list.addEventListener('drop', event => {
    const row = dropTarget(event);
    if (!dragged || !row || row === dragged) return;
    event.preventDefault();
    const item = dragged;
    if (aboveMiddle(row, event)) row.before(item);
    else row.after(item);
    clearDrag();
    moved(item);
  });

  reset?.addEventListener('click', () => {
    if (pending) return;
    clearDrag();
    selected?.classList.remove('is-selected');
    selected = null;
    const byId = new Map(rows().map(row => [rowId(row), row]));
    for (const id of defaults) {
      const row = byId.get(id);
      row.parentElement.append(row);
    }
    resetting = reset.dataset.customOrder === 'yes';
    sync();
    announcement.textContent = reset.textContent;
    one('[data-board-order-handle]', list)?.focus();
  });

  cancel.addEventListener('click', async () => {
    if (pending) return;
    if (sync() && !await confirmAdminDelete('순서 편집을 취소할까요?', '저장하지 않은 변경사항은 사라집니다.', undefined, '편집 취소')) return;
    setAdminDirty(boardOrderForm, false);
    location.assign(boardOrderForm.dataset.return);
  });

  boardOrderForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || !sync()) return;
    const nextIds = ids();
    pending = true;
    clearDrag();
    sync();
    message(boardOrderForm, '순서를 저장하고 있습니다.');
    try {
      await request(boardOrderForm.dataset.endpoint, {
        method: 'POST',
        body: JSON.stringify({ ids: nextIds, previousIds, ...(resetting ? { reset: true } : {}) }),
      });
      previousIds = nextIds;
      if (displayOrder) {
        reset.dataset.customOrder = resetting ? 'no' : 'yes';
        resetting = false;
        showAdminSaveModal(boardOrderForm, boardOrderForm.dataset.savedMessage, () => location.assign(boardOrderForm.dataset.return));
        return;
      }
      showAdminSaveModal(boardOrderForm, '게시물 순서를 저장했습니다.', () => {
        if (selected) one('[data-board-order-handle]', selected).focus({ preventScroll: true });
      });
    } catch (error) {
      message(boardOrderForm, error.message, 'error');
    } finally {
      pending = false;
      sync();
    }
  });
  sync();
}
`;
