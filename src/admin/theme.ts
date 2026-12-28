// shadcn/ui (New York) 스타일 디자인 시스템 — 무채색 Zinc + 순수 블랙 Primary + 36px 날렵한 밀도 + Box-in-Box 제거.
// CMS 기본 구조와 data-* 동작 계약은 그대로 유지한다.
export const CMS_THEME = String.raw`
.admin-body{
  --admin-canvas:#ffffff;
  --admin-surface:#ffffff;
  --admin-ink:#09090b;
  --admin-muted:#71717a;
  --admin-faint:#a1a1aa;
  --admin-line:#e4e4e7;
  --admin-line-soft:#f4f4f5;
  --admin-accent:#18181b;
  --admin-accent-strong:#09090b;
  --admin-accent-soft:#f4f4f5;
  --admin-success:#15803d;
  --admin-success-soft:#f0fdf4;
  --admin-warning:#a16207;
  --admin-warning-soft:#fefce8;
  --admin-danger:#dc2626;
  --admin-danger-soft:#fef2f2;
  --admin-sidebar-width:236px;
  --admin-gutter:32px;
  --admin-control-height:36px;
  --admin-type-body:13px;
  --admin-radius:6px;
  --admin-card-radius:8px;
  background:#ffffff;
  color:var(--admin-ink);
  font-size:13px;
  line-height:1.55;
  word-break:keep-all;
  overflow-wrap:break-word;
  letter-spacing:-.01em;
  -webkit-font-smoothing:antialiased;
}
/* 안내문 안의 링크는 본문과 구분되게 밑줄로 표시 */
.admin-body :is(.notice,.form-hint,.muted) a:not(.button){font-weight:600;text-decoration:underline;text-underline-offset:3px}
/* 글 요약은 위 제목 입력과 같은 테두리 입력칸으로 맞춘다 */
.admin-body .field.editor-excerpt-field textarea.editor-excerpt{min-height:72px!important;padding:8px 10px;border:1px solid var(--admin-line);border-radius:6px;background:#fff;color:var(--admin-ink);font-size:13px;line-height:1.6;box-shadow:0 1px 2px rgba(0,0,0,.03)}
.admin-body .field.editor-excerpt-field textarea.editor-excerpt:is(:hover,:focus){border:1px solid var(--admin-faint)}
.admin-body .field.editor-excerpt-field textarea.editor-excerpt:focus{outline:2px solid var(--admin-ink);outline-offset:-1px}
.admin-body .editor-excerpt-field>label{color:var(--admin-ink);font-size:13px;font-weight:600}
/* 적용된 필터 칩은 검색창과 같은 왼쪽 선에서 시작 */
.admin-body .catalog-controls>.catalog-applied{padding-inline:0}
.admin-body .board-post-count{gap:0}
.admin-body .board-post-count span{margin-left:1px}
/* 한글은 어절 단위로 줄바꿈하되, 사용자 본문·코드는 공개 화면과 같은 기본 규칙을 쓴다 */
.admin-body :is(.rich-editor-surface,.rich-editor-source,textarea,pre,code,.message-box){word-break:normal}

/* 사이드바 (연한 Zinc #FAFAFA + 얇은 1px 우측 구분선) */
.admin-body .admin-side{--admin-nav-inset:10px;padding:0;background:#fafafa;border-right:1px solid var(--admin-line);color:var(--admin-ink)}
.admin-body .admin-side-head{position:relative;justify-content:flex-start;min-height:52px;flex-basis:52px;border-bottom:1px solid var(--admin-line);padding:0 12px}
.admin-body .admin-side-head-actions,.admin-body .admin-side-head>.admin-side-close{position:absolute;inset-inline-end:10px;margin:0}
.admin-body .admin-brand{grid-template-columns:28px minmax(0,1fr);gap:8px;color:var(--admin-ink)}
.admin-body .admin-brand-symbol{width:28px;height:28px;object-fit:contain;border-radius:6px}
.admin-body .admin-brand-copy strong{color:var(--admin-ink);font-size:14px;font-weight:650;letter-spacing:-.02em}
.admin-body .admin-brand-copy small{color:var(--admin-muted);font-size:11px;letter-spacing:0;font-weight:500}
.admin-body .admin-nav{padding:10px var(--admin-nav-inset);gap:2px;scrollbar-width:thin;scrollbar-color:var(--admin-line) transparent}
.admin-body .admin-nav-parent,.admin-body .admin-nav-parent.admin-nav-toggle{height:34px;min-height:34px;border-radius:6px;color:#52525b;font-size:13px;font-weight:500;padding-inline:10px;gap:8px}
.admin-body .admin-nav-parent:hover,.admin-body .admin-nav-parent:focus-visible{background:#f4f4f5;color:var(--admin-ink)}
.admin-body .admin-nav-parent.is-active{background:#f4f4f5;color:var(--admin-ink);font-weight:600}
.admin-body .admin-nav-icon,.admin-body .admin-nav-chevron-wrap{color:#71717a;width:16px;height:16px}
.admin-body .admin-nav-parent.is-active .admin-nav-icon,.admin-body .admin-nav-parent.is-active .admin-nav-chevron-wrap{color:var(--admin-ink)}
.admin-body .admin-nav-section-title{display:flex;align-items:center;gap:10px;margin:13px 10px 3px;padding:0;color:#71717a;font-size:11.5px;font-weight:600;letter-spacing:.01em;line-height:18px}
.admin-body .admin-nav-section-title:first-child{margin-top:2px}
.admin-body .admin-nav-section-title::after{content:"";flex:1;height:1px;background:var(--admin-line)}
.admin-body .admin-nav-group.divider-before{margin-top:8px;padding-top:8px;border-top-color:var(--admin-line)}
.admin-body .admin-subnav{gap:1px;margin:2px 0 6px 18px;padding-inline-start:10px;border-color:var(--admin-line)}
.admin-body .admin-subnav-link{gap:8px;padding:4px 8px;border-radius:6px;color:#52525b;font-size:12.5px;font-weight:500;min-height:30px}
.admin-body .admin-subnav-link>span:first-child{overflow-wrap:anywhere;white-space:normal}
.admin-body .admin-subnav-link:hover,.admin-body .admin-subnav-link:focus-visible{background:#f4f4f5;color:var(--admin-ink)}
.admin-body .admin-subnav-link.is-active{background:#ececef;color:var(--admin-ink);font-weight:600}
.admin-body .admin-subnav-section{min-height:22px;margin-top:8px;color:var(--admin-faint);letter-spacing:0;font-size:11px;font-weight:600}
.admin-body .admin-subnav-section:first-child{margin-top:0}
.admin-body .admin-subnav-subsection{min-height:18px;margin-top:4px;padding-block:0;color:var(--admin-faint);font-size:11px;letter-spacing:0}
.admin-body .admin-side :is(a,button):focus-visible{outline:2px solid var(--admin-ink);outline-offset:-2px}
.admin-body .admin-side-footer{margin:0;padding:10px var(--admin-nav-inset);background:#fafafa;border-top:1px solid var(--admin-line);gap:4px}
.admin-body .admin-side-logout{height:32px;min-height:32px;border-radius:6px;background:transparent;color:var(--admin-muted);font-size:12.5px;font-weight:500}
.admin-body .admin-side-logout:hover,.admin-body .admin-side-logout:focus-visible{background:var(--admin-danger-soft);color:var(--admin-danger)}
.admin-body .admin-side-close{color:var(--admin-muted)}
.admin-body .admin-side-close:hover{background:#ececef;color:var(--admin-ink)}
.admin-body .admin-side-head .admin-site-link,.admin-body .admin-side-head .admin-side-close{color:var(--admin-muted);border-radius:6px}
.admin-body .admin-side-head .admin-site-link:hover,.admin-body .admin-side-head .admin-site-link:focus-visible,.admin-body .admin-side-head .admin-side-close:hover,.admin-body .admin-side-head .admin-side-close:focus-visible{background:#ececef;color:var(--admin-ink)}
.admin-body .admin-nav-count{background:#f4f4f5;color:#71717a;font-size:11px;font-weight:600;padding:0 6px;border-radius:5px;min-width:18px;height:18px}
.admin-body .admin-nav-count.is-progress{background:#f4f4f5;color:#18181b}
.admin-body .admin-nav-count.is-warning{background:var(--admin-warning-soft);color:var(--admin-warning)}
.admin-body .admin-nav-count.is-danger{background:var(--admin-danger-soft);color:var(--admin-danger)}
.admin-body .admin-subnav-link.is-active .admin-nav-count,.admin-body .admin-nav-parent.is-active .admin-nav-count{background:#e4e4e7;color:var(--admin-ink);box-shadow:none}

/* 메인 컨테이너 & 상단 헤더 (순백 플랫 + 얇은 1px 구분선) */
.admin-body .admin-main{padding:24px var(--admin-gutter) 64px;background:#ffffff}
.admin-body .admin-content-frame{max-width:1080px}
.admin-body .admin-top{min-height:52px;max-width:1080px;margin:0 0 20px;border-bottom:1px solid var(--admin-line);background:#ffffff}
.admin-body .admin-breadcrumb{margin:0 0 8px;font-size:12px;color:var(--admin-muted)}
.admin-body .admin-breadcrumb a{color:var(--admin-muted);font-weight:500}
.admin-body .admin-breadcrumb a:hover{color:var(--admin-ink)}
/* 경로: 상위 메뉴 이름과 구분자는 줄바꿈하지 않고, 현재 항목(마지막)만 줄여서 표시 */
.admin-body .admin-breadcrumb{align-items:baseline;min-width:0}
.admin-body .admin-breadcrumb>:not(:last-child){flex:0 0 auto;white-space:nowrap}
.admin-body .admin-breadcrumb>:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.admin-body .admin-page-heading,.admin-body .admin-editor-heading,.admin-body .admin-detail-heading{margin:0 0 24px;padding-bottom:16px;border-bottom:1px solid var(--admin-line);gap:16px;align-items:center}
.admin-body .admin-page-heading:has(.admin-list-title){border-bottom:0;padding-bottom:0;margin-bottom:18px}
.admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2,.admin-body .admin-detail-heading h2{font-size:20px;font-weight:650;line-height:1.3;letter-spacing:-.025em;color:var(--admin-ink)}
.admin-body .admin-page-heading p,.admin-body .admin-editor-heading p,.admin-body .admin-detail-heading p{margin:4px 0 0;font-size:13px;color:var(--admin-muted)}
.admin-body .admin-list-title{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 8px}
.admin-body .admin-list-title .admin-count{color:var(--admin-muted);font-size:13px;font-weight:500;font-variant-numeric:tabular-nums}

/* 전역 플랫(No-Box) 기조: .panel 기본 보더 제거, 테이블(.admin-table-wrap)과 우측 보조 패널만 1px 서피스 */
.admin-body .panel{background:transparent;border:0;border-radius:0;padding:0;margin:0 0 28px;box-shadow:none}
.admin-body .panel+.panel{padding-top:24px;border-top:1px solid var(--admin-line)}
.admin-body .editor-panel{padding:0;border:0;border-radius:0;background:transparent}
.admin-body .admin-editor-form .admin-editor-main{--editor-pad:0px;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none}
.admin-body .admin-editor-form .admin-editor-side,.admin-body .admin-editor-form .admin-inspector .panel{padding:18px 20px;border:1px solid var(--admin-line);border-radius:8px;background:#fafafa;margin:0 0 16px}
.admin-body .admin-editor-form .admin-inspector .panel+.panel{padding-top:18px;border-top:1px solid var(--admin-line)}
.admin-body .rich-editor{border:1px solid var(--admin-line);border-radius:8px;background:#ffffff;overflow:hidden}
.admin-body .rich-editor-toolbar{padding:6px 10px;gap:4px;background:#fafafa;border-bottom:1px solid var(--admin-line)}
.admin-body .field .rich-editor-toolbar select,.admin-body .rich-editor-toolbar select{min-height:28px;height:28px;padding:0 22px 0 8px;font-size:12px;border:1px solid transparent;border-radius:5px;background-color:transparent;box-shadow:none;color:#3f3f46}
.admin-body .field .rich-editor-toolbar select:hover,.admin-body .rich-editor-toolbar select:hover{background-color:#ececef;border-color:transparent}
.admin-body .field .rich-editor-toolbar select:focus,.admin-body .rich-editor-toolbar select:focus{border-color:#d4d4d8;background-color:#ffffff;box-shadow:none}
.admin-body .rich-editor-button{width:28px;height:28px;border-radius:5px;color:#52525b}
.admin-body .rich-editor-button:hover,.admin-body .rich-editor-button.is-active{background:#ececef;color:#09090b}
.admin-body .rich-editor-surface .ql-editor:focus{box-shadow:none}
.admin-body .application-editor-layout{gap:32px;grid-template-columns:minmax(0,1fr) 280px}
.admin-body .application-editor-stack{gap:0}
.admin-body .application-editor-section{padding:0 0 24px;margin:0 0 24px;border:0;border-bottom:1px solid var(--admin-line);border-radius:0;background:transparent}
.admin-body .application-editor-stack>.application-editor-section:last-child{border-bottom:0;margin-bottom:0}
/* 섹션은 아래 선으로만 나눈다(공통 .panel+.panel 위 선과 겹치면 두 줄이 된다) */
.admin-body .application-editor-section+.application-editor-section{padding-top:0;border-top:0}
.admin-body .application-editor-layout>.application-editor-section{border-top:1px solid var(--admin-line)}
.admin-body .application-editor-layout>.application-editor-section{padding:18px 20px;border:1px solid var(--admin-line);border-radius:8px;background:#fafafa;align-self:start;margin:0}
.admin-body .application-editor-section h3{font-size:14px;font-weight:600;margin:0 0 14px;color:var(--admin-ink);letter-spacing:-.015em}
.admin-body .application-editor-section .application-fields-heading h3{margin:0}
.admin-body .lesson-list:not(:empty)~.lesson-empty{display:none}
.admin-body .admin-editor-mobile-save{display:none}
.admin-body .admin-empty+:is(form,.panel,section){margin-top:24px}
.admin-body .admin-table-wrap:has(+.admin-empty):not(:has(tbody tr)){display:none}
.admin-body .dashboard-status-stats+.panel{margin-top:32px}
.admin-body .member-legal-document+.member-legal-document{margin-top:24px;padding-top:24px;border-top:1px solid var(--admin-line)}
.admin-body .admin-empty .button.small:not(.ghost){height:36px;min-height:36px;padding:0 14px;font-size:13px}
.admin-body .module-config-panel .module-row-action .module-open-link{color:var(--admin-muted);font-weight:500;text-decoration:underline;text-underline-offset:3px;white-space:nowrap}
.admin-body .module-config-panel .module-row-action .module-open-link:hover{color:var(--admin-ink)}
.admin-body label :is(input,select,textarea):not([type=checkbox]):not([type=radio]){font-weight:400}
.admin-body .admin-welcome{border:1px solid var(--admin-line);border-radius:8px;background:#fafafa;padding:20px 24px;margin-bottom:20px}
.admin-body .admin-board-shortcuts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0 0 20px;border:0;border-radius:0;background:transparent;overflow:visible}
.admin-body .admin-board-shortcuts a{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:16px 18px;border:1px solid var(--admin-line);border-radius:8px;background:#ffffff;transition:border-color .15s ease,background .15s ease}
.admin-body .admin-board-shortcuts a:hover{border-color:#a1a1aa;background:#fafafa}
.admin-body .admin-board-shortcuts strong{display:block;font-size:14px;font-weight:600;color:var(--admin-ink)}
.admin-body .admin-board-shortcuts small{display:block;margin-top:3px;color:var(--admin-muted);font-size:12px}
.admin-body .admin-board-shortcuts a>span:last-child{color:var(--admin-faint);font-size:15px}
.admin-body .admin-dashboard-grid{gap:20px}
.admin-body .admin-dashboard-grid:has(>.dashboard-content-panel:only-child){grid-template-columns:minmax(0,1fr)}

/* 테이블 & 필터 바 (shadcn Data Table: 필터 바는 열린 플랫, 테이블만 1px 보더) */
.admin-body .admin-list-panel{overflow:visible;border:0;border-radius:0;background:transparent;padding:0;margin:0}
.admin-body .admin-list-panel>.admin-content-tabs{margin-bottom:14px;border-bottom:1px solid var(--admin-line)}
.admin-body .admin-catalog-tabs{gap:18px;padding-inline:0}
.admin-body .admin-catalog-tabs .content-tab{min-height:38px;padding-inline:0;border-bottom-width:2px;font-size:13px;font-weight:500;color:var(--admin-muted)}
.admin-body .admin-catalog-tabs .content-tab.active{color:var(--admin-ink);border-bottom-color:var(--admin-ink);font-weight:600}
.admin-body .admin-catalog-tabs .content-tab:focus-visible{outline:2px solid var(--admin-ink);outline-offset:-2px}
.admin-body .admin-list-panel>.panel-heading{gap:8px;margin:0 0 14px;padding:0;border-bottom:0;background:transparent}
.admin-body .admin-table-wrap{border:1px solid var(--admin-line);border-radius:8px;background:#ffffff;overflow-x:auto}
.admin-body .admin-empty{border:1px solid var(--admin-line-soft)!important;border-radius:8px!important;background:#fafafa!important;padding:36px 20px!important}
.admin-body .admin-table th{background:#fafafa;color:var(--admin-muted);font-size:12px;font-weight:500;padding:9px 14px;border-bottom:1px solid var(--admin-line)}
.admin-body .admin-table td{padding:11px 14px;border-bottom:1px solid var(--admin-line-soft);font-size:13px;color:var(--admin-ink)}
.admin-body .admin-table tbody tr:last-child td{border-bottom:0}
.admin-body .admin-table tbody tr:hover{background:#fafafa}
.admin-body .admin-table .admin-number{font-variant-numeric:tabular-nums;white-space:nowrap}
.admin-body .admin-catalog-table .table-title small{overflow-wrap:anywhere;color:var(--admin-muted)}
.admin-body .admin-catalog-sku{margin-inline-start:8px}
.admin-body .admin-catalog-table th:first-child{width:51%}
.admin-body .admin-table .table-action{min-width:40px;min-height:30px;padding:0 10px;border:1px solid var(--admin-line);border-radius:6px;color:var(--admin-ink);font-size:12px;font-weight:500}
.admin-body .admin-table :is(.table-action,.button.ghost){background:var(--admin-accent-soft)}
.admin-body .admin-table :is(.table-action,.button.ghost):not(:disabled):hover{background:#e4e4e7;color:var(--admin-ink);text-decoration:none}
.admin-body .admin-table :is(.table-action.danger,.button.danger-text){border-color:#fecaca;background:var(--admin-danger-soft);color:var(--admin-danger)}
.admin-body .admin-table :is(.table-action.danger,.button.danger-text):not(:disabled):hover{background:#fee2e2;color:var(--admin-danger)}
.admin-body .admin-table :is(.table-action,.button):focus-visible{outline:2px solid var(--admin-ink);outline-offset:2px}
.admin-body .admin-list-filters .admin-filter-submit{display:inline-flex;align-items:center;justify-content:center}
.admin-body .admin-filter-reset{display:inline-flex;align-items:center;min-height:32px;padding-inline:0;margin:0;color:var(--admin-muted);font-size:12.5px}
.admin-body .admin-list-filters :is(input,select,button,a):focus-visible{outline:2px solid var(--admin-ink);outline-offset:2px}
.admin-body .admin-list-tools{margin-inline-start:auto}
.admin-body .admin-order-toggle[aria-pressed=true]{background:var(--admin-ink);border-color:var(--admin-ink);color:#ffffff}
.admin-body .post-order-help{padding:10px 14px;background:#fafafa;border-bottom:1px solid var(--admin-line)}
.admin-body .post-drag-handle{letter-spacing:0}
.admin-body .post-order-arrow:disabled{opacity:.35;cursor:default}
.admin-body .post-order-controls input{width:64px;min-height:28px;padding:2px 6px;border:1px solid var(--admin-line);border-radius:6px;font-variant-numeric:tabular-nums}
.admin-body :is(.admin-order-toggle,.post-order-controls input,.post-order-controls button):focus-visible{outline:2px solid var(--admin-ink);outline-offset:2px}
@media(min-width:1000px){
 .admin-body .admin-order-title:has(.post-order-controls:not([hidden])){display:flex;align-items:center;justify-content:center;gap:10px}
 .admin-body .admin-order-title .post-order-controls:not([hidden]){flex:0 0 auto;margin:0}
 .admin-body .admin-order-title .table-title{min-width:0}
}

/* 폼·플랫 토글·36px New York 컨트롤·순수 블랙 Primary 버튼 */
.admin-body .settings-section{padding:20px 0;border-bottom:1px solid var(--admin-line)}
.admin-body .settings-section:is(:first-child,:first-of-type){padding-top:0}
.admin-body .settings-section:last-of-type{border-bottom:0;padding-bottom:4px}
.admin-body .settings-section-heading{margin-bottom:14px}
.admin-body .settings-section-heading h3{font-size:14px;font-weight:600;color:var(--admin-ink);margin:0 0 2px}
.admin-body .application-editor-details,.admin-body .application-field-key{margin-top:14px;padding:0;border:0;border-radius:0;background:transparent}
.admin-body .application-editor-details>summary,.admin-body .application-field-key>summary{display:inline-flex;align-items:center;gap:6px;padding:4px 0;margin:0;list-style:none;cursor:pointer;font-size:12.5px;font-weight:500;color:var(--admin-muted);background:transparent}
.admin-body .application-editor-details>summary::-webkit-details-marker,.admin-body .application-field-key>summary::-webkit-details-marker,.admin-body .application-editor-details>summary::marker,.admin-body .application-field-key>summary::marker{display:none;content:""}
.admin-body .application-editor-details>summary:hover,.admin-body .application-field-key>summary:hover{color:var(--admin-ink)}
.admin-body .application-editor-details>summary::after,.admin-body .application-field-key>summary::after{content:"";width:5px;height:5px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg);transition:transform .15s ease;margin-top:-2px}
.admin-body .application-editor-details[open]>summary::after,.admin-body .application-field-key[open]>summary::after{transform:rotate(-135deg);margin-top:2px}
.admin-body .application-editor-details[open]>label,.admin-body .application-field-key[open]>label{margin:10px 0 0;padding:0;background:transparent}
.admin-body .application-fields-empty{margin:0;padding:20px 16px;border:1px solid var(--admin-line-soft);border-radius:8px;background:#fafafa;color:var(--admin-muted);font-size:12.5px;text-align:center}
.admin-body .field{gap:6px;margin-bottom:14px}
.admin-body .field label{font-size:13px;font-weight:500;color:var(--admin-ink)}
.admin-body .field small{font-size:12px;color:var(--admin-muted);line-height:1.45}
.admin-body .field input:not([type=checkbox]):not([type=radio]),.admin-body .field select,.admin-body .field textarea{border:1px solid var(--admin-line);border-radius:6px;background:#ffffff;color:var(--admin-ink);font-size:13px;box-shadow:0 1px 2px rgba(0,0,0,.03);transition:border-color .15s ease,box-shadow .15s ease}
.admin-body .field input:not([type=checkbox]):not([type=radio]),.admin-body .field select{min-height:36px;height:36px;padding:0 10px}
.admin-body .field textarea{min-height:88px;padding:8px 10px;line-height:1.55;resize:vertical}
.admin-body input:focus,.admin-body select:focus,.admin-body textarea:focus{border-color:#18181b;box-shadow:0 0 0 1px #18181b;outline:none}
.admin-body :focus-visible{outline:2px solid #18181b;outline-offset:2px}
.admin-body .button{min-height:36px;padding:0 14px;border-radius:6px;font-size:13px;font-weight:500;background:#18181b;border:1px solid #18181b;color:#fafafa;box-shadow:0 1px 2px rgba(0,0,0,.06);transition:background .15s ease,border-color .15s ease}
.admin-body .button:hover:not(:disabled){background:#27272a;border-color:#27272a}
.admin-body .button.ghost{background:#ffffff;border:1px solid var(--admin-line);color:var(--admin-ink);box-shadow:0 1px 2px rgba(0,0,0,.04)}
.admin-body .button.ghost:hover:not(:disabled){background:#f4f4f5;border-color:#d4d4d8;color:var(--admin-ink)}
.admin-body .button.ghost:disabled{background:#f4f4f5;border-color:var(--admin-line);color:#a1a1aa;box-shadow:none}
.admin-body .button.small{min-height:30px;padding:0 10px;border-radius:6px;font-size:12px}
/* Full-width small buttons sit under form controls; match the control height and type size. */
.admin-body .full-button.small{height:var(--admin-control-height);min-height:var(--admin-control-height);font-size:13px}
.admin-body .form-actions{gap:8px;padding-top:12px}
.admin-body .badge{display:inline-flex;align-items:center;padding:2px 8px;border-radius:6px;font-size:11.5px;font-weight:500;background:#f4f4f5;color:#52525b;border:1px solid var(--admin-line)}

/* 로그인과 첫 등록 (shadcn Auth Card) */
.admin-body.admin-auth-body{display:grid;place-items:center;min-height:100vh;min-height:100svh;padding:24px;background:#fafafa}
.admin-body .admin-auth-shell{width:min(420px,100%);margin:0;border:1px solid var(--admin-line);border-radius:12px;background:#ffffff;box-shadow:0 1px 3px rgba(0,0,0,.05)}
.admin-body .admin-auth-main{min-width:0;padding:32px 36px}
.admin-body .admin-auth-brand{display:flex;align-items:center;gap:8px;margin-bottom:24px;color:var(--admin-ink);font-size:15px;font-weight:650;letter-spacing:-.02em}
.admin-body .admin-auth-brand img{width:28px;height:28px;object-fit:contain;border-radius:6px}
.admin-body .admin-auth-form{width:100%;max-width:360px;margin:0}
.admin-body .admin-auth-form h1{margin:0 0 8px;font-size:22px;line-height:1.3;letter-spacing:-.03em;color:var(--admin-ink);font-weight:650}
.admin-body .admin-auth-description{margin:0 0 24px;color:var(--admin-muted);font-size:13px;line-height:1.6;word-break:keep-all}
.admin-body .admin-auth-form .field{gap:6px;margin:0 0 16px}
.admin-body .admin-auth-form .field>input{height:40px;background:#fff;border:1px solid var(--admin-line);border-radius:6px;padding:0 12px;font-size:13.5px;color:var(--admin-ink);box-shadow:0 1px 2px rgba(0,0,0,.03)}
.admin-body .admin-auth-form .field>input:hover{border-color:#a1a1aa}
.admin-body .admin-auth-form .field>input:focus{border-color:#18181b;box-shadow:0 0 0 1px #18181b;outline:none}
.admin-body .admin-auth-form .field small{font-size:12px;color:var(--admin-muted)}
.admin-body .admin-auth-captcha{margin:0 0 16px}
.admin-body .admin-auth-form form>.button{height:40px;margin-top:6px;font-size:13.5px;border-radius:6px}
.admin-body .admin-auth-form .form-message:empty{display:none}
.admin-body .admin-auth-footer{margin:20px 0 0;text-align:center;font-size:12.5px;color:var(--admin-muted)}
.admin-body .admin-auth-footer a{color:var(--admin-ink);text-decoration:underline;text-underline-offset:4px;font-weight:500}
.admin-body .admin-auth-notice{margin-bottom:20px;padding:12px 14px;background:#fafafa;border:1px solid var(--admin-line);border-radius:8px;font-size:13px;line-height:1.55}
.admin-body .admin-auth-notice a{display:inline-block;margin-top:6px;color:var(--admin-ink);font-weight:600;text-decoration:underline;text-underline-offset:3px}

/* 반응형 */
@media(max-width:1100px){
  .admin-body .admin-board-shortcuts{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:1080px){
  .admin-body .admin-side:not(.is-open){visibility:hidden}
  .admin-body .admin-side{height:100dvh;min-height:100dvh}
  .admin-body .admin-side-head{padding-inline-end:calc(44px + var(--admin-nav-inset))}
  .admin-body .admin-subnav-link{min-height:40px}
  .admin-body .admin-mobile-menu-button,.admin-body .admin-side-close{min-width:40px;min-height:40px}
}
@media(prefers-reduced-motion:reduce){
  .admin-body :is(.admin-side,.admin-nav-backdrop,.admin-nav-chevron,.admin-board-shortcuts a){transition:none}
}
@media(max-width:760px){
  .admin-body{--admin-gutter:16px}
  .admin-body.admin-auth-body{padding:20px 16px}
  .admin-body .admin-auth-main{padding:28px 20px}
  .admin-body .admin-main{padding:20px 16px 48px}
  .admin-body .application-editor-layout{grid-template-columns:1fr;gap:20px}
  .admin-body .admin-board-shortcuts{grid-template-columns:1fr;gap:10px}
  .admin-body :is(.admin-page-heading,.admin-editor-heading,.admin-detail-heading) h2{font-size:19px}
  .admin-body .admin-table td{padding-block:9px;padding-inline:0;border-bottom:0}
  /* 카드 한 줄: 라벨은 왼쪽, 값(여러 요소여도 한 묶음)은 오른쪽 */
  .admin-body .admin-table td:before{margin-right:auto}
  .admin-body .admin-editor-mobile-save{display:inline-flex}
  /* 모바일은 상단 저장 버튼 하나만: 인스펙터의 같은 제출 버튼은 숨김 */
  .admin-body .admin-main:has(.admin-editor-mobile-save) .editor-status-head button[type=submit]{display:none}
  /* 모바일 헤딩 버튼은 왼쪽 정렬이라 드롭다운도 왼쪽 기준으로 펼친다 */
  .admin-body .admin-action-menu .admin-menu-list{left:0;right:auto}
  .admin-body .rich-editor-toolbar{flex-wrap:wrap;row-gap:4px;overflow:visible}
  .admin-body .rich-editor-toolbar .ql-formats{flex-wrap:wrap;max-width:100%}
  .admin-body .panel-heading:has(>.admin-heading-actions){flex-wrap:wrap;row-gap:10px}
  .admin-body .panel-heading>.admin-heading-actions{flex:1 1 100%;justify-content:flex-start}
  .admin-body .admin-table td:not(:first-child):not(.admin-title-cell):has(>:is(span,time,strong,a)+small){display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:16px;row-gap:2px;align-items:baseline}
  .admin-body .admin-table td:not(:first-child):not(.admin-title-cell):has(>:is(span,time,strong,a)+small):before{grid-row:1 / span 2;margin-right:0}
  .admin-body .admin-table td:not(:first-child):not(.admin-title-cell):has(>:is(span,time,strong,a)+small)>*{grid-column:2;justify-self:end;text-align:right}
  /* 카드형 목록: 테두리 없는 평면 목록이므로 행 내용은 필터와 같은 왼쪽 선에서 시작하고 행 사이에만 선을 둔다 */
  .admin-body .admin-table tbody tr,.admin-body .admin-list-panel .admin-table tbody tr{padding-inline:0;border-bottom:1px solid var(--admin-line-soft)}
  .admin-body .admin-table tbody tr:last-child{border-bottom:0}
  /* 카드형 목록: 행의 대표(첫 제목) 칸만 라벨 없이 위에 쌓고, 그 뒤의 칸은 모두 "라벨 · 값" 한 줄 형식으로 맞춘다 */
  .admin-body .admin-table td.admin-title-cell~td:is(.admin-title-cell,[data-label]){display:flex;align-items:baseline;justify-content:space-between;gap:16px;text-align:right}
  .admin-body .admin-table td.admin-title-cell~td:is(.admin-title-cell,[data-label]):before{display:block}
  /* 게시판 목록도 다른 목록과 같은 한 줄 한 항목 카드로 (게시물 수 옆에 관리 버튼을 붙이던 2열 배치 제거) */
  .admin-body .admin-board-table tr{display:block!important}
  .admin-body .admin-board-table td{grid-column:auto;grid-row:auto}
  .admin-body .admin-board-table .board-post-count{justify-content:flex-end}
  /* 대표 제목 칸은 라벨 없이 제목만 (상품·게시글·양식 목록과 동일) */
  .admin-body .admin-table td.admin-title-cell:not(td.admin-title-cell~td):before{display:none}
  /* 문의 목록도 한 줄 한 항목 카드로 통일 */
  .admin-body .admin-inquiry-table tr{display:block!important}
  .admin-body .admin-inquiry-table td{display:flex;align-items:baseline;justify-content:space-between;gap:16px;width:100%;margin-left:0;padding:9px 0;text-align:right}
  .admin-body .admin-inquiry-table td:before{display:block}
  .admin-body .admin-inquiry-table td.admin-title-cell{display:block;padding:0 0 8px;text-align:left}
  .admin-body .admin-inquiry-table td.admin-title-cell:before{display:none}
  .admin-body .admin-table :is(.table-action,.button.small){min-height:38px}
  .admin-body .admin-list-filters :is(input,select,.button.small,.admin-filter-reset),.admin-body .post-order-controls input{min-height:38px}
  /* 필터 초기화는 남는 칸에 붙지 않고 항상 필터 아래 왼쪽에 둔다 */
  .admin-body .admin-list-filters>.admin-filter-reset:last-child{flex:1 0 100%}
}

/* ─── 2026-12 정리: 화면 간 일관성 · 소음 제거 ─── */
/* 폼: 라벨은 항상 컨트롤 위, 도움말은 그 아래 */
.admin-body .field>:not(label):not(small){order:3}
.admin-body .field>small{font-size:12px;line-height:1.5}

/* 사이드바: 0 배지는 숨기고, 처리할 건이 없는 상태 필터 메뉴는 접는다 */
.admin-body .admin-nav-count:empty{display:none}
.admin-body .admin-subnav-link:is([data-admin-nav-status],[data-admin-nav-group-key]):not(.is-active):has(.admin-nav-count:empty){display:none}
.admin-body .admin-nav-count.is-danger{background:var(--admin-danger);color:#fff}

/* 셀렉트·날짜 입력: 브라우저 기본 화살표 대신 통일된 모양 */
.admin-body select:not([multiple]):not([size]){-webkit-appearance:none;appearance:none;background-color:#fff;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%2371717a' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m4.5 6.5 3.5 3.5 3.5-3.5'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 9px center;background-size:14px 14px;padding-right:30px!important;cursor:pointer}
.admin-body .rich-editor-toolbar select{background-position:right 4px center;padding-right:20px!important}
.admin-body select[multiple]{min-height:132px!important;height:auto!important;padding:6px!important}
.admin-body select[multiple] option{padding:6px 8px;border-radius:4px}
.admin-body select[multiple] option:checked{background:#f4f4f5 linear-gradient(0deg,#f4f4f5,#f4f4f5);color:var(--admin-ink);font-weight:600}
.admin-body input[type=date],.admin-body input[type=time]{font-variant-numeric:tabular-nums;color:var(--admin-ink)}
.admin-body input[type=date]::-webkit-calendar-picker-indicator,.admin-body input[type=time]::-webkit-calendar-picker-indicator{opacity:.45;cursor:pointer}
.admin-body input[type=date]:invalid::-webkit-datetime-edit,.admin-body input[type=date]:not(:focus):placeholder-shown::-webkit-datetime-edit{color:var(--admin-faint)}

/* 빈 상태: 회색 박스 대신 가벼운 점선 영역 */
.admin-body .admin-empty{background:#fff!important;border:1px dashed var(--admin-line)!important;padding:32px 20px!important}
.admin-body .admin-empty strong{font-size:14px;font-weight:600}
.admin-body .admin-empty p{font-size:13px;margin:4px auto 14px}
.admin-body .admin-empty .button{margin-top:4px}
.admin-body .admin-empty>.button:first-child,.admin-body .admin-empty strong+.button{margin-top:12px}
/* 다른 이름의 빈 상태도 같은 점선 영역으로 통일(작은 칸은 여백만 줄인다) */
.admin-body :is(.board-field-empty,.application-fields-empty){margin:0;padding:32px 20px;border:1px dashed var(--admin-line);border-radius:8px;background:#fff;color:var(--admin-muted);font-size:13px;text-align:center}
.admin-body .compact-empty{margin:0;padding:16px;border:1px dashed var(--admin-line);border-radius:8px;background:#fff;color:var(--admin-muted);font-size:13px;text-align:center}
.admin-body :is(.board-field-empty,.application-fields-empty,.compact-empty) strong{display:block;color:var(--admin-ink);font-size:14px;font-weight:600}
.admin-body :is(.board-field-empty,.compact-empty) p{margin:4px auto 0;font-size:13px}

/* 탭: 모든 화면을 밑줄형으로 통일 */
.admin-body .course-editor-tabs{gap:20px;padding:0;margin:0 0 24px;border-bottom:1px solid var(--admin-line)}
.admin-body .course-editor-tabs button{min-height:38px;padding:0;border:0;border-bottom:2px solid transparent;border-radius:0;background:none;color:var(--admin-muted);font-size:13px;font-weight:500;margin-bottom:-1px}
.admin-body .course-editor-tabs button[aria-selected=true]{border-color:var(--admin-ink);background:none;color:var(--admin-ink);font-weight:600}
.admin-body .course-editor-tabs button:focus-visible{outline:2px solid var(--admin-ink);outline-offset:-2px}
.admin-body :is(.admin-settings-tabs,.board-settings-tabs){gap:20px;padding:0}
.admin-body :is(.admin-settings-tab,.board-settings-tab){min-height:38px;padding:0;font-size:13px;font-weight:500;color:var(--admin-muted)}
.admin-body :is(.admin-settings-tab,.board-settings-tab).is-active{border-bottom-color:var(--admin-ink);color:var(--admin-ink);font-weight:600}
.admin-body .inventory-tabs{gap:20px}
.admin-body .inventory-tabs a{min-height:38px;font-size:13px;font-weight:500}
.admin-body .inventory-tabs a[aria-current=page]{border-color:var(--admin-ink);font-weight:600}

/* 토글 묶음 */
.admin-body .admin-toggle-stack{display:grid;gap:2px;margin-top:4px}
.admin-body .admin-toggle-stack .admin-toggle{min-height:36px}

/* 추가 폼: 목록이 있으면 접어 두고 버튼처럼 연다 */
.admin-body .admin-create-panel{margin:0 0 20px}
.admin-body .admin-create-panel>summary{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 14px;border:1px solid var(--admin-line);border-radius:6px;background:#fff;color:var(--admin-ink);font-size:13px;font-weight:500;cursor:pointer;list-style:none;box-shadow:0 1px 2px rgba(0,0,0,.04)}
.admin-body .admin-create-panel>summary::-webkit-details-marker{display:none}
.admin-body .admin-create-panel>summary::before{content:"+";font-size:15px;line-height:1;color:var(--admin-muted)}
.admin-body .admin-create-panel>summary:hover{background:#f4f4f5}
.admin-body .admin-create-panel[open]>summary{margin-bottom:16px;border-color:transparent;background:none;box-shadow:none;padding:0;font-size:14px;font-weight:600;cursor:default}
.admin-body .admin-create-panel[open]>summary::before{content:none}
.admin-body .admin-create-panel[open]{padding:20px;border:1px solid var(--admin-line);border-radius:8px;background:#fafafa}
.admin-body .admin-create-panel .settings-section{padding:0;border:0}
.admin-body .admin-create-panel .settings-section-heading{display:none}
.admin-body .admin-create-panel form>.button,.admin-body .admin-create-panel .form-actions{margin-top:4px}
.admin-body .admin-create-panel+.panel{padding-top:0;border-top:0}

/* 예약 환불 규칙: "N일 전부터 M% 환불" 한 줄 편집 */
.admin-body .booking-refund-rules{display:grid;gap:8px;margin-bottom:10px}
.admin-body .booking-refund-rule{display:flex;align-items:center;gap:8px;flex-wrap:wrap;color:var(--admin-muted);font-size:13px}
.admin-body .booking-refund-rule input{width:84px;height:36px;padding:0 10px;border:1px solid var(--admin-line);border-radius:6px;text-align:right;font-variant-numeric:tabular-nums;color:var(--admin-ink)}
.admin-body .booking-refund-rule__label{min-width:40px}

/* 결제·PG: 상태는 배지 하나 */
.admin-body .payment-provider-meta{display:flex;align-items:center;gap:8px}
.admin-body .payment-provider-meta small{font-size:12px}
.admin-body .payment-provider-state{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:999px;font-size:12px;font-weight:600}
.admin-body .payment-provider-state.is-on{background:var(--admin-success-soft);color:var(--admin-success)}
.admin-body .payment-provider-state.is-off{background:#f4f4f5;color:var(--admin-muted)}
.admin-body .payment-provider-state.is-setup{background:var(--admin-warning-soft);color:var(--admin-warning)}
.admin-body .payment-current-method{border-radius:8px}
.admin-body .payment-current-state{color:var(--admin-muted)!important;font-weight:500!important}
.admin-body .payment-current-method.is-configured .payment-current-state{color:var(--admin-success)!important;font-weight:600!important}
@media (max-width:760px){
  .admin-body .payment-current-method{grid-template-columns:minmax(0,1fr);gap:6px}
  .admin-body .payment-current-state{grid-column:1;justify-self:start;white-space:normal}
}

/* 운영 홈 */
.admin-body .home-status{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:999px;background:#f4f4f5;color:var(--admin-muted);font-size:12px;font-weight:600}
.admin-body .home-status::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.admin-body .home-status.is-open{background:var(--admin-success-soft);color:var(--admin-success)}
.admin-body .home-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:0 0 24px;border:1px solid var(--admin-line);border-radius:8px;overflow:hidden}
.admin-body .home-stat{display:grid;gap:6px;padding:16px 18px;color:var(--admin-ink);border-left:1px solid var(--admin-line);text-decoration:none}
.admin-body .home-stat:first-child{border-left:0}
.admin-body .home-stat:hover{background:#fafafa}
.admin-body .home-stat span{color:var(--admin-muted);font-size:12.5px}
.admin-body .home-stat strong{font-size:22px;font-weight:650;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.admin-body .home-grid{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:20px;align-items:start}
.admin-body .home-card{border:1px solid var(--admin-line);border-radius:8px;background:#fff}
.admin-body .home-card>header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 18px;border-bottom:1px solid var(--admin-line-soft)}
.admin-body .home-card h3{margin:0;font-size:14px;font-weight:600}
.admin-body .home-count{color:var(--admin-muted);font-size:12.5px;font-variant-numeric:tabular-nums}
.admin-body .home-empty{margin:0;padding:28px 18px;color:var(--admin-muted);font-size:13px;text-align:center}
.admin-body .home-list,.admin-body .home-checklist{margin:0;padding:6px;list-style:none}
.admin-body .home-list a,.admin-body .home-checklist a{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:6px;color:var(--admin-ink);font-size:13px;text-decoration:none}
.admin-body .home-list a:hover,.admin-body .home-checklist a:hover{background:#f4f4f5}
.admin-body .home-list a span,.admin-body .home-checklist a>span:not(.home-check){flex:1}
.admin-body .home-list strong{min-width:24px;padding:0 7px;border-radius:999px;background:var(--admin-danger);color:#fff;font-size:12px;line-height:20px;text-align:center}
.admin-body .home-progress{display:block;width:calc(100% - 36px);height:4px;margin:14px 18px 4px;border:0;border-radius:999px;background:#f4f4f5;overflow:hidden;-webkit-appearance:none;appearance:none}
.admin-body .home-progress::-webkit-progress-bar{background:#f4f4f5;border-radius:999px}
.admin-body .home-progress::-webkit-progress-value{background:var(--admin-ink);border-radius:999px}
.admin-body .home-progress::-moz-progress-bar{background:var(--admin-ink);border-radius:999px}
.admin-body .home-check{flex:none;width:16px;height:16px;border:1.5px solid #d4d4d8;border-radius:50%}
.admin-body .home-checklist li.is-done .home-check{border-color:var(--admin-success);background:var(--admin-success) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m4.5 8.5 2.5 2.5 4.5-5'/%3E%3C/svg%3E") center/12px no-repeat}
.admin-body .home-checklist li.is-done a>span:not(.home-check){color:var(--admin-muted)}
.admin-body .home-checklist small{color:var(--admin-muted);font-size:12px}
.admin-body .home-checklist li:not(.is-done) small{color:var(--admin-ink);font-weight:500}
@media(max-width:900px){
  .admin-body .home-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
  .admin-body .home-stat:nth-child(3){border-left:0}
  .admin-body .home-stat:nth-child(n+3){border-top:1px solid var(--admin-line)}
  .admin-body .home-grid{grid-template-columns:minmax(0,1fr)}
}

/* 검색 버튼: 셀렉트는 바꾸는 즉시, 검색어는 Enter로 적용되므로 버튼은 키보드 포커스 때만 보인다 */
.admin-body .admin-search-controls .admin-filter-submit:not(:focus-visible){position:absolute!important;width:1px!important;height:1px!important;min-height:0!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip-path:inset(50%)!important;white-space:nowrap!important;border:0!important}

/* 게시판 선택 메뉴 버튼 */
.admin-body .admin-action-menu{position:relative;display:inline-block}
.admin-body .admin-action-menu>summary{list-style:none;cursor:pointer}
.admin-body .admin-action-menu>summary::-webkit-details-marker{display:none}
.admin-body .admin-action-menu>summary::after{content:"";width:6px;height:6px;margin-left:8px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:translateY(-2px) rotate(45deg)}
.admin-body .admin-menu-list{position:absolute;right:0;top:calc(100% + 6px);z-index:30;display:grid;min-width:200px;padding:4px;border:1px solid var(--admin-line);border-radius:8px;background:#fff;box-shadow:0 8px 24px rgba(0,0,0,.08)}
/* 플랫 패널: 미디어 카드 격자를 검색·필터와 같은 왼쪽 선에 맞춘다 */
.admin-body .media-list-panel>.media-library{padding:16px 0 0}
/* 파일명 길이가 달라도 카드 하단 버튼 줄을 맞춘다 */
.admin-body .media-card>.row-actions{margin-top:auto}
/* 미리보기는 원본보다 크게 늘리지 않는다(작은 이미지가 흐려지지 않게) */
.admin-body .media-detail-preview img{width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain}
.admin-body .admin-menu-list a{padding:8px 10px;border-radius:5px;color:var(--admin-ink);font-size:13px;text-decoration:none}
.admin-body .admin-menu-list a:hover,.admin-body .admin-menu-list a:focus-visible{background:#f4f4f5}

/* 미디어 끌어다 놓기 */
.admin-body.is-media-dropping::after{content:"여기에 놓으면 업로드 창이 열립니다";position:fixed;inset:12px;z-index:80;display:grid;place-items:center;border:2px dashed var(--admin-ink);border-radius:12px;background:rgba(255,255,255,.88);color:var(--admin-ink);font-size:15px;font-weight:600;pointer-events:none}
:lang(en) .admin-body.is-media-dropping::after,html[lang=en] .admin-body.is-media-dropping::after{content:"Drop to open the upload panel"}

/* 목록 패널: 탭·필터는 제목·표와 같은 왼쪽 선에서 시작하고, 빈 상태 상자는 필터 구분선과 겹치지 않게 띄운다 */
.admin-body .admin-list-panel .admin-list-filters{padding-inline:0}
.admin-body .admin-list-panel>.filter-chips{gap:18px;padding-inline:0}
.admin-body .admin-list-panel>.filter-chips .filter-chip{min-height:38px;padding-inline:0;font-size:13px;font-weight:500;color:var(--admin-muted)}
.admin-body .admin-list-panel>.filter-chips .filter-chip.active{border-bottom-color:var(--admin-ink);color:var(--admin-ink);font-weight:600}
.admin-body .admin-list-panel>.order-type-tabs{column-gap:22px}
.admin-body .order-type-tabs+.filter-chips{background:var(--admin-canvas)}
@media(max-width:760px){
  .admin-body .admin-list-panel>.order-type-tabs{column-gap:14px}
  .admin-body .admin-list-filters:has(select[name=dateBy])>select{flex:1 1 0;min-width:0;width:0}
  .admin-body .admin-list-filters .order-date-range .date-filter{min-width:0;gap:4px}
}
.admin-body .admin-list-panel>:is(.catalog-controls,.admin-list-filters,.filter-chips)+.admin-empty{margin-top:16px}
.admin-body .admin-list-panel>.inventory-tabs{padding-inline:0}
/* 앞 패널과 구분선으로 나뉜 목록 패널은 선과 제목 사이를 다른 패널과 같은 간격으로 띄운다 */
.admin-body .panel+.panel.admin-list-panel{padding-top:24px!important}
/* 목록 패널 다음에 구분선 있는 패널이 오면, 목록 마지막 상자와 구분선이 붙지 않게 아래를 띄운다 */
.admin-body .admin-list-panel:has(+.panel){padding-bottom:24px!important}
/* 빈 상태 문구는 어느 패널 안에서든 가운데 정렬 */
.admin-body .admin-empty{text-align:center}

/* 저장 상태 머리: 공통 .field label 순서 규칙이 안쪽 라벨까지 밀어내지 않게 라벨을 앞에 둔다 */
.admin-body .editor-status-head>label{order:0}

/* 회원 검색 결과: 비어 있으면 테두리만 남은 두 줄 선이 생기므로 숨긴다 */
.admin-body [data-member-results]:empty{display:none}
/* 주문 추가: 폼 안 첫 단계도 앞 단계와 같은 구분선·간격을 갖는다 */
.admin-body .order-entry-step+.order-entry-form>.order-entry-step:first-of-type{padding-top:24px;border-top:1px solid var(--admin-line)}
/* 자주 쓰는 사유: 밑줄 탭 모양이 아니라 누를 수 있는 작은 버튼 모양 */
.admin-body .order-entry-presets{display:flex;flex-wrap:wrap;gap:8px}
.admin-body .order-entry-presets .filter-chip{min-height:32px;padding:0 12px;border:1px solid var(--admin-line);border-radius:6px;background:#fff;color:var(--admin-ink);font-size:13px;font-weight:500}
.admin-body .order-entry-presets .filter-chip:hover{border-color:#a1a1aa;background:#f4f4f5;color:var(--admin-ink)}

/* 파일 선택 상태: 기본 파일 입력이 이미 파일명을 보여 주므로 화면에서는 숨기고 화면낭독기 알림만 남긴다 */
.admin-body .upload-file-state{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}

/* 토글 목록: 다른 설정 토글과 같은 모양(스위치 왼쪽, 라벨 오른쪽, 상자 없음) */
.admin-body .admin-toggle-list{gap:2px}
.admin-body .admin-toggle-list .admin-toggle,.admin-body .admin-settings-page .admin-toggle-list .admin-toggle{justify-content:flex-start;min-height:36px;padding:0;border:0;border-radius:0;background:none}
.admin-body .admin-settings-page .admin-toggle-list .admin-toggle:hover{background:none}
.admin-body .admin-toggle-list .admin-toggle-label,.admin-body .admin-settings-page .admin-toggle-list .admin-toggle-label{order:0;margin-right:0;font-size:inherit;font-weight:inherit}
.admin-body .admin-settings-page .admin-toggle-list .admin-toggle-track{order:0;margin-left:0}

/* 편집 화면: 본문 편집기 바로 다음 섹션도 다른 섹션과 같은 구분선·간격으로 나눈다 */
.admin-body .admin-editor-main>:is(.editor-description-field,.editor-description-field+input[type=hidden])+.panel{margin-top:24px;padding-top:24px;border-top:1px solid var(--admin-line)}

/* 정보 목록: 긴 라벨(예: 현금영수증·세금계산서)이 한 글자만 다음 줄로 넘어가지 않게 라벨 칸을 넓힌다 */
.admin-body .contact-list>div{grid-template-columns:144px minmax(0,1fr)}
.admin-body .inquiry-heading{flex-wrap:wrap;row-gap:12px;margin-bottom:16px;padding-bottom:0;border:0}
.admin-body .inquiry-heading>div:first-child{flex:1 1 240px;overflow-wrap:anywhere}
.admin-body .inquiry-heading h2,.admin-body .inquiry-detail .panel-heading h3{font-weight:500}
.admin-body .inquiry-heading form{display:grid;grid-template-columns:auto minmax(108px,1fr) auto;column-gap:8px;align-items:center;max-width:100%}
.admin-body .inquiry-heading .field{margin:0}
.admin-body .inquiry-heading .field select{width:100%}
.admin-body .inquiry-heading form .form-message{grid-column:1/-1}
.admin-body .inquiry-heading form .form-message:empty{display:none}
.admin-body .inquiry-heading :is(label,select,.button),.admin-body .inquiry-detail :is(.field label,.button,.contact-list dt,.contact-list dd,.text-link,.status-history strong){font-weight:400}
.admin-body .inquiry-heading label{font-size:13px;color:var(--admin-muted)}
.admin-body .inquiry-detail .contact-list>div{grid-template-columns:72px minmax(0,1fr)}
.admin-body .inquiry-detail .reply-new:first-child{margin-top:0;padding-top:0;border-top:0}
.admin-body .inquiry-detail .message-box{padding:0;background:transparent;color:var(--admin-ink)}
@media(max-width:800px){
  .admin-body .inquiry-heading>div:first-child{flex:auto}
  .admin-body .inquiry-heading form{width:100%}
}
.admin-body .admin-account-info .contact-list>div{grid-template-columns:112px minmax(0,1fr)}

/* 글자형 버튼(테두리·배경 없음)에는 그림자도 두지 않는다 */
.admin-body .module-config-panel .module-row-action .button{box-shadow:none}

@media(max-width:1120px){
  /* 상세 화면: 옆 칸(처리 관리)이 아래로 내려오면 본문과 구분선·간격을 둔다 */
  .admin-body .inquiry-detail>aside{margin-top:8px;padding-top:24px;border-top:1px solid var(--admin-line)}
}
@media(max-width:420px){
  /* 한 줄형 지표: 보조 문구가 없으면 숫자를 라벨과 같은 줄에 맞춘다 */
  .admin-body .dashboard-status-stats .stat:not(:has(small)) strong{grid-row:1;margin-top:0}
}
@media(max-width:760px){
  /* 제목 영역이 세로로 쌓이면 제목·설명·버튼 모두 왼쪽 정렬 */
  .admin-body :is(.admin-page-heading,.admin-editor-heading,.admin-detail-heading){align-items:flex-start}
}

/* 설정 섹션 안의 소제목 */
.admin-body .admin-settings-grid+.settings-section-heading,.admin-body form>.settings-section-heading{margin-top:4px}

/* 서랍 폭: 게시판 설정은 탭을 바꿔도 폭이 흔들리지 않게 고정하고, 모바일에서는 모든 서랍을 화면 전체 폭으로 연다 */
.admin-body .admin-drawer[data-admin-drawer] .admin-drawer-panel:has(.board-settings-panel[data-tab]:not(.is-hidden)){width:min(760px,calc(100vw - 32px))}
@media(max-width:760px){
  .admin-body .admin-drawer[data-admin-drawer] .admin-drawer-panel:is(*,:has(.board-settings-panel[data-tab]:not(.is-hidden))){width:100%;min-width:0;max-width:none}
}

/* 탭·필터 칩: 좁은 화면에서도 옆으로 스크롤하지 않고 다음 줄로 넘긴다 */
.admin-body :is(.admin-settings-tabs,.board-settings-tabs,.admin-content-tabs,.filter-chips,.inventory-tabs){flex-wrap:wrap;overflow-x:visible;row-gap:0}
.admin-body :is(.admin-settings-tab,.board-settings-tab,.filter-chip,.inventory-tabs a){white-space:nowrap}
.admin-body .admin-modules-page .admin-settings-tabs{margin-bottom:12px}
.admin-body .admin-modules-page>p.muted{margin:0 0 18px;font-size:14px;line-height:1.6}
.admin-body .admin-modules-page .module-config-panel .module-card{grid-template-columns:minmax(0,1fr) 96px}
.admin-body .admin-modules-page .module-config-panel .module-row-action{padding:0;justify-content:center;min-height:32px}
.admin-body .module-toggle-control>input:focus-visible~.module-switch-track{outline:2px solid var(--admin-accent);outline-offset:3px}
.admin-body .admin-modules-page.board-order-page{width:100%}
.admin-body [data-display-order] li{position:relative;border-bottom:1px solid var(--admin-line-soft)}
.admin-body [data-display-order] li:last-child{border-bottom:0}
.admin-body [data-display-order] .board-order-row{border:0}
.admin-body [data-display-order] li.is-dragging{opacity:.55}
.admin-body [data-display-order] li.drop-before{box-shadow:0 -2px var(--admin-accent)}
.admin-body [data-display-order] li.drop-after{box-shadow:0 2px var(--admin-accent)}
.admin-body [data-display-order="menu"] [data-board-order-list]>li>.board-order-row{background:#f7f7f8}
.admin-body [data-display-order] li.is-selected>.board-order-row{box-shadow:inset 3px 0 var(--admin-accent)}
.admin-body [data-display-order] .board-order-list .board-order-list{padding-left:32px}
.admin-body [data-display-order] .board-order-list .board-order-list strong{font-weight:500}
.admin-body [data-display-order] .board-order-footer{position:sticky;bottom:0;background:var(--admin-surface);padding:12px 0;margin:0;z-index:2}
@media(max-width:600px){
  .admin-body [data-display-order] .board-order-footer{gap:8px}
  .admin-body [data-display-order] .board-order-footer .button{padding-inline:10px}
  .admin-body [data-display-order] [data-admin-dirty-state]{order:-1;flex-basis:100%}
  .admin-body .admin-modules-page .module-config-panel .module-card{grid-template-columns:minmax(0,1fr) 72px;gap:10px;padding:14px 10px}
  .admin-body .admin-modules-page .module-config-panel .module-toggle-label{gap:8px}
  .admin-body .admin-modules-page .module-config-panel .module-ready{white-space:normal;text-align:center;font-size:12px}
  .admin-body .admin-modules-page .admin-settings-tabs{column-gap:12px}
  .admin-body .admin-modules-page .admin-settings-tab{font-size:13px;padding-inline:0}
  .admin-body [data-display-order] .board-order-list .board-order-list{padding-left:14px}
}

/* Keep the bulk controls in the list header, even before the first selection. */
.admin-body .admin-list-panel .admin-bulk-bar[data-list-actions]{display:flex;align-items:center;gap:10px;min-height:56px;padding:10px 0;background:transparent;border:0}
.admin-body .admin-list-panel .admin-list-filters:has(+[data-list-actions]){border-bottom:0;padding-bottom:0}
.admin-body .admin-bulk-bar[data-list-actions] .admin-bulk-summary{flex:0 0 auto;margin-right:auto;gap:2px}
.admin-body .admin-bulk-bar[data-list-actions] select{max-width:100%;font-size:13px;min-width:168px}
.admin-body .admin-bulk-bar[data-list-actions] [data-toggle-page]{display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:5px 11px;border:1px solid var(--admin-line);border-radius:6px;background:var(--admin-surface);color:var(--admin-ink);font-size:13px;font-family:inherit;font-weight:500;cursor:pointer}
.admin-body .admin-bulk-bar[data-list-actions] [data-toggle-page]:hover{background:#f5f5f6}
.admin-body #admin-subnav-forms [data-admin-nav-count="inquiry_received"]{background:#fee8e8;color:#ac2929}
.admin-body #admin-subnav-forms [data-admin-nav-count="inquiry_reviewing"]{background:#e7f0ff;color:#174fa9}
.admin-body #admin-subnav-shop-orders [data-admin-nav-status="pending_payment"] .admin-nav-count{background:#fff4d9;color:#8a5000}
.admin-body #admin-subnav-shop-orders [data-admin-nav-status="paid"] .admin-nav-count{background:#e7f0ff;color:#174fa9}
.admin-body #admin-subnav-shop-orders [data-admin-nav-group-key="cancel"] .admin-nav-count{background:#fee8e8;color:#ac2929}
.admin-body .admin-bulk-bar[data-list-actions] .button:disabled{opacity:.5;cursor:not-allowed}
.admin-body .admin-table tbody tr.bulk-filtered-out{display:none!important}
.admin-body .order-buyer{display:inline-flex;align-items:center;flex-wrap:wrap;gap:6px 9px;padding-block:4px;overflow-wrap:anywhere}
.admin-body .order-guest{display:inline-flex;align-items:center;border-radius:999px;background:#f0f1f4;color:#515967;font-size:12px;font-weight:500;line-height:18px;padding:3px 9px;white-space:nowrap}
.admin-body [data-order-state="pending_payment"]{--state-bg:#fff4d9;--state-ink:#8a5000}
.admin-body [data-order-state="payment_review"]{--state-bg:#ffedd5;--state-ink:#9a3412}
.admin-body [data-order-state="paid"]{--state-bg:#e7f0ff;--state-ink:#174fa9}
.admin-body [data-order-state="preparing"]{--state-bg:#f1eaff;--state-ink:#6935ab}
.admin-body [data-order-state="ready_to_ship"]{--state-bg:#e5e7ff;--state-ink:#3730a3}
.admin-body [data-order-state="shipped"]{--state-bg:#dcf6ff;--state-ink:#075985}
.admin-body [data-order-state="delivered"]{--state-bg:#cdf7f0;--state-ink:#115e59}
.admin-body [data-order-state="completed"]{--state-bg:#ddf7e7;--state-ink:#14623b}
.admin-body [data-order-state="cancel_requested"]{--state-bg:#ffe2cf;--state-ink:#9f3407}
.admin-body [data-order-state="cancelled"]{--state-bg:#fee8e8;--state-ink:#ac2929}
.admin-body [data-order-state="return_requested"]{--state-bg:#fff0e4;--state-ink:#92400e}
.admin-body [data-order-state="return_in_progress"]{--state-bg:#fce7cb;--state-ink:#854d0e}
.admin-body [data-order-state="returned"]{--state-bg:#f5ece8;--state-ink:#713f26}
.admin-body [data-order-state="exchange_requested"]{--state-bg:#f6efff;--state-ink:#783ba1}
.admin-body [data-order-state="exchange_in_progress"]{--state-bg:#eae8ff;--state-ink:#5940ab}
.admin-body [data-order-state="exchanged"]{--state-bg:#ebedf6;--state-ink:#454778}
.admin-body [data-order-state="refund_pending"]{--state-bg:#fee3f0;--state-ink:#9d174d}
.admin-body [data-order-state="partially_refunded"]{--state-bg:#f8e7ff;--state-ink:#86198f}
.admin-body [data-order-state="refunded"]{--state-bg:#f2e8f2;--state-ink:#743773}
.admin-body [data-order-state="failed"]{--state-bg:#ffd9df;--state-ink:#951231}
.admin-body .admin-orders-table [data-order-state] :is(.publish-state,.admin-list-status),.admin-body .order-detail-state[data-order-state]{color:var(--state-ink)!important;background-color:var(--state-bg)!important;font-weight:600;font-size:13px;border:0;border-radius:999px;min-height:28px;padding:4px 11px;line-height:20px;white-space:nowrap}
.admin-body .admin-orders-table [data-order-state] select.admin-list-status{padding-right:26px;cursor:pointer}
.admin-body .admin-orders-table [data-order-state] option{color:var(--admin-ink);background:white}
.admin-body .admin-orders-table [data-order-state] .publish-state:before{display:none}
@media(max-width:600px){
  .admin-body .admin-list-panel .admin-bulk-bar[data-list-actions]{display:grid;grid-template-columns:1fr auto;gap:8px}
  .admin-body .admin-bulk-bar[data-list-actions] [data-toggle-page]{justify-self:start}
  .admin-body .admin-bulk-bar[data-list-actions] select{min-width:0;width:100%}
  .admin-body .admin-list-panel table.admin-table:has(.admin-row-check) tbody tr:not(.bulk-filtered-out){display:grid!important;grid-template-columns:24px minmax(0,1fr);gap:0 8px}
}
@media print{
  body.printing-list :is(.admin-side,.admin-bulk-bar,.admin-list-filters,.admin-page-heading,.admin-menu-button,.pagination,.admin-toolbar){display:none!important}
  body.printing-list .admin-main *:not(:has(.printing-selection),.printing-selection,.printing-selection *){display:none!important}
  body.printing-list .printing-selection tbody tr:not(:has(.admin-row-check:checked)),body.printing-list .printing-selection :is(th,td):first-child{display:none!important}
}

.admin-body .booking-calendar{min-width:0;margin:0 0 24px;container-type:inline-size}
.admin-body :is(.bc-toolbar,.bc-detail-heading,.bc-month,.bc-actions,.bc-jump){display:flex;align-items:center;gap:8px;min-width:0}
.admin-body :is(.bc-toolbar,.bc-detail-heading){justify-content:space-between;flex-wrap:wrap;margin:0 0 12px}
.admin-body .bc-detail-heading{margin-bottom:0}
.admin-body .bc-month h3{margin:0;font-weight:650;font-size:16px;line-height:1.4;letter-spacing:-.03em;white-space:nowrap}
.admin-body .bc-arrow{display:grid;place-items:center;width:32px;height:32px;border:1px solid var(--admin-line);border-radius:6px;color:var(--admin-ink);background:#fff}
.admin-body .bc-arrow:hover{background:#f4f4f5}
.admin-body .bc-jump input[type=date]{font:inherit;font-size:13px;border:1px solid var(--admin-line);color:var(--admin-ink);background:#fff;padding:5px 10px;height:34px;border-radius:6px}
.admin-body .bc-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:1px;background:var(--admin-line);border:1px solid var(--admin-line);border-radius:10px;overflow:hidden;font-variant-numeric:tabular-nums}
.admin-body .bc-weekday{background:#fafafa;text-align:center;font-size:12px;color:#52525b;font-weight:600;padding:8px 0}
.admin-body .bc-weekday:first-child{color:#b33d44}
.admin-body .bc-weekday:nth-child(7){color:#285ca3}
.admin-body .bc-blank{background:#fafafa}
.admin-body .bc-day{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:24px auto;align-items:center;align-content:space-between;gap:4px;background:#fff;color:#18181b;min-height:72px;padding:8px 10px;font-size:12px;line-height:18px;text-decoration:none}
.admin-body .bc-day time{width:24px;height:24px;display:grid;place-items:center;font-size:13px;font-weight:550;border-radius:50%;margin-left:-4px}
.admin-body .bc-day.bc-off time{color:#85858f;font-weight:400}
.admin-body .bc-day.is-today time{background:#18181b;color:#fff}
.admin-body .bc-day .bc-held{font-weight:600;color:#1c4ea0}
.admin-body .bc-day .bc-left{grid-column:1/-1;justify-self:start;max-width:100%;border-radius:5px;color:#63636e}
.admin-body .bc-open .bc-left{color:#146544;background:#e6f6ef;padding:1px 7px;font-weight:600}
.admin-body .bc-full .bc-left{color:#92400e;background:#fff2d9;padding:1px 7px;font-weight:600}
.admin-body .bc-day:hover{background:#f5f7fc}
.admin-body .bc-day.is-selected{background:#edf4ff;box-shadow:inset 0 0 0 2px #3169c6;border-radius:5px}
.admin-body .bc-day.is-selected time{font-weight:700}
.admin-body .bc-day:focus-visible{outline:2px solid #1e3a8a;outline-offset:-3px}
@container(max-width:800px){
  .admin-body .bc-day{display:flex;flex-direction:column;justify-content:flex-start;align-items:center;gap:1px;padding:5px 1px;min-height:72px;font-size:11px;line-height:16px;text-align:center}
  .admin-body .bc-day time{margin-left:0;height:22px;width:22px}
  .admin-body .bc-day .bc-left{padding:0 2px}
  .admin-body .bc-month{gap:5px}
  .admin-body .bc-month h3{font-size:15px}
  .admin-body .bc-actions{gap:4px}
  .admin-body .bc-actions .button.small{padding-inline:8px}
}
@container(max-width:420px){
  .admin-body .bc-day{font-size:10px;letter-spacing:-.05em;overflow-wrap:anywhere;line-height:15px;min-height:66px}
  .admin-body .bc-day .bc-left{padding:0 1px}
  .admin-body .bc-weekday{padding:6px 0}
}
`;
