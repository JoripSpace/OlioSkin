import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { ADMIN_CLIENT_JS } from '../src/admin/client.ts';
import { ADMIN_THEME } from '../src/admin/styles.ts';
import { adminModules, validateModuleConfiguration } from '../src/admin/modules.ts';
import { adminModulesPage, richDocumentEditor } from '../src/admin/ui.ts';
import { productEditorPage } from '../src/modules/shop/admin.ts';
import { courseEditorPage } from '../src/modules/lms/admin.ts';

test('product editors keep the type fixed and drop unused shipping, tag and type fields', () => {
  for (const [product_type, catalog_type] of [['digital', 'digital'], ['no_shipping', 'service'], ['physical', 'physical']]) {
    const item = { id:'a'.repeat(32),name:'상품',slug:'product',product_type,catalog_type,status:'draft',stock_quantity:4,tags_json:'["기존"]' } as Parameters<typeof productEditorPage>[0];
    const page = String(productEditorPage(item));
    assert.match(page, /data-rich-media-open="featured">미디어에서 선택/);
    assert.equal((page.match(/data-rich-media-dialog hidden/g) ?? []).length, 1);
    assert.doesNotMatch(page, /data-image-file/);
    assert.doesNotMatch(page, /name="(?:product_type|requires_shipping|shipping_class|weight_grams|length_mm|width_mm|height_mm|tags)"|id="product-kind"|상품 유형/);
    assert.match(page, /name="original_stock_quantity" value="4"/);
  }
  const created = String(productEditorPage(undefined, [], [], 'physical', undefined, undefined, 'physical'));
  assert.match(created, /type="hidden" name="product_type" value="physical"/);
  assert.doesNotMatch(created, /id="product-kind"|name="original_stock_quantity"/);
  assert.doesNotMatch(ADMIN_THEME, /product-dimension-inputs|data-product-shipping-field/);
  assert.doesNotMatch(ADMIN_CLIENT_JS, /syncProductShipping|data-product-shipping-field/);
});

test('service products ask for a required available quantity with no default and download products need a file to sell', () => {
  const service = String(productEditorPage(undefined, [], [], 'no_shipping', undefined, undefined, 'service'));
  assert.match(service, /<label for="product-stock">판매 가능 수량<\/label><input id="product-stock" name="stock_quantity" type="number" min="0" max="1000000" value="" required\/>/);
  const physical = String(productEditorPage(undefined, [], [], 'physical', undefined, undefined, 'physical'));
  assert.match(physical, /<label for="product-stock">재고<\/label>[^>]*value="" required/);
  const digitalItem = { id:'b'.repeat(32),name:'자료',slug:'file',product_type:'digital',catalog_type:'digital',status:'draft',stock_quantity:0,tags_json:'[]' } as Parameters<typeof productEditorPage>[0];
  const withoutFile = String(productEditorPage(digitalItem));
  assert.match(withoutFile, /<option value="active" disabled>판매 중<\/option>/);
  assert.match(withoutFile, /data-product-sale-hint>파일을 연결해야 판매할 수 있습니다\./);
  assert.match(withoutFile, /action=\/api\/admin\/shop\/products\/b{32}\/file[^>]*data-product-download-form/);
  assert.doesNotMatch(withoutFile, /id="digital-file"[^>]* required/);
  const withFile = String(productEditorPage({ ...digitalItem!, digital_file_id:'c'.repeat(32), digital_file_name:'guide.pdf' }));
  assert.match(withFile, /<option value="active">판매 중<\/option>/);
  assert.doesNotMatch(withFile, /data-product-sale-hint/);
});

test('lessons render as collapsible editors with unique rich text controls and publish switches', () => {
  const item={id:'c'.repeat(32),title:'강의',slug:'course',status:'published',access_type:'paid'} as Parameters<typeof courseEditorPage>[0];
  const lessons=[{id:'d'.repeat(32),title:'차시',content:'<p><strong>학습 내용</strong></p>',status:'published',sort_order:1,is_required:1,is_preview:0}] as Parameters<typeof courseEditorPage>[1];
  const page=String(courseEditorPage(item,lessons));
  assert.equal((page.match(/<details class="lesson-item">/g)||[]).length,1);
  const editorIds = [...page.matchAll(/<textarea id=["]?([^"\s>]+)["]? name=[^>]*data-rich-value/g)].map(([,id]) => id);
  assert.equal(editorIds.length, 7);
  assert.equal(new Set(editorIds).size, editorIds.length);
  assert.ok(editorIds.includes('lesson-content-batch-new-question-0-prompt'));
  assert.ok(editorIds.includes('lesson-content-batch-new-question-0-explanation'));
  assert.ok(page.includes('차시 공개'));
  assert.ok(page.includes('lesson-content-'+lessons![0].id));
  assert.match(page, /<template data-lesson-template><details class="lesson-item" open>/);
  assert.ok(page.includes('lesson-content-batch-new'));
  assert.ok(page.includes('/assets/quill.js'));
  assert.match(page, /name="duration_seconds"[^>]* disabled/);
  assert.doesNotMatch(page, /lesson-item-action/);
});

test('lesson rich text preserves existing images while document editor keeps its default policy', () => {
  const value='<p>설명</p><img src="/media/site/sample.png" alt="도표">';
  assert.ok(String(richDocumentEditor(value,'content','lesson','차시',{allowImages:true})).includes('&lt;img'));
  assert.ok(!String(richDocumentEditor(value,'body','terms','약관')).includes('&lt;img'));
  const begin=ADMIN_CLIENT_JS.indexOf("function lessonFormData");
  const sync=ADMIN_CLIENT_JS.indexOf('editor._richSync?.()',begin);
  assert.ok(sync>begin && sync<ADMIN_CLIENT_JS.indexOf('new FormData(form)',begin));
});

test('course purchase enrollment has no separate switch and legacy module ids remain valid', () => {
  assert.ok(!adminModules.some(module => module.id === 'shop-lms'));
  const selected = new Set(['users', 'media', 'shop', 'lms', 'shop-lms']);
  assert.doesNotMatch(String(adminModulesPage(selected)), /value="shop-lms"/);
  assert.deepEqual(validateModuleConfiguration([...selected]), []);
  assert.deepEqual(validateModuleConfiguration(['shop-lms', 'users', 'lms']), []);
});

test('course editing exposes separate refreshable tabs and keeps every settings field in its form', () => {
  const item={id:'c'.repeat(32),title:'강의',slug:'course',status:'published',access_type:'paid'} as Parameters<typeof courseEditorPage>[0];
  const page=String(courseEditorPage(item,[],{tab:'lessons'}));
  assert.equal((page.match(/role="tab"/g)||[]).length,2);
  assert.match(page,/id="?course-tab-lessons"?[^>]*aria-selected="?true"?/);
  assert.match(page,/id="course-panel-basic"[^>]* hidden/);
  assert.doesNotMatch(page,/id="course-panel-lessons"[^>]* hidden/);
  assert.ok(page.includes('name="title"') && page.includes('name="image_key"'));
  assert.match(page, /data-rich-media-open="featured">미디어에서 선택/);
  assert.equal((page.match(/data-rich-media-dialog hidden/g) ?? []).length, 1);
  assert.doesNotMatch(page,/name="product_id"|course-tab-students|분류·강사·등록 안내/);
  assert.match(page,/\/admin\/lms\/learning\?course=/);
  // The basic tab mirrors the product editor: its sidebar stays inside the settings form.
  const form=page.slice(page.search(/<form id="?course-editor-form/),page.indexOf('</form>'));
  assert.match(form,/<aside class="admin-inspector">[\s\S]*name="status"[\s\S]*name="image_key"[\s\S]*<\/aside>/);
});

test('course tabs switch panels without replacing inputs and support keyboard navigation', () => {
  const ids=['basic','lessons'];
  const tabs=ids.map(id=>({dataset:{courseTab:id},attrs:{} as Record<string,string>,tabIndex:0,focused:false,handlers:{} as Record<string,Function>,setAttribute(key:string,value:string){this.attrs[key]=value},addEventListener(key:string,handler:Function){this.handlers[key]=handler},focus(){this.focused=true}}));
  const panels=ids.map(id=>({dataset:{coursePanel:id},hidden:false}));
  const settings={dataset:{id:'existing'},hidden:false,value:'저장 전 강의명'},save={hidden:false};
  let url:URL|undefined;
  const start=ADMIN_CLIENT_JS.indexOf('const courseEditorTabs=');
  const end=ADMIN_CLIENT_JS.indexOf('\n',start);
  vm.runInNewContext(ADMIN_CLIENT_JS.slice(start,end),{one:(selector:string)=>selector==='[data-course-editor]'?{}:selector==='[data-course-settings-form]'?settings:save,all:(selector:string)=>selector==='[data-course-tab]'?tabs:panels,location:{href:'https://example.com/admin/lms/courses/123'},URL,history:{replaceState:(_a:unknown,_b:string,next:URL)=>{url=next}}});
  tabs[1].handlers.click();
  assert.equal(settings.hidden,true);
  assert.equal(save.hidden,true);
  assert.deepEqual(panels.map(panel=>panel.hidden),[true,false]);
  assert.equal(url?.searchParams.get('tab'),'lessons');
  tabs[1].handlers.keydown({key:'ArrowLeft',preventDefault(){}});
  assert.equal(settings.hidden,false);
  assert.equal(tabs[0].focused,true);
  assert.equal(settings.value,'저장 전 강의명');
});
