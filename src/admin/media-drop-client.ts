// 미디어 목록 화면에 파일을 끌어다 놓으면 업로드 창을 열고 파일을 채운다.
// 업로드 자체는 기존 업로드 폼(data-media-library-upload)의 검증·전송 흐름을 그대로 쓴다.
export const ADMIN_MEDIA_DROP_JS = String.raw`
(()=>{
  const form=document.querySelector('[data-media-library-upload]');
  const input=form?.querySelector('[data-media-upload-file]');
  const opener=document.querySelector('[data-admin-drawer-open="media-upload"]');
  if(!form||!input||!opener)return;
  let depth=0;
  const hasFiles=event=>[...(event.dataTransfer?.types||[])].includes('Files');
  const setActive=active=>document.body.classList.toggle('is-media-dropping',active);
  document.addEventListener('dragenter',event=>{if(!hasFiles(event))return;event.preventDefault();depth++;setActive(true)});
  document.addEventListener('dragover',event=>{if(!hasFiles(event))return;event.preventDefault();event.dataTransfer.dropEffect='copy'});
  document.addEventListener('dragleave',event=>{if(!hasFiles(event))return;depth=Math.max(0,depth-1);if(!depth)setActive(false)});
  document.addEventListener('drop',event=>{
    if(!hasFiles(event))return;
    event.preventDefault();depth=0;setActive(false);
    const file=event.dataTransfer.files?.[0];
    if(!file)return;
    const transfer=new DataTransfer();transfer.items.add(file);
    if(form.closest('[data-admin-drawer]')?.hidden)opener.click();
    input.files=transfer.files;
    input.dispatchEvent(new Event('change',{bubbles:true}));
    form.querySelector('button[type=submit]')?.focus();
  });
})();
`;
