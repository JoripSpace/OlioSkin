import assert from 'node:assert/strict'
import test from 'node:test'
import {Hono} from 'hono'
import {registerPageContent} from '../cms/extensions/page-content.ts'
import {withContent} from '../frontend/first-load.ts'
import {readEnabledModuleIds} from '../src/admin/modules.ts'
import {registerCmsDeliveryApi} from '../src/cms/delivery.ts'
import {registerApplicationForms} from '../src/modules/forms/routes.ts'
import type {AppEnv} from '../src/types.ts'
import {memoryD1} from './support/sqlite.ts'

const DAY=86_400_000
const modules=(sqlite:ReturnType<typeof memoryD1>['sqlite'],ids:string[])=>sqlite.prepare("INSERT OR REPLACE INTO site_settings(setting_key,setting_value,updated_at) VALUES('enabled_modules',?,0)").run(JSON.stringify(ids))
function site(){
 const {db,sqlite}=memoryD1(),now=Date.now()
 const board=(slug:string,sort:string,member=0)=>sqlite.prepare('INSERT INTO boards(slug,name,board_type,enabled,member_only,default_sort,created_at,updated_at) VALUES(?,?,?,1,?,?,?,?)').run(slug,slug,'general',member,sort,now,now)
 board('open-list','display_asc');board('recent','created_desc');board('members','display_asc',1)
 const post=(slug:string,over:Record<string,string|number|null>={})=>{
  const row={board:'open-list',type:'post',slug,title:slug,excerpt:'요약',body:'본문',status:'published',visibility:'public',approval_status:'approved',display_order:0,published_at:now-DAY,created_at:now-DAY,updated_at:now,...over}
  sqlite.prepare(`INSERT INTO posts(${Object.keys(row).join(',')}) VALUES(${Object.keys(row).map(()=>'?').join(',')})`).run(...Object.values(row))
 }
 post('fl-second',{display_order:2});post('</script><b>글</b>',{slug:'fl-first',display_order:1})
 post('fl-draft',{status:'draft'});post('fl-future',{published_at:now+DAY});post('fl-hidden',{visibility:'members'});post('fl-waiting',{approval_status:'pending'});post('fl-gone',{deleted_at:now})
 post('fl-old',{board:'recent',created_at:now-DAY*3});post('fl-new',{board:'recent',created_at:now-DAY});post('fl-inside',{board:'members'})
 sqlite.prepare("INSERT OR REPLACE INTO forms(id,slug,title,description,kind,fields_json,consent_text,enabled,created_at,updated_at) VALUES('consultation','consultation','상담','설명','consultation','[]','동의',1,?,?)").run(now,now)
 modules(sqlite,['posts','forms','shop'])
 const app=new Hono<AppEnv>()
 app.get('/',c=>withContent(app,c,'<main></main>',['open-list','recent','members','missing'],true))
 app.use('*',async(c,next)=>{c.set('enabledModuleIds',await readEnabledModuleIds(c.env.DB));await next()})
 registerCmsDeliveryApi(app);registerApplicationForms(app);registerPageContent(app)
 const env={DB:db} as AppEnv['Bindings']
 const content=async()=>{const res=await app.request('/',{},env),html=await res.text();return {status:res.status,html,data:JSON.parse(html.match(/id="first-load">(.*?)<\/script>/s)![1])}}
 const api=async(path:string)=>(await (await app.request('/api/cms/v1/'+path,{},env)).json() as {data:any}).data
 const status=async(path:string)=>(await app.request('/api/cms/v1/'+path,{},env)).status
 return {sqlite,content,api,status}
}
const part=(source:Record<string,unknown>,keys:string[])=>Object.fromEntries(keys.map(key=>[key,source[key]]))

test('첫 응답의 글과 양식이 공개 API 결과와 같다',async()=>{
 const {content,api}=site(),{data,html}=await content(),keys=['slug','category','title','excerpt','imageKey','imageAlt']
 for(const [slug,order] of [['open-list',['fl-first','fl-second']],['recent',['fl-new','fl-old']]] as const){
  const path=`boards/${slug}/posts?pageSize=24`
  assert.deepEqual(data[path].map((item:{slug:string})=>item.slug),order)
  assert.deepEqual(data[path],(await api(path)).map((item:Record<string,unknown>)=>part(item,keys)))
 }
 const form=data['forms/consultation']
 assert.deepEqual(form,part(await api('forms/consultation'),Object.keys(form)))
 assert.deepEqual(data.products,await api('products'))
 assert.equal(html.match(/<\/script>/g)!.length,1)
})
test('회원 전용·없는 게시판은 담지 않는다',async()=>{
 const {data}=await site().content()
 assert.deepEqual(Object.keys(data).filter(key=>/members|missing/.test(key)),[])
 assert.doesNotMatch(JSON.stringify(data),/fl-(draft|future|hidden|waiting|gone|inside)/)
})
test('꺼진 모듈의 내용은 담지 않는다',async()=>{
 const {sqlite,content}=site()
 modules(sqlite,[])
 const {data}=await content()
 assert.deepEqual(Object.keys(data).filter(key=>/^(boards|forms)/.test(key)),[])
})
test('DB를 읽지 못해도 페이지는 보낸다',async t=>{
 t.mock.method(console,'error',()=>{})
 const {sqlite,content}=site()
 sqlite.exec('ALTER TABLE boards RENAME TO boards_gone')
 const {status,html,data}=await content()
 assert.equal(status,200);assert.ok(html.startsWith('<main></main>'))
 assert.deepEqual(Object.keys(data).filter(key=>/^(boards|forms)/.test(key)),[])
})
test('잘못된 게시판 이름과 너무 많은 게시판은 거절한다',async()=>{
 const {status}=site()
 assert.equal(await status('page-content?boards=open-list'),200)
 assert.equal(await status("page-content?boards=a'b"),400)
 assert.equal(await status('page-content?boards='+Array.from({length:21},(_,i)=>'b'+i).join(',')),400)
})
test('글을 기다리지 않고 화면부터 보낸다',async()=>{
 const {db}=memoryD1(),app=new Hono<AppEnv>()
 let open=()=>{}
 const wait=new Promise<void>(resolve=>{open=resolve})
 app.get('/',c=>withContent(app,c,'<main></main>',['open-list']))
 app.get('/api/cms/v1/*',async c=>{await wait;return c.json({data:{boards:{},form:null}})})
 const res=await app.request('/',{},{DB:db} as AppEnv['Bindings']),reader=res.body!.getReader(),text=new TextDecoder()
 assert.match(res.headers.get('content-type')||'',/^text\/html/)
 assert.equal(text.decode((await reader.read()).value),'<main></main>')
 open()
 assert.match(text.decode((await reader.read()).value),/id="first-load">/)
})
test('방문자 쿠키를 공개 API에 넘기지 않는다',async()=>{
 const {db}=memoryD1(),app=new Hono<AppEnv>(),cookies:Array<string|undefined>=[]
 app.get('/',c=>withContent(app,c,'<main></main>',['open-list']))
 app.get('/api/cms/v1/*',c=>{cookies.push(c.req.header('Cookie'));return c.json({data:{boards:{},form:null}})})
 await (await app.request('/',{headers:{Cookie:'session=abc'}},{DB:db} as AppEnv['Bindings'])).text()
 assert.deepEqual(cookies,[undefined])
})
