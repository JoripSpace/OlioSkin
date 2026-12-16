
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const assets={}
let page=readFileSync('frontend/index.html','utf8')
function add(name,bytes,type){
 const version=createHash('sha1').update(bytes).digest('hex').slice(0,10)
 assets['/'+name]={type,version,data:bytes.toString('base64')}
 page=page.replaceAll('/'+name,'/'+name+'?v='+version)
}
for(const name of ["hero","p0","p1","p2","p-toner","p-oil","p-sun","p-hand","p-body","p-lip","p-set"])add(name+'.webp',readFileSync('frontend/assets/'+name+'.webp'),'image/webp')
add('site.css',readFileSync('frontend/site.css'),'text/css; charset=utf-8')
add('app.js',readFileSync('frontend/app.js'),'text/javascript; charset=utf-8')
writeFileSync('frontend/generated.ts','export const PAGE='+JSON.stringify(page)+';\nexport const ASSETS:Record<string,{version:string,type:string,data:string}>='+JSON.stringify(assets)+';\n')
const {slug,version}=JSON.parse(readFileSync('joripspace-template.json','utf8'))
let installed=version
try{installed=JSON.parse(readFileSync('cms/market-lock.json','utf8')).version}catch(e){if(e.code!=='ENOENT')throw e}
if(!process.argv.includes('--assets')) await build({define:{__CMS_RELEASE__:JSON.stringify({slug,version:installed})},entryPoints:['src/index.ts'],bundle:true,minify:true,external:['cloudflare:*'],format:'esm',outfile:'dist/worker.js'})
