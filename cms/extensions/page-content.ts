import type {Hono} from 'hono'
import {formAvailability} from '../../src/modules/forms/service.ts'
import {boardPostOrder,publicPostClause} from '../../src/modules/posts/boards.ts'
import type {AppEnv} from '../../src/types.ts'

type FormRow=Parameters<typeof formAvailability>[0]
type BoardRow={slug:string;default_sort:string}
type PostRow={slug:string;category:string|null;title:string;excerpt:string|null;image_key:string|null;image_alt:string|null}
export type PagePost={slug:string;category:string;title:string;excerpt:string;imageKey:string;imageAlt:string}
export type PageForm=ReturnType<typeof formContract>
export type PageContent={boards:Record<string,PagePost[]>;form:PageForm|null}

const PAGE_SIZE=24
const MAX_BOARDS=20
const SLUG=/^[a-z0-9][a-z0-9_-]{0,79}$/

const postContract=(row:PostRow):PagePost=>({slug:row.slug,category:row.category||'',title:row.title,excerpt:row.excerpt||'',imageKey:row.image_key||'',imageAlt:row.image_alt||''})
function formContract(row:FormRow){
 return {slug:row.slug,title:row.title,description:row.description,fields:JSON.parse(row.fields_json),consentText:row.consent_text,version:row.updated_at,state:formAvailability(row)}
}
async function readBoards(db:D1Database,boards:BoardRow[]):Promise<Record<string,PagePost[]>>{
 if(!boards.length)return {}
 const lists=await db.batch<PostRow>(boards.map(board=>{
  const open=publicPostClause(board.slug)
  return db.prepare(`SELECT slug,category,title,excerpt,image_key,image_alt FROM posts
   WHERE ${open.sql} AND visibility='public' ORDER BY ${boardPostOrder(board)} LIMIT ?`).bind(...open.values,PAGE_SIZE)
 }))
 return Object.fromEntries(boards.map((board,i)=>[board.slug,lists[i].results.map(postContract)]))
}
// 한 화면에 쓰는 여러 게시판과 신청 양식을 한 번에 준다. 누구나 볼 수 있는 내용만 담는다.
export function registerPageContent(app:Hono<AppEnv>){
 app.get('/api/cms/v1/page-content',async c=>{
  const slugs=[...new Set((c.req.query('boards')||'').split(',').filter(Boolean))],form=c.req.query('form')||''
  if(slugs.length>MAX_BOARDS||![...slugs,...(form?[form]:[])].every(slug=>SLUG.test(slug)))return c.json({error:'invalid_query'},400)
  const db=c.env.DB,modules=c.get('enabledModuleIds')
  const [boards,forms]=await db.batch<BoardRow|FormRow>([
   db.prepare('SELECT slug,default_sort FROM boards WHERE enabled=1 AND member_only=0 AND paid_access_enabled=0 AND slug IN (SELECT value FROM json_each(?))').bind(JSON.stringify(modules.has('posts')?slugs:[])),
   db.prepare('SELECT * FROM forms WHERE slug=? AND enabled=1').bind(modules.has('forms')?form:''),
  ])
  const row=forms.results[0] as FormRow|undefined
  const data:PageContent={boards:await readBoards(db,boards.results as BoardRow[]),form:row?formContract(row):null}
  c.header('Cache-Control','public, max-age=0, must-revalidate')
  return c.json({data,meta:{apiVersion:'v1'}})
 })
}
