import { registerDigitalPublicRoutes } from './digital.ts';
import { Hono, type Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { html, raw } from "hono/html";
import { richTextPlainText, sanitizeRichText } from "../posts/rich-text.ts";
import { hashOpaqueToken, isSameOrigin, randomHex, readUserSession } from "../../security.ts";
import { formatDate, layout } from "../../site.ts";
import type { AppEnv } from "../../types.ts";
import { captchaEnabled } from '../users/captcha-settings.ts';
import { accountCaptchaWidget, createAccountCaptcha, readCaptchaSettings, verifyAccountCaptcha } from '../users/captcha.ts';
import { processCommerceAccessOutbox } from "./entitlements.ts";
import { legacyOrderStatus, orderStatusLabels, orderTotals, paymentStatusLabel, returnRequestStatusLabels, type OrderStatus } from "./domain.ts";
import { decryptNicePayCredentials } from "./payment.ts";
import {
  confirmNicePayPayment,
  confirmTossPayment,
  createCheckout,
  expireReservations,
  listCheckoutPaymentMethods,
  processPaymentWebhook,
  processTossWebhook,
  verifyWebhookSignature,
  verifyWebhookTimestamp,
  type PaymentWebhook,
  type CheckoutPaymentMethod,
} from "./service.ts";
import { readShopSettings, type ShopSettings } from "./settings.ts";

type ProductRow = {
  id: string;
  sku: string | null;
  slug: string;
  name: string;
  description: string;
  price: number;
  compare_at_price: number | null;
  product_type: string;
  requires_shipping: number;
  seo_title: string;
  stock_quantity: number;
  reserved_quantity: number;
  image_key: string | null;
};
type VariantRow = {
  id: string;
  sku: string | null;
  option_values_json: string;
  price_adjustment: number;
  stock_quantity: number;
  reserved_quantity: number;
  status: string;
};
type CartRow = ProductRow & {
  product_id: string;
  variant_id: string | null;
  quantity: number;
};
type OrderRow = {
  id: string;
  order_number: string;
  workflow_status: OrderStatus;
  total_amount: number;
  created_at: number;
  item_count: number;
  first_product: string;
};
type OrderListRow = OrderRow & {
  provider: string;
  payment_status: string;
  refund_pending_amount: number;
  request_type: string | null;
  request_status: string | null;
};
type CustomerOrderRequest = {
  request_type: "cancel" | "return" | "exchange";
  status: string;
  reason_code: string;
  reason_detail: string;
  created_at: number;
};
type OrderItemRow = {
  product_name: string;
  variant_name: string | null;
  product_sku: string | null;
  quantity: number;
  unit_price: number;
};
const won = (value: number) =>
  `${new Intl.NumberFormat("ko-KR").format(value)}원`;
const utf8Prefix = (value: string, maxBytes: number) => {
  const encoder = new TextEncoder();
  let result = "";
  for (const character of value) {
    if (encoder.encode(result + character).length > maxBytes) break;
    result += character;
  }
  return result;
};

function shopShell(title: string, body: ReturnType<typeof html>) {
  return layout(
    title,
    html`<section class="section shop-section">
      <div class="container">${body}</div>
    </section>`,
    { active: "/shop" },
  );
}

function productListPage(items: ProductRow[]) {
  return shopShell(
    "상품",
    html`<div class="section-heading">
        <div>
          <p class="eyebrow">상품 안내</p>
          <h1>상품</h1>
        </div>
        <a class="button ghost small" href="/cart">장바구니</a>
      </div>
      ${items.length
        ? html`<div class="shop-grid">
            ${items.map(
              (item) =>
                html`<article class="panel product-card">
                  ${item.image_key
                    ? html`<a href=${`/shop/${item.slug}`}
                        ><img src=${`/media/${item.image_key}`} alt=""
                      /></a>`
                    : ""}
                  <div>
                    <h2><a href=${`/shop/${item.slug}`}>${item.name}</a></h2>
                    ${item.sku ? html`<small>${item.sku}</small>` : ""}
                    <p>${richTextPlainText(item.description)}</p>
                    ${item.compare_at_price
                      ? html`<small
                          >정상가 ${won(item.compare_at_price)}</small
                        >`
                      : ""}<strong>${won(item.price)}</strong
                    ><small
                      >${item.product_type === "physical"
                        ? "배송 상품"
                        : item.product_type === "digital"
                          ? "디지털 상품"
                          : "배송 없음"}
                      ·
                      ${item.stock_quantity - item.reserved_quantity > 0
                        ? "구매 가능"
                        : "품절"}</small
                    >
                  </div>
                </article>`,
            )}
          </div>`
        : html`<div class="panel empty">
            <strong>판매 중인 상품이 없습니다.</strong>
          </div>`}`,
  );
}

function productPage(
  item: ProductRow,
  signedIn: boolean,
  variants: VariantRow[] = [],
  message = "",
  alreadyInCart = false,
) {
  const available = variants.length
    ? Math.max(
        ...variants.map(
          (variant) => variant.stock_quantity - variant.reserved_quantity,
        ),
      )
    : item.stock_quantity - item.reserved_quantity;
  return shopShell(
    item.seo_title || item.name,
    html`<p class="account-links"><a href="/shop">상품 목록</a></p>
      <div class="product-detail">
        ${item.image_key
          ? html`<img src=${`/media/${item.image_key}`} alt="" />`
          : ""}
        <section class="panel">
          <h1>${item.name}</h1>
          ${item.sku ? html`<p class="muted">SKU ${item.sku}</p>` : ""}
          <div class="shop-product-description">${raw(sanitizeRichText(item.description))}</div>
          ${item.compare_at_price
            ? html`<small>정상가 ${won(item.compare_at_price)}</small>`
            : ""}<strong class="product-price">${won(item.price)}</strong>
          <p class="muted">
            ${item.product_type === "physical"
              ? "배송 상품"
              : item.product_type === "digital"
                ? "디지털 상품"
                : "배송 없음"}
          </p>
          ${message
            ? html`<p class="form-alert error">${message}</p>`
            : ""}${alreadyInCart
            ? html`<div class="shop-purchase-form"><p role="status">이미 장바구니에 담겨 있습니다. 장바구니로 이동하시겠습니까?</p><a class="button" href="/cart">장바구니로 이동</a></div>`
            : available > 0
            ? html`<form method="post" action="/cart/items">
                <input
                  type="hidden"
                  name="productId"
                  value=${item.id}
                />${variants.length
                  ? html`<div class="field">
                      <label for="variant">옵션</label
                      ><select id="variant" name="variantId" required>
                        <option value="">옵션을 선택하세요</option>
                        ${variants.map((variant) => {
                          const label = Object.values(
                              JSON.parse(variant.option_values_json) as Record<
                                string,
                                string
                              >,
                            ).join(" / "),
                            stock =
                              variant.stock_quantity -
                              variant.reserved_quantity;
                          return html`<option
                            value="${variant.id}${stock <= 0
                              ? html` disabled`
                              : ""}"
                          >
                            ${label}${variant.price_adjustment
                              ? ` · ${variant.price_adjustment > 0 ? "+" : ""}${won(variant.price_adjustment)}`
                              : ""}${stock <= 0 ? " · 품절" : ""}
                          </option>`;
                        })}
                      </select>
                    </div>`
                  : ""}
                <div class="field">
                  <label for="quantity">수량</label
                  ><input
                    id="quantity"
                    name="quantity"
                    type="number"
                    min="1"
                    max=${String(Math.min(99, available))}
                    value="1"
                    required
                  />
                </div>
                <button class="button" type="submit">
                  ${signedIn ? "장바구니에 담기" : "로그인 후 장바구니에 담기"}
                </button>
              </form>`
            : html`<p class="notice">현재 품절입니다.</p>`}
        </section>
      </div>`,
  );
}

function cartPage(items: CartRow[], settings: ShopSettings, paymentMethods: CheckoutPaymentMethod[], message = "", captchaSettings: Record<string,string> = {}) {
  const requiresShipping = items.some((item) => Boolean(item.requires_shipping));
  const totals = orderTotals(
    items.map((item) => ({
      productId: item.id,
      unitPrice: item.price,
      quantity: item.quantity,
    })),
    requiresShipping ? settings.shippingFee : 0,
    settings.freeShippingThreshold,
  );
  return shopShell(
    "장바구니",
    html`<section class="cart-page">
      <header class="cart-page-heading">
        <div><p class="eyebrow">수강 신청 및 주문</p><h1>장바구니</h1><p>주문 내용을 확인하고 결제 정보를 입력해 주세요.</p></div>
        ${items.length ? html`<form method="post" action="/cart/clear"><button class="button ghost small" type="submit">장바구니 비우기</button></form>` : ''}
      </header>
      ${message ? html`<p class="form-alert error">${message}</p>` : ''}
      ${items.length ? html`
        <ol class="cart-progress" aria-label="주문 단계"><li class="is-current"><span>1</span>주문 확인</li><li><span>2</span>주문자 정보</li><li><span>3</span>결제</li></ol>
        <div class="cart-checkout-grid">
          <div class="cart-left-column">
            <section class="panel cart-panel">
              <div class="cart-panel-heading"><div><span class="cart-step-number">01</span><h2>주문 상품</h2></div><span>${items.length}개 상품</span></div>
              <div class="cart-product-list">${items.map((item) => html`
                <article class="cart-product-row">
                  <div class="cart-product-icon" aria-hidden="true">${item.requires_shipping ? '📦' : '▶'}</div>
                  <div class="cart-product-info"><span class="cart-product-type">${item.requires_shipping ? '배송 상품' : item.product_type === 'course' ? '온라인 강의' : '디지털 상품'}</span><strong>${item.name}</strong>${item.sku ? html`<small>상품번호 ${item.sku}</small>` : ''}<span class="cart-product-price">${won(item.price)} <small>· 1개</small></span></div>
                  <div class="cart-product-actions"><form method="post" action="/cart/items/update"><input type="hidden" name="productId" value=${item.id} /><label for=${`cart-${item.id}`}>수량</label><div class="cart-quantity-control"><input id=${`cart-${item.id}`} name="quantity" type="number" min="1" max="99" value=${String(item.quantity)} required/><button class="button ghost small" type="submit">변경</button></div></form><form method="post" action="/cart/items/remove"><input type="hidden" name="productId" value=${item.id} /><button class="text-link" type="submit">삭제</button></form></div>
                  <strong class="cart-line-total">${won(item.price * item.quantity)}</strong>
                </article>` )}</div>
              <dl class="cart-totals"><div><dt>상품 금액</dt><dd>${won(totals.subtotal)}</dd></div><div><dt>배송비</dt><dd>${requiresShipping && totals.shipping ? won(totals.shipping) : requiresShipping ? '무료' : '배송 없음'}</dd></div><div class="cart-total-final"><dt>총 결제 금액</dt><dd>${won(totals.total)}</dd></div></dl>
              ${!requiresShipping ? html`<p class="cart-digital-note"><span aria-hidden="true">✓</span> 온라인 상품이라 배송지 입력 없이 주문할 수 있습니다.</p>` : ''}
            </section>
          </div>
          <form class="panel cart-form" method="post" action="/shop/checkout">
            <input type="hidden" name="idempotencyKey" value=${randomHex(16)} />
            <section class="cart-form-section"><div class="cart-panel-heading"><div><span class="cart-step-number">02</span><h2>주문자 정보</h2></div></div><p class="cart-section-hint">결제와 주문 안내에 사용할 정보를 입력해 주세요.</p><div class="field-grid"><div class="field"><label for="order-name">이름</label><input id="order-name" name="name" maxlength="80" autocomplete="name" required/></div><div class="field"><label for="order-phone">연락처</label><input id="order-phone" name="phone" maxlength="30" autocomplete="tel" inputmode="tel" required/></div></div></section>
            ${requiresShipping ? html`<section class="cart-form-section"><div class="cart-panel-heading"><div><span class="cart-step-number">배송</span><h2>배송지</h2></div></div><div class="field-grid"><div class="field"><label for="postal-code">우편번호</label><input id="postal-code" name="postalCode" maxlength="20" autocomplete="postal-code" required/></div><div class="field full"><label for="address">주소</label><input id="address" name="address" maxlength="250" autocomplete="street-address" required/></div><div class="field full"><label for="address-detail">상세주소 <span class="muted">선택</span></label><input id="address-detail" name="addressDetail" maxlength="250" autocomplete="address-line2"/></div></div></section>` : ''}
            <section class="cart-form-section"><div class="cart-panel-heading"><div><span class="cart-step-number">03</span><h2>결제수단</h2></div></div><p class="cart-section-hint">사용할 결제수단을 선택해 주세요.</p>${paymentMethods.length ? html`<div class="checkout-payment-methods">${paymentMethods.map((method) => html`<label class="checkout-payment-method"><input type="radio" name="paymentProvider" value=${method.provider} required/><span class="checkout-payment-radio" aria-hidden="true"></span><span><strong>${method.label}</strong><small>${method.description}</small></span></label>`)}</div>` : html`<div class="cart-no-payment-method"><strong>현재 선택할 수 있는 결제수단이 없습니다.</strong><p>잠시 후 다시 시도하거나 고객센터로 문의해 주세요.</p></div>`}</section>
            <details class="cart-evidence"><summary>현금영수증·세금계산서 신청 <span>선택 사항</span></summary><div class="field-grid"><div class="field"><label for="evidence-type">증빙 종류</label><select id="evidence-type" name="evidenceType"><option value="">신청 안 함</option><option value="cash_receipt">현금영수증</option><option value="tax_invoice">세금계산서</option></select></div><div class="field"><label for="evidence-id">휴대폰 또는 사업자번호</label><input id="evidence-id" name="evidenceIdentifier" maxlength="40" placeholder="숫자와 하이픈"/></div><div class="field full"><label for="evidence-email">수신 이메일</label><input id="evidence-email" name="evidenceEmail" type="email" maxlength="254"/></div></div></details>
            <p class="cart-terms-note">주문 요청 시 이용약관과 환불 정책에 동의한 것으로 처리됩니다.</p>
            ${paymentMethods.length ? accountCaptchaWidget(captchaSettings, 'order') : ''}
            <button class="button cart-submit" type="submit"${paymentMethods.length ? '' : ' disabled'}>${won(totals.total)} 주문 요청하기</button>
            <p class="cart-stock-note">주문 후 설정된 결제 기한 동안 재고가 예약됩니다.</p>
          </form>
        </div>` : html`<section class="panel cart-empty"><span class="cart-empty-icon" aria-hidden="true">🛒</span><h2>장바구니가 비어 있습니다</h2><p>관심 있는 강의를 담고 수강 신청을 이어가세요.</p><a class="button" href="/shop">강의 둘러보기</a></section>`}
    </section>`,
  );
}

function ordersPage(items: OrderListRow[]) {
  return shopShell(
    "주문 내역",
    html`<div class="section-heading">
        <div>
          <p class="eyebrow">구매 내역</p>
          <h1>주문 내역</h1><p class="account-links"><a href="/account/downloads">구매한 파일</a></p>
        </div>
        <a class="button ghost small" href="/shop">상품 보기</a>
      </div>
      ${items.length
        ? html`<div class="order-list">
            ${items.map(
              (item) =>
                html`<a
                  class="panel order-card"
                  href=${`/account/orders/${item.id}`}
                  ><div>
                    <strong>${item.order_number}</strong
                    ><span
                      >${item.first_product}${item.item_count > 1
                        ? ` 외 ${item.item_count - 1}건`
                        : ""}</span
                    ><small>${formatDate(item.created_at)}</small>
                  </div>
                  <div>
                    <span
                      class="publish-state ${[
                        "paid",
                        "preparing",
                        "shipped",
                        "completed",
                      ].includes(item.workflow_status)
                        ? "on"
                        : "off"}"
                      >${orderStatusLabels[item.workflow_status]}</span
                    ><small class="order-payment-state">${paymentStatusLabel(item.provider, item.payment_status, item.refund_pending_amount)}</small>
                    ${item.request_status
                      ? html`<small>${item.request_type === "cancel" ? "취소" : item.request_type === "return" ? "반품" : "교환"} · ${returnRequestStatusLabels[item.request_status] ?? "처리 상태 확인"}</small>`
                      : ""}<strong>${won(item.total_amount)}</strong>
                  </div></a
                >`,
            )}
          </div>`
        : html`<div class="panel empty">
            <strong>주문 내역이 없습니다.</strong>
          </div>`}`,
  );
}

function orderDetailPage(
  order: OrderRow & {
    subtotal_amount: number;
    shipping_amount: number;
    discount_amount: number;
    payment_status: string;
    provider: string;
    refund_pending_amount: number;
    reservation_expires_at: number | null;
    refunded_amount: number;
    carrier: string | null;
    tracking_number: string | null;
    evidence_type: string | null;
    evidence_status: string | null;
  },
  items: OrderItemRow[],
  settings: ShopSettings,
  notes: Array<{ body: string; created_at: number }>,
  request: CustomerOrderRequest | null,
  notice = "",
) {
  const bankPending =
    order.provider === "manual" && order.payment_status === "requested";
  const canRequestCancel = ["pending_payment", "paid", "preparing", "ready_to_ship"].includes(order.workflow_status)
    && (order.payment_status === "requested" || (order.payment_status === "paid" && order.refunded_amount + order.refund_pending_amount < order.total_amount));
  const canRequestReturn = ["shipped", "delivered", "completed"].includes(order.workflow_status)
    && order.payment_status === "paid"
    && order.refunded_amount + order.refund_pending_amount < order.total_amount;
  const requestActive = Boolean(request && !["completed", "rejected", "cancelled"].includes(request.status));
  const requestTypeLabel = request?.request_type === "cancel" ? "취소·환불"
    : request?.request_type === "return" ? "반품·환불"
      : request?.request_type === "exchange" ? "교환" : "요청";
  return shopShell(
    "주문 상세",
    html`<p class="account-links"><a href="/account/orders">주문 내역</a><a href="/account/downloads">구매한 파일</a></p>
      ${notice ? html`<p class="notice">${notice}</p>` : ""}
      ${bankPending
        ? html`<section class="panel">
            <div class="panel-heading"><h2>입금 안내</h2></div>
            <dl class="contact-list">
              <div>
                <dt>입금 계좌</dt>
                <dd>${settings.bankName} ${settings.bankAccount}</dd>
              </div>
              <div>
                <dt>예금주</dt>
                <dd>${settings.bankHolder}</dd>
              </div>
              <div>
                <dt>입금 금액</dt>
                <dd><strong>${won(order.total_amount)}</strong></dd>
              </div>
              <div>
                <dt>입금 기한</dt>
                <dd>
                  ${order.reservation_expires_at
                    ? formatDate(order.reservation_expires_at)
                    : "-"}
                </dd>
              </div>
            </dl>
            <p class="muted">
              관리자가 입금을 확인하면 결제 완료로 변경됩니다. 기한이 지나면
              주문과 재고 예약이 자동 취소됩니다.
            </p>
          </section>`
        : ""}
      <section class="panel order-detail">
        <div class="panel-heading">
          <div>
            <h1>${order.order_number}</h1>
            <p>${formatDate(order.created_at)}</p>
          </div>
          <span
            class="publish-state ${[
              "paid",
              "preparing",
              "shipped",
              "completed",
            ].includes(order.workflow_status)
              ? "on"
              : "off"}"
            >${orderStatusLabels[order.workflow_status]}</span
          >
        </div>
        <div class="order-item-list">
          ${items.map(
            (item) =>
              html`<div>
                <strong>${item.product_name}</strong>${item.variant_name
                  ? html`<small>${item.variant_name}</small>`
                  : ""}${item.product_sku
                  ? html`<small>${item.product_sku}</small>`
                  : ""}<span>${won(item.unit_price)} × ${item.quantity}</span>
              </div>`,
          )}
        </div>
        <dl class="contact-list">
          <div>
            <dt>상품 금액</dt>
            <dd>${won(order.subtotal_amount)}</dd>
          </div>
          <div>
            <dt>배송비</dt>
            <dd>
              ${order.shipping_amount ? won(order.shipping_amount) : "무료"}
            </dd>
          </div>
          ${order.discount_amount
            ? html`<div>
                <dt>할인</dt>
                <dd>-${won(order.discount_amount)}</dd>
              </div>`
            : ""}
          <div>
            <dt>결제 금액</dt>
            <dd><strong>${won(order.total_amount)}</strong></dd>
          </div>
          <div>
            <dt>결제 상태</dt>
            <dd>${paymentStatusLabel(order.provider, order.payment_status, order.refund_pending_amount)}</dd>
          </div>
          ${order.evidence_type
            ? html`<div>
                <dt>증빙 신청</dt>
                <dd>
                  ${order.evidence_type === "cash_receipt"
                    ? "현금영수증"
                    : "세금계산서"}
                  · ${order.evidence_status}
                </dd>
              </div>`
            : ""}${order.refunded_amount
            ? html`<div>
                <dt>환불 완료</dt>
                <dd>${won(order.refunded_amount)}</dd>
              </div>`
            : ""}${order.refund_pending_amount
            ? html`<div>
                <dt>환불 처리 중</dt>
                <dd>${won(order.refund_pending_amount)}</dd>
              </div>`
            : ""}${order.tracking_number
            ? html`<div>
                <dt>배송</dt>
                <dd>${order.carrier} ${order.tracking_number}</dd>
              </div>`
            : ""}
        </dl>
      </section>
      ${request
        ? html`<section class="panel order-request-panel">
            <div class="panel-heading"><h2>${requestTypeLabel} 신청</h2><span class="publish-state ${requestActive ? "off" : "on"}">${returnRequestStatusLabels[request.status] ?? "처리 상태 확인"}</span></div>
            <p>${request.reason_detail}</p>
            <small>${formatDate(request.created_at)}</small>
            ${request.request_type !== "cancel" && request.status === "completed"
              ? html`<p class="muted">반품 처리가 완료되었습니다. 환불은 관리자가 별도로 처리한 뒤 결제 상태에 표시됩니다.</p>`
              : ""}
          </section>`
        : ""}
      ${!requestActive && (canRequestCancel || canRequestReturn)
        ? html`<section class="panel order-request-panel">
            <div class="panel-heading"><h2>${canRequestCancel ? "주문 취소·환불 요청" : "반품·환불 요청"}</h2></div>
            <p class="muted">${canRequestCancel
              ? "요청을 접수하면 운영자가 확인합니다. 결제된 주문은 승인 후 실제 환불이 별도로 진행됩니다."
              : "반품 요청을 접수하면 운영자가 확인합니다. 반품 승인·검수 후 환불을 처리합니다."}</p>
            <form method="post" action=${`/account/orders/${order.id}/requests`}>
              <div class="field">
                <label for="order-request-reason">요청 사유</label>
                <select id="order-request-reason" name="reasonCode" required>
                  <option value="customer_change">고객 변심</option>
                  <option value="damaged">파손·불량</option>
                  <option value="wrong_item">오배송</option>
                  <option value="other">기타</option>
                </select>
              </div>
              <div class="field">
                <label for="order-request-detail">상세 내용</label>
                <textarea id="order-request-detail" name="reasonDetail" maxlength="1000" required></textarea>
              </div>
              <button class="button ghost" type="submit">${canRequestCancel ? "취소·환불 요청 접수" : "반품·환불 요청 접수"}</button>
            </form>
          </section>`
        : ""}
      ${notes.length
        ? html`<section class="panel">
            <div class="panel-heading"><h2>판매자 안내</h2></div>
            <div class="history-list">
              ${notes.map(
                (note) =>
                  html`<div>
                    <span>${note.body}</span
                    ><small>${formatDate(note.created_at)}</small>
                  </div>`,
              )}
            </div>
          </section>`
        : ""}`,
  );
}

type CartOwner = {
  userId: string | null;
  guestHash: string | null;
  actorId: string | null;
};

async function cartOwner(
  c: Context<AppEnv>,
  createGuest = false,
): Promise<CartOwner | null> {
  const actor = await readUserSession(c);
  if (actor) return { userId: actor.id, guestHash: null, actorId: actor.id };
  const settings = await readShopSettings(c.env.DB);
  if (!settings.guestCheckout) return null;
  let token = getCookie(c, "jorip_guest_cart") || "";
  if (!/^[a-f0-9]{64}$/.test(token)) {
    if (!createGuest) return null;
    token = randomHex(32);
    setCookie(c, "jorip_guest_cart", token, {
      httpOnly: true,
      sameSite: "Lax",
      secure: new URL(c.req.url).protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24 * 90,
    });
  }
  const guestHash = await hashOpaqueToken(token, c.env.SESSION_HASH_SALT);
  return { userId: null, guestHash, actorId: null };
}

function tossCheckoutPage(payment: {
  orderId: string;
  orderNumber: string;
  amount: number;
  orderName: string;
  clientKey: string;
}) {
  return shopShell(
    "결제",
    html`<p class="account-links"><a href="/cart">장바구니</a></p>
      <section
        class="panel account-form"
        id="toss-checkout"
        data-client-key=${payment.clientKey}
        data-order-id=${payment.orderNumber}
        data-order-key=${payment.orderId}
        data-amount=${String(payment.amount)}
        data-order-name=${payment.orderName}
      >
        <h1>결제</h1>
        <p class="muted">${payment.orderNumber} · ${won(payment.amount)}</p>
        <div id="payment-method"></div>
        <div id="agreement"></div>
        <p class="form-alert error" data-payment-error hidden></p>
        <button class="button" type="button" data-payment-submit disabled>
          ${won(payment.amount)} 결제하기
        </button>
      </section>
      <script src="https://js.tosspayments.com/v2/standard"></script>
      <script src="/assets/toss-checkout.js" defer></script>`,
  );
}

function nicePayCheckoutPage(payment: {
  environment: 'test' | 'live';
  orderNumber: string;
  amount: number;
  orderName: string;
  clientId: string;
  returnUrl: string;
  error?: string;
}) {
  const sdkUrl = payment.environment === 'live' ? 'https://pay.nicepay.co.kr/v1/js/' : 'https://sandbox-pay.nicepay.co.kr/v1/js/';
  return shopShell(
    "나이스페이 결제",
    html`<p class="account-links"><a href="/cart">장바구니</a></p>
      <section class="panel account-form">
        <h1>나이스페이 결제</h1>
        <p class="muted">${payment.orderNumber} · ${won(payment.amount)}</p>
        ${payment.error ? html`<p class="form-alert error">${payment.error}</p>` : ''}
        <div id="nicepay-checkout" data-client-id=${payment.clientId} data-order-id=${payment.orderNumber} data-amount=${String(payment.amount)} data-goods-name=${utf8Prefix(payment.orderName || 'English PT 상품', 40)} data-return-url=${payment.returnUrl}></div>
          <p class="form-alert error" id="nicepay-error" hidden></p>
          <button class="button" id="nicepay-submit" type="button">${won(payment.amount)} 결제하기</button>
      </section>
      <script src=${sdkUrl}></script>
      <script>
        (()=>{const root=document.querySelector('#nicepay-checkout'),button=document.querySelector('#nicepay-submit'),error=document.querySelector('#nicepay-error');
          const showError=(message)=>{error.textContent=message;error.hidden=false;button.disabled=false};
          button.addEventListener('click',()=>{if(!window.AUTHNICE||typeof window.AUTHNICE.requestPay!=='function'){showError('나이스페이 결제창을 불러오지 못했습니다.');return}button.disabled=true;try{window.AUTHNICE.requestPay({clientId:root.dataset.clientId,method:'card',orderId:root.dataset.orderId,amount:Number(root.dataset.amount),goodsName:root.dataset.goodsName,returnUrl:root.dataset.returnUrl,returnCharSet:'utf-8',fnError:(result)=>showError(result&&result.errorMsg?result.errorMsg:'결제를 시작하지 못했습니다.')})}catch{showError('결제를 시작하지 못했습니다.')}});
        })();
      </script>`,
  );
}

const TOSS_CHECKOUT_JS = `(()=>{const root=document.querySelector('#toss-checkout');if(!root)return;const button=root.querySelector('[data-payment-submit]'),error=root.querySelector('[data-payment-error]');const fail=(message)=>{error.textContent=message;error.hidden=false;button.disabled=true;};try{const amount=Number(root.dataset.amount),payments=TossPayments(root.dataset.clientKey),widgets=payments.widgets({customerKey:TossPayments.ANONYMOUS});widgets.setAmount({currency:'KRW',value:amount}).then(()=>Promise.all([widgets.renderPaymentMethods({selector:'#payment-method',variantKey:'DEFAULT'}),widgets.renderAgreement({selector:'#agreement',variantKey:'AGREEMENT'})])).then(()=>{button.disabled=false;button.addEventListener('click',async()=>{button.disabled=true;try{await widgets.requestPayment({orderId:root.dataset.orderId,orderName:root.dataset.orderName,successUrl:location.origin+'/shop/payments/toss/success',failUrl:location.origin+'/shop/payments/toss/fail'});}catch(reason){error.textContent=reason&&reason.message?reason.message:'결제창을 열지 못했습니다.';error.hidden=false;button.disabled=false;}});}).catch(reason=>fail(reason&&reason.message?reason.message:'결제 수단을 불러오지 못했습니다.'));}catch(reason){fail(reason&&reason.message?reason.message:'결제를 초기화하지 못했습니다.');}})();`;

async function cartItems(db: D1Database, owner: CartOwner) {
  const { results } = await db
    .prepare(
      `SELECT ci.id,p.id product_id,ci.variant_id,COALESCE(v.sku,p.sku) sku,p.slug,p.name||CASE WHEN v.id IS NULL THEN '' ELSE ' · '||(SELECT group_concat(value,' / ') FROM json_each(v.option_values_json)) END name,p.description,p.price+COALESCE(v.price_adjustment,0) price,CASE WHEN p.catalog_type IN ('vod','digital') THEN 1 ELSE p.stock_quantity END stock_quantity,CASE WHEN p.catalog_type IN ('vod','digital') THEN 0 ELSE p.reserved_quantity END reserved_quantity,p.product_type,p.requires_shipping,p.image_key,ci.quantity FROM carts c JOIN cart_items ci ON ci.cart_id=c.id JOIN product_catalog p ON p.id=ci.product_id LEFT JOIN product_variants v ON v.id=ci.variant_id WHERE (c.user_id=? OR c.guest_token_hash=?) ORDER BY ci.created_at`,
    )
    .bind(owner.userId, owner.guestHash)
    .all<CartRow>();
  return results;
}

function enabled(c: { get: (key: "enabledModuleIds") => ReadonlySet<string> }) {
  return c.get("enabledModuleIds").has("shop");
}

export function registerShopPublicRoutes(app: Hono<AppEnv>) {
  registerDigitalPublicRoutes(app);
  const shopGate = async (
    c: Parameters<typeof readUserSession>[0],
    next: () => Promise<void>,
  ) => {
    if (!enabled(c)) return c.notFound();
    await next();
  };
  app.use("/shop", shopGate);
  app.use("/shop/*", shopGate);
  app.use("/cart", shopGate);
  app.use("/cart/*", shopGate);
  app.use("/account/orders", shopGate);
  app.use("/account/orders/*", shopGate);
  app.use("/api/payments", shopGate);
  app.use("/api/payments/*", shopGate);
  app.get("/assets/toss-checkout.js", (c) => {
    c.header("Content-Type", "text/javascript; charset=utf-8");
    c.header("Cache-Control", "public, max-age=3600");
    return c.body(TOSS_CHECKOUT_JS);
  });
  app.get("/shop", async (c) => {
    await expireReservations(c.env.DB);
    const { results } = await c.env.DB.prepare(
      `SELECT id,sku,slug,name,description,price,compare_at_price,product_type,requires_shipping,seo_title,CASE WHEN catalog_type IN ('vod','digital') THEN 1 ELSE stock_quantity END stock_quantity,CASE WHEN catalog_type IN ('vod','digital') THEN 0 ELSE reserved_quantity END reserved_quantity,image_key FROM product_catalog WHERE status='active' ORDER BY created_at DESC`,
    ).all<ProductRow>();
    return c.html(productListPage(results));
  });
  app.get("/shop/payments/toss/success", async (c) => {
    const owner = await cartOwner(c, false);
    if (!owner) return c.redirect("/account/login");
    const paymentKey = String(c.req.query("paymentKey") || ""),
      orderNumber = String(c.req.query("orderId") || ""),
      amount = Number(c.req.query("amount"));
    const owned = await c.env.DB.prepare(
      `SELECT o.id FROM orders o LEFT JOIN guest_order_access g ON g.order_id=o.id AND g.expires_at>? WHERE o.order_number=? AND (o.user_id=? OR g.token_hash=?)`,
    )
      .bind(Date.now(), orderNumber, owner.userId, owner.guestHash)
      .first<{ id: string }>();
    if (!owned) return c.notFound();
    const result = await confirmTossPayment(c.env, {
      paymentKey,
      orderNumber,
      amount,
    });
    if (result.status === 200) {
      await processCommerceAccessOutbox(c.env);
      return c.redirect(`/account/orders/${owned.id}?payment=success`, 303);
    }
    return c.html(
      shopShell(
        "결제 확인 실패",
        html`<section class="panel empty">
          <strong>결제 결과를 확인하지 못했습니다.</strong>
          <p>
            주문번호 ${orderNumber} · 오류
            ${String((result.body as { error?: string }).error || "unknown")}
          </p>
          <p>
            <a class="button" href=${`/account/orders/${owned.id}`}
              >주문 확인</a
            >
          </p>
        </section>`,
      ),
      result.status as 400 | 404 | 409 | 422 | 500 | 502 | 503,
    );
  });
  app.get("/shop/payments/toss/fail", async (c) => {
    const owner = await cartOwner(c, false);
    if (!owner) return c.redirect("/account/login");
    const orderNumber = String(c.req.query("orderId") || ""),
      message = String(
        c.req.query("message") || "결제가 취소되었거나 실패했습니다.",
      ).slice(0, 300);
    const owned = await c.env.DB.prepare(
      `SELECT o.id FROM orders o LEFT JOIN guest_order_access g ON g.order_id=o.id AND g.expires_at>? WHERE o.order_number=? AND (o.user_id=? OR g.token_hash=?)`,
    )
      .bind(Date.now(), orderNumber, owner.userId, owner.guestHash)
      .first<{ id: string }>();
    if (!owned) return c.notFound();
    return c.html(
      shopShell(
        "결제 실패",
        html`<section class="panel empty">
          <strong>결제를 완료하지 못했습니다.</strong>
          <p>${message}</p>
          <p>
            <a class="button" href=${`/shop/payments/toss/${owned.id}`}
              >다시 결제</a
            >
          </p>
        </section>`,
      ),
    );
  });
  app.get("/shop/payments/toss/:orderId", async (c) => {
    const owner = await cartOwner(c, false);
    if (!owner) return c.redirect("/account/login");
    const row = await c.env.DB.prepare(
      `SELECT o.id,o.order_number,o.total_amount,o.workflow_status,p.status payment_status,pc.public_client_key,pc.enabled,(SELECT MIN(product_name) FROM order_items WHERE order_id=o.id) order_name FROM orders o JOIN payments p ON p.order_id=o.id JOIN shop_payment_provider_configs pc ON pc.provider=p.provider LEFT JOIN guest_order_access g ON g.order_id=o.id AND g.expires_at>? WHERE o.id=? AND p.provider='toss_payments_v2' AND (o.user_id=? OR g.token_hash=?)`,
    )
      .bind(Date.now(), c.req.param("orderId"), owner.userId, owner.guestHash)
      .first<{
        id: string;
        order_number: string;
        total_amount: number;
        workflow_status: string;
        payment_status: string;
        public_client_key: string | null;
        enabled: number;
        order_name: string;
      }>();
    if (!row) return c.notFound();
    if (row.payment_status === "paid")
      return c.redirect(`/account/orders/${row.id}`, 303);
    if (
      row.workflow_status !== "pending_payment" ||
      !row.enabled ||
      !row.public_client_key
    )
      return c.html(
        shopShell(
          "결제 불가",
          html`<section class="panel empty">
            <strong>현재 이 주문을 결제할 수 없습니다.</strong>
            <p><a href=${`/account/orders/${row.id}`}>주문 확인</a></p>
          </section>`,
        ),
        409,
      );
    return c.html(
      tossCheckoutPage({
        orderId: row.id,
        orderNumber: row.order_number,
        amount: row.total_amount,
        orderName: row.order_name,
        clientKey: row.public_client_key,
      }),
    );
  });
  app.get("/shop/payments/nicepay/:orderId", async (c) => {
    const owner = await cartOwner(c, false);
    if (!owner) return c.redirect("/account/login");
    const row = await c.env.DB.prepare(
      `SELECT o.id,o.order_number,o.total_amount,o.workflow_status,p.status payment_status,p.environment,pc.enabled,pc.credentials_cipher,(SELECT MIN(product_name) FROM order_items WHERE order_id=o.id) order_name FROM orders o JOIN payments p ON p.order_id=o.id JOIN shop_payment_provider_configs pc ON pc.provider=p.provider LEFT JOIN guest_order_access g ON g.order_id=o.id AND g.expires_at>? WHERE o.id=? AND p.provider='nicepay' AND (o.user_id=? OR g.token_hash=?)`,
    ).bind(Date.now(), c.req.param("orderId"), owner.userId, owner.guestHash).first<{
      id: string; order_number: string; total_amount: number; workflow_status: string; payment_status: string;
      environment: 'test' | 'live'; enabled: number; credentials_cipher: string | null; order_name: string;
    }>();
    if (!row) return c.notFound();
    if (row.payment_status === "paid") return c.redirect(`/account/orders/${row.id}`, 303);
    let clientId = '';
    try {
      const credentials = await decryptNicePayCredentials(row.credentials_cipher, c.env.DATA_ENCRYPTION_KEY);
      clientId = credentials[row.environment]?.clientId || '';
      if (!credentials[row.environment]?.secretKey) clientId = '';
    } catch { /* Missing or invalid encrypted keys keep checkout closed. */ }
    if (row.workflow_status !== "pending_payment" || !row.enabled || !clientId) {
      return c.html(shopShell("결제 불가", html`<section class="panel empty"><strong>현재 이 주문을 결제할 수 없습니다.</strong><p>관리자 결제·PG 화면에서 선택 환경의 NICEPAY Client ID와 Secret Key를 확인해 주세요.</p><p><a href=${`/account/orders/${row.id}`}>주문 확인</a></p></section>`), 409);
    }
    return c.html(nicePayCheckoutPage({
      environment: row.environment,
      orderNumber: row.order_number,
      amount: row.total_amount,
      orderName: row.order_name || 'English PT 상품',
      clientId,
      returnUrl: new URL('/api/payments/nicepay/return', c.req.url).toString(),
      ...(c.req.query('payment') === 'failed' ? { error: '결제를 완료하지 못했습니다. 결제 정보를 확인하고 다시 시도해 주세요.' } : {}),
    }));
  });
  app.post("/api/payments/nicepay/return", async (c) => {
    const body = await c.req.parseBody();
    const orderNumber = String(body.orderId || '');
    if (!orderNumber || orderNumber.length > 64) return c.notFound();
    const order = await c.env.DB.prepare(
      `SELECT o.id FROM orders o JOIN payments p ON p.order_id=o.id WHERE o.order_number=? AND p.provider='nicepay' ORDER BY p.created_at DESC LIMIT 1`,
    ).bind(orderNumber).first<{ id: string }>();
    if (!order) return c.notFound();
    if (String(body.authResultCode || '') !== '0000') return c.redirect(`/shop/payments/nicepay/${order.id}?payment=failed`, 303);
    const result = await confirmNicePayPayment(c.env, {
      authResultCode: String(body.authResultCode || ''), authToken: String(body.authToken || ''),
      clientId: String(body.clientId || ''), orderNumber, amount: String(body.amount || ''),
      transactionId: String(body.tid || ''), signature: String(body.signature || ''),
    });
    if (result.status === 200) {
      await processCommerceAccessOutbox(c.env);
      return c.redirect(`/account/orders/${order.id}?payment=success`, 303);
    }
    return c.redirect(`/shop/payments/nicepay/${order.id}?payment=failed`, 303);
  });
  app.get("/shop/:slug", async (c) => {
    const item = await c.env.DB.prepare(
      `SELECT id,sku,slug,name,description,price,compare_at_price,product_type,requires_shipping,seo_title,CASE WHEN catalog_type IN ('vod','digital') THEN 1 ELSE stock_quantity END stock_quantity,CASE WHEN catalog_type IN ('vod','digital') THEN 0 ELSE reserved_quantity END reserved_quantity,image_key FROM product_catalog WHERE slug=? AND status='active'`,
    )
      .bind(c.req.param("slug"))
      .first<ProductRow>();
    if (!item) return c.notFound();
    const [{ results }, actor, settings] = await Promise.all([
      c.env.DB.prepare(
        `SELECT id,sku,option_values_json,price_adjustment,stock_quantity,reserved_quantity,status FROM product_variants WHERE product_id=? AND status<>'archived' ORDER BY created_at`,
      )
        .bind(item.id)
        .all<VariantRow>(),
      readUserSession(c),
      readShopSettings(c.env.DB),
    ]);
    return c.html(
      productPage(item, Boolean(actor) || settings.guestCheckout, results),
    );
  });
  app.post("/cart/items", async (c) => {
    const owner = await cartOwner(c, true);
    if (!owner) return c.redirect("/account/login");
    const ownerColumn = owner.userId ? "user_id" : "guest_token_hash",
      ownerValue = owner.userId ?? owner.guestHash!;
    const body = await c.req.parseBody(),
      productId = String(body.productId || ""),
      variantId = String(body.variantId || ""),
      quantity = Number(body.quantity);
    const [product, variant, current] = await Promise.all([
      c.env.DB.prepare(
        `SELECT id,sku,slug,name,description,price,compare_at_price,product_type,catalog_type,requires_shipping,seo_title,CASE WHEN catalog_type IN ('vod','digital') THEN 1 ELSE stock_quantity END stock_quantity,CASE WHEN catalog_type IN ('vod','digital') THEN 0 ELSE reserved_quantity END reserved_quantity,image_key FROM product_catalog WHERE id=? AND status='active'`,
      )
        .bind(productId)
        .first<ProductRow & { catalog_type: string }>(),
      variantId
        ? c.env.DB.prepare(
            `SELECT id,sku,option_values_json,price_adjustment,stock_quantity,reserved_quantity,status FROM product_variants WHERE id=? AND product_id=? AND status='active'`,
          )
            .bind(variantId, productId)
            .first<VariantRow>()
        : Promise.resolve(null),
      c.env.DB.prepare(
        `SELECT ci.id,ci.quantity FROM cart_items ci JOIN carts c ON c.id=ci.cart_id WHERE (c.user_id=? OR c.guest_token_hash=?) AND ci.product_id=? AND COALESCE(ci.variant_id,'')=?`,
      )
        .bind(owner.userId, owner.guestHash, productId, variantId)
        .first<{ id: string; quantity: number }>(),
    ]);
    const { results: variants } = product
      ? await c.env.DB.prepare(
          `SELECT id,sku,option_values_json,price_adjustment,stock_quantity,reserved_quantity,status FROM product_variants WHERE product_id=? AND status<>'archived' ORDER BY created_at`,
        )
          .bind(productId)
          .all<VariantRow>()
      : { results: [] };
    if (
      product && current && quantity === 1 && !variantId && !variants.length &&
      (product.catalog_type === "vod" || product.catalog_type === "digital")
    ) return c.html(productPage(product, true, variants, "", true));
    const combined = (current?.quantity ?? 0) + quantity,
      available = product
        ? Math.min(
            product.stock_quantity - product.reserved_quantity,
            variant
              ? variant.stock_quantity - variant.reserved_quantity
              : Number.MAX_SAFE_INTEGER,
          )
        : 0;
    if (
      !product ||
      (variants.length && !variant) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      combined > 99 ||
      combined > available
    )
      return product
        ? c.html(
            productPage(
              product,
              true,
              variants,
              "옵션, 수량 또는 재고를 확인해 주세요.",
            ),
            409,
          )
        : c.notFound();
    const now = Date.now(),
      cartId = randomHex(16);
    const writes = [
      c.env.DB.prepare(
        `INSERT OR IGNORE INTO carts(id,user_id,guest_token_hash,created_at,updated_at) VALUES(?,?,?,?,?)`,
      ).bind(cartId, owner.userId, owner.guestHash, now, now),
      c.env.DB.prepare(
        `UPDATE carts SET updated_at=? WHERE ${ownerColumn}=?`,
      ).bind(now, ownerValue),
    ];
    writes.push(
      current
        ? c.env.DB.prepare(
            `UPDATE cart_items SET quantity=quantity+?,updated_at=? WHERE id=?`,
          ).bind(quantity, now, current.id)
        : c.env.DB.prepare(
            `INSERT INTO cart_items(id,cart_id,product_id,variant_id,quantity,created_at,updated_at) SELECT ?,id,?,?,?,?,? FROM carts WHERE ${ownerColumn}=?`,
          ).bind(
            randomHex(16),
            productId,
            variant?.id ?? null,
            quantity,
            now,
            now,
            ownerValue,
          ),
    );
    await c.env.DB.batch(writes);
    return c.redirect("/cart", 303);
  });
  app.get("/cart", async (c) => {
    const owner = await cartOwner(c, true);
    if (!owner) return c.redirect("/account/login");
    const error = c.req.query("error");
    const message =
      error === "stock" ? "판매 상태와 재고 수량을 확인해 주세요." : "";
    return c.html(
      cartPage(
        await cartItems(c.env.DB, owner),
        await readShopSettings(c.env.DB),
        await listCheckoutPaymentMethods(c.env),
        message,
        await readCaptchaSettings(c.env.DB),
      ),
    );
  });
  app.post("/cart/items/update", async (c) => {
    const owner = await cartOwner(c, false);
    if (!owner) return c.redirect("/account/login");
    const body = await c.req.parseBody(),
      cartItemId = String(body.productId || ""),
      quantity = Number(body.quantity);
    if (
      !/^[a-f0-9]{32}$/.test(cartItemId) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 99
    )
      return c.redirect("/cart?error=stock", 303);
    const product = await c.env.DB.prepare(
      `SELECT CASE WHEN p.catalog_type IN ('vod','digital') THEN 1 ELSE p.stock_quantity END stock_quantity,CASE WHEN p.catalog_type IN ('vod','digital') THEN 0 ELSE p.reserved_quantity END reserved_quantity,p.status,v.stock_quantity variant_stock,v.reserved_quantity variant_reserved,v.status variant_status FROM cart_items ci JOIN carts c ON c.id=ci.cart_id JOIN product_catalog p ON p.id=ci.product_id LEFT JOIN product_variants v ON v.id=ci.variant_id WHERE ci.id=? AND (c.user_id=? OR c.guest_token_hash=?)`,
    )
      .bind(cartItemId, owner.userId, owner.guestHash)
      .first<{
        stock_quantity: number;
        reserved_quantity: number;
        status: string;
        variant_stock: number | null;
        variant_reserved: number | null;
        variant_status: string | null;
      }>();
    if (
      !product ||
      product.status !== "active" ||
      quantity > product.stock_quantity - product.reserved_quantity ||
      (product.variant_stock !== null &&
        (product.variant_status !== "active" ||
          quantity >
            product.variant_stock - Number(product.variant_reserved || 0)))
    )
      return c.redirect("/cart?error=stock", 303);
    await c.env.DB.prepare(
      `UPDATE cart_items SET quantity=?,updated_at=? WHERE id=? AND cart_id=(SELECT id FROM carts WHERE user_id=? OR guest_token_hash=?)`,
    )
      .bind(quantity, Date.now(), cartItemId, owner.userId, owner.guestHash)
      .run();
    return c.redirect("/cart", 303);
  });
  app.post("/cart/items/remove", async (c) => {
    const owner = await cartOwner(c, false);
    if (!owner) return c.redirect("/account/login");
    const body = await c.req.parseBody();
    await c.env.DB.prepare(
      `DELETE FROM cart_items WHERE id=? AND cart_id=(SELECT id FROM carts WHERE user_id=? OR guest_token_hash=?)`,
    )
      .bind(String(body.productId || ""), owner.userId, owner.guestHash)
      .run();
    return c.redirect("/cart", 303);
  });
  app.post("/cart/clear", async (c) => {
    const owner = await cartOwner(c, false);
    if (!owner) return c.redirect("/account/login");
    await c.env.DB.prepare(
      `DELETE FROM cart_items WHERE cart_id=(SELECT id FROM carts WHERE user_id=? OR guest_token_hash=?)`,
    )
      .bind(owner.userId, owner.guestHash)
      .run();
    return c.redirect("/cart", 303);
  });
  app.post("/shop/checkout", async (c) => {
    const owner = await cartOwner(c, false);
    if (!owner) return c.redirect("/account/login");
    const items = await cartItems(c.env.DB, owner);
    const settings = await readShopSettings(c.env.DB);
    if (!items.length)
      return c.html(cartPage([], settings, await listCheckoutPaymentMethods(c.env), "장바구니가 비어 있습니다."), 409);
    const body = await c.req.parseBody();
    const captchaSettings = await readCaptchaSettings(c.env.DB);
    if (captchaEnabled(captchaSettings, 'order')) {
      const captcha = await createAccountCaptcha(c.env, captchaSettings, 'order');
      const error = !captcha ? '현재 주문 확인을 진행할 수 없습니다.' : !(await verifyAccountCaptcha(c, captcha, body.altcha)) ? '자동 주문 방지 확인을 완료해 주세요.' : '';
      if (error) return c.html(cartPage(items, settings, await listCheckoutPaymentMethods(c.env), error, captchaSettings), captcha ? 400 : 503);
    }
    const result = await createCheckout(
      c.env,
      owner.userId,
      {
        items: items.map((item) => ({
          productId: item.product_id,
          ...(item.variant_id ? { variantId: item.variant_id } : {}),
          quantity: item.quantity,
        })),
        customer: {
          name: String(body.name || ""),
          phone: String(body.phone || ""),
          postalCode: String(body.postalCode || ""),
          address: String(body.address || ""),
          addressDetail: String(body.addressDetail || ""),
        },
        paymentProvider: String(body.paymentProvider || '') as CheckoutPaymentMethod['provider'],
        evidence: {
          type: String(body.evidenceType || ""),
          identifier: String(body.evidenceIdentifier || ""),
          email: String(body.evidenceEmail || ""),
        },
      },
      String(body.idempotencyKey || ""),
      owner.guestHash ?? undefined,
    );
    if (result.status === 201) {
      const payment = result.body as { orderId: string; checkoutUrl?: string },
        orderId = String(payment.orderId),
        now = Date.now(),
        statements = [
          c.env.DB.prepare(
            `DELETE FROM cart_items WHERE cart_id=(SELECT id FROM carts WHERE user_id=? OR guest_token_hash=?)`,
          ).bind(owner.userId, owner.guestHash),
        ];
      if (owner.guestHash)
        statements.push(
          c.env.DB.prepare(
            `INSERT INTO guest_order_access(order_id,token_hash,expires_at,created_at) VALUES(?,?,?,?)
             ON CONFLICT(order_id) DO NOTHING`,
          ).bind(orderId, owner.guestHash, now + 90 * 24 * 60 * 60_000, now),
        );
      await c.env.DB.batch(statements);
      return c.redirect(
        payment.checkoutUrl || `/account/orders/${orderId}`,
        303,
      );
    }
    return c.html(
      cartPage(
        items,
        settings,
        await listCheckoutPaymentMethods(c.env),
        String(
          (result.body as { message?: string }).message ||
            "주문을 생성하지 못했습니다.",
        ),
        captchaSettings,
      ),
      result.status as 400 | 409,
    );
  });
  app.get("/account/orders", async (c) => {
    const owner = await cartOwner(c, false);
    if (!owner) return c.redirect("/account/login");
    await expireReservations(c.env.DB);
    const { results } = await c.env.DB.prepare(
      `SELECT o.id,o.order_number,o.workflow_status,o.total_amount,o.created_at,COUNT(i.id) item_count,MIN(i.product_name) first_product,
        (SELECT p.provider FROM payments p WHERE p.order_id=o.id ORDER BY p.created_at DESC LIMIT 1) provider,
        (SELECT p.status FROM payments p WHERE p.order_id=o.id ORDER BY p.created_at DESC LIMIT 1) payment_status,
        (SELECT p.refund_pending_amount FROM payments p WHERE p.order_id=o.id ORDER BY p.created_at DESC LIMIT 1) refund_pending_amount,
        (SELECT r.request_type FROM return_requests r WHERE r.order_id=o.id ORDER BY r.created_at DESC LIMIT 1) request_type,
        (SELECT r.status FROM return_requests r WHERE r.order_id=o.id ORDER BY r.created_at DESC LIMIT 1) request_status
       FROM orders o JOIN order_items i ON i.order_id=o.id LEFT JOIN guest_order_access g ON g.order_id=o.id AND g.expires_at=? WHERE o.user_id=? OR g.token_hash=? GROUP BY o.id ORDER BY o.created_at DESC`,
    )
      .bind(Date.now(), owner.userId, owner.guestHash)
      .all<OrderListRow>();
    return c.html(ordersPage(results));
  });
  app.post("/account/orders/:id/requests", async (c) => {
    if (!isSameOrigin(c)) return c.text("요청 출처를 확인할 수 없습니다.", 403);
    const owner = await cartOwner(c, false);
    if (!owner) return c.redirect("/account/login", 303);
    const orderId = c.req.param("id");
    if (!/^[a-f0-9]{32}$/.test(orderId)) return c.notFound();
    const body = await c.req.parseBody();
    const reasonCode = String(body.reasonCode || "");
    const reasonDetail = String(body.reasonDetail || "").trim();
    if (!['customer_change', 'damaged', 'wrong_item', 'other'].includes(reasonCode)
      || reasonDetail.length < 2 || reasonDetail.length > 1000) {
      return c.text("요청 사유를 확인해 주세요.", 400);
    }
    const order = await c.env.DB.prepare(
      `SELECT o.workflow_status,p.status payment_status,p.amount,p.refunded_amount,p.refund_pending_amount
       FROM orders o JOIN payments p ON p.order_id=o.id
       WHERE o.id=? AND (o.user_id=? OR EXISTS(
         SELECT 1 FROM guest_order_access g WHERE g.order_id=o.id AND g.token_hash=? AND g.expires_at>?
       )) ORDER BY p.created_at DESC LIMIT 1`,
    ).bind(orderId, owner.userId, owner.guestHash, Date.now()).first<{
      workflow_status: OrderStatus;
      payment_status: string;
      amount: number;
      refunded_amount: number;
      refund_pending_amount: number;
    }>();
    if (!order) return c.notFound();
    const hasRefundableBalance = order.amount - order.refunded_amount - order.refund_pending_amount > 0;
    const cancelEligible = ['pending_payment', 'paid', 'preparing', 'ready_to_ship'].includes(order.workflow_status)
      && ((order.workflow_status === 'pending_payment' && order.payment_status === 'requested')
        || (order.payment_status === 'paid' && hasRefundableBalance));
    const returnEligible = ['shipped', 'delivered', 'completed'].includes(order.workflow_status)
      && order.payment_status === 'paid' && hasRefundableBalance;
    if (!cancelEligible && !returnEligible) return c.text("현재 주문 상태에서는 요청할 수 없습니다.", 409);
    const requestType: 'cancel' | 'return' = cancelEligible ? 'cancel' : 'return';
    const nextStatus: OrderStatus = requestType === 'cancel' ? 'cancel_requested' : 'return_requested';
    const { results: items } = await c.env.DB.prepare(
      `SELECT id,quantity FROM order_items WHERE order_id=? ORDER BY rowid`,
    ).bind(orderId).all<{ id: string; quantity: number }>();
    if (!items.length) return c.text("주문 품목을 찾을 수 없습니다.", 409);
    const id = randomHex(16);
    const now = Date.now();
    const inserted = await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO return_requests(id,order_id,request_type,status,reason_code,reason_detail,return_shipping_fee,requested_by,created_at,updated_at)
         SELECT ?,o.id,?,'requested',?,?,0,?,?,? FROM orders o
         WHERE o.id=? AND o.workflow_status=? AND (o.user_id=? OR EXISTS(
           SELECT 1 FROM guest_order_access g WHERE g.order_id=o.id AND g.token_hash=? AND g.expires_at>?
         )) AND NOT EXISTS(
           SELECT 1 FROM return_requests r WHERE r.order_id=o.id AND r.status NOT IN ('completed','rejected','cancelled')
         ) AND EXISTS(
           SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status=? AND (p.status='requested' OR p.amount>p.refunded_amount+p.refund_pending_amount)
         )`,
      ).bind(id, requestType, reasonCode, reasonDetail, owner.actorId ?? `guest:${owner.guestHash}`, now, now, orderId, order.workflow_status, owner.userId, owner.guestHash, now, order.payment_status),
      ...items.map((item) => c.env.DB.prepare(
        `INSERT INTO return_request_items(id,return_request_id,order_item_id,quantity,restock)
         SELECT ?,?,?,?,0 WHERE EXISTS(SELECT 1 FROM return_requests WHERE id=?)`,
      ).bind(randomHex(16), id, item.id, item.quantity, id)),
      c.env.DB.prepare(
        `UPDATE orders SET status=?,workflow_status=?,updated_at=? WHERE id=? AND workflow_status=? AND EXISTS(SELECT 1 FROM return_requests WHERE id=?)`,
      ).bind(legacyOrderStatus(nextStatus), nextStatus, now, orderId, order.workflow_status, id),
      c.env.DB.prepare(
        `INSERT INTO order_status_history(id,order_id,previous_status,next_status,reason,actor_type,actor_id,created_at)
         SELECT ?,o.id,o.workflow_status,?,?, 'user',?,? FROM orders o
         WHERE o.id=? AND o.workflow_status=? AND EXISTS(SELECT 1 FROM return_requests WHERE id=?)`,
      ).bind(randomHex(16), nextStatus, `customer_${requestType}:${reasonCode}`, owner.actorId, now, orderId, order.workflow_status, id),
    ]);
    if (!inserted[0]?.meta?.changes) return c.text("이미 처리 중인 요청이 있거나 주문 상태가 변경되었습니다.", 409);
    return c.redirect(`/account/orders/${orderId}?request=received`, 303);
  });
  app.get("/account/orders/:id", async (c) => {
    const owner = await cartOwner(c, false);
    if (!owner) return c.redirect("/account/login");
    const [order, itemResult, settings, noteResult, request] = await Promise.all([
      c.env.DB.prepare(
        `SELECT o.id,o.order_number,o.workflow_status,o.subtotal_amount,o.shipping_amount,o.discount_amount,o.total_amount,o.created_at,o.reservation_expires_at,COUNT(i.id) item_count,MIN(i.product_name) first_product,p.provider,p.status payment_status,p.refunded_amount,p.refund_pending_amount,s.carrier,s.tracking_number,e.request_type evidence_type,e.status evidence_status FROM orders o JOIN order_items i ON i.order_id=o.id JOIN payments p ON p.order_id=o.id LEFT JOIN shipments s ON s.order_id=o.id LEFT JOIN order_evidence_requests e ON e.order_id=o.id LEFT JOIN guest_order_access g ON g.order_id=o.id AND g.expires_at>? WHERE o.id=? AND (o.user_id=? OR g.token_hash=?) GROUP BY o.id`,
      )
        .bind(Date.now(), c.req.param("id"), owner.userId, owner.guestHash)
        .first<
          OrderRow & {
            subtotal_amount: number;
            shipping_amount: number;
            discount_amount: number;
            payment_status: string;
            provider: string;
            reservation_expires_at: number | null;
            refunded_amount: number;
            refund_pending_amount: number;
            carrier: string | null;
            tracking_number: string | null;
            evidence_type: string | null;
            evidence_status: string | null;
          }
        >(),
      c.env.DB.prepare(
        `SELECT product_name,variant_name,product_sku,quantity,unit_price FROM order_items WHERE order_id=? ORDER BY rowid`,
      )
        .bind(c.req.param("id"))
        .all<OrderItemRow>(),
      readShopSettings(c.env.DB),
      c.env.DB.prepare(
        `SELECT body,created_at FROM order_notes WHERE order_id=? AND visibility='customer' ORDER BY created_at DESC`,
      )
        .bind(c.req.param("id"))
        .all<{ body: string; created_at: number }>(),
      c.env.DB.prepare(
        `SELECT request_type,status,reason_code,reason_detail,created_at FROM return_requests WHERE order_id=? ORDER BY created_at DESC LIMIT 1`,
      ).bind(c.req.param("id")).first<CustomerOrderRequest>(),
    ]);
    const requestNotice = c.req.query("request") === "received"
      ? "요청을 접수했습니다. 처리 상태는 이 주문 화면에서 확인할 수 있습니다."
      : "";
    return order
      ? c.html(
          orderDetailPage(
            order,
            itemResult.results,
            settings,
            noteResult.results,
            request,
            requestNotice,
          ),
        )
      : c.notFound();
  });
  app.post("/api/payments/webhook", async (c) => {
    const raw = await c.req.text();
    if (!verifyWebhookTimestamp(c.req.header("X-Payment-Timestamp") || ""))
      return c.json({ error: "invalid_timestamp" }, 401);
    if (
      !(await verifyWebhookSignature(
        raw,
        c.req.header("X-Payment-Signature") || "",
        c.env.PAYMENT_WEBHOOK_SECRET || "",
      ))
    )
      return c.json({ error: "invalid_signature" }, 401);
    let event: PaymentWebhook;
    try {
      event = JSON.parse(raw) as PaymentWebhook;
    } catch {
      return c.json({ error: "invalid_json" }, 400);
    }
    const result = await processPaymentWebhook(c.env, event, raw);
    if (result.status === 200) await processCommerceAccessOutbox(c.env);
    return c.json(result.body, result.status as 200 | 400 | 422);
  });
  app.post("/api/payments/toss/webhook", async (c) => {
    const raw = await c.req.text(),
      transmissionId =
        c.req.header("tosspayments-webhook-transmission-id") || "";
    const result = await processTossWebhook(c.env, transmissionId, raw);
    if (result.status === 200) await processCommerceAccessOutbox(c.env);
    return c.json(result.body, result.status as 200 | 400 | 404 | 502 | 503);
  });
}
