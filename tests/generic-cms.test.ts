import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHmac } from 'node:crypto';
import worker from '../src/index.ts';
import { adminSetupPage, adminOnboardingPage, adminDashboardPage, adminContentEditorPage } from '../src/admin/ui.ts';
import { createCmsClient, videoEmbed } from '../src/cms/client.ts';
import { cloudflareStreamReference, cloudflareStreamSignedEmbed, validateCloudflareStreamSigningKey, videoProviderFor } from '../src/cms/video.ts';
import { courseEditorPage } from '../src/modules/lms/admin.ts';
import type { AppEnv } from '../src/types.ts';
function database() {
  const sql = new DatabaseSync(':memory:');
  for (const file of readdirSync('migrations').filter(file=>file.endsWith('.sql')).sort()) sql.exec(readFileSync('migrations/'+file,'utf8'));
  const db = {
    prepare(query:string) {
      let values:any[]=[];
      return {
        bind(...args:any[]) { values=args; return this; },
        async first(column?:string) { const row=sql.prepare(query).get(...values); return row ? column ? row[column] : row : null; },
        async all() { return {success:true,results:sql.prepare(query).all(...values)}; },
        execute() { const r=sql.prepare(query).run(...values); return {success:true,meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}}; },
        async run() { return this.execute(); },
      };
    },
    async batch(statements:any[]) {
      sql.exec('BEGIN');
      try { const results=statements.map(statement=>statement.execute()); sql.exec('COMMIT'); return results; }
      catch(error) { sql.exec('ROLLBACK'); throw error; }
    },
  };
  return {sql,db};
}


test('shared CMS screens contain generic branding and real configurable board shortcuts',()=>{
  const setup=String(adminSetupPage());
  assert.match(setup,/JoripCMS/);assert.doesNotMatch(setup,/이미 계정이 있나요|jp-auth/);assert.doesNotMatch(readFileSync('src/admin/ui.ts','utf8'),/JP Edu|jp-auth/);
  const modules=String(adminOnboardingPage(new Set(['posts','media']),'관리자'));
  assert.match(modules,/name="modules" value="posts" checked/);
  assert.doesNotMatch(String(adminOnboardingPage(new Set(['posts']),'운영자',false)),/data-admin-module-toggle/);
  const dashboard=String(adminDashboardPage({},[],{},new Set(['posts']),[{slug:'research-notes',name:'연구 노트',description:'논문과 참고 자료'}]));
  assert.match(dashboard,/연구 노트/);assert.match(dashboard,/\/admin\/boards\/research-notes/);assert.doesNotMatch(dashboard,/합격실적/);
  assert.ok(videoEmbed('https://vimeo.com/123456/abc123').includes('h=abc123'));
  assert.ok(videoEmbed('https://www.youtube.com/watch?v=VOeeNCJauZY'));
  assert.ok(videoEmbed('https://vimeo.com/123456', ['vimeo']));
  assert.equal(videoEmbed('https://www.youtube.com/watch?v=VOeeNCJauZY', ['vimeo']), '');
  assert.equal(videoEmbed('https://youtube.com.evil.test/watch?v=VOeeNCJauZY'),'');
});

test('lesson editor changes video fields by provider and validates Cloudflare Stream player URLs',()=>{
  const streamUrl='https://customer-abc123.cloudflarestream.com/0123456789abcdef0123456789abcdef/iframe';
  const page=String(courseEditorPage({id:'course-a',slug:'course-a',title:'강의',description:'',status:'published',access_type:'free',image_key:null,created_at:1,updated_at:1},[{id:'lesson-a',course_id:'course-a',title:'차시',content:'',sort_order:1,status:'published',archived:0,is_required:1,video_url:streamUrl,duration_seconds:60,is_preview:0,created_at:1,updated_at:1}]));
  assert.match(page,/name="video_provider" value="cloudflare-stream" checked/);
  assert.match(page,/name="video_cloudflare_stream_url" type="url" value="https:\/\/customer-abc123\.cloudflarestream\.com/);
  assert.match(page,/영상 설정 열기/);
  assert.equal(videoProviderFor(streamUrl),'cloudflare-stream');
  assert.equal(videoEmbed(streamUrl,['cloudflare-stream']),'https://customer-abc123.cloudflarestream.com/0123456789abcdef0123456789abcdef/iframe');
  assert.equal(videoEmbed(streamUrl),'');
  assert.equal(cloudflareStreamReference('https://customer-abc123.cloudflarestream.com.evil.test/0123456789abcdef0123456789abcdef/iframe'),null);
  assert.equal(cloudflareStreamReference('http://customer-abc123.cloudflarestream.com/0123456789abcdef0123456789abcdef/iframe'),null);
});

test('Cloudflare Stream signed embed tokens use the configured RSA key and expire after one hour',async()=>{
  const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  const privateJwk=await crypto.subtle.exportKey('jwk',pair.privateKey);
  const jwk=btoa(JSON.stringify(privateJwk));
  assert.equal(await validateCloudflareStreamSigningKey('key_123',jwk),true);
  assert.equal(await validateCloudflareStreamSigningKey('bad key',jwk),false);
  assert.equal(await validateCloudflareStreamSigningKey('key_123','not-a-jwk'),false);
  const now=1_800_000_000_000;
  const embed=await cloudflareStreamSignedEmbed('https://customer-abc123.cloudflarestream.com/0123456789abcdef0123456789abcdef/iframe',{keyId:'key_123',jwk},now);
  const [token]=new URL(embed).pathname.split('/').filter(Boolean);
  const parts=token.split('.');
  const decode=(value:string)=>JSON.parse(atob(value.replace(/-/g,'+').replace(/_/g,'/')));
  const header=decode(parts[0]);
  const payload=decode(parts[1]);
  assert.equal(header.alg,'RS256');
  assert.equal(header.kid,'key_123');
  assert.equal(payload.sub,'0123456789abcdef0123456789abcdef');
  assert.equal(payload.kid,'key_123');
  assert.equal(payload.exp,Math.floor(now/1000)+3600);
  const limited=await cloudflareStreamSignedEmbed('https://customer-abc123.cloudflarestream.com/0123456789abcdef0123456789abcdef/iframe',{keyId:'key_123',jwk},now,now+60000);
  const limitedToken=new URL(limited).pathname.split('/').filter(Boolean)[0];
  assert.equal(decode(limitedToken.split('.')[1]).exp,Math.floor(now/1000)+60);
  assert.equal(await cloudflareStreamSignedEmbed('https://customer-abc123.cloudflarestream.com/0123456789abcdef0123456789abcdef/iframe',{keyId:'key_123',jwk},now,now),'');
  const publicJwk=await crypto.subtle.exportKey('jwk',pair.publicKey);
  const verifyKey=await crypto.subtle.importKey('jwk',publicJwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  const signature=Uint8Array.from(atob(parts[2].replace(/-/g,'+').replace(/_/g,'/')),character=>character.charCodeAt(0));
  assert.equal(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',verifyKey,signature,new TextEncoder().encode(`${parts[0]}.${parts[1]}`)),true);
});

test('new CMS posts default to general posts while notice edits retain notice type',()=>{
  const newPost=String(adminContentEditorPage('post',undefined,[],'research-notes',[],{}));
  assert.match(newPost,/<option[^>]*value=(?:"post"|post)[^>]*selected[^>]*>일반글/);
  assert.doesNotMatch(newPost,/<option[^>]*value=(?:"notice"|notice)[^>]*selected[^>]*>공지/);
  const existingNotice=String(adminContentEditorPage('post',{type:'notice',title:'안내'},[],'research-notes',[],{}));
  assert.match(existingNotice,/<option[^>]*value=(?:"notice"|notice)[^>]*selected[^>]*>공지/);
});

test('arbitrary boards support typed fields, public filters, PDFs, roles and module revocation',async()=>{
  const {sql,db}=database();
  const objects=new Map<string,Uint8Array>();
  const env={DB:db,STORAGE:{async put(k:string,v:Uint8Array){objects.set(k,v)},async delete(k:string){objects.delete(k)},async get(k:string){const body=objects.get(k);return body?{body}:null}},ADMIN_SETUP_TOKEN:crypto.randomUUID(),SESSION_HASH_SALT:randomBytes(32).toString('hex'),DATA_ENCRYPTION_KEY:randomBytes(32).toString('hex')} as unknown as AppEnv['Bindings'];
  const origin='https://cms.example.test';
  const request=(path:string,method='GET',body?:unknown,cookie='')=>worker.request(origin+path,{method,headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})},env);
  try {
    const password=randomBytes(24).toString('hex');
    const setup=await request('/api/admin/setup','POST',{username:'first-admin',displayName:'관리자',setupToken:env.ADMIN_SETUP_TOKEN,password,passwordConfirm:password});
    assert.equal(setup.status,200);
    const cookie=setup.headers.get('set-cookie')!.split(';')[0];
    assert.equal((await request('/api/admin/setup','POST',{})).status,409);
    assert.equal((await request('/api/admin/onboarding','POST',{displayName:'관리자',modules:['users','posts','media','operations']},cookie)).status,200);
    assert.equal((await request('/api/admin/boards','POST',{slug:'research-notes',name:'연구 노트',description:'연구 자료'},cookie)).status,201);
    for (const [key,type,visible] of [['release_year','number',true],['recording','video',true],['source','url',true],['internal_notes','text',false]] as const) {
      const response=await request('/api/admin/boards/research-notes/fields','POST',{key,type,label:key,show_public:visible,required:key==='release_year'},cookie);
      assert.equal(response.status,201,await response.clone().text());
    }
    const payload={title:'연구 영상과 첨부자료',body:'<p>연구 결과 본문</p>',status:'published',custom_fields:{release_year:'2030',recording:'https://youtu.be/VOeeNCJauZY',source:'https://example.org/research',internal_notes:'공개하면 안 되는 메모'}};
    const invalid={...payload,custom_fields:{...payload.custom_fields,recording:'https://evil.test/video'}};
    assert.equal((await request('/api/admin/boards/research-notes/posts','POST',invalid,cookie)).status,400);
    assert.equal((await request('/api/admin/content/post','POST',{...invalid,board:'research-notes'},cookie)).status,400);
    const saved=await request('/api/admin/boards/research-notes/posts','POST',payload,cookie);assert.equal(saved.status,201,await saved.clone().text());
    const post=await saved.json() as any;
    const client=createCmsClient({baseUrl:origin,fetch:((url,init)=>worker.request(String(url),init,env)) as typeof fetch});
    const listing=await client.posts('research-notes',{fields:{release_year:'2030'},facets:['release_year'],sortField:'release_year',sortDirection:'desc'});
    assert.equal(listing.meta.total,1);assert.equal(listing.data[0].fields.recording,payload.custom_fields.recording);
    assert.equal(listing.data[0].attachmentCount,0);
    assert.deepEqual(listing.meta.facets.release_year,['2030']);assert.equal(listing.data[0].fields.internal_notes,undefined);
    assert.equal((await client.posts('research-notes',{q:'2030'})).meta.total,1);
    assert.equal((await request('/api/cms/v1/boards/research-notes/posts?field.internal_notes=secret')).status,400);
    assert.equal((await request('/api/cms/v1/boards/research-notes/posts?sortField=release_year%3BDROP%20TABLE%20posts')).status,400);
    const form=new FormData();form.set('file',new File(['%PDF-1.4\n%%EOF'],'research.pdf',{type:'application/pdf'}));
    const uploaded=await worker.request(origin+'/api/admin/boards/research-notes/posts/'+post.id+'/attachments',{method:'POST',headers:{Origin:origin,Cookie:cookie},body:form},env);
    assert.equal(uploaded.status,201,await uploaded.clone().text());const file=await uploaded.json() as any;
    assert.equal((await client.posts('research-notes',{fields:{release_year:'2030'}})).data[0].attachmentCount,1);
    assert.equal((await client.post('research-notes',post.slug)).data.attachments?.[0].name,'research.pdf');
    assert.equal((await request(file.url)).status,200);
    for (const [role,read,write] of [['super_admin',true,true],['owner',true,true],['manager',true,true],['editor',true,true],['viewer',true,false],['support',false,false],['commerce',false,false],['instructor',false,false]] as const) {
      sql.prepare('UPDATE admin_accounts SET role=?').run(role);
      assert.equal((await request('/api/admin/boards/research-notes/posts','GET',undefined,cookie)).status,read?200:403,role+' read');
      assert.equal((await request('/api/admin/boards/research-notes/posts/'+post.id,'PATCH',payload,cookie)).status,write?200:403,role+' write');
      if(role!=='super_admin') assert.equal((await request('/api/admin/onboarding','POST',{displayName:'운영자',modules:['posts']},cookie)).status,403);
    }
    sql.exec("UPDATE admin_accounts SET role='super_admin'");
    const token=randomBytes(32).toString('hex');
    sql.prepare('INSERT INTO users(id,email,name,created_at,updated_at) VALUES(?,?,?,?,?)').run('member','member@example.test','회원',Date.now(),Date.now());
    sql.prepare('INSERT INTO user_sessions(session_hash,user_id,expires_at,last_used_at,created_at) VALUES(?,?,?,?,?)').run(createHmac('sha256',env.SESSION_HASH_SALT).update(token).digest('hex'),'member',Date.now()+60000,Date.now(),Date.now());
    sql.prepare("UPDATE posts SET visibility='private' WHERE id=?").run(post.id);
    assert.equal((await request('/api/cms/v1/boards/research-notes/posts/'+post.slug)).status,404);
    assert.equal((await request(file.url,'GET',undefined,'__Host-user_session='+token)).status,404);
    assert.equal((await request(file.url,'GET',undefined,cookie)).status,200);
    sql.prepare("UPDATE posts SET visibility='public',status='draft' WHERE id=?").run(post.id);
    assert.equal((await request(file.url)).status,404);
    assert.equal((await request(file.url,'GET',undefined,cookie)).status,200);
    sql.prepare("UPDATE site_settings SET setting_value=? WHERE setting_key='enabled_modules'").run(JSON.stringify(['dashboard','modules','settings']));
    for(const path of ['/admin/boards/research-notes','/api/admin/boards/research-notes/posts','/api/cms/v1/boards/research-notes/posts',file.url]) assert.equal((await request(path,'GET',undefined,cookie)).status,404,path+' module off');
  } finally {sql.close()}
});

test('concurrent initial registration creates exactly one highest-privilege account',async()=>{
  const {sql,db}=database();
  const env={DB:db,ADMIN_SETUP_TOKEN:crypto.randomUUID(),SESSION_HASH_SALT:randomBytes(32).toString('hex')} as unknown as AppEnv['Bindings'];
  try {
    const password=randomBytes(24).toString('hex');
    const responses=await Promise.all(['first-admin','second-admin'].map(username=>worker.request('https://cms.example.test/api/admin/setup',{method:'POST',headers:{Origin:'https://cms.example.test','Content-Type':'application/json'},body:JSON.stringify({username,displayName:'관리자',setupToken:env.ADMIN_SETUP_TOKEN,password,passwordConfirm:password})},env)));
    assert.deepEqual(responses.map(response=>response.status).sort(),[200,409]);
    assert.equal((sql.prepare("SELECT COUNT(*) n FROM admin_accounts WHERE role='super_admin'").get() as any).n,1);
  } finally {sql.close()}
});
