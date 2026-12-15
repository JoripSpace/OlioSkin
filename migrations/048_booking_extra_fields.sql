-- 예약 상품 상세 페이지에 관리자가 선택적으로 추가하는 커스텀 정보 항목(라벨·값 JSON 배열). 기본값은 빈 배열.
ALTER TABLE product_booking_details ADD COLUMN extra_fields_json TEXT NOT NULL DEFAULT '[]';
