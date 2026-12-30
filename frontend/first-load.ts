import type {Context,Hono} from 'hono'
import type {PageContent} from '../cms/extensions/page-content.ts'
import {createCmsClient} from '../src/cms/client.ts'
import type {AppEnv} from '../src/types.ts'

const FORM='consultation'

// 화면의 요청 경로와 같은 이름으로 담아, 담긴 항목은 화면에서 다시 요청하지 않는다.
async function readContent(app:Hono<AppEnv>,c:Context<AppEnv>,slugs:readonly string[],shop:boolean){
 const baseUrl=new URL(c.req.url).origin
 // 같은 워커의 공개 API를 부른다. 방문자 쿠키는 넘기지 않아 공개 글만 받는다.
 const request=async(url:string|URL|Request,init?:RequestInit)=>app.request(String(url),{headers:init?.headers},c.env)
 const page=async()=>{
  const res=await request(`${baseUrl}/api/cms/v1/page-content?boards=${slugs.join(',')}&form=${FORM}`)
  if(!res.ok)throw new Error('cms_request_failed:'+res.status)
  const {boards,form}=(await res.json() as {data:PageContent}).data
  return {...Object.fromEntries(Object.entries(boards).map(([slug,posts])=>[`boards/${slug}/posts?pageSize=24`,posts])),...(form?{['forms/'+FORM]:form}:{})}
 }
 const products=async()=>({products:(await createCmsClient({baseUrl,fetch:request}).products()).data})
 const parts=await Promise.all([page(),shop?products():{}].map(async part=>{
  try{return await part}catch(error){console.error('first-load',error);return {}}
 }))
 return Object.assign({},...parts)
}
// 화면을 먼저 보내고 글을 이어서 보낸다. 담지 못한 항목은 화면에서 다시 요청한다.
export function withContent(app:Hono<AppEnv>,c:Context<AppEnv>,page:string,slugs:readonly string[],shop=false){
 const encoder=new TextEncoder()
 const content=readContent(app,c,slugs,shop)
 const body=new ReadableStream<Uint8Array>({
  async start(controller){
   controller.enqueue(encoder.encode(page))
   const json=JSON.stringify(await content).replace(/</g,'\\u003c')
   controller.enqueue(encoder.encode('<script type="application/json" id="first-load">'+json+'</script>'))
   controller.close()
  },
 })
 return c.body(body,200,{'Content-Type':'text/html; charset=UTF-8','Cache-Control':'max-age=0, must-revalidate'})
}
