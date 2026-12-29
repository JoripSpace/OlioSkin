import type {Hono} from 'hono'
import type {AppEnv} from '../src/types.ts'
import {PAGE,ASSETS} from './generated.ts'
import {withContent} from './first-load.ts'
const BOARDS=[...PAGE.matchAll(/data-board="([^"]+)"/g)].map(found=>found[1])
export function registerFrontend(app:Hono<AppEnv>){
const assets=ASSETS
app.get('/',async c=>c.html(await withContent(app,c,PAGE,BOARDS,true),200,{'Cache-Control':'max-age=0, must-revalidate'}))
app.get('*',(c,next)=>{
 const a=assets[c.req.path]
 if(!Object.hasOwn(assets,c.req.path))return next()
 const etag='"'+a.version+'"'
 c.header('Cache-Control',c.req.query('v')===a.version?'public, max-age=31536000, immutable':'no-cache')
 c.header('ETag',etag)
 if(c.req.header('If-None-Match')===etag)return c.body(null,304)
 c.header('Content-Type',a.type)
 return c.body(Uint8Array.from(atob(a.data),ch=>ch.charCodeAt(0)))
})
}
