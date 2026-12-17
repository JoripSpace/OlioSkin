# 조립화장품

화장품 쇼핑몰 템플릿입니다. 베스트 상품과 스킨케어 제품을 분류별로 소개하고 장바구니에서 주문을 받으세요.

미리보기: https://olio-skin.joripspace.run

## 구성

- 베스트 상품과 할인가 표시
- 분류별 전체 상품 목록
- 장바구니와 주문
- 브랜드 소개와 뉴스레터

홈페이지 내용과 게시판, 신청 양식은 JoripCMS 관리자(`/admin`)에서 수정합니다.

## 시작하기

```sh
npm ci
npm run verify
```

JoripSpace 템플릿 마켓에서 설치하면 프로젝트에 이 저장소의 코드와 `migrations/`가 함께 들어갑니다. 배포하기 전에 D1 마이그레이션을 적용하세요.

최초 관리자를 만들려면 프로젝트 Secret에 32~128자 영문·숫자·밑줄·하이픈으로 구성한 `ADMIN_SETUP_TOKEN`을 등록하고 `/admin/setup`에서 입력합니다. 첫 계정을 만든 뒤에는 Secret을 삭제해도 됩니다.

## 파일 구조

- `frontend/`: 공개 홈페이지 HTML·CSS·JS와 이미지
- `cms/`: 프로젝트 설정과 CMS 확장
- `src/`: JoripCMS 관리 코드 (템플릿 업데이트로 관리)
- `migrations/`: D1 스키마와 초기 콘텐츠
