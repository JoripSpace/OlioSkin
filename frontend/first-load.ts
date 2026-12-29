import type {Context,Hono} from 'hono'
import {readEnabledModuleIds} from '../src/admin/modules.ts'
import {formAvailability} from '../src/modules/forms/service.ts'
import {boardPostOrder,publicPostClause} from '../src/modules/posts/boards.ts'
import type {AppEnv} from '../src/types.ts'

type FormRow=Parameters<typeof formAvailability>[0]
type Order=Parameters<typeof boardPostOrder>[0]
type PostRow={slug:string;category:string|null;title:string;excerpt:string|null;image_key:string|null;image_alt:string|null}
const PAGE_SIZE=24
const FORM='consultation'

const marks=(items:readonly string[])=>items.map(()=>'?').join(',')

async function readPosts(db:D1Database,board:Order&{slug:string}){
 const open=publicPostClause(board.slug)
 const {results}=await db.prepare(
  `SELECT slug,category,title,excerpt,image_key,image_alt FROM posts
   WHERE ${open.sql} AND visibility='public' ORDER BY ${boardPostOrder(board)} LIMIT ?`
 ).bind(...open.values,PAGE_SIZE).all<PostRow>()
 return results.map(row=>({slug:row.slug,category:row.category||'',title:row.title,excerpt:row.excerpt||'',imageKey:row.image_key||'',imageAlt:row.image_alt||''}))
}
function formData(row:FormRow){
 return {slug:row.slug,title:row.title,description:row.description,fields:JSON.parse(row.fields_json),consentText:row.consent_text,version:row.updated_at,state:formAvailability(row)}
}
async function readContent(db:D1Database,slugs:readonly string[]){
 const [modules,boards,form]=await Promise.all([
  readEnabledModuleIds(db),
  db.prepare(`SELECT slug,default_sort FROM boards WHERE enabled=1 AND member_only=0 AND paid_access_enabled=0 AND slug IN (${marks(slugs)})`)
   .bind(...slugs).all<Order&{slug:string}>(),
  db.prepare('SELECT * FROM forms WHERE slug=? AND enabled=1').bind(FORM).first<FormRow>(),
 ])
 const lists=modules.has('posts')?await Promise.all(boards.results.map(async board=>['boards/'+board.slug+'/posts?pageSize='+PAGE_SIZE,await readPosts(db,board)] as const)):[]
 return {...Object.fromEntries(lists),...(form&&modules.has('forms')?{['forms/'+FORM]:formData(form)}:{})}
}
async function readProducts(app:Hono<AppEnv>,c:Context<AppEnv>){
 const res=await app.request(new Request(new URL('/api/cms/v1/products',c.req.url)),undefined,c.env)
 return res.ok?{products:(await res.json() as {data:unknown}).data}:{}
}
// 화면에 쓰는 글을 페이지에 함께 담는다. 담지 못한 항목은 화면에서 다시 요청한다.
export async function withContent(app:Hono<AppEnv>,c:Context<AppEnv>,page:string,slugs:readonly string[],shop=false){
 const parts=await Promise.all([readContent(c.env.DB,slugs),shop?readProducts(app,c):{}].map(async part=>{
  try{return await part}catch(error){console.error('first-load',error);return {}}
 }))
 const json=JSON.stringify(Object.assign({},...parts)).replace(/</g,'\\u003c')
 return page+'<script type="application/json" id="first-load">'+json+'</script>'
}
