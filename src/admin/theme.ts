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
  letter-spacing:-.01em;
  -webkit-font-smoothing:antialiased;
}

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
.admin-body .admin-page-heading,.admin-body .admin-editor-heading,.admin-body .admin-detail-heading{margin:0 0 24px;padding-bottom:16px;border-bottom:1px solid var(--admin-line);gap:16px;align-items:center}
.admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2,.admin-body .admin-detail-heading h2{font-size:20px;font-weight:650;line-height:1.3;letter-spacing:-.025em;color:var(--admin-ink)}
.admin-body .admin-page-heading p,.admin-body .admin-editor-heading p,.admin-body .admin-detail-heading p{margin:4px 0 0;font-size:13px;color:var(--admin-muted)}
.admin-body .admin-list-title{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 8px}
.admin-body .admin-list-title .admin-count{color:var(--admin-muted);font-size:13px;font-weight:500;font-variant-numeric:tabular-nums}

/* 전역 플랫(No-Box) 기조: .panel 기본 보더 제거, 테이블(.admin-table-wrap)과 우측 보조 패널만 1px 서피스 */
.admin-body .panel{background:transparent;border:0;border-radius:0;padding:0;margin:0 0 28px;box-shadow:none}
.admin-body .panel+.panel{padding-top:24px;border-top:1px solid var(--admin-line)}
.admin-body .editor-panel{padding:0;border:0;border-radius:0;background:transparent}
.admin-body .admin-editor-form .admin-editor-main{padding:0;border:0;border-radius:0;background:transparent;box-shadow:none}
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
.admin-body .application-editor-layout>.application-editor-section{padding:18px 20px;border:1px solid var(--admin-line);border-radius:8px;background:#fafafa;align-self:start;margin:0}
.admin-body .application-editor-section h3{font-size:14px;font-weight:600;margin:0 0 14px;color:var(--admin-ink);letter-spacing:-.015em}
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
.admin-body .admin-filter-reset{display:inline-flex;align-items:center;min-height:32px;padding-inline:6px;margin:0;color:var(--admin-muted);font-size:12.5px}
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
.admin-body .settings-section:first-child{padding-top:0}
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
.admin-body .button.small{min-height:30px;padding:0 10px;border-radius:6px;font-size:12px}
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
  .admin-body .admin-table td{padding:9px 10px}
  .admin-body .admin-table :is(.table-action,.button.small){min-height:38px}
  .admin-body .admin-list-filters :is(input,select,.button.small,.admin-filter-reset),.admin-body .post-order-controls input{min-height:38px}
}
`;
