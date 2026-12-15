import type { Hono } from 'hono';
import type { AppEnv } from '../types.ts';
import { isSameOrigin } from '../security.ts';
import { requireApiPermission } from './access.ts';

type Release = { slug: string; version: string };
type UpdateBindings = {
  CMS_MARKET_UPDATES?: string;
  CMS_GITHUB_REPOSITORY?: string;
  CMS_GITHUB_BRANCH?: string;
  CMS_PROJECT_ID?: string;
  CMS_DISPATCH_TOKEN?: string;
};
declare const __CMS_RELEASE__: Release | undefined;
const endpoint = '/api/admin/cms-update';

export function newer(current: string, next: string) {
  if (![current, next].every(v => /^\d{1,8}\.\d{1,8}\.\d{1,8}$/.test(v))) return false;
  const a = current.split('.').map(Number), b = next.split('.').map(Number);
  const index = a.findIndex((n, i) => n !== b[i]);
  return index !== -1 && a[index] < b[index];
}

export function registerCmsUpdates(app: Hono<AppEnv>, release = typeof __CMS_RELEASE__ === 'undefined' ? undefined : __CMS_RELEASE__) {
  if (!release || !/^[a-z0-9-]+$/.test(release.slug)) return;
  const {slug,version} = release;
  const handle = async (c: import('hono').Context<AppEnv>) => {
    c.header('Cache-Control','private, no-store');
    if ((c.env as UpdateBindings).CMS_MARKET_UPDATES !== 'enabled') return c.notFound();
    const denied = requireApiPermission(c,'settings.manage');
    if (denied) return denied;
    const post = c.req.method === 'POST';
    if (post && (!isSameOrigin(c) || !c.req.header('content-type')?.startsWith('application/json'))) return c.json({error:'invalid_origin'},403);
    const {CMS_GITHUB_REPOSITORY:repo,CMS_GITHUB_BRANCH:branch,CMS_PROJECT_ID:project,CMS_DISPATCH_TOKEN:token} = c.env as UpdateBindings;
    const connected = !!(repo && /^[\w.-]+\/[\w.-]+$/.test(repo) && branch && token && project);
    try {
      const response = await fetch('https://api.joripspace.com/v1/templates/'+slug+'/cms-release',{redirect:'error',signal:AbortSignal.timeout(5000)});
      if (!response.ok) return c.json({error:'unavailable'},response.status===404?404:503);
      const latest = await response.json<{version:string;version_id:string}>();
      const available = newer(version,latest.version);
      if (!post) return c.json({version,latest:latest.version,id:latest.version_id,available,connected,slug});
      const input = await c.req.json<{approved:string}>();
      if (!available || !connected || input.approved!==latest.version_id) return c.json({error:'review_required'},409);
      const sent = await fetch('https://api.github.com/repos/'+repo+'/actions/workflows/joripcms-update.yml/dispatches',{
        method:'POST', redirect:'error', signal:AbortSignal.timeout(10000),
        headers:{'User-Agent':'JoripCMS','Authorization':'Bearer '+token,'Content-Type':'application/json',Accept:'application/vnd.github+json'},
        body:JSON.stringify({ref:branch,inputs:{project,approved:latest.version_id}})
      });
      if(!sent.ok)return c.json({error:'dispatch_failed'},502);
      return c.json({queued:true,url:'https://github.com/'+repo+'/actions/workflows/joripcms-update.yml'},202);
    }catch{return c.json({error:'update_unavailable'},503)}
  };
  app.get(endpoint,handle);
  app.post(endpoint,handle);
}

export const CMS_UPDATE_JS = typeof __CMS_RELEASE__ === 'undefined' ? '' : String.raw`
;(async function(){
 const root=document.querySelector('main.admin-main')
 if(!root)return
 const url='/api/admin/cms-update'
 try{
  const res=await fetch(url,{cache:'no-store'})
  if(!res.ok)return
  const data=await res.json()
  if(!data.available || sessionStorage.getItem('cms-later')===data.id)return
  const box=document.createElement('section')
  box.className='panel cms-update'
  box.setAttribute('aria-label','JoripCMS 업데이트')
  function add(tag,text){
   const el=document.createElement(tag)
   el.textContent=text
   box.append(el)
   return el
  }
  add('h2','JoripCMS 업데이트가 있습니다')
  add('p','설치 버전 '+data.version+' → 승인 버전 '+data.latest)
  const note=add('p',data.connected?'변경 충돌이나 DB 검토가 필요하면 배포 전에 멈춥니다.':'로컬 프로젝트 폴더에서 아래 명령으로 변경을 검토하세요.')
  note.setAttribute('role','status')
  if(!data.connected)add('code','node scripts/cms-market.mjs check 프로젝트ID')
  const actions=add('div','')
  function button(text,fn){
   const el=add('button',text)
   el.type='button'
   el.className='button ghost'
   actions.append(el)
   el.onclick=fn
   return el
  }
  if(data.connected){
   const apply=button('업데이트하기',async()=>{
    if(!confirm(data.latest+' 버전의 CMS 변경을 검증한 후 연결된 브랜치에 반영하고 배포할까요?'))return
    apply.disabled=true
    try{
     const queued=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({approved:data.id})})
     if(queued.status!==202)throw Error()
     const result=await queued.json()
     note.textContent='업데이트를 요청했습니다. '
     const link=document.createElement('a')
     link.href=result.url
     link.textContent='GitHub Actions 진행 상황 확인'
     note.append(link)
    }catch{note.textContent='요청 상태를 확인하지 못했습니다. GitHub Actions 실행 내역을 확인하세요.'}
   })
  }
  button('나중에',()=>{sessionStorage.setItem('cms-later',data.id);box.remove()})
  root.prepend(box)
 }catch{}
})()
`;
