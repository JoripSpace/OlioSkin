import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { ADMIN_ORDER_JS } from '../src/admin/order-client.ts';
import { readFileSync,readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import worker from '../src/index.ts';

test('board reorder requires permission and changes public order', async()=>{
 const sql=new DatabaseSync(':memory:');
 for(const file of readdirSync('migrations').filter(f=>f.endsWith('.sql')).sort()) sql.exec(readFileSync('migrations/'+file,'utf8'));
 const db={prepare(query:string){let values:any[]=[];return {bind(...args:any[]){values=args;return this},async first(){return sql.prepare(query).get(...values)||null},async all(){return {success:true,results:sql.prepare(query).all(...values)}},execute(){if(sql.prepare(query).columns().length)return {success:true,results:sql.prepare(query).all(...values)};const r=sql.prepare(query).run(...values);return {success:true,meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}}},async run(){return this.execute()}}},async batch(statements:any[]){sql.exec('BEGIN');try{const results=statements.map(s=>s.execute());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
 const objects=new Map<string,Uint8Array>();
 const storage={async get(key:string){const data=objects.get(key);return data?{async arrayBuffer(){return data}}:null},async put(key:string,data:Uint8Array){objects.set(key,data)},async delete(key:string){objects.delete(key)}};
 const env:any={DB:db,STORAGE:storage,ADMIN_SETUP_TOKEN:crypto.randomUUID(),SESSION_HASH_SALT:randomBytes(32).toString('hex'),DATA_ENCRYPTION_KEY:randomBytes(32).toString('hex')};
 const origin='https://cms.example.test';
 const request=(path:string,method='GET',body?:unknown,cookie='')=>worker.request(origin+path,{method,headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})},env);
 try {
  const password=randomBytes(24).toString('hex');
  const setup=await request('/api/admin/setup','POST',{username:'first-admin',displayName:'관리자',setupToken:env.ADMIN_SETUP_TOKEN,password,passwordConfirm:password});
  assert.equal(setup.status,200);const cookie=setup.headers.get('set-cookie')!.split(';')[0];
  assert.equal((await request('/api/admin/onboarding','POST',{displayName:'관리자',modules:['users','posts','media','operations']},cookie)).status,200);
  assert.equal((await request('/api/admin/boards','POST',{slug:'reorder-test',name:'자료',description:'자료'},cookie)).status,201);
  const ids:number[]=[];
  for(const title of ['First','Second','Third']){const res=await request('/api/admin/boards/reorder-test/posts','POST',{title,body:'내용',status:'published'},cookie);assert.equal(res.status,201,await res.clone().text());ids.push((await res.json() as any).id)}
  assert.equal((await request('/admin/posts')).status, 302);
  assert.equal((await request('/api/admin/boards','POST',{slug:'other-board',name:'Other board'},cookie)).status,201);
  const other = await request('/api/admin/boards/other-board/posts','POST',{title:'Other post',body:'내용',status:'draft'},cookie);
  assert.equal(other.status,201,await other.clone().text());
  const allPosts = await (await request('/admin/posts','GET',undefined,cookie)).text();
  assert.match(allPosts, /<strong>Other post<\/strong>/);
  assert.match(allPosts, /<strong>First<\/strong>/);
  assert.match(allPosts, /data-endpoint=\/api\/admin\/boards\/other-board\/posts\/bulk/);
  assert.match(allPosts, /<td data-label="상태"><select class="admin-list-status" data-list-status[^>]+data-current-status=draft[^>]*>\s*<option value=draft selected>/);
  assert.doesNotMatch(allPosts, /admin-post-status-form|admin-post-status-controls/);
  assert.match(allPosts, /<th class="admin-title-cell">게시물<\/th>/);
  assert.match(allPosts, /<td data-label="게시물" class="admin-title-cell"><a class="table-title"/);
  assert.match(allPosts, /data-label="게시판"/);
  const filtered = await (await request('/admin/posts?board=reorder-test&status=published&pageSize=1','GET',undefined,cookie)).text();
  assert.match(filtered, /<option value=reorder-test selected>/);
  assert.match(filtered, /board=reorder-test&amp;status=published/);
  assert.doesNotMatch(filtered, /<strong>Other post<\/strong>/);
  const boards = await (await request('/admin/boards','GET',undefined,cookie)).text();
  assert.match(boards, /<th class="admin-title-cell">게시판<\/th><th>게시물<\/th>/);
  assert.match(boards, /<td data-label="게시판" class="admin-title-cell"><a class="table-title"/);
  assert.match(boards, /class="board-post-count" href="\/admin\/posts\?board=reorder-test"/);

  const path='/api/admin/boards/reorder-test/posts/'+ids[0]+'/move';
  assert.equal((await request(path,'POST',{direction:'up'})).status,401);
  assert.equal((await request(path,'POST',{direction:'bad'},cookie)).status,400);
  const before=await (await request('/api/cms/v1/boards/reorder-test/posts')).json() as any;
  const last=before.data.at(-1).id;
  const moved=await request('/api/admin/boards/reorder-test/posts/'+last+'/move','POST',{direction:'up'},cookie);assert.equal(moved.status,200,await moved.clone().text());
  const after=await (await request('/api/cms/v1/boards/reorder-test/posts')).json() as any;
  assert.equal(after.data.at(-2).id,last);
  assert.equal(sql.prepare("SELECT default_sort FROM boards WHERE slug='reorder-test'").get()?.default_sort,'display_asc');

  assert.equal((await request(path,'POST',{position:0},cookie)).status,400);
  assert.equal((await request(path,'POST',{position:99},cookie)).status,400);
  assert.equal((await request(path,'POST',{targetId:99999,placement:'before'},cookie)).status,400);
  assert.equal((await request(path,'POST',{position:1},cookie)).status,200);
  let publicList=await (await request('/api/cms/v1/boards/reorder-test/posts?pageSize=1&page=1')).json() as any;
  assert.equal(publicList.data[0].id,ids[0]);
  assert.equal((await request('/api/admin/boards/reorder-test/posts/'+ids[2]+'/move','POST',{position:3},cookie)).status,200);
  assert.equal((await request(path,'POST',{targetId:ids[2],placement:'after'},cookie)).status,200);
  publicList=await (await request('/api/cms/v1/boards/reorder-test/posts?pageSize=1&page=3')).json() as any;
  assert.equal(publicList.data[0].id,ids[0]);
  const adminHtml=await (await request('/admin/boards/reorder-test','GET',undefined,cookie)).text();
  assert.match(adminHtml, /href=\/admin\/boards\/reorder-test\/order>순서 편집/);
  assert.doesNotMatch(adminHtml, /data-admin-order-position|draggable="true"/);
  const orderPage = '/admin/boards/reorder-test/order';
  assert.equal((await request(orderPage)).status, 302);
  const orderResponse = await request(orderPage, 'GET', undefined, cookie);
  assert.equal(orderResponse.status, 200);
  const orderHtml = await orderResponse.text();
  assert.match(orderHtml, /data-board-order-form/);
  assert.match(orderHtml, /data-board-order-handle/);
  assert.match(orderHtml, /<span>게시글 제목<\/span><span>이동<\/span>/);
  assert.doesNotMatch(orderHtml, /class="board-order-actions"[^>]* hidden/);
  assert.match(orderHtml, /type="submit" disabled>순서 저장/);
  assert.doesNotMatch(orderHtml, /type="number"/);
  const previousIds = [...orderHtml.matchAll(/data-board-order-id=(\d+)/g)].map(match => Number(match[1]));
  assert.equal(previousIds.length, 3);
  assert.deepEqual((await (await request('/api/cms/v1/boards/reorder-test/posts')).json() as any).data.map((post: { id: number }) => post.id), previousIds);
  const targetIds = [...previousIds].reverse();
  const otherOrder = [previousIds[1], previousIds[2], previousIds[0]];
  const reorder = '/api/admin/boards/reorder-test/posts/reorder';
  assert.equal((await request(reorder, 'POST', { ids: targetIds, previousIds })).status, 401);
  assert.equal((await request(reorder, 'POST', { ids: [previousIds[0], previousIds[0], previousIds[1]], previousIds }, cookie)).status, 400);
  const saved = await request(reorder, 'POST', { ids: targetIds, previousIds }, cookie);
  assert.equal(saved.status, 200, await saved.clone().text());
  assert.equal((await request(reorder, 'POST', { ids: targetIds, previousIds }, cookie)).status, 200);
  assert.equal((await request(reorder, 'POST', { ids: otherOrder, previousIds }, cookie)).status, 409);
  assert.deepEqual((await (await request('/api/cms/v1/boards/reorder-test/posts')).json() as any).data.map((post: { id: number }) => post.id), targetIds);
  assert.match(adminHtml,/data-board-post-copy/);
  assert.match(adminHtml,/data-board-post-delete/);
  sql.prepare("INSERT INTO board_fields(id,board_slug,field_key,field_label,field_type,created_at,updated_at) VALUES('field-copy','reorder-test','year','연도','number',1,1)").run();
  sql.prepare("INSERT INTO post_field_values(post_id,field_id,value_text,updated_at) VALUES(?,'field-copy','2027',1)").run(ids[0]);
  objects.set('site/attachments/original.pdf',new Uint8Array([1,2,3]));
  sql.prepare("INSERT INTO post_attachments(id,post_id,storage_key,original_name,mime_type,file_size,sha256,uploaded_by,created_at) VALUES('original',?,'site/attachments/original.pdf','file.pdf','application/pdf',3,'abc','admin',1)").run(ids[0]);
  sql.prepare("UPDATE posts SET body='<a href=\"/media/attachments/original\">file</a>' WHERE id=?").run(ids[0]);
  const copyPath='/api/admin/boards/reorder-test/posts/'+ids[0]+'/copy';
  assert.equal((await request(copyPath,'POST',{},'')).status,401);
  objects.delete('site/attachments/original.pdf');
  const beforeMissing=sql.prepare("SELECT COUNT(*) n FROM posts WHERE board='reorder-test'").get()?.n;
  assert.equal((await request(copyPath,'POST',{},cookie)).status,500);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM posts WHERE board='reorder-test'").get()?.n,beforeMissing);
  objects.set('site/attachments/original.pdf',new Uint8Array([1,2,3]));
  const copied=await request(copyPath,'POST',{},cookie);
  assert.equal(copied.status,201,await copied.clone().text());
  const copyId=(await copied.json() as any).id;
  const copy=sql.prepare('SELECT status,published,title,body FROM posts WHERE id=?').get(copyId) as any;
  assert.equal(copy.status,'draft');assert.equal(copy.published,0);assert.match(copy.title,/복사/);assert.equal(sql.prepare("SELECT value_text FROM post_field_values WHERE post_id=? AND field_id='field-copy'").get(copyId)?.value_text,'2027');const copiedFile=sql.prepare('SELECT id,storage_key FROM post_attachments WHERE post_id=?').get(copyId) as any;assert.ok(copiedFile);assert.notEqual(copiedFile.storage_key,'site/attachments/original.pdf');assert.match(copy.body,new RegExp(copiedFile.id));assert.ok(objects.has(copiedFile.storage_key));
  assert.equal((await request('/api/admin/boards/reorder-test/posts/'+copyId,'DELETE',{},cookie)).status,200);
  assert.equal(sql.prepare('SELECT deleted_at FROM posts WHERE id=?').get(ids[0])?.deleted_at,null);

 } finally {sql.close()}
});

test('moving rows changes the draft and saves the ordered IDs only on submit', async () => {
  type Handler = (event: any) => void | Promise<void>;
  const handlers = new Map<string, Handler>();
  const calls: Array<{ ids: number[]; previousIds: number[] }> = [];
  const status = { textContent: '' };
  const navigation: string[] = [];
  let dismissSaved: (() => void) | undefined;
  const save = { disabled: true };
  const cancel = { disabled: false, addEventListener() {} };
  const form = {
    dataset: { endpoint: '/reorder', return: '/board' },
    addEventListener(name: string, callback: Handler) { handlers.set('form:' + name, callback); },
  };
  const list = {
    addEventListener(name: string, callback: Handler) { handlers.set('list:' + name, callback); },
  };
  const ordered: any[] = [];
  for (const id of [1, 2, 3]) {
    const up = { disabled: false };
    const down = { disabled: false };
    const position = { textContent: '' };
    const row = {
      dataset: { boardOrderId: String(id) },
      classList: { add() {}, remove() {} },
      get previousElementSibling() { return ordered[ordered.indexOf(row) - 1]; },
      get nextElementSibling() { return ordered[ordered.indexOf(row) + 1]; },
      before(item: unknown) {
        ordered.splice(ordered.indexOf(item), 1);
        ordered.splice(ordered.indexOf(row), 0, item);
      },
      after(item: unknown) {
        ordered.splice(ordered.indexOf(item), 1);
        ordered.splice(ordered.indexOf(row) + 1, 0, item);
      },
      children: {} as Record<string, unknown>,
    };
    const handle = { closest: (selector: string) => selector === '[data-board-order-id]' ? row : handle, focus() {}, isConnected: true };
    row.children = { '[data-board-order-handle]': handle, '[data-board-order-position]': position,
      '[data-board-order-move="up"]': up, '[data-board-order-move="down"]': down,
      strong: { textContent: 'Post ' + id } };
    ordered.push(row);
  }
  const formChildren: Record<string, unknown> = {
    '[data-board-order-list]': list, 'button[type="submit"]': save,
    '[data-board-order-cancel]': cancel, '[data-board-order-announcement]': status,
  };
  vm.runInNewContext(ADMIN_ORDER_JS, {
    one: (selector: string, root?: any) => root === form ? formChildren[selector] : root?.children?.[selector] ?? form,
    all: (selector: string) => selector === '[data-board-order-id]' ? ordered.slice() : [],
    setAdminDirty() {}, message() {},
    showAdminSaveModal(_: unknown, __: string, close: () => void) { dismissSaved = close; },
    location: { assign(path: string) { navigation.push(path); } },
    request: async (_: string, options: { body: string }) => { calls.push(JSON.parse(options.body)); },
  });
  const handle = ordered[2].children['[data-board-order-handle]'];
  const event = { target: handle, key: 'ArrowUp', preventDefault() {} };
  await handlers.get('list:keydown')!(event);
  await handlers.get('list:keydown')!(event);
  assert.deepEqual(ordered.map(row => row.dataset.boardOrderId), ['3', '1', '2']);
  assert.equal(save.disabled, false);
  assert.deepEqual(calls, []);
  await handlers.get('form:submit')!({ preventDefault() {} });
  assert.deepEqual(calls, [{ previousIds: [1, 2, 3], ids: [3, 1, 2] }]);
  assert.equal(save.disabled, true);
  assert.equal(typeof dismissSaved, 'function');
  dismissSaved!();
  assert.deepEqual(navigation, []);

  await handlers.get('list:keydown')!({ ...event, key: 'ArrowDown' });
  assert.deepEqual(ordered.map(row => row.dataset.boardOrderId), ['1', '3', '2']);
  assert.equal(save.disabled, false);
  await handlers.get('form:submit')!({ preventDefault() {} });
  assert.deepEqual(calls[1], { previousIds: [3, 1, 2], ids: [1, 3, 2] });
  assert.equal(save.disabled, true);
});
