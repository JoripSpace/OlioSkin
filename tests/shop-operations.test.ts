import assert from "node:assert/strict";
import test from "node:test";
import { hasPermission } from "../src/admin/permissions.ts";
import { productEditorPage } from "../src/modules/shop/admin.ts";
import {
  paymentsPage,
  returnsPage,
  shopDashboardPage,
  shopSettingsPage,
  taxesPage,
} from "../src/modules/shop/operations.ts";
import { shopSettingsFromRows } from "../src/modules/shop/settings.ts";

test("결제 설정 화면은 외부 Secret 원문은 렌더링하지 않고 NICEPAY Secret만 관리자 입력으로 받는다", () => {
  const page = String(
    paymentsPage(
      shopSettingsFromRows({ shop_payment_provider: "webhook" }),
      { webhook: true, tossTest: false, tossLive: false },
      [
        {
          provider: "webhook",
          environment: "test",
          status: "configured",
          enabled: 1,
          public_client_key: null,
          last_tested_at: null,
          last_test_status: null,
          last_error_code: null,
          last_webhook_at: null,
        },
      ],
      [],
    ),
  );
  assert.match(page, /PAYMENT_WEBHOOK_SECRET 등록됨/);
  assert.match(page, /토스페이먼츠 V2/);
  assert.match(page, /name="testSecretKey" type="password"/);
  assert.match(page, /name="liveSecretKey" type="password"/);
  assert.doesNotMatch(page, /NICEPAY_TEST_MERCHANT_KEY|NICEPAY_LIVE_MERCHANT_KEY/);
  assert.doesNotMatch(page, /name="secret"/);
});

test("쇼핑 대시보드는 샘플 수치 대신 전달된 실제 집계만 표시한다", () => {
  const page = String(
    shopDashboardPage(
      {
        todayOrders: 0,
        todaySales: 0,
        pendingPayments: 0,
        preparing: 0,
        refundRequests: 0,
        lowStock: 0,
        failedPayments: 0,
        rejectedWebhooks: 0,
      },
      shopSettingsFromRows({}),
      false,
    ),
  );
  assert.match(page, /운영 준비/);
  assert.match(page, /dashboard-priority/);
  assert.match(page, /dashboard-status-stats/);
  assert.match(page, /admin-dashboard-grid/);
  assert.doesNotMatch(page, /shop-dashboard-metrics|shop-dashboard-grid/);
  assert.match(page, /고객 결제수단 1개 이상 활성화/);
  assert.doesNotMatch(page, /1,234|샘플/);
});

test("쇼핑몰 설정 입력값은 다음 속성을 값으로 삼키지 않는다", () => {
  const page = String(shopSettingsPage(shopSettingsFromRows({})));
  assert.match(page, /name="storeName" value="" maxlength="100"/);
  assert.match(page, /name="shippingFee"[^>]*value="0"[^>]*required/);
  assert.doesNotMatch(page, /value="[^\"]*maxlength=/);
});

test("개인 주문정보와 고위험 쇼핑 작업 권한을 일반 조회 역할과 분리한다", () => {
  assert.equal(hasPermission("viewer", "customer_data.read"), false);
  assert.equal(hasPermission("commerce", "customer_data.read"), true);
  assert.equal(hasPermission("commerce", "payments.refund"), true);
  assert.equal(hasPermission("commerce", "shop.settings.manage"), true);
  assert.equal(hasPermission("commerce", "returns.manage"), true);
});

test("반품 화면은 품목·수량 선택과 완료 시 재입고를 제공한다", () => {
  const page = String(
    returnsPage(
      [
        {
          id: "a".repeat(32),
          order_number: "ORD-1",
          workflow_status: "delivered",
        },
      ],
      [
        {
          id: "b".repeat(32),
          order_id: "a".repeat(32),
          order_number: "ORD-1",
          product_name: "상품",
          variant_name: "검정",
          quantity: 2,
        },
      ],
      [
        {
          id: "c".repeat(32),
          order_id: "a".repeat(32),
          order_number: "ORD-1",
          request_type: "return",
          status: "received",
          reason_code: "damaged",
          reason_detail: "파손",
          return_shipping_fee: 0,
          item_summary: "상품 (검정) × 1",
          created_at: 1,
        },
      ],
    ),
  );
  assert.match(page, /대상 품목/);
  assert.match(page, /상품 \(검정\) × 1/);
  assert.match(page, /완료 시 재입고/);
});

test("세금 화면은 암호화 해제된 증빙 신청의 발행 상태를 처리한다", () => {
  const page = String(
    taxesPage(
      shopSettingsFromRows({}),
      [],
      [
        {
          id: "a",
          order_id: "b",
          order_number: "ORD-1",
          request_type: "cash_receipt",
          status: "requested",
          identifier: "010-1234-5678",
          email: "",
          issued_reference: null,
          created_at: 1,
        },
      ],
    ),
  );
  assert.match(page, /현금영수증/);
  assert.match(page, /010-1234-5678/);
  assert.match(page, /발행 완료/);
});

test("상품 편집 화면은 기본 카테고리 없이 운영자가 만든 분류만 선택한다", () => {
  const page = String(
    productEditorPage(
      undefined,
      [
        {
          id: "a".repeat(32),
          name: "의류",
          slug: "clothing",
          description: "",
          enabled: 1,
          sort_order: 0,
        },
      ],
      ["a".repeat(32)],
    ),
  );
  assert.match(page, /카테고리 관리/);
  assert.match(page, /의류/);
  assert.doesNotMatch(page, /미분류|기본 카테고리/);
});
