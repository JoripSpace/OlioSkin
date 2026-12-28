import assert from 'node:assert/strict';
import test from 'node:test';
import { Hono } from 'hono';
import { memoryD1 } from './support/sqlite.ts';
import { canLearn, enrollmentState, periodInput } from '../src/modules/lms/access.ts';
import { grantEnrollment, updateLessonProgress, setEnrollmentPeriod } from '../src/modules/lms/service.ts';
import { submitForm, changeSubmissionStatus, readFields, type FormRow } from '../src/modules/forms/service.ts';
import { issueUserSession, issueAdminSession, decryptJson } from '../src/security.ts';
import worker from '../src/index.ts';
import type { AppEnv } from '../src/types.ts';

const userId='a'.repeat(32),otherUser='b'.repeat(32);
const environment=(db:D1Database)=>({DB:db,STORAGE:{} as R2Bucket,SESSION_HASH_SALT:'fixture-salt',DATA_ENCRYPTION_KEY:'fixture-encryption-key'});
const ctx={waitUntil() {},passThroughOnException(){}} as ExecutionContext;
function fixtures(sqlite:ReturnType<typeof memoryD1>['sqlite']){
  sqlite.exec(`INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('enabled_modules','["dashboard","users","posts","forms","lms","media","settings","operations","modules","audit"]',1) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
    INSERT INTO users(id,email,name,status,created_at,updated_at,email_verified_at) VALUES('${userId}','member@example.test','회원','active',1,1,1),('${otherUser}','other@example.test','다른 회원','active',1,1,1);
    INSERT INTO courses(id,slug,title,description,status,access_type,duration_days,created_at,updated_at) VALUES('course-a','neutral-course','중립 강의','설명','published','paid',30,1,1),('course-b','other-course','다른 강의','설명','published','paid',NULL,1,1);
    INSERT INTO lessons(id,course_id,title,content,sort_order,status,is_required,is_preview,video_url,duration_seconds,created_at,updated_at) VALUES('lesson-a','course-a','첫 차시','<p>수업</p><script>bad()</script>',1,'published',1,0,'https://vimeo.com/123456/abcdef',100,1,1),('preview-a','course-a','맛보기','샘플',2,'published',0,1,'https://vimeo.com/123456/abcdef',100,1,1),('lesson-b','course-b','다른 강의 차시','비공개',1,'published',1,0,'',0,1,1);
    INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed) VALUES('admin','fixture','fixture',1,'super_admin','active',1),('editor','fixture','fixture',1,'editor','active',1);`);
}
async function cookie(db:D1Database,kind:'member'|'admin'|'editor'){
  const app=new Hono<AppEnv>();app.get('/',async c=>{if(kind==='member')await issueUserSession(c,userId);else await issueAdminSession(c,kind);return c.text('ok')});
  const response=await app.fetch(new Request('https://example.test'),environment(db),ctx);
  return response.headers.get('Set-Cookie')!.split(';')[0];
}
function formFixture(sqlite:ReturnType<typeof memoryD1>['sqlite'],capacity=1):FormRow{
  const fields=JSON.stringify([{key:'name',label:'이름',type:'text',required:true,options:[]},{key:'email',label:'이메일',type:'email',required:true,options:[]}]);
  sqlite.prepare(`INSERT INTO forms(id,slug,title,description,kind,fields_json,consent_text,enabled,capacity,created_at,updated_at) VALUES('form-a','neutral-event','행사 신청','설명','event',?,'테스트 동의 안내',1,?,1,1)`).run(fields,capacity);
  return sqlite.prepare('SELECT * FROM forms WHERE id=?').get('form-a') as FormRow;
}
test('enrollment periods expire at the boundary and validate dates',()=>{
  assert.equal(canLearn({status:'completed',starts_at:100,expires_at:200},199),true);
  assert.equal(enrollmentState({status:'active',starts_at:100,expires_at:200},200),'expired');
  assert.equal(enrollmentState({status:'active',starts_at:100,expires_at:null},99),'scheduled');
  assert.equal(canLearn({status:'cancelled',starts_at:null,expires_at:null}),false);
  assert.equal(periodInput('bad',null),null);assert.equal(periodInput(100,100),null);
});
test('actual migrations support grant, expiration, sticky completion and cross-course denial',async()=>{
  const {db,sqlite,close}=memoryD1();try{
    fixtures(sqlite);const granted=await grantEnrollment(db,userId,'course-a','admin',null,'admin',null);
    assert.equal(granted.created,true);assert.equal((await grantEnrollment(db,userId,'course-a','admin',null,'admin',null)).created,false);
    const period=sqlite.prepare('SELECT starts_at,expires_at FROM enrollments WHERE id=?').get(granted.id) as {starts_at:number;expires_at:number};
    assert.equal(period.expires_at-period.starts_at,30*86400000);
    assert.equal((await updateLessonProgress(db,userId,'course-a','lesson-b',true,0)).status,403);
    assert.equal((await updateLessonProgress(db,otherUser,'course-a','lesson-a',true,0)).status,403);
    assert.equal((await updateLessonProgress(db,userId,'course-a','lesson-a',true,101)).status,400);
    assert.equal((await updateLessonProgress(db,userId,'course-a','lesson-a',true,90)).status,200);
    assert.equal((await updateLessonProgress(db,userId,'course-a','lesson-a',false,20)).status,200);
    assert.ok(sqlite.prepare('SELECT completed_at FROM lesson_progress WHERE lesson_id=?').get('lesson-a')!.completed_at);
    assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM enrollment_history WHERE source_type='progress'").get()!.n,1);
    await setEnrollmentPeriod(db,granted.id,null,Date.now()-1,'admin','기간 만료 테스트');
    assert.equal((await updateLessonProgress(db,userId,'course-a','lesson-a',false,30)).status,403);
    assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM enrollment_period_history').get()!.n,1);
  }finally{close()}
});
test('forms encrypt contact data, deduplicate retries and enforce capacity in the insertion',async()=>{
  const {db,sqlite,close}=memoryD1();try{
    const form=formFixture(sqlite),input={version:1,consent:true,values:{name:'Test Person',email:'person@example.test'}};
    const first=await submitForm(db,form,input,'request-key-000001','key','salt');assert.equal(first.status,201);
    const retry=await submitForm(db,form,input,'request-key-000001','key','salt');assert.equal(retry.status,200);assert.equal(retry.body.id,first.body.id);
    assert.equal((await submitForm(db,form,{...input,values:{name:'Other',email:'other@example.test'}},'request-key-000001','key','salt')).status,409);
    assert.equal((await submitForm(db,form,input,'request-key-000002','key','salt')).status,409);
    const row=sqlite.prepare('SELECT * FROM form_submissions').get()!;
    assert.equal(String(row.payload_cipher).includes('person@example.test'),false);
    assert.equal((await decryptJson<Record<string,string>>(String(row.payload_cipher),'key')).email,'person@example.test');
    assert.equal((await changeSubmissionStatus(db,String(first.body.id),'reviewing','internal note','admin')).status,200);
    assert.equal((await changeSubmissionStatus(db,String(first.body.id),'cancelled',null,'admin')).status,200);
    assert.equal(sqlite.prepare('SELECT internal_note FROM form_submissions WHERE id=?').get(String(first.body.id))?.internal_note,'internal note');
    assert.equal((await submitForm(db,form,input,'request-key-000002','key','salt')).status,201);
    assert.equal((await changeSubmissionStatus(db,String(first.body.id),'received','','admin')).status,409);
    assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM form_submission_history').get()!.n,2);
  }finally{close()}
});
test('form schemas reject unknown fields, stale definitions, invalid email and missing consent',async()=>{
  const {db,sqlite,close}=memoryD1();try{
    const form=formFixture(sqlite);assert.equal(readFields([{key:'key',label:'one',type:'text',required:true},{key:'key',label:'two',type:'text',required:false}]),null);
    const input={version:1,consent:true,values:{name:'Person',email:'person@example.test'}};
    for(const bad of [{...input,consent:false},{...input,values:{...input.values,admin:'true'}},{...input,values:{...input.values,email:'bad'}}])assert.equal((await submitForm(db,form,bad,'request-key-000001','key','salt')).status,400);
    assert.equal((await submitForm(db,form,{...input,version:0},'request-key-000001','key','salt')).status,409);
    assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM form_submissions').get()!.n,0);
  }finally{close()}
});
test('versioned learning API separates public samples, membership and private progress',async()=>{
  const {db,sqlite,close}=memoryD1();try{
    fixtures(sqlite);const env=environment(db),auth=await cookie(db,'member');
    const request=(path:string,headers:Record<string,string>={})=>worker.fetch(new Request('https://example.test'+path,{headers}),env,ctx);
    const denied=await request('/api/cms/v1/courses/neutral-course/lessons/lesson-a');assert.equal(denied.status,401);assert.ok(!((await denied.text()).includes('abcdef')));
    const sample=await request('/api/cms/v1/courses/neutral-course/lessons/preview-a');assert.equal(sample.status,200);assert.equal(sample.headers.get('Cache-Control'),'private, no-store');
    assert.ok((await sample.text()).includes('h=abcdef'));
    assert.equal((await request('/api/cms/v1/courses/neutral-course/lessons/lesson-a',{Cookie:auth})).status,403);
    const grant=await grantEnrollment(db,userId,'course-a','admin',null,'admin',null);
    const lesson=await request('/api/cms/v1/courses/neutral-course/lessons/lesson-a',{Cookie:auth});assert.equal(lesson.status,200);assert.ok(!(await lesson.text()).includes('<script>'));
    const spoof=await worker.fetch(new Request('https://example.test/api/cms/v1/me/progress/course-a/lesson-a',{method:'POST',headers:{Cookie:auth,Origin:'https://untrusted.test','Content-Type':'application/json'},body:JSON.stringify({completed:true,lastPosition:20})}),env,ctx);assert.equal(spoof.status,403);
    await setEnrollmentPeriod(db,grant.id,null,Date.now()-1,'admin','기간 만료');
    assert.equal((await request('/api/cms/v1/courses/neutral-course/lessons/lesson-a',{Cookie:auth})).status,403);
    sqlite.prepare("UPDATE site_settings SET setting_value='[\"dashboard\"]' WHERE setting_key='enabled_modules'").run();
    assert.equal((await request('/api/cms/v1/courses')).status,404);
    assert.equal((await request('/api/cms/v1/samples')).status,404);
  }finally{close()}
});
test('Cloudflare Stream key setup is encrypted and playback tokens require an active enrollment',async()=>{
  const {db,sqlite,close}=memoryD1();try{
    fixtures(sqlite);
    const env=environment(db);
    const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
    const jwk=btoa(JSON.stringify(await crypto.subtle.exportKey('jwk',pair.privateKey)));
    const admin=await cookie(db,'admin');
    const saveRequest=(origin:string)=>worker.fetch(new Request('https://example.test/admin/lms/video-settings',{method:'POST',headers:{Cookie:admin,Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({action:'save',keyId:'stream-test-key',jwk}).toString()}),env,ctx);
    assert.equal((await saveRequest('https://attacker.test')).status,403);
    const saved=await saveRequest('https://example.test');assert.equal(saved.status,303);
    const setting=sqlite.prepare("SELECT setting_value FROM site_settings WHERE setting_key='lms_cloudflare_stream_signing'").get() as {setting_value:string};
    assert.equal(setting.setting_value.includes(jwk),false);
    const settingsPage=await worker.fetch(new Request('https://example.test/admin/lms/video-settings',{headers:{Cookie:admin}}),env,ctx);
    const settingsHtml=await settingsPage.text();assert.equal(settingsPage.status,200);assert.match(settingsHtml,/stream-test-key/);assert.equal(settingsHtml.includes(jwk),false);

    const videoId='0123456789abcdef0123456789abcdef';
    sqlite.prepare('INSERT INTO lessons(id,course_id,title,content,sort_order,status,is_required,is_preview,video_url,duration_seconds,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run('stream-lesson','course-a','Stream 차시','',3,'published',1,0,`https://customer-abc123.cloudflarestream.com/${videoId}/iframe`,60,1,1);
    const path='/api/cms/v1/courses/neutral-course/lessons/stream-lesson';
    assert.equal((await worker.fetch(new Request(`https://example.test${path}`),env,ctx)).status,401);
    const member=await cookie(db,'member');
    assert.equal((await worker.fetch(new Request(`https://example.test${path}`,{headers:{Cookie:member}}),env,ctx)).status,403);
    await grantEnrollment(db,userId,'course-a','admin',null,'admin',null);
    const playback=await worker.fetch(new Request(`https://example.test${path}`,{headers:{Cookie:member}}),env,ctx);
    assert.equal(playback.status,200);
    const payload=await playback.json() as {data:{videoUrl:string}};
    const token=new URL(payload.data.videoUrl).pathname.split('/').filter(Boolean)[0];
    const parts=token.split('.');
    const decode=(value:string)=>JSON.parse(atob(value.replace(/-/g,'+').replace(/_/g,'/')));
    assert.equal(decode(parts[1]).sub,videoId);
    const publicJwk=await crypto.subtle.exportKey('jwk',pair.publicKey);
    const verifyKey=await crypto.subtle.importKey('jwk',publicJwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    const signature=Uint8Array.from(atob(parts[2].replace(/-/g,'+').replace(/_/g,'/')),character=>character.charCodeAt(0));
    assert.equal(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',verifyKey,signature,new TextEncoder().encode(`${parts[0]}.${parts[1]}`)),true);
  }finally{close()}
});
test('forms admin enforces authentication, role and same-origin checks',async()=>{
  const {db,sqlite,close}=memoryD1();try{
    fixtures(sqlite);formFixture(sqlite);const env=environment(db),editor=await cookie(db,'editor'),admin=await cookie(db,'admin');
    assert.equal((await worker.fetch(new Request('https://example.test/admin/forms'),env,ctx)).status,302);
    assert.equal((await worker.fetch(new Request('https://example.test/admin/forms',{headers:{Cookie:editor}}),env,ctx)).status,403);
    const page=await worker.fetch(new Request('https://example.test/admin/forms',{headers:{Cookie:admin}}),env,ctx);assert.equal(page.status,200);assert.ok((await page.text()).includes('행사 신청'));
    const mutation=await worker.fetch(new Request('https://example.test/api/admin/forms/form-a',{method:'PATCH',headers:{Cookie:admin,Origin:'https://untrusted.test','Content-Type':'application/json'},body:'{}'}),env,ctx);assert.equal(mutation.status,403);

    const getEditor = async (path: string) => {
      const response = await worker.fetch(new Request('https://example.test' + path, { headers: { Cookie: admin } }), env, ctx);
      assert.equal(response.status, 200);
      return (await response.text()).split('<template data-definition-template>')[0];
    };
    const existing = await getEditor('/admin/forms/form-a/edit');
    assert.match(existing, /<h2>행사 신청<\/h2>/);
    assert.match(existing, /id="application-basics">기본 정보/);
    assert.match(existing, /신청자가 입력할 항목/);
    assert.match(existing, /href=\/admin\/forms\/form-a\/submissions/);
    assert.equal((existing.match(/data-definition-field>/g) ?? []).length, 2);
    assert.match(existing, /name="field_key" value="email"/);
    const newForm = await getEditor('/admin/forms/new');
    assert.doesNotMatch(newForm, /data-definition-field>/);
    assert.match(newForm, /data-definition-empty>/);

    const change = await worker.fetch(new Request('https://example.test/api/admin/forms/form-a', {
      method: 'PATCH',
      headers: { Cookie: admin, Origin: 'https://example.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '새 설명회', slug: 'neutral-event', kind: 'event', enabled: true, version: 1, consent_text: '동의 안내', capacity: '25',
        fields: [
          { key: 'email', label: '답변 받을 이메일', type: 'email', required: true, options: [] },
          { key: 'field_1', label: '참여 유형', type: 'select', required: true, options: ['학생', '학부모'] },
        ],
      }),
    }), env, ctx);
    assert.equal(change.status, 200);
    const updated = await getEditor('/admin/forms/form-a/edit');
    assert.match(updated, /<h2>새 설명회<\/h2>/);
    assert.match(updated, /name="field_key" value="email"/);
    assert.match(updated, /학생\s+학부모/);
    assert.equal(sqlite.prepare("SELECT capacity FROM forms WHERE id='form-a'").get()?.capacity, 25);
  }finally{close()}
});
test('one product can grant a package without duplicate course mappings',()=>{
  const {sqlite,close}=memoryD1();try{
    fixtures(sqlite);sqlite.exec("INSERT INTO products(id,slug,name,price,created_at,updated_at) VALUES('product','package','묶음',100,1,1);INSERT INTO course_products(course_id,product_id,created_at) VALUES('course-a','product',1),('course-b','product',1);");
    assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM course_products WHERE product_id='product'").get()!.n,2);
    assert.throws(()=>sqlite.exec("INSERT INTO course_products(course_id,product_id,created_at) VALUES('course-a','product',1)"));
  }finally{close()}
});
