import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync,appendFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {classifyPath} from '../scripts/sync-consumers.mjs'

const api='https://api.joripspace.com'
const git=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',maxBuffer:32*1024**2}).trim()
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const lock='cms/market-lock.json'
const manifest='joripspace-template.json'
const must=(ok,msg)=>{if(!ok)throw Error(msg)}
const hash=/^[a-f0-9]{40}$/
const install=(dir,cmd,args)=>execFileSync(process.platform==='win32'?'cmd.exe':cmd,
 process.platform==='win32'?['/d','/c',[cmd,...args.map(a=>'"'+a+'"')].join(' ')]:args,
 {cwd:dir,stdio:'inherit'})
async function download(dir,slug,project,approved) {
 const env=process.env
 const oidc=new URL(env.ACTIONS_ID_TOKEN_REQUEST_URL)
 oidc.searchParams.set('audience',api+'/v1/external-builds/github')
 const token=await fetch(oidc,{headers:{Authorization:'Bearer '+env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:'error'})
 must(token.ok,'GitHub 작업 확인 실패')
 const request=await fetch(api+'/v1/templates/'+slug+'/cms-bundle-grants?'+new URLSearchParams({project_id:project,version_id:approved}),
  {method:'POST',headers:{Authorization:'Bearer '+(await token.json()).value},redirect:'error'})
 must(request.ok,'설치 이력, 구매 권한, 배포 연결 및 승인 버전을 확인하세요. HTTP '+request.status)
 const grant=await request.json()
 const dest=new URL(grant.download_url)
 must(dest.origin===api&&grant.version_id===approved&&hash.test(grant.git_head_sha),'승인 버전 불일치')
 const file=join(dir,'approved.bundle')
 const response=await fetch(dest,{redirect:'error'})
 must(response.ok,'승인 번들 다운로드 실패')
 const data=Buffer.from(await response.arrayBuffer())
 must(data.length===grant.bundle_bytes&&createHash('sha256').update(data).digest('hex')===grant.bundle_sha256,'번들 검증 실패')
 writeFileSync(file,data)
 const source=join(dir,'release')
 git(dir,'init','-q',source)
 must(/^refs\/heads\/[a-zA-Z0-9_./-]+$/.test(grant.git_ref),'브랜치 확인 필요')
 git(source,'fetch','-q','--no-tags',file,grant.git_ref)
 must(git(source,'rev-parse','FETCH_HEAD')===grant.git_head_sha,'Git 이력 불일치')
 git(source,'checkout','-q','--detach',grant.git_head_sha)
 must(/^\.github\/workflows\/[\w.-]+\.ya?ml$/.test(grant.deployment_workflow)&&!grant.deployment_workflow.endsWith('/joripcms-update.yml'),'배포 워크플로 확인 필요')
 appendFileSync(env.GITHUB_OUTPUT,'workflow='+grant.deployment_workflow.split('/').pop()+'\n')
 return grant
}
export function prepare(dir,release,work,grant) {
 const site=read(join(dir,manifest))
 const current=existsSync(join(dir,lock))?read(join(dir,lock)):null
 const policy=read(join(dir,'template.manifest.json'))
 const incoming=read(join(release,manifest))
 const head=git(release,'rev-parse','HEAD')
 must(site.slug===incoming.slug&&grant.version===incoming.version&&head===grant.git_head_sha,'마켓 버전 및 설치 정보 불일치')
 must(git(dir,'status','--porcelain')==='','작업 중인 변경을 먼저 저장하세요.')
 const before=git(dir,'rev-parse','HEAD')
 git(dir,'clone','-q','--no-local',dir,work)
 git(work,'fetch','-q','--no-tags',release,head)
 const base=current?.head||git(work,'merge-base',before,head)
 must(hash.test(base),'이전 버전 이력이 없습니다.')
 git(work,'merge-base','--is-ancestor',base,head)
 must(base!==head,'이미 적용한 버전입니다.')
 const previous=JSON.parse(git(work,'show',base+':'+manifest))
 must(previous.slug===site.slug&&previous.version===(current?.version||site.version),'기준 버전이 다릅니다.')
 const changed=git(work,'-c','core.quotepath=false','diff','--no-renames','--name-only',base,head).split('\n')
 const managed=[],db=[]
 for(const p of changed){
  if(p.startsWith('migrations/')){db.push(p);continue}
  if(!p.startsWith('src/'))continue
  must(/^src\/[\w./-]+$/.test(p)&&!p.includes('..'),'경로 검토 필요')
  const {category}=classifyPath(p,policy,['src/index.ts','src/modules/users/public.ts'])
  must(category!=='unknown','소유권 검토 필요 '+p)
  if(category==='managed'||category==='bridge')managed.push(p)
 }
 console.log('CMS',managed,'DB',db)
 must(!db.length,'DB 변경이 있어 자동 적용을 중단했습니다. 마이그레이션 검토가 필요합니다.')
 if(managed.length){
  const patch=execFileSync('git',['diff','--no-renames','--binary',base,head,'--',...managed],{cwd:work,maxBuffer:32*1024**2})
  execFileSync('git',['apply','--3way','--index','--whitespace=nowarn'],{cwd:work,input:patch})
 }
 // Store the reviewed marketplace baseline independently of customer Git history.

 writeFileSync(join(work,lock),JSON.stringify({version:grant.version,head},null,2)+'\n')
 git(work,'add',lock)
 git(work,'-c','user.name=JoripCMS','-c','user.email=cms@users.noreply.github.com','commit','-qm','JoripCMS 승인 버전 반영 '+grant.version)
 const allowed=new Set([...managed,lock])
 for(const file of git(work,'diff','--name-only',before,'HEAD').split('\n'))must(allowed.has(file),'범위 밖 변경 '+file)
 return before
}
async function main(){
 const [mode,project,approved]=process.argv.slice(2),dir=process.cwd()
 must(['check','pull','actions'].includes(mode)&&/^[\w-]+$/.test(project||''),'check 프로젝트ID 또는 pull 프로젝트ID 승인버전')
 const {slug}=read(manifest)
 must(/^[a-z0-9-]+$/.test(slug),'템플릿 식별자 확인 필요')
 const tmp=mkdtempSync(join(tmpdir(),'jorip-market-'))
 try {
  const release=join(tmp,'release'),work=join(tmp,'verified')
  let grant
  if(mode==='actions')grant=await download(tmp,slug,project,approved)
  else {
   must(read('.joripspace/template.json').slug===slug,'Git 이력 포함 설치가 필요합니다.')
   install(dir,'joripspace',['install-template','--project',project,'--template',slug,'--dir',release])
   grant=read(join(release,'.joripspace/template.json'))
   if(mode==='pull')must(approved===grant.git_head_sha,'검토한 커밋과 다릅니다. 다시 확인하세요.')
  }
  const before=prepare(dir,release,work,grant)
  if(mode==='check'){
   console.log('적용하려면 node scripts/cms-market.mjs pull '+project+' '+grant.git_head_sha)
   return
  }
  install(work,'npm',['ci','--no-audit','--no-fund'])
  install(work,'npm',['run','verify'])
  must(!git(work,'status','--porcelain')&&!git(dir,'status','--porcelain')&&before===git(dir,'rev-parse','HEAD'),'검증 중 변경 감지')
  const next=git(work,'rev-parse','HEAD')
  git(dir,'fetch','-q','--no-tags',work,next)
  git(dir,'branch','backup/cms-'+next,before)
  git(dir,'merge','--ff-only',next)
  console.log('검증 완료. 이전 커밋',before)
 }finally{rmSync(tmp,{recursive:true,force:true})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
 main().catch(e=>{console.error(e.message);process.exitCode=1})
