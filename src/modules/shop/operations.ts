import { tAdmin, adminHtml as html, formatAdminWon } from '../../admin/locale.ts';

import { adminLayout, adminListStatus, formatDate } from '../../admin/ui.ts';
import { orderStatusLabels, paymentStatusLabel, returnRequestReasonLabels, returnRequestStatusLabels, returnStatusTransitions } from './domain.ts';
import { validNicePayClientId } from './payment.ts';
import type { ShopSettings } from './settings.ts';

const won = formatAdminWon;

export type ShopDashboardMetrics = {
  todayOrders: number;
  todaySales: number;
  pendingPayments: number;
  preparing: number;
  refundRequests: number;
  serviceRequests: number;
  lowStock: number;
  failedPayments: number;
  rejectedWebhooks: number;
};

export function shopDashboardPage(metrics: ShopDashboardMetrics, settings: ShopSettings, paymentSecretConfigured: boolean) {
  const checklist = [
    { label: tAdmin('쇼핑몰 기본 정보'), done: Boolean(settings.storeName && settings.businessName) },
    { label: tAdmin('사업자 정보'), done: Boolean(settings.representativeName && settings.businessRegistrationNumber) },
    { label: tAdmin('배송 정책'), done: settings.shippingFee > 0 || settings.freeShippingThreshold > 0 },
    { label: tAdmin('약관·개인정보·환불 정책'), done: Boolean(settings.termsUrl && settings.privacyUrl && settings.refundPolicyUrl) },
    { label: tAdmin('고객 결제수단 1개 이상 활성화'), done: paymentSecretConfigured },
    { label: tAdmin('운영 상태'), done: settings.operatingStatus === 'open' },
  ];
  const complete = checklist.filter((item) => item.done).length;
  return adminLayout(tAdmin('쇼핑 대시보드'), html`
    <section class="admin-welcome"><div><p class="eyebrow">쇼핑몰</p><h2>쇼핑 대시보드</h2><p>주문 처리와 운영 준비 상태를 한곳에서 확인합니다.</p></div><div class="admin-welcome-actions"><span class="publish-state ${settings.operatingStatus === 'open' ? 'on' : 'off'}">${settings.operatingStatus === 'open' ? tAdmin('운영 중') : settings.operatingStatus === 'paused' ? tAdmin('주문 일시 중지') : tAdmin('준비 중')}</span><a class="button secondary" href="/admin/shop/settings">쇼핑몰 설정</a></div></section>
    <section class="dashboard-priority" aria-labelledby="shop-dashboard-title"><div class="dashboard-section-heading"><div><p class="eyebrow">쇼핑몰</p><h2 id="shop-dashboard-title">판매 운영 현황</h2></div><a class="text-link" href="/admin/shop/orders">주문 전체 보기</a></div>
      <div class="stats dashboard-status-stats">
        <a class="stat stat-link" href="/admin/shop/orders"><span class="stat-label">오늘 주문</span><strong>${metrics.todayOrders}</strong><small>오늘 생성된 주문</small></a>
        <a class="stat stat-link" href="/admin/shop/orders"><span class="stat-label">오늘 결제</span><strong>${won(metrics.todaySales)}</strong><small>결제 완료 금액</small></a>
        <a class="stat stat-link" href="/admin/shop/orders?status=paid"><span class="stat-label">상품 준비 필요</span><strong>${metrics.preparing}</strong><small>결제 완료 주문</small></a>
        <a class="stat stat-link" href="/admin/shop/refunds"><span class="stat-label">환불 요청</span><strong>${metrics.refundRequests}</strong><small>처리 대기 환불</small></a>
      </div>
      <div class="stats dashboard-status-stats shop-secondary-stats">
        <a class="stat stat-link" href="/admin/shop/orders?status=pending_payment"><span class="stat-label">결제 대기</span><strong>${metrics.pendingPayments}</strong><small>결제 전 주문</small></a>
        <a class="stat stat-link" href="/admin/shop/orders?status=preparing"><span class="stat-label">배송 처리 필요</span><strong>${metrics.preparing}</strong><small>상품 준비 중</small></a>
        <a class="stat stat-link" href="/admin/shop/returns"><span class="stat-label">취소·반품 요청</span><strong>${metrics.serviceRequests}</strong><small>고객 요청 처리 대기</small></a>
        <a class="stat stat-link" href="/admin/shop/inventory?stock=attention"><span class="stat-label">품절·재고 부족</span><strong>${metrics.lowStock}</strong><small>배송 상품의 재고 기준</small></a>
      </div>
    </section>
    <div class="admin-dashboard-grid">
      <section class="panel dashboard-content-panel"><div class="panel-heading"><div><p class="eyebrow">쇼핑몰 운영</p><h2>처리할 작업</h2></div><a class="text-link" href="/admin/shop/payments">운영 전체 보기</a></div><div class="content-metrics"><a class="content-metric" href="/admin/shop/payments"><span class="content-metric-name">결제 실패</span><span class="content-metric-total"><small>건수</small><strong>${metrics.failedPayments}</strong></span></a><a class="content-metric" href="/admin/shop/payments"><span class="content-metric-name">거절된 Webhook</span><span class="content-metric-total"><small>건수</small><strong>${metrics.rejectedWebhooks}</strong></span></a><a class="content-metric" href="/admin/shop/refunds"><span class="content-metric-name">환불 요청</span><span class="content-metric-total"><small>건수</small><strong>${metrics.refundRequests}</strong></span></a></div></section>
      <section class="panel dashboard-content-panel"><div class="panel-heading"><div><p class="eyebrow">설정 상태</p><h2>운영 준비</h2></div><span class="panel-count">${complete}/${checklist.length}</span></div><div class="content-metrics">${checklist.map((item) => html`<a class="content-metric" href="/admin/shop/settings"><span class="content-metric-name">${item.done ? tAdmin('완료') : tAdmin('확인 필요')} · ${tAdmin(item.label)}</span>${item.done ? html`<span class="content-metric-total"><small>상태</small><b>완료</b></span>` : html`<span class="content-metric-published"><small>다음 단계</small><b>설정하기</b></span>`}</a>`)}</div></section>
    </div>
  `, '/admin/shop/dashboard');
}

export function shopSettingsPage(settings: ShopSettings) {
  const checked = (value: boolean) => value ? html` checked` : '';
  return adminLayout(tAdmin('쇼핑몰 설정'), html`
    <div class="admin-page-heading"><div><h2>쇼핑몰 설정</h2><p class="muted">사업자 정보, 주문, 세금, 배송과 정책 기본값을 관리합니다.</p></div><a class="button ghost small" href="/admin/shop/payments">결제·PG 설정</a></div>
    <section class="panel editor-panel"><form data-shop-settings>
      <section class="settings-section"><div class="settings-section-heading"><div><h3>운영 기본값</h3><p class="muted">운영 중으로 전환하기 전 체크리스트를 모두 확인하세요.</p></div></div>
        <div class="field-grid"><div class="field"><label>쇼핑몰 이름</label><input name="storeName" value="${settings.storeName}" maxlength="100"/></div><div class="field"><label>운영 상태</label><select name="operatingStatus"><option value="preparing"${settings.operatingStatus === 'preparing' ? html` selected` : ''}>준비 중</option><option value="open"${settings.operatingStatus === 'open' ? html` selected` : ''}>운영 중</option><option value="paused"${settings.operatingStatus === 'paused' ? html` selected` : ''}>주문 일시 중지</option></select></div><div class="field"><label>주문번호 prefix</label><input name="orderPrefix" value="${settings.orderPrefix}" pattern="[A-Z0-9-]{1,12}" required/></div><div class="field"><label>최소 주문금액</label><input name="minimumOrderAmount" type="number" min="0" max="1000000000" value="${String(settings.minimumOrderAmount)}" required/></div></div>
        <div class="field-grid"><div class="field"><label>국가</label><select name="countryCode"><option value="KR">대한민국</option></select></div><div class="field"><label>통화</label><select name="currency"><option value="KRW">KRW (원)</option></select></div><div class="field"><label>시간대</label><select name="timezone"><option value="Asia/Seoul">Asia/Seoul</option></select></div></div>
        <label class="toggle-row"><input name="pricesIncludeTax" type="checkbox"${checked(settings.pricesIncludeTax)}/><span>상품 가격에 부가세 포함</span></label><label class="toggle-row"><input name="guestCheckout" type="checkbox"${checked(settings.guestCheckout)}/><span>비회원 주문 허용</span></label><label class="toggle-row"><input name="showOutOfStock" type="checkbox"${checked(settings.showOutOfStock)}/><span>품절 상품 노출</span></label>
      </section>
      <section class="settings-section"><div class="settings-section-heading"><div><h3>사업자·고객센터</h3></div></div><div class="field-grid"><div class="field"><label>상호명</label><input name="businessName" value="${settings.businessName}" maxlength="100"/></div><div class="field"><label>대표자명</label><input name="representativeName" value="${settings.representativeName}" maxlength="80"/></div><div class="field"><label>사업자등록번호</label><input name="businessRegistrationNumber" value="${settings.businessRegistrationNumber}" maxlength="20"/></div><div class="field"><label>통신판매업 신고번호</label><input name="ecommerceRegistrationNumber" value="${settings.ecommerceRegistrationNumber}" maxlength="40"/></div></div><div class="field"><label>사업장 주소</label><input name="businessAddress" value="${settings.businessAddress}" maxlength="250"/></div><div class="field-grid"><div class="field"><label>고객센터 전화</label><input name="supportPhone" value="${settings.supportPhone}" maxlength="30"/></div><div class="field"><label>고객센터 이메일</label><input name="supportEmail" type="email" value="${settings.supportEmail}" maxlength="254"/></div><div class="field"><label>개인정보보호 책임자</label><input name="privacyOfficer" value="${settings.privacyOfficer}" maxlength="80"/></div></div></section>
      <section class="settings-section"><div class="settings-section-heading"><div><h3>배송·재고</h3><p class="muted">주문 금액은 이 설정으로 서버에서 다시 계산합니다.</p></div></div><div class="field-grid"><div class="field"><label>기본 배송비</label><input name="shippingFee" type="number" min="0" max="10000000" value="${String(settings.shippingFee)}" required/></div><div class="field"><label>무료배송 기준</label><input name="freeShippingThreshold" type="number" min="0" max="1000000000" value="${String(settings.freeShippingThreshold)}" required/></div><div class="field"><label>미결제 재고 예약(분)</label><input name="holdStockMinutes" type="number" min="5" max="1440" value="${String(settings.holdStockMinutes)}" required/></div><div class="field"><label>배송 후 자동완료(일)</label><input name="autoCompleteDays" type="number" min="1" max="90" value="${String(settings.autoCompleteDays)}" required/></div></div></section>
      <section class="settings-section"><div class="settings-section-heading"><div><h3>정책 연결</h3><p class="muted">HTTPS URL 또는 사이트 내부 경로를 입력하세요.</p></div></div><div class="field"><label>이용약관</label><input name="termsUrl" value="${settings.termsUrl}" maxlength="500" placeholder="/terms"/></div><div class="field"><label>개인정보처리방침</label><input name="privacyUrl" value="${settings.privacyUrl}" maxlength="500" placeholder="/privacy"/></div><div class="field"><label>취소·환불 정책</label><input name="refundPolicyUrl" value="${settings.refundPolicyUrl}" maxlength="500" placeholder="/refund-policy"/></div></section>
      <input type="hidden" name="bankName" value="${settings.bankName}"/><input type="hidden" name="bankAccount" value="${settings.bankAccount}"/><input type="hidden" name="bankHolder" value="${settings.bankHolder}"/><input type="hidden" name="bankDepositHours" value="${String(settings.bankDepositHours)}"/><div class="form-actions"><button class="button" type="submit">변경사항 저장</button><div class="form-message" data-form-message></div></div>
    </form></section>
  `, '/admin/shop/settings');
}

export type PaymentEventRow = { provider: string; provider_event_id: string; event_type: string; amount: number; status: string; rejection_reason: string | null; created_at: number };
export type PaymentProviderConfigRow = { provider:string; environment:'test'|'live'; status:string; enabled:number; public_client_key:string|null; last_tested_at:number|null; last_test_status:string|null; last_error_code:string|null; last_webhook_at:number|null };

export type VariantAdminRow = { id:string; product_id:string; product_name:string; sku:string|null; option_values_json:string; price_adjustment:number; stock_quantity:number; reserved_quantity:number; status:string };
export type VariantProductRow = { id:string; name:string; stock_quantity:number };
export type ShippingMethodRow = { id:string; zone_id:string; zone_name:string; postal_patterns_json:string; method_type:string; name:string; fee_amount:number; free_over_amount:number|null; enabled:number };
export type ReturnOrderRow = { id:string; order_number:string; workflow_status:string };
export type ReturnOrderItemRow = { id:string; order_id:string; order_number:string; product_name:string; variant_name:string|null; quantity:number };
export type ReturnRequestRow = { id:string; order_id:string; order_number:string; request_type:string; status:string; reason_code:string; reason_detail:string; return_shipping_fee:number; item_summary:string|null; provider:string; payment_status:string; refund_pending_amount:number; created_at:number };
export type TaxRateRow = { id:string; class_name:string; code:string; rate_basis_points:number; prices_include_tax:number; shipping_taxable:number; enabled:number };
export type EvidenceRequestRow = { id:string; order_id:string; order_number:string; request_type:string; status:string; identifier:string; email:string; issued_reference:string|null; created_at:number };

export function variantsPage(products:VariantProductRow[], variants:VariantAdminRow[], message = '', canManage = false) {
  return adminLayout(tAdmin('상품 옵션'), html`
    <div class="admin-page-heading"><div><h2>상품 옵션</h2><p class="muted">색상·사이즈 같은 조합별 SKU, 가격과 재고를 관리합니다.</p></div><a class="button ghost small" href="/admin/shop">상품 목록</a></div>
    ${message ? html`<p class="notice compact-notice">${message}</p>` : ''}
    <section class="panel editor-panel"><div class="panel-heading"><h3>옵션 조합 추가</h3></div>${products.length ? html`<form method="post" action="/admin/shop/variants"><div class="field-grid"><div class="field"><label>상품</label><select name="productId" required><option value="">선택</option>${products.map(product=>html`<option value="${product.id}">${product.name} · 총 재고 ${product.stock_quantity}</option>`)}</select></div><div class="field"><label>옵션 조합</label><input name="options" maxlength="500" placeholder="색상=검정, 사이즈=M" required/><small>이름=값 형식으로 쉼표로 구분합니다.</small></div><div class="field"><label>SKU</label><input name="sku" maxlength="80"/></div><div class="field"><label>가격 증감</label><input name="priceAdjustment" type="number" min="-1000000000" max="1000000000" value="0" required/></div><div class="field"><label>재고</label><input name="stockQuantity" type="number" min="0" max="1000000" value="0" required/></div><div class="field"><label>상태</label><select name="status"><option value="active">판매 중</option><option value="sold_out">품절</option></select></div></div><div class="form-actions"><button class="button" type="submit">옵션 추가</button></div></form>` : html`<div class="empty admin-empty"><strong>먼저 배송 상품을 등록해 주세요.</strong><p>옵션은 배송 상품에만 추가할 수 있습니다.</p></div>`}</section>
    <section class="panel admin-list-panel"><div class="panel-heading"><h3>옵션 목록</h3><span class="panel-count">${variants.length}</span></div>${variants.length ? html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th class="admin-title-cell">상품</th><th class="admin-title-cell">옵션</th><th>SKU</th><th>가격 증감</th><th>판매 가능 / 재고</th><th>상태</th></tr></thead><tbody>${variants.map(variant=>{const label=Object.entries(JSON.parse(variant.option_values_json) as Record<string,string>).map(([key,value])=>`${key}: ${value}`).join(' / ');return html`<tr><td data-label="상품" class="admin-title-cell">${variant.product_name}</td><td data-label="옵션" class="admin-title-cell">${label}</td><td data-label="SKU">${variant.sku??'-'}</td><td data-label="가격 증감">${variant.price_adjustment?won(variant.price_adjustment):'-'}</td><td data-label="판매 가능 / 재고">${variant.stock_quantity-variant.reserved_quantity} / ${variant.stock_quantity}</td><td data-label="상태">${adminListStatus(variant.status,label,{active:'판매 중',sold_out:'품절',archived:'보관'},canManage ? '/api/admin/shop/variants/'+encodeURIComponent(variant.id)+'/status' : '',{tone:variant.status==='active'?'on':'off',confirm:{archived:'옵션을 보관할까요?'}})}</td></tr>`;})}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>등록된 옵션이 없습니다.</strong><p>옵션이 없는 상품은 기본 가격과 재고로 판매됩니다.</p></div>`}</section>
  `, '/admin/shop/variants');
}

export function shippingPage(methods:ShippingMethodRow[], message='', canManage=false) {
  const methodLabel:Record<string,string>={flat_rate:'고정 배송비',free_shipping:'무료배송',local_pickup:'방문수령'};
  return adminLayout(tAdmin('배송 설정'),html`
    <div class="admin-page-heading"><div><h2>배송</h2><p class="muted">우편번호 권역별 배송 방법과 무료배송 기준을 설정합니다.</p></div><a class="button ghost small" href="/admin/shop/settings">기본 설정</a></div>${message?html`<p class="notice compact-notice">${message}</p>`:''}
    <section class="panel editor-panel"><div class="panel-heading"><h3>배송 방법 추가</h3></div><form method="post" action="/admin/shop/shipping"><div class="field-grid"><div class="field"><label>권역 이름</label><input name="zoneName" maxlength="80" placeholder="전국 또는 제주" required/></div><div class="field"><label>우편번호 prefix</label><input name="postalPrefixes" maxlength="500" placeholder="비우면 전국, 여러 개는 쉼표 구분"/></div><div class="field"><label>배송 방법</label><select name="methodType"><option value="flat_rate">고정 배송비</option><option value="free_shipping">무료배송</option><option value="local_pickup">방문수령</option></select></div><div class="field"><label>표시 이름</label><input name="name" maxlength="80" placeholder="일반 배송" required/></div><div class="field"><label>배송비</label><input name="feeAmount" type="number" min="0" max="10000000" value="0" required/></div><div class="field"><label>무료배송 기준</label><input name="freeOverAmount" type="number" min="0" max="1000000000" value="0"/><small>0이면 사용하지 않습니다.</small></div></div><div class="form-actions"><button class="button" type="submit">배송 방법 추가</button></div></form></section>
    <section class="panel admin-list-panel"><div class="panel-heading"><h3>배송 권역·방법</h3><span class="panel-count">${methods.length}</span></div>${methods.length?html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th class="admin-title-cell">권역</th><th>우편번호</th><th>방법</th><th>배송비</th><th>무료 기준</th><th>상태</th></tr></thead><tbody>${methods.map(method=>html`<tr><td data-label="권역" class="admin-title-cell">${method.zone_name}</td><td data-label="우편번호">${(JSON.parse(method.postal_patterns_json) as string[]).join(', ')||tAdmin('전국')}</td><td data-label="방법">${method.name} · ${tAdmin(methodLabel[method.method_type])}</td><td data-label="배송비">${won(method.fee_amount)}</td><td data-label="무료 기준">${method.free_over_amount?won(method.free_over_amount):'-'}</td><td data-label="상태">${adminListStatus(method.enabled?'1':'0',method.name,{'1':'사용','0':'중지'},canManage ? '/api/admin/shop/shipping/'+encodeURIComponent(method.id)+'/status' : '',{tone:method.enabled?'on':'off'})}</td></tr>`)}</tbody></table></div>`:html`<div class="empty admin-empty"><strong>등록된 배송 권역이 없습니다.</strong><p>기본 설정의 배송비가 적용됩니다.</p></div>`}</section>
  `,'/admin/shop/shipping');
}

export function returnsPage(orders:ReturnOrderRow[],orderItems:ReturnOrderItemRow[],requests:ReturnRequestRow[],message='') {
  const typeLabels:Record<string,string>={cancel:'취소',return:'반품',exchange:'교환'};
  return adminLayout(tAdmin('취소·반품·교환'),html`
    <div class="admin-page-heading"><div><h2>취소·반품·교환</h2><p class="muted">요청 접수부터 승인, 수거·검수와 완료까지 처리합니다.</p></div><a class="button ghost small" href="/admin/shop/refunds">환불 내역</a></div>${message?html`<p class="notice compact-notice">${message}</p>`:''}
    <p class="notice compact-notice">결제된 취소는 주문 상세에서 환불을 완료한 뒤 요청을 완료 처리하세요. 무통장 입금은 실제 계좌 반환을 확인한 뒤 환불 완료로 처리해야 합니다.</p>
    <section class="panel editor-panel"><div class="panel-heading"><h3>요청 등록</h3></div>${orders.length?html`<form method="post" action="/admin/shop/returns"><div class="field-grid"><div class="field"><label>주문</label><select name="orderId" required><option value="">선택</option>${orders.map(order=>html`<option value="${order.id}">${order.order_number} · ${tAdmin(orderStatusLabels[order.workflow_status as keyof typeof orderStatusLabels]??order.workflow_status)}</option>`)}</select></div><div class="field"><label>대상 품목</label><select name="orderItemId"><option value="">주문 전체</option>${orderItems.map(item=>html`<option value="${item.id}">${item.order_number} · ${item.product_name}${item.variant_name?` (${item.variant_name})`:''} · ${item.quantity}개</option>`)}</select><small>부분 반품은 품목을 선택하세요.</small></div><div class="field"><label>수량</label><input name="quantity" type="number" min="1" max="99" value="1" required/></div><div class="field"><label>요청 유형</label><select name="requestType"><option value="cancel">취소·환불</option><option value="return">반품·환불</option><option value="exchange">교환</option></select></div><div class="field"><label>사유 코드</label><select name="reasonCode"><option value="customer_change">고객 변심</option><option value="damaged">파손·불량</option><option value="wrong_item">오배송</option><option value="other">기타</option></select></div><div class="field"><label>반품 배송비</label><input name="returnShippingFee" type="number" min="0" max="10000000" value="0" required/></div></div><div class="field"><label>상세 사유</label><textarea name="reasonDetail" maxlength="1000" required></textarea></div><div class="form-actions"><button class="button" type="submit">요청 등록</button></div></form>`:html`<div class="empty admin-empty"><strong>처리 가능한 주문이 없습니다.</strong></div>`}</section>
    <section class="panel admin-list-panel"><div class="panel-heading"><h3>처리 목록</h3><span class="panel-count">${requests.length}</span></div>${requests.length?html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th class="admin-title-cell">주문·품목</th><th>유형·결제</th><th>상태</th><th>사유</th><th>배송비</th><th>요청일</th></tr></thead><tbody>${requests.map(request=>html`<tr><td data-label="주문·품목" class="admin-title-cell"><a href="${`/admin/shop/orders/${request.order_id}`}">${request.order_number}</a><small>${request.item_summary??tAdmin('품목 없음')}</small></td><td data-label="유형·결제">${tAdmin(typeLabels[request.request_type])}<small>${tAdmin(paymentStatusLabel(request.provider,request.payment_status,request.refund_pending_amount))}</small></td><td data-label="상태">${adminListStatus(request.status,request.order_number,
          Object.fromEntries((returnStatusTransitions[request.status]??[]).map(status=>[status,returnRequestStatusLabels[status]])),
          '/admin/shop/returns/'+encodeURIComponent(request.id)+'/status', {method:'POST',form:true,currentLabel:returnRequestStatusLabels[request.status],
          fields:html`<label class="field">처리 메모<textarea name="reason" maxlength="500"></textarea></label>${request.request_type!=='cancel'&&(returnStatusTransitions[request.status]??[]).includes('completed')?html`<label class="check-row"><input type="checkbox" name="restock" value="1"/>완료 시 재입고</label>`:'' }`})}</td><td data-label="사유">${tAdmin(returnRequestReasonLabels[request.reason_code]??request.reason_code)} · ${request.reason_detail}</td><td data-label="배송비">${won(request.return_shipping_fee)}</td><td data-label="요청일">${formatDate(request.created_at)}</td></tr>`)}</tbody></table></div>`:html`<div class="empty admin-empty"><strong>접수된 요청이 없습니다.</strong></div>`}</section>
  `,'/admin/shop/returns');
}

export function taxesPage(settings:ShopSettings,rates:TaxRateRow[],evidence:EvidenceRequestRow[],message='') {
  return adminLayout(tAdmin('세금·증빙'),html`
    <div class="admin-page-heading"><div><h2>세금·증빙</h2><p class="muted">상품 세금 분류와 적용 세율을 설정합니다. 주문에는 계산 결과가 snapshot으로 저장됩니다.</p></div><a class="button ghost small" href="/admin/shop/settings">가격 표시 설정</a></div>${message?html`<p class="notice compact-notice">${message}</p>`:''}
    <section class="panel"><dl class="contact-list"><div><dt>기준 국가</dt><dd>대한민국</dd></div><div><dt>가격 표시</dt><dd>${settings.pricesIncludeTax?tAdmin('부가세 포함'):tAdmin('부가세 별도')}</dd></div><div><dt>현금영수증·세금계산서</dt><dd>신청 정보를 암호화해 저장하고 발행 상태를 관리합니다.</dd></div></dl></section>
    <section class="panel editor-panel"><div class="panel-heading"><h3>세금 분류 추가</h3></div><form method="post" action="/admin/shop/taxes"><div class="field-grid"><div class="field"><label>분류명</label><input name="name" maxlength="80" placeholder="일반 과세" required/></div><div class="field"><label>코드</label><input name="code" maxlength="40" pattern="[a-z0-9_-]+" placeholder="standard" required/></div><div class="field"><label>세율(%)</label><input name="ratePercent" type="number" min="0" max="100" step="0.01" value="10" required/></div><div class="field"><label>배송비 과세</label><select name="shippingTaxable"><option value="1">과세</option><option value="0">면세</option></select></div></div><div class="form-actions"><button class="button" type="submit">세율 추가</button></div></form></section>
    <section class="panel admin-list-panel"><div class="panel-heading"><h3>세율 목록</h3><span class="panel-count">${rates.length}</span></div>${rates.length?html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th class="admin-title-cell">분류</th><th>코드</th><th>세율</th><th>가격</th><th>배송비</th><th>상태</th></tr></thead><tbody>${rates.map(rate=>html`<tr><td data-label="분류" class="admin-title-cell">${rate.class_name}</td><td data-label="코드">${rate.code}</td><td data-label="세율">${(rate.rate_basis_points/100).toFixed(2)}%</td><td data-label="가격">${settings.pricesIncludeTax?tAdmin('포함'):tAdmin('별도')}</td><td data-label="배송비">${rate.shipping_taxable?tAdmin('과세'):tAdmin('면세')}</td><td data-label="상태">${adminListStatus(rate.enabled?'1':'0',rate.class_name,{'1':'사용','0':'중지'},'/api/admin/shop/taxes/rates/'+encodeURIComponent(rate.id)+'/status',{tone:rate.enabled?'on':'off'})}</td></tr>`)}</tbody></table></div>`:html`<div class="empty admin-empty"><strong>등록된 세율이 없습니다.</strong><p>세율을 등록하기 전에는 주문 세액이 0원으로 기록됩니다.</p></div>`}</section>
    <section class="panel admin-list-panel"><div class="panel-heading"><h3>증빙 신청</h3><span class="panel-count">${evidence.length}</span></div>${evidence.length?html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>주문</th><th>종류</th><th>신청 정보</th><th>상태</th><th>요청일</th></tr></thead><tbody>${evidence.map(item=>html`<tr><td data-label="주문"><a href="${`/admin/shop/orders/${item.order_id}`}">${item.order_number}</a></td><td data-label="종류">${item.request_type==='cash_receipt'?tAdmin('현금영수증'):tAdmin('세금계산서')}</td><td data-label="신청 정보">${item.identifier}${item.email?html`<small>${item.email}</small>`:''}</td><td data-label="상태">${adminListStatus(item.status,item.order_number,{requested:'신청',issued:'발행 완료',rejected:'발행 거절',cancelled:'신청 취소'},
          item.status==='requested' ? '/admin/shop/taxes/evidence/'+encodeURIComponent(item.id)+'/status' : '',{method:'POST',form:true,
          fields:html`<label class="field">승인번호 또는 메모<input name="reference" maxlength="200"/></label>`})}${item.issued_reference?html`<small>${item.issued_reference}</small>`:''}</td><td data-label="요청일">${formatDate(item.created_at)}</td></tr>`)}</tbody></table></div>`:html`<div class="empty admin-empty"><strong>증빙 신청이 없습니다.</strong></div>`}</section>
  `,'/admin/shop/taxes');
}

export function paymentsPage(settings: ShopSettings, secrets: { webhook: boolean; tossTest: boolean; tossLive: boolean; nicepayTest?: boolean; nicepayLive?: boolean; nicepayTestClientId?: string; nicepayLiveClientId?: string }, configs: PaymentProviderConfigRow[], events: PaymentEventRow[], message = '', requestUrl?: string) {
  const webhook = configs.find(item => item.provider === 'webhook');
  const toss = configs.find(item => item.provider === 'toss_payments_v2');
  const nicepay = configs.find(item => item.provider === 'nicepay');
  const manual = configs.find(item => item.provider === 'manual');
  const tossSecret = toss?.environment === 'live' ? secrets.tossLive : secrets.tossTest;
  const nicepayLiveSelected = nicepay?.environment === 'live';
  const nicepaySecret = nicepayLiveSelected ? secrets.nicepayLive : secrets.nicepayTest;
  const nicepayClientId = nicepayLiveSelected ? secrets.nicepayLiveClientId : secrets.nicepayTestClientId;
  const tossConfigured = Boolean(toss?.public_client_key
    && new RegExp(`^${toss.environment === 'live' ? 'live' : 'test'}_(?:g?ck)_`).test(toss.public_client_key)
    && tossSecret);
  const nicepayConfigured = Boolean(nicepayClientId && nicepaySecret
    && validNicePayClientId(nicepay?.environment === 'live' ? 'live' : 'test', nicepayClientId));
  const manualConfigured = Boolean(settings.bankName && settings.bankAccount && settings.bankHolder);
  const webhookConfigured = Boolean(secrets.webhook);
  const tossWebhookUrl = requestUrl
    ? new URL('/_joripspace/payment-notify/api/payments/toss/webhook', requestUrl).toString()
    : '/_joripspace/payment-notify/api/payments/toss/webhook';
  const providers = [
    {
      key: 'toss_payments_v2',
      name: '토스페이먼츠 V2',
      mark: 'T',
      description: tAdmin('결제창 인증 후 서버에서 승인·취소합니다.'),
      enabled: Boolean(toss?.enabled),
      status: toss?.status,
      customerMethod: true,
      configured: tossConfigured,
      environment: toss?.environment === 'live' ? '운영 환경' : '테스트 환경',
      content: html`
        <dl class="payment-provider-facts">
          <div><dt>연결 상태</dt><dd>${toss?.status ?? tAdmin('미연결')}</dd></div>
          <div><dt>웹훅 등록 URL</dt><dd class="payment-webhook-value"><code>${tossWebhookUrl}</code><button class="button ghost small" type="button" data-copy=${tossWebhookUrl} data-copy-success="토스페이먼츠 웹훅 URL을 복사했습니다.">URL 복사</button><small>토스페이먼츠 개발자센터의 웹훅 설정에 등록하세요.</small></dd></div>
          <div><dt>Secret</dt><dd>${tossSecret ? tAdmin('등록됨') : toss?.environment === 'live' ? tAdmin('TOSS_PAYMENTS_LIVE_SECRET_KEY 필요') : tAdmin('TOSS_PAYMENTS_TEST_SECRET_KEY 필요')}</dd></div>
          <div><dt>최근 검증</dt><dd>${toss?.last_tested_at ? `${formatDate(toss.last_tested_at)} · ${toss.last_test_status ?? tAdmin('결과 확인')}` : tAdmin('검증 이력 없음')}</dd></div>
        </dl>
        <form method="post" action="/admin/shop/payments/toss/config">
          <div class="field-grid">
            <div class="field"><label>환경</label><select name="environment"><option value="test"${toss?.environment !== 'live' ? html` selected` : ''}>테스트</option><option value="live"${toss?.environment === 'live' ? html` selected` : ''}>운영</option></select></div>
            <div class="field"><label>Client Key</label><input name="clientKey" value="${toss?.public_client_key ?? ''}" maxlength="250" autocomplete="off" required/><small>공개 가능한 클라이언트 키입니다. Secret은 프로젝트 Secret에서 관리하세요.</small></div>
            <label class="payment-toggle"><input type="checkbox" role="switch" name="enabled" value="1"${toss?.enabled ? html` checked` : ''}/><span class="payment-toggle-track" aria-hidden="true"></span><span>고객이 선택할 결제수단으로 사용</span></label>
          </div>
          <div class="form-actions"><button class="button" type="submit">토스 설정 저장</button></div>
        </form>
      `,
    },
    {
      key: 'nicepay',
      name: '나이스페이',
      mark: 'N',
      description: tAdmin('카드 결제 승인 결과를 확인하고 승인 취소를 처리합니다.'),
      enabled: Boolean(nicepay?.enabled),
      status: nicepay?.status,
      customerMethod: true,
      configured: nicepayConfigured,
      environment: nicepay?.environment === 'live' ? '운영 환경' : '테스트 환경',
      content: html`
        <dl class="payment-provider-facts">
          <div><dt>Client ID</dt><dd>${nicepayClientId ?? nicepay?.public_client_key ?? tAdmin('미설정')}</dd></div>
          <div><dt>결제 수단</dt><dd>신용카드</dd></div>
          <div><dt>Secret Key</dt><dd>${nicepaySecret ? tAdmin('등록됨') : tAdmin('미등록')}</dd></div>
          <div><dt>서버 통보 웹훅</dt><dd>미구현</dd></div>
          <div><dt>브라우저 복귀 경로</dt><dd><code>/api/payments/nicepay/return</code><small>브라우저 복귀 경로이며 웹훅 주소가 아닙니다.</small></dd></div>
        </dl>
        <form method="post" action="/admin/shop/payments/nicepay/config">
          <div class="field-grid">
            <div class="field"><label>환경</label><select name="environment"><option value="test"${nicepay?.environment !== 'live' ? html` selected` : ''}>테스트</option><option value="live"${nicepay?.environment === 'live' ? html` selected` : ''}>운영</option></select></div>
            <div class="field"><label>테스트 Client ID</label><input name="testClientId" value="${secrets.nicepayTestClientId ?? ''}" maxlength="50" autocomplete="off" placeholder="S1_… 또는 S2_…"/><small>나이스페이 개발자센터의 테스트 Client ID입니다.</small></div>
            <div class="field"><label>테스트 Secret Key</label><input name="testSecretKey" type="password" maxlength="512" autocomplete="new-password" placeholder="${secrets.nicepayTest ? tAdmin('등록됨 · 새 값 입력 시 교체') : tAdmin('테스트 Secret Key 입력')}"/><small>저장 후 원문은 다시 표시되지 않습니다. 비워두면 기존 값이 유지됩니다.</small></div>
            <div class="field"><label>운영 Client ID</label><input name="liveClientId" value="${secrets.nicepayLiveClientId ?? ''}" maxlength="50" autocomplete="off" placeholder="R1_… 또는 R2_…"/><small>운영 전환 전 나이스페이 개발자센터에서 발급받으세요.</small></div>
            <div class="field"><label>운영 Secret Key</label><input name="liveSecretKey" type="password" maxlength="512" autocomplete="new-password" placeholder="${secrets.nicepayLive ? tAdmin('등록됨 · 새 값 입력 시 교체') : tAdmin('운영 Secret Key 입력')}"/><small>저장 후 원문은 다시 표시되지 않습니다. 비워두면 기존 값이 유지됩니다.</small></div>
            <label class="payment-toggle"><input type="checkbox" role="switch" name="enabled" value="1"${nicepay?.enabled ? html` checked` : ''}/><span class="payment-toggle-track" aria-hidden="true"></span><span>고객이 선택할 결제수단으로 사용</span></label>
          </div>
          <div class="form-actions"><button class="button" type="submit">나이스페이 설정 저장</button></div>
        </form>
        <p class="notice compact-notice">Secret Key는 암호화해 저장하며 결제 승인과 환불 처리에 서버만 사용합니다. 테스트와 운영 키를 각각 입력할 수 있습니다.</p>
      `,
    },
    {
      key: 'manual',
      name: '무통장입금',
      mark: '₩',
      description: tAdmin('입금 대기 주문을 받고 운영자가 입금 여부를 확인합니다.'),
      enabled: Boolean(manual?.enabled),
      status: manual?.status,
      customerMethod: true,
      configured: manualConfigured,
      environment: '계좌 입금',
      content: html`
        <dl class="payment-provider-facts">
          <div><dt>입금 확인</dt><dd>관리자 확인 후 결제 완료</dd></div>
          <div><dt>입금 기한</dt><dd>${String(settings.bankDepositHours)}시간</dd></div>
        </dl>
        <form method="post" action="/admin/shop/payments/manual/config">
          <div class="field-grid">
            <div class="field"><label>은행</label><input name="bankName" value="${settings.bankName}" maxlength="40" required/></div>
            <div class="field"><label>계좌번호</label><input name="bankAccount" value="${settings.bankAccount}" maxlength="80" required/></div>
            <div class="field"><label>예금주</label><input name="bankHolder" value="${settings.bankHolder}" maxlength="80" required/></div>
            <div class="field"><label>입금 기한(시간)</label><input name="depositHours" type="number" min="1" max="168" value="${String(settings.bankDepositHours)}" required/></div>
            <label class="payment-toggle"><input type="checkbox" role="switch" name="enabled" value="1"${manual?.enabled ? html` checked` : ''}/><span class="payment-toggle-track" aria-hidden="true"></span><span>고객이 선택할 결제수단으로 사용</span></label>
          </div>
          <div class="form-actions"><button class="button" type="submit">무통장입금 설정 저장</button></div>
        </form>
      `,
    },
    {
      key: 'webhook',
      name: 'Webhook 개발 연결',
      mark: '{}',
      description: tAdmin('실제 PG 계약 전 주문·결제 상태 흐름을 검증합니다.'),
      enabled: Boolean(webhook?.enabled),
      status: webhook?.status,
      customerMethod: false,
      configured: webhookConfigured,
      environment: webhook?.environment === 'live' ? '운영 환경' : '테스트 환경',
      content: html`
        <dl class="payment-provider-facts">
          <div><dt>연결 상태</dt><dd>${webhook?.status ?? tAdmin('미연결')}</dd></div>
          <div><dt>Webhook 주소</dt><dd><code>/api/payments/webhook</code></dd></div>
          <div><dt>Secret</dt><dd>${secrets.webhook ? tAdmin('PAYMENT_WEBHOOK_SECRET 등록됨') : tAdmin('PAYMENT_WEBHOOK_SECRET 필요')}</dd></div>
        </dl>
        <form method="post" action="/admin/shop/payments/webhook/config">
          <div class="field-grid">
            <div class="field"><label>환경</label><select name="environment"><option value="test"${webhook?.environment !== 'live' ? html` selected` : ''}>테스트</option><option value="live"${webhook?.environment === 'live' ? html` selected` : ''}>운영</option></select></div>
            <label class="payment-toggle"><input type="checkbox" role="switch" name="enabled" value="1"${webhook?.enabled ? html` checked` : ''}/><span class="payment-toggle-track" aria-hidden="true"></span><span>내부 개발 테스트 연결 사용</span></label>
          </div>
          <div class="form-actions"><button class="button" type="submit">개발 연결 설정 저장</button></div>
        </form>
        <p class="notice compact-notice">비밀값 원문은 이 화면에 표시하지 않습니다.</p>
      `,
    },
  ];
  const customerMethods = providers.filter((provider) => provider.customerMethod && provider.enabled && provider.configured && ['configured', 'verified'].includes(provider.status || ''));

  const eventProviderLabels: Record<string, string> = {
    toss_payments_v2: '토스페이먼츠',
    nicepay: '나이스페이',
    manual: '무통장입금',
    webhook: '개발 연결',
  };
  const eventStatusLabels: Record<string, string> = {
    received: '수신',
    processed: '처리 완료',
    rejected: '거절',
    duplicate: '중복',
  };

  return adminLayout(tAdmin('결제·PG'), html`
    <div class="admin-page payment-config-page">
      <div class="admin-page-heading">
        <div><h2>결제·PG</h2><p class="muted">결제 서비스 연결 정보를 관리하고 최근 처리 결과를 확인합니다.</p></div>
      </div>
      ${message ? html`<p class="notice compact-notice">${message}</p>` : ''}
      <section class="payment-current-method${customerMethods.length ? ' is-configured' : ' needs-setup'}" aria-label="고객 결제수단">
        <div class="payment-current-copy">
          <span>고객 결제수단</span>
          <strong>${customerMethods.length ? `${customerMethods.length}${tAdmin('개 사용 중')}` : tAdmin('사용 가능한 수단 없음')}</strong>
          <small>활성화하고 연결 정보가 준비된 수단은 결제 단계에서 고객이 직접 선택합니다.</small>
        </div>
        <span class="payment-current-state">${customerMethods.map((provider) => provider.name).join(' · ') || tAdmin('결제수단을 설정해 주세요')}</span>
      </section>
      <div class="payment-section-heading"><div><h3>결제 서비스</h3><p>토스 Secret은 프로젝트 Secret에서, NICEPAY Client ID와 Secret Key는 CMS에 암호화해 저장합니다. Secret 원문은 다시 표시되지 않습니다.</p></div></div>
      <div class="payment-provider-list" aria-label="결제 서비스 설정">
        ${providers.map(provider => html`
          <details class="panel payment-provider" data-payment-provider="${provider.key}">
            <summary class="payment-provider-summary">
              <span class="payment-provider-mark" aria-hidden="true">${provider.mark}</span>
              <span class="payment-provider-title"><strong>${tAdmin(provider.name)}</strong><small>${tAdmin(provider.description)}</small></span>
              <span class="payment-provider-meta"><small>${tAdmin(provider.environment)}</small><span class="${provider.configured ? 'is-configured' : 'needs-setup'}">${provider.configured ? tAdmin('연결 정보 완료') : tAdmin('연결 정보 필요')}</span><span class="${provider.enabled && ['configured', 'verified'].includes(provider.status || '') ? 'is-configured' : 'needs-setup'}">${provider.enabled ? provider.customerMethod ? ['configured', 'verified'].includes(provider.status || '') ? tAdmin('고객 선택 가능') : tAdmin('상태 확인 필요') : tAdmin('내부 테스트 활성화') : tAdmin('비활성')}</span></span>
            </summary>
            <div class="payment-provider-content">${provider.content}</div>
          </details>
        `)}
      </div>
      <section class="panel admin-list-panel payment-events">
        <div class="panel-heading"><div><h3>최근 결제 이벤트</h3><p>결제 처리 요청과 Webhook 수신 결과입니다.</p></div><span class="panel-count">${events.length}</span></div>
        ${events.length ? html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>시간</th><th>결제 서비스</th><th>이벤트</th><th>금액</th><th>상태</th><th>거절 사유</th></tr></thead><tbody>${events.map(event => html`<tr><td data-label="시간">${formatDate(event.created_at)}</td><td data-label="결제 서비스">${tAdmin(eventProviderLabels[event.provider] ?? event.provider)}</td><td data-label="이벤트">${event.event_type}</td><td data-label="금액">${won(event.amount)}</td><td data-label="상태">${tAdmin(eventStatusLabels[event.status] ?? event.status)}</td><td data-label="거절 사유">${event.rejection_reason ?? '-'}</td></tr>`)}</tbody></table></div>` : html`<div class="empty admin-empty"><strong>수신된 결제 이벤트가 없습니다.</strong><p>Secret을 등록하고 테스트 결제를 진행하면 처리 이력이 표시됩니다.</p></div>`}
      </section>
    </div>
  `, '/admin/shop/payments');
}
