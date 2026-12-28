import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { ADMIN_CLIENT_JS } from '../src/admin/client.ts';
import { ADMIN_NAVIGATION_JS } from '../src/admin/navigation-client.ts';
import { adminLayout, adminListFilters, renderAdminNavigation } from '../src/admin/ui.ts';

const modules = new Set(['dashboard','users','posts','media','shop','lms','forms','operations','modules','settings']);
function selection(path:string) {
  const output = String(adminLayout('검증','본문' as never,path,modules));
  const nav = output.match(/<nav class="admin-nav"[^>]*>([\s\S]*?)<\/nav>/)![1];
  const current = [...nav.matchAll(/<a\b[^>]*aria-current=(?:"page"|page)[^>]*>[\s\S]*?<\/a>/g)];
  return {output, nav, current:current.map(([tag])=>tag.match(/href=(?:"([^"]+)"|([^ >]+))/)!.slice(1).find(Boolean))};
}

test('the mobile menu exposes its target and restores focus on Escape', () => {
  const {output} = selection('/admin/shop');
  assert.match(output, /<aside class="admin-side" id="admin-side"/);
  assert.match(output, /aria-expanded="false" aria-controls="admin-side"/);
  assert.match(output, /id="admin-main" tabindex="-1"/);
  assert.match(String(adminListFilters('/admin/shop', '')), /class="button ghost small admin-filter-submit" type="submit">검색/);

  const listeners = new Map<string, Function>();
  let focused = '';
  let expanded = 'false';
  const menu = {
    setAttribute(name: string, value: string) { if (name === 'aria-expanded') expanded = value; },
    getAttribute() { return expanded; },
    addEventListener(event: string, listener: Function) { listeners.set(event, listener); },
    focus() { focused = 'menu'; },
  };
  const main = {inert: false};
  const skip = {inert: false};
  const classList = {toggle() {}};
  const viewport = {matches: true, addEventListener() {}};
  const nodes: Record<string, unknown> = {
    '[data-admin-side]': {classList},
    '[data-admin-nav-open]': menu,
    '[data-admin-nav-close]': {addEventListener() {}, focus() { focused = 'close'; }},
    '#admin-main': main,
    'a[href="#admin-main"]': skip,
  };
  vm.runInNewContext(ADMIN_NAVIGATION_JS, {
    one: (selector: string) => nodes[selector],
    all: () => [],
    window: {matchMedia: (query: string) => { assert.equal(query, '(max-width: 1080px)'); return viewport; }},
    document: {
      body: {classList},
      addEventListener(event: string, listener: Function) { listeners.set(event, listener); },
    },
  });

  listeners.get('click')!();
  assert.deepEqual([expanded, main.inert, skip.inert, focused], ['true', true, true, 'close']);
  listeners.get('keydown')!({key: 'Escape', preventDefault() {}});
  assert.deepEqual([expanded, main.inert, skip.inert, focused], ['false', false, false, 'menu']);
});

test('each nested admin page selects one specific destination',()=>{
  const cases = new Map([
    ['/admin/lms','/admin/shop?type=vod'],
    ['/admin/lms/courses/example?tab=access','/admin/shop?type=vod'],
    ['/admin/lms/courses/new','/admin/lms/courses/new?from=shop'],
    ['/admin/lms/access?userId=example','/admin/lms/learning'],
    ['/admin/lms/enrollments?page=2','/admin/lms/learning'],
    ['/admin/lms/learning?state=expired','/admin/lms/learning'],
    ['/admin/users/settings','/admin/users/settings'],
    ['/admin/forms/submissions?status=reviewing&page=2','/admin/forms/submissions?status=reviewing'],
    ['/admin/shop/orders/new','/admin/shop/orders'],
    ['/admin/shop/categories?type=physical','/admin/shop/categories?type=physical'],
    ['/admin/shop/categories?type=digital','/admin/shop/categories?type=digital'],
    ['/admin/shop/categories?type=service','/admin/shop/categories?type=service'],
    ['/admin/shop/categories?type=vod','/admin/shop/categories?type=vod'],
    ['/admin/shop/products/example?type=physical','/admin/shop?type=physical'],
    ['/admin/shop/orders?status=paid','/admin/shop/orders?status=paid'],
    ['/admin/shop/orders?group=cancel&status=cancel_requested','/admin/shop/orders?group=cancel'],
  ]);
  for(const [path,expected] of cases) {
    const {nav,current}=selection(path);
    assert.deepEqual(current,[expected],path);
    if (expected==='/admin/lms/learning') {
      assert.match(nav,/class="admin-nav-parent is-active"[^>]*href=\/admin\/lms\/learning aria-current=page/);
      continue;
    }
    assert.equal([...nav.matchAll(/<a\b[^>]*class="admin-subnav-link(?: is-nested)? is-active"[^>]*aria-current=page/g)].length, 1, path);
    assert.equal([...nav.matchAll(/class="admin-nav-parent admin-nav-toggle is-active"/g)].length,1,path);
  }
});

test('settings destinations share one sidebar group and respect module visibility', () => {
  const destinations = ['/admin/settings', '/admin/settings/language', '/admin/settings/contact', '/admin/settings/captcha', '/admin/operations', '/admin/modules'];
  for (const path of destinations) {
    const { nav, current } = selection(path);
    assert.deepEqual(current, [path]);
    const settings = nav.match(/id=admin-subnav-settings[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '';
    for (const destination of destinations) assert.ok(settings.includes(`href=${destination}>`) || settings.includes(`href=${destination} `), destination);
    assert.match(settings, /href=\/admin\/settings\/captcha[^>]*><span>보안 설정<\/span>/);
    assert.doesNotMatch(settings, /href=\/admin\/settings\/security(?:[ >])|봇 방지/);
  }
  const media = selection('/admin/settings/media');
  assert.deepEqual(media.current, ['/admin/settings/media']);
  const mediaMenu = media.nav.match(/id=admin-subnav-media[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '';
  assert.match(mediaMenu, /href=\/admin\/settings\/media aria-current=page/);
  const restricted = String(renderAdminNavigation('/admin/settings', new Set(['dashboard', 'settings']), { boards: [] }));
  assert.doesNotMatch(restricted, /미디어 설정|운영 상태|기능 구성/);
});

test('manual orders belong to orders, and disabled learning destinations are absent',()=>{
  const {nav}=selection('/admin/shop/orders/new');
  const orders=nav.match(/id=admin-subnav-shop-orders[^>]*>([\s\S]*?)<\/div>/)![1];
  const learning=nav.match(/id=admin-subnav-product-vod[^>]*>([\s\S]*?)<\/div>/)![1];
  assert.match(orders,/전체 주문/);
  assert.doesNotMatch(orders,/주문 추가/);
  assert.doesNotMatch(learning,/주문 추가/);
  const disabled=String(adminLayout('주문','본문' as never,'/admin/shop/orders',new Set(['shop','users','dashboard'])));
  assert.match(disabled,/주문 관리/);
  assert.doesNotMatch(disabled,/admin-subnav-lms/);
});

test('the live sidebar chooses one course destination from permitted modules', () => {
  const catalog = String(renderAdminNavigation('/admin/lms/courses/new?from=shop', modules, { boards: [] }));
  assert.doesNotMatch(catalog, /id=admin-subnav-lms(?: |>|&gt;)/);
  assert.match(catalog, /href=\/admin\/lms\/courses\/new\?from=shop aria-current=page/);
  const learning = catalog.match(/id=admin-subnav-product-vod[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '';
  assert.deepEqual([...learning.matchAll(/<span>([^<]+)<\/span>/g)].map(match => match[1]), ['강의 목록', '강의 등록', '수강권 목록', '수강권 등록', '카테고리']);
  assert.doesNotMatch(catalog, /id=admin-subnav-shop-vod/);
  const customers = String(renderAdminNavigation('/admin/inquiries', new Set([...modules, 'forms']), { boards: [] }));
  const positions = [...customers.matchAll(/data-admin-nav-group data-module-id=([^\s>]+)/g)].map(match => match[1]);
  assert.ok(!positions.includes('dashboard'));
  assert.ok(positions.includes('forms') && !positions.includes('inquiries'));
  assert.match(customers, /admin-nav-section-title">고객 관리/);

  const instructorModules = new Set([...modules].filter(module => module !== 'shop'));
  const standalone = String(renderAdminNavigation('/admin/lms/courses/new', instructorModules, { boards: [] }));
  assert.match(standalone, /href=\/admin\/lms\/courses\/new aria-current=page/);
  assert.doesNotMatch(standalone, /id=admin-subnav-shop-physical/);
  assert.equal([...standalone.matchAll(/aria-current=page/g)].length, 1);

  const boards = { boards: [{ slug: 'notice', name: '공지' }] };
  for (const path of ['/admin/posts?board=notice', '/admin/boards/notice']) {
    const board = String(renderAdminNavigation(path, modules, boards));
    assert.match(board, /href=(?:"\/admin\/posts\?board=notice"|\/admin\/posts\?board=notice) aria-current=page/);
    assert.equal([...board.matchAll(/aria-current=page/g)].length, 1);
  }
  const allPosts = String(renderAdminNavigation('/admin/posts', modules, boards));
  assert.match(allPosts, /href=\/admin\/posts aria-current=page><span>전체 글 목록/);
  const boardSettings = String(renderAdminNavigation('/admin/boards', modules, boards));
  assert.match(boardSettings, /href=\/admin\/boards aria-current=page><span>게시판 목록/);
});

// Execute the real browser selection pass: it must not undo the server selection.
test('browser navigation keeps course registration under courses and selects only one group',()=>{
  const start=ADMIN_CLIENT_JS.indexOf("if(one('.admin-body')&&!one('[data-admin-server-navigation]')){\n  const normalizePath=");
  const end=ADMIN_CLIENT_JS.indexOf("\ndocument.addEventListener('click',event=>{const target=event.target;if(!(target instanceof Element)||!target.closest('[data-admin-drawer-close]'))",start);
  assert.ok(start>=0&&end>start);
  function classes(){const values=new Set<string>();return {values,add:(v:string)=>values.add(v),remove:(v:string)=>values.delete(v),toggle:(v:string,on:boolean)=>on?values.add(v):values.delete(v)}}
  for(const path of ['/admin/lms/courses/new','/admin/shop/orders/new']){
    const groups=['products','orders','courses','learning'].map(id=>({id,hidden:false,classList:classes(),parent:{classList:classes(),setAttribute(){}},links:[] as any[]}));
    const links=[['/admin/shop',0],['/admin/shop/orders',1],['/admin/shop/orders/new',1],['/admin/lms',2],['/admin/lms/courses/new',2],['/admin/lms/access',3]].map(([href,index])=>{
      const group=groups[Number(index)];const link={href:'https://example.test'+href,dataset:{},hidden:false,classList:classes(),setAttribute(){},removeAttribute(){},closest:()=>group};group.links.push(link);return link;
    });
    const one=(selector:string,group?:any)=>selector==='.admin-body'?{}:selector==='[data-admin-nav-toggle]'||selector==='.admin-nav-parent'?group?.parent:null;
    const all=(selector:string,group?:any)=>selector==='[data-admin-nav-group]'?groups:selector==='[data-admin-nav-link]'?(group?.links??links):[];
    vm.runInNewContext(ADMIN_CLIENT_JS.slice(start,end),{one,all,URL,URLSearchParams,location:{pathname:path,search:'',origin:'https://example.test'}});
    assert.deepEqual(links.filter(link=>link.classList.values.has('is-active')).map(link=>new URL(link.href).pathname),[path]);
    assert.equal(groups.filter(group=>group.parent.classList.values.has('is-active')).length,1);
  }
});
