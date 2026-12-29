import { batchedPages } from '../src/admin/read-batch.ts';
import { adminRoles, hasPermission, permissionForModule } from '../src/admin/permissions.ts';
import { createHmac } from 'node:crypto';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import app from '../src/index.ts';
import { encryptJson } from '../src/security.ts';
import { submitForm, type FormRow } from '../src/modules/forms/service.ts';
import { normalizeModuleIds, adminModules, retainedAdminModules } from '../src/admin/modules.ts';

function fixture() {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of readdirSync(new URL('../migrations/', import.meta.url)).sort()) {
    if (/^0\d+_.*\.sql$/.test(file)) {
      sqlite.exec(readFileSync(new URL('../migrations/' + file, import.meta.url), 'utf8'));
    }
  }
  sqlite.exec("INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role) VALUES('tester','fake','fake',1,'super_admin')");
  sqlite.prepare("INSERT INTO admin_sessions(session_hash,admin_username,expires_at,created_at) VALUES(?,'tester',?,1)")
    .run(createHmac('sha256','local-test').update('a'.repeat(64)).digest('hex'), Date.now()+3600000);
  const actor = { set role(role: string) { sqlite.prepare("UPDATE admin_accounts SET role=? WHERE username='tester'").run(role); } };
  const reads: string[] = [];
  type Value = string | number | null;
  const DB = {
    prepare(sql: string) {
      const statement = sqlite.prepare(sql);
      function bound(values: Value[]) {
        return {
          bind: (...parameters: Value[]) => bound(parameters),
          async first<T>(column?: string) {
            reads.push(sql);
            const row = statement.get(...values);
            return ((column ? row?.[column] : row) ?? null) as T | null;
          },
          async all<T>() { reads.push(sql); return { results: statement.all(...values) as T[] }; },
          async run() { return this.execute(); },
          execute() { if (statement.columns().length) return { results: statement.all(...values) }; return { meta: statement.run(...values) }; }
        };
      }
      return bound([]);
    },
    async batch(statements: { execute(): unknown }[]) {
      reads.push('batch');
      sqlite.exec('BEGIN');
      try {
        const results = statements.map((statement) => statement.execute());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };

  sqlite.exec(`INSERT INTO forms(id,slug,title,kind,fields_json,created_at,updated_at)
    VALUES('old','legacy','기존 행사','event','[]',1,1);
    INSERT INTO form_submissions(id,form_id,payload_cipher,schema_json,consent_text,consent_at,idempotency_key,request_hash,created_at,updated_at)
    VALUES('existing','old','encrypted','[]','ok',1,'key','hash',1,1);
    INSERT INTO inquiries(id,public_code,password_salt,password_hash,contact_cipher,category,subject,body,created_at,updated_at)
    VALUES('original','REF123','salt','hash','encrypted','사이트 폼','기존 문의','private-body',2,2);
    INSERT OR REPLACE INTO site_settings VALUES('enabled_modules','["dashboard","inquiries","settings"]',1);`);
  sqlite.exec(readFileSync(new URL('../migrations/20261228_unified_forms.sql',import.meta.url),'utf8'));
  const env = {DB, SESSION_HASH_SALT:'local-test',DATA_ENCRYPTION_KEY:'local-encryption'};
  const request = (path: string, body?: object, key='key-for-testing-repeat', method=body?'POST':'GET') =>
    app.request('http://localhost'+path,{
      method, headers:{Origin:'http://localhost',Cookie:'admin_session='+'a'.repeat(64),'Content-Type':'application/json','Idempotency-Key':key},
      body:body ? JSON.stringify(body):undefined,
    },env);
  return {sqlite,request,actor,DB,reads};
}

const definition = {title:'기본 폼',slug:'contact',fields:[{key:'question',label:'질문',type:'text',required:true}],enabled:true,consent_text:'consent',capacity:1,reply_enabled:true};

test('old module flags, existing submissions and external forms share one searchable inbox',async()=>{
  const {sqlite,request,actor}=fixture();
  assert.deepEqual(normalizeModuleIds(['inquiries','forms']),['forms']);
  assert.deepEqual(sqlite.prepare('pragma foreign_key_check').all(),[]);
  assert.equal(sqlite.prepare("select kind from forms where id='old'").get()?.kind,'event');
  const inbox = await (await request('/admin/forms/submissions')).text();
  assert.ok(inbox.includes('기존 문의') && inbox.includes('기존 행사') && !inbox.includes('private-body'),inbox.slice(0,120));
  assert.ok(!inbox.includes('/admin/notifications'));
  assert.equal((await request('/admin/dashboard')).status,200);
  const filtered = await (await request('/admin/forms/submissions?form=old')).text();
  assert.ok(!filtered.includes('기존 문의') && filtered.includes('/admin/forms/submissions/existing'));
  const combined=await (await request('/admin/forms/submissions?form='+encodeURIComponent('multi:'+JSON.stringify(['old','site:사이트 폼'])))).text();
  assert.ok(combined.includes('기존 문의') && combined.includes('existing'));
  const legacy = await request('/admin/inquiries?status=received');
  assert.equal(legacy.headers.get('location'),'/admin/forms/submissions?status=received');
  assert.ok((await (await request('/admin/forms')).text()).includes('사이트 연결 폼'));
  const editor=await (await request('/admin/forms/new')).text();
  assert.ok(editor.includes('reply_enabled') && !editor.includes('name="kind"'));
  actor.role='editor';
  assert.equal((await request('/admin/forms/submissions')).status,403);
  assert.equal((await request('/api/admin/forms/submissions/existing/replies',{body:'test'})).status,403);
  sqlite.exec(`UPDATE site_settings SET setting_value='["dashboard","settings"]' WHERE setting_key='enabled_modules'`);
  assert.equal((await request('/api/cms/v1/forms')).status,404);
  assert.equal((await request('/admin/inquiries/original')).status,404);
});

test('optional answers require a password and never return contact or internal notes',async()=>{
  const {request,sqlite}=fixture();
  const created=await request('/api/admin/forms',definition);
  assert.equal(created.status,200);
  const {id:formId,version}=await created.json();
  const api='/api/cms/v1/forms/contact';
  const {data}=await (await request(api)).json();
  assert.equal(data.kind,'generic');
  assert.equal(data.replyEnabled,true);
  const input={version,values:{question:'private contact'},consent:true};
  const password='test-password';
  assert.equal((await request(api+'/submissions',input)).status,400);
  const sent=await request(api+'/submissions',{...input,password});
  assert.equal(sent.status,201);
  const {id}=await sent.json();
  assert.equal((await request(api+'/submissions',{...input,password})).status,200);
  assert.equal((await request(api+'/submissions',{...input,password},'another-key-for-testing')).status,409);
  const admin='/api/admin/forms/submissions/'+id;
  assert.equal((await request(admin,{status:'reviewing',note:'private note'},undefined,'PATCH')).status,200);
  assert.equal((await request(admin+'/replies',{body:'public reply'})).status,200);
  assert.equal((await request(admin+'/replies',{body:'public reply'})).status,409);
  assert.equal((await request(api+'/check',{id,password:'bad-password'})).status,403);
  const checked=await (await request(api+'/check',{id,password})).json();
  assert.equal(checked.data.status,'completed');
  assert.equal(checked.data.replies[0].body,'public reply');
  assert.doesNotMatch(JSON.stringify(checked),/private|actor_id|password/);
  assert.ok((await (await request('/admin/forms/submissions/'+id)).text()).includes('private contact'));
  assert.equal((await request(admin,{status:'cancelled'},undefined,'PATCH')).status,200);
  assert.equal((await request(admin+'/replies',{body:'late'})).status,409);
  assert.equal(sqlite.prepare('select count(*) n from form_submission_history').get()?.n,3);
  assert.equal((await request('/api/admin/forms/'+formId,{...definition,version,reply_enabled:false},undefined,'PATCH')).status,200);
  const updated=await (await request(api)).json();
  assert.equal((await request(api+'/submissions',{...input,version:updated.data.version},'next-key-for-testing')).status,201);
  assert.equal(sqlite.prepare("select count(*) n from outbox_events where event_type='email.form_received'").get()?.n,0);
});

test('notification is queued only once and only for accepted submissions',async()=>{
  const {sqlite,DB,request}=fixture();
  await request('/api/admin/forms',{...definition,reply_enabled:false});
  sqlite.exec("UPDATE forms SET notify_enabled=1 WHERE slug='contact'");
  const form=sqlite.prepare("SELECT * FROM forms WHERE slug='contact'").get() as FormRow;
  const submit=(key:string)=>submitForm(DB as unknown as D1Database,form,{version:form.updated_at,consent:true,values:{question:'private'}},key,'local-encryption','local-test',true);
  assert.equal((await submit('key-for-testing-repeat')).status,201);
  assert.equal((await submit('key-for-testing-repeat')).status,200);
  assert.equal((await submit('other-key-for-testing')).status,409);
  assert.equal(sqlite.prepare("select count(*) n from outbox_events where event_type='email.form_received'").get()?.n,1);
});

test('orders API enforces permissions, shipping, duplicate and refund guards',async()=>{
  const {sqlite,request,actor}=fixture();
  sqlite.exec(`UPDATE site_settings SET setting_value='["dashboard","settings","shop"]' WHERE setting_key='enabled_modules'`);
  const ids=['a','b','c','d'].map(char=>char.repeat(32));
  for(const [index,id] of ids.entries()){
    sqlite.prepare("INSERT INTO orders(id,order_number,status,workflow_status,total_amount,created_at,updated_at) VALUES(?,?,'paid','paid',100,1,1)").run(id,id);
    sqlite.prepare("INSERT INTO order_items(id,order_id,product_name,unit_price,quantity,requires_shipping) VALUES(?,?,'상품',100,1,?)").run(id,id,index===2?0:1);
  }
  sqlite.prepare("INSERT INTO payments(id,order_id,provider,status,amount,refund_pending_amount,created_at,updated_at) VALUES('p',?,'manual','paid',100,100,1,1)").run(ids[3]);
  const bulk=(action:string,keys=ids)=>request('/api/admin/shop/orders/bulk',{action,ids:keys});
  actor.role='editor';
  assert.equal((await bulk('preparing')).status,403);
  actor.role='super_admin';
  assert.equal((await bulk('preparing',[])).status,400);
  assert.equal((await bulk('shipped')).status,400);
  const prepared=await (await bulk('preparing')).json();
  assert.equal(prepared.updated,2);
  assert.deepEqual(prepared.skipped,ids.slice(2));
  assert.equal((await (await bulk('preparing')).json()).updated,0);
  assert.equal((await (await bulk('complete_service')).json()).updated,1);
  assert.equal((await (await bulk('completed')).json()).updated,0);
  for (const id of ids.slice(0,2)) {
    const result=await request('/api/admin/shop/orders/'+id+'/transition',{status:'shipped',carrier:'test',trackingNumber:'123456'});
    assert.equal(result.status,200);
  }
  assert.equal((await (await bulk('completed')).json()).updated,2);
  assert.equal(sqlite.prepare("select count(*) n from shipments where status='delivered'").get()?.n,2);
  assert.equal(sqlite.prepare('select count(*) n from order_status_history').get()?.n,7);
  const page=await (await request('/admin/shop/orders')).text();
  assert.ok(page.includes('order-guest') && page.includes('data-order-state="completed"') && page.includes('data-order-state="refund_pending"'));
});

test('form menu counts link to the two parts of the outstanding total',async()=>{
  const {sqlite,request}=fixture();
  sqlite.exec("UPDATE inquiries SET status='reviewing'");
  for(const [status,visible,hidden] of [['received','existing','original'],['reviewing','original','existing']]){
    const page=await (await request('/admin/forms/submissions?status='+status)).text();
    const nav=page.match(/<nav class="admin-nav"[\s\S]*?<\/nav>/)?.[0] || '';
    assert.match(nav,/data-admin-nav-count=inquiry_actionable[^>]*>2</);
    assert.match(nav,/data-admin-nav-count=inquiry_all>2</);
    assert.match(nav,/data-admin-nav-count=inquiry_received>1</);
    assert.match(nav,/data-admin-nav-count=inquiry_reviewing>1</);
    assert.ok(nav.includes('href=/admin/forms/submissions?status='+status+' aria-current=page'));
    assert.equal((nav.match(/aria-current=page/g) || []).length,1);
    const table=page.match(/<tbody>[\s\S]*?<\/tbody>/)?.[0] || '';
    assert.ok(table.includes('/'+visible) && !table.includes('/'+hidden));
  }
  sqlite.exec("UPDATE inquiries SET status='closed'; UPDATE form_submissions SET status='completed'");
  const done=await (await request('/admin/forms/submissions')).text();
  assert.match(done,/data-admin-nav-count=inquiry_actionable[^>]*></);
  assert.match(done,/data-admin-nav-count=inquiry_all>2</);
  assert.match(done,/data-admin-nav-count=inquiry_received>0</);
  assert.match(done,/data-admin-nav-count=inquiry_reviewing>0</);
});

test('inquiry detail presents one status control and only offers eligible case drafts', async () => {
  const {sqlite,request,actor}=fixture();
  const contact=await encryptJson({name:'테스트',phone:'',email:''},'local-encryption');
  sqlite.prepare('UPDATE inquiries SET contact_cipher=?').run(contact);
  const detail=async()=>{
    const response=await request('/admin/inquiries/original');
    assert.equal(response.status,200);
    return (await response.text()).split('<main')[1].split('</main>')[0];
  };
  const received=await detail();
  assert.doesNotMatch(received,/status-flow|다음 가능한 상태|사례 활용|data-case-draft/);
  assert.equal(received.match(/<form data-admin-status/g)?.length,1);
  assert.match(received,/<option value="received" selected>/);
  assert.match(received,/data-admin-reply/);
  assert.match(received,/data-admin-note/);
  assert.equal((await request('/api/admin/inquiries/original/status',{status:'closed'})).status,200);
  const closed=await detail();
  assert.match(closed,/<option value="closed" selected>/);
  assert.match(closed,/접수 → 종결/);
  sqlite.exec(`UPDATE site_settings SET setting_value='["dashboard","settings","forms","cases"]' WHERE setting_key='enabled_modules'`);
  const denied=await detail();
  assert.match(denied,/<dt>사례 활용<\/dt><dd>미동의<\/dd>/);
  assert.doesNotMatch(denied,/미동의 문의|data-case-draft/);
  assert.equal((await request('/api/admin/inquiries/original/case-draft',{})).status,409);
  sqlite.exec('UPDATE inquiries SET publish_consent=1');
  assert.match(await detail(),/data-case-draft/);
  actor.role='support';
  assert.doesNotMatch(await detail(),/data-case-draft/);
});

test('schedule links count distinct seat-holding orders and filter the list and CSV by slot',async()=>{
  const {sqlite,request}=fixture();
  sqlite.exec(`UPDATE site_settings SET setting_value='["dashboard","settings","shop"]' WHERE setting_key='enabled_modules';
    INSERT OR REPLACE INTO site_settings VALUES('admin_product_menu_types','["booking"]',1);
    INSERT INTO products(id,slug,name,price,status,catalog_type,created_at,updated_at) VALUES
      ('first','first','강좌 A',100,'active','service',1,1), ('second','second','강좌 B',100,'active','service',2,2),
      ('other','other','강좌 C',100,'active','service',3,3), ('daily','daily','입장권',100,'active','service',4,4);
    INSERT INTO product_booking_details(product_id,session_times,capacity,capacity_group,booking_mode,updated_at) VALUES
      ('first','["14:00","16:00"]',10,'room','session',1),('second','["14:00"]',10,'room','session',1),
      ('other','["14:00"]',10,'','session',1),('daily','[]',10,'','daily',1);`);
  const day='2027-01-02';
  function reserve(id:string,product:string,time='14:00',date=day,status='paid',quantity=1) {
    sqlite.prepare("INSERT OR IGNORE INTO orders(id,order_number,status,workflow_status,total_amount,reservation_expires_at,created_at,updated_at) VALUES(?,?,'paid',?,100,?,1,1)")
      .run(id,'SLOT-'+id,status,Date.now()+3600000);
    const item=id+product;
    sqlite.prepare("INSERT INTO order_items(id,order_id,product_name,unit_price,quantity,requires_shipping) VALUES(?,?,?,100,?,0)").run(item,id,product,quantity);
    sqlite.prepare(`INSERT INTO order_item_bookings(order_item_id,order_id,product_id,visit_date,session_time,quantity,list_unit_price,deposit_unit_price,list_amount,deposit_amount,phone_hash,capacity_checked,created_at)
      VALUES(?,?,?,?,?,?,100,0,100,0,'test',1,1)`).run(item,id,product,date,time,quantity);
  }
  reserve('one','first','14:00',day,'paid',2);
  reserve('one','second');
  reserve('two','second','14:00',day,'pending_payment');
  reserve('later','first','16:00');
  reserve('next','first','14:00','2027-01-03');
  reserve('cancel','first','14:00',day,'cancelled');
  reserve('other','other');
  reserve('daily','daily','');
  sqlite.exec("INSERT INTO payments(id,order_id,provider,status,amount,created_at,updated_at) VALUES('pay','one','manual','paid',100,1,1)");
  const detail = await request('/admin/shop/orders/one');
  assert.equal(detail.status,200);
  const detailHtml = await detail.text();
  assert.match(detailHtml,/SLOT-one/);
  assert.match(detailHtml,/2027-01-02/);
  const html=await (await request('/admin/shop/bookings/schedule?date='+day)).text();
  assert.ok(html.includes('4 / 10명') && !html.includes('SLOT-one'));
  const links=[...html.matchAll(/href="([^"]+slotProduct=[^"]+)">주문 (\d+)건 보기/g)];
  assert.equal(links.length,4);
  for (const [,encoded,count] of links) {
    const url=encoded.replaceAll('&amp;','&');
    const params=new URL(url,'http://localhost').searchParams;
    const product=params.get('slotProduct');
    const expected=product==='daily'?['daily']:product==='other'?['other']:params.get('slotTime')==='16:00'?['later']:['one','two'];
    assert.equal(Number(count),expected.length);
    for (const path of [url,url.replace('/orders?','/orders/export.csv?')]) {
      const response=await request(path);
      assert.equal(response.status,200);
      const text=await response.text();
      assert.deepEqual([...new Set([...text.matchAll(/SLOT-([a-z]+)/g)].map(m=>m[1]))].sort(),expected);
      if (path===url) assert.ok(text.includes('name="slotTime"') && text.includes('name="slotProduct"'));
    }
  }
});

test('authenticated admin reads share one request snapshot and recheck session, language and permissions', async () => {
  const {sqlite,request,actor,reads} = fixture();
  sqlite.exec(`UPDATE site_settings SET setting_value='["dashboard","settings","shop","forms","posts","media","users"]' WHERE setting_key='enabled_modules'`);
  for (const path of ['/admin/forms','/admin/forms/submissions','/admin/shop/orders']) {
    reads.length = 0;
    const response = await request(path);
    assert.equal(response.status,200);
    assert.match(response.headers.get('Cache-Control') ?? '',/no-store/);
    const html = await response.text();
    assert.match(html,/admin-navigation:start|data-admin-side/);
    assert.match(reads[0], /FROM admin_sessions/);
    assert.deepEqual(reads.slice(1),['batch'],path);
  }
  reads.length = 0;
  assert.equal((await request('/admin')).status,302);
  assert.equal(reads.length,1);
  assert.equal((await request('/admin/shop/dashboard')).status,200);
  sqlite.exec("UPDATE admin_accounts SET interface_locale='en'");
  assert.match(await (await request('/admin/forms')).text(), /lang="en"/);
  actor.role='editor';
  assert.equal((await request('/admin/shop/orders')).status,403);
  sqlite.exec("UPDATE admin_accounts SET status='disabled'");
  const denied = await request('/admin/forms');
  assert.match(denied.headers.get('Location') || '',/^\/admin\/login/);
  sqlite.exec("UPDATE admin_accounts SET status='active'; UPDATE admin_sessions SET expires_at=0");
  assert.match((await request('/admin/forms')).headers.get('Location') || '',/^\/admin\/login/);
});

test('enabled admin menu links load with fresh counts and no shared cache',async()=>{
  const {sqlite,request,reads,actor}=fixture();
  const enabled = [...new Set([...adminModules.map(m=>m.id),...retainedAdminModules])];
  sqlite.prepare("UPDATE site_settings SET setting_value=? WHERE setting_key='enabled_modules'").run(JSON.stringify(enabled));
  const shell = await (await request('/admin/shop/dashboard')).text();
  const side = shell.match(/<aside [^>]*data-admin-side[\s\S]*?<\/aside>/)?.[0] ?? '';
  const links = new Set([...side.matchAll(/href="?(\/admin\/[^"\s>]+)/g)].map(m=>m[1].replaceAll('&amp;','&')));
  assert.ok(links.size>=50, 'the full sidebar should be present');
  for (const link of links) {
    reads.length=0;
    const res=await request(link);
    assert.equal(res.status,200,link);
    assert.match(res.headers.get('Cache-Control')||'',/private, no-store/);
    const page = await res.text();
    assert.equal((page.match(/data-admin-side\b/g)??[]).length,1,link);
    if (batchedPages.has(link.split('?')[0]) && !link.endsWith('/schedule')) {
      const filteredBoard = link.startsWith('/admin/posts?board=');
      if (filteredBoard) assert.match(reads[1], /FROM boards/i, link);
      assert.equal(reads.length, filteredBoard ? 3 : 2, link);
      assert.equal(reads.at(-1), 'batch', link);
    }
  }
  for (const role of adminRoles) {
    actor.role=role;
    for (const [page,module] of [['shop/orders','shop'],['forms/submissions','forms'],['users','users'],['lms/learning','lms'],['media','media'],['operations','operations'],['posts','posts']]) {
      const allowed=hasPermission(role,permissionForModule(module,'read')!);
      const response=await request('/admin/'+page);
      assert.equal(response.status,allowed?200:403,role+' '+page);
    }
  }
  assert.deepEqual(sqlite.prepare('PRAGMA foreign_key_check').all(),[]);
});

function seedCourses(sqlite: DatabaseSync, n: number, lessons: number) {
  sqlite.exec(`INSERT INTO courses(id,slug,title,status,created_at,updated_at) VALUES('course','course','Example','published',1,1);
    WITH RECURSIVE rows(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM rows WHERE i<${lessons})
      INSERT INTO lessons(id,course_id,title,status,created_at,updated_at) SELECT 'L'||i,'course','Lesson '||i,'published',1,1 FROM rows;
    INSERT INTO lesson_assessments(id,lesson_id,title,status,required_to_pass,created_at,updated_at)
      VALUES('exam','L1','Quiz','published',1,1,1);
    WITH RECURSIVE rows(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM rows WHERE i<${n})
      INSERT INTO users(id,name,email,created_at,updated_at) SELECT 'user'||i,'Student '||i,'user'||i||'@example.test',i,1 FROM rows;
    INSERT INTO enrollments(id,user_id,course_id,status,enrolled_at,completed_at)
      SELECT id,id,'course','active',created_at,CASE WHEN created_at%10=0 THEN created_at END FROM users;
    INSERT INTO course_access_grants(id,user_id,course_id,enrollment_id,source_type,source_id,status,created_at,updated_at)
      SELECT id,id,'course',id,'admin',id,'active',1,1 FROM users;
    INSERT INTO lesson_progress(enrollment_id,lesson_id,completed_at,updated_at)
      SELECT id,'L1',1,1 FROM users;
    INSERT INTO lesson_assessment_attempts(id,assessment_id,enrollment_id,user_id,score,passed,answers_json,review_json,created_at)
      SELECT id,'exam',id,id,100,1,'[]','[]',2 FROM users;`);
}

test('learning pages and exports calculate matching progress after pagination and state filters',async()=>{
  const {sqlite,request}=fixture();
  sqlite.exec("UPDATE site_settings SET setting_value='[\"dashboard\",\"users\",\"lms\",\"settings\"]' WHERE setting_key='enabled_modules'");
  seedCourses(sqlite,35,2);
  const first=await (await request('/admin/lms/learning')).text();
  assert.equal((first.match(/2 \/ 3<\/td>/g)??[]).length,30);
  const next=await (await request('/admin/lms/learning?page=2')).text();
  assert.equal((next.match(/2 \/ 3<\/td>/g)??[]).length,5);
  assert.match(next,/user1@example\.test/);
  assert.doesNotMatch(first,/user1@example\.test/);
  for(const [filter,count] of [['state=attention',32],['state=finished',3],['course=course&q=Student%2035',1],['state=scheduled',0]] as const){
    const page=await (await request('/admin/lms/learning?'+filter)).text();
    const csv=await (await request('/admin/lms/learning.csv?'+filter)).text();
    assert.equal((page.match(/2 \/ 3<\/td>/g)??[]).length,Math.min(30,count));
    assert.equal(csv.split('\r\n').length-1,count);
  }
});

test('navigation batch failures do not hide the primary list',async()=>{
  const {DB,request}=fixture();
  const batch=DB.batch.bind(DB);
  let failed=false;
  DB.batch=async statements=>{
    if (!failed) {failed=true;throw new Error('simulated unavailable navigation batch');}
    return batch(statements);
  };
  const res=await request('/admin/forms/submissions');
  assert.equal(res.status,200);
  assert.match(await res.text(),/REF123/);
  assert.equal(failed,true);
});
