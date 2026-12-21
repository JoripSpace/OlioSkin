/**
 * 관리자 전용 스타일.
 *
 * 공개 사이트의 STYLES와 분리해 관리자 화면만 하나의 레이아웃 계약을
 * 사용한다. 화면별 예외를 마지막에 덧붙이는 대신, 이 파일의 순서대로
 * 레이아웃 → 공통 컨트롤 → 화면군 → 반응형 규칙을 정의한다.
 */
export const ADMIN_THEME = String.raw`
@font-face{
  font-family:"SUIT Variable";
  font-style:normal;
  font-weight:100 900;
  font-display:swap;
  src:url("https://cdn.jsdelivr.net/gh/sun-typeface/SUIT@2/fonts/variable/woff2/SUIT-Variable.woff2") format("woff2-variations");
}

.admin-body{
  --admin-sidebar-width:232px;
  --admin-page-max:1400px;
  --admin-gutter:40px;
  --admin-canvas:#f7f8fa;
  --admin-surface:#fff;
  --admin-ink:#19212b;
  --admin-muted:#657180;
  --admin-faint:#87919d;
  --admin-line:#dfe4e9;
  --admin-line-soft:#edf0f3;
  --admin-accent:#1769d2;
  --admin-accent-strong:#0d59ba;
  --admin-accent-soft:#edf5ff;
  --admin-success:#087443;
  --admin-success-soft:#eaf7ef;
  --admin-warning:#8a5a00;
  --admin-warning-soft:#fff7df;
  --admin-danger:#b42318;
  --admin-danger-soft:#fff0ee;
  --admin-radius:10px;
  --admin-control-height:42px;
  min-width:0;
  overflow-x:clip;
  background:var(--admin-canvas);
  color:var(--admin-ink);
  font-family:"SUIT Variable",SUIT,Pretendard,"Noto Sans KR",system-ui,-apple-system,"Segoe UI",sans-serif;
  font-size:15px;
  line-height:1.55;
  letter-spacing:-.015em;
}
.admin-body *,.admin-body button,.admin-body input,.admin-body select,.admin-body textarea{font-family:inherit}
.admin-body h1,.admin-body h2,.admin-body h3,.admin-body h4,.admin-body p{margin-top:0}
.admin-body a{color:inherit;text-decoration:none}
.admin-body .eyebrow{display:none}
.admin-body .muted{color:var(--admin-muted)}
.admin-body .skip{position:absolute;left:-9999px}
.admin-body .skip:focus{left:16px;top:16px;z-index:2000;padding:10px 14px;border-radius:8px;background:#fff;color:var(--admin-ink);box-shadow:0 4px 16px rgba(25,33,43,.18)}
.admin-body :focus-visible{outline:3px solid rgba(23,105,210,.3);outline-offset:2px}

/* 페이지 프레임: 사이드바 다음의 같은 기준선에서 시작하고, 넓은 화면에서
   불필요하게 가운데로 떠다니지 않는다. */
.admin-body .admin-shell{display:grid;grid-template-columns:var(--admin-sidebar-width) minmax(0,1fr);min-height:100vh}
.admin-body .admin-side{position:sticky;top:0;z-index:30;display:flex;flex-direction:column;box-sizing:border-box;width:var(--admin-sidebar-width);height:100vh;min-height:100vh;padding:0 12px;background:#fff;border-right:1px solid var(--admin-line);color:var(--admin-ink)}
.admin-body .admin-side-head{display:flex;align-items:center;justify-content:space-between;flex:0 0 72px;min-height:72px;padding:0 8px;border-bottom:1px solid var(--admin-line)}
.admin-body .admin-brand{display:flex;align-items:center;min-width:0;color:var(--admin-ink);font-size:16px;font-weight:750;line-height:22px;letter-spacing:-.025em}
.admin-body .admin-brand strong{color:inherit}
.admin-body .admin-brand small{color:var(--admin-faint)}
.admin-body .admin-login{display:grid;place-items:center;box-sizing:border-box;min-height:100vh;padding:32px;background:var(--admin-canvas)}
.admin-body .admin-login .form-card{box-sizing:border-box;width:min(420px,100%);max-width:none;padding:32px;border:1px solid var(--admin-line);border-radius:10px;background:#fff;box-shadow:none}
.admin-body .admin-login-form h1{margin:0 0 28px;color:var(--admin-ink);font-size:28px;font-weight:760;line-height:36px;letter-spacing:-.04em}
.admin-body .admin-login-form .field{margin-bottom:18px}
.admin-body .admin-login-form .button{width:100%;margin-top:8px}
.admin-body .admin-login-form .admin-login-home{margin:20px 0 0;text-align:center;font-size:14px;line-height:21px}
.admin-body .admin-login-form .admin-login-home a{color:var(--admin-accent);font-weight:700}
.admin-body .admin-login-form .notice{margin:0 0 20px;padding:12px 13px;font-size:13px;line-height:20px}
.admin-body .admin-side-head-actions{display:flex;align-items:center;gap:4px;margin-left:auto}
.admin-body .admin-site-link,.admin-body .admin-side-close,.admin-body .admin-menu-button{display:grid;place-items:center}
.admin-body .admin-side-head .admin-site-link{width:32px;height:32px;padding:0;border:0;border-radius:8px;color:var(--admin-faint);background:transparent}
.admin-body .admin-side-head .admin-site-link:hover{background:#f1f3f5;color:var(--admin-ink)}
.admin-body .admin-external-icon,.admin-body .admin-side-close svg,.admin-body .admin-menu-button svg{width:17px;height:17px}
.admin-body .admin-side-close{display:none;width:32px;height:32px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--admin-muted)}
.admin-body .admin-side-close:hover{background:#f1f3f5;color:var(--admin-ink)}
.admin-body .admin-nav{display:flex;flex:1 1 auto;flex-direction:column;min-height:0;gap:2px;padding:16px 0;overflow-y:auto;scrollbar-width:none}
.admin-body .admin-nav::-webkit-scrollbar{display:none}
.admin-body .admin-nav-group{display:grid;gap:2px;min-width:0;margin:0}
.admin-body .admin-nav-group.divider-before{margin-top:12px;padding-top:12px;border-top:1px solid var(--admin-line)}
.admin-body .admin-nav-parent,.admin-body .admin-nav-parent.admin-nav-toggle{position:relative;display:flex;align-items:center;gap:9px;box-sizing:border-box;width:100%;height:38px;min-height:38px;padding:0 10px;border:0;border-radius:8px;background:transparent;color:#53606e;font-size:14px;font-weight:650;line-height:20px;letter-spacing:-.015em;text-align:left}
.admin-body .admin-nav-parent:hover,.admin-body .admin-nav-parent:focus-visible{background:#f1f3f5;color:var(--admin-ink);outline:none}
.admin-body .admin-nav-parent.is-active{background:var(--admin-accent-soft);color:var(--admin-accent);font-weight:750}
.admin-body .admin-nav-icon{display:grid;place-items:center;flex:0 0 20px;width:20px;height:20px;color:#8a95a1}
.admin-body .admin-nav-parent.is-active .admin-nav-icon{color:var(--admin-accent)}
.admin-body .admin-nav-chevron-wrap{display:grid;place-items:center;flex:0 0 20px;width:20px;height:20px;margin-left:auto;color:#8a95a1}
.admin-body .admin-nav-chevron{width:15px;height:15px;transition:transform .16s ease}
.admin-body .admin-nav-group.is-open>.admin-nav-parent .admin-nav-chevron{transform:rotate(180deg)}
.admin-body .admin-subnav{display:grid;gap:2px;margin:2px 0 8px 29px;padding-left:9px;border-left:1px solid var(--admin-line)}
.admin-body .admin-nav-group:not(.is-open) .admin-subnav{display:none}
.admin-body .admin-subnav-link{display:flex;align-items:center;min-height:34px;padding:0 10px;border-radius:7px;color:#6f7b88;font-size:13px;font-weight:600;line-height:20px;white-space:nowrap}
.admin-body .admin-subnav-link:hover,.admin-body .admin-subnav-link:focus-visible{background:#f1f3f5;color:var(--admin-ink);outline:none}
.admin-body .admin-subnav-link.is-active{background:var(--admin-accent-soft);color:var(--admin-accent);font-weight:750}
.admin-body .admin-side-footer{display:grid;gap:4px;flex:0 0 auto;margin:0 -12px;padding:12px 20px 16px;border-top:1px solid var(--admin-line);background:#fff}
.admin-body .admin-side-logout{display:flex;align-items:center;justify-content:center;width:100%;height:36px;min-height:36px;padding:0 10px;border:0;border-radius:8px;background:transparent;color:var(--admin-muted);font-size:14px;font-weight:600;line-height:20px;text-align:center}
.admin-body .admin-side-logout:hover,.admin-body .admin-side-logout:focus-visible{background:#f1f3f5;color:var(--admin-ink);outline:none}

.admin-body .admin-main{min-width:0;width:100%;padding:36px var(--admin-gutter) 72px}
.admin-body .admin-content-frame{box-sizing:border-box;width:100%;max-width:var(--admin-page-max);min-width:0;margin:0}
.admin-body .admin-top{display:flex;align-items:center;justify-content:space-between;gap:20px;width:100%;max-width:var(--admin-page-max);min-height:72px;margin:0 0 36px;padding:0;border-bottom:1px solid var(--admin-line);background:var(--admin-canvas)}
.admin-body .admin-top-title{display:flex;align-items:center;gap:10px;min-width:0}
.admin-body .admin-top-context{min-width:0;overflow:hidden;color:#52606d;font-size:14px;font-weight:700;text-overflow:ellipsis;white-space:nowrap}
.admin-body .admin-top-actions,.admin-body .admin-heading-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.admin-body .admin-menu-button{display:none;width:36px;height:36px;padding:0;border:1px solid var(--admin-line);border-radius:8px;background:#fff;color:var(--admin-ink)}
.admin-body .admin-nav-backdrop{display:none}

/* 타이포그래피와 페이지 헤더 */
.admin-body .admin-page-heading,.admin-body .admin-editor-heading,.admin-body .admin-detail-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;min-width:0;margin:0 0 28px}
.admin-body .admin-page-heading>div:first-child,.admin-body .admin-editor-heading>div:first-child,.admin-body .admin-detail-heading>div:first-child{min-width:0}
.admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2,.admin-body .admin-detail-heading h2{margin:0;color:var(--admin-ink);font-size:32px;font-weight:760;line-height:40px;letter-spacing:-.045em;overflow-wrap:anywhere}
.admin-body .admin-page-heading p,.admin-body .admin-editor-heading p,.admin-body .admin-detail-heading p{margin:8px 0 0;color:var(--admin-muted);font-size:14px;line-height:22px;overflow-wrap:anywhere}
.admin-body .admin-breadcrumb{display:flex;align-items:center;gap:8px;margin:0 0 14px;color:var(--admin-faint);font-size:13px;line-height:20px}
.admin-body .admin-breadcrumb a{color:var(--admin-accent);font-weight:700}
.admin-body .admin-heading-meta{display:flex;align-items:baseline;gap:8px;color:var(--admin-muted);white-space:nowrap}
.admin-body .admin-heading-meta strong{color:var(--admin-ink);font-size:24px;line-height:30px;font-weight:750}
.admin-body .admin-kicker{margin:0 0 8px;color:var(--admin-muted);font-size:13px;font-weight:700}

/* 표면과 공통 컨트롤 */
.admin-body .panel{min-width:0;margin:0 0 16px;padding:24px;border:1px solid var(--admin-line);border-radius:var(--admin-radius);background:var(--admin-surface);box-shadow:none}
.admin-body .panel-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;min-width:0;margin:0 0 18px}
.admin-body .panel-heading h2,.admin-body .panel-heading h3{margin:0;color:var(--admin-ink);font-size:18px;font-weight:750;line-height:26px;overflow-wrap:anywhere}
.admin-body .panel-heading p{margin:4px 0 0;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .panel-count{color:var(--admin-muted);font-size:13px;line-height:20px;white-space:nowrap}
.admin-body .admin-list-panel{margin:0;padding:0!important;border:0;background:transparent}
.admin-body .admin-list-panel>.admin-table-wrap{margin:0}
.admin-body .button{display:inline-flex;align-items:center;justify-content:center;gap:7px;box-sizing:border-box;min-width:0;height:42px;min-height:42px;padding:0 15px;border:1px solid var(--admin-accent);border-radius:8px;background:var(--admin-accent);color:#fff;font-size:14px;font-weight:700;line-height:20px;text-align:center;white-space:nowrap;vertical-align:middle;transition:background-color .15s ease,border-color .15s ease,color .15s ease}
.admin-body .button:hover{border-color:var(--admin-accent-strong);background:var(--admin-accent-strong);color:#fff}
.admin-body .button.ghost,.admin-body .button.secondary{border-color:var(--admin-line);background:#fff;color:#4e5968}
.admin-body .button.ghost:hover,.admin-body .button.secondary:hover{border-color:#bfc8d1;background:#f4f6f8;color:var(--admin-ink)}
.admin-body .button.danger{border-color:var(--admin-danger);background:var(--admin-danger);color:#fff}
.admin-body .button.danger:hover{border-color:#951b12;background:#951b12}
.admin-body .button.small{height:34px;min-height:34px;padding:0 11px;border-radius:7px;font-size:13px}
.admin-body .button:disabled{cursor:not-allowed;border-color:#d6dbe0;background:#f0f2f4;color:#8b949e;opacity:1}
.admin-body .full-button{width:100%}
.admin-body .row-actions,.admin-body .form-actions,.admin-body .admin-welcome-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.admin-body .form-actions{margin-top:24px;padding-top:16px;border-top:1px solid var(--admin-line-soft)}
.admin-body .form-actions .form-message{margin:0}
.admin-body .form-message{min-height:20px;margin:10px 0 0;font-size:13px;line-height:20px;font-weight:650}
.admin-body .form-message.error{color:var(--admin-danger)}
.admin-body .form-message.success{color:var(--admin-success)}
.admin-body .admin-dirty-state{display:inline-flex;align-items:center;gap:7px;min-height:30px;padding:0 10px;border:1px solid #ecd79a;border-radius:8px;background:#fffaf0;color:#7a5500;font-size:12px;line-height:18px;font-weight:700;white-space:nowrap}
.admin-body .admin-dirty-state::before{content:"";flex:0 0 6px;width:6px;height:6px;border-radius:50%;background:#d89b00}
.admin-body .admin-dirty-state[hidden]{display:none!important}
.admin-body .admin-editor-form[data-type="post"] .editor-status-panel label[for="post-status"]{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:24px}
.admin-body .admin-editor-form[data-type="post"] .editor-status-panel label[for="post-status"] .admin-dirty-state{flex:0 0 auto;min-height:24px;padding:0 8px;border-radius:7px;font-size:11px}

/* 폼: 라벨과 컨트롤의 관계를 모든 화면에서 동일하게 유지한다. */
.admin-body .field{display:grid;align-content:start;gap:8px;min-width:0;margin:0 0 16px}
.admin-body .field label{order:1;min-width:0;color:var(--admin-ink);font-size:14px;font-weight:700;line-height:20px;overflow-wrap:anywhere}
.admin-body .field small{order:4;min-width:0;color:var(--admin-muted);font-size:13px;line-height:20px;overflow-wrap:anywhere}
.admin-body .field>input,.admin-body .field>select,.admin-body .field>textarea,.admin-body .field>.rich-editor,.admin-body .field>.image-upload-control{order:3}
.admin-body .field input,.admin-body .field select,.admin-body .field textarea{box-sizing:border-box;width:100%;min-width:0;border:1px solid #cfd7df;border-radius:8px;background:#fff;color:var(--admin-ink);font-size:15px;line-height:22px}
.admin-body .field input,.admin-body .field select{height:var(--admin-control-height);min-height:var(--admin-control-height);padding:0 12px}
.admin-body input[type=file]{box-sizing:border-box;display:block;width:100%;max-width:100%;min-width:0;height:auto;min-height:var(--admin-control-height);padding:8px 10px}
.admin-body input.file-picker-input{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;clip-path:inset(50%)!important;white-space:nowrap!important;opacity:0!important;margin:0!important;padding:0!important;border:0!important;pointer-events:none!important}
.admin-body .field textarea{min-height:144px;padding:10px 12px;resize:vertical}
.admin-body .field input[type=checkbox],.admin-body .field input[type=radio]{width:auto;height:auto;min-height:0;accent-color:var(--admin-accent)}
.admin-body .field input:focus,.admin-body .field select:focus,.admin-body .field textarea:focus{border-color:#7daef0;box-shadow:0 0 0 3px rgba(23,105,210,.12);outline:0}
.admin-body .field input[aria-invalid=true],.admin-body .field select[aria-invalid=true],.admin-body .field textarea[aria-invalid=true]{border-color:var(--admin-danger);box-shadow:0 0 0 3px rgba(180,35,24,.1)}
.admin-body .field.full{grid-column:1/-1}
.admin-body .field-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:20px;row-gap:0;align-items:start}
.admin-body .field-grid>*{min-width:0}
.admin-body .field-checkbox-stack{align-content:start}
.admin-body .checkbox-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.admin-body .checkbox{display:flex;align-items:flex-start;gap:8px;margin:0;color:var(--admin-ink);font-size:14px;line-height:20px}
.admin-body .checkbox input{flex:0 0 auto;margin-top:3px}
.admin-body .editor-panel{width:100%;max-width:none}
.admin-body .editor-panel>form{width:100%;min-width:0}
.admin-body .editor-panel .field-grid{max-width:none}
.admin-body .editor-panel .field textarea{min-height:170px}
.admin-body .field-hint{display:block;margin:8px 0 16px;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .notice{border:1px solid #f0d58b;border-radius:8px;background:var(--admin-warning-soft);color:var(--admin-warning)}

/* 목록 공통: 건수 → 검색/필터 → 추가, 같은 높이와 기준선 */
.admin-body .admin-list-toolbar,.admin-body .media-toolbar{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:16px;margin:0 0 16px;padding:0;border:0;background:transparent}
.admin-body .media-toolbar-count{display:flex;align-items:baseline;gap:6px;color:var(--admin-muted);font-size:14px;line-height:20px;white-space:nowrap}
.admin-body .media-toolbar-count strong{color:var(--admin-ink);font-size:20px;line-height:28px;font-weight:750;font-variant-numeric:tabular-nums}
.admin-body .media-filter-form{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-width:0}
.admin-body .media-search,.admin-body .admin-search{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;min-width:0;max-width:680px;height:42px;min-height:42px;overflow:visible;border:0;border-radius:0;background:transparent}
.admin-body .media-search{flex:1 1 360px}
.admin-body .admin-search{flex:1 1 420px}
.admin-body .media-search input,.admin-body .admin-search input{box-sizing:border-box;min-width:0;width:100%;height:42px;min-height:42px;padding:0 12px;border:1px solid var(--admin-line);border-radius:8px;background:#fff;color:var(--admin-ink);font-size:14px;line-height:20px;outline:0}
.admin-body .media-search .button,.admin-body .admin-search .button{flex:0 0 auto;height:42px;min-height:42px;margin:0;padding:0 14px;border-radius:8px;font-size:14px}
.admin-body .media-filter-control{display:flex;align-items:center;min-width:0}
.admin-body .media-filter-control select,.admin-body .admin-toolbar>select{box-sizing:border-box;height:42px;min-height:42px;min-width:120px;padding:0 32px 0 12px;border:1px solid var(--admin-line);border-radius:8px;background:#fff;color:#4e5968;font-size:14px;line-height:20px}
.admin-body .media-filter-form>.button{height:42px;min-height:42px}
.admin-body .admin-list-toolbar-actions>.button,.admin-body .media-add-button,.admin-body .admin-toolbar>a.button,.admin-body .admin-toolbar>button.button{height:42px;min-height:42px}
.admin-body .admin-search>.button,.admin-body .media-search>.button{height:42px;min-height:42px}
.admin-body .admin-list-toolbar-actions{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:8px;min-width:0}
.admin-body .admin-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:0 0 16px}
.admin-body .admin-toolbar .admin-search{flex:1 1 420px}
.admin-body .filter-chips{display:flex;align-items:center;gap:8px;min-width:0;margin:0 0 16px;padding:0 0 2px;overflow-x:auto;scrollbar-width:thin;white-space:nowrap}
.admin-body .filter-chip{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;box-sizing:border-box;min-height:38px;padding:0 13px;border:1px solid var(--admin-line);border-radius:8px;background:#fff;color:var(--admin-muted);font-size:14px;font-weight:650;line-height:20px;white-space:nowrap;transition:background-color .15s ease,border-color .15s ease,color .15s ease}
.admin-body .filter-chip:hover{border-color:#bfc8d1;background:#f4f6f8;color:var(--admin-ink)}
.admin-body .filter-chip:focus-visible{border-color:var(--admin-accent);outline:3px solid rgba(23,105,210,.2);outline-offset:2px}
.admin-body .filter-chip.active{border-color:var(--admin-accent);background:var(--admin-accent-soft);color:var(--admin-accent);font-weight:750}

/* 표는 식별 정보 → 판단 정보 → 다음 행동 순서. */
.admin-body .admin-table-wrap{width:100%;max-width:100%;min-width:0;overflow-x:auto;border:1px solid var(--admin-line);border-radius:10px;background:#fff;overscroll-behavior-inline:contain}
.admin-body .admin-table{width:100%;min-width:720px;border-collapse:collapse;table-layout:auto}
.admin-body .admin-table th,.admin-body .admin-table td{min-width:0;padding:14px 16px;border-bottom:1px solid var(--admin-line-soft);text-align:center;vertical-align:middle;overflow-wrap:anywhere}
.admin-body .admin-table th{background:#fbfcfd;color:#697584;font-size:13px;font-weight:700;line-height:20px;white-space:nowrap}
.admin-body .admin-table td{color:#4f5d6c;font-size:14px;line-height:21px}
.admin-body .admin-table tbody tr:last-child td{border-bottom:0}
.admin-body .admin-table tbody tr:hover{background:#fbfdff}
.admin-body .admin-table :is(th,td).admin-title-cell{text-align:left}
.admin-body .admin-table .table-title{display:grid;gap:4px;min-width:0;max-width:520px;margin-inline:auto}
.admin-body .admin-table .admin-title-cell .table-title{margin-inline:0}
.admin-body .admin-table .table-title strong{min-width:0;color:var(--admin-ink);font-size:15px;font-weight:700;line-height:21px;overflow-wrap:anywhere}
.admin-body .admin-table .table-title small,.admin-body .admin-table .code-small{min-width:0;color:var(--admin-muted);font-size:13px;line-height:19px;overflow-wrap:anywhere}
.admin-body .admin-table .table-action{display:inline-flex;align-items:center;justify-content:center;min-height:32px;color:#52606d;font-size:14px;font-weight:650;line-height:20px;white-space:nowrap}
.admin-body .admin-table .table-action:hover{text-decoration:underline;text-underline-offset:3px}
.admin-body .admin-table .table-row-actions{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-width:max-content;flex-wrap:nowrap;white-space:nowrap}
.admin-body .admin-table .table-row-actions>*{flex:0 0 auto}
.admin-body .admin-members-table th:last-child,.admin-body .admin-members-table td:last-child{width:160px;min-width:160px}
.admin-body .admin-table .admin-row-check{width:16px;height:16px;accent-color:var(--admin-accent)}
.admin-body .publish-state,.admin-body .status-badge,.admin-body .consent{display:inline-flex;align-items:center;justify-content:center;min-height:26px;padding:0 9px;border-radius:999px;font-size:13px;font-weight:700;line-height:18px;white-space:nowrap}
.admin-body .publish-state.on,.admin-body .status-badge.is-on,.admin-body .status-badge.on,.admin-body .consent.yes{background:var(--admin-success-soft);color:var(--admin-success)}
.admin-body .publish-state.off,.admin-body .status-badge.is-off,.admin-body .status-badge.off,.admin-body .consent.no{background:#f0f2f4;color:#66717d}
.admin-body .publish-state.pending,.admin-body .status-badge.pending{background:var(--admin-warning-soft);color:var(--admin-warning)}
.admin-body .status-badge{border-radius:6px}
.admin-body .pagination{display:flex;align-items:center;justify-content:center;gap:4px;margin:20px 0 0}
.admin-body .pagination a,.admin-body .pagination>span{display:inline-flex;align-items:center;justify-content:center;min-width:36px;height:36px;padding:0 9px;border-radius:7px;color:var(--admin-muted);font-size:13px;font-weight:700;line-height:20px}
.admin-body .pagination a:hover,.admin-body .pagination a.active{background:var(--admin-accent-soft);color:var(--admin-accent)}
.admin-body .pagination>span.disabled{color:#b8c0c8}
.admin-body .empty{min-height:0;margin:0;padding:16px 0;border:0;border-radius:0;background:transparent;color:var(--admin-muted);font-size:14px;line-height:21px;text-align:left}
.admin-body .empty strong{display:block;color:var(--admin-ink);font-size:15px;line-height:22px}
.admin-body .empty p{max-width:60ch;margin:6px 0 0;color:var(--admin-muted);font-size:14px;line-height:21px}
.admin-body .admin-empty{min-height:0!important;margin:0;padding:28px 16px;border:0!important;border-top:1px solid var(--admin-line-soft)!important;border-radius:0!important;background:transparent!important;text-align:left}
.admin-body .admin-empty strong{display:block;color:var(--admin-ink);font-size:15px;line-height:22px}
.admin-body .admin-empty p{max-width:60ch;margin:6px 0 16px;color:var(--admin-muted);font-size:14px;line-height:21px}
.admin-body .compact-empty,.admin-body .compact-empty-note{min-height:0;padding:12px 0;color:var(--admin-muted);font-size:13px;line-height:20px}

/* 대시보드 */
.admin-body .admin-welcome{display:flex;align-items:center;justify-content:space-between;gap:24px;margin:0 0 24px;padding:24px 0;border-bottom:1px solid var(--admin-line)}
.admin-body .admin-welcome h2{margin:0;color:var(--admin-ink);font-size:24px;line-height:32px;font-weight:750;letter-spacing:-.035em}
.admin-body .admin-welcome p:not(.eyebrow){margin:7px 0 0;color:var(--admin-muted);font-size:14px;line-height:22px}
.admin-body .admin-welcome-actions{justify-content:flex-end}
.admin-body .button-count{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;margin-left:4px;padding:0 6px;border-radius:999px;background:rgba(255,255,255,.2);font-size:13px}
.admin-body .dashboard-priority{margin:0 0 24px}
.admin-body .dashboard-section-heading{display:flex;align-items:baseline;justify-content:space-between;gap:16px;margin:0 0 12px}
.admin-body .dashboard-section-heading h2{margin:0;color:var(--admin-ink);font-size:20px;line-height:28px;font-weight:750}
.admin-body .dashboard-section-heading .text-link{color:var(--admin-accent);font-size:14px;font-weight:700}
.admin-body .dashboard-status-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0}
.admin-body .dashboard-status-stats .stat{display:grid;align-content:start;gap:4px;min-width:0;padding:18px;border:1px solid var(--admin-line);border-radius:10px;background:#fff}
.admin-body .dashboard-status-stats .stat-label{color:#52606d;font-size:14px;line-height:20px;overflow-wrap:anywhere}
.admin-body .dashboard-status-stats .stat strong{margin:5px 0 0;color:var(--admin-ink);font-size:30px;line-height:36px;font-weight:750;font-variant-numeric:tabular-nums}
.admin-body .dashboard-status-stats .stat small{min-height:20px;color:var(--admin-muted);font-size:13px;line-height:20px;overflow-wrap:anywhere}
.admin-body .dashboard-status-stats .stat-action{margin-top:3px;color:var(--admin-accent);font-size:13px;line-height:20px;font-weight:700}
.admin-body .admin-dashboard-grid{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(340px,.65fr);align-items:start;gap:16px}
.admin-body .dashboard-recent-panel,.admin-body .dashboard-content-panel{min-width:0}
.admin-body .dashboard-recent-panel .admin-table-wrap{overflow-x:hidden}
.admin-body .dashboard-recent-panel .admin-table{min-width:0;table-layout:fixed}
.admin-body .dashboard-recent-panel .admin-table th:nth-child(2),.admin-body .dashboard-recent-panel .admin-table td:nth-child(2){width:96px;white-space:nowrap}
.admin-body .dashboard-recent-panel .admin-table th:nth-child(3),.admin-body .dashboard-recent-panel .admin-table td:nth-child(3){width:100px;white-space:nowrap}
.admin-body .dashboard-recent-panel .admin-table th:nth-child(4),.admin-body .dashboard-recent-panel .admin-table td:nth-child(4){width:140px;white-space:nowrap}
.admin-body .dashboard-recent-panel .admin-table th:nth-child(5),.admin-body .dashboard-recent-panel .admin-table td:nth-child(5){width:58px;white-space:nowrap}
.admin-body .dashboard-content-panel .content-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.admin-body .dashboard-content-panel .content-metric{display:grid;align-content:start;gap:4px;min-width:0;min-height:104px;padding:14px;border:1px solid var(--admin-line);border-radius:9px;background:#fff}
.admin-body .dashboard-content-panel .content-metric:hover{border-color:#b9d3f2;background:#fbfdff}
.admin-body .dashboard-content-panel .content-metric-name{min-width:0;overflow:hidden;color:#465464;font-size:14px;font-weight:700;line-height:20px;text-overflow:ellipsis;white-space:nowrap}
.admin-body .dashboard-content-panel .content-metric-total,.admin-body .dashboard-content-panel .content-metric-published{display:flex;align-items:baseline;justify-content:space-between;gap:8px;color:var(--admin-muted);font-size:13px;line-height:20px;white-space:nowrap}
.admin-body .dashboard-content-panel .content-metric-total strong{color:var(--admin-accent);font-size:24px;line-height:30px;font-weight:750;font-variant-numeric:tabular-nums}
.admin-body .dashboard-content-panel .content-metric-published b{color:#52606d;font-size:14px;line-height:20px}

/* 설정·기능 구성 */
.admin-body .admin-settings-tabs,.admin-body .board-settings-tabs{display:flex;align-items:center;gap:4px;min-width:0;margin:0 0 24px;padding:0 0 8px;border-bottom:1px solid var(--admin-line);overflow-x:auto;white-space:nowrap;scrollbar-width:thin}
.admin-body .board-settings-panel.is-hidden{display:none!important}
.admin-body .admin-settings-tab,.admin-body .board-settings-tab{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;min-height:38px;padding:0 13px;border-radius:7px;color:var(--admin-muted);font-size:14px;font-weight:650;line-height:20px}
.admin-body .admin-settings-tab:hover,.admin-body .board-settings-tab:hover{background:#f1f5f9;color:var(--admin-accent)}
.admin-body .admin-settings-tab.is-active,.admin-body .board-settings-tab.is-active{background:var(--admin-accent-soft);color:var(--admin-accent);font-weight:750}
.admin-body .settings-content,.admin-body .admin-settings-panel,.admin-body .settings-panel{min-width:0}
.admin-body .settings-panel,.admin-body .inquiry-settings-panel{width:100%;max-width:760px;padding:24px;border:1px solid var(--admin-line);border-radius:10px;background:#fff}
.admin-body .settings-section{margin:0;padding:0 0 24px;border-bottom:1px solid var(--admin-line-soft)}
.admin-body .settings-section+.settings-section{padding-top:24px}
.admin-body .settings-section:last-of-type{padding-bottom:0;border-bottom:0}
.admin-body .settings-section-heading{margin:0 0 18px;padding:0}
.admin-body .settings-section-heading h3{margin:0;color:var(--admin-ink);font-size:18px;line-height:26px;font-weight:750}
.admin-body .settings-section-heading p{margin:5px 0 0;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .settings-state-note{margin:0 0 16px;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .settings-state-note.is-enabled{color:var(--admin-success)}
.admin-body .admin-conditional-settings{padding:0;border-bottom:1px solid var(--admin-line-soft)}
.admin-body .admin-conditional-settings summary{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 0;color:var(--admin-ink);cursor:pointer;list-style:none}
.admin-body .admin-conditional-settings summary::-webkit-details-marker{display:none}
.admin-body .admin-conditional-settings summary>span:first-child{display:grid;gap:3px;min-width:0}
.admin-body .admin-conditional-settings summary strong{font-size:15px;line-height:21px}
.admin-body .admin-conditional-settings summary small{color:var(--admin-muted);font-size:13px;line-height:19px}
.admin-body .settings-summary-action{color:var(--admin-accent);font-size:13px;font-weight:700;white-space:nowrap}
.admin-body .admin-conditional-settings[open] .settings-section-content{padding:8px 0 16px}
.admin-body .admin-toggle-list{display:grid;gap:8px}
.admin-body .admin-toggle{display:flex;align-items:center;gap:10px;min-height:44px;cursor:pointer}
.admin-body .admin-toggle:focus-within{outline:3px solid rgba(23,105,210,.2);outline-offset:3px;border-radius:8px}
.admin-body .admin-toggle-list .admin-toggle{display:flex;align-items:center;justify-content:space-between;min-height:52px;padding:0 14px;border:1px solid var(--admin-line);border-radius:8px;background:#fff}
.admin-body .admin-settings-page .admin-toggle-list .admin-toggle{justify-content:flex-start}
.admin-body .admin-settings-page .admin-toggle-list .admin-toggle-label{order:1;margin-right:auto}
.admin-body .admin-settings-page .admin-toggle-list .admin-toggle-track{order:2;margin-left:auto}
.admin-body .admin-toggle-list .admin-toggle-label{color:var(--admin-ink);font-size:14px;font-weight:700}
.admin-body .admin-toggle-track{display:inline-flex;align-items:center;width:42px;height:24px;padding:3px;border-radius:999px;background:#cbd2d9;cursor:pointer}
.admin-body .admin-toggle-thumb{width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(25,33,43,.2);transition:transform .15s ease}
.admin-body .admin-toggle input:checked~.admin-toggle-track{background:var(--admin-accent)}
.admin-body .admin-toggle input:checked~.admin-toggle-track .admin-toggle-thumb{transform:translateX(18px)}
.admin-body .admin-toggle input{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%)}
.admin-body .module-config-panel{width:100%;max-width:none!important;margin:0;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important}
.admin-body .module-config-panel .module-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.admin-body .module-config-panel .module-card{display:flex;min-width:0;flex-direction:column;align-items:stretch;gap:20px;padding:20px;border:1px solid var(--admin-line);border-radius:10px;background:#fff}
.admin-body .module-config-panel .module-toggle-label{display:flex;min-width:0;flex:1 1 auto;flex-direction:column;align-items:stretch;gap:16px;cursor:pointer}
.admin-body .module-config-panel .module-toggle-copy{display:grid;min-width:0;gap:6px}
.admin-body .module-config-panel .module-toggle-copy>strong{min-width:0;color:var(--admin-ink);font-size:17px;line-height:24px;overflow-wrap:anywhere}
.admin-body .module-config-panel .module-toggle-copy>small{min-width:0;color:var(--admin-muted);font-size:14px;line-height:21px;overflow-wrap:anywhere}
.admin-body .module-config-panel .module-toggle-control{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;white-space:nowrap}
.admin-body .module-config-panel .module-state{display:inline-flex;align-items:center;min-height:28px;padding:0 8px;border-radius:7px;background:var(--admin-success-soft);color:var(--admin-success);font-size:13px;font-weight:700}
.admin-body .module-config-panel .module-card.disabled .module-state,.admin-body .module-config-panel .module-toggle-control>input:not(:checked)~.module-state{background:#f0f2f4;color:#66717d}
.admin-body .module-config-panel .module-state-label{display:none}
.admin-body .module-config-panel .module-toggle-control>input:checked~.module-state .module-state-on{display:inline}
.admin-body .module-config-panel .module-toggle-control>input:not(:checked)~.module-state .module-state-off{display:inline}
.admin-body .module-config-panel .module-switch-track{display:inline-flex;align-items:center;width:42px;height:24px;padding:3px;border-radius:999px;background:#cbd2d9;cursor:pointer}
.admin-body .module-config-panel .module-switch-thumb{width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(25,33,43,.2);transition:transform .15s ease}
.admin-body .module-config-panel .module-toggle-control>input{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%)}
.admin-body .module-config-panel .module-toggle-control>input:checked~.module-switch-track{background:var(--admin-accent)}
.admin-body .module-config-panel .module-toggle-control>input:checked~.module-switch-track .module-switch-thumb{transform:translateX(18px)}
.admin-body .module-config-panel .module-row-action{display:flex;align-items:center;justify-content:flex-start;min-width:0;padding-top:12px;border-top:1px solid var(--admin-line-soft)}
.admin-body .module-config-panel .module-row-action .button{height:auto;min-height:32px;padding:0;border:0;background:transparent;color:var(--admin-accent);font-size:13px}
.admin-body .module-config-panel .module-ready{color:var(--admin-faint);font-size:13px;white-space:nowrap}

/* 게시글 작성·편집 */
.admin-body .admin-editor-form{width:100%;min-width:0}
.admin-body .admin-editor-form .admin-editor-layout{display:grid;grid-template-columns:minmax(0,1fr) 320px;align-items:start;gap:24px;width:100%;max-width:var(--admin-page-max)}
.admin-body .admin-editor-form .admin-editor-main,.admin-body .admin-editor-form .admin-inspector{min-width:0}
.admin-body .admin-editor-form .admin-inspector{display:grid;align-content:start;gap:16px}
.admin-body .admin-editor-form .admin-inspector .panel{margin:0;padding:20px}
.admin-body .admin-editor-form .admin-inspector .panel-heading{margin-bottom:16px}
.admin-body .admin-editor-form .admin-inspector .panel-heading h3{font-size:16px;line-height:22px}
.admin-body .admin-editor-form .image-panel{display:grid;gap:0}
.admin-body .admin-editor-form .image-panel .panel-heading{margin-bottom:14px}
.admin-body .admin-editor-form .image-key-field{display:none}
.admin-body .image-preview-box{display:grid;place-items:center;box-sizing:border-box;width:100%;aspect-ratio:16/9;min-height:132px;overflow:hidden;margin:0 0 18px;border:1px solid var(--admin-line);border-radius:8px;background:#f4f6f8}
.admin-body .image-preview-box.is-empty{background:#f8f9fa}
.admin-body .image-preview-box .image-preview{display:block;width:100%;height:100%;object-fit:contain}
.admin-body .image-preview-empty{color:var(--admin-faint);font-size:13px;line-height:20px}
.admin-body .image-preview-box:not(.is-empty) .image-preview-empty{display:none}
.admin-body .image-panel-actions{display:flex;justify-content:flex-end;min-height:34px;margin:-8px 0 14px}
.admin-body .image-panel-actions:has([hidden]){display:none}
.admin-body .admin-editor-form .media-panel{display:grid;gap:22px}
.admin-body .media-panel .panel-heading{margin-bottom:0}
.admin-body .media-role-block{display:grid;gap:10px;min-width:0}
.admin-body .media-role-block+.media-role-block{padding-top:20px;border-top:1px solid var(--admin-line-soft)}
.admin-body .media-role-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;min-width:0}
.admin-body .media-role-heading strong{color:var(--admin-ink);font-size:13px;line-height:20px}
.admin-body .media-role-heading span{overflow:hidden;color:var(--admin-muted);font-size:12px;line-height:18px;text-overflow:ellipsis;white-space:nowrap}
.admin-body .media-preview-button{display:block;width:100%;padding:0;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer}
.admin-body .media-preview-button:focus-visible{outline:2px solid var(--admin-accent);outline-offset:3px;border-radius:9px}
.admin-body .media-preview-button .image-preview-box{margin:0;transition:border-color .16s ease,background .16s ease}
.admin-body .media-preview-button:hover .image-preview-box{border-color:#a9c9ef;background:var(--admin-accent-soft)}
.admin-body .media-attachment-list{display:grid;gap:7px;min-width:0}
.admin-body .media-attachments-empty{margin:0;padding:14px;border:1px dashed var(--admin-line);border-radius:8px;color:var(--admin-muted);font-size:12px;line-height:18px;text-align:center}
.admin-body .media-attachments-empty.is-error{border-color:#e4b9b5;color:#a63026}
.admin-body .media-attachment-item{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;gap:8px;min-width:0;padding:9px 0;border-bottom:1px solid var(--admin-line-soft)}
.admin-body .media-attachment-item:last-child{border-bottom:0}
.admin-body .media-attachment-icon{display:inline-grid;place-items:center;min-width:34px;height:26px;padding:0 5px;border-radius:5px;background:var(--admin-accent-soft);color:var(--admin-accent);font-size:10px;font-weight:800;letter-spacing:.02em}
.admin-body .media-attachment-name{min-width:0;overflow:hidden;color:var(--admin-ink);font-size:12px;line-height:18px;text-overflow:ellipsis;white-space:nowrap}
.admin-body a.media-attachment-name:hover{text-decoration:underline;text-underline-offset:3px}
.admin-body .media-attachment-meta{color:var(--admin-muted);font-size:11px;line-height:17px;white-space:nowrap}
.admin-body .media-add-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;width:100%}
.admin-body .media-add-button svg{width:15px;height:15px}
.admin-body .media-role-block>small{color:var(--admin-muted);font-size:12px;line-height:18px}
.admin-body .image-upload-control{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-width:0}
.admin-body .image-upload-control .file-picker{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:34px;padding:0 11px;border:1px solid var(--admin-line);border-radius:7px;background:#fff;color:#4e5968;font-size:13px;font-weight:700;line-height:18px;cursor:pointer}
.admin-body .image-upload-control .file-picker:hover{border-color:#bfc8d1;background:#f4f6f8;color:var(--admin-ink)}
.admin-body .image-upload-control .file-picker-input{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%)}
.admin-body .image-file-name{min-width:0;flex:1 1 120px;color:var(--admin-muted);font-size:13px;line-height:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.admin-body .post-attachment-field .attachment-upload-control{width:100%;flex-wrap:nowrap}
.admin-body .post-attachment-field .attachment-upload-control .image-file-name{flex:1 1 0}
.admin-body .post-attachment-field .attachment-upload-control .button{margin-left:auto}
.admin-body .post-attachment-field>small{display:block;margin-top:8px;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .admin-editor-form .editor-primary-fields>.field{margin-bottom:20px}
.admin-body .editor-note{display:grid;gap:3px;margin:0 0 20px;padding:14px 16px;border:1px solid #c8def5;border-radius:8px;background:#f1f7ff;color:#536b84}
.admin-body .editor-note strong{color:var(--admin-accent);font-size:14px;line-height:20px}
.admin-body .editor-note span{font-size:14px;line-height:21px}
.admin-body .editor-note-warning{border-color:#f0d58b;background:var(--admin-warning-soft)}
.admin-body .editor-note-warning strong{color:var(--admin-warning)}
.admin-body .editor-secondary-settings{margin:8px 0 20px;border:1px solid var(--admin-line);border-radius:8px;background:#fff}
.admin-body .editor-secondary-settings summary{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;color:var(--admin-ink);font-size:14px;font-weight:700;cursor:pointer;list-style:none}
.admin-body .editor-secondary-settings summary::-webkit-details-marker{display:none}
.admin-body .editor-secondary-settings summary span{color:var(--admin-muted);font-size:13px;font-weight:600}
.admin-body .editor-secondary-settings[open]{padding-bottom:4px}
.admin-body .editor-secondary-settings[open]>.field,.admin-body .editor-secondary-settings[open]>.field-grid{margin-inline:16px}
.admin-body .editor-excerpt{min-height:112px!important}
.admin-body .editor-status-actions{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin-left:auto}
.admin-body .editor-status-actions .form-message:empty{display:none}
.admin-body .editor-status-actions .form-message{flex:1 0 100%;margin:0;text-align:right}
.admin-body .admin-editor-form .admin-inspector .panel:has(.editor-status-actions)>.panel-heading{gap:8px}
.admin-body .admin-editor-form .admin-inspector .panel:has(.editor-status-actions)>.panel-heading h3{flex:0 0 auto;white-space:nowrap}
.admin-body .editor-form-actions{justify-content:flex-start;min-height:40px}
.admin-body .editor-form-actions .form-message{margin:0}
.admin-body .post-schedule-field[hidden]{display:none!important}
.admin-body .rich-editor{min-width:0;overflow:visible;border:1px solid var(--admin-line);border-radius:8px;background:#fff}
.admin-body .rich-editor-toolbar{display:flex;align-items:center;min-width:0;width:100%;gap:4px;flex-wrap:wrap;overflow:visible;padding:7px 8px;border-bottom:1px solid var(--admin-line-soft);background:#fbfcfd}
.admin-body .rich-editor-toolbar .ql-formats{display:flex;align-items:center;min-width:0;gap:4px;margin:0}
.admin-body .rich-editor-toolbar .rich-editor-advanced{display:flex}
.admin-body .rich-editor-toolbar select{box-sizing:border-box;width:auto!important;height:30px;min-height:30px;padding:0 24px 0 8px;border:1px solid var(--admin-line);border-radius:6px;background:#fff;color:#465464;font-size:13px;line-height:18px}
.admin-body .rich-editor-button{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;min-height:30px;padding:0;border:1px solid var(--admin-line);border-radius:6px;background:#fff;color:#465464;cursor:pointer}
.admin-body .rich-editor-button:hover,.admin-body .rich-editor-button.is-active,.admin-body .rich-editor-button.ql-active{border-color:#a9c9ef;background:var(--admin-accent-soft);color:var(--admin-accent)}
.admin-body .rich-editor-icon{display:block;width:16px;height:16px;pointer-events:none}
.admin-body .rich-editor-divider{width:1px;height:18px;margin:0 3px;background:var(--admin-line)}
.admin-body .rich-editor-surface{min-height:360px;padding:0;color:var(--admin-ink);background:#fff;font-size:15px;line-height:1.8;overflow-wrap:anywhere}
.admin-body .rich-editor-surface .ql-editor{min-height:360px;padding:18px 20px;outline:none;color:var(--admin-ink);font-size:15px;line-height:1.8;overflow-wrap:anywhere}
.admin-body .rich-editor-surface .ql-editor:focus{box-shadow:inset 0 0 0 2px rgba(23,105,210,.14)}
.admin-body .rich-editor-surface p{margin:0 0 12px}
.admin-body .rich-editor-surface h2,.admin-body .rich-editor-surface h3,.admin-body .rich-editor-surface h4{margin:18px 0 10px;line-height:1.35}
.admin-body .rich-editor-surface img{display:block;max-width:100%;height:auto;margin:14px 0;border-radius:6px}
.admin-body .rich-editor-source{display:block;box-sizing:border-box;width:100%;min-height:360px;padding:18px 20px;border:0;outline:0;resize:vertical;color:var(--admin-ink);background:#fff;font:13px/1.7 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow-wrap:anywhere}
.admin-body .rich-editor-source[hidden],.admin-body .rich-editor-surface[hidden],.admin-body .rich-editor-value{display:none!important}
.admin-body .rich-editor-toolbar:has([data-rich-source-toggle][aria-pressed="true"])>:not(:has([data-rich-source-toggle])),
.admin-body .rich-editor-toolbar:has([data-rich-source-toggle][aria-pressed="true"])>:has([data-rich-source-toggle])>:not([data-rich-source-toggle]){display:none}
.admin-body .rich-editor-footer{display:flex;justify-content:space-between;gap:12px;padding:7px 12px;border-top:1px solid var(--admin-line-soft);color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .editor-secondary-settings+.custom-fields-section,.admin-body .custom-fields-section{margin-top:20px;padding-top:20px;border-top:1px solid var(--admin-line)}

/* 문의 상세와 상태 흐름 */
.admin-body .status-flow{display:grid;grid-template-columns:minmax(210px,240px) minmax(0,1fr);align-items:center;gap:20px;min-width:0;margin:0 0 24px;padding:16px 18px;border:1px solid var(--admin-line);border-radius:10px;background:#fff}
.admin-body .status-flow-summary{min-width:0;padding-right:20px;border-right:1px solid var(--admin-line)}
.admin-body .status-flow-summary>span{display:block;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .status-flow-summary strong{display:block;margin-top:2px;color:var(--admin-ink);font-size:20px;line-height:28px;font-weight:750}
.admin-body .status-flow-summary p{margin:4px 0 0;color:var(--admin-muted);font-size:13px;line-height:20px;overflow-wrap:anywhere}
.admin-body .status-flow-steps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:0;padding:0;list-style:none}
.admin-body .status-flow-steps .status-step{position:relative;display:flex;align-items:center;gap:8px;min-width:0;color:#9aa4ae;font-size:13px;font-weight:700;line-height:20px}
.admin-body .status-flow-steps .status-step:not(:last-child)::after{content:"";height:1px;flex:1;margin:0 4px;background:var(--admin-line)}
.admin-body .status-flow-steps .status-step i{display:grid;place-items:center;flex:0 0 28px;width:28px;height:28px;border-radius:50%;background:#eef1f4;color:#89939e;font-style:normal;font-size:13px}
.admin-body .status-flow-steps .status-step.done{color:var(--admin-accent)}
.admin-body .status-flow-steps .status-step.done i{background:var(--admin-accent-soft);color:var(--admin-accent)}
.admin-body .status-flow-steps .status-step.current{color:var(--admin-ink)}
.admin-body .status-flow-steps .status-step.current i{background:var(--admin-accent);color:#fff}
.admin-body .inquiry-detail{display:grid;grid-template-columns:minmax(0,1fr) 360px;align-items:start;gap:20px;min-width:0}
.admin-body .inquiry-detail>div,.admin-body .inquiry-detail>aside{min-width:0}
.admin-body .inquiry-detail>aside{position:sticky;top:24px}
.admin-body .panel>form+.history-list,.admin-body .panel>form+p.muted{margin-top:16px;padding-top:14px;border-top:1px solid var(--admin-line-soft)}
.admin-body .inquiry-content-panel,.admin-body .inquiry-reply-panel,.admin-body .inquiry-process-panel,.admin-body .inquiry-client-panel{min-width:0}
.admin-body .message-box{min-width:0;padding:16px;border-radius:8px;background:#f5f7f9;color:#314151;white-space:pre-wrap;overflow-wrap:anywhere}
.admin-body .reply-editor{margin:0 0 12px;padding:16px;border:1px solid var(--admin-line);border-radius:8px;background:#fbfdff}
.admin-body .reply-meta{display:flex;justify-content:space-between;gap:12px;margin:0 0 10px;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .reply-new{margin-top:18px;padding-top:18px;border-top:1px solid var(--admin-line-soft)}
.admin-body .inquiry-reply-empty{margin:0 0 8px;color:var(--admin-muted);font-size:14px;line-height:21px}
.admin-body .inquiry-reply-panel .field,.admin-body .inquiry-process-panel .field{width:100%;min-width:0}
.admin-body .inquiry-reply-panel textarea,.admin-body .inquiry-process-panel textarea{width:100%;min-width:0;min-height:220px;resize:vertical}
.admin-body .inquiry-process-panel form+form{margin-top:20px;padding-top:20px;border-top:1px solid var(--admin-line-soft)}
.admin-body .inquiry-process-panel form+form textarea{min-height:170px}
.admin-body .contact-list{margin:0}
.admin-body .contact-list>div{display:grid;grid-template-columns:112px minmax(0,1fr);gap:16px;min-width:0;padding:12px 0;border-bottom:1px solid var(--admin-line-soft)}
.admin-body .contact-list>div:last-child{border-bottom:0}
.admin-body .contact-list dt{color:var(--admin-muted);font-size:13px;line-height:20px;font-weight:700}
.admin-body .contact-list dd{min-width:0;margin:0;color:#314151;font-size:14px;line-height:21px;font-weight:650;overflow-wrap:anywhere}
.admin-body .order-item-list{display:grid;gap:10px;margin:0 0 16px}
.admin-body .order-item-list>div{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 16px;border:1px solid var(--admin-line-soft);border-radius:var(--admin-control-radius);background:var(--admin-surface,#f8fafc)}
.admin-body .order-item-main{display:grid;gap:3px;min-width:0}
.admin-body .order-item-main strong{font-size:15px;line-height:22px;color:var(--admin-ink);font-weight:700}
.admin-body .order-item-main small{font-size:12px;line-height:18px;color:var(--admin-muted);font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.admin-body .order-item-price{flex:0 0 auto;font-size:14px;line-height:20px;font-weight:700;color:var(--admin-ink);font-variant-numeric:tabular-nums;white-space:nowrap}
.admin-body .order-payment-ref{display:block;margin-top:2px;font-size:12px;font-weight:500;color:var(--admin-muted);font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.admin-body .booking-order-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px;padding-top:16px;border-top:1px solid var(--admin-line-soft)}
.admin-body .status-history{display:grid;gap:0;margin:0;padding:0;list-style:none}
.admin-body .status-history li{display:grid;gap:3px;padding:11px 0;border-bottom:1px solid var(--admin-line-soft)}
.admin-body .status-history li:last-child{border-bottom:0}
.admin-body .status-history strong{font-size:14px;line-height:20px}
.admin-body .status-history span{color:var(--admin-muted);font-size:13px;line-height:19px}

/* 게시판 설정·회원 상세 드로어 */
.admin-body.admin-drawer-open{overflow:hidden}
.admin-body .admin-drawer[hidden],.admin-body .media-library-dialog[hidden]{display:none!important}
.admin-body .admin-drawer{position:fixed;inset:0;z-index:1160;pointer-events:none}
.admin-body .admin-drawer-backdrop{position:absolute;inset:0;background:rgba(18,25,33,.58);opacity:0;pointer-events:none;transition:opacity .28s ease}
.admin-body .admin-drawer-panel{position:absolute;top:0;right:0;z-index:1;display:flex;flex-direction:column;width:min(640px,calc(100vw - 32px));min-width:40vw;height:100%;max-width:100vw;border-left:1px solid var(--admin-line);background:#fff;box-shadow:-16px 0 32px rgba(18,25,33,.16);transform:translateX(100%);transition:transform .28s cubic-bezier(.22,1,.36,1);will-change:transform;pointer-events:auto}
.admin-body .admin-drawer.is-open .admin-drawer-backdrop{opacity:1;pointer-events:auto}
.admin-body .admin-drawer.is-open .admin-drawer-panel{transform:translateX(0)}
.admin-body .admin-drawer-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex:0 0 auto;padding:20px 24px 18px;border-bottom:1px solid var(--admin-line)}
.admin-body .admin-drawer-head h3{margin:0;color:var(--admin-ink);font-size:20px;line-height:28px;font-weight:750}
.admin-body .admin-drawer-close{display:grid;place-items:center;box-sizing:border-box;flex:0 0 40px;width:40px;height:40px;padding:0;border:1px solid var(--admin-line);border-radius:var(--admin-control-radius);background:#fff;color:var(--admin-muted)}
.admin-body .admin-drawer-close:hover{background:#f4f6f8;color:var(--admin-ink)}
.admin-body .admin-drawer-close svg{width:17px;height:17px}
.admin-body .admin-drawer-body{min-width:0;overflow:auto;padding:24px}
.admin-body .admin-drawer-body>form,.admin-body .admin-drawer-body .board-settings-drawer-panels{min-width:0}
.admin-body .admin-drawer-body form{display:grid;gap:0}
.admin-body .admin-drawer-body .field-grid{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:18px}
.admin-body .admin-drawer-body .field{min-width:0}
.admin-body .admin-drawer-body .field small{overflow-wrap:anywhere}
.admin-body .admin-drawer-body>form>.form-actions{position:sticky;bottom:-1px;z-index:2;margin:24px -24px -24px;padding:18px 24px 24px;border-top:1px solid var(--admin-line);background:#fff}
.admin-body .admin-drawer-body .board-settings-tabs{margin:0 0 20px}
.admin-body .admin-drawer-panel:has(.board-settings-panel:not(.is-hidden)[data-tab="permissions"]),.admin-body .admin-drawer-panel:has(.board-settings-panel:not(.is-hidden)[data-tab="features"]),.admin-body .admin-drawer-panel:has(.board-settings-panel:not(.is-hidden)[data-tab="display"]),.admin-body .admin-drawer-panel:has(.board-settings-panel:not(.is-hidden)[data-tab="fields"]){width:min(760px,calc(100vw - 32px))}
.admin-body .admin-drawer-panel:has(.board-settings-panel:not(.is-hidden)[data-tab="basic"]),.admin-body .admin-drawer-panel:has(.board-settings-panel:not(.is-hidden)[data-tab="seo"]){width:min(560px,calc(100vw - 32px))}
.admin-body .drawer-form-note{margin:0 0 16px;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .drawer-meta-fields{display:grid;gap:16px;margin-top:24px;padding-top:24px;border-top:1px solid var(--admin-line-soft)}
.admin-body .drawer-profile{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin:0 0 16px;padding:16px;border:1px solid var(--admin-line);border-radius:8px;background:#fbfcfd}
.admin-body .drawer-profile>div{display:grid;gap:3px;min-width:0}
.admin-body .drawer-profile strong{color:var(--admin-ink);font-size:17px;line-height:24px;overflow-wrap:anywhere}
.admin-body .drawer-profile span:not(.publish-state){color:var(--admin-muted);font-size:13px;line-height:19px;overflow-wrap:anywhere}
.admin-body .drawer-section{margin:0 0 12px;padding:16px;border:1px solid var(--admin-line);border-radius:8px;background:#fff}
.admin-body .drawer-section:last-child{margin-bottom:0}
.admin-body .drawer-section .panel-heading{margin-bottom:12px}
.admin-body .drawer-section .panel-heading h4{margin:0;font-size:16px;line-height:22px}
.admin-body .drawer-section .contact-list>div{padding:10px 0}
.admin-body .admin-drawer-body .drawer-section .form-actions{position:static;margin:24px 0 0;padding:18px 0 0;border-top:1px solid var(--admin-line-soft);background:transparent}
.admin-body .admin-account-info .contact-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:20px}
.admin-body .admin-extra-info:has(.compact-empty-note){padding-top:12px;padding-bottom:12px}
.admin-body .board-settings-section-head{margin:0 0 18px}
.admin-body .board-settings-section-head h3{margin:0;color:var(--admin-ink);font-size:18px;line-height:26px}
.admin-body .board-settings-section-head p{margin:5px 0 0;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .board-field-locked{margin:0 0 20px;padding:14px;border:1px solid var(--admin-line);border-radius:8px;background:#f8fafb}
.admin-body .board-field-locked h4,.admin-body .board-field-new h4{margin:0 0 10px;color:var(--admin-ink);font-size:15px;line-height:21px}
.admin-body .board-field-locked-list{display:flex;flex-wrap:wrap;gap:6px;color:var(--admin-muted);font-size:13px}
.admin-body .board-field-locked-list span{padding:4px 8px;border-radius:5px;background:#eef1f4}
.admin-body .board-field-list{display:grid;gap:8px}
.admin-body .board-field-row{min-width:0;padding:16px;border:1px solid var(--admin-line);border-radius:8px;background:#fff}
.admin-body .board-field-row.is-disabled{background:#fafafa;opacity:.78}
.admin-body .board-field-row-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;min-width:0}
.admin-body .board-field-row-title{display:flex;align-items:center;flex-wrap:wrap;gap:7px;min-width:0}
.admin-body .board-field-row-title strong{color:var(--admin-ink);font-size:15px;line-height:21px}
.admin-body .board-field-row-title code{max-width:260px;overflow:hidden;color:var(--admin-muted);font-size:13px;text-overflow:ellipsis;white-space:nowrap}
.admin-body .board-field-row-actions{display:flex;flex:0 0 auto;gap:6px}
.admin-body .board-field-row-meta{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:8px;color:var(--admin-muted);font-size:13px;line-height:19px}
.admin-body .board-field-details{margin-top:14px;border-top:1px solid var(--admin-line-soft)}
.admin-body .board-field-details>summary{padding:12px 0 0;color:var(--admin-accent);font-size:13px;font-weight:700;cursor:pointer;list-style:none}
.admin-body .board-field-details>summary::-webkit-details-marker{display:none}
.admin-body .board-field-editor{margin-top:14px;padding-top:2px}
.admin-body .board-field-new{margin-top:20px;padding-top:20px;border-top:1px solid var(--admin-line)}
.admin-body .board-field-empty{margin:0;padding:16px 0;color:var(--admin-muted);font-size:13px;line-height:20px}

/* 미디어: 목록에서는 식별 정보·사용 여부만 먼저 보여준다. */
.admin-body .media-library{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;min-width:0}
.admin-body .media-card{display:flex;flex-direction:column;min-width:0;overflow:hidden;border:1px solid var(--admin-line);border-radius:9px;background:#fff}
.admin-body .media-card-open{display:block;width:100%;min-width:0;padding:0;border:0;border-radius:8px 8px 0 0;background:#fff;color:inherit;text-align:left;cursor:pointer}
.admin-body .media-card-open:focus-visible{outline:3px solid rgba(23,105,210,.3);outline-offset:-3px}
.admin-body .media-card-preview{display:grid;place-items:center;box-sizing:border-box;width:100%;aspect-ratio:4/3;overflow:hidden;background:#f1f3f5}
.admin-body .media-card-preview img{width:100%;height:100%;min-width:0;min-height:0;padding:8px;object-fit:contain}
.admin-body .media-card-file-icon{display:grid;place-items:center;align-content:center;gap:8px;width:100%;height:100%;color:var(--admin-accent)}
.admin-body .media-card-file-icon svg{width:38px;height:38px}
.admin-body .media-card-file-icon strong{font-size:13px;letter-spacing:.03em}
.admin-body .media-card-body{display:grid;gap:4px;min-width:0;padding:12px 13px 0}
.admin-body .media-card-body>strong{min-width:0;color:var(--admin-ink);font-size:14px;line-height:20px;overflow-wrap:anywhere;word-break:break-word}
.admin-body .media-card-body>span{min-width:0;color:var(--admin-muted);font-size:13px;line-height:19px;overflow-wrap:anywhere}
.admin-body .media-card-body>.media-card-status{display:inline-flex;align-items:center;justify-self:start;min-height:24px;padding:0 8px;border-radius:7px;background:#f0f2f4;color:#66717d;font-size:13px;font-weight:700;line-height:18px}
.admin-body .media-card-body>.media-card-status.is-used{background:var(--admin-warning-soft);color:var(--admin-warning)}
.admin-body .media-card>.row-actions{display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-width:0;padding:10px 13px 13px}
.admin-body .media-card>.row-actions .button{height:34px;min-height:34px;padding:0 10px;font-size:13px}
.admin-body .media-card>.row-actions [data-copy]{color:#4e5968}
.admin-body .media-card>.row-actions [data-media-delete]:disabled{border-color:#d6dbe0;background:#f0f2f4;color:#7d8996;cursor:not-allowed}
.admin-body .media-upload-panel{width:100%;max-width:520px}
.admin-body .media-detail-image-placeholder{padding:24px;color:var(--admin-muted);font-size:14px;line-height:21px}
.admin-body .media-detail-file-icon{display:grid;place-items:center;align-content:center;gap:10px;height:220px;color:var(--admin-accent)}
.admin-body .media-detail-file-icon svg{width:52px;height:52px}
.admin-body .media-detail-file-icon strong{font-size:15px;letter-spacing:.04em}
.admin-body .media-detail-drawer[hidden]{display:none!important}
.admin-body.media-detail-open{overflow:hidden}
.admin-body .media-detail-drawer{position:fixed;inset:0;z-index:1100;display:block;pointer-events:none}
.admin-body .media-detail-drawer.is-expanded{pointer-events:auto}
.admin-body .media-detail-backdrop{position:absolute;inset:0;background:rgba(18,25,33,.34);opacity:0;pointer-events:none;transition:opacity .28s ease}
.admin-body .media-detail-panel{position:absolute;top:0;right:0;display:flex;flex-direction:column;box-sizing:border-box;width:min(520px,100vw);min-width:40vw;height:100%;overflow:hidden;border-left:1px solid var(--admin-line);background:#fff;box-shadow:-12px 0 32px rgba(18,25,33,.16);transform:translateX(100%);transition:transform .28s cubic-bezier(.22,1,.36,1);will-change:transform}
.admin-body.media-detail-open .media-detail-drawer{pointer-events:auto}
.admin-body .media-detail-drawer.is-open .media-detail-backdrop{opacity:1;pointer-events:auto}
.admin-body .media-detail-drawer.is-open .media-detail-panel{transform:translateX(0)}
.admin-body .media-detail-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex:0 0 auto;padding:20px 24px;border-bottom:1px solid var(--admin-line)}
.admin-body .media-detail-head h3{margin:0;color:var(--admin-ink);font-size:20px;line-height:28px;overflow-wrap:anywhere}
.admin-body .media-detail-head .eyebrow{display:block;margin:0 0 4px;color:var(--admin-muted);font-size:13px;font-weight:700;line-height:20px}
.admin-body .media-detail-head-actions{display:flex;align-items:center;gap:8px;flex:0 0 auto}
.admin-body .media-detail-content{display:grid;align-content:start;gap:20px;min-height:0;padding:24px;overflow:auto}
.admin-body .media-detail-preview{display:grid;place-items:center;box-sizing:border-box;width:100%;aspect-ratio:4/3;overflow:hidden;border:1px solid var(--admin-line);border-radius:8px;background:#f4f6f8}
.admin-body .media-detail-preview img{display:block;width:100%;height:100%;object-fit:contain}
.admin-body .media-detail-meta{display:grid;grid-template-columns:110px minmax(0,1fr);gap:0;margin:0;border-top:1px solid var(--admin-line-soft)}
.admin-body .media-detail-meta>div{display:contents}
.admin-body .media-detail-meta dt,.admin-body .media-detail-meta dd{margin:0;padding:10px 0;border-bottom:1px solid var(--admin-line-soft);font-size:13px;line-height:20px;overflow-wrap:anywhere}
.admin-body .media-detail-meta dt{color:var(--admin-muted);font-weight:700}
.admin-body .media-detail-meta dd{color:var(--admin-ink);text-align:right}
.admin-body .media-detail-usages{min-width:0}
.admin-body .media-detail-usages .panel-heading{align-items:center;margin-bottom:10px}
.admin-body .media-detail-usages .panel-heading h4{margin:0;color:var(--admin-ink);font-size:16px;line-height:22px}
.admin-body .media-detail-usages .panel-heading>span{color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .media-detail-usage{padding:12px 0;border-top:1px solid var(--admin-line-soft)}
.admin-body .media-detail-usage-link{display:grid;gap:3px;min-width:0}
.admin-body .media-detail-usage-link strong{color:var(--admin-ink);font-size:14px;line-height:21px;overflow-wrap:anywhere}
.admin-body .media-detail-usage-link span,.admin-body .media-detail-empty{margin:0;color:var(--admin-muted);font-size:13px;line-height:20px;overflow-wrap:anywhere}
.admin-body .media-detail-usage-link[href]:hover strong{color:var(--admin-accent);text-decoration:underline;text-underline-offset:3px}
.admin-body .media-detail-drawer.is-expanded .media-detail-panel{top:24px;right:24px;width:min(1120px,calc(100vw - 48px));height:calc(100% - 48px);border:1px solid var(--admin-line);border-radius:10px}
.admin-body .media-library-dialog{position:fixed;inset:0;z-index:1200;display:grid;place-items:center;padding:24px}
.admin-body .media-library-dialog-backdrop{position:absolute;inset:0;background:rgba(18,25,33,.58)}
.admin-body .media-library-dialog-panel{position:relative;display:flex;flex-direction:column;width:min(70vw,1100px);height:70vh;max-width:calc(100vw - 32px);max-height:calc(100vh - 32px);min-height:0;overflow:hidden;padding:20px;border:1px solid var(--admin-line);border-radius:10px;background:#fff;box-shadow:0 18px 50px rgba(18,25,33,.2)}
.admin-body .media-library-dialog-head{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;padding-bottom:16px;border-bottom:1px solid var(--admin-line-soft)}
.admin-body .media-library-dialog-head h3{margin:0;font-size:18px;line-height:26px}
.admin-body .media-library-dialog-head p{margin:4px 0 0;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .media-library-dialog-toolbar{display:flex;gap:8px;margin:16px 0 8px}
.admin-body .media-library-dialog-toolbar input{flex:1;min-width:0;height:40px;padding:0 12px;border:1px solid var(--admin-line);border-radius:8px;font-size:14px}
.admin-body .media-library-dialog-toolbar select{box-sizing:border-box;flex:0 0 148px;width:148px;height:40px;min-width:0;padding:0 30px 0 12px;border:1px solid var(--admin-line);border-radius:8px;background:#fff;color:var(--admin-ink);font-size:14px}
.admin-body .media-library-dialog-status{min-height:20px;margin:0 0 10px;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .media-library-picker-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));flex:1 1 auto;align-content:start;gap:12px;min-height:0;overflow:auto;padding:2px}
.admin-body .media-library-picker-item{display:grid;grid-template-rows:auto auto auto;gap:7px;min-width:0;padding:8px;border:1px solid var(--admin-line);border-radius:8px;background:#fff;color:var(--admin-ink);font:inherit;text-align:left;cursor:pointer}
.admin-body .media-library-picker-item:hover,.admin-body .media-library-picker-item:focus-visible{border-color:#a9c9ef;background:var(--admin-accent-soft);outline:0}
.admin-body .media-library-picker-item.is-selected{border-color:var(--admin-accent);background:var(--admin-accent-soft);box-shadow:0 0 0 2px rgba(23,105,210,.14)}
.admin-body .media-library-picker-item img{display:block;width:100%;height:clamp(108px,16vh,180px);aspect-ratio:4/3;object-fit:contain;border-radius:6px;background:#f4f6f8}
.admin-body .media-library-picker-file{display:grid;place-items:center;align-content:center;gap:7px;width:100%;height:clamp(108px,16vh,180px);border-radius:6px;background:#f4f6f8;color:var(--admin-accent)}
.admin-body .media-library-picker-file svg{width:34px;height:34px}
.admin-body .media-library-picker-file strong{color:var(--admin-accent);font-size:12px}
.admin-body .media-library-picker-item strong{overflow:hidden;color:var(--admin-ink);font-size:13px;line-height:18px;text-overflow:ellipsis;white-space:nowrap}
.admin-body .media-library-picker-item .media-library-picker-name{display:block}
.admin-body .media-library-picker-item span{color:var(--admin-muted);font-size:12px;line-height:17px}
.admin-body .media-library-picker-add{place-items:center;align-content:center;min-height:170px;border-style:dashed;background:#fbfcfe;text-align:center}
.admin-body .media-library-picker-add svg{width:30px;height:30px;color:var(--admin-accent)}
.admin-body .media-library-picker-add strong{color:var(--admin-accent);font-size:13px}
.admin-body .media-library-picker-add span{max-width:130px;text-align:center}
.admin-body .media-library-picker-add.is-dragover{border-color:var(--admin-accent);background:var(--admin-accent-soft)}
.admin-body .media-library-picker-empty{grid-column:1/-1;margin:0;padding:40px 16px;border:1px dashed var(--admin-line);color:var(--admin-muted);text-align:center;font-size:13px}
.admin-body .media-library-dialog-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px;padding-top:14px;border-top:1px solid var(--admin-line-soft)}
.admin-body .media-library-dialog-foot span{color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .admin-save-modal{position:fixed;inset:0;z-index:1300;display:grid;place-items:center;padding:24px}
.admin-body .admin-save-modal-backdrop{position:absolute;inset:0;background:rgba(10,16,24,.5);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
.admin-body .admin-save-modal-panel{position:relative;width:min(420px,100%);padding:30px 28px 28px;border:1px solid var(--admin-line);border-radius:18px;background:#fff;box-shadow:0 24px 60px rgba(10,16,24,.18);text-align:center}
.admin-body .admin-save-modal-icon{display:grid;place-items:center;width:52px;height:52px;margin:0 auto 18px;border-radius:50%;background:var(--admin-success-soft);color:var(--admin-success)}
.admin-body .admin-save-modal-icon svg{display:block;width:28px;height:28px}
.admin-body .admin-save-modal-panel h2{margin:0;color:var(--admin-ink);font-size:20px;line-height:28px;font-weight:780;letter-spacing:-.02em}
.admin-body .admin-save-modal-message{margin:8px 0 22px;color:var(--admin-muted);font-size:14px;line-height:22px;text-align:center}
.admin-body .admin-save-modal-panel .button{width:100%;text-align:center}
.admin-body .form-status-modal.is-progress .form-status-modal-backdrop{
  background:rgba(10,16,24,.16);
  backdrop-filter:none;
  -webkit-backdrop-filter:none;
}
.admin-body .form-status-modal.is-progress .form-status-modal-panel{
  display:grid;
  grid-template-columns:18px minmax(0,1fr);
  align-items:center;
  gap:10px;
  width:max-content;
  max-width:min(420px,100%);
  padding:13px 17px;
  border-color:var(--admin-line);
  border-radius:10px;
  background:var(--admin-surface);
  box-shadow:0 12px 32px rgba(10,16,24,.16);
  text-align:start;
}
.admin-body .form-status-modal.is-progress .form-status-modal-icon{
  width:18px;
  height:18px;
  margin:0;
  background:transparent;
  color:var(--admin-accent);
}
.admin-body .form-status-modal.is-progress .form-status-modal-spinner{
  width:18px;
  height:18px;
  border-width:2px;
  border-color:var(--admin-line);
  border-top-color:currentColor;
}
.admin-body .form-status-modal.is-progress .form-status-modal-title{
  color:var(--admin-ink);
  font-size:14px;
  line-height:20px;
  font-weight:650;
  overflow-wrap:anywhere;
}
.admin-body .form-status-modal.is-progress .form-status-modal-message{
  display:none;
}
.admin-body .admin-delete-confirm{width:min(420px,calc(100vw - 32px));max-width:calc(100vw - 32px);margin:auto;padding:26px;border:1px solid var(--admin-line);border-radius:14px;color:var(--admin-ink);background:#fff;box-shadow:0 24px 60px rgba(10,16,24,.18)}
.admin-body .admin-delete-confirm::backdrop{background:rgba(10,16,24,.5);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
.admin-body .admin-delete-confirm h2{margin:0;color:var(--admin-ink);font-size:18px;line-height:26px;font-weight:780;letter-spacing:-.02em}
.admin-body .admin-delete-confirm-message{margin:10px 0 24px;color:var(--admin-muted);font-size:14px;line-height:22px}
.admin-body .admin-delete-confirm-actions{display:flex;justify-content:flex-end;gap:10px}
.admin-body .admin-delete-confirm-actions .button{min-width:88px;height:var(--admin-control-height);min-height:var(--admin-control-height);padding:0 16px;border-radius:var(--admin-control-radius);font-size:14px}

/* 일반 모듈 화면도 같은 폼·표 규칙을 사용한다. */
.admin-body .module-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.admin-body .module-card{display:flex;min-height:150px;flex-direction:column;justify-content:space-between;gap:16px;padding:18px;border:1px solid var(--admin-line);border-radius:9px;background:#fff}
.admin-body .module-card h3{margin:0 0 6px;color:var(--admin-ink);font-size:16px;line-height:22px}
.admin-body .module-card p{margin:0;color:var(--admin-muted);font-size:14px;line-height:21px}
.admin-body .module-card.disabled{background:#fafbfc}
.admin-body .history-list{display:grid;gap:0}
.admin-body .history-list>div{display:grid;gap:3px;padding:12px 0;border-bottom:1px solid var(--admin-line-soft)}
.admin-body .history-list>div:last-child{border-bottom:0}
.admin-body .history-list strong{font-size:14px;line-height:20px}
.admin-body .history-list span,.admin-body .history-list small{color:var(--admin-muted);font-size:13px;line-height:19px;overflow-wrap:anywhere}
.admin-body .inline-admin-form{display:flex;align-items:center;gap:8px}
.admin-body .inline-admin-form select{height:36px;padding:0 30px 0 10px;border:1px solid var(--admin-line);border-radius:7px;background:#fff}
.admin-body .admin-list-status{box-sizing:border-box;width:max-content;max-width:100%;height:32px;min-height:32px;min-width:min(112px,100%);padding:0 24px 0 8px;border:1px solid var(--admin-line);border-radius:var(--admin-control-radius);background-color:var(--admin-surface);color:var(--admin-ink);font-size:14px}
@media(min-width:761px){
  .admin-body .admin-table td:has(>.admin-list-status){min-width:144px}
}
.admin-body .admin-board-posts-table td[data-label="관리"]{white-space:nowrap}

/* 메뉴와 폼을 좁은 화면에서 세로 작업 순서로 바꾼다. */
@media (max-width:1080px){
  .admin-body .admin-shell{display:block}
  .admin-body .admin-side{position:fixed;left:0;top:0;bottom:0;width:min(300px,86vw);height:100vh;min-height:100vh;transform:translateX(-105%);transition:transform .18s ease;box-shadow:12px 0 28px rgba(18,25,33,.16)}
  .admin-body .admin-side.is-open{transform:translateX(0)}
  .admin-body .admin-side-close{display:grid}
  .admin-body .admin-nav-backdrop{position:fixed;inset:0;z-index:20;display:block;background:rgba(18,25,33,.34);opacity:0;pointer-events:none;transition:opacity .18s ease}
  .admin-body .admin-nav-backdrop.is-open{opacity:1;pointer-events:auto}
  .admin-body.admin-nav-open{overflow:hidden}
  .admin-body .admin-main{padding:32px 32px 72px}
  .admin-body .admin-top{min-height:72px;margin:0 0 32px}
  .admin-body .admin-menu-button{display:grid}
  .admin-body .admin-top-actions .button:first-child{display:none}
  .admin-body .admin-dashboard-grid{grid-template-columns:1fr}
  .admin-body .module-grid,.admin-body .module-config-panel .module-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
}
@media (max-width:900px){
  .admin-body .admin-editor-form .admin-editor-layout{grid-template-columns:1fr;gap:0}
  .admin-body .admin-editor-form .admin-inspector{margin-top:16px}
  .admin-body .inquiry-detail{grid-template-columns:1fr}
  .admin-body .inquiry-detail>aside{margin-top:0}
  .admin-body .admin-dashboard-grid{grid-template-columns:1fr}
}
@media (max-width:760px){
  .admin-body{font-size:15px}
  .admin-body .admin-main{padding:24px 16px 64px}
  .admin-body .admin-top{min-height:64px;margin-bottom:24px}
  .admin-body .admin-top-context{font-size:13px}
  .admin-body .admin-page-heading,.admin-body .admin-editor-heading,.admin-body .admin-detail-heading{display:flex;align-items:flex-start;flex-direction:column;gap:12px;margin-bottom:22px}
  .admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2,.admin-body .admin-detail-heading h2{font-size:26px;line-height:34px}
  .admin-body .admin-page-heading p,.admin-body .admin-editor-heading p,.admin-body .admin-detail-heading p{font-size:14px;line-height:21px}
  .admin-body .admin-heading-actions{width:100%;justify-content:flex-start}
  .admin-body .admin-heading-actions .button{flex:0 0 auto}
  .admin-body .admin-welcome{display:block;padding:20px 0;margin-bottom:20px}
  .admin-body .admin-welcome h2{font-size:21px;line-height:29px}
  .admin-body .admin-welcome-actions{justify-content:stretch;margin-top:14px}
  .admin-body .admin-welcome-actions .button{flex:1}
  .admin-body .dashboard-status-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .admin-body .dashboard-status-stats .stat{padding:14px}
  .admin-body .dashboard-status-stats .stat strong{font-size:26px;line-height:32px}
  .admin-body .dashboard-content-panel .content-metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
  .admin-body .dashboard-content-panel .content-metric{min-height:96px;padding:12px}
  .admin-body .dashboard-section-heading{align-items:flex-start;flex-direction:column;gap:6px}
  .admin-body .panel{padding:18px}
  .admin-body .panel-heading h2,.admin-body .panel-heading h3{font-size:17px;line-height:24px}
  .admin-body .field-grid,.admin-body .admin-drawer-body .field-grid,.admin-body .checkbox-grid{grid-template-columns:minmax(0,1fr)}
  .admin-body .field textarea{min-height:132px}
  .admin-body .admin-list-toolbar,.admin-body .media-toolbar{grid-template-columns:1fr;align-items:stretch;gap:10px;margin-bottom:14px}
  .admin-body .media-filter-form{align-items:stretch}
  .admin-body .media-search,.admin-body .admin-search{flex-basis:100%;max-width:none;width:100%}
  .admin-body .media-filter-control{flex:1 1 0}
  .admin-body .media-filter-control select,.admin-body .admin-toolbar>select{width:100%;min-width:0}
  .admin-body .admin-list-toolbar-actions{justify-content:stretch}
  .admin-body .admin-list-toolbar-actions .button{flex:1}
  .admin-body .admin-toolbar{align-items:stretch}
  .admin-body .admin-toolbar .admin-search{flex-basis:100%;max-width:none}
  .admin-body .admin-toolbar>select{flex:1 1 0}
  .admin-body .admin-table-wrap{border:0;overflow:visible;background:transparent}
  .admin-body .admin-table{min-width:0;table-layout:auto}
  .admin-body .admin-table thead{display:none}
  .admin-body .admin-table,.admin-body .admin-table tbody,.admin-body .admin-table tr,.admin-body .admin-table td{display:block;width:100%}
  .admin-body .admin-table tr{margin:0 0 8px;padding:12px;border:1px solid var(--admin-line);border-radius:9px;background:#fff}
  .admin-body .admin-table td{display:flex;align-items:baseline;justify-content:space-between;gap:16px;padding:6px 0;border:0;text-align:right}
  .admin-body .admin-table td:before{content:attr(data-label);display:block;flex:0 0 auto;color:var(--admin-muted);font-size:13px;line-height:19px;font-weight:700;text-align:left;white-space:nowrap}
  .admin-body .admin-table td:first-child,.admin-body .admin-table td.admin-title-cell{display:block;text-align:left}
  .admin-body .admin-table td:first-child:before{display:none}
  .admin-body .admin-table td[data-label="문의"],.admin-body .admin-table td[data-label="콘텐츠"],.admin-body .admin-table td[data-label="사례"],.admin-body .admin-table td[data-label="회원"],.admin-body .admin-table td[data-label="강의"],.admin-body .admin-table td[data-label="게시물"]{display:block;text-align:left}
  .admin-body .admin-table td[data-label="문의"]:before,.admin-body .admin-table td[data-label="콘텐츠"]:before,.admin-body .admin-table td[data-label="사례"]:before,.admin-body .admin-table td[data-label="회원"]:before,.admin-body .admin-table td[data-label="강의"]:before,.admin-body .admin-table td[data-label="게시물"]:before{display:none}
  .admin-body .admin-table .table-title{max-width:none}
  .admin-body .admin-table .table-title strong{font-size:15px;line-height:21px;white-space:normal}
  .admin-body .admin-table .table-title small{font-size:13px;line-height:19px;white-space:normal}
  .admin-body .admin-table td[data-label="동작"] .table-row-actions{justify-content:flex-end;gap:8px;min-width:0;flex-wrap:wrap}
  .admin-body .admin-members-table th:last-child,.admin-body .admin-members-table td:last-child{width:100%;min-width:0}
  .admin-body .admin-board-table tr{display:grid!important;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:0 12px}
  .admin-body .admin-board-table td[data-label="게시판"]{grid-column:1/-1;padding:0 0 10px}
  .admin-body .admin-board-table td[data-label="게시판"]:before{display:none}
  .admin-body .admin-board-table td[data-label="게시물"]{grid-column:1;grid-row:2}
  .admin-body .admin-board-table td[data-label="상태"]{grid-column:1/-1;grid-row:3}
  .admin-body .admin-board-table td[data-label="관리"]{grid-column:2;grid-row:2}
  .admin-body .admin-board-table .board-post-count{justify-content:flex-start}
  .admin-body .admin-board-table td:before{font-size:13px}
  .admin-body .admin-inquiry-table tr{display:flex!important;flex-wrap:wrap;align-items:center;gap:0 12px}
  .admin-body .admin-inquiry-table td{display:flex;align-items:center;width:auto;padding:5px 0;text-align:left}
  .admin-body .admin-inquiry-table td:before{display:none}
  .admin-body .admin-inquiry-table td[data-label="문의"]{display:block;flex:1 0 100%;padding:0 0 8px}
  .admin-body .admin-inquiry-table td[data-label="동작"]{margin-left:auto}
  .admin-body .status-flow{grid-template-columns:1fr;gap:12px;padding:14px}
  .admin-body .status-flow-summary{padding:0 0 10px;border-right:0;border-bottom:1px solid var(--admin-line)}
  .admin-body .status-flow-steps{grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
  .admin-body .status-flow-steps .status-step{display:grid;grid-template-columns:1fr;justify-items:center;gap:5px;text-align:center;font-size:12px;line-height:17px}
  .admin-body .status-flow-steps .status-step:not(:last-child)::after{display:none}
  .admin-body .inquiry-reply-panel textarea{min-height:200px}
  .admin-body .inquiry-process-panel textarea{min-height:150px}
  .admin-body .reply-meta{display:grid;gap:3px}
  .admin-body .admin-drawer-panel{width:100%;max-width:none}
  .admin-body .admin-drawer-head{padding:16px}
  .admin-body .admin-drawer-body{padding:16px}
  .admin-body .admin-drawer-body>form>.form-actions{margin:20px -16px -16px;padding:16px 16px 18px}
  .admin-body .admin-drawer-body .drawer-section .form-actions{margin:20px 0 0;padding:16px 0 0}
  .admin-body .admin-account-info .contact-list{grid-template-columns:1fr}
  .admin-body .board-field-row-head{align-items:flex-start;flex-direction:column;gap:10px}
  .admin-body .board-field-row-actions{width:100%}
  .admin-body .board-field-row-actions .button{flex:1}
  .admin-body .media-library{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
  .admin-body .media-card-preview{aspect-ratio:4/3}
  .admin-body .media-card-body{padding:10px 10px 0}
  .admin-body .media-card>.row-actions{padding:8px 10px 10px}
  .admin-body .media-card>.row-actions .button{flex:1 1 0;min-width:0;padding-inline:8px}
  .admin-body .media-upload-panel{max-width:none}
  .admin-body .module-grid,.admin-body .module-config-panel .module-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .admin-body .module-config-panel .module-card{gap:16px;padding:18px}
  .admin-body .rich-editor-toolbar{gap:3px;padding:6px}
  .admin-body .rich-editor-toolbar select{font-size:12px}
  .admin-body .rich-editor-surface,.admin-body .rich-editor-surface .ql-editor,.admin-body .rich-editor-source{min-height:180px}
  .admin-body .rich-editor-surface .ql-editor,.admin-body .rich-editor-source,.admin-body .rich-editor-surface:not(:has(>.ql-editor)){padding:14px}
}
@media (max-width:420px){
  .admin-body .admin-main{padding-top:24px;padding-inline:12px}
  .admin-body .dashboard-content-panel .content-metrics{grid-template-columns:1fr}
  .admin-body .media-library{grid-template-columns:1fr}
  .admin-body .module-grid,.admin-body .module-config-panel .module-grid{grid-template-columns:1fr}
  .admin-body .admin-welcome-actions{display:grid;grid-template-columns:1fr}
  .admin-body .status-flow-steps .status-step{font-size:12px}
  .admin-body .rich-editor-toolbar{gap:2px;flex-wrap:nowrap;padding:5px;overflow-x:auto;overflow-y:hidden;scrollbar-width:thin}
  .admin-body .rich-editor-toolbar .rich-editor-divider{display:none}
  .admin-body .rich-editor-toolbar .ql-formats{flex:0 0 auto;gap:2px}
  .admin-body .rich-editor-button{width:28px;min-width:28px;height:30px}
}
@media (min-width:1081px) and (max-width:1551px){
  .admin-body .module-grid,.admin-body .module-config-panel .module-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
}
@media (max-width:992px) and (min-width:640px){
  .admin-body .module-grid,.admin-body .module-config-panel .module-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:639px){
  .admin-body .module-grid,.admin-body .module-config-panel .module-grid{grid-template-columns:1fr}
  .admin-body .media-library{grid-template-columns:1fr}
}

/* 2026 관리자 리디자인 — 정밀 운영 데스크 */
.admin-body{
  --admin-sidebar-width:240px;
  --admin-page-max:1400px;
  --admin-gutter:40px;
  --admin-canvas:#f3f5f7;
  --admin-surface:#fff;
  --admin-ink:#111827;
  --admin-muted:#667085;
  --admin-faint:#8b95a5;
  --admin-line:#d9dee5;
  --admin-line-soft:#e9edf2;
  --admin-accent:#176bff;
  --admin-accent-strong:#0b54d6;
  --admin-accent-soft:#edf4ff;
  --admin-success:#067647;
  --admin-success-soft:#ecfdf3;
  --admin-warning:#9a6700;
  --admin-warning-soft:#fffaeb;
  --admin-danger:#b42318;
  --admin-danger-soft:#fef3f2;
  --admin-radius:10px;
  --admin-control-radius:8px;
  --admin-control-height:40px;
  --admin-control-height-sm:32px;
  --admin-panel-pad:24px;
  --admin-type-page:28px;
  --admin-type-section:18px;
  --admin-type-subsection:16px;
  --admin-type-body:14px;
  --admin-type-caption:13px;
  background:var(--admin-canvas);
  color:var(--admin-ink);
  font-size:var(--admin-type-body);
  line-height:1.55;
  letter-spacing:-.015em;
  caret-color:var(--admin-accent);
  scrollbar-color:#aeb7c3 transparent;
  scrollbar-width:thin;
}
.admin-body ::selection{background:#cfe0ff;color:#0b2f70}
.admin-body :focus-visible{outline:3px solid rgba(23,107,255,.24);outline-offset:3px}

/* 어두운 내비게이션은 작업 영역과 도구 영역을 명확하게 나눈다. */
.admin-body .admin-side{padding:0 12px;border-right:0;background:#111820;color:#fff;box-shadow:none}
.admin-body .admin-side-head{flex:0 0 72px;min-height:72px;padding:0 8px;border-bottom:1px solid rgba(255,255,255,.08)}
.admin-body .admin-brand{display:grid;grid-template-columns:36px minmax(0,1fr);gap:11px;color:#fff}
.admin-body .admin-brand-symbol{display:block;width:36px;height:37px;border-radius:0;background:transparent;object-fit:contain;box-shadow:none}
.admin-body .admin-brand-copy{display:grid;gap:1px;min-width:0}
.admin-body .admin-brand-copy strong{overflow:hidden;color:#fff;font-size:16px;font-weight:800;line-height:20px;letter-spacing:-.025em;text-overflow:ellipsis;white-space:nowrap}
.admin-body .admin-brand-copy small{color:#8f9bab;font-size:11px;font-weight:700;line-height:16px;letter-spacing:.04em}
.admin-body .admin-side-head .admin-site-link,.admin-body .admin-side-close{color:#8f9bab}
.admin-body .admin-side-head .admin-site-link:hover,.admin-body .admin-side-close:hover{background:rgba(255,255,255,.08);color:#fff}
.admin-body .admin-nav{gap:2px;padding:12px 0 16px}
.admin-body .admin-nav-group{gap:2px}
.admin-body .admin-nav-group.divider-before{margin-top:8px;padding-top:8px;border-top-color:rgba(255,255,255,.08)}
.admin-body .admin-nav-parent,.admin-body .admin-nav-parent.admin-nav-toggle{height:40px;min-height:40px;padding:0 10px;border-radius:8px;color:#aeb8c5;font-size:14px;font-weight:650}
.admin-body .admin-nav-parent:hover,.admin-body .admin-nav-parent:focus-visible{background:rgba(255,255,255,.07);color:#fff}
.admin-body .admin-nav-parent.is-active{background:rgba(255,255,255,.1);color:#fff;box-shadow:none}
.admin-body .admin-nav-icon,.admin-body .admin-nav-chevron-wrap{color:#778495}
.admin-body .admin-nav-parent.is-active .admin-nav-icon,.admin-body .admin-nav-parent.is-active .admin-nav-chevron-wrap{color:#fff}
.admin-body .admin-subnav{gap:0;margin:2px 0 6px 20px;padding-left:10px;border-left-color:rgba(255,255,255,.1)}
.admin-body .admin-subnav-link{min-height:34px;padding:0 10px;border-radius:6px;color:#8996a6;font-size:13px}
.admin-body .admin-subnav-link:hover,.admin-body .admin-subnav-link:focus-visible{background:rgba(255,255,255,.06);color:#fff}
.admin-body .admin-subnav-link.is-active{background:transparent;color:#fff;font-weight:750}
.admin-body .admin-subnav-section{display:flex;align-items:center;gap:8px;min-height:30px;margin-top:8px;padding:0 10px;color:#d7dee8;font-size:11px;font-weight:800;line-height:16px;letter-spacing:.055em;text-transform:uppercase}
.admin-body .admin-subnav-section:first-child{margin-top:0}
.admin-body .admin-subnav-subsection{min-height:24px;margin-top:4px;padding:6px 10px 0 18px;color:#667487;font-size:10px;font-weight:750;line-height:16px;letter-spacing:.035em}
.admin-body .admin-subnav-link.is-nested{padding-left:18px}
.admin-body .admin-subnav-link>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.admin-body .admin-nav-count{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;box-sizing:border-box;min-width:20px;height:20px;margin-left:auto;padding:0 6px;border-radius:999px;background:#2a3441;color:#c4ceda;font-size:11px;font-weight:800;line-height:20px;font-variant-numeric:tabular-nums;letter-spacing:0}
.admin-body .admin-nav-count:empty{display:none}
.admin-body .admin-nav-count.is-progress{background:#123c77;color:#8fc0ff}
.admin-body .admin-nav-count.is-warning{background:#4b3513;color:#ffd27a}
.admin-body .admin-nav-count.is-danger{background:#55231f;color:#ffaaa3}
.admin-body .admin-nav-count:not(:empty)+.admin-nav-chevron-wrap{margin-left:0}
.admin-body .admin-subnav-link.is-active .admin-nav-count{box-shadow:0 0 0 1px rgba(255,255,255,.15)}
.admin-body .admin-side-footer{margin:0 -12px;padding:12px;border-top-color:rgba(255,255,255,.08);background:#111820}
.admin-body .admin-side-logout{height:36px;min-height:36px;color:#8f9bab}
.admin-body .admin-side-logout:hover,.admin-body .admin-side-logout:focus-visible{background:rgba(255,255,255,.07);color:#fff}

/* 본문은 넓게 쓰되 모든 페이지가 같은 시작선과 리듬을 가진다. */
.admin-body .admin-main{padding:40px var(--admin-gutter) 80px}
.admin-body .admin-content-frame{max-width:var(--admin-page-max)}
.admin-body .admin-page-heading,.admin-body .admin-editor-heading,.admin-body .admin-detail-heading{align-items:flex-end;gap:24px;margin:0 0 24px}
.admin-body .admin-editor-heading-actions{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:8px}
.admin-body .admin-heading-actions .button.small,.admin-body .admin-editor-heading-actions .button.small,.admin-body .admin-page-heading>.button.small,.admin-body .admin-editor-heading>.button.small,.admin-body .admin-detail-heading>.button.small{height:var(--admin-control-height);min-height:var(--admin-control-height);padding:0 14px;font-size:14px}
.admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2,.admin-body .admin-detail-heading h2{font-size:var(--admin-type-page);font-weight:780;line-height:36px;letter-spacing:-.03em}
.admin-body .admin-page-heading p,.admin-body .admin-editor-heading p,.admin-body .admin-detail-heading p{max-width:68ch;margin-top:8px;color:var(--admin-muted);font-size:14px;font-weight:500;line-height:22px}
.admin-body .admin-breadcrumb{margin-bottom:12px;color:#8b95a5;font-size:13px}
.admin-body .admin-breadcrumb a{color:#475467;font-weight:700}
.admin-body .admin-breadcrumb a:hover{color:var(--admin-accent)}
.admin-body .admin-heading-meta{padding:0}
.admin-body .admin-heading-meta strong{font-size:24px;font-weight:800;line-height:32px}
.admin-body .eyebrow,.admin-body .admin-kicker{display:none!important}

/* 컨트롤과 표면 */
.admin-body .panel{margin-bottom:16px;padding:var(--admin-panel-pad);border-color:var(--admin-line);border-radius:var(--admin-radius);background:#fff}
.admin-body .panel-heading{align-items:center;margin-bottom:16px}
.admin-body .panel-heading:empty{display:none}
.admin-body .panel>:last-child,.admin-body .panel>form>:last-child{margin-bottom:0}
.admin-body .panel-heading h2,.admin-body .panel-heading h3{font-size:var(--admin-type-section);font-weight:780;line-height:26px;letter-spacing:-.02em}
.admin-body .panel-heading p{font-size:13px;line-height:20px}
.admin-body .button{height:var(--admin-control-height);min-height:var(--admin-control-height);padding:0 14px;border-radius:var(--admin-control-radius);font-size:14px;font-weight:700;line-height:20px;box-shadow:none;transition:background-color .15s ease,border-color .15s ease,color .15s ease}
.admin-body .button.small{height:var(--admin-control-height-sm);min-height:var(--admin-control-height-sm);padding:0 10px;border-radius:6px;font-size:13px}
.admin-body .button.ghost,.admin-body .button.secondary{border-color:#d0d5dd;background:#fff;color:#344054}
.admin-body .button.ghost:hover,.admin-body .button.secondary:hover{border-color:#98a2b3;background:#f8fafc;color:#111827}
.admin-body .form-actions{margin-top:24px;padding-top:16px}
.admin-body .form-message:empty{min-height:0;margin:0}
.admin-body .field{gap:8px;margin-bottom:16px}
.admin-body .field label{font-size:14px;font-weight:700}
.admin-body .field input,.admin-body .field select,.admin-body .field textarea{border-color:#cfd6df;border-radius:var(--admin-control-radius);font-size:var(--admin-type-body)}
.admin-body .field input,.admin-body .field select{height:var(--admin-control-height);min-height:var(--admin-control-height);padding-inline:12px}
.admin-body .field textarea{min-height:140px;padding:10px 12px}
.admin-body .field input:hover,.admin-body .field select:hover,.admin-body .field textarea:hover{border-color:#aeb7c3}
.admin-body .field input:focus,.admin-body .field select:focus,.admin-body .field textarea:focus{border-color:#176bff;box-shadow:0 0 0 3px rgba(23,107,255,.13)}
.admin-body .field-grid{column-gap:24px}
.admin-body .notice{padding:12px 14px;border-radius:var(--admin-control-radius)}

/* 목록 도구막대와 기록표: 검색·필터·추가 버튼이 모두 같은 컨트롤 높이를 쓴다. */
.admin-body .admin-list-toolbar,.admin-body .media-toolbar{gap:12px;margin-bottom:16px}
.admin-body .media-toolbar-count{gap:6px}
.admin-body .media-toolbar-count strong{font-size:20px;font-weight:750;line-height:28px}
.admin-body .media-search,.admin-body .admin-search{height:var(--admin-control-height);min-height:var(--admin-control-height);max-width:640px;border:0;border-radius:0;background:transparent;box-shadow:none}
.admin-body .media-search:focus-within input,.admin-body .admin-search:focus-within input{border-color:#176bff;box-shadow:0 0 0 3px rgba(23,107,255,.12)}
.admin-body .media-search input,.admin-body .admin-search input{height:var(--admin-control-height);min-height:var(--admin-control-height);padding-inline:12px;border-color:#cfd6df;border-radius:var(--admin-control-radius);background:#fff}
.admin-body .media-search .button,.admin-body .admin-search .button{height:var(--admin-control-height);min-height:var(--admin-control-height);margin:0;padding-inline:14px;border-radius:var(--admin-control-radius);font-size:14px}
.admin-body .media-filter-control select,.admin-body .admin-toolbar>select{height:var(--admin-control-height);min-height:var(--admin-control-height);border-color:#cfd6df;border-radius:var(--admin-control-radius);color:#344054}
.admin-body .media-filter-form>.button,.admin-body .admin-list-toolbar-actions>.button,.admin-body .media-add-button,.admin-body .admin-toolbar>a.button,.admin-body .admin-toolbar>button.button,.admin-body .admin-search>.button,.admin-body .media-search>.button{height:var(--admin-control-height);min-height:var(--admin-control-height)}
.admin-body .admin-toolbar{gap:8px;margin-bottom:16px}
.admin-body .filter-chips{gap:0;margin-bottom:16px;padding-bottom:0;border-bottom:1px solid var(--admin-line)}
.admin-body .filter-chip{min-height:40px;padding:0 12px;border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:#667085}
.admin-body .filter-chip:hover{border-color:transparent;background:transparent;color:#111827}
.admin-body .filter-chip.active{border-color:#176bff;background:transparent;color:#111827;font-weight:800}
.admin-body .admin-table-wrap{border-color:var(--admin-line);border-radius:10px}
.admin-body .admin-table th,.admin-body .admin-table td{padding:12px 16px}
.admin-body .admin-table th{height:40px;padding-block:0;background:#fbfcfd;color:#667085;font-size:13px;font-weight:700}
/* 패널 안의 표는 테두리를 겹치지 않고 패널 안쪽 여백에 맞춘다. */
.admin-body .panel:not(.admin-list-panel) .admin-table-wrap{border:0;border-radius:0;background:transparent}
.admin-body .panel:not(.admin-list-panel) .admin-table th{background:transparent;border-bottom-color:var(--admin-line)}
.admin-body .panel:not(.admin-list-panel) .admin-table th:first-child,.admin-body .panel:not(.admin-list-panel) .admin-table td:first-child{padding-left:0}
.admin-body .panel:not(.admin-list-panel) .admin-table th:last-child,.admin-body .panel:not(.admin-list-panel) .admin-table td:last-child{padding-right:0}
.admin-body .admin-table td{color:#475467;font-size:14px;line-height:21px}
.admin-body .admin-table:has(.admin-row-check) th:first-child,.admin-body .admin-table:has(.admin-row-check) td:first-child{box-sizing:border-box;width:40px;min-width:40px;max-width:40px;padding-left:14px;padding-right:4px}
.admin-body .admin-table:has(.admin-row-check) th:nth-child(2),.admin-body .admin-table:has(.admin-row-check) td:nth-child(2){padding-left:8px}
.admin-body .admin-table tbody tr{transition:background-color .14s ease}
.admin-body .admin-table tbody tr:hover{background:#f8fbff}
.admin-body .admin-table tbody tr:has(.admin-row-check:checked){background:var(--admin-accent-soft)}
.admin-body .admin-table tbody tr:has(.admin-row-check:checked):hover{background:#e4efff}
.admin-body .admin-table .admin-row-check:focus-visible{outline:3px solid rgba(23,107,255,.22);outline-offset:2px}
.admin-body .admin-table .table-title{gap:3px}
.admin-body .admin-table .table-title strong{color:#101828;font-size:var(--admin-type-body);font-weight:750}
.admin-body .admin-table .table-action{color:#52606d;font-weight:650}
.admin-body .admin-table .table-action:hover{color:var(--admin-accent);text-decoration:none}
.admin-body .admin-table button.table-action{font:inherit;font-size:14px;font-weight:650;cursor:pointer}
.admin-body .admin-table .table-action.danger{color:var(--admin-danger)}
.admin-body .admin-table .table-action.danger:hover{color:var(--admin-danger);text-decoration:underline;text-underline-offset:3px}
.admin-body .admin-board-table{table-layout:fixed}
.admin-body .admin-board-table th:nth-child(1),.admin-body .admin-board-table td:nth-child(1){width:auto}
.admin-body .admin-board-table th:nth-child(2),.admin-body .admin-board-table td:nth-child(2){width:140px}
.admin-body .admin-board-table th:nth-child(3),.admin-body .admin-board-table td:nth-child(3){width:160px}
.admin-body .admin-board-table th:nth-child(4),.admin-body .admin-board-table td:nth-child(4){width:88px}
.admin-body .admin-board-table .table-title{max-width:none;gap:6px}
.admin-body .board-title-line{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-width:0}
.admin-body .admin-board-table .board-slug{padding:2px 7px;border-radius:6px;background:#f1f3f6;color:#778190;font-family:inherit;font-size:12px;font-weight:650;line-height:18px}
.admin-body .admin-board-table .board-description{display:block;overflow:hidden;color:var(--admin-muted);font-size:13px;line-height:20px;text-overflow:ellipsis;white-space:nowrap}
.admin-body .board-disabled-state{display:inline-flex;align-items:center;min-height:22px;padding:0 7px;border-radius:6px;background:#f0f2f4;color:#66717d;font-size:12px;font-weight:700;line-height:18px}
.admin-body .board-post-count{display:inline-flex;align-items:baseline;justify-content:flex-end;gap:2px;color:var(--admin-accent);font-variant-numeric:tabular-nums}
.admin-body .board-post-count strong,.admin-body .board-post-count span{font-size:14px;font-weight:650;line-height:20px}
.admin-body .board-post-count:hover strong{text-decoration:underline;text-underline-offset:3px}
.admin-body .board-settings-link{min-width:58px}
.admin-body .admin-table .publish-state,.admin-body .admin-table .status-badge,.admin-body .admin-table .consent,.admin-body .admin-table .status{display:inline-flex;align-items:center;justify-content:flex-start;gap:7px;min-height:24px;padding:0;border-radius:0;background:transparent!important;font-size:13px;font-weight:700;line-height:18px;white-space:nowrap}
.admin-body .admin-table .publish-state::before,.admin-body .admin-table .status-badge::before,.admin-body .admin-table .consent::before,.admin-body .admin-table .status::before{content:"";display:block;width:7px;height:7px;flex:0 0 7px;border-radius:50%;background:currentColor}
.admin-body .admin-table .publish-state.on,.admin-body .admin-table .status-badge.is-on,.admin-body .admin-table .status-badge.on,.admin-body .admin-table .consent.yes,.admin-body .admin-table .status.approved,.admin-body .admin-table .status.replied{color:var(--admin-success)}
.admin-body .admin-table .publish-state.off,.admin-body .admin-table .status-badge.is-off,.admin-body .admin-table .status-badge.off,.admin-body .admin-table .consent.no,.admin-body .admin-table .status.closed,.admin-body .admin-table .status.rejected,.admin-body .admin-table .status.spam{color:#66717d}
.admin-body .admin-table .publish-state.pending,.admin-body .admin-table .status-badge.pending,.admin-body .admin-table .status.pending,.admin-body .admin-table .status.received{color:var(--admin-warning)}
.admin-body .admin-table .status.reviewing{color:var(--admin-accent)}
.admin-body .pagination{margin-top:20px}

/* 목록 화면: 건수는 제목 옆, 액션은 헤딩 우측, 필터·표·페이지 이동은 카드 한 장 안에 둔다. */
.admin-body .admin-page-heading h2 .admin-count{margin-left:10px;color:var(--admin-faint);font-size:20px;font-weight:650;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.admin-body .admin-list-panel{margin:0 0 16px;overflow:hidden;border:1px solid var(--admin-line);border-radius:var(--admin-radius);background:#fff}
.admin-body .admin-list-panel>.admin-table-wrap{border:0;border-radius:0}
.admin-body .admin-bulk-bar{display:flex;align-items:center;gap:10px;min-width:0;margin:0;padding:10px 16px;border-bottom:1px solid var(--admin-line);background:var(--admin-accent-soft)}
.admin-body .admin-bulk-bar[hidden]{display:none}
.admin-body .admin-bulk-summary{display:inline-flex;align-items:center;gap:4px;min-width:0;margin-right:auto;color:var(--admin-muted);font-size:13px;line-height:20px;white-space:nowrap}
.admin-body .admin-bulk-summary strong{color:var(--admin-accent);font-variant-numeric:tabular-nums}
.admin-body .admin-bulk-bar select{box-sizing:border-box;height:36px;min-height:36px;min-width:140px;padding:0 32px 0 12px;border:1px solid #cfd6df;border-radius:var(--admin-control-radius);background:#fff;color:#344054;font-size:14px;line-height:20px}
.admin-body .admin-bulk-bar select:focus{border-color:var(--admin-accent);box-shadow:0 0 0 3px rgba(23,107,255,.12);outline:0}
.admin-body .admin-bulk-bar .button{height:36px;min-height:36px}
.admin-body .admin-list-filters{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-width:0;margin:0;padding:12px 16px;border-bottom:1px solid var(--admin-line)}
.admin-body .admin-content-frame>.admin-list-filters{margin:0 0 16px;padding:0;border:0}
.admin-body .admin-search-controls{display:flex;align-items:center;gap:6px;flex:1 1 270px;max-width:405px;min-width:0}
.admin-body .admin-search-controls .admin-search-field{flex:1 1 0;max-width:none}
.admin-body .order-date-range{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-width:0}
.admin-body .inventory-tabs{display:flex;gap:20px;padding:0 16px;border-bottom:1px solid var(--admin-line)}
.admin-body .inventory-tabs a{display:inline-flex;align-items:center;min-height:44px;border-bottom:2px solid transparent;color:var(--admin-muted)}
.admin-body .inventory-tabs a[aria-current=page]{border-color:var(--admin-accent);color:var(--admin-ink);font-weight:700}
.admin-body .inventory-table td{overflow-wrap:anywhere}
.admin-body .inventory-table .admin-number{font-variant-numeric:tabular-nums}
.admin-body .inventory-status{display:inline-block;padding:2px 7px;border-radius:4px;color:var(--admin-muted);background:var(--admin-surface-muted,#f1f4f5);font-size:13px;font-weight:650}
.admin-body .inventory-status.out{color:#9b2828;background:#fcecea}
.admin-body .inventory-status.low{color:#794900;background:#fff1d4}
.admin-body .inventory-dialog{box-sizing:border-box;width:min(440px,calc(100% - 32px));max-height:calc(100% - 32px);padding:24px;border:1px solid var(--admin-line);border-radius:var(--admin-radius);background:#fff;color:var(--admin-ink)}
.admin-body .inventory-dialog::backdrop{background:rgba(18,25,33,.55)}
.admin-body .inventory-dialog h3{margin:0}
.admin-body .inventory-dialog > p{margin:4px 0 20px;overflow-wrap:anywhere}
.admin-body .inventory-dialog-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;margin-top:16px}
@media(max-width:760px){
  .admin-body .admin-search-controls{flex-basis:100%;max-width:none}
  .admin-body .order-date-range{flex-basis:100%}
  .admin-body .order-date-range .date-filter{flex:1 1 125px}
  .admin-body .order-date-range .date-filter input{width:100%;min-width:0}
}
.admin-body .admin-search-field{position:relative;display:flex;align-items:center;flex:1 1 280px;max-width:400px;min-width:0}
.admin-body .admin-search-icon{position:absolute;left:11px;width:16px;height:16px;color:var(--admin-faint);pointer-events:none}
.admin-body .admin-search-field input,.admin-body .admin-list-filters select{box-sizing:border-box;height:36px;min-height:36px;border:1px solid #d0d5dd;border-radius:var(--admin-control-radius);background:#fff;color:var(--admin-ink);font-size:14px;line-height:20px}
.admin-body .admin-search-field input{width:100%;min-width:0;padding:0 12px 0 34px}
.admin-body .admin-list-filters select{min-width:0;padding:0 30px 0 12px;color:#344054}
.admin-body .admin-search-field input:hover,.admin-body .admin-list-filters select:hover{border-color:#aeb7c3}
.admin-body .admin-search-field input:focus,.admin-body .admin-list-filters select:focus{border-color:var(--admin-accent);box-shadow:0 0 0 3px rgba(23,107,255,.12);outline:0}
.admin-body .admin-list-filters .date-filter{display:flex;align-items:center;gap:6px;color:var(--admin-muted);font-size:12px;font-weight:650;white-space:nowrap}
.admin-body .admin-list-filters .date-filter input{box-sizing:border-box;height:36px;min-height:36px;padding:0 8px;border:1px solid #d0d5dd;border-radius:var(--admin-control-radius);background:#fff;color:var(--admin-ink);font-size:13px;line-height:20px}
.admin-body .admin-list-filters .button.small{height:36px;min-height:36px}
.admin-body .admin-filter-reset{margin-left:4px;color:var(--admin-muted);font-size:13px;font-weight:650;white-space:nowrap}
.admin-body .admin-filter-reset:hover{color:var(--admin-ink);text-decoration:underline;text-underline-offset:3px}
.admin-body .admin-list-panel>.filter-chips{margin:0;padding:0 16px;border-bottom:1px solid var(--admin-line)}
.admin-body .admin-list-panel>.filter-chips .filter-chip{min-height:48px}
.admin-body .admin-list-panel>.pagination{margin:0;padding:10px 16px;border-top:1px solid var(--admin-line-soft)}
.admin-body .admin-list-panel .admin-empty{padding:48px 16px;border-top:0!important;text-align:center}
.admin-body .admin-list-panel .admin-empty p{margin-inline:auto}
.admin-body .admin-content-tabs{display:flex;gap:0;margin:0 0 16px;border-bottom:1px solid var(--admin-line);overflow-x:auto}
.admin-body .admin-content-tabs .content-tab{display:inline-flex;align-items:center;min-height:40px;padding:0 12px;border-bottom:2px solid transparent;color:#667085;font-size:14px;font-weight:650;white-space:nowrap}
.admin-body .admin-content-tabs .content-tab:hover{color:var(--admin-ink)}
.admin-body .admin-content-tabs .content-tab.active{border-bottom-color:var(--admin-accent);color:var(--admin-ink);font-weight:800}

/* 대시보드: 네 개의 카드 대신 한 장의 운영 보드로 읽힌다. */
.admin-body .admin-welcome{align-items:flex-end;margin-bottom:24px;padding:0 0 24px;border-bottom-color:var(--admin-line)}
.admin-body .admin-welcome h2{font-size:var(--admin-type-page);font-weight:800;line-height:36px;letter-spacing:-.03em}
.admin-body .admin-welcome p:not(.eyebrow){max-width:66ch;margin-top:8px;font-size:var(--admin-type-body);line-height:22px}
.admin-body .dashboard-priority{margin-bottom:24px}
.admin-body .dashboard-section-heading{margin-bottom:12px}
.admin-body .dashboard-section-heading h2{font-size:var(--admin-type-section);font-weight:780;line-height:26px}
.admin-body .dashboard-status-stats{gap:0;overflow:hidden;border:1px solid var(--admin-line);border-radius:var(--admin-radius);background:#fff}
.admin-body .dashboard-status-stats.shop-secondary-stats{margin-top:12px}
.admin-body .dashboard-status-stats .stat{position:relative;gap:4px;padding:20px 24px;border:0;border-radius:0;background:transparent}
.admin-body .dashboard-status-stats .stat:not(:last-child)::after{content:"";position:absolute;top:20px;right:0;bottom:20px;width:1px;background:var(--admin-line-soft)}
.admin-body .dashboard-status-stats .stat:hover{background:#f5f8ff}
.admin-body .dashboard-status-stats .stat-label{color:#475467;font-weight:720}
.admin-body .dashboard-status-stats .stat strong{margin-top:2px;font-size:28px;font-weight:800;line-height:36px;letter-spacing:-.03em}
.admin-body .dashboard-status-stats .stat small{color:#8b95a5}
.admin-body .admin-dashboard-grid{grid-template-columns:minmax(0,1.55fr) minmax(330px,.45fr);gap:16px}
.admin-body .dashboard-content-panel .content-metrics{display:grid;grid-template-columns:1fr;gap:0;border-top:1px solid var(--admin-line)}
.admin-body .dashboard-content-panel .content-metric{grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:16px;min-height:0;padding:12px 0;border:0;border-bottom:1px solid var(--admin-line-soft);border-radius:0;background:transparent}
.admin-body .dashboard-content-panel .content-metric:last-child{border-bottom:0}
.admin-body .dashboard-content-panel .content-metric:hover{border-color:var(--admin-line-soft);background:transparent}
.admin-body .dashboard-content-panel .content-metric-name{color:#101828;font-weight:760}
.admin-body .dashboard-content-panel .content-metric-total,.admin-body .dashboard-content-panel .content-metric-published{display:grid;justify-items:end;gap:0}
.admin-body .dashboard-content-panel .content-metric-total strong{font-size:20px;font-weight:800}

/* 설정·편집·상세 화면 */
.admin-body .admin-settings-tabs,.admin-body .board-settings-tabs{gap:0;margin-bottom:24px;padding:0;border-bottom-color:var(--admin-line)}
.admin-body .admin-settings-tab,.admin-body .board-settings-tab{min-height:40px;padding:0 12px;border-bottom:2px solid transparent;border-radius:0;color:#667085}
.admin-body .admin-settings-tab:hover,.admin-body .board-settings-tab:hover{background:transparent;color:#111827}
.admin-body .admin-settings-tab.is-active,.admin-body .board-settings-tab.is-active{border-bottom-color:var(--admin-accent);background:transparent;color:var(--admin-ink);font-weight:800}
.admin-body .settings-panel,.admin-body .inquiry-settings-panel{max-width:920px;padding:var(--admin-panel-pad);border-radius:var(--admin-radius)}
.admin-body .admin-settings-page .settings-panel{max-width:none}
.admin-body .settings-section-heading{margin-bottom:16px}
.admin-body .settings-section-heading h3{font-size:var(--admin-type-section);font-weight:780;line-height:26px}
.admin-body .admin-login-form h1{font-size:26px;line-height:34px;letter-spacing:-.03em}
.admin-body .admin-drawer-head h3,.admin-body .media-detail-head h3{font-size:var(--admin-type-section);font-weight:780;line-height:26px;letter-spacing:-.02em}
.admin-body .board-settings-section-head h3{font-size:var(--admin-type-section);line-height:26px}
.admin-body .module-config-panel .module-toggle-copy>strong,.admin-body .drawer-profile strong{font-size:var(--admin-type-subsection);line-height:24px}
.admin-body .status-flow-summary strong{font-size:var(--admin-type-section);line-height:26px}
.admin-body .module-card h3,.admin-body .drawer-section .panel-heading h4,.admin-body .media-detail-usages .panel-heading h4{font-size:var(--admin-type-subsection);line-height:24px}
.admin-body .module-config-panel .module-grid{grid-template-columns:minmax(0,1fr);gap:12px}
.admin-body .module-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.admin-body .module-config-panel .module-card,.admin-body .module-card{border-radius:var(--admin-radius)}
.admin-body .module-config-panel .module-card{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:24px;min-height:0;padding:16px 20px}
.admin-body .module-config-panel .module-toggle-label{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:24px}
.admin-body .module-config-panel .module-toggle-control{width:auto;justify-content:flex-end;gap:14px}
.admin-body .module-config-panel .module-row-action{padding-left:24px;border-top:0;border-left:1px solid var(--admin-line-soft)}
.admin-body .admin-editor-form .admin-editor-layout{grid-template-columns:minmax(0,1fr) 320px;gap:24px}
/* 편집 화면은 바깥 패널 하나만 두고, 우측 설정은 카드 대신 구분선으로 나눈다. */
.admin-body .admin-editor-form .admin-inspector{position:sticky;top:24px;gap:0;padding-left:24px;border-left:1px solid var(--admin-line-soft)}
.admin-body .admin-editor-form .admin-inspector .panel{margin:0;padding:0;border:0;border-radius:0;background:transparent}
.admin-body .admin-editor-form .admin-inspector .panel+.panel{margin-top:4px;padding-top:20px;border-top:1px solid var(--admin-line-soft)}
.admin-body .image-upload-control .file-picker{min-height:var(--admin-control-height-sm);padding:0 10px;border-color:#d0d5dd;border-radius:6px}
.admin-body .admin-editor-form .admin-inspector .panel>.field:last-child,.admin-body .admin-editor-form .admin-inspector .panel>.field-hint:last-child{margin-bottom:0}
.admin-body .admin-editor-form .admin-inspector .editor-status-hint{margin-top:0}
.admin-body .admin-editor-form .admin-inspector .image-preview-box{margin-bottom:16px}
.admin-body .admin-editor-top-message:empty{display:none}
.admin-body .rich-editor{border-radius:var(--admin-control-radius)}
.admin-body .rich-editor-toolbar{gap:2px;padding:6px 8px;background:#f8fafc}
.admin-body .rich-editor-toolbar .ql-formats{gap:2px}
.admin-body .field .rich-editor-toolbar select,.admin-body .rich-editor-toolbar select{height:30px;min-height:30px;padding:0 24px 0 8px;border-color:var(--admin-line);border-radius:6px;font-size:13px}
.admin-body .rich-editor-button{border-color:transparent;border-radius:6px;background:transparent}
.admin-body .rich-editor-button:hover{border-color:transparent;background:#eef1f5;color:var(--admin-ink)}
.admin-body .rich-editor-button.is-active,.admin-body .rich-editor-button.ql-active{border-color:transparent;background:var(--admin-accent-soft);color:var(--admin-accent)}
.admin-body .rich-editor-surface,.admin-body .rich-editor-surface .ql-editor{min-height:400px}
.admin-body .rich-editor-surface{display:flex;flex-direction:column}
.admin-body .rich-editor-surface>.ql-editor{flex:1 0 auto}
.admin-body .rich-editor-toolbar{border-radius:calc(var(--admin-control-radius) - 1px) calc(var(--admin-control-radius) - 1px) 0 0}
.admin-body .editor-note{padding:12px 14px;border-radius:var(--admin-control-radius)}
.admin-body .editor-secondary-settings{border-radius:var(--admin-control-radius)}
.admin-body .editor-secondary-settings summary{padding:12px 14px}
.admin-body .editor-secondary-settings[open]>.field,.admin-body .editor-secondary-settings[open]>.field-grid{margin-inline:14px}
.admin-body .status-flow{border-radius:var(--admin-radius)}
.admin-body .inquiry-detail{gap:16px}
.admin-body .inquiry-detail>div>.panel:last-child,.admin-body .inquiry-detail>aside>.panel:last-child{margin-bottom:0}
.admin-body .admin-drawer-backdrop,.admin-body .media-library-dialog-backdrop{background:rgba(10,16,24,.5)}
.admin-body .admin-drawer-panel{border:0;border-left:1px solid var(--admin-line);border-radius:0;box-shadow:-8px 0 24px rgba(10,16,24,.12)}
.admin-body .admin-drawer-head{align-items:center;padding:16px 24px}
.admin-body .admin-drawer-close{border-color:transparent;background:transparent}
.admin-body .admin-drawer-body{padding:24px}
.admin-body .admin-drawer-body>form>.form-actions{bottom:-24px;margin:24px -24px -24px;padding:16px 24px}
.admin-body .admin-drawer-body .board-settings-panel:not([data-tab="fields"])>.editor-panel{padding:0;border:0;background:transparent}
.admin-body .admin-drawer-body .board-settings-panel:not([data-tab="fields"])> .editor-panel>form>.field-grid{padding:0;border:0;border-radius:0;background:transparent}
.admin-body .admin-drawer-body .board-settings-panel:not([data-tab="fields"]) .form-actions{margin:24px -24px -24px;padding:16px 24px;border-top:1px solid var(--admin-line);background:#fff;box-shadow:none}
.admin-body .admin-drawer-body .board-settings-panel[data-tab="fields"]>.editor-panel{padding:0;border:0;border-radius:0;background:transparent}
.admin-body .drawer-section{padding:16px;border-color:var(--admin-line-soft)}
.admin-body .drawer-profile{padding:0 0 16px;border:0;border-bottom:1px solid var(--admin-line-soft);border-radius:0;background:transparent}
.admin-body .admin-drawer-body .board-settings-panel .form-actions>.button{order:0}
.admin-body .admin-drawer-body .board-settings-panel .admin-dirty-state{order:1}
.admin-body .admin-drawer-body .board-settings-panel .form-message{order:2;flex:1 1 100%}
.admin-body .admin-drawer-body .board-settings-panel .form-message:empty{display:none}
.admin-body .account-danger-zone{border-color:#f1c6c2;background:var(--admin-danger-soft)}
.admin-body .account-danger-zone .panel-heading{margin-bottom:16px}
.admin-body .account-danger-zone .panel-heading h4{color:var(--admin-danger)}
.admin-body .admin-account-history{margin-top:24px;padding-top:20px;border-top:1px solid var(--admin-line-soft)}
.admin-body .media-detail-panel{border:0;border-left:1px solid var(--admin-line);border-radius:0;box-shadow:-8px 0 24px rgba(10,16,24,.12)}
.admin-body .media-detail-head{align-items:center;padding:16px 24px}
.admin-body .media-list-panel>.media-library{padding:16px}
.admin-body .media-library{grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px}
.admin-body .media-card{border-radius:var(--admin-radius);transition:border-color .15s ease}
.admin-body .media-card:hover{border-color:#b7c9e8}
.admin-body .media-card-open{border-radius:0}
.admin-body .media-card-preview{background:#eef1f5}
.admin-body .media-card-body{padding:12px 12px 0}
.admin-body .media-card>.row-actions{padding:10px 12px 12px}
.admin-body .media-card>.row-actions .button{height:var(--admin-control-height-sm);min-height:var(--admin-control-height-sm)}
.admin-body .media-library-dialog-panel{border-radius:var(--admin-radius);box-shadow:0 12px 32px rgba(18,25,33,.16)}
.admin-body .media-library-dialog-toolbar input{height:var(--admin-control-height)}
.admin-body .admin-drawer .button,.admin-body .media-detail-head .button,.admin-body .media-library-dialog .button,.admin-body .admin-save-modal-panel .button,.admin-body .form-error-modal-panel .button{height:var(--admin-control-height);min-height:var(--admin-control-height);padding:0 14px;border-radius:var(--admin-control-radius);font-size:14px}

/* 게시판 추가: 공통 드로어 폭과 패딩을 유지하고, 본문과 액션 영역의 리듬만 조정한다. */
.admin-body .admin-drawer[data-admin-drawer="board-create"] .admin-drawer-panel{width:min(640px,calc(100vw - 32px));min-width:40vw}
.admin-body .admin-drawer[data-admin-drawer="board-create"] .admin-drawer-body{padding:24px}
.admin-body .admin-board-create-form{align-content:start}
.admin-body .admin-board-create-form .drawer-form-note{margin:0 0 20px;padding:0;border:0;border-radius:0;background:transparent;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .admin-board-create-form .field-grid{column-gap:16px;row-gap:16px}
.admin-body .admin-board-create-form .field{margin:0}
.admin-body .admin-board-create-form textarea{min-height:140px}
.admin-body .admin-board-create-form .form-actions{position:static;margin:24px -24px -24px;padding:16px 24px;gap:8px}

/* 관리자 첫 설정: 각 기능을 읽기 쉬운 독립 행으로 나누고 토글 위치를 고정한다. */
.admin-body .admin-onboarding-panel{width:min(100%,1040px);max-width:1040px;padding:0;overflow:hidden}
.admin-body .admin-onboarding-form{display:grid}
.admin-body .admin-onboarding-profile{margin:0;padding:var(--admin-panel-pad)}
.admin-body .admin-onboarding-profile input{width:min(100%,560px)}
.admin-body .admin-onboarding-features{padding:var(--admin-panel-pad);border-top:1px solid var(--admin-line)}
.admin-body .admin-onboarding-section-heading{display:grid;gap:4px;margin-bottom:16px}
.admin-body .admin-onboarding-section-heading h3{margin:0;color:var(--admin-ink);font-size:var(--admin-type-section);font-weight:780;line-height:26px;letter-spacing:-.02em}
.admin-body .admin-onboarding-section-heading p{margin:0;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .admin-onboarding-panel .module-check-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:0;margin:0;overflow:hidden;border:1px solid var(--admin-line);border-radius:var(--admin-control-radius);background:#fff}
.admin-body .admin-onboarding-panel .admin-module-toggle{grid-template-columns:minmax(0,1fr) auto;gap:24px;min-height:0;padding:14px 16px;border:0;border-radius:0;background:transparent}
.admin-body .admin-onboarding-panel .admin-module-toggle+.admin-module-toggle{border-top:1px solid var(--admin-line-soft)}
.admin-body .admin-onboarding-panel .admin-module-toggle:hover{background:#f8faff}
.admin-body .admin-onboarding-panel .admin-module-toggle:has(input:checked){background:transparent}
.admin-body .admin-onboarding-panel .admin-module-toggle:has(input:checked):hover{background:#f8faff}
.admin-body .admin-onboarding-panel .admin-module-toggle .admin-toggle-label{display:grid;grid-template-columns:minmax(0,1fr);gap:5px;min-width:0;padding-right:12px}
.admin-body .admin-onboarding-panel .admin-module-toggle .admin-toggle-label strong,.admin-body .admin-onboarding-panel .admin-module-toggle .admin-toggle-label small{display:block;min-width:0}
.admin-body .admin-onboarding-panel .admin-module-toggle .admin-toggle-label strong{color:var(--admin-ink);font-size:14px;font-weight:750;line-height:20px}
.admin-body .admin-onboarding-panel .admin-module-toggle .admin-toggle-label small{color:var(--admin-muted);font-size:13px;line-height:19px}
.admin-body .admin-onboarding-panel .admin-module-toggle .admin-toggle-track{justify-self:end;margin-left:auto}
.admin-body .admin-onboarding-note{margin:12px 0 0;padding:0;border-radius:0;background:transparent;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .admin-onboarding-panel .form-actions{margin:0;padding:16px var(--admin-panel-pad);border-top:1px solid var(--admin-line);background:#fff}

/* 상세·편집·운영 화면 공통 보정 */
.admin-body .admin-list-panel>.panel-heading{margin:0;padding:16px;border-bottom:1px solid var(--admin-line)}
.admin-body .admin-list-panel>.empty{padding:40px 16px;text-align:center}
.admin-body .operation-stats{margin:0 0 16px}
.admin-body .operation-stats .stat strong{margin-top:2px}
.admin-body .admin-heading-actions .form-message{margin:0}
.admin-body .admin-heading-actions .form-message:empty{display:none}
.admin-body .admin-table td>strong:has(+small),.admin-body .admin-table td>strong+small{display:block}
.admin-body .admin-table td>strong+small{margin-top:2px}
.admin-body .admin-table td[data-label="관리자"],.admin-body .admin-table td[data-label="처리 시각"]{white-space:nowrap}
.admin-body .editor-status-panel .editor-status-actions{justify-content:flex-start;margin:0}
.admin-body .editor-status-panel .admin-dirty-state{margin-top:4px}
.admin-body .editor-status-control-row{display:flex;align-items:center;gap:8px;min-width:0;order:3}
.admin-body .editor-status-control-row select{flex:1 1 auto;width:auto;min-width:0}
.admin-body .editor-delete-button{flex:0 0 auto}
.admin-body .editor-status-panel>.field:has(+ .editor-status-actions){margin-bottom:8px}
.admin-body .image-upload-control .file-picker{order:0}
.admin-body .admin-inspector .image-upload-control{flex-wrap:nowrap}
.admin-body .admin-inspector .image-upload-control .image-file-name{flex:1 1 0}
.admin-body .rich-editor-surface:not(:has(>.ql-editor)){padding:18px 20px}
/* 기능 구성: 기능별 카드 대신 한 장의 목록으로 묶고, 토글과 겹치는 상태 배지는 숨긴다. */
.admin-body .module-config-panel .module-grid{gap:0;overflow:hidden;border:1px solid var(--admin-line);border-radius:var(--admin-radius);background:#fff}
.admin-body .module-config-panel .module-card{min-height:0;padding:14px 20px;border:0;border-bottom:1px solid var(--admin-line-soft);border-radius:0}
.admin-body .module-config-panel .module-card:last-child{border-bottom:0}
.admin-body .module-config-panel .module-toggle-copy>strong{font-size:15px;line-height:22px}
.admin-body .module-config-panel .module-toggle-copy>small{font-size:13px;line-height:20px}
.admin-body .module-config-panel .module-state{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.admin-body .module-config-panel .module-row-action{min-width:48px;padding-left:16px;border-left:0}
/* 드로어 안쪽 섹션은 카드 대신 구분선으로 나눈다. */
.admin-body .admin-drawer-body .drawer-profile{margin:0;padding:0 0 16px;border-bottom:0}
.admin-body .admin-drawer-body .drawer-section{margin:0;padding:20px 0;border:0;border-top:1px solid var(--admin-line-soft);border-radius:0;background:transparent}
.admin-body .admin-drawer-body .drawer-section:last-child{padding-bottom:0}
.admin-body [data-admin-drawer="user-edit"] .drawer-profile{padding-bottom:20px}
.admin-body [data-admin-drawer="user-edit"] .drawer-section:not(:last-child){padding-block:24px}
.admin-body [data-admin-drawer="user-edit"] .drawer-section .panel-heading{margin-bottom:16px}
.admin-body [data-admin-drawer="user-edit"] .drawer-section-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
.admin-body [data-admin-drawer="user-edit"] .admin-account-info .admin-account-history{margin-top:24px}
.admin-body [data-admin-drawer="user-edit"] .drawer-section>p+.button{margin-top:12px}
.admin-body .admin-drawer-body .account-danger-zone{background:transparent}
.admin-body .admin-drawer-body .account-danger-zone .panel-heading h4{color:var(--admin-danger)}
.admin-body .button.danger-text{border-color:transparent;background:transparent;color:var(--admin-danger);padding:0 8px}
.admin-body .button.danger-text:hover{border-color:transparent;background:var(--admin-danger-soft);color:var(--admin-danger)}
.admin-body .field input[type=file],.admin-body input[type=file]{height:auto;min-height:0;padding:0;border:0;background:transparent;color:var(--admin-muted);font-size:13px;line-height:32px}
.admin-body input[type=file]::file-selector-button{height:var(--admin-control-height-sm);margin-right:10px;padding:0 10px;border:1px solid #d0d5dd;border-radius:6px;background:#fff;color:#344054;font:inherit;font-size:13px;font-weight:700;cursor:pointer}
.admin-body input[type=file]::file-selector-button:hover{border-color:#98a2b3;background:#f8fafc}
.admin-body .field>.upload-row,.admin-body .field>[data-image-preview]{order:3}
.admin-body .upload-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-width:0}
.admin-body .upload-row input[type=file]{flex:0 1 auto;width:auto;max-width:100%}
.admin-body .admin-drawer-body .drawer-section .full-button{width:auto}
.admin-body [data-image-preview]:empty{display:none}
.admin-body [data-image-preview] img{display:block;width:auto;max-width:min(320px,100%);max-height:200px;margin-top:4px;border:1px solid var(--admin-line);border-radius:var(--admin-control-radius);object-fit:contain;background:#f4f6f8}
.admin-body .lesson-list>.lesson-editor{padding:16px 0;border-top:1px solid var(--admin-line-soft)}
.admin-body .lesson-list>.lesson-editor:first-child{padding-top:0;border-top:0}
.admin-body .lesson-list+.lesson-editor{margin-top:8px;padding:16px;border-radius:var(--admin-control-radius);background:#f8fafc}
.admin-body .lesson-editor .field-grid{align-items:end}
.admin-body .lesson-editor .admin-toggle{min-height:var(--admin-control-height);margin-bottom:16px}
.admin-body .lesson-editor .row-actions{margin-top:0}
.admin-body .lesson-editor .form-message:empty{display:none}
.admin-body .inquiry-settings-panel{max-width:none}
.admin-body .settings-panel .admin-toggle,.admin-body .editor-panel>form>.admin-toggle{margin-bottom:8px}

/* 편집 화면: 왼쪽은 종이처럼 쓰는 문서, 오른쪽은 카드 없이 설정만 모은 사이드바. */
.admin-body .admin-editor-heading h2{font-size:22px;line-height:30px;letter-spacing:-.025em}
.admin-body .editor-panel:has(>.admin-editor-form){padding:0;border:0;border-radius:0;background:transparent}
.admin-body .admin-editor-form .admin-editor-layout{grid-template-columns:minmax(0,1fr) 300px;gap:32px}
.admin-body .admin-editor-form .admin-editor-main{--editor-pad:28px;min-width:0;padding:28px var(--editor-pad) 32px;border:1px solid var(--admin-line);border-radius:var(--admin-radius);background:#fff}
.admin-body .admin-editor-form .admin-inspector{top:24px;padding:4px 0 0;border-left:0}
.admin-body .admin-editor-form .admin-inspector .panel+.panel{margin-top:4px;padding-top:20px;border-top:1px solid var(--admin-line)}
.admin-body .admin-editor-form .admin-inspector .panel-heading{margin-bottom:12px}
.admin-body .admin-editor-form .admin-inspector .panel-heading h3{font-size:14px;line-height:20px;font-weight:750;letter-spacing:-.01em}
.admin-body .admin-editor-form .admin-inspector .field label{font-size:13px}
.admin-body .admin-editor-form .admin-inspector .image-preview-box{aspect-ratio:3/2;min-height:0;background:#eceff3}
.admin-body .admin-editor-form .editor-inline-pair{column-gap:12px}
.admin-body .editor-status-panel .editor-status-actions .form-message{display:none}
.admin-body .editor-status-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}
.admin-body .editor-status-head label,.admin-body .editor-status-head h3{margin:0;display:flex;align-items:center;gap:8px}
.admin-body .editor-status-head .button{flex:0 0 auto;height:var(--admin-control-height);min-height:var(--admin-control-height);border-radius:var(--admin-control-radius);font-size:14px}
.admin-body .admin-editor-heading:has([type="submit"]:not([hidden])){position:sticky;top:0;z-index:20;padding:12px 0;margin-top:-12px;background:var(--admin-canvas)}
.admin-body .admin-inspector .upload-row{flex-wrap:nowrap}
.admin-body .admin-inspector .upload-row input[type=file]{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.admin-body .editor-title-field>label,.admin-body .editor-body-field>label{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.admin-body .editor-title-field{margin:0 0 12px}
.admin-body .field.editor-title-field input{height:auto;min-height:0;padding:0;border:0;border-radius:0;background:transparent;color:var(--admin-ink);font-size:28px;font-weight:780;line-height:38px;letter-spacing:-.03em}
.admin-body .editor-excerpt-field>label,.admin-body .editor-description-field>label{color:var(--admin-faint);font-size:12px;font-weight:700;line-height:18px}
.admin-body .editor-excerpt-field{gap:4px;margin:0 0 24px}
.admin-body .field.editor-excerpt-field textarea.editor-excerpt{min-height:52px!important;height:auto;padding:0;border:0;border-radius:0;background:transparent;color:#475467;font-size:16px;line-height:26px;resize:none;field-sizing:content}
.admin-body .editor-description-field{gap:4px;margin:0;padding-top:20px;border-top:1px solid var(--admin-line-soft)}
.admin-body .field.editor-description-field textarea{min-height:360px;padding:0;border:0;border-radius:0;background:transparent;color:var(--admin-ink);font-size:16px;line-height:1.8;resize:none;field-sizing:content}
.admin-body .field.editor-title-field input:hover,.admin-body .field.editor-title-field input:focus,.admin-body .field.editor-excerpt-field textarea:hover,.admin-body .field.editor-excerpt-field textarea:focus,.admin-body .field.editor-description-field textarea:hover,.admin-body .field.editor-description-field textarea:focus{border:0;box-shadow:none;outline:0}
.admin-body .editor-title-field input::placeholder,.admin-body .editor-excerpt-field textarea::placeholder,.admin-body .editor-description-field textarea::placeholder{color:#b4bcc6}
.admin-body .editor-body-field{margin:0}
.admin-body .editor-body-field .rich-editor{border:0;border-radius:0;background:transparent}
.admin-body .editor-body-field .rich-editor-toolbar{position:sticky;top:0;z-index:5;width:auto;margin:0 calc(var(--editor-pad) * -1);padding:8px var(--editor-pad);border-top:1px solid var(--admin-line-soft);border-bottom:1px solid var(--admin-line-soft);background:rgba(255,255,255,.97)}
.admin-body .editor-body-field .rich-editor-surface,.admin-body .editor-body-field .rich-editor-surface .ql-editor,.admin-body .editor-body-field .rich-editor-source{min-height:480px;font-size:16px;line-height:1.8}
.admin-body .editor-body-field .rich-editor-surface .ql-editor,.admin-body .editor-body-field .rich-editor-surface:not(:has(>.ql-editor)),.admin-body .editor-body-field .rich-editor-source{padding:24px 0}
.admin-body .editor-body-field .rich-editor-surface .ql-editor:focus{box-shadow:none}
.admin-body .editor-body-field .rich-editor-toolbar{border-radius:0}
.admin-body .editor-body-field .rich-editor-footer{padding:12px 0 0;border-top:1px solid var(--admin-line-soft)}
.admin-body .admin-editor-main .editor-note{display:flex;flex-wrap:wrap;gap:2px 8px;margin:0 0 24px;padding:10px 14px;border:0;border-radius:var(--admin-control-radius)}
.admin-body .admin-editor-main .editor-note strong,.admin-body .admin-editor-main .editor-note span{font-size:13px;line-height:20px}
.admin-body .admin-editor-main .editor-note-inline{margin:0 0 16px;padding:0;border:0;border-radius:0;background:transparent}
.admin-body .admin-editor-main .editor-note-inline strong{color:var(--admin-warning)}
.admin-body .admin-editor-main .editor-note-inline span{color:var(--admin-muted)}
.admin-body .admin-editor-main .editor-secondary-settings{margin:24px calc(var(--editor-pad) * -1) 0;border:0;border-top:1px solid var(--admin-line-soft);border-radius:0}
.admin-body .admin-editor-main .editor-secondary-settings summary{padding:16px var(--editor-pad)}
.admin-body .admin-editor-main .editor-secondary-settings[open]>.field,.admin-body .admin-editor-main .editor-secondary-settings[open]>.field-grid{margin-inline:var(--editor-pad)}
.admin-body .admin-editor-main .custom-fields-section,.admin-body .admin-editor-main .editor-secondary-settings+.custom-fields-section{margin:24px calc(var(--editor-pad) * -1) 0;padding:24px var(--editor-pad) 0;border-top:1px solid var(--admin-line-soft)}

@media (max-width:1120px){
  .admin-body .admin-main{padding:32px 32px 72px}
  .admin-body .admin-menu-button{margin:0 0 16px}
  .admin-body .admin-editor-form .admin-editor-main{--editor-pad:24px}
  .admin-body .admin-dashboard-grid{grid-template-columns:minmax(0,1fr)}
  .admin-body .admin-editor-form .admin-editor-layout{grid-template-columns:minmax(0,1fr);gap:0}
  .admin-body .admin-editor-form .admin-inspector{position:static;margin-top:24px;padding:24px 0 0;border-left:0;border-top:1px solid var(--admin-line-soft)}
  .admin-body .inquiry-detail{grid-template-columns:minmax(0,1fr)}
  .admin-body .inquiry-detail>aside{position:static}
  .admin-body .module-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .admin-body .module-config-panel .module-grid{grid-template-columns:minmax(0,1fr)}
}
@media (max-width:760px){
  .admin-body .admin-main{padding:24px 16px 64px}
  .admin-body{--admin-panel-pad:16px}
  .admin-body .media-library-dialog{padding:12px}
  .admin-body .media-library-dialog-panel{width:calc(100vw - 24px);height:70vh;max-width:none;max-height:calc(100vh - 24px);padding:16px}
  .admin-body .media-library-dialog-toolbar{flex-wrap:wrap}
  .admin-body .media-library-dialog-toolbar input{flex:1 1 100%}
  .admin-body .media-library-dialog-toolbar select{flex:1 1 0;width:auto}
  .admin-body .media-library-picker-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .admin-body .media-library-picker-item{padding:7px}
  .admin-body .media-library-picker-item img{height:clamp(92px,16vh,150px)}
  .admin-body .media-library-picker-file{height:clamp(92px,16vh,150px)}
  .admin-body .media-library-picker-add{min-height:150px}
  .admin-body .media-attachment-item{grid-template-columns:auto minmax(0,1fr) auto}
  .admin-body .media-attachment-meta{grid-column:2;grid-row:2}
  .admin-body .media-attachment-item .button{grid-column:3;grid-row:1 / span 2}
  .admin-body .admin-save-modal{padding:16px}
  .admin-body .admin-save-modal-panel{padding:22px}
  .admin-body .admin-page-heading,.admin-body .admin-editor-heading,.admin-body .admin-detail-heading{align-items:stretch;gap:12px;margin-bottom:20px}
  .admin-body .admin-editor-heading-actions{justify-content:flex-start}
  .admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2,.admin-body .admin-detail-heading h2,.admin-body .admin-welcome h2{font-size:24px;line-height:32px}
  .admin-body .panel{padding:var(--admin-panel-pad);border-radius:var(--admin-radius)}
  .admin-body .admin-board-table{min-width:0;table-layout:auto}
  .admin-body .admin-board-table th:nth-child(n),.admin-body .admin-board-table td:nth-child(n){width:auto}
  .admin-body .admin-board-table .board-post-count{justify-content:flex-start}
  .admin-body .dashboard-status-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
  .admin-body .dashboard-status-stats .stat{padding:16px}
  .admin-body .dashboard-status-stats .stat:nth-child(2)::after{display:none}
  .admin-body .dashboard-status-stats .stat:nth-child(-n+2){border-bottom:1px solid var(--admin-line-soft)}
  .admin-body .dashboard-status-stats .stat strong{font-size:24px;line-height:32px}
  .admin-body .admin-table tr{padding:12px 14px;border-radius:var(--admin-radius)}
  .admin-body .admin-table th,.admin-body .admin-table td,.admin-body .panel:not(.admin-list-panel) .admin-table td:first-child,.admin-body .panel:not(.admin-list-panel) .admin-table td:last-child{padding:4px 0}
  .admin-body .admin-table td:first-child{padding-bottom:6px}
  .admin-body .admin-inquiry-table td[data-label="문의"]{padding:0 0 6px}
  .admin-body .panel:not(.admin-list-panel) .admin-table tr{margin:0;padding:12px 0;border:0;border-bottom:1px solid var(--admin-line-soft);border-radius:0}
  .admin-body .panel:not(.admin-list-panel) .admin-table tbody tr:last-child{border-bottom:0}
  .admin-body .admin-table:has(.admin-row-check) tr{display:grid!important;grid-template-columns:24px minmax(0,1fr);column-gap:10px}
  .admin-body .admin-table:has(.admin-row-check) td:first-child{grid-column:1;grid-row:1;width:24px;min-width:24px;max-width:24px;padding:2px 0}
  .admin-body .admin-table:has(.admin-row-check) td:nth-child(2){grid-column:2;grid-row:1;width:auto;padding:0}
  .admin-body .admin-table:has(.admin-row-check) td:nth-child(n+3){grid-column:1/-1}
  .admin-body .settings-panel,.admin-body .inquiry-settings-panel{padding:var(--admin-panel-pad)}
  .admin-body .admin-drawer-head,.admin-body .media-detail-head{padding:12px 16px}
  .admin-body .admin-drawer-body,.admin-body .admin-drawer[data-admin-drawer="board-create"] .admin-drawer-body,.admin-body .media-detail-content{padding:16px}
  .admin-body .admin-drawer-body>form>.form-actions{bottom:-16px}
  .admin-body .admin-drawer-body>form>.form-actions,.admin-body .admin-drawer-body .board-settings-panel:not([data-tab="fields"]) .form-actions,.admin-body .admin-board-create-form .form-actions{margin:20px -16px -16px;padding:12px 16px}
  .admin-body .admin-board-create-form .drawer-form-note{margin-bottom:16px}
  .admin-body .admin-onboarding-panel .admin-module-toggle{gap:16px;padding:12px 14px}
  .admin-body .admin-onboarding-panel .form-actions{padding:12px var(--admin-panel-pad)}
  .admin-body .module-config-panel .module-card{grid-template-columns:minmax(0,1fr);gap:12px;padding:16px}
  .admin-body .module-config-panel .module-toggle-label{gap:12px}
  .admin-body .module-config-panel .module-toggle-control{gap:8px}
  .admin-body .media-list-panel>.media-library{padding:12px}
  .admin-body .media-list-panel>.pagination{padding-inline:12px}
  .admin-body .media-library{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  .admin-body .rich-editor-toolbar{padding:6px}
  .admin-body .admin-page-heading h2 .admin-count{margin-left:8px;font-size:18px}
  .admin-body .admin-editor-form .admin-editor-main{--editor-pad:16px;padding-top:20px;padding-bottom:24px}
  .admin-body .field.editor-title-field input{font-size:22px;line-height:30px}
  .admin-body .admin-editor-heading h2{font-size:20px;line-height:28px}
  .admin-body .editor-body-field .rich-editor-surface,.admin-body .editor-body-field .rich-editor-surface .ql-editor,.admin-body .editor-body-field .rich-editor-source{min-height:320px}
  .admin-body .editor-body-field .rich-editor-surface .ql-editor,.admin-body .editor-body-field .rich-editor-surface:not(:has(>.ql-editor)),.admin-body .editor-body-field .rich-editor-source{padding:16px 0}
  .admin-body .admin-heading-actions{justify-content:flex-start}
  .admin-body .admin-list-filters{padding:12px}
  .admin-body .admin-bulk-bar{align-items:stretch;flex-wrap:wrap;gap:8px;padding:10px 12px}
  .admin-body .admin-bulk-summary{flex:1 1 100%;margin-right:0}
  .admin-body .admin-bulk-bar select{flex:1 1 140px;min-width:0}
  .admin-body .admin-bulk-bar .button{flex:0 0 auto}
  .admin-body .admin-search-field{flex-basis:100%;max-width:none}
  .admin-body .admin-list-filters select{flex:1 1 140px}
  .admin-body .admin-list-panel>.filter-chips{padding-inline:12px}
  .admin-body .admin-board-table td[data-label="관리"]:before{display:none}
  .admin-body .admin-list-panel .admin-table tr{margin:0;padding:12px 16px;border:0;border-bottom:1px solid var(--admin-line-soft);border-radius:0;background:transparent}
  .admin-body .admin-list-panel .admin-table tbody tr:last-child{border-bottom:0}
  .admin-body .module-config-panel .module-card{grid-template-columns:minmax(0,1fr) auto;gap:12px}
  .admin-body .module-config-panel .module-row-action{min-width:0;padding:0;border:0}
}
@media (max-width:420px){
  .admin-body .admin-main{padding-inline:12px}
  .admin-body .module-grid,.admin-body .module-config-panel .module-grid{grid-template-columns:minmax(0,1fr)}
  .admin-body .dashboard-status-stats{grid-template-columns:1fr}
  .admin-body .dashboard-status-stats .stat{grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:2px 16px}
  .admin-body .dashboard-status-stats .stat::after{display:none!important}
  .admin-body .dashboard-status-stats .stat:not(:last-child){border-bottom:1px solid var(--admin-line-soft)}
  .admin-body .dashboard-status-stats .stat strong{grid-column:2;grid-row:1 / span 2}
  .admin-body .dashboard-status-stats .stat small{grid-column:1}
}

/* Quill is bundled without its Snow stylesheet, so render its format classes here. */
.admin-body .rich-editor-surface .ql-editor .ql-font-serif{font-family:Georgia,"Times New Roman",serif}
.admin-body .rich-editor-surface .ql-editor .ql-font-monospace{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.admin-body .rich-editor-surface .ql-editor .ql-align-center{text-align:center}
.admin-body .rich-editor-surface .ql-editor .ql-align-right{text-align:right}
.admin-body .rich-editor-surface .ql-editor .ql-align-justify{text-align:justify}
.admin-body .rich-editor-surface .ql-editor .ql-direction-rtl{direction:rtl;text-align:inherit}
.admin-body .rich-editor-surface .ql-editor a{color:var(--admin-accent);text-decoration:underline;text-underline-offset:2px}
.admin-body .rich-editor-surface .ql-editor blockquote{margin:0 0 12px;padding:4px 0 4px 14px;border-left:3px solid #cbd5e1;color:#526171}
.admin-body .rich-editor-surface .ql-editor .ql-code-block-container{margin:0 0 12px;padding:12px 14px;overflow-x:auto;border:1px solid #e2e8f0;border-radius:8px;background:#f7f9fc;color:#243447;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:14px;line-height:1.65}
.admin-body .rich-editor-surface .ql-editor .ql-code-block{white-space:pre}
.admin-body .rich-editor-surface .ql-editor{counter-reset:rich-list-0 rich-list-1 rich-list-2 rich-list-3 rich-list-4 rich-list-5 rich-list-6 rich-list-7 rich-list-8 rich-list-9}
.admin-body .rich-editor-surface .ql-editor ol{margin:0;padding-left:1.5em;list-style:none;counter-reset:rich-list-0 rich-list-1 rich-list-2 rich-list-3 rich-list-4 rich-list-5 rich-list-6 rich-list-7 rich-list-8 rich-list-9}
.admin-body .rich-editor-surface .ql-editor li{position:relative;padding-left:1.5em;list-style:none}
.admin-body .rich-editor-surface .ql-editor li>.ql-ui{position:absolute}
.admin-body .rich-editor-surface .ql-editor li>.ql-ui:before{display:inline-block;width:1.2em;margin-left:-1.5em;margin-right:.3em;text-align:right;white-space:nowrap}
.admin-body .rich-editor-surface .ql-editor li[data-list]{counter-reset:rich-list-1 rich-list-2 rich-list-3 rich-list-4 rich-list-5 rich-list-6 rich-list-7 rich-list-8 rich-list-9}
.admin-body .rich-editor-surface .ql-editor li[data-list="bullet"]>.ql-ui:before{content:"\2022"}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"]{counter-increment:rich-list-0}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"]>.ql-ui:before{content:counter(rich-list-0,decimal) ". "}
.admin-body .rich-editor-surface .ql-editor li[data-list].ql-indent-1{counter-reset:rich-list-2 rich-list-3 rich-list-4 rich-list-5 rich-list-6 rich-list-7 rich-list-8 rich-list-9}
.admin-body .rich-editor-surface .ql-editor li[data-list].ql-indent-2{counter-reset:rich-list-3 rich-list-4 rich-list-5 rich-list-6 rich-list-7 rich-list-8 rich-list-9}
.admin-body .rich-editor-surface .ql-editor li[data-list].ql-indent-3{counter-reset:rich-list-4 rich-list-5 rich-list-6 rich-list-7 rich-list-8 rich-list-9}
.admin-body .rich-editor-surface .ql-editor li[data-list].ql-indent-4{counter-reset:rich-list-5 rich-list-6 rich-list-7 rich-list-8 rich-list-9}
.admin-body .rich-editor-surface .ql-editor li[data-list].ql-indent-5{counter-reset:rich-list-6 rich-list-7 rich-list-8 rich-list-9}
.admin-body .rich-editor-surface .ql-editor li[data-list].ql-indent-6{counter-reset:rich-list-7 rich-list-8 rich-list-9}
.admin-body .rich-editor-surface .ql-editor li[data-list].ql-indent-7{counter-reset:rich-list-8 rich-list-9}
.admin-body .rich-editor-surface .ql-editor li[data-list].ql-indent-8{counter-reset:rich-list-9}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-1{counter-increment:rich-list-1}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-1>.ql-ui:before{content:counter(rich-list-1,lower-alpha) ". "}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-2{counter-increment:rich-list-2}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-2>.ql-ui:before{content:counter(rich-list-2,lower-roman) ". "}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-3{counter-increment:rich-list-3}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-3>.ql-ui:before{content:counter(rich-list-3,decimal) ". "}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-4{counter-increment:rich-list-4}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-4>.ql-ui:before{content:counter(rich-list-4,lower-alpha) ". "}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-5{counter-increment:rich-list-5}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-5>.ql-ui:before{content:counter(rich-list-5,lower-roman) ". "}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-6{counter-increment:rich-list-6}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-6>.ql-ui:before{content:counter(rich-list-6,decimal) ". "}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-7{counter-increment:rich-list-7}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-7>.ql-ui:before{content:counter(rich-list-7,lower-alpha) ". "}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-8{counter-increment:rich-list-8}
.admin-body .rich-editor-surface .ql-editor li[data-list="ordered"].ql-indent-8>.ql-ui:before{content:counter(rich-list-8,lower-roman) ". "}
.admin-body .rich-editor-surface .ql-editor .ql-indent-1:not(.ql-direction-rtl){padding-left:3em}
.admin-body .rich-editor-surface .ql-editor .ql-indent-2:not(.ql-direction-rtl){padding-left:6em}
.admin-body .rich-editor-surface .ql-editor .ql-indent-3:not(.ql-direction-rtl){padding-left:9em}
.admin-body .rich-editor-surface .ql-editor .ql-indent-4:not(.ql-direction-rtl){padding-left:12em}
.admin-body .rich-editor-surface .ql-editor .ql-indent-5:not(.ql-direction-rtl){padding-left:15em}
.admin-body .rich-editor-surface .ql-editor .ql-indent-6:not(.ql-direction-rtl){padding-left:18em}
.admin-body .rich-editor-surface .ql-editor .ql-indent-7:not(.ql-direction-rtl){padding-left:21em}
.admin-body .rich-editor-surface .ql-editor .ql-indent-8:not(.ql-direction-rtl){padding-left:24em}
.admin-body .rich-editor-surface .ql-editor li.ql-indent-1:not(.ql-direction-rtl){padding-left:4.5em}
.admin-body .rich-editor-surface .ql-editor li.ql-indent-2:not(.ql-direction-rtl){padding-left:7.5em}
.admin-body .rich-editor-surface .ql-editor li.ql-indent-3:not(.ql-direction-rtl){padding-left:10.5em}
.admin-body .rich-editor-surface .ql-editor li.ql-indent-4:not(.ql-direction-rtl){padding-left:13.5em}
.admin-body .rich-editor-surface .ql-editor li.ql-indent-5:not(.ql-direction-rtl){padding-left:16.5em}
.admin-body .rich-editor-surface .ql-editor li.ql-indent-6:not(.ql-direction-rtl){padding-left:19.5em}
.admin-body .rich-editor-surface .ql-editor li.ql-indent-7:not(.ql-direction-rtl){padding-left:22.5em}
.admin-body .rich-editor-surface .ql-editor li.ql-indent-8:not(.ql-direction-rtl){padding-left:25.5em}
.admin-body .rich-editor-surface .ql-editor li.ql-direction-rtl{padding-right:1.5em}
.admin-body .rich-editor-surface .ql-editor li.ql-direction-rtl>.ql-ui:before{margin-left:.3em;margin-right:-1.5em;text-align:left}
/* Payment settings: show the active method first and keep connector forms on demand. */
.admin-body .payment-current-method{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:16px;margin:0 0 28px;padding:0;border:0;border-radius:0;background:transparent}
.admin-body .payment-current-copy{display:grid;gap:3px;min-width:0}
.admin-body .payment-current-copy>span{color:var(--admin-muted);font-size:12px;font-weight:700}
.admin-body .payment-current-copy>strong{color:var(--admin-ink);font-size:16px;line-height:22px}
.admin-body .payment-current-copy>small{color:var(--admin-muted);font-size:12px;line-height:18px}
.admin-body .payment-current-state{color:var(--admin-accent);font-size:13px;font-weight:750;white-space:nowrap}
.admin-body .payment-current-method.needs-setup .payment-current-state{color:#8a5a00}
.admin-body .payment-section-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin:0 0 12px}
.admin-body .payment-section-heading h3{margin:0;color:var(--admin-ink);font-size:18px;font-weight:780;line-height:26px}
.admin-body .payment-section-heading p{margin:4px 0 0;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .payment-provider-list{display:grid;gap:10px;margin:0 0 24px}
.admin-body .panel.payment-provider{margin:0;padding:0;overflow:hidden}
.admin-body .payment-provider-summary{display:grid;grid-template-columns:40px minmax(0,1fr) auto 18px;align-items:center;gap:14px;min-height:76px;padding:14px 20px;cursor:pointer;list-style:none}
.admin-body .payment-provider-summary::-webkit-details-marker{display:none}
.admin-body .payment-provider-summary:focus-visible{position:relative;z-index:1;outline:3px solid rgba(23,105,210,.24);outline-offset:-3px}
.admin-body .payment-provider-summary:hover{background:#f8fafc}
.admin-body .payment-provider-mark{display:grid;place-items:center;width:38px;height:38px;border:1px solid var(--admin-line);border-radius:9px;background:#f7f9fc;color:var(--admin-accent);font-size:14px;font-weight:800}
.admin-body .payment-provider-title{display:grid;gap:3px;min-width:0}
.admin-body .payment-provider-title strong{color:var(--admin-ink);font-size:15px;font-weight:760;line-height:21px}
.admin-body .payment-provider-title small{color:var(--admin-muted);font-size:12px;line-height:18px}
.admin-body .payment-provider-meta{display:grid;justify-items:end;gap:3px;white-space:nowrap}
.admin-body .payment-provider-meta small{color:var(--admin-muted);font-size:11px}
.admin-body .payment-provider-meta>span{color:#8a5a00;font-size:12px;font-weight:700}
.admin-body .payment-provider-meta>span.is-configured{color:#18794e}
.admin-body .payment-provider-summary:after{width:8px;height:8px;border-right:1.5px solid #77818d;border-bottom:1.5px solid #77818d;content:"";transform:rotate(45deg);transition:transform .15s ease}
.admin-body .payment-provider[open]>.payment-provider-summary{border-bottom:1px solid var(--admin-line-soft);background:#fbfcfe}
.admin-body .payment-provider[open]>.payment-provider-summary:after{transform:rotate(225deg)}
.admin-body .payment-provider-content{display:grid;gap:18px;padding:20px}
.admin-body .payment-provider-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;margin:0}
.admin-body .payment-provider-facts>div{display:grid;align-content:start;gap:4px;min-width:0;padding:11px 13px;border-radius:8px;background:#f6f8fa}
.admin-body .payment-provider-facts dt{color:var(--admin-muted);font-size:11px;font-weight:700;line-height:16px}
.admin-body .payment-provider-facts dd{margin:0;color:var(--admin-ink);font-size:13px;font-weight:650;line-height:19px;overflow-wrap:anywhere}
.admin-body .payment-provider-facts code{font-size:12px}
.admin-body .payment-provider-facts .payment-webhook-value{display:grid;justify-items:start;gap:8px}
.admin-body .payment-webhook-value code{overflow-wrap:anywhere}
.admin-body .payment-provider .field-grid{grid-template-columns:repeat(3,minmax(0,1fr));column-gap:18px}.admin-body .payment-provider .field-grid>.field[data-payment-environment-field][hidden]{display:none!important}
.admin-body .payment-toggle{position:relative;display:flex;align-items:center;gap:11px;width:max-content;max-width:100%;min-height:42px;margin-top:2px;color:var(--admin-ink);font-size:13px;font-weight:700;cursor:pointer}
.admin-body .payment-toggle>input{position:absolute;width:1px;height:1px;opacity:0}
.admin-body .payment-toggle-track{position:relative;flex:0 0 42px;width:42px;height:24px;border-radius:999px;background:#c6cbd2;transition:background .15s ease}
.admin-body .payment-toggle-track:after{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.18);content:"";transition:transform .15s ease}
.admin-body .payment-toggle>input:checked+.payment-toggle-track{background:var(--admin-accent)}
.admin-body .payment-toggle>input:checked+.payment-toggle-track:after{transform:translateX(18px)}
.admin-body .payment-toggle:has(input:focus-visible){outline:3px solid rgba(20,120,242,.25);outline-offset:4px;border-radius:5px}
.admin-body .payment-provider .form-actions{margin-top:18px;padding-top:14px}
.admin-body .payment-provider-content>.notice{margin:0}
.admin-body .payment-events .panel-heading{align-items:center}
.admin-body .payment-events .panel-heading p{margin:3px 0 0;color:var(--admin-muted);font-size:12px;line-height:18px}
@media(max-width:1000px){
  .admin-body .payment-provider .field-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:760px){
  .admin-body .payment-current-method{grid-template-columns:minmax(0,1fr) auto;gap:12px;margin-bottom:22px;padding:0}
  .admin-body .payment-current-method>.button{grid-column:1 / -1;justify-self:start}
  .admin-body .payment-current-state{justify-self:end}
  .admin-body .payment-provider-summary{grid-template-columns:36px minmax(0,1fr) 16px;gap:10px;padding:13px 14px}
  .admin-body .payment-provider-mark{width:34px;height:34px}
  .admin-body .payment-provider-meta{grid-column:2;grid-row:2;display:flex;justify-items:start;gap:8px}
  .admin-body .payment-provider-summary:after{grid-column:3;grid-row:1}
  .admin-body .payment-provider-content{gap:14px;padding:16px}
  .admin-body .payment-provider .field-grid{grid-template-columns:minmax(0,1fr)}
}
@media(max-width:420px){
  .admin-body .payment-current-method{grid-template-columns:minmax(0,1fr) auto;gap:10px}
  .admin-body .payment-current-state{grid-column:2;justify-self:start}
  .admin-body .payment-current-method>.button{grid-column:1 / -1}
  .admin-body .payment-section-heading{align-items:flex-start}
}

/* Product fulfillment and lesson editing. */
.admin-body .product-fulfillment-panel>.panel-heading{margin-bottom:24px}
.admin-body :is(.product-fulfillment-panel,[data-booking-fields])>.field-grid{row-gap:20px;column-gap:24px;margin-bottom:24px}
.admin-body :is(.product-fulfillment-panel,[data-booking-fields])>.field-grid>.field{margin:0}
.admin-body .course-lessons-panel{width:100%;max-width:none;margin:32px 0}
.admin-body .course-lessons-panel>.panel-heading{margin-bottom:24px}
.admin-body .lesson-list{display:grid;gap:12px;margin-bottom:12px}
.admin-body .lesson-item{border:1px solid var(--admin-line);border-radius:8px;background:#fff;overflow:hidden}
.admin-body .lesson-item>summary{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:20px;cursor:pointer;list-style:none}
.admin-body .lesson-item>summary::-webkit-details-marker{display:none}
.admin-body .lesson-item>summary>div{display:grid;gap:6px;min-width:0}
.admin-body .lesson-item>summary strong{font-size:15px;line-height:1.5;overflow-wrap:anywhere}
.admin-body .lesson-item>summary small{color:var(--admin-muted);font-size:13px}
.admin-body .lesson-item-chevron{flex:none;width:8px;height:8px;margin:0 4px 4px 0;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg);color:var(--admin-muted)}
.admin-body .lesson-item[open] .lesson-item-chevron{margin-bottom:0;transform:rotate(225deg)}
.admin-body .lesson-item[open]>summary{border-bottom:1px solid var(--admin-line);background:#f8fafb}
.admin-body .lesson-item .lesson-editor{display:grid;gap:24px;margin:0;padding:24px;border:0}
.admin-body .lesson-editor>.field-grid{column-gap:24px;row-gap:20px}
.admin-body .lesson-editor .field{margin:0}
.admin-body .lesson-publish-options{display:flex;flex-wrap:wrap;align-items:center;gap:20px 28px;padding:0 0 24px;border-bottom:1px solid var(--admin-line)}
.admin-body .lesson-publish-options .admin-toggle{margin:0}
.admin-body .lesson-body-field .rich-editor{width:100%;min-width:0}
.admin-body .lesson-body-field .rich-editor-surface,.admin-body .lesson-body-field .rich-editor-surface .ql-editor,.admin-body .lesson-body-field .rich-editor-source{min-height:260px}
@media(max-width:600px){.admin-body .lesson-item>summary,.admin-body .lesson-item .lesson-editor{padding:18px}.admin-body .lesson-publish-options{align-items:flex-start;flex-direction:column;gap:16px}}

/* Course editor tabs follow the shared admin content width. */
.admin-body .course-editor-shell{width:100%;max-width:var(--admin-page-max);min-width:0;margin:0}
.admin-body .course-editor-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 24px;padding:0 0 16px;border-bottom:1px solid var(--admin-line)}
.admin-body .course-editor-danger-actions{display:flex;justify-content:flex-end;margin-top:24px;padding-top:20px;border-top:1px solid var(--admin-line-soft)}
.admin-body .course-editor-notice{margin:0 0 16px;border-color:var(--admin-line);background:var(--admin-accent-soft);color:var(--admin-ink);font-size:14px;line-height:21px}
.admin-body .course-editor-tabs button{min-height:44px;padding:10px 18px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--admin-muted);font:inherit;font-size:14px;font-weight:700;cursor:pointer}
.admin-body .course-editor-tabs button[aria-selected=true]{border-color:var(--admin-line);background:#fff;color:var(--admin-ink)}
.admin-body .course-editor-tabs button:focus-visible{outline:3px solid #8eb4f5;outline-offset:2px}
.admin-body .course-editor-shell [data-course-panel][hidden],.admin-body .course-editor-shell [data-course-settings-form][hidden],.admin-body .course-editor-shell [data-course-save][hidden]{display:none!important}
.admin-body .course-settings-form,.admin-body .course-editor-shell .course-editor-panel{margin:0}
.admin-body .learning-edit-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(280px,320px);align-items:start;gap:16px}
.admin-body .learning-edit-main{display:grid;min-width:0;gap:16px}
.admin-body .learning-edit-main>.panel,.admin-body .learning-sale-panel{margin:0}
.admin-body .learning-sale-panel .field-grid{grid-template-columns:minmax(0,1fr);gap:16px}
.admin-body .learning-sale-panel .field-grid>.field{margin:0}
@media(max-width:1100px){.admin-body .learning-edit-layout{grid-template-columns:minmax(0,1fr)}}
.admin-body .course-category-fields{min-width:0;padding:0;border:0}
.admin-body .course-category-options{display:flex;flex-wrap:wrap;gap:8px 16px}
.admin-body .course-pass-tags,.admin-body .course-pass-results{margin:0;padding:0;list-style:none}
.admin-body .course-pass-tags{display:flex;flex-wrap:wrap;gap:8px}
.admin-body .course-pass-tags:not(:has(li)),.admin-body .course-pass-results[hidden]{display:none}
.admin-body .course-pass-tags li{display:inline-flex;align-items:center;gap:8px;max-width:100%;padding:4px 8px 4px 12px;border:1px solid var(--admin-line);border-radius:var(--admin-control-radius);background:var(--admin-accent-soft)}
.admin-body .course-pass-tags a{min-width:0;overflow-wrap:anywhere}
.admin-body .course-pass-tags small{color:var(--admin-warning);white-space:nowrap}
.admin-body .course-pass-tags button{min-width:28px;min-height:28px;border:0;border-radius:4px;background:transparent;color:var(--admin-ink);cursor:pointer}
.admin-body .course-pass-tags button:hover{background:var(--admin-line)}
.admin-body .course-pass-results{max-height:220px;overflow:auto;border:1px solid var(--admin-line);border-radius:var(--admin-control-radius)}
.admin-body .course-pass-results button{display:block;width:100%;padding:10px 12px;border:0;background:var(--admin-surface);color:var(--admin-ink);text-align:left;cursor:pointer}
.admin-body .course-pass-results button:hover,.admin-body .course-pass-results button:focus-visible{background:var(--admin-accent-soft)}
.admin-body .course-editor-panel>.panel-heading{margin-bottom:24px}
.admin-body .course-editor-panel>.field-grid{column-gap:24px;row-gap:20px}
.admin-body .course-editor-panel>.field-grid>.field{margin:0}
.admin-body .course-address-panel>.field{margin-bottom:0}
/* The basic course tab reuses the product editor layout; its sale fields and delete action sit in the sidebar. */
.admin-body .course-basic-layout .course-sale-fields{margin:0}
.admin-body .course-basic-layout .course-category-options{flex-direction:column;gap:8px}
.admin-body .course-basic-layout .course-editor-danger-actions{justify-content:flex-start;margin-top:4px}
.admin-body .course-pass-title{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 8px;min-width:0}
.admin-body .course-pass-list-label{max-width:100%;padding:2px 7px;border-radius:4px;background:var(--admin-accent-soft);color:var(--admin-accent-strong);font-size:12px;font-weight:650;line-height:17px;white-space:normal;overflow-wrap:anywhere}
.admin-body .course-bundle-note{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 16px;margin:0}
.admin-body .course-editor-shell .course-settings-form{display:grid;gap:16px}
.admin-body .course-editor-shell .course-editor-panel>.panel-heading{margin-bottom:16px}
@media(max-width:600px){.admin-body .course-editor-tabs{gap:6px}.admin-body .course-editor-tabs button{padding:9px 12px;font-size:13px}}
@media(max-width:600px){.admin-body .course-editor-shell .field-grid{grid-template-columns:minmax(0,1fr);row-gap:16px}}

.admin-body .lesson-video-settings{min-width:0;margin:0;padding:0;border:0}
.admin-body .lesson-video-settings>legend{margin-bottom:10px;color:var(--admin-ink);font-size:14px;font-weight:700}
.admin-body .lesson-video-options{display:flex;flex-wrap:wrap;gap:8px}
.admin-body :is(.lesson-video-option,.lesson-actions>.button){height:auto;min-height:38px;padding:7px 12px;border-radius:6px;font-size:13px;font-weight:650;line-height:20px}
.admin-body .lesson-video-option{position:relative;display:inline-flex;align-items:center;border:1px solid var(--admin-line);background:#fff;color:var(--admin-muted);cursor:pointer}
.admin-body .lesson-video-option input{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.admin-body .lesson-video-option:has(input:checked){border-color:var(--admin-accent);background:var(--admin-accent-soft);color:var(--admin-ink)}
.admin-body .lesson-video-option:focus-within{outline:3px solid #8eb4f5;outline-offset:2px}
.admin-body .lesson-video-provider-panel{display:none;margin:0}
.admin-body .lesson-video-block{display:grid;gap:16px;min-width:0}
.admin-body .lesson-editor .lesson-video-details-grid{align-items:start;column-gap:24px}
.admin-body .lesson-video-details-grid .lesson-video-provider-panel{margin-top:0}
.admin-body .lesson-editor:has(input[name=video_provider][value=none]:checked) .lesson-video-details-grid{display:none}
.admin-body .lesson-video-provider-panel small{display:block;margin-top:0;color:var(--admin-muted);line-height:1.6}
.admin-body .lesson-video-provider-panel small a{color:var(--admin-accent);font-weight:650}
.admin-body .lesson-editor:has(input[name=video_provider][value=vimeo]:checked) [data-video-provider-panel=vimeo],.admin-body .lesson-editor:has(input[name=video_provider][value=youtube]:checked) [data-video-provider-panel=youtube],.admin-body .lesson-editor:has(input[name=video_provider][value="cloudflare-stream"]:checked) [data-video-provider-panel="cloudflare-stream"]{display:grid;gap:8px;align-content:start}
.admin-body .admin-lms-video-settings>.panel{margin-top:24px}
.admin-body .admin-lms-video-settings .admin-instruction-list{display:grid;gap:10px;margin:16px 0;padding-left:22px;line-height:1.65}
.admin-body .admin-lms-video-settings .admin-instruction-list code{font-size:.92em}
@media(max-width:600px){.admin-body .lesson-video-options{gap:6px}.admin-body :is(.lesson-video-option,.lesson-actions>.button){min-height:40px;padding:8px 10px}}
.admin-body .lms-learning-report{display:grid;gap:24px;min-width:0}
.admin-body .lms-learning-report .admin-page-heading{margin-bottom:0}
.admin-body .lms-report-table-panel .admin-table{min-width:940px}
@media(max-width:760px){
 .admin-body .lms-learning-report{gap:20px}
 .admin-body .lms-report-table-panel .admin-table{min-width:0}
}
.admin-body .lms-report-table-panel .admin-table td[data-label="수강 기간"] span,.admin-body .lms-report-table-panel .admin-table td[data-label="수강 기간"] small{display:block}
.admin-body .lms-assessment-page{display:grid;gap:20px;min-width:0}
.admin-body .lms-assessment-page .admin-page-heading{margin-bottom:0}
.admin-body .lms-assessment-form{display:grid;gap:28px}
.admin-body .lesson-actions>.button:not(:disabled){cursor:pointer}
.admin-body .lesson-actions [data-lesson-delete]{margin-inline-start:auto}
.admin-body .lesson-quiz-fields:not([hidden]){display:grid;gap:16px;padding:16px;border:1px solid var(--admin-line);border-radius:8px}
.admin-body .lesson-quiz-fields>p{margin:0}
.admin-body .lms-assessment-settings{column-gap:24px;row-gap:20px}
.admin-body .lms-assessment-settings>.field,.admin-body .lms-question .field{min-width:0;margin:0}
.admin-body .lms-assessment-required{display:flex;align-items:center;gap:10px;color:var(--admin-ink);font-weight:650}
.admin-body .lms-assessment-required input{width:18px;height:18px;margin:0;accent-color:var(--admin-accent)}
.admin-body .lms-assessment-note{margin:-18px 0 0;font-size:13px;line-height:1.6}
.admin-body .lms-question-list{display:grid;gap:16px;min-width:0}
.admin-body .lms-question-list>h3{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:0;color:var(--admin-ink);font-size:18px}
.admin-body .lms-question-list>h3 span{color:var(--admin-muted);font-size:13px;font-weight:500}
.admin-body .lms-question{display:grid;gap:18px;min-width:0;margin:0;padding:20px;border:1px solid var(--admin-line);border-radius:9px;background:#fff}
.admin-body .lms-question>legend{padding:0 8px;color:var(--admin-ink);font-size:14px;font-weight:700}
.admin-body .lms-question .rich-editor-surface,.admin-body .lms-question .rich-editor-source{min-height:112px}
.admin-body .lms-quiz-rich>:first-child{margin-top:0}
.admin-body .lms-quiz-rich>:last-child{margin-bottom:0}
.admin-body .lms-option-list{display:grid;gap:10px;min-width:0}
.admin-body .lms-option-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.admin-body .lms-option-heading{display:grid;gap:4px;color:var(--admin-ink);font-size:14px;font-weight:700}
.admin-body .lms-option-heading small{color:var(--admin-muted);font-size:12px;font-weight:500}
.admin-body .lms-option{display:grid;grid-template-columns:28px minmax(0,1fr) auto;align-items:center;gap:8px;min-width:0}
.admin-body .lms-option-letter{display:grid;place-items:center;width:28px;height:28px;border-radius:6px;background:var(--admin-line-soft);color:var(--admin-muted);font-size:12px;font-weight:700}
.admin-body .lms-option-text input{width:100%;min-height:var(--admin-control-height)}
.admin-body .lms-option-correct{display:flex;align-items:center;gap:6px;min-height:var(--admin-control-height);padding:0 9px;border:1px solid var(--admin-line);border-radius:var(--admin-control-radius);color:var(--admin-muted);font-size:13px;cursor:pointer;white-space:nowrap}
.admin-body .lms-option-correct:has(input:checked){border-color:var(--admin-accent);background:var(--admin-accent-soft);color:var(--admin-accent-strong);font-weight:700}
.admin-body .lms-option-correct input{width:16px;height:16px;margin:0;accent-color:var(--admin-accent)}
.admin-body .lms-assessment-attempts{display:grid;gap:16px}
.admin-body .lms-assessment-attempts>.panel-heading{margin:0}
.admin-body .lms-assessment-attempts .admin-table{min-width:680px}
.admin-body .lms-attempt-summary{display:flex;align-items:center;gap:14px}
.admin-body .lms-attempt-summary>strong{color:var(--admin-ink);font-size:30px;font-variant-numeric:tabular-nums}
.admin-body .lms-attempt-summary>small{margin-left:auto;color:var(--admin-muted)}
.admin-body .lms-review-list{display:grid;gap:14px}
.admin-body .lms-review-question{display:grid;gap:12px}
.admin-body .lms-review-question>.panel-heading{align-items:center;margin:0}
.admin-body .lms-review-question h3{margin:0;font-size:16px;line-height:1.55;overflow-wrap:anywhere}
.admin-body .lms-review-question ul{display:grid;gap:8px;margin:0;padding-left:22px}
.admin-body .lms-review-question li{line-height:1.6}
.admin-body .lms-review-question li.is-correct{color:var(--admin-accent);font-weight:650}
.admin-body .lms-review-explanation{margin:0;padding:12px 14px;background:#f5f7fa;border-radius:6px;line-height:1.65}
@media(max-width:800px){.admin-body .lms-report-filters form{grid-template-columns:repeat(2,minmax(0,1fr))}.admin-body .lms-report-filters form>.button{width:100%}}
@media(max-width:600px){.admin-body .lms-report-filters{padding:16px}.admin-body .lms-report-filters form{grid-template-columns:minmax(0,1fr);gap:14px}.admin-body .lms-assessment-form{gap:22px}.admin-body .lms-assessment-settings{grid-template-columns:minmax(0,1fr)}.admin-body .lms-question{padding:16px}.admin-body .lms-option{grid-template-columns:24px minmax(0,1fr) auto;gap:6px}.admin-body .lms-option-letter{width:24px}.admin-body .lms-attempt-summary{flex-wrap:wrap}.admin-body .lms-attempt-summary>small{width:100%;margin:0}}

/* Sales and learning access share a member-first workspace. */
.admin-body .catalog-type-picker{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.admin-body .catalog-type-option{display:grid;gap:10px;padding:24px;border:1px solid var(--admin-line);border-radius:var(--admin-control-radius);color:var(--admin-ink)}
.admin-body .catalog-type-option:hover,.admin-body .catalog-type-option:focus-visible{border-color:var(--admin-accent);background:var(--admin-accent-soft)}
.admin-body .catalog-type-option strong{font-size:18px}
.admin-body .catalog-type-option span{color:var(--admin-muted);line-height:1.7}
.admin-body .catalog-type-option.panel{align-content:start;margin:0}
.admin-body .catalog-course-link{display:flex;flex-wrap:wrap;align-items:center;gap:12px 20px;margin-top:20px;padding:16px 0;border-top:1px solid var(--admin-line)}
.admin-body .catalog-course-link p{margin:4px 0 0;color:var(--admin-muted);font-size:14px}
@media(max-width:600px){.admin-body .catalog-type-picker{grid-template-columns:minmax(0,1fr)}}
.admin-body [data-member-results]{max-height:310px;overflow:auto;overscroll-behavior-y:contain}
.admin-body [data-member-results] [data-member-more]{margin:10px 14px}
.admin-body .member-picker-empty{padding:14px;margin:0;color:var(--admin-muted)}
.admin-body .order-entry [data-member-results]:not([hidden]){margin-top:8px;border:1px solid var(--admin-line);border-radius:8px}
.admin-body .access-section-heading,.admin-body .access-member-summary{padding:18px 20px}
.admin-body .access-section-heading h3,.admin-body .access-member-summary h3,.admin-body .access-dialog-heading h3{margin:0;font-size:18px}
.admin-body .access-section-heading p,.admin-body .access-member-summary p,.admin-body .access-dialog-heading p{margin:4px 0 0;color:var(--admin-muted);overflow-wrap:anywhere}
.admin-body .access-member-search:has(.access-search-results[hidden]) .admin-list-filters{border-bottom:0}
.admin-body .access-member-summary{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;border-bottom:1px solid var(--admin-line)}
.admin-body .access-member-actions,.admin-body .access-dialog-actions{display:flex;flex-wrap:wrap;gap:8px}
.admin-body .access-member-result{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 20px;color:var(--admin-ink);border-bottom:1px solid var(--admin-line-soft)}
.admin-body .access-member-result:last-child{border-bottom:0}
.admin-body .access-member-result:hover{background:var(--admin-accent-soft)}
.admin-body .access-member-result:focus-visible{outline:2px solid var(--admin-accent);outline-offset:-2px}
.admin-body .access-member-result>span:last-child{color:var(--admin-accent);font-size:13px;font-weight:650;white-space:nowrap}
.admin-body .access-member-result>span:first-child,.admin-body .access-period{display:grid;gap:3px;min-width:0;overflow-wrap:anywhere}
.admin-body .access-period span+span,.admin-body .access-member-result small{color:var(--admin-muted)}
.admin-body .access-unavailable{padding:12px 20px;margin:0;border-top:1px solid var(--admin-line)}
.admin-body .access-dialog{box-sizing:border-box;width:min(560px,calc(100% - 32px));max-height:calc(100% - 32px);padding:22px;border:1px solid var(--admin-line);border-radius:var(--admin-radius);background:#fff;color:var(--admin-ink)}
.admin-body .access-dialog::backdrop{background:rgba(18,25,33,.55)}
.admin-body .access-dialog-heading{margin-bottom:16px}
.admin-body .access-dialog form{display:grid;gap:12px}
.admin-body .access-dialog .field{margin:0;min-width:0}
.admin-body .access-timezone{margin:0;font-size:13px}
.admin-body .access-dialog-actions{justify-content:flex-end;padding-top:6px}
@media(max-width:600px){
 .admin-body .access-section-heading,.admin-body .access-member-summary,.admin-body .access-member-result{padding:14px}
 .admin-body .access-dialog{padding:16px}
 .admin-body .access-dialog .field-grid{grid-template-columns:minmax(0,1fr)}
}

.admin-body .course-sale-fields{margin-bottom:20px}.admin-body .course-sale-fields details{margin-top:16px}
.admin-body .course-sale-fields[hidden]{display:none}
.admin-body .order-entry-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.admin-body .order-entry{display:grid;grid-template-columns:minmax(0,1fr) minmax(280px,340px);align-items:start;gap:24px;margin-bottom:24px}
.admin-body .order-entry-steps,.admin-body .order-entry-form{display:grid;gap:16px;min-width:0}
.admin-body .order-entry-step{display:grid;gap:16px;margin:0;padding:24px;min-width:0}
.admin-body [data-product-fulfillment][hidden],.admin-body [data-order-variants][hidden]{display:none}
.admin-body .order-entry-step fieldset[data-product-fulfillment]{min-width:0;margin:0;padding:12px 0 0;border:0;border-top:1px solid var(--admin-line-soft)}
.admin-body .order-entry-step fieldset[data-product-fulfillment] legend{padding:0 8px 0 0;font-weight:700}
.admin-body .order-entry-step-head{display:flex;align-items:flex-start;gap:12px}
.admin-body .order-entry-step-head h3{margin:0;color:var(--admin-ink);font-size:17px;font-weight:750;line-height:26px}
.admin-body .order-entry-step-head p{margin:2px 0 0;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .order-entry-step-no{display:inline-flex;align-items:center;justify-content:center;flex:0 0 26px;height:26px;border-radius:50%;background:var(--admin-accent-soft);color:var(--admin-accent-strong);font-size:13px;font-weight:800}
.admin-body .order-entry-step .field{margin:0;min-width:0}
.admin-body .order-entry-step .field>label{display:block;margin-bottom:8px;font-size:14px;font-weight:650}
.admin-body .order-entry-search{display:flex;gap:8px}
.admin-body .order-entry-search[hidden],.admin-body [data-member-results][hidden]{display:none}
.admin-body .order-entry-search input,.admin-body .order-entry-filter,.admin-body .order-entry-step textarea{box-sizing:border-box;width:100%;min-width:0;border:1px solid #cfd7df;border-radius:8px;background:#fff;color:var(--admin-ink);font:inherit;font-size:15px}
.admin-body .order-entry-search input,.admin-body .order-entry-filter{flex:1;height:var(--admin-control-height);padding:0 12px}
.admin-body .order-entry-step textarea{min-height:88px;padding:10px 12px;line-height:22px;resize:vertical}
.admin-body .order-entry-step [aria-invalid=true]{border-color:var(--admin-danger)}
.admin-body .order-entry-member-results{display:grid;margin:0;padding:0;list-style:none;border:1px solid var(--admin-line-soft);border-radius:8px;max-height:320px;overflow:auto}
.admin-body .order-entry-member-results li+li{border-top:1px solid var(--admin-line-soft)}
.admin-body .order-entry-member-results a{display:flex;align-items:baseline;gap:10px;padding:12px 14px;color:inherit;text-decoration:none}
.admin-body .order-entry-member-results a:hover,.admin-body .order-entry-member-results a:focus-visible{background:var(--admin-accent-soft)}
.admin-body .order-entry-member-results span,.admin-body .order-entry-member span{color:var(--admin-muted);font-size:13px;overflow-wrap:anywhere}
.admin-body .order-entry-member{display:grid;gap:12px;padding:14px 16px;border:1px solid var(--admin-line-soft);border-left:3px solid var(--admin-accent);border-radius:8px;background:var(--admin-accent-soft)}
.admin-body .order-entry-member-main{display:flex;align-items:center;justify-content:space-between;gap:12px}
.admin-body .order-entry-member-main>div{display:grid;gap:2px;min-width:0}
.admin-body .order-entry-member-grants{color:var(--admin-muted);font-size:13px}
.admin-body .order-entry-member-grants p{margin:0}
.admin-body .order-entry-member-grants ul{display:grid;gap:4px;margin:6px 0 0;padding:0;list-style:none}
.admin-body .order-entry-member-grants li{display:flex;justify-content:space-between;gap:12px;color:var(--admin-ink)}
.admin-body .order-entry-member-grants li small{flex-shrink:0;color:var(--admin-muted)}
.admin-body .order-entry-products{display:grid;gap:8px;max-height:420px;overflow:auto;padding:2px}
.admin-body .order-entry-product{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:2px 12px;align-items:center;padding:12px 14px;border:1px solid var(--admin-line);border-radius:8px;background:#fff;cursor:pointer}
.admin-body .order-entry-product[hidden]{display:none}
.admin-body .order-entry-product input{grid-row:1/3;margin:0;accent-color:var(--admin-accent)}
.admin-body .order-entry-product:hover{border-color:#bfc8d1}
.admin-body .order-entry-product:has(input:checked){border-color:var(--admin-accent);background:var(--admin-accent-soft);box-shadow:0 0 0 1px var(--admin-accent)}
.admin-body .order-entry-product:has(input:disabled){cursor:not-allowed;opacity:.55}
.admin-body .order-entry-product-name{font-weight:700;overflow-wrap:anywhere}
.admin-body .order-entry-product-name em{margin-left:6px;padding:1px 6px;border-radius:999px;background:#f0f2f4;color:#66717d;font-size:12px;font-style:normal;font-weight:700}
.admin-body .order-entry-product-meta{grid-column:2;min-width:0;color:var(--admin-muted);font-size:13px}
.admin-body .order-entry-product-courses{display:block;margin-top:2px;overflow-wrap:anywhere}
.admin-body .order-entry-product-price{grid-column:3;grid-row:1/3;font-weight:750;white-space:nowrap}
.admin-body .order-entry-segment{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.admin-body .order-entry-segment label{position:relative;cursor:pointer}
.admin-body .order-entry-segment input{position:absolute;opacity:0;pointer-events:none}
.admin-body .order-entry-segment span{display:grid;gap:2px;height:100%;box-sizing:border-box;padding:12px 14px;border:1px solid var(--admin-line);border-radius:8px;background:#fff}
.admin-body .order-entry-segment small{color:var(--admin-muted);font-size:13px}
.admin-body .order-entry-segment input:checked+span{border-color:var(--admin-accent);background:var(--admin-accent-soft);box-shadow:0 0 0 1px var(--admin-accent)}
.admin-body .order-entry-segment input:focus-visible+span{outline:2px solid var(--admin-accent);outline-offset:2px}
.admin-body .order-entry-input-unit{display:flex;align-items:center;gap:8px;max-width:280px}
.admin-body .order-entry-input-unit input{text-align:right}
.admin-body .order-entry-input-unit input[readonly]{background:#f4f6f8;color:var(--admin-muted)}
.admin-body .order-entry-amount small{display:block;margin-top:6px}
.admin-body .order-entry-preview{margin:0;padding:10px 12px;border-radius:8px;background:#f4f6f8;color:var(--admin-ink);font-size:14px}
.admin-body .order-entry-preview.is-invalid{background:var(--admin-danger-soft);color:var(--admin-danger)}
.admin-body .order-entry-presets{display:flex;flex-wrap:wrap;gap:8px}
.admin-body .order-entry-presets .filter-chip{min-height:32px;padding:0 11px;font-size:13px;cursor:pointer}
.admin-body .order-entry-error{display:block;color:var(--admin-danger);font-size:13px;font-weight:650}
.admin-body .order-entry-empty{margin:0;color:var(--admin-muted);font-size:14px}
.admin-body .order-entry-alert{display:grid;gap:4px;margin:0 0 16px;padding:12px 16px;border:1px solid #f4c7c3;border-radius:8px;background:var(--admin-danger-soft);color:var(--admin-danger);font-size:14px}
.admin-body .order-entry-summary{position:sticky;top:24px;display:grid;gap:16px;margin:0;padding:24px}
.admin-body .order-entry-summary h3{margin:0;font-size:17px;font-weight:750}
.admin-body .order-entry-summary dl{display:grid;gap:10px;margin:0}
.admin-body .order-entry-summary dl>div{display:grid;grid-template-columns:48px minmax(0,1fr);gap:8px;font-size:14px}
.admin-body .order-entry-summary dt{color:var(--admin-muted)}
.admin-body .order-entry-summary dd{margin:0;color:var(--admin-ink);font-weight:650;overflow-wrap:anywhere}
.admin-body .order-entry-warning{margin:0;padding:10px 12px;border-radius:8px;background:var(--admin-warning-soft);color:var(--admin-warning);font-size:13px}
.admin-body .order-entry-warning[hidden]{display:none}
.admin-body .order-entry-summary-note{margin:0;padding-top:12px;border-top:1px solid var(--admin-line-soft);color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .order-entry-summary .button{width:100%}
@media(max-width:1100px){.admin-body .order-entry{grid-template-columns:minmax(0,1fr)}.admin-body .order-entry-summary{position:static}}
@media(max-width:600px){.admin-body .order-entry-step,.admin-body .order-entry-summary{padding:18px}.admin-body .order-entry-segment{grid-template-columns:minmax(0,1fr)}.admin-body .order-entry-input-unit{max-width:none}}

.admin-body .post-order-help{margin:0;padding:14px 20px;border-bottom:1px solid var(--admin-line);font-size:13px;color:var(--admin-muted)}
.admin-body .post-order-controls:not([hidden]){display:flex;align-items:center;gap:5px;margin:0 0 10px;flex-wrap:wrap}
.admin-body .post-drag-handle{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;cursor:grab;color:var(--admin-muted);font-size:19px;letter-spacing:-4px;border-radius:5px;user-select:none}
.admin-body .post-drag-handle:active{cursor:grabbing}.admin-body .post-order-arrow,.admin-body .post-order-apply{min-width:32px;height:32px;border:1px solid var(--admin-line);background:white;border-radius:5px;color:var(--admin-ink);cursor:pointer}
.admin-body .post-position-label input{width:64px;height:32px;padding:4px 7px;border:1px solid var(--admin-line);border-radius:5px}.admin-body .post-order-apply{padding:0 9px}
.admin-body tr.is-dragging{opacity:.5}.admin-body tr.drop-before{box-shadow:inset 0 3px var(--admin-accent)}.admin-body tr.drop-after{box-shadow:inset 0 -3px var(--admin-accent)}
@media(max-width:600px){.admin-body .post-order-arrow,.admin-body .post-order-apply,.admin-body .post-drag-handle{min-width:40px;height:40px}.admin-body .post-position-label input{height:40px}}

.admin-body .application-editor-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(265px,320px);gap:24px;align-items:start}
.admin-body .application-editor-stack{display:grid;gap:20px;min-width:0}
.admin-body .application-editor-section{margin:0;padding:24px;min-width:0}
.admin-body .application-editor-section h3{margin:0 0 18px;font-size:var(--admin-type-section);line-height:1.4}
.admin-body .application-editor-section .field:last-child{margin-bottom:0}
.admin-body .application-editor-details{margin-top:18px;padding-top:16px;border-top:1px solid var(--admin-line-soft)}
.admin-body .application-editor-details summary,.admin-body .application-field-key summary{width:fit-content;cursor:pointer;font-weight:650;color:var(--admin-muted)}
.admin-body .application-editor-details[open]>label,.admin-body .application-field-key[open]>label{margin-top:12px}
.admin-body .application-fields-heading{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px}
.admin-body .application-fields-heading h3{margin:0}
.admin-body .application-fields-empty{margin:0;padding:18px;background:var(--admin-line-soft);border-radius:var(--admin-radius)}
.admin-body .application-field{padding:16px 0;border-top:1px solid var(--admin-line-soft)}
.admin-body .application-field:last-child{padding-bottom:0}
.admin-body .application-field-main{display:grid;grid-template-columns:minmax(0,1fr) minmax(120px,155px) auto auto;align-items:end;gap:12px}
.admin-body .application-field-main .field{margin:0;min-width:0}
.admin-body .application-field-required{display:flex;align-items:center;gap:7px;min-height:40px;white-space:nowrap;font-weight:650}
.admin-body .application-field-required input{width:16px;height:16px;margin:0;accent-color:var(--admin-accent)}
.admin-body .application-field-main .button{min-height:40px}
.admin-body .application-field-options,.admin-body .application-field-key{margin-top:12px}
.admin-body .application-field-key{font-size:13px}
.admin-body .application-event-settings{margin-top:18px;padding-top:18px;border-top:1px solid var(--admin-line-soft)}
.admin-body .application-editor-page [hidden]{display:none!important}
@media(max-width:1180px){.admin-body .application-field-main{grid-template-columns:minmax(0,1fr) minmax(110px,1fr)}.admin-body .application-field-main .button{justify-self:end}}
@media(max-width:880px){.admin-body .application-editor-layout{grid-template-columns:minmax(0,1fr);gap:16px}}
@media(max-width:560px){.admin-body .application-editor-section{padding:16px}.admin-body .application-editor-stack{gap:16px}.admin-body .application-field-main{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.admin-body .application-field-main .field{grid-column:1/-1}}


.admin-body .board-order-page{width:min(100%,960px)}
.admin-body .board-order-grid{border:1px solid var(--admin-line);border-radius:8px;background:var(--admin-surface);overflow:hidden}
.admin-body .board-order-list{margin:0;padding:0;list-style:none}
.admin-body .board-order-columns,.admin-body .board-order-row{display:grid;grid-template-columns:40px 40px minmax(0,1fr) 76px;gap:12px;align-items:center;padding-inline:16px}
.admin-body .board-order-columns{min-height:40px;border-bottom:1px solid var(--admin-line);background:var(--admin-canvas);color:var(--admin-muted);font-size:12px;font-weight:650}
.admin-body .board-order-columns span:nth-child(2),.admin-body .board-order-columns span:last-child{text-align:center}
.admin-body .board-order-row{min-height:52px;padding-block:4px;border-bottom:1px solid var(--admin-line-soft);position:relative}
.admin-body .board-order-row:last-child{border-bottom:0}
.admin-body .board-order-row:is(.is-selected,:focus-within){background:var(--admin-canvas)}
.admin-body .board-order-row.is-dragging{opacity:.6}
.admin-body .board-order-row.drop-before:before,.admin-body .board-order-row.drop-after:after{content:"";position:absolute;inset-inline:0;height:2px;background:var(--admin-accent);pointer-events:none}
.admin-body .board-order-row.drop-before:before{inset-block-start:0}
.admin-body .board-order-row.drop-after:after{inset-block-end:0}
.admin-body .board-order-row strong{font-size:14px;font-weight:650;line-height:20px;overflow-wrap:anywhere}
.admin-body .board-order-handle,.admin-body .board-order-arrow{display:grid;place-items:center;min-width:36px;height:40px;padding:0;border:0;border-radius:4px;background:transparent;color:var(--admin-muted);font:inherit}
.admin-body .board-order-handle{cursor:grab}
.admin-body .board-order-handle:active{cursor:grabbing}
.admin-body .board-order-handle:hover,.admin-body .board-order-arrow:hover:not(:disabled){background:var(--admin-line-soft);color:var(--admin-ink)}
.admin-body .board-order-handle:focus-visible,.admin-body .board-order-arrow:focus-visible{outline:2px solid var(--admin-accent);outline-offset:-2px}
.admin-body .board-order-position{text-align:center;color:var(--admin-muted);font-variant-numeric:tabular-nums;font-size:13px}
.admin-body .board-order-arrow{cursor:pointer}
.admin-body .board-order-arrow span{width:8px;height:8px;border:solid currentColor;border-width:1.5px 1.5px 0 0;transform:translateY(2px) rotate(-45deg)}
.admin-body .board-order-arrow[data-board-order-move="down"] span{transform:translateY(-2px) rotate(135deg)}
.admin-body .board-order-arrow:disabled{opacity:.35;cursor:default}
.admin-body .board-order-actions,.admin-body .board-order-footer-actions{display:flex;align-items:center;gap:4px}
.admin-body .board-order-page [hidden]{display:none!important}
.admin-body .board-order-footer{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:16px}
.admin-body .board-order-footer-actions{margin-inline-start:auto;gap:8px}
@media(max-width:560px){
  .admin-body .board-order-columns,.admin-body .board-order-row{grid-template-columns:36px 26px minmax(0,1fr) 76px;gap:6px;padding-inline:8px}
}

.admin-body .admin-orders-table :is(th,td).order-list-amount{text-align:right}
.admin-body .admin-orders-table .table-title strong>span{font-size:13px;font-weight:600;white-space:nowrap}
.admin-body .admin-orders-table .order-list-number{margin-top:2px;font-size:12px}
.admin-body #order-fulfillment{scroll-margin-block-start:24px}

@media(max-width:760px){.admin-body:lang(en) .admin-table td[data-label-en]:before{content:attr(data-label-en)}}

`;
