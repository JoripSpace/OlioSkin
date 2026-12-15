export const ADMIN_LIST_STATUS_JS = String.raw`
const listStatusDetails=(template,selection)=>new Promise(resolve=>{
  const dialog=document.createElement('dialog');
  dialog.className='admin-delete-confirm';
  dialog.setAttribute('aria-labelledby','admin-list-status-title');
  dialog.innerHTML='<form method="dialog"><h2 id="admin-list-status-title">상태 변경</h2><p class="admin-delete-confirm-message"></p><div data-status-fields></div><div class="admin-delete-confirm-actions"><button class="button ghost" type="button">취소</button><button class="button" type="submit">저장</button></div></form>';
  const form=one('form',dialog);
  const previous=document.activeElement;
  one('p',dialog).textContent=selection;
  one('[data-status-fields]',dialog).append(template.content.cloneNode(true));
  let values=null;
  form.addEventListener('submit',()=>{values=Object.fromEntries(new FormData(form))});
  one('button[type=button]',form).addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{dialog.remove();previous?.focus();resolve(values)},{once:true});
  document.body.append(dialog);
  dialog.showModal();
});

all('[data-list-status]').forEach(select=>select.addEventListener('change',async()=>{
  const {endpoint,method,field,ids,currentStatus}=select.dataset;
  const status=select.value;
  const option=select.selectedOptions[0];
  if(!endpoint||!option||select.disabled||status===currentStatus)return;
  if(option.dataset.href){select.value=currentStatus;location.assign(option.dataset.href);return}
  const template=select.nextElementSibling;
  const save=async(fields={})=>{
    const payload=ids?{ids:JSON.parse(ids),action:status}:{...fields,[field]:status};
    if(select.hasAttribute('data-submit-form')){
      const response=await fetch(endpoint,{method,headers:{Accept:'application/json'},body:new URLSearchParams(payload)});
      if(!response.ok||response.redirected){
        const detail=response.headers.get('content-type')?.includes('text/plain')?await response.text():'';
        throw new Error(detail||'상태를 변경하지 못했습니다. 목록을 새로고침해 주세요.');
      }
      return;
    }
    const result=await request(endpoint,{method,body:JSON.stringify(payload)});
    if(ids&&Number(result?.updated)!==1)throw new Error('상태를 변경하지 못했습니다. 목록을 새로고침해 주세요.');
  };
  try{
    const fields=template?.matches('[data-list-status-fields]')?await listStatusDetails(template,option.text):{};
    if(fields===null){select.value=currentStatus;return}
    if(option.dataset.confirm){
      const confirmed=await confirmAdminDelete(option.dataset.confirm,option.text,()=>save(fields),option.text);
      if(!confirmed){select.value=currentStatus;return}
    }else{
      showFormStatusModal(null,'상태를 변경하고 있습니다.');
      select.disabled=true;
      await save(fields);
    }
  }catch(error){
    select.value=currentStatus;
    select.disabled=false;
    showFormErrorModal(null,error.message);
    return;
  }
  select.dataset.currentStatus=status;
  select.disabled=false;
  showAdminSaveModal(null,'상태를 변경했습니다.',()=>location.reload());
}));
`;
