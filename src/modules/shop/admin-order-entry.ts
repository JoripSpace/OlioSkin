import { tAdmin, adminHtml as html, formatAdminWon, adminFormatLocale } from '../../admin/locale.ts';

import { adminProductKinds } from '../../admin/modules.ts';
import { periodInput } from '../lms/access.ts';

export type EntryMember={id:string;name:string;email:string};
export type EntryProduct={id:string;name:string;price:number;status:string;course_count:number;is_pass:number;course_ids:string|null;course_titles:string|null;catalog_type:string;requires_shipping:number;digital_file_id:string|null;digital_duration_days:number|null;variants:string;min_days:number|null;max_days:number|null;unlimited_count:number};
export type EntryGrant={course_id:string;title:string;starts_at:number|null;expires_at:number|null};
export type EntryValues={productId:string;entryType:string;amount:string;starts_at:string;expires_at:string;reason:string;quantity:string;variantId:string;shippingAmount:string;recipient:string;phone:string;postalCode:string;address:string};
export type EntryErrors=Partial<Record<'member'|'product'|'entryType'|'amount'|'period'|'reason'|'form',string>>;
export type EntryState={q:string;members:EntryMember[];selected:EntryMember|null;grants:EntryGrant[];products:EntryProduct[];values:EntryValues;errors:EntryErrors;requestId:string};

const PATH='/admin/shop/orders/new';
const HEX32=/^[a-f0-9]{32}$/;
const LOCAL_TIME=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const MAX_AMOUNT=1_000_000_000;
const REASON_PRESETS=['계좌이체 입금 확인','오프라인 현장 결제','이벤트 무료 제공','강사·운영진 제공'];
export const emptyEntryValues:EntryValues={productId:'',entryType:'external_paid',amount:'',starts_at:'',expires_at:'',reason:'',quantity:'1',variantId:'',shippingAmount:'',recipient:'',phone:'',postalCode:'',address:''};

export const ENTRY_PRODUCTS_SQL=`SELECT p.id,p.name,p.price,p.status,count(cp.course_id) course_count,group_concat(cp.course_id) course_ids,group_concat(c.title, ' · ') course_titles,p.catalog_type,COALESCE(v.is_pass,0) is_pass,p.requires_shipping,p.digital_file_id,p.digital_duration_days,
  (SELECT json_group_array(json_object('id',pv.id,'options',pv.option_values_json,'adjustment',pv.price_adjustment)) FROM product_variants pv WHERE pv.product_id=p.id AND pv.status='active') variants,min(COALESCE(v.duration_days,c.duration_days)) min_days,max(COALESCE(v.duration_days,c.duration_days)) max_days,coalesce(sum(cp.course_id IS NOT NULL AND COALESCE(v.duration_days,c.duration_days) IS NULL),0) unlimited_count
  FROM product_catalog p LEFT JOIN course_products cp ON cp.product_id=p.id LEFT JOIN courses c ON c.id=cp.course_id LEFT JOIN product_vod_details v ON v.product_id=p.id
  WHERE p.status!='archived' AND (p.catalog_type<>'vod' OR ?) GROUP BY p.id ORDER BY p.name,p.id LIMIT 500`;
export const ENTRY_GRANTS_SQL=`SELECT g.course_id,c.title,g.starts_at,g.expires_at FROM course_access_grants g JOIN courses c ON c.id=g.course_id
  WHERE g.user_id=? AND g.status='active' AND (g.expires_at IS NULL OR g.expires_at>?) ORDER BY c.title,g.id LIMIT 50`;

const localTime=(value:string)=>LOCAL_TIME.test(value)?Date.parse(value+':00+09:00'):value===''?null:NaN;
const won = formatAdminWon;
const kst=(time:number)=>new Intl.DateTimeFormat(adminFormatLocale(),{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Seoul'}).format(new Date(time));

export function entryValues(data:Record<string,unknown>):EntryValues{
  const text=(key:keyof EntryValues,max:number)=>typeof data[key]==='string'?String(data[key]).slice(0,max):'';
  return {productId:text('productId',32),entryType:data.entryType==='complimentary'?'complimentary':'external_paid',amount:text('amount',16),starts_at:text('starts_at',16),expires_at:text('expires_at',16),reason:text('reason',500),quantity:text('quantity',3)||'1',variantId:text('variantId',32),shippingAmount:text('shippingAmount',16),recipient:text('recipient',100),phone:text('phone',40),postalCode:text('postalCode',20),address:text('address',300)};
}

export function orderEntryErrors(data:Record<string,unknown>):EntryErrors{
  const errors:EntryErrors={},values=entryValues(data);
  if(!HEX32.test(String(data.requestId??'')))errors.form='화면을 새로 열어 다시 등록하세요.';
  if(!HEX32.test(String(data.userId??'')))errors.member='주문을 등록할 회원을 선택하세요.';
  if(!HEX32.test(values.productId))errors.product='주문에 넣을 상품을 선택하세요.';
  if(!['external_paid','complimentary'].includes(String(data.entryType??'')))errors.entryType='등록 구분을 선택하세요.';
  const amount=values.amount===''?NaN:Number(values.amount);
  if(!Number.isSafeInteger(amount)||amount<0||amount>MAX_AMOUNT)errors.amount='0원 이상 10억 원 이하의 정수로 입력하세요.';
  else if(values.entryType==='complimentary'&&amount!==0)errors.amount='무료 제공은 0원으로 등록합니다.';
  else if(values.entryType==='external_paid'&&amount<1)errors.amount='외부 결제는 1원 이상 입력하세요. 금액이 없으면 무료 제공을 선택하세요.';
  const raw=(key:string)=>typeof data[key]==='string'?String(data[key]):'',startsAt=localTime(raw('starts_at')),expiresAt=localTime(raw('expires_at'));
  if(Number.isNaN(startsAt)||Number.isNaN(expiresAt))errors.period='날짜와 시간을 다시 선택하세요.';
  else if(!periodInput(startsAt,expiresAt)||expiresAt!==null&&expiresAt<=(startsAt??Date.now()))errors.period='종료일시는 시작일시(비우면 지금) 이후여야 합니다.';
  const reason=values.reason.trim();
  if(reason.length<2||reason.length>500)errors.reason='등록 사유를 2자 이상 입력하세요.';
  return errors;
}

const fieldError=(id:string,message?:string)=>message?html`<small class="order-entry-error" id="${id}">${tAdmin(message)}</small>`:'';
const stepHead=(no:number,id:string,title:string,hint?:string)=>html`<div class="order-entry-step-head"><span class="order-entry-step-no" aria-hidden="true">${no}</span><div><h3 id="${id}">${tAdmin(title)}</h3>${hint?html`<p>${tAdmin(hint)}</p>`:''}</div></div>`;
const durationLabel=(p:EntryProduct)=>!p.course_count?'연결된 강의 없음':p.unlimited_count===p.course_count?'기본 기간 제한 없음':p.min_days===p.max_days&&!p.unlimited_count?`기본 ${p.min_days}일`:'강의별 기본 기간';

function memberCard(member:EntryMember,grants:EntryGrant[],learning:boolean){
  return html`<div class="order-entry-member" data-member-card><div class="order-entry-member-main"><div><strong data-member-name>${member.name}</strong><span data-member-email>${member.email}</span></div><a class="button secondary small" href="${PATH}" data-member-change>변경</a></div><div class="order-entry-member-grants" data-member-grants data-product-fulfillment="learning"${learning?'':html` hidden`}>${grantList(grants)}</div></div>`;
}
function grantList(grants:EntryGrant[]){
  return grants.length?html`<p>이용 중인 수강권 ${grants.length}건</p><ul>${grants.map(g=>html`<li data-course-id="${g.course_id}"><span>${g.title}</span><small>${g.expires_at?kst(g.expires_at)+tAdmin('까지'):tAdmin('기간 제한 없음')}</small></li>`)}</ul>`:html`<p>이용 중인 수강권이 없습니다.</p>`;
}
function memberResults(q:string,members:EntryMember[]){
  if(!q)return '';
  return members.length?html`<ul class="order-entry-member-results">${members.map(m=>html`<li><a href="${`${PATH}?userId=${m.id}`}" data-member-option data-id="${m.id}" data-name="${m.name}" data-email="${m.email}"><strong>${m.name}</strong><span>${m.email}</span></a></li>`)}</ul>`:html`<p class="order-entry-empty">‘${q}’와 일치하는 활성 회원이 없습니다.</p>`;
}

function memberStep(state:EntryState){
  const {q,members,selected,grants,errors}=state;
  const learning=state.products.some(p=>p.id===state.values.productId&&p.catalog_type==='vod');
  return html`<section class="panel order-entry-step" aria-labelledby="order-entry-member-title" data-member-step data-member-picker>
    ${stepHead(1,'order-entry-member-title','회원','이름이나 이메일로 회원을 선택하세요.')}
    ${selected?memberCard(selected,grants,learning):''}
    <form method="get" action="${PATH}" class="order-entry-search" role="search" data-member-search data-picker-search ${(Boolean(selected))?'hidden':''}>
      <label class="order-entry-sr" for="order-entry-member-q">회원 검색</label>
      <input id="order-entry-member-q" type="search" name="q" value="${q}" maxlength="100" autocomplete="off" placeholder="이름 또는 이메일"${errors.member?html` aria-describedby="order-entry-member-error"`:''} aria-invalid="${errors.member?'true':'false'}"/>
      <button class="button secondary">검색</button>
    </form>
    <div data-member-results aria-live="polite" ${(Boolean(selected))?'hidden':''}>${memberResults(q,members)}</div>
    ${fieldError('order-entry-member-error',errors.member)}
  </section>`;
}

function productKind(product:EntryProduct) {
  return product.is_pass ? '수강권' : adminProductKinds.find(kind=>kind.key===product.catalog_type)?.label ?? '상품';
}

function productStep(state:EntryState){
  const {products,values,errors}=state;
  return html`<section class="panel order-entry-step" aria-labelledby="order-entry-product-title">
    ${stepHead(2,'order-entry-product-title','상품 선택')}
    ${products.length?html`<input type="search" class="order-entry-filter" placeholder="상품명 또는 강의명으로 찾기" aria-label="상품명 또는 강의명으로 찾기" maxlength="100" data-product-filter/>`:''}
    <div class="order-entry-products" role="radiogroup" aria-labelledby="order-entry-product-title"${errors.product?html` aria-describedby="order-entry-product-error"`:''}>
      ${products.length?products.map(p=>html`<label class="order-entry-product" data-product-option data-search="${[p.name, p.course_titles].filter(Boolean).join(' ').toLowerCase()}"${values.productId === p.id ? '' : html` hidden`}>
        <input type="radio" name="productId" value="${p.id}" ${(values.productId===p.id)?'checked':''} ${(p.catalog_type==='vod'&&!p.course_count || p.catalog_type==='digital'&&!p.digital_file_id || p.catalog_type==='physical'&&p.status!=='active')?'disabled':''} data-kind="${p.catalog_type}" data-shipping="${p.requires_shipping}" data-variants="${p.variants}" data-download-days="${p.digital_duration_days ?? ''}" data-name="${p.name}" data-price="${p.price}" data-courses="${p.course_ids??''}" data-min-days="${p.min_days??''}" data-max-days="${p.max_days??''}" data-unlimited="${p.unlimited_count}"/>
        <span class="order-entry-product-name">${p.name}${p.status==='draft'?html`<em>판매 대기</em>`:''}</span>
        <span class="order-entry-product-meta">${tAdmin(productKind(p))}${p.catalog_type==='vod' ? html` · ${p.course_count}개 강의 · ${durationLabel(p)}` : ''}${p.course_titles && (p.course_count > 1 || p.course_titles !== p.name) ? html`<span class="order-entry-product-courses">${p.course_titles}</span>` : ''}</span>
        <span class="order-entry-product-price">${won(p.price)}</span>
      </label>`):html`<p class="order-entry-empty">등록할 수 있는 상품이 없습니다. <a href="/admin/shop">상품 목록</a>에서 판매 설정을 확인하세요.</p>`}
      <p class="order-entry-empty" data-product-empty role="status" hidden>검색어와 일치하는 상품이 없습니다.</p>
    </div>
    ${fieldError('order-entry-product-error',errors.product)}
  </section>`;
}

function paymentStep(state:EntryState){
  const {values,errors}=state,free=values.entryType==='complimentary';
  return html`<section class="panel order-entry-step" aria-labelledby="order-entry-payment-title">
    ${stepHead(3,'order-entry-payment-title','결제 구분','결제사에 청구하지 않고 기록만 남깁니다.')}
    <div class="order-entry-segment" role="radiogroup" aria-labelledby="order-entry-payment-title">
      <label><input type="radio" name="entryType" value="external_paid" ${(!free)?'checked':''}/><span><strong>외부 결제 확인</strong><small>계좌이체·현장 결제 등</small></span></label>
      <label><input type="radio" name="entryType" value="complimentary" ${(free)?'checked':''}/><span><strong>무료 제공</strong><small>0원 주문으로 기록</small></span></label>
    </div>
    <div class="field order-entry-amount"><label for="order-entry-amount">실제 받은 금액</label>
      <div class="order-entry-input-unit"><input id="order-entry-amount" name="amount" type="number" inputmode="numeric" min="0" max="${MAX_AMOUNT}" step="1" required value="${values.amount}" ${(free)?'readonly':''} aria-describedby="order-entry-amount-hint${errors.amount?' order-entry-amount-error':''}" aria-invalid="${errors.amount?'true':'false'}" data-amount/><span aria-hidden="true">원</span></div>
      <small id="order-entry-amount-hint" class="muted" data-amount-hint>${free?tAdmin('무료 제공은 0원으로 기록합니다.'):tAdmin('상품을 선택하면 정가가 채워집니다. 할인했다면 실제 받은 금액으로 고치세요.')}</small>
      ${fieldError('order-entry-amount-error',errors.amount)}
    </div>
  </section>`;
}

function periodStep(state:EntryState){
  const {values,errors}=state;
  const learning = state.products.some(product=>product.id===values.productId && product.catalog_type==='vod');
  return html`<section class="panel order-entry-step" aria-labelledby="order-entry-period-title" data-product-fulfillment="learning"${learning?'':html` hidden`}>
    ${stepHead(4,'order-entry-period-title','이용 기간','한국시간 기준입니다. 비워두면 지금 시작하고 강의 기본 기간을 적용합니다.')}
    <div class="field-grid">
      <div class="field"><label for="order-entry-starts">시작일시</label><input id="order-entry-starts" type="datetime-local" name="starts_at" value="${values.starts_at}" data-period-start${learning?'':html` disabled`}/></div>
      <div class="field"><label for="order-entry-expires">종료일시</label><input id="order-entry-expires" type="datetime-local" name="expires_at" value="${values.expires_at}" aria-invalid="${errors.period?'true':'false'}"${errors.period?html` aria-describedby="order-entry-period-error"`:''} data-period-end${learning?'':html` disabled`}/></div>
    </div>
    <p class="order-entry-preview" data-period-preview aria-live="polite">상품을 선택하면 적용 기간이 표시됩니다.</p>
    ${fieldError('order-entry-period-error',errors.period)}
  </section>`;
}

function deliveryStep(state:EntryState){
  const {values}=state;
  const selected=state.products.find(product=>product.id===values.productId);
  const physical=selected?.catalog_type==='physical';
  const shipping=Boolean(selected?.requires_shipping);
  const field=(name:'recipient'|'phone'|'postalCode'|'address', label:string, max:number)=>html`<div class="field">
    <label for=${'order-entry-'+name}>${tAdmin(label)}</label>
    <input id=${'order-entry-'+name} name=${name} value="${values[name]}" maxlength=${max} required${shipping?'':html` disabled`}/>
  </div>`;
  return html`<section class="panel order-entry-step" data-product-fulfillment="physical"${physical?'':html` hidden`}>
    ${stepHead(4,'order-entry-items-title','주문 수량')}
    <div class="field-grid">
      <div class="field"><label for="order-entry-quantity">수량</label><input id="order-entry-quantity" name="quantity" type="number" min="1" max="999" value="${values.quantity}" required${physical?'':html` disabled`}/></div>
      <div class="field" data-order-variants hidden><label for="order-entry-variant">상품 옵션</label><select id="order-entry-variant" name="variantId" data-entry-variant data-value="${values.variantId}" disabled></select></div>
    </div>
    <fieldset class="field-grid" data-product-fulfillment="shipping"${shipping?'':html` hidden`}>
      <legend>배송 정보</legend>
      ${field('recipient','받는 분',100)}${field('phone','연락처',40)}${field('postalCode','우편번호',20)}${field('address','배송 주소',300)}
      <div class="field"><label for="order-entry-shipping-amount">배송비 (원)</label><input id="order-entry-shipping-amount" name="shippingAmount" type="number" min="0" max="1000000000" value="${values.shippingAmount}"${shipping?'':html` disabled`}/><small>입력한 결제 금액에 포함된 배송비입니다.</small></div>
    </fieldset>
  </section>
  <section class="panel order-entry-step" data-product-fulfillment="digital" hidden>
    ${stepHead(4,'order-entry-download-title','다운로드 이용 기간')}
    <p class="muted" data-order-download-period></p>
  </section>`;
}

function reasonStep(state:EntryState){
  const {values,errors}=state;
  const selected=state.products.find(p=>p.id===values.productId);
  const reasonStepNo=selected&&(selected.catalog_type==='vod'||selected.catalog_type==='physical')?5:4;
  return html`<section class="panel order-entry-step" aria-labelledby="order-entry-reason-title">
    ${stepHead(reasonStepNo,'order-entry-reason-title','등록 사유','주문 이력과 감사 기록에 남습니다.')}
    <div class="order-entry-presets" aria-label="자주 쓰는 사유">${REASON_PRESETS.map(text=>html`<button type="button" class="filter-chip" data-reason-preset="${tAdmin(text)}">${tAdmin(text)}</button>`)}</div>
    <label class="order-entry-sr" for="order-entry-reason">등록 사유</label>
    <textarea id="order-entry-reason" name="reason" required minlength="2" maxlength="500" rows="3" placeholder="예: 11/18 계좌이체 입금 확인 (입금자명 홍길동)" aria-invalid="${errors.reason?'true':'false'}"${errors.reason?html` aria-describedby="order-entry-reason-error"`:''}>${values.reason}</textarea>
    ${fieldError('order-entry-reason-error',errors.reason)}
  </section>`;
}

function summary(state:EntryState){
  const {selected,products,values}=state,product=products.find(p=>p.id===values.productId),free=values.entryType==='complimentary';
  return html`<aside class="panel order-entry-summary" aria-labelledby="order-entry-summary-title">
    <h3 id="order-entry-summary-title">등록 요약</h3>
    <dl>
      <div><dt>회원</dt><dd data-summary="member">${selected?`${selected.name} · ${selected.email}`:tAdmin('선택 전')}</dd></div>
      <div><dt>상품</dt><dd data-summary="product">${product?.name??tAdmin('선택 전')}</dd></div>
      <div><dt>구분</dt><dd data-summary="type">${free?tAdmin('무료 제공'):tAdmin('외부 결제 확인')}</dd></div>
      <div><dt>금액</dt><dd data-summary="amount">${values.amount===''?'-':won(Number(values.amount)||0)}</dd></div>
      <div data-product-fulfillment="learning"${product?.catalog_type==='vod'?'':html` hidden`}><dt>기간</dt><dd data-summary="period">${product?durationLabel(product):'-'}</dd></div>
    </dl>
    <p class="order-entry-warning" data-duplicate-warning hidden></p>
    <p class="order-entry-summary-note">등록한 주문은 결제 완료로 기록됩니다.</p>
    <button class="button" form="order-entry-form" data-entry-submit>주문 등록</button>
  </aside>`;
}

export function orderEntryBody(state:EntryState){
  const {errors,selected,requestId}=state,messages=Object.entries(errors).filter(([key])=>key!=='form').length;
  return html`${errors.form||messages?html`<div class="order-entry-alert" role="alert"><strong>${errors.form??tAdmin('입력값을 확인하세요.')}</strong>${messages?html`<span>표시된 ${messages}개 항목을 고친 뒤 다시 등록하세요. 입력한 내용은 그대로 남아 있습니다.</span>`:''}</div>`:''}
  <div class="order-entry" data-order-entry>
    <div class="order-entry-steps">
      ${memberStep(state)}
      <form method="post" action="${PATH}" id="order-entry-form" class="order-entry-form" data-order-entry-form>
        <input type="hidden" name="requestId" value="${requestId}"/>
        <input type="hidden" name="userId" value="${selected?.id??''}" data-member-input/>
        ${productStep(state)}${paymentStep(state)}${periodStep(state)}${deliveryStep(state)}${reasonStep(state)}
      </form>
    </div>
    ${summary(state)}
  </div>`;
}
