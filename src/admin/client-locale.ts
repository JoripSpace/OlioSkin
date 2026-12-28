import { ADMIN_CLIENT_JS } from './client.ts';
import { adminClientTranslations } from './client-messages.ts';
import { tAdmin, translateAdminMarkup } from './locale.ts';

let englishClient: string | undefined;

export function localizedAdminClient(english: boolean) {
  if (!english) return ADMIN_CLIENT_JS;
  if (englishClient !== undefined) return englishClient;

  const edits = [];
  for (const [left, token, right, text, kind] of adminClientTranslations) {
    const localized = kind.endsWith('html')
      ? translateAdminMarkup(text, phrase => tAdmin(phrase, 'en'))
      : tAdmin(text, 'en');
    if (localized === text) continue;
    const anchor = left + token + right;
    const start = ADMIN_CLIENT_JS.indexOf(anchor);
    if (start < 0 || ADMIN_CLIENT_JS.indexOf(anchor, start + anchor.length) >= 0) continue;
    const offset = start + left.length;
    const value = kind.startsWith('string') ? JSON.stringify(localized)
      : token.slice(0, 1) + JSON.stringify(localized).slice(1, -1).replace(/[`\$]/g, '\\$&')
        + (kind.startsWith('tail') ? '`' : '${');
    edits.push({ offset, end: offset + token.length, value });
  }
  let code = ADMIN_CLIENT_JS;
  for (const { offset, end, value } of edits.sort((a, b) => b.offset - a.offset)) {
    code = code.slice(0, offset) + value + code.slice(end);
  }
  // Bulk and form controls are assembled from static fragments before any user data is loaded.
  const fragments = {
    "선택한 주문의 실제 입금 내역을 모두 확인한 경우에만 진행하세요.": "Continue only after confirming all selected payments.",
    "결제 전 주문을 취소하고 예약과 재고를 해제합니다.": "Unpaid orders will be cancelled and reservations and stock released.",
    "처리 중단. 새로고침 후 상태를 확인하세요. ": "Processing stopped. Refresh to check the status. ",
    "이용 기록을 남기고 예약을 완료합니다.": "Record attendance and complete the bookings.",
    "선택한 항목의 상태가 변경됩니다.": "The selected items will change status.",
    "새 제출 알림이 켜져 있습니다.": "New submission notifications are on.",
    "처리 내용을 저장했습니다.": "Changes saved.",
    "건 중 적용할 수 없는 ": " selected, ",
    "현재 페이지 전체 선택": "Select all on this page",
    "’ 작업을 적용할까요?": "”?",
    "처리된 항목이 없습니다": "No items processed",
    "제출 내역 모아 보기": "View submissions together",
    "답변을 등록했습니다.": "Reply posted.",
    "폼을 저장했습니다.": "Form saved.",
    "선택 항목만 보기": "Show selection",
    "건은 제외합니다.": " will be skipped.",
    "선택 항목 인쇄": "Print selection",
    "일괄 처리 결과": "Bulk action results",
    "전체 선택": "Select all",
    "선택 해제": "Deselect all",
    "번째 항목": " item",
    "일괄 동작": "Bulk actions",
    "일괄 적용": "Apply",
    "건 선택": " selected",
    "선택한 ": "Of ",
    "건에 ‘": " items. Apply “",
    "건 처리": " processed",
    "건 제외": " skipped",
    " 선택": " selected",
    "'건'": "' items'",
    "건)": " items)",
    "번째": " in sequence"
  };
  for (const [source, translated] of Object.entries(fragments)) code = code.replaceAll(source, translated);
  englishClient = code.replaceAll("'ko-KR'", "'en-US'").replaceAll('"ko-KR"', '"en-US"');
  return englishClient;
}
