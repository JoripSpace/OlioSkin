import assert from 'node:assert/strict';
import test from 'node:test';
import { Hono } from 'hono';
import { memoryD1 } from './support/sqlite.ts';
import { issueAdminSession } from '../src/security.ts';
import worker from '../src/index.ts';
import type { AppEnv } from '../src/types.ts';

async function fixture(db: D1Database) {
  const env = {DB:db,STORAGE:{} as R2Bucket,SESSION_HASH_SALT:'test',DATA_ENCRYPTION_KEY:'test'};
  const ctx = {waitUntil(){},passThroughOnException(){}} as ExecutionContext;
  const login = new Hono<AppEnv>();
  login.get('/', async c => { await issueAdminSession(c, 'admin'); return c.text('ok'); });
  const base = 'https://example.test';
  const session = await login.fetch(new Request(base), env, ctx);
  const cookie = session.headers.get('set-cookie')!.split(';')[0];
  return (path:string,data?:object) => worker.fetch(new Request(base+path,{
    method:data?'POST':'GET',headers:{cookie,origin:base,'content-type':'application/json'},
    ...(data?{body:JSON.stringify(data)}:{}),
  }), env, ctx);
}

test('manual orders use the proper inventory and delivery path for each product type', async () => {
  const {db,sqlite,close}=memoryD1();
  const member='a'.repeat(32), physical='b'.repeat(32), digital='c'.repeat(32), service='d'.repeat(32), variant='e'.repeat(32);
  try {
    sqlite.exec(`INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('enabled_modules','["users","shop","media"]',1)
      ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
      INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed) VALUES('admin','fixture','fixture',1,'super_admin','active',1);
      INSERT INTO users(id,email,name,created_at,updated_at) VALUES('${member}','member@example.test','구매자',1,1);
      INSERT INTO products(id,slug,name,price,stock_quantity,catalog_type,status,created_at,updated_at) VALUES
        ('${physical}','manual-physical','배송 교재',2500,4,'physical','active',1,1),
        ('${digital}','manual-digital','다운로드 자료',2500,0,'digital','active',1,1),
        ('${service}','manual-service','첨삭 서비스',2500,0,'service','active',1,1);
      UPDATE product_physical_details SET requires_shipping=1 WHERE product_id='${physical}';
      INSERT INTO product_variants(id,product_id,option_signature,option_values_json,stock_quantity,status,created_at,updated_at) VALUES
        ('${variant}','${physical}','base','{"종류":"기본"}',4,'active',1,1);
      INSERT INTO digital_files(id,storage_key,original_name,mime_type,file_size,created_at) VALUES('file','downloads/manual.pdf','자료.pdf','application/pdf',100,1);
      UPDATE product_digital_details SET file_id='file',duration_days=30 WHERE product_id='${digital}';`);
    const request=await fixture(db);
    const orderPage=await request('/admin/shop/orders/new');
    assert.equal(orderPage.status,200);
    const markup=await orderPage.text();
    assert.match(markup,/data-kind="physical"/);
    assert.match(markup,/data-kind="digital"/);
    assert.match(markup,/data-kind="service"/);
    assert.match(markup,/data-product-fulfillment="learning" hidden/);
    const endpoint='/api/admin/shop/admin-orders';
    const base={userId:member,entryType:'external_paid',amount:5501,reason:'외부 결제 확인'};
    const delivery={...base,requestId:'1'.repeat(32),productId:physical,quantity:'2',shippingAmount:'500',variantId:variant,recipient:'수령인',phone:'01012345678',postalCode:'12345',address:'테스트 주소'};
    assert.equal((await request(endpoint,{...delivery,address:''})).status,400);
    assert.equal((await request(endpoint,{...delivery,variantId:''})).status,400);
    const ordered=await request(endpoint,delivery);
    assert.equal(ordered.status,201,await ordered.clone().text());
    const {id}=await ordered.json() as {id:string};
    assert.equal(sqlite.prepare('SELECT stock_quantity FROM products WHERE id=?').get(physical)?.stock_quantity,2);
    assert.equal(sqlite.prepare('SELECT stock_quantity FROM product_variants WHERE id=?').get(variant)?.stock_quantity,2);
    assert.equal(sqlite.prepare('SELECT shipping_amount FROM orders WHERE id=?').get(id)?.shipping_amount,500);
    assert.equal(sqlite.prepare('SELECT quantity FROM order_items WHERE order_id=?').get(id)?.quantity,2);
    assert.equal((await request(endpoint,delivery)).status,200);
    assert.equal((await request(endpoint,{...delivery,requestId:'9'.repeat(32),quantity:'3'})).status,400);
    assert.equal(sqlite.prepare('SELECT stock_quantity FROM products WHERE id=?').get(physical)?.stock_quantity,2);

    const downloads=await request(endpoint,{...base,requestId:'2'.repeat(32),productId:digital});
    assert.equal(downloads.status,201,await downloads.clone().text());
    const access=sqlite.prepare("SELECT expires_at-starts_at AS duration FROM digital_access_grants WHERE file_id='file'").get();
    assert.equal(access?.duration,30*86_400_000);
    const services=await request(endpoint,{...base,requestId:'3'.repeat(32),productId:service});
    assert.equal(services.status,201,await services.clone().text());
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM order_item_course_snapshots").get()?.n,0);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM orders").get()?.n,3);
  } finally { close(); }
});

test('lesson batch edit validates every row and retries new lessons without duplicating them', async () => {
  const {db,sqlite,close}=memoryD1();
  try {
    sqlite.exec(`INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('enabled_modules','["users","lms"]',1)
      ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
      INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed) VALUES('admin','fixture','fixture',1,'super_admin','active',1);
      INSERT INTO courses(id,slug,title,status,access_type,created_at,updated_at) VALUES('batch','batch','Batch course','draft','free',1,1);
      INSERT INTO lessons(id,course_id,title,sort_order,status,created_at,updated_at) VALUES('old','batch','Original',1,'draft',1,1);`);
    const request=await fixture(db);
    const page=await request('/admin/lms/courses/batch?tab=lessons');
    assert.equal(page.status,200);
    const markup=await page.text();
    assert.match(markup,/data-lesson-add/);
    assert.match(markup,/data-lesson-batch-save/);
    assert.match(markup,/<template data-lesson-template>[\s\S]*?<div class="row-actions lesson-actions"><button class="button ghost" type="button" data-lesson-quiz-toggle aria-expanded="false" aria-controls="lesson-content-batch-new-quiz">퀴즈 편집<\/button>[\s\S]*?<button class="button danger" type="button" data-lesson-delete/);
    assert.match(markup,/id="lesson-content-batch-new-quiz" data-lesson-quiz-draft hidden>[\s\S]*?<input type="radio" name="question_0_correct" value="0"/);
    assert.match(markup,/name="?question_0_prompt"?[^>]*data-rich-value/);
    assert.match(markup,/name="?question_0_explanation"?[^>]*data-rich-value/);
    assert.match(markup,/data-quiz-add-option="6"/);
    const endpoint='/api/admin/lms/courses/batch/lessons/batch';
    const existing={id:'old',title:'Renamed',sort_order:1,status:'published',video_provider:'none'};
    const quiz={title:'Check what you learned',status:'published',pass_percent:'80',max_attempts:'2',required_to_pass:'yes',question_count:1,
      question_0_prompt:'<p><strong>Pick the correct option</strong></p><script>bad()</script>',
      question_0_explanation:'<p><em>Look at the example</em></p>',
      question_0_option_0:'First',question_0_option_1:'Second',question_0_option_2:'Third',
      question_0_option_3:'Fourth',question_0_option_4:'Fifth',question_0_option_5:'Correct',question_0_correct:'5'};
    const first={id:'1'.repeat(32),create:true,title:'New lesson one',sort_order:2,status:'draft',video_provider:'none',quiz};
    const second={id:'2'.repeat(32),create:true,title:'New lesson two',sort_order:3,status:'draft',video_provider:'none'};
    const invalid=await request(endpoint,{lessons:[existing,first,{...second,quiz:{...quiz,question_0_correct:''}}]});
    assert.equal(invalid.status,400);
    assert.equal((await invalid.json() as { error: string }).error,'invalid_lesson_quiz');
    assert.equal(sqlite.prepare("SELECT title FROM lessons WHERE id='old'").get()?.title,'Original');
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM lessons WHERE course_id='batch'").get()?.n,1);
    const saved=await request(endpoint,{lessons:[existing,first,second]});
    assert.equal(saved.status,200,await saved.clone().text());
    assert.equal((await request(endpoint,{lessons:[existing,first,second]})).status,200);
    assert.deepEqual(sqlite.prepare("SELECT title FROM lessons WHERE course_id='batch' ORDER BY sort_order").all().map(row=>row.title),['Renamed','New lesson one','New lesson two']);
    const quizzes=sqlite.prepare('SELECT title,lesson_id,pass_percent FROM lesson_assessments').all();
    assert.equal(quizzes.length,1);
    assert.deepEqual({...quizzes[0]},{title:quiz.title,lesson_id:first.id,pass_percent:80});
    const answers=sqlite.prepare('SELECT option_text,is_correct FROM lesson_assessment_options ORDER BY sort_order').all();
    assert.deepEqual(answers.map(row=>[row.option_text,row.is_correct]),[['First',0],['Second',0],['Third',0],['Fourth',0],['Fifth',0],['Correct',1]]);
    const quizPage=await request('/admin/lms/courses/batch/lessons/'+first.id+'/assessment');
    const savedMarkup=await quizPage.text();
    assert.match(savedMarkup, /Pick the correct option/);
    assert.match(savedMarkup, /Look at the example/);
    assert.doesNotMatch(savedMarkup, /bad\(\)/);
    assert.match(savedMarkup, /data-quiz-add-option="6" disabled/);
  } finally { close(); }
});
