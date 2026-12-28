export const ADMIN_BULK_JS = String.raw`
// Use the actions available on each individual row. Never select across pages.
document.querySelectorAll('.admin-list-panel table.admin-table, [data-admin-list] table.admin-table').forEach(table => {
  const panel=table.closest('.admin-list-panel,[data-admin-list]');
  if (!table.tHead || !table.tBodies.length) return;
  const rows=Array.from(table.tBodies[0].rows).filter(row=>row.cells.length>1);
  if (!rows.length) return;
  const existingBar=panel.querySelector('[data-admin-bulk]');
  if (existingBar) {
    existingBar.hidden=false;
    existingBar.dataset.listActions='existing';
    const select=existingBar.querySelector('select[name=action]');
    const submit=existingBar.querySelector('button[type=submit]');
    const allRows=table.querySelector('[data-admin-select-all]');
    const toggle=document.createElement('button');
    toggle.type='button';
    toggle.textContent='전체 선택';
    toggle.dataset.togglePage='';
    existingBar.prepend(toggle);
    const update=()=>{
      const some=table.querySelector('[data-admin-row-select]:checked');
      submit.disabled=!some || !select.value;
      toggle.textContent=some?'선택 해제':'전체 선택';
    };
    toggle.addEventListener('click',()=>{
      allRows.checked=!table.querySelector('[data-admin-row-select]:checked');
      allRows.dispatchEvent(new Event('change',{bubbles:true}));
    });
    panel.addEventListener('change',update);
    update();
    return;
  }
  const wrap=table.closest('.admin-table-wrap') || table;
  let bar=wrap.previousElementSibling;
  if (!bar?.matches('[data-list-actions]')) {
    bar=document.createElement('div');
    bar.className='admin-bulk-bar';
    bar.dataset.listActions='list';
    wrap.before(bar);
  }
  const kind=bar.dataset.listActions;
  const names=new Map(Array.from(bar.querySelectorAll('[data-bulk-choice]'),el=>[el.dataset.bulkChoice,el.textContent]));
  const check=(row,label,isHeader=false)=>{
    const existing=row.querySelector('[data-admin-row-select],[data-admin-select-all]');
    if (existing) return existing;
    const cell=document.createElement(isHeader?'th':'td');
    const input=document.createElement('input');
    input.type='checkbox';
    input.className='admin-row-check';
    input.setAttribute('aria-label',label);
    input.setAttribute(isHeader?'data-admin-select-all':'data-admin-row-select','');
    cell.append(input);
    row.prepend(cell);
    return input;
  };
  const selectAll=check(table.tHead.rows[0],'현재 페이지 전체 선택',true);
  const entries=rows.map((row,index)=>{
    const input=check(row,(row.querySelector('.table-title strong')?.textContent || (index+1)+'번째 항목')+' 선택');
    const actions=new Map();
    if (kind==='orders') {
      for (const action of (input.dataset.allowed || '').split(' ')) if (names.has(action)) actions.set(action,action);
    } else {
      const status=row.querySelector('select[data-list-status]');
      if (kind==='forms') {
        names.set('view','제출 내역 모아 보기');
        actions.set('view',row.dataset.formKey);
      }
      if (status && (kind==='forms' || kind==='submissions' || /^\/api\/admin\/(shop\/products|lms\/courses)\/[^/]+\/status$/.test(status.dataset.endpoint))) {
        for (const option of status.options) {
          if (option.selected || option.disabled || option.dataset.href || !option.value) continue;
          if (kind==='submissions' && !['received','reviewing','completed','closed'].includes(option.value)) continue;
          const key='status:'+option.value;
          names.set(key,option.textContent);
          actions.set(key,{status,option});
        }
      }
    }
    return {row,input,actions};
  });
  bar.innerHTML='<button type="button" class="table-action" data-toggle-page>전체 선택</button><span class="admin-bulk-summary" aria-live="polite"><strong data-admin-selected-count>0</strong>건 선택</span><select name="action" aria-label="일괄 동작"><option value="">일괄 동작</option></select><button type="button" class="button ghost small" data-bulk-apply disabled>일괄 적용</button>';
  const toggle=bar.querySelector('[data-toggle-page]');
  const menu=bar.querySelector('select');
  const apply=bar.querySelector('[data-bulk-apply]');
  const count=bar.querySelector('strong');
  const choices=[...names].filter(([key])=>entries.some(entry=>entry.actions.has(key)));
  choices.push(['focus','선택 항목만 보기'],['print','선택 항목 인쇄']);
  const selected=()=>entries.filter(entry=>entry.input.checked);
  const eligible=(items,key)=>items.filter(entry=>key==='focus' || key==='print' || entry.actions.has(key));
  const refresh=()=>{
    const items=selected();
    count.textContent=String(items.length);
    selectAll.checked=items.length===entries.length;
    selectAll.indeterminate=items.length>0 && items.length<entries.length;
    toggle.textContent=items.length?'선택 해제':'전체 선택';
    const previous=items.length ? menu.value : '';
    menu.options.length=1;
    for (const [key,name] of choices) {
      const n=eligible(items,key).length;
      if (items.length && !n) continue;
      menu.add(new Option(name+(n && n!==items.length?' ('+n+'건)':''),key));
      if (key===previous) menu.value=key;
    }
    apply.disabled=!items.length || !menu.value;
  };
  const checkPage=value=>{
    for (const entry of entries) {
      entry.input.checked=value;
      entry.row.classList.remove('bulk-filtered-out');
    }
    refresh();
  };
  toggle.addEventListener('click',()=>checkPage(!selected().length));
  selectAll.addEventListener('change',()=>checkPage(selectAll.checked));
  for (const entry of entries) entry.input.addEventListener('change',refresh);
  menu.addEventListener('change',()=>{apply.disabled=!selected().length || !menu.value});
  refresh();

  apply.addEventListener('click',async()=>{
    const key=menu.value, items=selected(), targets=eligible(items,key);
    if (!key || !targets.length || apply.disabled) return;
    if (key==='focus') {
      for (const entry of entries) entry.row.classList.toggle('bulk-filtered-out',!entry.input.checked);
      menu.value='';refresh();return;
    }
    if (key==='print') {
      document.body.classList.add('printing-list');
      table.classList.add('printing-selection');
      try { window.print(); } finally {
        table.classList.remove('printing-selection');
        document.body.classList.remove('printing-list');
      }
      return;
    }
    if (key==='view') {
      const keys=targets.map(entry=>entry.actions.get(key));
      location.assign('/admin/forms/submissions?form='+encodeURIComponent(keys.length===1?keys[0]:'multi:'+JSON.stringify(keys)));
      return;
    }
    const name=names.get(key);
    const excluded=items.length-targets.length;
    const notes=new Set();
    if (excluded) notes.add('선택한 '+items.length+'건 중 적용할 수 없는 '+excluded+'건은 제외합니다.');
    if (key==='confirm_payment') notes.add('선택한 주문의 실제 입금 내역을 모두 확인한 경우에만 진행하세요.');
    if (key==='cancelled') notes.add('결제 전 주문을 취소하고 예약과 재고를 해제합니다.');
    if (key==='attended' || key==='no_show') notes.add('이용 기록을 남기고 예약을 완료합니다.');
    for (const entry of targets) {
      const message=entry.actions.get(key)?.option?.dataset.confirm;
      if (message) notes.add(message);
    }
    apply.disabled=true;
    let updated=0, errors=[];
    const run=async()=>{
      if (kind==='orders') {
        const ids=targets.map(entry=>entry.input.value);
        const limit=key==='confirm_payment'?3:15;
        for (let start=0;start<ids.length;start+=limit) {
          try {
            const result=await request(bar.dataset.endpoint,{method:'POST',body:JSON.stringify({action:key,ids:ids.slice(start,start+limit)})});
            updated+=result.updated;
            errors.push(...Object.entries(result.reasons || {}).map(([reason,n])=>reason+' '+n+'건'));
          } catch (error) {
            errors.push('처리 중단. 새로고침 후 상태를 확인하세요. '+error.message);
            break;
          }
        }
      } else {
        for (const entry of targets) {
          const {status,option}=entry.actions.get(key);
          try {
            await request(status.dataset.endpoint,{method:status.dataset.method||'PATCH',body:JSON.stringify({[status.dataset.field||'status']:option.value})});
            updated++;
          } catch(error) { errors.push(error.message); }
        }
      }
    };
    try {
      const done=await confirmAdminDelete(targets.length+'건에 ‘'+name+'’ 작업을 적용할까요?', [...notes].join(' ') || '선택한 항목의 상태가 변경됩니다.',run,'일괄 적용');
      if (!done) return;
      const skipped=items.length-updated;
      const result=updated+'건 처리'+(skipped?' · '+skipped+'건 제외':'')+(errors.length?' — '+[...new Set(errors)].slice(0,3).join(', '):'');
      showAdminSaveModal(bar,result,()=>location.reload(),updated?'일괄 처리 결과':'처리된 항목이 없습니다');
    } finally {refresh();}
  });
});
`;
