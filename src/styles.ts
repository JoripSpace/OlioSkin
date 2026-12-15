import { ADMIN_THEME } from './admin/styles.ts';

export const STYLES = `
 .form-status-modal.is-progress [data-form-status-close]{display:none!important}
 .form-error-modal{position:fixed;inset:0;z-index:1400;display:grid;place-items:center;padding:20px}.form-error-modal-backdrop{position:absolute;inset:0;background:rgba(12,45,84,.5);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}.form-error-modal-panel{position:relative;width:min(420px,100%);padding:30px 28px 28px;border:1px solid #e4e7ec;border-radius:18px;background:#fff;box-shadow:0 24px 60px rgba(10,16,24,.18);text-align:center}.form-error-modal-icon{display:grid;place-items:center;width:52px;height:52px;margin:0 auto 18px;border-radius:50%;background:#fff0ee;color:var(--danger)}.form-error-modal-icon svg{display:block;width:28px;height:28px}.form-error-modal-panel h2{margin:0;color:var(--navy);font-size:1.25rem;line-height:1.35;font-weight:780;letter-spacing:-.02em}.form-error-modal-message{margin:8px 0 22px;color:#42576f;overflow-wrap:anywhere;font-size:.92rem;line-height:1.55}.form-error-modal-panel .button{width:100%;text-align:center}
 .form-status-modal{position:fixed;inset:0;z-index:1450;display:grid;place-items:center;padding:20px}.form-status-modal-backdrop{position:absolute;inset:0;background:rgba(12,45,84,.5);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}.form-status-modal-panel{position:relative;width:min(420px,100%);padding:30px 28px 28px;border:1px solid #e4e7ec;border-radius:18px;background:#fff;box-shadow:0 24px 60px rgba(10,16,24,.18);text-align:center}.form-status-modal-icon{display:grid;place-items:center;width:52px;height:52px;margin:0 auto 18px;border-radius:50%;background:var(--blue-2);color:var(--blue)}.form-status-modal.is-success .form-status-modal-icon{background:#ecfdf3;color:var(--success)}.form-status-modal-icon svg{display:block;width:28px;height:28px}.form-status-modal-spinner{display:block;width:28px;height:28px;border:3px solid rgba(11,99,206,.2);border-top-color:currentColor;border-radius:50%;animation:form-status-spin .8s linear infinite}.form-status-modal-panel h2{margin:0;color:var(--navy);font-size:1.25rem;line-height:1.35;font-weight:780;letter-spacing:-.02em}.form-status-modal-message{margin:8px 0 22px;color:#42576f;overflow-wrap:anywhere;font-size:.92rem;line-height:1.55}.form-status-modal-panel .button{width:100%;text-align:center}@keyframes form-status-spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.form-status-modal-spinner{animation:none}}
:root{--navy:#0c2d54;--navy-2:#123f73;--blue:#0b63ce;--blue-2:#eaf4ff;--ink:#172b46;--muted:#64748b;--line:#dbe6f2;--surface:#f5f9fd;--white:#fff;--danger:#b42318;--success:#087443;--shadow:0 14px 34px rgba(20,55,90,.10)}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;color:var(--ink);font-family:Pretendard,"Noto Sans KR",system-ui,-apple-system,"Segoe UI",sans-serif;background:#fff;line-height:1.65}a{color:inherit;text-decoration:none}img{display:block;max-width:100%}button,input,select,textarea{font:inherit}button,a,input,select,textarea{outline-offset:3px}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #ffbf47}button{cursor:pointer}.skip{position:absolute;left:-9999px}.skip:focus{left:12px;top:12px;z-index:1000;background:#fff;padding:10px 14px;border-radius:8px}.container{width:min(1240px,calc(100% - 40px));margin-inline:auto}.eyebrow{margin:0 0 10px;color:var(--blue);font-weight:800;font-size:.84rem;letter-spacing:.08em}.muted{color:var(--muted)}.notice{padding:14px 16px;border:1px solid #f4d27d;background:#fff9e8;border-radius:12px;color:#654b00}.empty{padding:44px 24px;text-align:center;border:1px dashed #b9cbe0;border-radius:16px;background:#f9fbfe;color:var(--muted)}
.header{position:sticky;top:0;z-index:50;background:rgba(255,255,255,.97);border-bottom:1px solid var(--line);backdrop-filter:blur(12px)}.header-row{height:78px;display:flex;align-items:center;gap:28px}.brand{display:flex;align-items:center;gap:12px;flex:0 0 auto}.brand-mark{display:grid;grid-template-columns:repeat(3,6px);align-items:end;gap:4px;width:28px;height:32px}.brand-mark i{display:block;background:var(--navy);border-radius:2px 2px 0 0}.brand-mark i:nth-child(1){height:15px}.brand-mark i:nth-child(2){height:23px}.brand-mark i:nth-child(3){height:31px}.brand strong{display:block;color:var(--navy);font-size:1.1rem;line-height:1.2}.brand small{display:block;color:#7b8ba1;font-size:.68rem}.nav{display:flex;align-items:center;gap:25px;margin-left:auto}.nav a{padding:26px 1px 22px;font-weight:700;font-size:.91rem;border-bottom:3px solid transparent}.nav a:hover,.nav a[aria-current=page]{color:var(--blue);border-color:var(--blue)}.header-cta{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 17px;background:var(--navy);color:#fff;border-radius:9px;font-weight:800}.menu-button{display:none;margin-left:auto;border:0;background:none;color:var(--navy);font-size:1.65rem;min-width:44px;min-height:44px}
.hero{overflow:hidden;background:linear-gradient(110deg,#edf6ff 0%,#f8fbff 56%,#d9e8f5 100%)}.hero-grid{min-height:410px;display:grid;grid-template-columns:1.08fr .92fr;align-items:center;gap:34px}.hero h1{margin:0 0 18px;color:var(--navy);font-size:clamp(2.25rem,4vw,4rem);line-height:1.15;letter-spacing:-.045em}.hero p{max-width:670px;margin:0 0 26px;font-size:1.08rem;color:#4c627c}.hero-grid>div:first-child{position:relative;z-index:1}.hero-actions{display:flex;gap:10px;flex-wrap:wrap}.hero-visual{align-self:stretch;display:grid;place-items:center;position:relative}.hero-visual:before{content:"";position:absolute;width:370px;height:370px;border-radius:50%;background:rgba(255,255,255,.72);pointer-events:none}.hero-card{position:relative;width:min(420px,100%);padding:34px;border-radius:24px;background:rgba(255,255,255,.9);box-shadow:var(--shadow);border:1px solid rgba(255,255,255,.8)}.hero-card blockquote{margin:0 0 20px;color:var(--navy);font-size:1.25rem;font-weight:800}.hero-card .credential{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--line);font-size:.9rem}.icon-dot{display:grid;place-items:center;flex:0 0 42px;height:42px;border-radius:12px;background:var(--blue-2);color:var(--blue);font-weight:900}
.button{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 20px;border:1px solid var(--blue);border-radius:9px;background:var(--blue);color:#fff;font-weight:800}.button:hover{background:#0754af}.button.secondary{background:#fff;color:var(--blue)}.button.ghost{border-color:var(--line);background:#fff;color:var(--ink)}.button.danger{border-color:#d92d20;background:#d92d20}.button.small{min-height:38px;padding:0 13px;font-size:.88rem}.button:disabled{cursor:not-allowed;opacity:.55}.section{padding:78px 0}.section.soft{background:var(--surface)}.section-head{display:flex;align-items:end;justify-content:space-between;gap:24px;margin-bottom:30px}.section-head h2,.page-title h1{margin:0;color:var(--navy);font-size:clamp(1.8rem,3vw,2.7rem);letter-spacing:-.035em}.section-head p{margin:6px 0 0;color:var(--muted)}.text-link{color:var(--blue);font-weight:800}.grid{display:grid;gap:18px}.grid.cols-4{grid-template-columns:repeat(4,1fr)}.grid.cols-3{grid-template-columns:repeat(3,1fr)}.grid.cols-2{grid-template-columns:repeat(2,1fr)}.card{overflow:hidden;border:1px solid var(--line);border-radius:15px;background:#fff;box-shadow:0 4px 16px rgba(20,55,90,.045)}.card-body{padding:21px}.card h3{margin:0 0 9px;color:var(--navy);font-size:1.08rem;line-height:1.4}.card p{margin:0;color:var(--muted);font-size:.93rem}.card-media{aspect-ratio:16/10;width:100%;object-fit:cover;background:#dfeaf5}.service-card{padding:25px}.service-card .number{color:#b6cee7;font-size:1.7rem;font-weight:900}.service-card ul{margin:13px 0 0;padding-left:20px;color:#52667e}.trust{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:var(--line);border:1px solid var(--line);border-radius:16px;overflow:hidden}.trust-item{background:#fff;padding:28px;text-align:center}.trust-item strong{display:block;color:var(--navy);font-size:1.2rem}.trust-item span{color:var(--muted);font-size:.9rem}
.page-title{padding:60px 0;background:linear-gradient(120deg,#eef6ff,#fff)}.page-title p{max-width:700px;margin:10px 0 0;color:var(--muted)}.chips{display:flex;gap:8px;overflow-x:auto;padding:16px 0;scrollbar-width:thin}.chip{white-space:nowrap;min-height:42px;padding:0 16px;border:1px solid var(--line);border-radius:10px;background:#fff;color:var(--navy);font-weight:800}.chip.active,.chip:hover{background:var(--blue);border-color:var(--blue);color:#fff}.toolbar{display:flex;gap:10px;align-items:center;margin-bottom:22px}.search{display:flex;flex:1;max-width:620px}.search input{width:100%;height:48px;border:1px solid var(--line);border-radius:10px 0 0 10px;padding:0 15px}.search button{height:48px;border:0;border-radius:0 10px 10px 0;background:var(--navy);color:#fff;padding:0 20px;font-weight:800}.toolbar select{height:48px;border:1px solid var(--line);border-radius:10px;background:#fff;padding:0 34px 0 12px}.content-with-aside{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:24px}.aside{display:flex;flex-direction:column;gap:18px}.cta-panel{padding:25px;border-radius:16px;background:linear-gradient(145deg,#e8f3ff,#f8fbff);border:1px solid #d6e7f8}.cta-panel h3{margin:0 0 8px;color:var(--navy)}.cta-panel p{margin:0 0 17px;color:var(--muted);font-size:.9rem}.case-card .meta,.meta{display:flex;gap:8px;align-items:center;margin-bottom:10px;color:#8494a8;font-size:.8rem}.tag{display:inline-flex;padding:3px 9px;border-radius:999px;background:var(--blue-2);color:var(--blue);font-weight:800;font-size:.78rem}.faq-list{display:grid;gap:10px}.faq-list details{border:1px solid var(--line);border-radius:12px;background:#fff;padding:16px 18px}.faq-list summary{cursor:pointer;color:var(--navy);font-weight:800}.faq-list p{margin:12px 0 0;color:var(--muted)}
.prose{max-width:900px}.prose h2{margin:44px 0 12px;color:var(--navy);font-size:1.65rem}.prose h3{margin:30px 0 10px;color:var(--navy)}.prose p{color:#42576f}.prose ul,.prose ol{padding-left:22px}.data-table-wrap{overflow-x:auto;margin:18px 0}.data-table{width:100%;border-collapse:collapse;min-width:620px}.data-table th,.data-table td{padding:13px 14px;border:1px solid var(--line);text-align:left;vertical-align:top}.data-table th{background:#eef5fc;color:var(--navy)}.check-list{display:grid;grid-template-columns:repeat(2,1fr);gap:9px;padding:0;list-style:none}.check-list li{padding:12px 14px;border-radius:10px;background:#f2f7fc}.check-list li:before{content:"✓";margin-right:8px;color:var(--blue);font-weight:900}.profile{display:grid;grid-template-columns:.82fr 1.18fr;gap:34px}.profile-panel{padding:30px;border-radius:18px;background:var(--navy);color:#fff}.profile-panel h2{margin-top:0}.profile-panel li{margin:9px 0}.location{padding:26px;border:1px solid var(--line);border-radius:16px;background:#fff}.map-placeholder{display:grid;place-items:center;min-height:250px;margin-top:18px;border-radius:14px;background:linear-gradient(135deg,#e7eef5,#d4e2ee);color:var(--navy);text-align:center}
 .form-card{max-width:760px;padding:30px;border:1px solid var(--line);border-radius:18px;background:#fff;box-shadow:var(--shadow)}.field-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:18px}.field{display:grid;gap:7px;margin-bottom:18px}.field.full{grid-column:1/-1}.field label{color:var(--navy);font-weight:800}.field input,.field select,.field textarea{width:100%;border:1px solid #becfe0;border-radius:9px;background:#fff;padding:12px 13px}.field textarea{min-height:150px;resize:vertical}.field small{color:var(--muted)}.checkbox{display:flex;align-items:flex-start;gap:10px;margin:15px 0}.checkbox input{margin-top:5px}.form-message{min-height:24px;margin:12px 0;font-weight:700}.form-message.error{color:var(--danger)}.form-message.success{color:var(--success)}.receipt{padding:20px;border-radius:12px;background:#ecfdf3;border:1px solid #a6f4c5}.code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:1.25rem;font-weight:900;letter-spacing:.08em}
.gallery{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.gallery-item{overflow:hidden;border:1px solid var(--line);border-radius:14px;background:#fff}.gallery-item img{width:100%;aspect-ratio:4/3;object-fit:cover;background:#e7eef5}.gallery-item.publication img{aspect-ratio:1/1;object-fit:contain;padding:15px}.gallery-copy{padding:16px}.gallery-copy h3{margin:0 0 5px;color:var(--navy);font-size:1rem}.gallery-copy p{margin:0;color:var(--muted);font-size:.86rem}.activity-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:25px}
.footer{background:var(--navy);color:#d7e5f4;padding:36px 0}.footer-grid{display:grid;grid-template-columns:1fr auto;gap:28px;align-items:center}.footer .brand strong{color:#fff}.footer .brand-mark i{background:#fff}.footer p{margin:8px 0 0;font-size:.85rem}.footer-links{display:grid;justify-items:end;gap:36px;font-size:.85rem}.footer-menu{display:flex;justify-content:flex-end;gap:18px;flex-wrap:wrap}.footer-links .footer-credit{font-size:.78rem;color:#c4d2e1;white-space:nowrap}.footer-links .footer-credit:hover{text-decoration:underline}.mobile-actions{display:none}
.admin-body{background:#f4f7fb}.admin-shell{min-height:100vh;display:grid;grid-template-columns:245px 1fr}.admin-side{position:sticky;top:0;height:100vh;padding:25px 18px;background:var(--navy);color:#fff}.admin-side .brand{margin-bottom:30px}.admin-side .brand strong,.admin-side .brand small{color:#fff}.admin-nav{display:grid;gap:5px}.admin-nav a{padding:11px 13px;border-radius:8px}.admin-nav a:hover,.admin-nav a[aria-current=page]{background:rgba(255,255,255,.13)}.admin-main{padding:34px}.admin-top{display:flex;justify-content:space-between;align-items:center;gap:20px;margin-bottom:25px}.admin-top h1{margin:0;color:var(--navy)}.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:24px}.stat{padding:20px;border:1px solid var(--line);border-radius:13px;background:#fff}.stat strong{display:block;color:var(--navy);font-size:1.75rem}.panel{padding:23px;border:1px solid var(--line);border-radius:14px;background:#fff;margin-bottom:20px}.panel h2{margin-top:0;color:var(--navy)}.admin-table{width:100%;border-collapse:collapse}.admin-table th,.admin-table td{padding:12px;border-bottom:1px solid var(--line);text-align:left}.admin-table th{color:#53677e;font-size:.84rem}.status{display:inline-flex;padding:4px 9px;border-radius:999px;background:#eef3f8;font-size:.78rem;font-weight:800}.status.received{background:#fff3d6;color:#7a4b00}.status.reviewing{background:#eaf2ff;color:#175cd3}.status.replied{background:#e9fbf0;color:#087443}.status.closed{background:#eef0f3;color:#475467}.admin-login{min-height:100vh;display:grid;place-items:center;padding:24px;background:linear-gradient(135deg,#eaf3fc,#fff)}.admin-login .form-card{width:min(430px,100%)}.inquiry-detail{display:grid;grid-template-columns:1fr 390px;gap:20px}.message-box{white-space:pre-wrap;padding:18px;border-radius:12px;background:#f6f9fc}.reply{margin:13px 0;padding:16px;border-left:4px solid var(--blue);background:#f2f7fd}.content-tabs{display:flex;gap:8px;overflow-x:auto;margin-bottom:18px}.content-tabs a{white-space:nowrap;padding:8px 12px;border-radius:8px;border:1px solid var(--line);background:#fff}.content-tabs a.active{background:var(--navy);color:#fff}.row-actions{display:flex;gap:7px;flex-wrap:wrap}
@media (max-width:1000px){.nav{gap:14px}.nav a{font-size:.84rem}.header-cta{display:none}.grid.cols-4{grid-template-columns:repeat(2,1fr)}.content-with-aside{grid-template-columns:1fr}.aside{display:grid;grid-template-columns:repeat(2,1fr)}.hero-grid{grid-template-columns:1fr 1fr}.admin-shell{grid-template-columns:200px 1fr}.stats{grid-template-columns:repeat(2,1fr)}.inquiry-detail{grid-template-columns:1fr}}
@media (max-width:760px){body{padding-bottom:68px}.container{width:min(100% - 28px,1240px)}.header-row{height:68px}.brand strong{font-size:1rem}.brand small{font-size:.62rem}.menu-button{display:block}.nav{display:none;position:absolute;left:0;right:0;top:68px;padding:10px 18px 20px;background:#fff;border-bottom:1px solid var(--line);box-shadow:var(--shadow)}.nav.open{display:grid;gap:0}.nav a{padding:12px;border-bottom:0}.hero-grid{min-height:0;display:block;padding:44px 0}.hero h1{font-size:2.15rem}.hero p{font-size:1rem}.hero-visual{margin-top:28px}.hero-visual:before{width:min(320px,100%);height:320px}.hero-card{padding:24px}.section{padding:54px 0}.section-head{align-items:start;display:block}.grid.cols-4,.grid.cols-3,.grid.cols-2{grid-template-columns:1fr}.trust{grid-template-columns:1fr}.toolbar{align-items:stretch;flex-wrap:wrap}.search{flex-basis:100%}.content-with-aside{display:block}.aside{display:block;margin-top:22px}.aside>*{margin-bottom:14px}.case-card{display:grid;grid-template-columns:112px 1fr}.case-card .card-media{height:100%;aspect-ratio:auto}.case-card .card-body{padding:15px}.case-card p{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.page-title{padding:40px 0}.profile{grid-template-columns:1fr}.check-list{grid-template-columns:1fr}.field-grid{grid-template-columns:1fr}.form-card{padding:22px}.gallery{grid-template-columns:1fr 1fr}.footer-grid{grid-template-columns:1fr}.footer-links .footer-credit{justify-self:center}.mobile-actions{position:fixed;z-index:45;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(3,1fr);height:68px;background:#fff;border-top:1px solid var(--line);box-shadow:0 -8px 24px rgba(20,55,90,.09)}.mobile-actions a{display:grid;place-items:center;text-align:center;color:var(--navy);font-weight:800;font-size:.76rem}.mobile-actions a.disabled{color:#99a6b5}.admin-shell{display:block}.admin-side{position:relative;height:auto;padding:14px}.admin-side .brand{margin-bottom:12px}.admin-nav{display:flex;overflow-x:auto}.admin-nav a{white-space:nowrap}.admin-main{padding:20px 14px}.admin-top{align-items:flex-start}.stats{grid-template-columns:repeat(2,1fr)}.admin-table thead{display:none}.admin-table,.admin-table tbody,.admin-table tr,.admin-table td{display:block;width:100%}.admin-table tr{margin-bottom:12px;padding:13px;border:1px solid var(--line);border-radius:10px}.admin-table td{padding:5px;border:0}.admin-table td:before{content:attr(data-label);display:block;color:var(--muted);font-size:.75rem;font-weight:800}.inquiry-detail{display:block}.panel{padding:18px}}
@media (max-width:430px){.container{width:calc(100% - 24px)}.hero h1{font-size:1.9rem}.hero-card{padding:20px}.gallery{grid-template-columns:1fr}.case-card{grid-template-columns:96px 1fr}.case-card .card-body{padding:12px}.stats{grid-template-columns:1fr 1fr}.stat{padding:15px}.stat strong{font-size:1.45rem}}
.search button{min-width:68px;white-space:nowrap}
@media (max-width:760px){.footer-grid>div:first-child{text-align:center}.footer .brand{justify-content:center}.footer-links{justify-items:center}.footer-menu{justify-content:center}.footer-links .footer-credit{justify-self:center}}
.admin-body{background:#f7f9fc;color:#1b2b41}.admin-shell{grid-template-columns:252px 1fr}.admin-side{padding:28px 18px;background:#0b2e56;box-shadow:8px 0 24px rgba(14,45,82,.08)}.admin-side-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:32px}.admin-side .brand{margin:0}.admin-side .brand-mark i{background:#fff}.admin-side .brand strong,.admin-side .brand small{color:#fff}.admin-badge{padding:5px 8px;border:1px solid rgba(255,255,255,.24);border-radius:999px;color:#cfe2fa;font-size:.7rem;font-weight:800;white-space:nowrap}.admin-nav{gap:4px}.admin-nav a{display:flex;align-items:center;gap:11px;min-height:48px;padding:11px 13px;border-radius:10px;color:#cfe0f2;font-weight:750}.admin-nav a:hover,.admin-nav a[aria-current=page]{background:rgba(255,255,255,.13);color:#fff}.admin-nav-icon{display:grid;place-items:center;width:22px;color:#9fc7f3;font-size:1.02rem}.admin-nav a[aria-current=page] .admin-nav-icon{color:#fff}.admin-site-link{display:flex;justify-content:space-between;margin-top:30px;padding:13px;color:#cfe0f2;border-top:1px solid rgba(255,255,255,.16);font-size:.88rem}.admin-main{max-width:1500px;width:100%;padding:42px 48px}.admin-kicker{margin:0 0 6px;color:#71839b;font-size:.78rem;font-weight:800;letter-spacing:.04em}.admin-top{align-items:flex-end;margin-bottom:36px}.admin-top h1{font-size:1.9rem;letter-spacing:-.04em}.admin-top-actions{display:flex;gap:8px;flex-wrap:wrap}.admin-page-heading,.admin-editor-heading,.admin-detail-heading{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;margin-bottom:24px}.admin-page-heading h2,.admin-editor-heading h2,.admin-detail-heading h2{margin:0;color:#0d315b;font-size:1.85rem;letter-spacing:-.045em}.admin-page-heading p,.admin-editor-heading p,.admin-detail-heading p{margin:6px 0 0}.admin-heading-meta{display:flex;align-items:baseline;gap:7px;color:#7a8ca2}.admin-heading-meta strong{color:#0d315b;font-size:1.7rem}.admin-welcome{display:flex;justify-content:space-between;align-items:center;gap:24px;margin-bottom:24px;padding:30px 32px;border:1px solid #d9e8f7;border-radius:20px;background:linear-gradient(135deg,#eaf4ff 0%,#fff 75%);box-shadow:0 8px 24px rgba(39,103,161,.06)}.admin-welcome h2{margin:0;color:#0d315b;font-size:1.7rem;letter-spacing:-.04em}.admin-welcome p:not(.eyebrow){margin:7px 0 0;color:#60758d}.admin-welcome-actions{display:flex;gap:9px;flex-wrap:wrap}.button-count{display:inline-grid;place-items:center;min-width:24px;height:24px;margin-left:6px;padding:0 6px;border-radius:999px;background:rgba(255,255,255,.2);font-size:.78rem}.stats{gap:15px;margin-bottom:24px}.admin-body .stat{display:block;padding:21px 22px;border:1px solid #e1e9f2;border-radius:16px;background:#fff;box-shadow:0 5px 18px rgba(28,73,116,.04);transition:transform .18s ease,box-shadow .18s ease}.admin-body .stat:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(28,73,116,.1)}.stat-label{color:#5e738c;font-weight:800}.admin-body .stat strong{margin:8px 0 4px;color:#0d315b;font-size:2rem;line-height:1}.stat small{color:#8697aa;font-size:.78rem}.admin-dashboard-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(300px,.75fr);gap:20px}.admin-body .panel{padding:25px;border:1px solid #e1e9f2;border-radius:16px;background:#fff;box-shadow:0 5px 18px rgba(28,73,116,.035)}.panel-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:18px}.panel-heading h2,.panel-heading h3{margin:0;color:#0d315b}.panel-heading .eyebrow{margin-bottom:3px}.panel-count{color:#8798aa;font-size:.85rem}.content-metrics{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.content-metrics a{display:grid;grid-template-columns:1fr auto;gap:3px 10px;padding:15px;border:1px solid #e6edf5;border-radius:12px;background:#fbfdff}.content-metrics a:hover{border-color:#a8cdf0;background:#f3f9ff}.content-metrics span{color:#61758c;font-weight:800}.content-metrics strong{grid-row:span 2;align-self:center;color:#0b63ce;font-size:1.5rem}.content-metrics small{color:#92a1b1;font-size:.76rem}.admin-list-panel{padding:22px!important}.filter-chips{display:flex;gap:7px;overflow-x:auto;margin:-2px 0 18px;padding:2px}.filter-chip{display:inline-flex;align-items:center;min-height:36px;padding:0 13px;border:1px solid #e0e9f2;border-radius:999px;color:#60758c;background:#fff;font-size:.86rem;font-weight:800;white-space:nowrap}.filter-chip:hover,.filter-chip.active{border-color:#1769d2;background:#1769d2;color:#fff}.admin-toolbar{display:flex;align-items:center;gap:9px;margin-bottom:18px}.admin-search{display:flex;align-items:center;flex:1;max-width:580px;min-height:46px;border:1px solid #d5e1ec;border-radius:10px;background:#fff;overflow:hidden}.admin-search>span{padding-left:14px;color:#7390ad;font-size:1.35rem;line-height:1}.admin-search input{flex:1;min-width:0;height:44px;border:0;padding:0 10px;color:#1b2b41}.admin-search input:focus{outline:0}.admin-search .button{border-radius:7px;margin-right:4px}.admin-toolbar>select{height:46px;border:1px solid #d5e1ec;border-radius:10px;background:#fff;padding:0 32px 0 12px;color:#2e4662}.admin-table-wrap{overflow-x:auto}.admin-table{min-width:680px}.admin-table th,.admin-table td{padding:15px 12px;border-bottom:1px solid #edf1f5}.admin-table th{color:#7b8da1;font-size:.78rem;font-weight:800}.admin-table td{color:#526981;font-size:.9rem}.admin-table tbody tr:hover{background:#fbfdff}.table-title{display:grid;gap:3px;max-width:440px}.table-title strong{overflow:hidden;color:#193b63;font-size:.95rem;text-overflow:ellipsis;white-space:nowrap}.table-title small{overflow:hidden;color:#8a9bad;font-size:.78rem;text-overflow:ellipsis;white-space:nowrap}.code-small{color:#8ba0b5;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.73rem}.table-action{color:#1769d2;font-size:.84rem;font-weight:850;white-space:nowrap}.publish-state,.consent{display:inline-flex;padding:5px 9px;border-radius:999px;font-size:.77rem;font-weight:850}.publish-state.on,.consent.yes{background:#e8f7ee;color:#087443}.publish-state.off,.consent.no{background:#f0f2f5;color:#667085}.status-large{padding:7px 12px;font-size:.84rem}.pagination{display:flex;justify-content:center;align-items:center;gap:5px;margin:24px 0 2px}.pagination a,.pagination>span{display:grid;place-items:center;min-width:34px;height:34px;border-radius:8px;color:#70849a;font-weight:800}.pagination a:hover,.pagination a.active{background:#eaf3ff;color:#1769d2}.pagination>span.disabled{color:#c7d1dc}.pagination .ellipsis{min-width:20px}.admin-empty{border:1px dashed #cbd9e8!important;background:#fbfdff!important}.admin-empty strong{color:#365575}.admin-empty p{margin:7px 0 16px}.admin-breadcrumb{display:flex;gap:9px;align-items:center;margin:-12px 0 22px;color:#8a9bad;font-size:.84rem}.admin-breadcrumb a{color:#1769d2;font-weight:800}.status-flow{display:flex;gap:0;margin:0 0 22px;padding:14px 18px;border:1px solid #e0e9f2;border-radius:14px;background:#fff}.status-step{display:flex;align-items:center;gap:7px;flex:1;color:#9aaaba;font-size:.82rem;font-weight:800}.status-step:not(:last-child):after{content:"";height:1px;flex:1;margin:0 12px;background:#e1e9f2}.status-step i{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#edf1f5;color:#8b9bad;font-style:normal;font-size:.72rem}.status-step.done{color:#1769d2}.status-step.done i{background:#eaf3ff;color:#1769d2}.status-step.current{color:#0d315b}.status-step.current i{background:#1769d2;color:#fff}.reply-editor{margin:13px 0;padding:18px;border:1px solid #dfe9f3;border-left:3px solid #1769d2;border-radius:12px;background:#f8fbff}.reply-meta{display:flex;justify-content:space-between;gap:12px;margin-bottom:10px;color:#8193a6;font-size:.78rem}.reply-new{margin-top:20px;padding-top:20px;border-top:1px solid #e8eef4}.contact-list{margin:0}.contact-list>div{display:grid;grid-template-columns:80px 1fr;gap:12px;padding:12px 0;border-bottom:1px solid #edf1f5}.contact-list>div:last-child{border-bottom:0}.contact-list dt{color:#8a9bad;font-size:.82rem;font-weight:800}.contact-list dd{margin:0;color:#284562;font-weight:750;word-break:break-word}.compact-notice{margin:14px 0 0;padding:11px 12px;font-size:.8rem}.full-button{width:100%}.admin-editor-heading{align-items:center}.editor-panel{max-width:900px}.editor-note{display:grid;gap:3px;margin-bottom:23px;padding:14px 16px;border:1px solid #cfe3f7;border-radius:12px;background:#f1f8ff;color:#506b86}.editor-note strong{color:#1769d2}.editor-note span{font-size:.87rem}.editor-panel .field small{font-size:.78rem}.editor-panel .field textarea{min-height:170px}.editor-panel .field-grid{gap:18px}.form-actions{display:flex;align-items:center;gap:14px}.form-actions .form-message{margin:0}.upload-row{display:flex;align-items:center;gap:10px}.upload-row input{flex:1}.upload-field [data-image-preview]{margin-top:12px}.upload-field [data-image-preview] img{width:160px;max-height:120px;object-fit:cover;border:1px solid #d8e4ef;border-radius:10px}.compact-empty{padding:28px}.admin-toast{position:fixed;right:28px;bottom:28px;z-index:1000;transform:translateY(12px);opacity:0;pointer-events:none;padding:13px 17px;border-radius:11px;background:#173c64;color:#fff;box-shadow:0 12px 28px rgba(17,54,91,.22);font-size:.88rem;font-weight:800;transition:opacity .18s ease,transform .18s ease}.admin-toast.show{transform:translateY(0);opacity:1}.admin-toast.error{background:#b42318}
@media (max-width:1000px){.admin-main{padding:34px 28px}.admin-dashboard-grid{grid-template-columns:1fr}.admin-welcome{align-items:flex-start;flex-direction:column}.admin-page-heading,.admin-editor-heading,.admin-detail-heading{align-items:flex-start}.admin-heading-meta{display:none}.status-step:not(:last-child):after{margin:0 6px}}
@media (max-width:760px){.admin-body{padding-bottom:0}.admin-shell{display:block}.admin-side{position:relative;height:auto;padding:16px 14px}.admin-side-head{align-items:center;margin-bottom:11px}.admin-side .brand{margin:0}.admin-badge{font-size:.66rem}.admin-nav{display:flex;gap:5px;overflow-x:auto;padding-bottom:2px}.admin-nav a{min-height:42px;padding:8px 11px;font-size:.82rem;white-space:nowrap}.admin-nav-icon{width:auto;font-size:.92rem}.admin-site-link{display:none}.admin-main{padding:24px 14px}.admin-top{align-items:flex-start;margin-bottom:27px}.admin-top h1{font-size:1.5rem}.admin-top-actions .button:first-child{display:none}.admin-page-heading,.admin-editor-heading,.admin-detail-heading{display:block;margin-bottom:20px}.admin-page-heading h2,.admin-editor-heading h2,.admin-detail-heading h2{font-size:1.5rem}.admin-page-heading>.button,.admin-editor-heading>.button{margin-top:15px}.admin-welcome{padding:22px 20px;border-radius:16px}.admin-welcome h2{font-size:1.35rem}.admin-welcome-actions{width:100%}.admin-welcome-actions .button{flex:1;padding:0 12px;font-size:.86rem}.admin-body .stats{grid-template-columns:repeat(2,1fr);gap:10px}.admin-body .stat{padding:16px}.admin-body .stat strong{font-size:1.55rem}.admin-dashboard-grid{gap:12px}.admin-body .panel{padding:18px;border-radius:14px}.admin-list-panel{padding:16px!important}.admin-toolbar{align-items:stretch;flex-wrap:wrap}.admin-search{flex-basis:100%;max-width:none}.admin-toolbar>select{flex:1}.admin-toolbar>.button{flex:0 0 auto}.admin-table{min-width:0}.admin-table thead{display:none}.admin-table,.admin-table tbody,.admin-table tr,.admin-table td{display:block;width:100%}.admin-table tr{margin:0 0 10px;padding:12px;border:1px solid #e4ebf2;border-radius:12px;background:#fff}.admin-table td{display:flex;align-items:baseline;justify-content:space-between;gap:16px;padding:6px 0;border:0;text-align:right}.admin-table td:first-child{display:block;text-align:left}.admin-table td:before{content:attr(data-label);display:block;flex:0 0 auto;color:#93a2b1;font-size:.72rem;font-weight:800;text-align:left}.admin-table td:first-child:before{display:none}.table-title{max-width:none}.table-title strong{font-size:.94rem;white-space:normal}.table-title small{white-space:normal}.content-metrics{gap:7px}.content-metrics a{padding:12px}.filter-chips{margin-bottom:14px}.status-flow{overflow-x:auto;padding:12px}.status-step{min-width:100px;font-size:.75rem}.status-step:not(:last-child):after{margin:0 5px}.inquiry-detail{display:block}.inquiry-detail>aside{margin-top:12px}.reply-meta{display:block}.reply-meta span{display:block;margin-bottom:3px}.upload-row{align-items:stretch;flex-direction:column}.upload-row input{width:100%}.form-actions{align-items:flex-start;flex-direction:column}.admin-toast{right:14px;bottom:18px;left:14px;text-align:center}.admin-empty{padding:32px 18px}.contact-list>div{grid-template-columns:72px 1fr}}
.case-empty{grid-column:1 / -1;width:100%}.inquiry-form{margin-inline:auto}.inquiry-followup{width:min(760px,100%);margin:20px auto 0}.honeypot{position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden}.admin-body .eyebrow{display:none}.admin-body .admin-top h1{font-size:1.55rem}.admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2{font-size:1.6rem}.admin-body .admin-detail-heading h2{font-size:1.7rem}.admin-body .admin-welcome h2{font-size:1.48rem}.admin-body .admin-table td{font-size:.95rem}
@media (max-width:760px){.admin-body .admin-top h1{font-size:1.35rem}.admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2,.admin-body .admin-detail-heading h2{font-size:1.42rem}.admin-body .admin-welcome h2{font-size:1.28rem}.admin-body .admin-table td{font-size:.9rem}}
.chip{display:inline-flex;align-items:center;justify-content:center;line-height:1.2}
.admin-nav{scrollbar-width:none}.admin-nav::-webkit-scrollbar{display:none}.admin-nav-group{display:grid;gap:3px;margin-bottom:18px}.admin-nav-group>p{margin:0 12px 5px;color:#7699bd;font-size:.68rem;font-weight:800;letter-spacing:.08em}.admin-nav-group a{min-height:42px}.module-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.module-card{display:flex;min-height:180px;flex-direction:column;justify-content:space-between;gap:18px;padding:22px;border:1px solid #e1e9f2;border-radius:15px;background:#fff}.module-card h3{margin:10px 0 6px;color:#163b64;font-size:1.05rem}.module-card p{margin:0;color:#72859a;font-size:.86rem;line-height:1.55}.module-card.disabled{background:#f8fafc}.module-state{display:inline-flex;padding:4px 8px;border-radius:999px;background:#e8f7ee;color:#087443;font-size:.72rem;font-weight:850}.module-card.disabled .module-state{background:#edf0f3;color:#667085}.module-ready{color:#8a9aaa;font-size:.8rem;font-weight:750}.media-upload-panel{max-width:760px}.media-library{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px}.media-card{overflow:hidden;border:1px solid #dfe8f1;border-radius:14px;background:#fff}.media-card-preview{aspect-ratio:4/3;background:#edf2f7}.media-card-preview img{width:100%;height:100%;object-fit:cover}.media-card-body{display:grid;gap:6px;padding:15px}.media-card-body strong{overflow:hidden;color:#1a3b60;font-size:.88rem;text-overflow:ellipsis;white-space:nowrap}.media-card-body>span{color:#8495a7;font-size:.75rem}.media-card-body .row-actions{margin-top:7px}.media-card-body .button{flex:1;padding:0 9px}.admin-body button[data-media-delete]{color:#a63026}
.inline-admin-form{display:flex;align-items:center;gap:7px}.inline-admin-form select{height:38px;padding:0 28px 0 9px;border:1px solid #d5e1ec;border-radius:8px;background:#fff}.inline-admin-form .form-message{display:none}.lesson-list{display:grid;gap:12px;margin-bottom:20px}.lesson-editor{padding:18px;border:1px solid #e1e9f2;border-radius:13px;background:#fbfdff}.lesson-editor+.lesson-editor{margin-top:12px}.lesson-editor:last-child{border-style:dashed;background:#fff}.lesson-editor .field textarea{min-height:110px}.lesson-editor .field-grid{grid-template-columns:minmax(0,2fr) minmax(100px,.6fr) minmax(120px,.8fr)}.lesson-editor .field.full{grid-column:1/-1}
.status-history{display:grid;gap:0;margin:0;padding:0;list-style:none}.status-history li{display:grid;gap:3px;padding:11px 0;border-bottom:1px solid #edf1f5}.status-history li:last-child{border-bottom:0}.status-history strong{color:#284562;font-size:.84rem}.status-history span{color:#8999aa;font-size:.74rem}
@media (max-width:1100px){.module-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.media-library{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:760px){.admin-nav-group{display:flex;gap:4px;margin:0}.admin-nav-group>p{display:none}.module-grid{grid-template-columns:1fr}.module-card{min-height:150px}.media-library{grid-template-columns:repeat(2,minmax(0,1fr))}.inline-admin-form{justify-content:flex-end}.lesson-editor .field-grid{grid-template-columns:1fr}}
@media (max-width:430px){.media-library{grid-template-columns:1fr}}
.case-filter-empty{grid-column:1 / -1;width:100%}
.account-section{min-height:620px;background:#f5f9fd}.account-shell{width:min(560px,100%);margin-inline:auto}.account-heading{margin-bottom:22px;text-align:center}.account-heading h1{margin:0;color:var(--navy);font-size:2rem;letter-spacing:-.04em}.account-heading p{margin:7px 0 0;color:var(--muted)}.account-form{padding:28px}.account-form .button{width:100%}.account-links{display:flex;justify-content:center;gap:20px;margin:18px 0 0;color:var(--blue);font-weight:800}.registration-consent-row{display:flex;align-items:center;justify-content:space-between;gap:12px}.registration-consent-row .checkbox{flex:1;min-width:0;margin:0;cursor:pointer}.registration-consent-row .checkbox span{line-height:1.5;cursor:pointer}.registration-consent-view{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;min-height:36px;padding:0 12px;border:1px solid var(--line);border-radius:6px;background:#fff;color:var(--blue);font-size:.84rem;font-weight:750;white-space:nowrap}.registration-consent-view:hover{background:var(--blue-2)}.form-alert{padding:13px 15px;border-radius:10px;background:#fff0ef;color:var(--danger);font-weight:750}.form-alert.success{border:1px solid #a6f4c5;background:#ecfdf3;color:var(--success)}.preview-link{text-align:center}.account-summary{display:grid;grid-template-columns:repeat(2,1fr);gap:14px;margin-bottom:18px}.account-summary .panel{display:grid;gap:6px}.account-summary span{color:var(--muted)}.account-summary strong{color:var(--navy);font-size:1.7rem}
.revision-list{display:grid;gap:10px}.revision-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:13px 0;border-bottom:1px solid var(--line)}.revision-row:last-child{border-bottom:0}.revision-row div{display:grid;gap:3px}.revision-row strong{color:var(--navy)}.revision-row small{color:var(--muted)}.post-featured{width:100%;max-height:520px;margin-bottom:24px;border-radius:14px;object-fit:cover}
.section-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:26px}.section-heading h1{margin:0;color:var(--navy);font-size:2rem}.shop-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}.product-card{padding:0;overflow:hidden}.product-card img{width:100%;aspect-ratio:4/3;object-fit:cover;background:var(--surface)}.product-card>div{display:grid;gap:8px;padding:20px}.product-card h2,.product-card p{margin:0}.product-card h2{font-size:1.15rem;color:var(--navy)}.product-card p{color:var(--muted)}.product-card>div>strong,.product-price{color:var(--navy);font-size:1.25rem}.product-card small{color:var(--muted)}.product-detail{display:grid;grid-template-columns:minmax(0,1fr) minmax(340px,.72fr);gap:26px;align-items:start}.product-detail>img{width:100%;max-height:600px;border-radius:16px;object-fit:cover}.product-detail .panel{position:sticky;top:110px}.product-detail h1{margin:0 0 12px;color:var(--navy)}.product-detail .product-price{display:block;margin:24px 0}.checkout-layout{display:grid;grid-template-columns:minmax(280px,.7fr) minmax(0,1.3fr);gap:20px;align-items:start}.cart-summary{position:sticky;top:110px}.order-list{display:grid;gap:12px}.order-card{display:flex;align-items:center;justify-content:space-between;gap:20px;margin:0}.order-card>div{display:grid;gap:4px}.order-card>div:last-child{text-align:right}.order-card span,.order-card small{color:var(--muted)}.order-detail{max-width:800px;margin-inline:auto}.history-list{display:grid;gap:0}.history-list>div{display:grid;gap:2px;padding:11px 0;border-bottom:1px solid var(--line)}.history-list span,.history-list small{color:var(--muted);font-size:.82rem}
.cart-item-list,.order-item-list{display:grid;gap:0}.cart-line{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:12px;padding:14px 0;border-bottom:1px solid var(--line)}.cart-line>div,.order-item-list>div{display:grid;gap:3px}.cart-line small,.cart-line span,.order-item-list small,.order-item-list span{color:var(--muted);font-size:.82rem}.cart-line form{display:flex;align-items:center;gap:6px;margin:0}.cart-line input{width:64px;height:36px;padding:0 8px}.cart-line .text-link{border:0;background:none;cursor:pointer}.cart-totals{margin-top:14px}.order-item-list{margin-bottom:18px;border-top:1px solid var(--line)}.order-item-list>div{grid-template-columns:minmax(0,1fr) auto;padding:13px 0;border-bottom:1px solid var(--line)}.order-item-list>div strong{grid-row:1}.order-item-list>div small{grid-column:1}.order-item-list>div span{grid-column:2;grid-row:1/span 2;align-self:center}
.course-detail{display:grid;grid-template-columns:minmax(0,.8fr) minmax(360px,1.2fr);gap:28px;align-items:start}.course-detail h1{margin:0 0 14px;color:var(--navy);font-size:2rem}.lesson-public-list{display:grid;gap:0;margin:0;padding:0;list-style:none}.lesson-public-list li{border-bottom:1px solid var(--line)}.lesson-public-list a,.lesson-public-list span{display:block;padding:14px 4px;font-weight:750}.lesson-public-list a{color:var(--blue)}.lesson-view{max-width:900px;margin-inline:auto}.lesson-view .prose{min-height:220px;margin:28px 0;white-space:pre-wrap}
@media (max-width:600px){.account-section{padding-top:42px}.account-form{padding:21px}.account-links{align-items:center;flex-direction:column;gap:8px}.account-summary{grid-template-columns:1fr}.registration-consent-row{align-items:flex-start;gap:8px}.registration-consent-view{min-height:34px;padding:0 10px}}
@media (max-width:760px){.shop-grid{grid-template-columns:1fr}.product-detail,.checkout-layout,.course-detail{grid-template-columns:1fr}.product-detail .panel,.cart-summary{position:static}.order-card{align-items:flex-start}.section-heading h1,.course-detail h1{font-size:1.7rem}}
.admin-brand{display:grid;gap:2px;line-height:1.3}.admin-brand strong{color:inherit;font-size:1.08rem;letter-spacing:-.02em}.admin-brand small{color:inherit;font-size:.72rem;opacity:.7}.admin-side .admin-brand{color:#fff}.admin-login .admin-brand{margin-bottom:22px;color:var(--navy)}
/* 운영센터: 작은 글자와 얇은 표면을 사용하는 Apple 계열 관리 화면 */
.admin-body{background:#f5f5f7;color:#1d1d1f;font-size:14px;letter-spacing:-.012em}.admin-shell{grid-template-columns:220px 1fr}.admin-side{padding:22px 14px;background:#f5f5f7;color:#1d1d1f;border-right:1px solid #e5e5ea;box-shadow:none}.admin-side .admin-brand{color:#1d1d1f}.admin-side .admin-brand small{color:#86868b}.admin-nav{gap:2px}.admin-nav-group{gap:2px;margin-bottom:17px}.admin-nav-group>p{margin:0 10px 4px;color:#86868b;font-size:.63rem;letter-spacing:.05em}.admin-nav-group a{min-height:36px;padding:8px 10px;border-radius:8px;color:#515154;font-size:.84rem}.admin-nav-group a:hover,.admin-nav-group a[aria-current=page]{background:#e8e8ed;color:#1d1d1f}.admin-site-link{margin-top:20px;padding:10px;border-color:#e5e5ea;color:#515154;font-size:.8rem}.admin-main{max-width:1400px;padding:30px 36px}.admin-top{margin-bottom:24px}.admin-top h1{font-size:1.45rem;color:#1d1d1f}.admin-kicker{font-size:.65rem;color:#86868b}.admin-page-heading h2,.admin-editor-heading h2,.admin-detail-heading h2{font-size:1.42rem;color:#1d1d1f}.admin-welcome{padding:24px 26px;border:1px solid #e5e5ea;border-radius:16px;background:#fff;box-shadow:0 4px 16px rgba(0,0,0,.04)}.admin-welcome h2{font-size:1.25rem;color:#1d1d1f}.admin-body .panel{padding:20px;border:1px solid #e5e5ea;border-radius:14px;box-shadow:0 3px 12px rgba(0,0,0,.035)}.admin-body .stat{padding:17px 18px;border-color:#e5e5ea;box-shadow:none}.admin-body .stat strong{font-size:1.7rem}.admin-table th{font-size:.7rem}.admin-table td{padding:12px 10px;font-size:.84rem}.admin-body .button{min-height:40px;padding:0 16px;border-radius:8px;font-size:.86rem}.button.small{min-height:34px;font-size:.78rem;padding:0 11px}.field label{font-size:.84rem}.field input,.field select,.field textarea{padding:10px 11px;font-size:.88rem}.module-toggle{position:relative;min-height:150px;padding:18px}.module-toggle>input,.module-check>input{position:absolute;opacity:0}.module-toggle-copy{display:grid;gap:8px}.module-toggle-copy>strong{color:#1d1d1f;font-size:1rem}.module-toggle-copy>small{color:#6e6e73;font-size:.8rem;line-height:1.5}.module-toggle:has(input:focus-visible),.module-check:has(input:focus-visible){outline:3px solid #ffbf47;outline-offset:3px}.module-toggle:has(input:checked){border-color:#b9d4f7;background:#f7fbff}.module-check-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:10px 0 12px}.module-check{position:relative;display:flex;align-items:flex-start;gap:10px;padding:13px 14px;border:1px solid #e5e5ea;border-radius:10px;background:#fff}.module-check:has(input:checked){border-color:#b9d4f7;background:#f7fbff}.module-check span{display:grid;gap:3px}.module-check strong{font-size:.88rem}.module-check small{color:#6e6e73;font-size:.76rem}.admin-content-tabs{margin-bottom:12px}
@media (max-width:760px){.admin-side{padding:14px 12px;background:#f5f5f7}.admin-main{padding:24px 14px}.admin-body .admin-top h1{font-size:1.3rem}.admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2,.admin-body .admin-detail-heading h2{font-size:1.34rem}.module-check-grid{grid-template-columns:1fr}.admin-body .panel{padding:17px}}
/* 운영센터 v3: 화면을 채우되, 장식보다 정보 밀도와 작업 흐름을 우선한다. */
.admin-body{--admin-canvas:#f7f7f9;--admin-panel:#fff;--admin-line:#e5e5ea;--admin-ink:#1d1d1f;--admin-sub:#6e6e73;--admin-accent:#1478f2;background:var(--admin-canvas);color:var(--admin-ink);font-size:14px;letter-spacing:-.014em}
.admin-shell{grid-template-columns:240px minmax(0,1fr)}
.admin-side{display:flex;flex-direction:column;min-width:0;height:100vh;padding:24px 14px 18px;background:rgba(255,255,255,.84);border-right:1px solid var(--admin-line);box-shadow:none;backdrop-filter:blur(18px)}
.admin-side-head{padding:0 8px 22px;margin-bottom:20px;border-bottom:1px solid var(--admin-line)}
.admin-brand strong{font-size:1rem;letter-spacing:-.035em}.admin-brand small{font-size:.71rem;color:var(--admin-sub)}
.admin-nav{flex:1;min-height:0;overflow-y:auto;align-content:start;gap:0;padding:0 2px;scrollbar-width:none}.admin-nav::-webkit-scrollbar{display:none}
.admin-nav-group{gap:2px;margin:0 0 18px}.admin-nav-group>p{margin:0 10px 6px;color:#8b8b91;font-size:.64rem;font-weight:800;letter-spacing:.06em}.admin-nav-group a{position:relative;display:flex;align-items:center;min-height:38px;padding:8px 11px;border-radius:8px;color:#515154;font-size:.84rem;font-weight:700;transition:background .16s ease,color .16s ease}.admin-nav-group a:hover{background:#f0f0f3;color:var(--admin-ink)}.admin-nav-group a[aria-current=page]{background:#e9e9ee;color:var(--admin-ink);font-weight:800}.admin-nav-group a[aria-current=page]::before{content:"";position:absolute;left:-2px;top:9px;bottom:9px;width:3px;border-radius:3px;background:var(--admin-accent)}
.admin-site-link{flex:0 0 auto;margin-top:4px;padding:15px 10px 4px;border-top:1px solid var(--admin-line);color:#515154;font-size:.8rem;font-weight:700}.admin-site-link::after{content:"↗";float:right;color:#8b8b91}
.admin-main{width:100%;max-width:none;padding:0 48px 72px}
.admin-top{position:sticky;top:0;z-index:10;min-height:84px;margin:0 -48px 38px;padding:0 48px;background:rgba(247,247,249,.88);border-bottom:1px solid rgba(229,229,234,.86);backdrop-filter:blur(18px)}.admin-top h1{margin:0;color:var(--admin-ink);font-size:1.3rem;font-weight:750;letter-spacing:-.04em}.admin-top-actions{gap:7px}.admin-top-actions .button{min-height:34px;border-color:#d9d9df;border-radius:7px;color:#3b3b3f;background:rgba(255,255,255,.78);font-size:.78rem;font-weight:750}.admin-top-actions .button:hover{background:#fff;border-color:#bfc0c7}
.admin-page-heading,.admin-editor-heading,.admin-detail-heading{margin-bottom:26px}.admin-page-heading h2,.admin-editor-heading h2,.admin-detail-heading h2{color:var(--admin-ink);font-size:1.55rem;font-weight:760;letter-spacing:-.045em}.admin-page-heading p,.admin-editor-heading p,.admin-detail-heading p{color:var(--admin-sub)}.admin-heading-meta strong{color:var(--admin-ink);font-size:1.7rem}
.admin-body .admin-welcome{padding:26px 28px;border:1px solid var(--admin-line);border-radius:14px;background:var(--admin-panel);box-shadow:0 1px 2px rgba(0,0,0,.025)}.admin-welcome h2{color:var(--admin-ink);font-size:1.38rem;font-weight:760}.admin-welcome p:not(.eyebrow){color:var(--admin-sub);font-size:.9rem}.admin-welcome-actions .button{min-height:38px;border-radius:8px;font-size:.82rem}.admin-welcome-actions .button.secondary{border-color:#d9d9df;color:#3b3b3f}
.admin-body .stats{grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:22px}.admin-body .stat{padding:18px 19px;border:1px solid var(--admin-line);border-radius:12px;background:var(--admin-panel);box-shadow:none}.admin-body .stat:hover{transform:none;border-color:#c8c9cf;box-shadow:0 5px 16px rgba(0,0,0,.05)}.stat-label{color:#6e6e73;font-size:.8rem}.admin-body .stat strong{margin:8px 0 2px;color:var(--admin-ink);font-size:1.8rem;font-weight:700}.stat small{color:#8b8b91;font-size:.76rem}
.admin-dashboard-grid{grid-template-columns:minmax(0,1.35fr) minmax(360px,.65fr);gap:16px}.admin-body .panel{padding:22px;border:1px solid var(--admin-line);border-radius:13px;background:var(--admin-panel);box-shadow:0 1px 2px rgba(0,0,0,.025)}.panel-heading{margin-bottom:16px}.panel-heading h2,.panel-heading h3{color:var(--admin-ink);font-size:1rem;font-weight:760}.panel-count{color:#8b8b91;font-size:.78rem}
.admin-list-panel{padding:20px!important}.filter-chips{gap:5px;margin:-1px 0 17px}.filter-chip{min-height:32px;padding:0 12px;border:1px solid #dedee3;border-radius:7px;color:#6e6e73;background:#fff;font-size:.78rem;font-weight:750}.filter-chip:hover{border-color:#bfc0c7;background:#f7f7f9;color:var(--admin-ink)}.filter-chip.active{border-color:var(--admin-ink);background:var(--admin-ink);color:#fff}
.admin-toolbar{gap:8px;margin-bottom:16px}.admin-search{max-width:680px;min-height:42px;border-color:#d8d8de;border-radius:8px}.admin-search>span{font-size:1.1rem}.admin-search input{height:40px;font-size:.84rem}.admin-search .button{min-height:34px;border-radius:6px;font-size:.78rem}.admin-toolbar>select{height:42px;border-color:#d8d8de;border-radius:8px;font-size:.82rem}.admin-toolbar>.button{min-height:34px}
.admin-table-wrap{border:1px solid var(--admin-line);border-radius:10px;overflow-x:auto}.admin-table{min-width:720px}.admin-table th,.admin-table td{padding:13px 14px;border-bottom:1px solid #f0f0f2}.admin-table th{background:#fafafa;color:#8b8b91;font-size:.7rem;letter-spacing:.02em}.admin-table td{color:#4b4b50;font-size:.84rem}.admin-table tbody tr:last-child td{border-bottom:0}.admin-table tbody tr:hover{background:#fafafa}.table-title strong{color:var(--admin-ink);font-size:.88rem}.table-title small{color:#8b8b91;font-size:.75rem}.table-action{color:var(--admin-accent);font-size:.78rem}
.admin-empty{min-height:154px;display:grid;place-content:center;text-align:center;border:1px dashed #cfcfd5!important;border-radius:10px!important;background:#fcfcfd!important}.admin-empty strong{color:#4b4b50;font-size:.88rem}.admin-empty p{color:#8b8b91;font-size:.82rem}.content-metrics{gap:8px}.content-metrics a{padding:14px;border:1px solid var(--admin-line);border-radius:10px;background:#fff}.content-metrics a:hover{border-color:#c3c4ca;background:#fafafa}.content-metrics span{color:#6e6e73;font-size:.8rem}.content-metrics strong{color:var(--admin-accent);font-size:1.4rem}.content-metrics small{color:#8b8b91;font-size:.72rem}
.editor-panel{max-width:920px}.module-panel{max-width:none!important}.module-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.module-card{min-height:158px;padding:18px;border:1px solid var(--admin-line);border-radius:11px;background:#fff;box-shadow:none}.module-card:hover{border-color:#c5c6cc;box-shadow:0 5px 16px rgba(0,0,0,.045)}.module-card.disabled{background:#fafafa}.module-toggle{position:relative}.module-toggle>input{position:absolute;top:17px;right:17px;width:16px;height:16px;margin:0;opacity:1;accent-color:var(--admin-accent)}.module-toggle-copy{gap:7px;padding-right:23px}.module-state{width:max-content;padding:3px 7px;border-radius:5px;background:#e8f6ee;color:#177245;font-size:.68rem;font-weight:800}.module-card.disabled .module-state{background:#eeeeF0;color:#77777c}.module-toggle-copy>strong{color:var(--admin-ink);font-size:.94rem;font-weight:760}.module-toggle-copy>small{color:#6e6e73;font-size:.78rem;line-height:1.45}.module-card .button{align-self:end;justify-self:start;min-height:0;padding:0;border:0;background:none;color:var(--admin-accent);font-size:.77rem;font-weight:800}.module-card .button:hover{background:none;color:#075fc9}.module-ready{align-self:end;color:#a0a0a5;font-size:.75rem}
.admin-breadcrumb{margin:-10px 0 19px;color:#8b8b91;font-size:.78rem}.admin-breadcrumb a{color:var(--admin-accent)}.status-flow{padding:12px 15px;border-color:var(--admin-line);border-radius:10px}.status-step{font-size:.76rem}.status-step i{width:22px;height:22px;background:#f0f0f2;color:#77777c;font-size:.68rem}.status-step.current i{background:var(--admin-ink)}.reply-editor{border-left-width:2px;border-color:var(--admin-line);border-left-color:var(--admin-accent);border-radius:9px;background:#fafcff}.field{gap:6px;margin-bottom:17px}.field label{color:var(--admin-ink);font-size:.82rem;font-weight:750}.field input,.field select,.field textarea{border-color:#d4d4da;border-radius:8px;padding:10px 11px;font-size:.86rem;transition:border-color .15s,box-shadow .15s}.field input:focus,.field select:focus,.field textarea:focus{border-color:#7aaff5;box-shadow:0 0 0 3px rgba(20,120,242,.12);outline:0}.field small{color:#8b8b91;font-size:.75rem}.form-actions{gap:10px}.admin-body .button{min-height:40px;border-radius:8px;background:var(--admin-accent);border-color:var(--admin-accent);font-size:.84rem}.button:hover{background:#075fc9;border-color:#075fc9}.button.ghost,.button.secondary{border-color:#d9d9df;background:#fff;color:#3b3b3f}.button.ghost:hover,.button.secondary:hover{border-color:#bfc0c7;background:#fafafa}.button.small{min-height:34px;font-size:.77rem}
@media (max-width:1200px){.module-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.admin-dashboard-grid{grid-template-columns:minmax(0,1.1fr) minmax(320px,.9fr)}}
@media (max-width:760px){.admin-side{height:auto;padding:13px 12px 10px;border-right:0;border-bottom:1px solid var(--admin-line);backdrop-filter:none}.admin-side-head{padding:0 5px 12px;margin-bottom:10px}.admin-nav{overflow-x:auto;overflow-y:hidden;display:flex;gap:4px;padding-bottom:2px}.admin-nav-group{display:contents}.admin-nav-group>p{display:none}.admin-nav-group a{flex:0 0 auto;min-height:34px;padding:7px 10px;border-radius:7px;font-size:.76rem}.admin-nav-group a[aria-current=page]::before{left:8px;right:8px;top:auto;bottom:2px;width:auto;height:2px}.admin-site-link{display:none}.admin-main{padding:0 14px 40px}.admin-top{position:relative;min-height:70px;margin:0 -14px 27px;padding:0 14px}.admin-top h1{font-size:1.14rem}.admin-top-actions .button{min-height:32px;padding:0 10px}.admin-top-actions .button:first-child{display:none}.admin-body .admin-welcome{padding:20px;border-radius:12px}.admin-welcome h2{font-size:1.18rem}.admin-welcome-actions{width:100%;margin-top:15px}.admin-welcome-actions .button{flex:1}.admin-body .stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.admin-body .stat{padding:14px}.admin-body .stat strong{font-size:1.45rem}.admin-dashboard-grid{grid-template-columns:1fr;gap:12px}.admin-body .panel{padding:17px;border-radius:11px}.admin-list-panel{padding:16px!important}.module-grid{grid-template-columns:1fr}.module-card{min-height:140px}.admin-table-wrap{border:0;overflow:visible}.admin-table{min-width:0}.admin-table tr{border:1px solid var(--admin-line);border-radius:10px}.admin-empty{min-height:136px}.admin-page-heading h2,.admin-editor-heading h2,.admin-detail-heading h2{font-size:1.34rem}}
.admin-body .panel:has(form[data-admin-modules]){max-width:none!important}
.admin-body .module-config-panel{max-width:960px!important}
.admin-body .module-config-panel .module-grid{grid-template-columns:minmax(0,1fr);gap:8px}
.admin-body .module-config-panel .module-card{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:20px;min-height:0;padding:16px 18px;border:1px solid var(--admin-line);border-radius:12px;background:var(--admin-panel);box-shadow:none}
.admin-body .module-config-panel .module-card:hover{border-color:#c5c6cc;box-shadow:0 5px 16px rgba(0,0,0,.045)}
.admin-body .module-config-panel .module-card.disabled{background:#fafafa}
.admin-body .module-config-panel .module-toggle-label{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:22px;min-width:0;cursor:pointer}
.admin-body .module-config-panel .module-toggle-copy{display:grid;min-width:0;gap:4px;padding:0}
.admin-body .module-config-panel .module-toggle-copy>strong{min-width:0;color:var(--admin-ink);font-size:.94rem;font-weight:760}
.admin-body .module-config-panel .module-toggle-copy>small{min-width:0;overflow-wrap:anywhere;color:var(--admin-sub);font-size:.78rem;line-height:1.45}
.admin-body .module-config-panel .module-toggle-control{position:relative;display:flex;align-items:center;gap:12px;white-space:nowrap}
.admin-body .module-config-panel .module-state{width:max-content;padding:3px 7px;border-radius:5px;background:#eaf2ff;color:var(--admin-accent);font-size:.68rem;font-weight:800}
.admin-body .module-config-panel .module-card.disabled .module-state{background:#eeeeF0;color:#77777c}
.admin-body .module-config-panel .module-state-label{display:inline}
.admin-body .module-config-panel .module-state-on{display:none}
.admin-body .module-config-panel .module-state-off{display:inline}
.admin-body .module-config-panel .module-toggle-control>input{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}
.admin-body .module-config-panel .module-toggle-control>input:checked~.module-state{background:#eaf2ff;color:var(--admin-accent)}
.admin-body .module-config-panel .module-toggle-control>input:not(:checked)~.module-state{background:#eeeeF0;color:#77777c}
.admin-body .module-config-panel .module-toggle-control>input:checked~.module-state .module-state-on{display:inline}
.admin-body .module-config-panel .module-toggle-control>input:checked~.module-state .module-state-off{display:none}
.admin-body .module-config-panel .module-switch-track{display:inline-flex;align-items:center;width:44px;height:26px;padding:3px;border-radius:999px;background:#d2d2d7;cursor:pointer;transition:background-color .18s ease;}
.admin-body .module-config-panel .module-switch-thumb{width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.22);transition:transform .18s ease}
.admin-body .module-config-panel .module-toggle-control>input:checked~.module-switch-track{background:var(--admin-accent)}
.admin-body .module-config-panel .module-toggle-control>input:checked~.module-switch-track .module-switch-thumb{transform:translateX(18px)}
.admin-body .module-config-panel .module-toggle-control>input:focus-visible~.module-switch-track{outline:3px solid rgba(20,120,242,.24);outline-offset:3px}
.admin-body .module-config-panel .module-row-action{display:flex;align-items:center;justify-content:flex-end;min-width:0}
.admin-body .module-config-panel .module-row-action .button{align-self:auto;justify-self:auto;min-height:0;padding:0;border:0;background:none;color:var(--admin-accent);font-size:.77rem;font-weight:800}
.admin-body .module-config-panel .module-row-action .button:hover{background:none;color:#075fc9}
.admin-body .module-config-panel .module-ready{align-self:auto;color:#a0a0a5;font-size:.75rem;white-space:nowrap}
.admin-body .admin-main:has(.module-config-panel) .admin-content-frame{width:min(1400px,100%)}
.admin-body .module-config-panel{max-width:none!important;padding:28px!important}
.admin-body .module-config-panel .module-grid{display:grid;gap:16px}
.admin-body .module-config-panel .module-card{min-height:92px;padding:22px 24px;gap:28px}
.admin-body .module-config-panel .module-toggle-label{gap:28px}
.admin-body .module-config-panel .module-toggle-copy{gap:7px}
.admin-body .module-config-panel .module-toggle-copy>strong{line-height:22px}
.admin-body .module-config-panel .module-toggle-copy>small{line-height:20px}
.admin-body .module-config-panel .module-toggle-control{gap:14px}
.admin-body .module-config-panel .module-row-action{padding-left:8px}
.admin-body .module-config-panel .form-actions{margin-top:36px;padding-top:28px;border-top:1px solid var(--admin-line)}
@media (max-width:760px){.admin-body .module-config-panel{max-width:none!important;padding:20px!important}.admin-body .module-config-panel .module-grid{gap:12px}.admin-body .module-config-panel .module-card{min-height:0;gap:14px;padding:18px 16px}.admin-body .module-config-panel .module-toggle-label{gap:16px}.admin-body .module-config-panel .module-toggle-control{gap:9px}.admin-body .module-config-panel .module-state{font-size:.64rem}.admin-body .module-config-panel .module-toggle-copy>strong{font-size:.9rem;line-height:21px}.admin-body .module-config-panel .module-toggle-copy>small{font-size:.75rem;line-height:19px}.admin-body .module-config-panel .module-row-action{padding-left:4px}.admin-body .module-config-panel .module-row-action .button{font-size:.72rem}.admin-body .module-config-panel .module-ready{font-size:.68rem}.admin-body .module-config-panel .form-actions{margin-top:28px;padding-top:22px}}
.admin-body{background:#f4f5f7;color:#202124}.admin-shell{grid-template-columns:232px minmax(0,1fr);min-height:100vh}.admin-side{position:sticky;top:0;height:100vh;z-index:30;padding:18px 12px 14px;background:#f8f9fa;border-right:1px solid #e1e3e6;box-shadow:none}.admin-side-head{display:flex;align-items:center;justify-content:space-between;padding:0 8px 18px;margin-bottom:12px;border-bottom:1px solid #e1e3e6}.admin-brand strong{font-size:.96rem;color:#202124}.admin-brand small{font-size:.69rem;color:#7b8087}.admin-side-close,.admin-menu-button{display:none}.admin-nav{display:flex;flex-direction:column;gap:0;padding:0 2px}.admin-nav-group{margin:0}.admin-nav-group.divider-before{margin-top:10px;padding-top:13px;border-top:1px solid #e1e3e6}.admin-nav-row{display:flex;align-items:center;min-height:36px}.admin-nav-parent{position:relative;display:flex;align-items:center;gap:9px;flex:1;min-width:0;min-height:36px;padding:7px 9px;border-radius:6px;color:#4a4f55;font-size:.82rem;font-weight:650;letter-spacing:-.015em}.admin-nav-parent:hover,.admin-nav-parent.is-active{background:#e9edf2;color:#1f252c}.admin-nav-parent.is-active{font-weight:760}.admin-nav-parent.is-active:before{content:"";position:absolute;left:-12px;top:8px;bottom:8px;width:3px;border-radius:0 3px 3px 0;background:#1769d2}.admin-nav-mark{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;color:#7c838c;font-size:.9rem;line-height:1}.admin-nav-parent.is-active .admin-nav-mark{color:#1769d2}.admin-nav-toggle{display:grid;place-items:center;width:30px;height:30px;border:0;border-radius:6px;background:transparent;color:#8a9098;font-size:.85rem;line-height:1;transition:transform .15s ease,background .15s ease}.admin-nav-toggle:hover{background:#e9edf2;color:#31363c}.admin-nav-group.is-open .admin-nav-toggle{transform:rotate(180deg)}.admin-subnav{display:grid;gap:1px;margin:2px 0 5px 27px;padding-left:10px;border-left:1px solid #dfe2e6}.admin-nav-group:not(.is-open) .admin-subnav{display:none}.admin-subnav a{display:block;padding:5px 8px;border-radius:5px;color:#747a82;font-size:.76rem;line-height:1.35}.admin-subnav a:hover,.admin-subnav a.is-active{background:#edf2f7;color:#1769d2}.admin-site-link{display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding:14px 9px 3px;border-top:1px solid #e1e3e6;color:#555b63;font-size:.77rem;font-weight:650}.admin-site-link span{color:#8b929a}.admin-main{min-width:0;padding:0 42px 70px}.admin-top{margin:0 -42px 34px;padding:0 42px;min-height:76px;background:rgba(244,245,247,.94);border-bottom:1px solid #e1e3e6;backdrop-filter:blur(12px)}.admin-top-title{display:flex;align-items:center;gap:10px}.admin-top h1{font-size:1.18rem;font-weight:760;letter-spacing:-.03em}.admin-top-actions{gap:6px}.admin-top-actions .admin-body .button{min-height:33px;border-radius:6px;font-size:.76rem}.admin-page-heading{align-items:flex-start;margin-bottom:20px}.admin-page-heading h2,.admin-editor-heading h2,.admin-detail-heading h2{font-size:1.45rem;font-weight:760;letter-spacing:-.04em}.admin-page-heading p,.admin-editor-heading p,.admin-detail-heading p{font-size:.84rem}.admin-body .panel{border-radius:8px;box-shadow:0 1px 2px rgba(30,35,40,.025);border-color:#e1e3e6}.admin-list-panel{padding:18px!important}.filter-chip{border-radius:5px;font-size:.76rem}.admin-toolbar{align-items:center;margin-bottom:14px}.admin-search{min-height:38px;border-radius:6px}.admin-search input{height:38px;font-size:.8rem}.admin-search .admin-body .button{min-height:32px}.admin-toolbar>select{height:38px;border-radius:6px;font-size:.78rem}.admin-table-wrap{border-radius:7px;border-color:#e1e3e6}.admin-table{min-width:760px}.admin-table th{padding:10px 12px;background:#f8f9fa;font-size:.68rem;font-weight:750}.admin-table td{padding:11px 12px;font-size:.8rem}.admin-table tbody tr{transition:background .12s ease}.admin-table tbody tr:hover{background:#f8fafc}.admin-table .table-title strong{font-size:.84rem}.admin-table .table-title small{font-size:.71rem}.admin-table .table-action{opacity:0;font-size:.74rem}.admin-table tbody tr:hover .table-action,.admin-table .table-action:focus-visible{opacity:1}.admin-body .button{border-radius:6px;font-size:.8rem}.button.small{min-height:32px;font-size:.74rem}.form-actions{margin-top:24px}.editor-panel{max-width:980px}.admin-nav-backdrop{display:none}.admin-bulk-bar{display:flex;align-items:center;gap:8px;margin:0 0 12px;padding:8px 10px;border:1px solid #dce4ee;border-radius:7px;background:#f8fbff}.admin-bulk-bar[hidden]{display:none}.admin-bulk-bar select{height:32px;border:1px solid #d5dbe2;border-radius:5px;background:#fff;font-size:.76rem}.admin-row-check{width:15px;height:15px;accent-color:#1769d2}.admin-table th:first-child,.admin-table td:first-child{width:38px}.admin-table .row-actions{justify-content:flex-start}.settings-layout{display:grid;grid-template-columns:190px minmax(0,1fr);gap:18px;max-width:1040px}.settings-nav{display:grid;align-content:start;gap:2px}.settings-nav a{padding:9px 11px;border-radius:6px;color:#666d76;font-size:.8rem}.settings-nav a:hover,.settings-nav a.is-active{background:#e9edf2;color:#1769d2;font-weight:750}.settings-content{min-width:0}.admin-editor-layout{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:18px;max-width:1120px}.admin-editor-main,.admin-inspector{min-width:0}.admin-inspector{display:grid;align-content:start;gap:12px}.admin-inspector .panel{padding:16px}.admin-inspector .panel-heading{margin-bottom:12px}.status-badge{display:inline-flex;align-items:center;min-height:23px;padding:0 7px;border-radius:4px;background:#edf0f3;color:#636a73;font-size:.7rem;font-weight:750}.status-badge.on,.status-badge.published{background:#e9f6ee;color:#177245}.status-badge.pending{background:#fff5d9;color:#7a5700}.status-badge.danger{background:#feeceb;color:#b42318}
@media (max-width:760px){.admin-shell{display:block}.admin-side{position:fixed;left:0;top:0;bottom:0;width:min(286px,86vw);height:100vh;padding:15px 12px 13px;transform:translateX(-105%);transition:transform .18s ease;box-shadow:10px 0 28px rgba(30,35,40,.16)}.admin-side.is-open{transform:translateX(0)}.admin-side-close{display:grid;place-items:center;width:32px;height:32px;border:0;border-radius:6px;background:transparent;color:#6b7178;font-size:1.25rem}.admin-nav-backdrop{position:fixed;inset:0;z-index:20;background:rgba(24,29,35,.32);opacity:0;pointer-events:none;display:block;transition:opacity .18s ease}.admin-nav-backdrop.is-open{opacity:1;pointer-events:auto}.admin-body.admin-nav-open{overflow:hidden}.admin-main{padding:0 14px 42px}.admin-top{margin:0 -14px 26px;padding:0 14px;min-height:68px}.admin-menu-button{display:grid;place-items:center;width:34px;height:34px;border:1px solid #dfe2e6;border-radius:6px;background:#fff;color:#4b535c;font-size:1rem}.admin-top h1{font-size:1.04rem}.admin-top-actions .button:first-child{display:none}.admin-page-heading h2,.admin-editor-heading h2,.admin-detail-heading h2{font-size:1.3rem}.admin-table-wrap{border:0;overflow:visible}.admin-table{min-width:0}.admin-table thead{display:none}.admin-table tbody,.admin-table tr,.admin-table td{display:block;width:100%}.admin-table tr{margin-bottom:8px;border:1px solid #e1e3e6;border-radius:7px;background:#fff;padding:8px}.admin-table td{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:7px 5px;border-bottom:1px solid #f0f1f2;text-align:right}.admin-table td:first-child{width:auto}.admin-table td:last-child{border-bottom:0}.admin-table td:before{content:attr(data-label);flex:0 0 auto;color:#858b93;font-size:.7rem;text-align:left}.admin-table td[data-label="문의"],.admin-table td[data-label="콘텐츠"],.admin-table td[data-label="사례"],.admin-table td[data-label="회원"],.admin-table td[data-label="강의"]{display:block;text-align:left}.admin-table td[data-label="문의"]:before,.admin-table td[data-label="콘텐츠"]:before,.admin-table td[data-label="사례"]:before,.admin-table td[data-label="회원"]:before,.admin-table td[data-label="강의"]:before{display:none}.admin-table .table-action{opacity:1}.settings-layout,.admin-editor-layout{grid-template-columns:1fr}.settings-nav{display:flex;overflow-x:auto;padding-bottom:2px}.settings-nav a{white-space:nowrap}.admin-inspector{order:2}.admin-body .panel{padding:16px}.admin-list-panel{padding:14px!important}}
.board-public-toolbar{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:18px}.board-public-toolbar .search{max-width:560px;flex:1}.board-public-list{border-top:1px solid var(--line,#e1e5ec)}.board-public-row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:22px 4px;border-bottom:1px solid var(--line,#e1e5ec);color:inherit}.board-public-row:hover{background:#fafcff}.board-public-row h2{margin:7px 0 5px;font-size:1.12rem}.board-public-row p{margin:0;color:#65738a}.board-public-row>span{color:#1769d2;font-size:1.1rem}.board-public-row .meta{display:flex;gap:10px;color:#7d8794;font-size:.78rem}.board-public-detail{max-width:920px}.board-public-detail-head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:28px}.board-public-detail-head h1{margin:.3rem 0 .55rem;font-size:2rem;letter-spacing:-.04em}.board-public-excerpt{margin:0 0 24px;padding:16px 18px;border-left:3px solid #1769d2;background:#f5f8fc;color:#46566e}.board-public-body{max-width:780px;min-height:180px;white-space:pre-wrap}.board-comments{margin-top:52px;padding-top:25px;border-top:1px solid #e1e5ec}.comment-list{display:grid;gap:8px}.comment{padding:16px 18px;border:1px solid #e1e5ec;border-radius:8px;background:#fff}.comment-meta{display:flex;justify-content:space-between;gap:12px;color:#6e7988;font-size:.8rem}.comment p{margin:.7rem 0 0;white-space:pre-wrap}.comment-form{max-width:720px;margin-top:18px}.captcha-field>div{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.captcha-field strong{padding:9px 12px;border:1px solid #d6deea;border-radius:6px;background:#f7f9fc;color:#19365c}.captcha-field input{max-width:100px}.narrow{max-width:760px}.board-write-form{margin:0 auto}.compact-empty{min-height:80px}.board-public-detail .admin-breadcrumb{margin-top:0}
@media (max-width:760px){.board-public-toolbar{align-items:stretch;flex-direction:column}.board-public-toolbar .search{max-width:none}.board-public-row{padding:17px 2px}.board-public-row h2{font-size:1rem}.board-public-detail-head{align-items:flex-start;flex-direction:column}.board-public-detail-head h1{font-size:1.55rem}.board-public-detail-head .button{align-self:flex-start}.board-public-excerpt{font-size:.9rem}.comment-meta{align-items:flex-start;flex-direction:column;gap:4px}}
.admin-nav-icon{display:block;width:18px;height:18px;flex:0 0 18px;color:#7c838c;font-size:0}.admin-nav-parent.is-active .admin-nav-icon{color:#1769d2}.admin-nav-icon *{vector-effect:non-scaling-stroke}.admin-nav-toggle{font-size:0}.admin-nav-toggle svg{display:block;width:15px;height:15px}.admin-nav-group.is-open .admin-nav-toggle{transform:none}.admin-nav-group.is-open .admin-nav-chevron{transform:rotate(180deg)}.admin-nav-chevron{transition:transform .15s ease}.admin-site-link::after{content:none!important}.admin-site-link>span{color:inherit}.admin-external-icon{display:block;width:15px;height:15px;flex:0 0 15px;color:#8b929a}.admin-side-close,.admin-menu-button{font-size:0}.admin-side-close svg{width:17px;height:17px}.admin-menu-button svg{width:18px;height:18px}.admin-board-table{min-width:900px;table-layout:fixed}.admin-board-table th,.admin-board-table td{white-space:nowrap;word-break:keep-all}.admin-board-table th:nth-child(1),.admin-board-table td:nth-child(1){width:34%}.admin-board-table th:nth-child(2),.admin-board-table td:nth-child(2){width:22%}.admin-board-table th:nth-child(3),.admin-board-table td:nth-child(3){width:18%}.admin-board-table th:nth-child(4),.admin-board-table td:nth-child(4){width:14%}.admin-board-table th:nth-child(5),.admin-board-table td:nth-child(5){width:12%}.admin-board-table td:first-child .table-title{max-width:none;min-width:0}.admin-board-table td:first-child .table-title small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media (max-width:760px){.admin-board-table{min-width:0;table-layout:auto}.admin-board-table th,.admin-board-table td{white-space:normal}}
/* Final admin CMS layout: one parent hit area, one title, and predictable spacing. */
.admin-body{overflow-x:hidden}
.admin-main{width:100%;max-width:1600px;padding:0 clamp(18px,3vw,42px) 72px}
.admin-top{margin:0 calc(clamp(18px,3vw,42px) * -1) 32px;padding:0 clamp(18px,3vw,42px);min-height:68px}
.admin-top-title{min-width:0}
.admin-top-context{color:#5d6570;font-size:.78rem;font-weight:760;letter-spacing:.02em}
.admin-top-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.admin-nav-parent.admin-nav-toggle{display:flex;align-items:center;gap:9px;flex:1;appearance:none;width:100%;min-height:36px;padding:7px 9px;border:0;background:transparent;font:inherit;text-align:left;cursor:pointer}
.admin-nav-parent.admin-nav-toggle:hover{background:#e9edf2}
.admin-nav-parent.admin-nav-toggle .admin-nav-chevron-wrap{display:grid;place-items:center;margin-left:auto;width:20px;height:20px;color:#8a9098}
.admin-nav-parent.admin-nav-toggle .admin-nav-chevron{display:block;width:15px;height:15px;transition:transform .15s ease}
.admin-nav-group.is-open .admin-nav-parent.admin-nav-toggle .admin-nav-chevron{transform:rotate(180deg)}
.admin-nav-parent.admin-nav-toggle:focus-visible,.admin-nav-parent:focus-visible,.admin-subnav a:focus-visible,.admin-site-link:focus-visible{outline:3px solid rgba(23,105,210,.28);outline-offset:2px}
.admin-heading-actions{display:flex;align-items:center;justify-content:flex-end;gap:12px;flex-wrap:wrap}
.admin-page-heading,.admin-editor-heading,.admin-detail-heading{min-width:0;gap:18px}
.admin-page-heading>div:first-child,.admin-editor-heading>div:first-child,.admin-detail-heading>div:first-child{min-width:0}
.admin-page-heading h2,.admin-editor-heading h2,.admin-detail-heading h2{overflow-wrap:anywhere}
.admin-page-heading p,.admin-editor-heading p,.admin-detail-heading p{overflow-wrap:anywhere}
.admin-table-wrap{width:100%;max-width:100%;overflow-x:auto;overscroll-behavior-inline:contain}
.admin-table th,.admin-table td{white-space:normal;overflow-wrap:anywhere}
.admin-table:not(.admin-board-table) th:first-child,.admin-table:not(.admin-board-table) td:first-child{width:auto}
.admin-table:has(.admin-row-check) th:first-child,.admin-table:has(.admin-row-check) td:first-child{width:42px}
.admin-table .table-title{min-width:0;overflow-wrap:anywhere}
.media-library{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;min-width:0}
.media-card{min-width:0;overflow:hidden}
.media-card-preview{aspect-ratio:4 / 3;background:#f4f6f8}
.media-card-preview img{width:100%;height:100%;object-fit:cover}
.media-card-body{min-width:0}
.media-card-body>strong,.media-card-body>span{overflow-wrap:anywhere}
.media-card-body .row-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.media-upload-panel{max-width:760px}
.media-upload-panel .form-actions{margin-top:24px}
.settings-layout{max-width:1120px;align-items:start}
.settings-nav{position:sticky;top:18px}
.settings-content{min-width:0}
.form-actions{margin-top:24px;align-items:center;gap:10px;flex-wrap:wrap}
.field-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
.field-grid>*{min-width:0}
.field.full{grid-column:1 / -1}
@media (max-width:1200px){.media-library{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:900px){.media-library{grid-template-columns:repeat(2,minmax(0,1fr))}.admin-page-heading,.admin-editor-heading,.admin-detail-heading{align-items:flex-start}.admin-heading-actions{justify-content:flex-start}.settings-layout{grid-template-columns:170px minmax(0,1fr)}}
@media (max-width:760px){
  .admin-main{padding:0 14px 44px}
  .admin-top{margin:0 -14px 26px;padding:0 14px;min-height:64px}
  .admin-top-context{font-size:.76rem}
  .admin-top-actions{gap:5px}
  .admin-top-actions .button{padding-inline:10px}
  .admin-page-heading,.admin-editor-heading,.admin-detail-heading{display:flex;flex-direction:column;gap:12px;margin-bottom:18px}
  .admin-heading-actions{width:100%;justify-content:space-between;gap:8px}
  .admin-heading-actions .button{flex:0 0 auto}
  .media-library{grid-template-columns:1fr;gap:12px}
  .media-card{display:grid;grid-template-columns:112px minmax(0,1fr);gap:12px;padding:12px}
  .media-card-preview{aspect-ratio:1}
  .media-card-body .row-actions{margin-top:9px}
  .settings-layout{grid-template-columns:1fr;gap:14px}
  .settings-nav{position:static;display:flex;overflow-x:auto;padding-bottom:2px}
  .settings-nav a{white-space:nowrap}
  .field-grid{grid-template-columns:1fr}
  .field.full{grid-column:auto}
}
.admin-main{padding-top:32px}
.admin-side-footer{display:grid;gap:2px;margin-top:auto;padding-top:8px;border-top:1px solid #e1e3e6}
.admin-side-footer .admin-site-link{margin-top:0;border-top:0;padding:8px 9px 3px}
.admin-side-logout{width:100%;padding:8px 9px;border:0;border-radius:6px;background:transparent;color:#555b63;text-align:left;font:inherit;font-size:.77rem;font-weight:650;cursor:pointer}
.admin-side-logout:hover,.admin-side-logout:focus-visible{background:#e9edf2;color:#1f252c;outline:none}
.admin-mobile-menu-button{display:none}
@media (max-width:760px){
  .admin-main{padding:58px 14px 42px}
  .admin-mobile-menu-button{display:grid!important;place-items:center;position:fixed;top:12px;left:12px;z-index:15;width:34px;height:34px;border:1px solid #dfe2e6;border-radius:6px;background:#fff;color:#4b535c}
  .admin-mobile-menu-button:focus-visible{outline:3px solid rgba(23,105,210,.28);outline-offset:2px}
  .admin-side-footer .admin-site-link{display:flex}
}
.admin-body .button{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:38px;min-height:38px;padding:0 14px;border:1px solid var(--admin-accent);border-radius:7px;background:var(--admin-accent);color:#fff;font-size:.8rem;font-weight:760;line-height:1;letter-spacing:-.01em;white-space:nowrap;vertical-align:middle;transition:background-color .15s ease,border-color .15s ease,color .15s ease,box-shadow .15s ease}
.admin-body .button:hover{background:#075fc9;border-color:#075fc9;color:#fff}
.admin-body .button:focus-visible{outline:3px solid rgba(20,120,242,.22);outline-offset:2px}
.admin-body .button.secondary,.admin-body .button.ghost{border-color:#d5d7dc;background:#fff;color:#3f4247}
.admin-body .button.secondary:hover,.admin-body .button.ghost:hover{border-color:#b9bbc1;background:#f7f7f8;color:#202124}
.admin-body .button.danger{border-color:#c9342b;background:#c9342b;color:#fff}
.admin-body .button.danger:hover{border-color:#a92a23;background:#a92a23}
.admin-body .button.small{height:32px;min-height:32px;padding:0 11px;border-radius:6px;font-size:.74rem}
.admin-body .button:disabled{border-color:#d5d7dc;background:#f0f0f2;color:#9a9ba0;opacity:1}
.admin-body .form-actions,.admin-body .row-actions,.admin-body .admin-heading-actions,.admin-body .admin-welcome-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.admin-body .full-button{width:100%}
.admin-body .module-card[disabled]{background:#fafafa}
.admin-body .module-card[disabled] .module-state{background:#eeeeF0;color:#77777c}
.admin-nav-parent,.admin-subnav-link{box-sizing:border-box;align-items:center;line-height:1.2}
.admin-nav-parent{min-height:36px;height:36px}
.admin-subnav-link{display:flex!important;min-height:34px;height:34px;padding-top:0!important;padding-bottom:0!important}
.admin-nav-parent.is-active::before{display:none!important;content:none!important}
.admin-nav-group .admin-subnav-link[aria-current=page]::before{display:none!important;content:none!important}
.admin-body .admin-nav-parent,.admin-body .admin-nav-parent.admin-nav-toggle,.admin-body .admin-subnav-link{font-family:inherit;font-size:.82rem;font-weight:600;letter-spacing:-.015em}
.admin-body .admin-nav-parent.is-active,.admin-body .admin-subnav-link.is-active{font-weight:600}
.admin-body .admin-nav-parent.is-active{background:#eaf3ff!important;color:#1769d2!important}
.admin-body .admin-nav-parent.admin-nav-toggle.is-active{background:#eaf3ff!important;color:#1769d2!important}
.admin-body .admin-nav-parent.admin-nav-toggle.is-active .admin-nav-icon,.admin-body .admin-nav-parent.admin-nav-toggle.is-active .admin-nav-chevron-wrap{color:#1769d2}
.admin-body .admin-subnav-link.is-active{background:#eaf3ff!important;color:#1769d2!important}
.admin-body .admin-nav-toggle>span{font-size:inherit;line-height:1.2}
.admin-body .admin-nav-parent.is-active .admin-nav-icon,.admin-body .admin-nav-parent.is-active .admin-nav-chevron-wrap,.admin-body .admin-nav-parent.is-active .admin-nav-chevron,.admin-body .admin-nav a[aria-current=page] .admin-nav-icon{color:#7c838c!important}
.admin-body{
  --admin-text-xs:12px;
  --admin-text-sm:13px;
  --admin-text-md:14px;
  --admin-text-lg:24px;
}
.admin-body .admin-side-head-actions{display:flex;align-items:center;gap:8px;margin-left:auto}
.admin-body .admin-side-head .admin-site-link{display:inline-flex;align-items:center;justify-content:flex-end;gap:6px;margin:0;padding:4px 0;border:0;color:#555b63;font-size:var(--admin-text-sm);font-weight:600;line-height:20px;white-space:nowrap}
.admin-body .admin-side-head .admin-site-link:hover{background:transparent;color:#1f252c}
.admin-body .admin-nav-parent,.admin-body .admin-nav-parent.admin-nav-toggle,.admin-body .admin-subnav-link,.admin-body .admin-site-link,.admin-body .admin-side-logout{font-size:var(--admin-text-sm)!important;line-height:20px!important;font-weight:600!important;letter-spacing:-.015em}
.admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2,.admin-body .admin-detail-heading h2{font-size:var(--admin-text-lg)!important;line-height:32px!important;font-weight:700!important}
.admin-body .admin-page-heading p,.admin-body .admin-editor-heading p,.admin-body .admin-detail-heading p{font-size:var(--admin-text-md)!important;line-height:21px!important}
.admin-body .admin-table th{font-size:var(--admin-text-xs)!important;line-height:18px!important;font-weight:600!important}
.admin-body .admin-table td{font-size:var(--admin-text-md)!important;line-height:20px!important;font-weight:400!important}
.admin-body .admin-table .table-title{gap:4px}
.admin-body .admin-table .table-title strong{font-size:var(--admin-text-md)!important;line-height:20px!important;font-weight:650!important}
.admin-body .admin-table .table-title small,.admin-body .admin-table .code-small{font-size:var(--admin-text-xs)!important;line-height:17px!important}
.admin-body .admin-table .table-action{display:inline-flex;align-items:center;min-height:20px;font-size:var(--admin-text-sm)!important;line-height:20px!important;font-weight:650!important;opacity:1!important;white-space:nowrap}
.admin-body .admin-table tbody tr:hover .table-action,.admin-body .admin-table .table-action:focus-visible{opacity:1!important}
.admin-body .admin-table .publish-state,.admin-body .admin-table .consent{font-size:var(--admin-text-xs)!important;line-height:18px!important}
.admin-body .admin-board-table{min-width:800px;table-layout:fixed}
.admin-body .admin-board-table th:nth-child(1),.admin-body .admin-board-table td:nth-child(1){width:34%}
.admin-body .admin-board-table th:nth-child(2),.admin-body .admin-board-table td:nth-child(2){width:22%}
.admin-body .admin-board-table th:nth-child(3),.admin-body .admin-board-table td:nth-child(3){width:18%}
.admin-body .admin-board-table th:nth-child(4),.admin-body .admin-board-table td:nth-child(4){width:14%}
.admin-body .admin-board-table th:nth-child(5),.admin-body .admin-board-table td:nth-child(5){width:12%}
@media (max-width:760px){
  .admin-body .admin-side-head .admin-site-link{font-size:var(--admin-text-xs)}
  .admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2,.admin-body .admin-detail-heading h2{font-size:21px!important;line-height:28px!important}
  .admin-body .admin-page-heading p,.admin-body .admin-editor-heading p,.admin-body .admin-detail-heading p{font-size:var(--admin-text-sm)!important;line-height:20px!important}
  .admin-body .admin-table td{font-size:var(--admin-text-sm)!important;line-height:20px!important}
  .admin-body .admin-table .table-title strong{font-size:var(--admin-text-sm)!important;line-height:20px!important}
}
.admin-body .admin-editor-form .admin-editor-layout{align-items:start;max-width:none;grid-template-columns:minmax(0,1fr) 300px;gap:20px}
.admin-body .admin-editor-heading-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.admin-body .admin-editor-heading-actions .button{min-width:96px}
.admin-body .admin-editor-top-message,.admin-body .admin-editor-form>[data-form-message]{margin:0 0 16px;min-height:0}
.admin-body .admin-editor-form .admin-editor-main,.admin-body .admin-editor-form .admin-inspector{min-width:0}
.admin-body .admin-editor-form .admin-editor-main>.field{margin-bottom:20px}
.admin-body .admin-editor-form .admin-inspector{gap:14px}
.admin-body .admin-editor-form .admin-inspector .panel{margin:0;padding:16px;background:#fff;box-shadow:none}
.admin-body .admin-editor-form .admin-inspector .panel-heading{margin-bottom:14px}
.admin-body .admin-editor-form .admin-inspector .panel-heading h3{font-size:14px;line-height:20px;font-weight:700}
.admin-body .admin-editor-form .editor-note{margin-bottom:20px}
.admin-body .admin-editor-form .editor-excerpt{min-height:112px;line-height:1.55}
.admin-body .admin-editor-form .editor-body{min-height:360px;line-height:1.65;resize:vertical}
.admin-body .admin-editor-form .field-grid{align-items:start;grid-auto-rows:max-content}
.admin-body .admin-editor-form .field{align-self:start;min-width:0}
.admin-body .admin-editor-form .editor-primary-fields>.field>input:not([type=checkbox]):not([type=radio]):not([type=hidden]),
.admin-body .admin-editor-form .editor-primary-fields>.field>select,
.admin-body .admin-editor-form .editor-primary-fields>.field>textarea{width:100%;box-sizing:border-box}
.admin-body .admin-editor-form .field small{display:block;line-height:18px}
.admin-body .admin-editor-form .upload-row{min-width:0;flex-wrap:wrap}
.admin-body .admin-editor-form .upload-row input{min-width:0}
 .admin-body .admin-editor-form .form-actions{margin-top:26px;padding-top:2px;border-top:1px solid #ececef}
 .admin-body .admin-editor-form .editor-form-actions{justify-content:flex-start;min-height:40px}
 .admin-body .admin-editor-form .editor-form-actions .form-message{margin:0}
 .admin-body .admin-editor-form .editor-status-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-left:auto}
 .admin-body .admin-editor-form .editor-status-actions .button{white-space:nowrap}
 .admin-body .admin-editor-form .button,.admin-body .admin-editor-form .button.small{font-size:13px!important;line-height:20px!important}
 .admin-body .editor-panel form>.field-grid{align-items:start;grid-auto-rows:max-content}
 .admin-body .editor-panel form>.field-grid>.field{align-self:start;min-width:0}
 .admin-body .field label{font-size:13px!important;line-height:20px!important}
 .admin-body .field input:not([type=checkbox]):not([type=radio]),.admin-body .field select,.admin-body .field textarea{font-size:14px!important;line-height:21px!important}
 .admin-body .field small{display:block;font-size:12px!important;line-height:18px!important}
 .admin-body .button,.admin-body .button.small{font-size:13px!important;line-height:20px!important}
 .admin-body .checkbox-grid{display:grid;width:100%;min-width:0;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 24px}
 .admin-body .checkbox-grid .checkbox{display:flex;align-items:flex-start;gap:8px;min-width:0;margin:0;padding:10px 0;font-size:14px;line-height:20px}
 .admin-body .checkbox-grid .checkbox input{flex:0 0 auto;width:auto!important;height:auto;margin:3px 0 0}
 .admin-body .checkbox-grid .checkbox span{display:block;min-width:0;overflow-wrap:anywhere;font-size:14px;line-height:20px}
.admin-body .editor-panel{width:100%;max-width:none}
.admin-body .editor-panel>form{width:100%;min-width:0}
.admin-body .admin-editor-layout{width:100%;max-width:none}
.admin-body .image-panel .panel-heading{align-items:center}
.admin-body .image-panel .panel-caption{color:#7d8995;font-size:11px;font-weight:600;white-space:nowrap}
.admin-body .image-preview-box{display:grid;place-items:center;min-height:150px;margin:0 0 18px;border:1px solid #e1e5ea;border-radius:8px;background:#f7f8fa;overflow:hidden}
.admin-body .image-preview-box .image-preview{display:block;width:100%;max-height:190px;aspect-ratio:16/9;object-fit:cover}
.admin-body .image-preview-box.is-empty .image-preview{display:none}
.admin-body .image-preview-box:not(.is-empty) .image-preview-empty{display:none}
.admin-body .image-preview-empty{color:#8a949e;font-size:12px}
.admin-body .image-upload-control{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:8px}
.admin-body .file-picker{display:inline-flex;align-items:center;justify-content:center;height:36px;padding:0 12px;border:1px solid #cfd6de;border-radius:6px;background:#fff;color:#35414d;font-size:13px;font-weight:650;cursor:pointer}
.admin-body .file-picker:hover{border-color:#1769d2;color:#1769d2;background:#f7fbff}
.admin-body .file-picker-input{position:absolute;width:1px!important;height:1px!important;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;opacity:0}
.admin-body .image-file-name{min-width:0;overflow:hidden;color:#7b8792;font-size:12px;line-height:18px;text-overflow:ellipsis;white-space:nowrap}
.admin-body .image-upload-control [data-image-upload],.admin-body .image-upload-control [data-rich-media-open]{grid-column:1/-1;width:100%}
.admin-body .image-selection-control{grid-template-columns:1fr;gap:6px}
.admin-body .image-selection-control .image-file-name{text-align:left}
.admin-body .attachment-upload-control{display:grid;grid-template-columns:1fr;gap:8px}
.admin-body .attachment-upload-control [data-rich-media-open],.admin-body .attachment-upload-control [data-post-attachment-upload]{width:100%}
.admin-body .attachment-pdf-control{display:grid;grid-template-columns:1fr;gap:6px;padding:8px 0;border-top:1px solid #e5e8ed;border-bottom:1px solid #e5e8ed}
.admin-body .attachment-pdf-control .file-picker{width:100%}
.admin-body .attachment-pdf-control .image-file-name{display:block}
.admin-body .image-key-field{margin-top:0}
.admin-body .image-panel .field-hint{margin-top:6px}
.admin-body .rich-editor{min-width:0;overflow:visible;border:1px solid #d5dbe2;border-radius:8px;background:#fff}
.admin-body .rich-editor-toolbar{display:flex;align-items:center;min-width:0;width:100%;gap:4px;flex-wrap:wrap;overflow:visible;padding:7px 8px;border-bottom:1px solid #e6e8eb;background:#f8f9fa}
.admin-body .rich-editor-toolbar select{width:auto!important;max-width:100%;flex:0 1 auto;height:30px;min-height:30px;padding:0 24px 0 8px;border:1px solid #d9dde2;border-radius:5px;background:#fff;color:#3f454d;font-size:12px;line-height:18px;font-weight:600}
.admin-body .rich-editor-toolbar select{padding-right:24px}
.admin-body .rich-editor-toolbar .rich-editor-toolbar-selects{gap:5px}
.admin-body .rich-editor-toolbar select.ql-font{min-width:104px}.admin-body .rich-editor-toolbar select.ql-size{min-width:92px}.admin-body .rich-editor-toolbar select.ql-header{min-width:88px}.admin-body .rich-editor-toolbar select.ql-color,.admin-body .rich-editor-toolbar select.ql-background{min-width:92px}
.admin-body .rich-editor-button{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;min-height:30px;padding:0;border:1px solid #d9dde2;border-radius:5px;background:#fff;color:#3f454d;cursor:pointer}
.admin-body .rich-editor-icon{display:block;width:16px;height:16px;pointer-events:none}
.admin-body .rich-editor-button:hover,.admin-body .rich-editor-button.is-active,.admin-body .rich-editor-button.ql-active{border-color:#1769d2;background:#eaf3ff;color:#1769d2}
.admin-body .rich-editor-toolbar .ql-formats{display:flex;align-items:center;min-width:0;max-width:100%;flex:0 0 auto;flex-wrap:wrap;gap:4px;margin:0}
.admin-body .rich-editor-toolbar .rich-editor-toolbar-selects{flex-wrap:wrap}
.admin-body .rich-editor-divider{width:1px;height:18px;margin:0 3px;background:#e1e3e6}
.admin-body .rich-editor-surface{min-height:360px;padding:0;outline:none;color:#1f2933;background:#fff;font-size:15px;line-height:1.8;overflow-wrap:anywhere}
.admin-body .rich-editor-surface:not(.ql-container){padding:18px 20px}
.admin-body .rich-editor-surface .ql-editor{min-height:360px;padding:18px 20px;outline:none;color:#1f2933;font-size:15px;line-height:1.8;overflow-wrap:anywhere}
.admin-body .rich-editor-surface .ql-editor:focus{box-shadow:inset 0 0 0 2px rgba(23,105,210,.16)}
.admin-body .rich-editor-surface p{margin:0 0 12px}
.admin-body .rich-editor-surface h2,.admin-body .rich-editor-surface h3,.admin-body .rich-editor-surface h4{margin:18px 0 10px;color:#182d47;line-height:1.35}
.admin-body .rich-editor-surface .ql-editor .ql-size-small{font-size:.75em}.admin-body .rich-editor-surface .ql-editor .ql-size-large{font-size:1.5em}.admin-body .rich-editor-surface .ql-editor .ql-size-huge{font-size:2.5em}.admin-body .rich-editor-surface .ql-editor .ql-font-serif{font-family:Georgia,serif}.admin-body .rich-editor-surface .ql-editor .ql-font-monospace{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.admin-body .rich-editor-surface blockquote{margin:16px 0;padding:12px 16px;border-left:3px solid #1769d2;background:#f5f8fc;color:#526981}
.admin-body .rich-editor-surface pre{margin:16px 0;padding:14px;overflow:auto;border-radius:6px;background:#20252b;color:#f1f3f5;font:13px/1.65 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre-wrap}
.admin-body .rich-editor-surface ul,.admin-body .rich-editor-surface ol{margin:0 0 12px;padding-left:24px}
.admin-body .rich-editor-surface .ql-editor .ql-indent-1{padding-left:3em}.admin-body .rich-editor-surface .ql-editor .ql-indent-2{padding-left:6em}.admin-body .rich-editor-surface .ql-editor .ql-indent-3{padding-left:9em}.admin-body .rich-editor-surface .ql-editor .ql-indent-4{padding-left:12em}
.admin-body .rich-editor-surface hr{margin:20px 0;border:0;border-top:1px solid #dfe3e8}
.admin-body .rich-editor-source{display:block;width:100%;min-height:360px;padding:18px 20px;border:0;outline:0;resize:vertical;color:#1f2933;background:#fff;font:13px/1.7 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow-wrap:anywhere}
.admin-body .rich-editor-source[hidden]{display:none!important}
.admin-body .rich-editor-value{display:none!important}
.admin-body .rich-editor-footer{display:flex;justify-content:space-between;gap:12px;padding:7px 12px;border-top:1px solid #eceef0;color:#7a838e;font-size:12px;line-height:18px}
.rich-content p{margin:0 0 14px}
.rich-content h2,.rich-content h3,.rich-content h4{margin:22px 0 10px;color:#17304f;line-height:1.4}
.rich-content .ql-size-small{font-size:.75em}.rich-content .ql-size-large{font-size:1.5em}.rich-content .ql-size-huge{font-size:2.5em}.rich-content .ql-font-serif{font-family:Georgia,serif}.rich-content .ql-font-monospace{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.rich-content blockquote{margin:16px 0;padding:12px 16px;border-left:3px solid #1769d2;background:#f5f8fc;color:#526981}
.rich-content pre{padding:14px;overflow:auto;border-radius:6px;background:#20252b;color:#f1f3f5;white-space:pre-wrap}
@media (max-width:760px){
  .admin-body .rich-editor-toolbar{padding:6px;gap:3px}
  .admin-body .rich-editor-toolbar select{font-size:11px;padding:0 20px 0 6px;min-width:0!important}
  .admin-body .rich-editor-button{width:28px;height:28px;min-height:28px}
  .admin-body .rich-editor-surface,.admin-body .rich-editor-source{min-height:260px;padding:14px}
}
.admin-body .admin-login{background:#f4f5f7}
.admin-body .admin-login .form-card{width:min(380px,100%);padding:32px;border:1px solid #e1e3e6;border-radius:12px;box-shadow:0 8px 24px rgba(30,35,40,.06)}
.admin-body .admin-login-form h1{margin:0 0 28px;color:#1d1d1f;font-size:24px;line-height:32px;letter-spacing:-.04em}
.admin-body .admin-login-form .field{margin-bottom:18px}
.admin-body .admin-login-form .button{width:100%;margin-top:8px}
.admin-body .admin-login-form .admin-login-home{margin:20px 0 0;text-align:center;font-size:13px;line-height:20px}
.admin-body .admin-login-form .admin-login-home a{color:#1769d2;font-weight:650}
.admin-body .admin-login-form .notice{margin:0 0 20px;padding:12px 13px;font-size:13px;line-height:20px}
@media (max-width:900px){.admin-body .admin-editor-form .admin-editor-layout{grid-template-columns:1fr}}
@media (max-width:760px){
  .admin-body .admin-editor-form .admin-editor-layout{grid-template-columns:1fr;gap:0}
  .admin-body .admin-editor-form .admin-inspector{order:2;margin-top:0}
  .admin-body .admin-editor-form .admin-editor-main{order:1}
  .admin-body .admin-editor-form .editor-body{min-height:260px}
  .admin-body .admin-login .form-card{padding:24px}
   .admin-body .admin-login-form h1{font-size:22px;line-height:29px;margin-bottom:24px}
   .admin-body .checkbox-grid{grid-template-columns:1fr}
 }
/* Board settings and custom fields */
.admin-body .board-settings-tabs{display:flex;align-items:center;gap:4px;min-width:0;margin:0 0 20px;padding:4px;border-bottom:1px solid #e2e6eb;overflow-x:auto;white-space:nowrap}
.admin-body .board-settings-tabs-label{flex:0 0 auto;margin:0 12px 0 4px;color:#2d3742;font-size:13px;font-weight:700}
.admin-body .board-settings-tab{display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:0 12px;border-radius:6px;color:#687586;font-size:13px;font-weight:600;text-decoration:none}
.admin-body .board-settings-tab:hover{color:#155fbd;background:#f4f8fd}
.admin-body .board-settings-tab.is-active{background:#eaf3ff;color:#1769d2}
.admin-body .admin-settings-tabs{display:flex;align-items:center;gap:4px;min-width:0;max-width:1120px;margin:0 0 20px;padding:4px;border-bottom:1px solid #e2e6eb;overflow-x:auto;white-space:nowrap}
.admin-body .admin-settings-tab{display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:0 13px;border-radius:6px;color:#687586;font-size:13px;font-weight:600;text-decoration:none}
.admin-body .admin-settings-tab:hover{color:#155fbd;background:#f4f8fd}
.admin-body .admin-settings-tab.is-active{background:#eaf3ff;color:#1769d2}
.admin-body .settings-section-heading{margin-bottom:22px}
.admin-body .settings-section-heading h3{margin:0 0 5px;font-size:17px;line-height:24px}
.admin-body .settings-section-heading p{margin:0}
.admin-body .inquiry-settings-panel{max-width:760px}
.admin-body .inquiry-settings-panel .settings-section{padding:2px 0 24px;margin-bottom:24px;border-bottom:1px solid #eceef1}
.admin-body .inquiry-settings-panel .settings-section:last-of-type{margin-bottom:0}
.admin-body .inquiry-settings-panel .admin-toggle{margin-bottom:18px}
.admin-body .inquiry-settings-panel .field{margin-bottom:18px}
.admin-body .admin-settings-grid{align-items:start;grid-auto-rows:max-content}
.admin-body .admin-settings-grid>.field{align-self:start;min-width:0}
.admin-body .admin-settings-panel.is-hidden,.admin-body .board-settings-panel.is-hidden{display:none!important}
.admin-body .board-settings-grid{align-items:start;grid-auto-rows:max-content}
.admin-body .board-settings-grid>.field{align-self:start;min-width:0}
.admin-body .board-settings-grid>.checkbox{align-self:start;min-height:40px;padding:10px 0}
.admin-body .field-checkbox-stack{display:flex;flex-direction:column;align-items:stretch;gap:4px}
.admin-body .field-checkbox-stack>label:first-child{margin-bottom:2px}
.admin-body .field-checkbox-stack .checkbox{display:flex;align-items:center;gap:8px;margin:0;padding:6px 0}
.admin-body .field-checkbox-stack .checkbox input{width:auto!important;height:auto;flex:0 0 auto;margin:0}
.admin-body .board-settings-actions{margin-top:28px}
.admin-body .board-settings-section-head{display:flex;justify-content:space-between;gap:16px;margin-bottom:20px}
.admin-body .board-settings-section-head h3{margin:0 0 6px;font-size:17px;line-height:24px}
.admin-body .board-settings-section-head p{margin:0;max-width:760px}
.admin-body .board-field-locked{margin:0 0 20px;padding:16px;border:1px solid #e2e6eb;border-radius:8px;background:#f8f9fb}
.admin-body .board-field-locked h4,.admin-body .board-field-new h4{margin:0 0 12px;color:#35414d;font-size:14px;line-height:20px}
.admin-body .board-field-locked-list{display:flex;flex-wrap:wrap;gap:8px}
.admin-body .board-field-locked-list span{display:inline-flex;align-items:center;min-height:32px;padding:0 10px;border:1px solid #d9e0e7;border-radius:5px;background:#fff;color:#687586;font-size:12px}
.admin-body .board-field-list{display:grid;gap:10px}
.admin-body .board-field-row{min-width:0;padding:16px;border:1px solid #dfe4ea;border-radius:8px;background:#fff}
.admin-body .board-field-row.is-disabled{background:#fafafa;opacity:.78}
.admin-body .board-field-row.is-dragging{border-color:#1769d2;background:#f7fbff;opacity:.6}
.admin-body .board-field-row-head{display:flex;align-items:center;justify-content:space-between;gap:16px;min-width:0}
.admin-body .board-field-row-title{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-width:0}
.admin-body .board-field-row-title strong{color:#1f2f3f;font-size:14px;line-height:20px}
.admin-body .board-field-row-title code{max-width:260px;overflow:hidden;color:#7b8792;font-size:12px;text-overflow:ellipsis;white-space:nowrap}
.admin-body .board-field-row-actions{display:flex;flex:0 0 auto;gap:6px}
.admin-body .board-field-row-meta{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:8px;color:#7b8792;font-size:12px;line-height:18px}
.admin-body .board-field-row-meta span+span{position:relative}
.admin-body .board-field-row-meta span+span:before{content:'·';position:absolute;left:-9px;color:#c1c7ce}
.admin-body .status-badge{display:inline-flex;align-items:center;min-height:22px;padding:0 7px;border-radius:4px;font-size:11px;font-weight:700}
.admin-body .status-badge.is-on{background:#eaf3ff;color:#1769d2}
.admin-body .status-badge.is-off{background:#f0f1f3;color:#7b8792}
.admin-body .board-field-details{margin-top:14px;border-top:1px solid #edf0f3}
.admin-body .board-field-details>summary{padding:12px 0 0;color:#1769d2;font-size:12px;font-weight:650;cursor:pointer;list-style:none}
.admin-body .board-field-details>summary::-webkit-details-marker{display:none}
.admin-body .board-field-details>summary:after{content:' 편집';color:#1769d2}
.admin-body .board-field-editor{margin-top:14px;padding-top:2px}
.admin-body .board-field-editor-grid{align-items:start;grid-auto-rows:max-content}
.admin-body .board-field-editor-grid>.field{align-self:start;min-width:0}
.admin-body .board-field-editor-options{display:flex;flex-wrap:wrap;gap:18px;margin-top:8px}
.admin-body .board-field-editor-options .checkbox{display:flex;align-items:center;gap:8px;margin:0;font-size:13px;line-height:20px}
.admin-body .board-field-editor-options .checkbox input{width:auto!important;height:auto}
.admin-body .board-field-new{margin-top:24px;padding-top:22px;border-top:1px solid #e5e8ec}
.admin-body .board-field-empty{margin:0;padding:24px;border:1px dashed #cfd7df;border-radius:8px;background:#fbfcfd;text-align:left}
.admin-body .user-meta-fields-panel{min-width:0}
.admin-body .user-meta-fields-panel .board-settings-section-head{margin-bottom:20px}
.admin-body .user-meta-fields-panel .board-field-new{margin-top:24px}
.admin-body .table-row-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.account-meta-fields{margin-top:4px}
.admin-body .custom-fields-section{margin:24px 0;padding:20px;border:1px solid #e2e6eb;border-radius:8px;background:#fafbfc}
.admin-body .custom-fields-section .section-head{margin:0 0 16px}
.admin-body .custom-fields-section .section-head h3{margin:0 0 4px;font-size:15px;line-height:22px}
.admin-body .custom-fields-section .section-head p{margin:0}
.admin-body .custom-fields-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 20px;align-items:start}
.admin-body .custom-fields-grid>.field{align-self:start;min-width:0}
.admin-body .custom-fields-grid>.field.full{grid-column:1/-1}
@media (max-width:760px){
  .admin-body .board-settings-tabs{margin-right:-4px;margin-left:-4px}
  .admin-body .board-settings-tabs-label{display:none}
  .admin-body .board-field-row-head{align-items:flex-start;flex-direction:column;gap:10px}
  .admin-body .board-field-row-actions{width:100%}
  .admin-body .board-field-row-actions .button{flex:1}
  .admin-body .custom-fields-grid{grid-template-columns:1fr}
  .admin-body .custom-fields-grid>.field.full{grid-column:auto}
  .admin-body .admin-settings-tabs{margin-right:-4px;margin-left:-4px}
}
.admin-body .rich-editor-surface .ql-editor img,.admin-body .rich-editor-surface>img,.rich-content img{display:block;max-width:100%;height:auto;margin:14px 0;border-radius:6px}
.admin-body .media-library-dialog[hidden]{display:none!important}
.admin-body .media-library-dialog{position:fixed;inset:0;z-index:1200;display:grid;place-items:center;padding:24px}
.admin-body .media-library-dialog-backdrop{position:absolute;inset:0;background:rgba(24,29,35,.4)}
.admin-body .media-library-dialog-panel{position:relative;display:flex;flex-direction:column;width:min(820px,100%);max-height:min(700px,calc(100vh - 48px));padding:20px;border:1px solid #dfe3e8;border-radius:10px;background:#fff;box-shadow:0 18px 50px rgba(25,36,48,.2)}
.admin-body .media-library-dialog-head{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;padding-bottom:16px;border-bottom:1px solid #eceef0}
.admin-body .media-library-dialog-head h3{margin:0;color:#202124;font-size:16px;line-height:22px}
.admin-body .media-library-dialog-head p{margin:4px 0 0;color:#7b8087;font-size:12px;line-height:18px}
.admin-body .media-library-dialog-toolbar{display:flex;gap:8px;margin:16px 0 8px}
.admin-body .media-library-dialog-toolbar input{flex:1;min-width:0;height:36px;padding:0 10px;border:1px solid #d5dbe2;border-radius:6px;font-size:13px}
.admin-body .media-library-dialog-status{min-height:18px;margin:0 0 10px;color:#7b8087;font-size:12px;line-height:18px}
.admin-body .media-library-picker-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;min-height:0;overflow:auto;padding:2px}
.admin-body .media-library-picker-item{display:grid;grid-template-rows:auto auto auto;gap:7px;min-width:0;padding:8px;border:1px solid #e1e3e6;border-radius:7px;background:#fff;color:#3f454d;text-align:left;cursor:pointer}
.admin-body .media-library-picker-item:hover,.admin-body .media-library-picker-item:focus-visible{border-color:#1769d2;background:#f7fbff;outline:0}
.admin-body .media-library-picker-item img{width:100%;aspect-ratio:4/3;object-fit:cover;margin:0;border-radius:4px;background:#f2f4f6}
.admin-body .media-library-picker-item strong{overflow:hidden;font-size:12px;line-height:17px;text-overflow:ellipsis;white-space:nowrap}
.admin-body .media-library-picker-item span{color:#7b8087;font-size:11px;line-height:15px}
.admin-body .media-library-picker-add{place-items:center;align-content:center;min-height:180px;border-style:dashed;background:#fbfcfe;color:#1769d2;text-align:center}
.admin-body .media-library-picker-add:hover,.admin-body .media-library-picker-add:focus-visible,.admin-body .media-library-picker-grid.is-dragover .media-library-picker-add{border-color:#1769d2;background:#f2f8ff;outline:0}
.admin-body .media-library-picker-add svg{display:block;width:30px;height:30px}
.admin-body .media-library-picker-add strong{color:inherit;font-size:13px}
.admin-body .media-library-picker-add span{color:#7b8087;font-size:11px}
.admin-body .media-library-picker-empty{grid-column:1/-1;margin:0;padding:40px 16px;border:1px dashed #d5dbe2;color:#7b8087;text-align:center;font-size:13px}
@media (max-width:760px){
  .admin-body .media-library-dialog{padding:12px}
  .admin-body .media-library-dialog-panel{max-height:calc(100vh - 24px);padding:16px}
  .admin-body .media-library-picker-add{min-height:140px}
  .admin-body .media-library-picker-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
.admin-body .media-card{display:flex;flex-direction:column;min-width:0}
.admin-body .media-card-open{display:block;width:100%;min-width:0;padding:0;border:0;background:#fff;color:inherit;text-align:left;cursor:pointer}
.admin-body .media-card-open:hover .media-card-body strong,.admin-body .media-card-open:focus-visible .media-card-body strong{color:#1769d2}
.admin-body .media-card-open:focus-visible{outline:3px solid rgba(23,105,210,.25);outline-offset:-3px}
.admin-body .media-card-open .media-card-preview{display:block}
.admin-body .media-card-open .media-card-body{display:grid}
.admin-body .media-card>.row-actions{display:flex;gap:6px;padding:0 15px 15px}
.admin-body .media-card>.row-actions .button{flex:1}
.admin-body .media-detail-drawer[hidden]{display:none!important}
.admin-body .media-detail-drawer{position:fixed;inset:0;z-index:1150;pointer-events:none}
.admin-body .media-detail-backdrop{position:absolute;inset:0;background:rgba(24,29,35,.22);pointer-events:auto}
.admin-body .media-detail-panel{position:absolute;top:0;right:0;display:flex;width:min(560px,calc(100vw - 20px));height:100%;flex-direction:column;background:#fff;border-left:1px solid #dfe3e8;box-shadow:-14px 0 36px rgba(24,36,48,.14);pointer-events:auto;animation:media-detail-in .16s ease-out}
.admin-body .media-detail-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;padding:22px 20px 18px;border-bottom:1px solid #e7e9ec}
.admin-body .media-detail-head-actions{display:flex;align-items:center;flex:0 0 auto;gap:8px}
.admin-body .media-detail-head .eyebrow{display:block;margin:0 0 4px;color:#7b8087;font-size:10px;font-weight:750;letter-spacing:.08em}
.admin-body .media-detail-head h3{margin:0;max-width:380px;color:#202124;font-size:16px;line-height:22px;overflow-wrap:anywhere}
.admin-body .media-detail-content{min-width:0;overflow:auto;padding:20px}
.admin-body .media-detail-preview{display:grid;place-items:center;min-height:220px;margin-bottom:20px;border:1px solid #e1e3e6;border-radius:7px;background:#f5f6f7}
.admin-body .media-detail-preview img{display:block;max-width:100%;max-height:420px;width:auto;height:auto;margin:0;object-fit:contain}
.admin-body .media-detail-meta{display:grid;gap:0;margin:0;border-top:1px solid #e7e9ec}
.admin-body .media-detail-meta>div{display:grid;grid-template-columns:78px minmax(0,1fr);gap:12px;padding:10px 0;border-bottom:1px solid #eef0f2}
.admin-body .media-detail-meta dt{color:#7b8087;font-size:12px;line-height:18px}
.admin-body .media-detail-meta dd{min-width:0;margin:0;color:#3f454d;font-size:12px;line-height:18px;overflow-wrap:anywhere}
.admin-body .media-detail-usages{margin-top:24px}
.admin-body .media-detail-usages .panel-heading{align-items:center;margin-bottom:10px}
.admin-body .media-detail-usages h4{margin:0;color:#202124;font-size:14px;line-height:20px}
.admin-body .media-detail-usages .panel-heading span{color:#7b8087;font-size:11px}
.admin-body .media-detail-usage{border-top:1px solid #eef0f2}
.admin-body .media-detail-usage-link{display:grid;gap:3px;padding:11px 0;text-decoration:none}
.admin-body a.media-detail-usage-link:hover strong{color:#1769d2}
.admin-body .media-detail-usage-link strong{color:#3f454d;font-size:13px;line-height:18px;overflow-wrap:anywhere}
.admin-body .media-detail-usage-link span{color:#7b8087;font-size:11px;line-height:16px}
.admin-body .media-detail-empty{margin:0;padding:14px 0;color:#7b8087;font-size:12px}
.admin-body .media-detail-drawer.is-expanded .media-detail-panel{width:100%;border-left:0;box-shadow:none;animation:none}
.admin-body .media-detail-drawer.is-expanded .media-detail-content{padding:28px 32px 40px}
.admin-body .media-detail-drawer.is-expanded .media-detail-preview{max-width:1400px;min-height:min(52vh,560px);margin-right:auto;margin-left:auto;margin-bottom:28px}
.admin-body .media-detail-drawer.is-expanded .media-detail-preview img{max-width:min(100%,1400px);max-height:min(64vh,720px)}
.admin-body .media-detail-drawer.is-expanded .media-detail-meta,.admin-body .media-detail-drawer.is-expanded .media-detail-usages{max-width:1200px;margin-right:auto;margin-left:auto}
@keyframes media-detail-in{from{transform:translateX(16px);opacity:.7}to{transform:translateX(0);opacity:1}}
@media (max-width:760px){
  .admin-body .media-detail-panel{width:100%}
  .admin-body .media-detail-head{padding:18px 16px 15px}
  .admin-body .media-detail-content{padding:16px}
  .admin-body .media-detail-drawer.is-expanded .media-detail-content{padding:20px 16px 28px}
}
.admin-body .admin-toggle{position:relative;display:inline-flex;align-items:center;gap:10px;min-width:0;min-height:36px;margin:0;padding:0;border:0;background:transparent;color:var(--admin-ink);font-size:.84rem;font-weight:650;line-height:20px;cursor:pointer}
.admin-body .admin-toggle>input{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}
.admin-body .admin-toggle-track{display:inline-flex;flex:0 0 auto;align-items:center;width:40px;height:24px;padding:3px;border-radius:999px;background:#d2d2d7;transition:background-color .16s ease}
.admin-body .admin-toggle-thumb{width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transition:transform .16s ease}
.admin-body .admin-toggle>input:checked+.admin-toggle-track{background:var(--admin-accent)}
.admin-body .admin-toggle>input:checked+.admin-toggle-track .admin-toggle-thumb{transform:translateX(16px)}
.admin-body .admin-toggle>input:focus-visible+.admin-toggle-track{outline:3px solid rgba(20,120,242,.24);outline-offset:3px}
.admin-body .admin-toggle-label{min-width:0;overflow-wrap:anywhere}
.admin-body .checkbox-grid .admin-toggle{width:100%;justify-content:flex-start;padding:8px 0}
.admin-body .field-checkbox-stack .admin-toggle{min-height:34px}
.admin-body .board-field-editor-options{display:flex;align-items:center;flex-wrap:wrap;gap:8px 24px}
.admin-body .board-field-editor-options .admin-toggle{min-height:34px}
.admin-body .admin-module-toggle{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:14px;width:100%;min-height:0;padding:13px 14px;border:1px solid #e5e5ea;border-radius:10px;background:#fff}
.admin-body .admin-module-toggle:hover{border-color:#c9d9eb}
.admin-body .admin-module-toggle:has(input:checked){border-color:#b9d4f7;background:#f7fbff}
.admin-body .admin-module-toggle .admin-toggle-label{display:grid;gap:3px}
.admin-body .admin-module-toggle .admin-toggle-label strong{font-size:.88rem}
.admin-body .admin-module-toggle .admin-toggle-label small{color:var(--admin-sub);font-size:.76rem;line-height:1.45}
.admin-body .admin-module-toggle .admin-toggle-track{justify-self:end}
.admin-body label.checkbox:not(.module-check):not(.admin-toggle){position:relative;display:inline-flex;align-items:center;min-width:0;min-height:24px;margin:12px 0;padding:0 0 0 50px;gap:0;cursor:pointer}
.admin-body label.checkbox:not(.module-check):not(.admin-toggle)>input[type=checkbox]{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}
.admin-body label.checkbox:not(.module-check):not(.admin-toggle)::before{content:"";position:absolute;left:0;top:50%;width:40px;height:24px;padding:3px;border-radius:999px;background:#d2d2d7;box-sizing:border-box;transform:translateY(-50%);transition:background-color .16s ease}
.admin-body label.checkbox:not(.module-check):not(.admin-toggle)::after{content:"";position:absolute;left:3px;top:50%;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transform:translateY(-50%);transition:transform .16s ease}
.admin-body label.checkbox:not(.module-check):not(.admin-toggle):has(input:checked)::before{background:var(--admin-accent)}
.admin-body label.checkbox:not(.module-check):not(.admin-toggle):has(input:checked)::after{transform:translate(16px,-50%)}
.admin-body label.checkbox:not(.module-check):not(.admin-toggle):has(input:focus-visible)::before{outline:3px solid rgba(20,120,242,.24);outline-offset:3px}
/* 관리자 입력 항목은 짧은 값은 나란히, 긴 값은 전체 폭으로 읽는다. */
.admin-body .field-grid,
.admin-body .admin-settings-grid,
.admin-body .board-settings-grid,
.admin-body .board-field-editor-grid,
.admin-body .custom-fields-grid,
.admin-body .checkbox-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
.admin-body .field-grid>.field,
.admin-body .admin-settings-grid>.field,
.admin-body .board-settings-grid>.field,
.admin-body .board-field-editor-grid>.field,
.admin-body .custom-fields-grid>.field{min-width:0}
.admin-body .field{display:grid;align-content:start;gap:8px;min-width:0}
.admin-body .field>label{margin:0;line-height:20px}
.admin-body .field>small{display:block;line-height:18px;overflow-wrap:anywhere}
.admin-body .field input:not([type=hidden]):not([type=checkbox]):not([type=radio]),
.admin-body .field select,
.admin-body .field textarea,
.admin-body .field .rich-editor,
.admin-body .rich-editor-source,
.admin-body .rich-editor-value{width:100%;max-width:100%;box-sizing:border-box}
.admin-body .board-field-editor-options{display:flex;flex-wrap:wrap;gap:8px 18px}
.admin-body.admin-drawer-open{overflow:hidden}
.admin-body .admin-drawer[hidden]{display:none!important}
.admin-body .admin-drawer{position:fixed;inset:0;z-index:1160;pointer-events:none}
.admin-body .admin-drawer-backdrop{position:absolute;inset:0;background:rgba(24,29,35,.52);pointer-events:auto}
.admin-body .admin-drawer-panel{position:absolute;top:0;right:0;z-index:1;display:flex;width:40vw;min-width:520px;max-width:calc(100vw - 20px);height:100%;flex-direction:column;background:#fff;border-left:1px solid #dfe3e8;box-shadow:-14px 0 36px rgba(24,36,48,.14);pointer-events:auto;animation:admin-drawer-in .16s ease-out}
.admin-body .admin-drawer-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:22px 20px 18px;border-bottom:1px solid #e7e9ec}
.admin-body .admin-drawer-head .eyebrow{margin:0 0 4px;color:#7b8087;font-size:10px;font-weight:750;letter-spacing:.08em}
.admin-body .admin-drawer-head h3{margin:0;color:#202124;font-size:18px;line-height:24px}
.admin-body .admin-drawer-close{display:grid;place-items:center;width:32px;height:32px;padding:0;border:1px solid #dfe3e8;border-radius:7px;background:#fff;color:#5b6570;cursor:pointer}
.admin-body .admin-drawer-close:hover{border-color:#b9c7d4;background:#f7f9fb;color:#202124}
.admin-body .admin-drawer-close svg{width:16px;height:16px}
.admin-body .admin-drawer-body{min-width:0;overflow:auto;padding:20px}
.admin-body .admin-drawer-body form{display:grid;gap:18px}
.admin-body .admin-drawer-body .field-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
.admin-body .admin-drawer-body .field{min-width:0}
.admin-body .admin-drawer-body .field small{display:block;margin-top:7px;color:#7b8087;font-size:12px;line-height:17px;overflow-wrap:anywhere}
.admin-body .admin-drawer-body .drawer-form-note{margin:0;color:#68727d;font-size:13px;line-height:20px}
.admin-body .admin-drawer-body .drawer-empty-note{margin:0;padding:12px 0;color:#7b8087;font-size:13px}
.admin-body .admin-drawer-body [data-admin-account-panel][hidden]{display:none!important}
.admin-body .admin-drawer-body .drawer-meta-fields{display:grid;gap:18px;margin-top:18px;padding-top:18px;border-top:1px solid #eef0f2}
.admin-body .admin-drawer-body .form-actions{position:sticky;bottom:-1px;z-index:2;display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:6px;padding:20px 0 4px;border-top:1px solid #eef0f2;background:#fff}
.admin-body .admin-drawer-body .form-message{flex-basis:100%;margin-top:0}
.admin-body .admin-drawer-body .drawer-profile{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:16px;padding:16px 18px;border:1px solid #e5e8ec;border-radius:10px;background:#fafbfc}
.admin-body .admin-drawer-body .drawer-profile>div{display:grid;gap:4px;min-width:0}
.admin-body .admin-drawer-body .drawer-profile strong{overflow-wrap:anywhere;color:#202124;font-size:16px}
.admin-body .admin-drawer-body .drawer-profile span:not(.publish-state){overflow-wrap:anywhere;color:#68727d;font-size:13px}
.admin-body .admin-drawer-body .drawer-section{margin-top:12px;padding:18px;border:1px solid #e5e8ec;border-radius:10px;background:#fff}
.admin-body .admin-drawer-body .drawer-section:first-of-type{margin-top:0}
.admin-body .admin-drawer-body .drawer-section .panel-heading{margin-bottom:14px}
.admin-body .admin-drawer-body .drawer-section .panel-heading h4{margin:0;color:#202124;font-size:14px}
.admin-body .admin-drawer-body .drawer-section .panel-heading p{margin:5px 0 0;font-size:12px;line-height:18px}
.admin-body .admin-drawer-body .drawer-section .contact-list>div{padding:10px 0}
.admin-body .admin-drawer-body .admin-account-info .contact-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:24px}
.admin-body .admin-drawer-body .admin-account-info .contact-list>div{min-width:0;padding:8px 0}
.admin-body .admin-drawer-body .admin-extra-info:has(.compact-empty-note){padding-top:14px;padding-bottom:14px}
.admin-body .admin-drawer-body .compact-empty-note{margin:0;padding:0;font-size:12px;line-height:18px}
.admin-body .admin-drawer-body .drawer-section .admin-table{min-width:0}
.admin-body .admin-drawer-body .drawer-section .admin-table th,
.admin-body .admin-drawer-body .drawer-section .admin-table td{padding:11px 8px;font-size:12px}
.admin-body .admin-drawer-body .drawer-section .form-actions{padding-top:16px}
/* 목록 헤더 액션은 결과 요약 → 보조 설정 → 주요 작업 순서로 통일한다. */
.admin-body .admin-heading-actions > .admin-heading-meta{order:1}
.admin-body .admin-heading-actions > .button.ghost,
.admin-body .admin-heading-actions > .button.secondary{order:2}
.admin-body .admin-heading-actions > .button:not(.ghost):not(.secondary){order:3}
/* 관리자 컨트롤 크기 기준: 일반 40px, 컴팩트 36px, 에디터 툴바 30px. */
.admin-body{
  --admin-control-height:40px;
  --admin-control-compact-height:36px;
}
.admin-body .button,
.admin-body .button:not(.small),
.admin-body .admin-heading-actions > .button,
.admin-body .admin-heading-actions > .button.small{
  box-sizing:border-box;
  height:var(--admin-control-height);
  min-height:var(--admin-control-height);
}
.admin-body .button.small{
  height:var(--admin-control-compact-height);
  min-height:var(--admin-control-compact-height);
}
.admin-body .admin-heading-actions > .button.small{height:var(--admin-control-height);min-height:var(--admin-control-height)}
.admin-body .field input:not([type=hidden]):not([type=checkbox]):not([type=radio]),
.admin-body .field select,
.admin-body .admin-toolbar>select{
  box-sizing:border-box;
  height:var(--admin-control-height);
  min-height:var(--admin-control-height);
  padding-top:0;
  padding-bottom:0;
  line-height:20px;
}
.admin-body .field textarea{box-sizing:border-box;line-height:21px}
.admin-body .admin-search{box-sizing:border-box;min-height:var(--admin-control-height);height:var(--admin-control-height)}
.admin-body .admin-search input{box-sizing:border-box;height:var(--admin-control-height);line-height:20px}
.admin-body .admin-toolbar .button,
.admin-body .admin-toolbar .button.small{height:var(--admin-control-height);min-height:var(--admin-control-height)}
.admin-body .admin-list-panel>.admin-bulk-bar{margin:16px 0 0;padding:0;border:0;background:transparent}
.admin-body .admin-list-panel>.admin-bulk-bar select{height:var(--admin-control-compact-height);min-height:var(--admin-control-compact-height);padding:0 28px 0 10px}
.admin-body .admin-list-panel>.admin-bulk-bar .button{height:var(--admin-control-compact-height);min-height:var(--admin-control-compact-height)}
.admin-body .admin-heading-actions:has([data-admin-drawer-open="user-create"]) > .admin-heading-meta{display:none!important}
.admin-body .admin-bulk-bar select,
.admin-body .inline-admin-form select{box-sizing:border-box;height:var(--admin-control-compact-height);min-height:var(--admin-control-compact-height);line-height:20px}
.admin-body .rich-editor-toolbar select{box-sizing:border-box;height:30px;min-height:30px;padding-top:0;padding-bottom:0;line-height:18px}
.admin-body .rich-editor-toolbar .rich-editor-button{box-sizing:border-box;width:30px;height:30px;min-height:30px}
.admin-body .file-picker-input{width:1px!important;height:1px!important}
.admin-body .upload-row input[type=file]{box-sizing:border-box;height:var(--admin-control-compact-height);min-height:var(--admin-control-compact-height);padding:5px 10px;border:1px solid #d4d4da;border-radius:8px;background:#fff;font-size:13px;line-height:20px}
@keyframes admin-drawer-in{from{transform:translateX(16px);opacity:.7}to{transform:translateX(0);opacity:1}}
@media (max-width:760px){
  .admin-body .admin-drawer-panel{width:100%;min-width:0}
  .admin-body .admin-drawer-head{padding:18px 16px 15px}
  .admin-body .admin-drawer-body{padding:16px}
}

/* 미디어 보관함: 시스템 그레이 캔버스와 흰색 표면을 사용하는 단정한 목록 */
.admin-body .media-page-heading{margin-bottom:18px}
.admin-body .media-page-heading h2{font-size:28px;line-height:34px;font-weight:700;letter-spacing:-.045em}
.admin-body .media-page-heading p{margin-top:6px;color:#6e6e73;font-size:14px;line-height:21px}
.admin-body .media-toolbar{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:14px;margin-bottom:22px;padding:12px 14px;border:1px solid #e5e5ea;border-radius:14px;background:rgba(255,255,255,.82);box-shadow:0 1px 2px rgba(0,0,0,.025)}
.admin-body .media-toolbar-count{display:flex;align-items:baseline;gap:5px;min-width:max-content;padding:0 4px;color:#6e6e73;font-size:13px;line-height:20px;white-space:nowrap}
.admin-body .media-toolbar-count strong{color:#1d1d1f;font-size:20px;font-weight:700;letter-spacing:-.035em}
.admin-body .media-filter-form{display:flex;align-items:center;gap:8px;min-width:0}
.admin-body .media-search{display:flex;align-items:center;flex:1;min-width:120px;max-width:420px;height:40px;overflow:hidden;border:1px solid #d2d2d7;border-radius:9px;background:#fff}
.admin-body .media-search input{box-sizing:border-box;width:100%;min-width:0;height:38px;border:0;padding:0 11px;color:#1d1d1f;background:transparent;font-size:13px;line-height:20px}
.admin-body .media-search input:focus{outline:0}
.admin-body .media-search input::placeholder{color:#8b8b91}
.admin-body .media-search .button{flex:0 0 auto;height:32px;min-height:32px;margin-right:4px;padding:0 11px;border-radius:7px;font-size:12px}
.admin-body .media-filter-control{display:block;flex:0 0 auto}
.admin-body .media-filter-control select{box-sizing:border-box;width:108px;height:40px;min-height:40px;padding:0 27px 0 10px;border:1px solid #d2d2d7;border-radius:9px;background:#fff;color:#3f3f43;font-size:12px;line-height:20px}
.admin-body .media-filter-reset{flex:0 0 auto;height:40px;min-height:40px;font-size:12px}
.admin-body .media-add-button{flex:0 0 auto;height:40px;min-height:40px;border-radius:9px;font-size:13px;font-weight:700}
.admin-body .media-library{gap:18px}
.admin-body .media-card{border:1px solid #e5e5ea;border-radius:14px;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.025);transition:border-color .16s ease,box-shadow .16s ease,transform .16s ease}
.admin-body .media-card:hover{border-color:#d2d2d7;box-shadow:0 6px 18px rgba(0,0,0,.055);transform:translateY(-1px)}
.admin-body .media-card-open{border-radius:13px 13px 0 0}
.admin-body .media-card-open .media-card-preview{overflow:hidden;border-radius:13px 13px 0 0;background:#f5f5f7}
.admin-body .media-card-body{gap:4px;padding:13px 14px 0}
.admin-body .media-card-body>strong{color:#1d1d1f;font-size:14px;font-weight:650;line-height:20px}
.admin-body .media-card-body>span{color:#6e6e73;font-size:12px;line-height:18px}
.admin-body .media-card>.row-actions{gap:7px;padding:12px 14px 14px}
.admin-body .media-card>.row-actions .button{height:36px;min-height:36px;border-radius:8px;font-size:12px}
.admin-body .media-empty-state{border-color:#d2d2d7;border-radius:14px;background:#fff}
.admin-body .media-detail-panel{width:40vw;min-width:40vw;max-width:calc(100vw - 20px);border-left:1px solid #e5e5ea;box-shadow:-18px 0 42px rgba(0,0,0,.12)}
.admin-body .media-detail-head{padding:24px 24px 20px;border-bottom-color:#e5e5ea}
.admin-body .media-detail-head h3{font-size:18px;line-height:24px;font-weight:700;letter-spacing:-.02em}
.admin-body .media-detail-content{padding:24px}
.admin-body .media-detail-preview{min-height:280px;margin-bottom:24px;border-color:#e5e5ea;border-radius:12px;background:#f5f5f7}
.admin-body .media-detail-preview img{max-height:min(56vh,640px)}
.admin-body .media-detail-meta{border-top-color:#e5e5ea}
.admin-body .media-detail-meta>div,.admin-body .media-detail-usage{border-bottom-color:#e5e5ea;border-top-color:#e5e5ea}
@media (max-width:900px){
  .admin-body .media-toolbar{grid-template-columns:1fr;align-items:stretch;gap:10px;padding:12px}
  .admin-body .media-toolbar-count{padding:0 2px}
  .admin-body .media-filter-form{flex-wrap:wrap}
  .admin-body .media-search{flex-basis:100%;max-width:none}
  .admin-body .media-filter-control{flex:1;min-width:0}
  .admin-body .media-filter-control select{width:100%}
  .admin-body .media-filter-reset{flex:0 0 auto}
  .admin-body .media-add-button{width:100%}
}
@media (max-width:760px){
  .admin-body .media-detail-panel{width:100%;min-width:0}
  .admin-body .media-detail-head{padding:18px 16px 15px}
  .admin-body .media-detail-content{padding:16px}
}

/* Board and member lists share the media list toolbar contract. */
.admin-body .admin-list-toolbar-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;min-width:max-content;flex-wrap:wrap}
.admin-body .admin-list-toolbar-actions .button{height:40px;min-height:40px;border-radius:9px;font-size:13px}
.admin-body .admin-members-toolbar .admin-filter-wide select{width:156px}
.admin-body .admin-members-toolbar .media-filter-control select[name="status"]{width:116px}
.admin-body .admin-members-toolbar .media-filter-control select[name="pageSize"]{width:102px}
.admin-body .admin-board-table{width:100%;min-width:760px;table-layout:fixed}
.admin-body .admin-board-table th:nth-child(1),.admin-body .admin-board-table td:nth-child(1){width:36%}
.admin-body .admin-board-table th:nth-child(2),.admin-body .admin-board-table td:nth-child(2){width:21%}
.admin-body .admin-board-table th:nth-child(3),.admin-body .admin-board-table td:nth-child(3){width:17%}
.admin-body .admin-board-table th:nth-child(4),.admin-body .admin-board-table td:nth-child(4){width:13%}
.admin-body .admin-board-table th:nth-child(5),.admin-body .admin-board-table td:nth-child(5){width:13%}
@media (max-width:900px){
  .admin-body .admin-list-toolbar-actions{width:100%;min-width:0;justify-content:flex-end}
  .admin-body .admin-list-toolbar-actions .media-add-button{width:auto}
  .admin-body .admin-members-toolbar .admin-filter-wide select{width:100%}
}
@media (max-width:760px){
  .admin-body .admin-list-toolbar-actions{justify-content:stretch}
  .admin-body .admin-list-toolbar-actions .button{flex:1}
  .admin-body .admin-board-table{min-width:0;table-layout:auto}
  .admin-body .admin-board-table th,.admin-body .admin-board-table td{white-space:normal}
}

/* JoripNote visual baseline: quiet surfaces, 8px rhythm and pale-blue states. */
.admin-body{
  --admin-bg:#fff;
  --admin-sidebar:#f7f7f5;
  --admin-ink:#191f28;
  --admin-muted:#6b7684;
  --admin-line:#e5e8eb;
  --admin-surface:#f7f8fa;
  --admin-accent:#3182f6;
  --admin-accent-soft:#eef5ff;
  --admin-radius:14px;
  background:var(--admin-bg)!important;
  color:var(--admin-ink);
  font-family:Inter,Pretendard,"Noto Sans KR",system-ui,-apple-system,sans-serif;
}
.admin-body .admin-shell{grid-template-columns:264px minmax(0,1fr);background:var(--admin-bg)}
.admin-body .admin-side{position:sticky;top:0;width:auto;height:100vh;min-height:100vh;padding:10px 9px;background:var(--admin-sidebar);border-right:1px solid #e8e7e2;box-shadow:none;color:var(--admin-ink)}
.admin-body .admin-side-head{align-items:center;min-height:42px;margin:0 0 12px;padding:0 2px 8px;border-bottom:1px solid #e8e7e2}
.admin-body .admin-brand{display:flex;align-items:center;min-height:32px;color:var(--admin-ink);font-size:15px;font-weight:750;letter-spacing:-.025em}
.admin-body .admin-side-head-actions{gap:6px}
.admin-body .admin-side-head .admin-site-link{width:32px;height:32px;padding:0;color:#8b95a1}
.admin-body .admin-external-icon{width:16px;height:16px}
.admin-body .admin-nav{display:grid;gap:1px;padding:4px 0}
.admin-body .admin-nav-group{min-width:0}
.admin-body .admin-nav-group.divider-before{margin-top:10px;padding-top:10px;border-top:1px solid #e8e7e2}
.admin-body .admin-nav-parent,.admin-body .admin-nav-parent.admin-nav-toggle{display:flex;align-items:center;gap:9px;width:100%;height:32px;min-height:32px;padding:0 9px;border:0;border-radius:6px;background:transparent;color:#5c5b56;font-size:13px;font-weight:600;letter-spacing:-.015em;line-height:20px;text-align:left}
.admin-body .admin-nav-parent:hover,.admin-body .admin-nav-parent:focus-visible{background:#efefec;color:var(--admin-ink);outline:none}
.admin-body .admin-nav-parent.is-active{background:var(--admin-accent-soft);color:#1b64da;font-weight:700}
.admin-body .admin-nav-icon{display:grid;place-items:center;width:18px;height:18px;flex:none;color:#7c8793}
.admin-body .admin-nav-parent.is-active .admin-nav-icon{color:#7c8793}
.admin-body .admin-nav-chevron-wrap{display:grid;place-items:center;width:16px;height:16px;margin-left:auto;color:#8b95a1}
.admin-body .admin-nav-chevron{width:14px;height:14px}
.admin-body .admin-nav-group.is-open>.admin-nav-parent .admin-nav-chevron{transform:rotate(180deg)}
.admin-body .admin-subnav{display:grid;gap:1px;margin:1px 0 7px 27px;padding-left:5px;border-left:1px solid #e0e2e5}
.admin-body .admin-subnav-link{display:flex;align-items:center;height:30px;min-height:30px;padding:0 9px;border-radius:5px;color:#6b7684;font-size:12px;font-weight:600;line-height:20px;white-space:nowrap}
.admin-body .admin-subnav-link:hover,.admin-body .admin-subnav-link:focus-visible{background:#efefec;color:var(--admin-ink);outline:none}
.admin-body .admin-subnav-link.is-active{background:var(--admin-accent-soft);color:#1b64da;font-weight:700}
.admin-body .admin-side-footer{gap:2px;padding-top:8px;border-top:1px solid #e8e7e2}
.admin-body .admin-side-logout{height:32px;padding:0 9px;border-radius:6px;color:#6b7684;font-size:12px}
.admin-body .admin-side-logout:hover,.admin-body .admin-side-logout:focus-visible{background:#efefec;color:var(--admin-ink);outline:none}
.admin-body .admin-main{box-sizing:border-box;width:100%;max-width:1132px;min-width:0;margin:0 auto;padding:40px 24px 96px;background:var(--admin-bg)}
.admin-body .admin-main:has(.media-library),.admin-body .admin-main:has(.admin-dashboard-grid){max-width:1440px}
.admin-body .admin-main:has(.admin-editor-form),.admin-body .admin-main:has(.editor-panel){max-width:1280px}
.admin-body .admin-page-heading,.admin-body .admin-editor-heading,.admin-body .admin-detail-heading{align-items:flex-end;gap:24px;margin-bottom:0}
.admin-body .admin-page-heading .eyebrow{margin:0 0 8px;color:#8b95a1;font-size:11px;font-weight:800;letter-spacing:.14em;line-height:14px}
.admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2,.admin-body .admin-detail-heading h2{margin:0;color:var(--admin-ink);font-size:34px!important;line-height:41px!important;font-weight:800!important;letter-spacing:-.05em}
.admin-body .admin-page-heading p,.admin-body .admin-editor-heading p,.admin-body .admin-detail-heading p{margin:9px 0 0;color:var(--admin-muted);font-size:14px!important;line-height:21px!important}
.admin-body .admin-list-toolbar{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:8px;margin:20px 0 6px;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none}
.admin-body .admin-list-toolbar .media-toolbar-count{padding:0 2px;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .admin-list-toolbar .media-toolbar-count strong{color:var(--admin-ink);font-size:20px;font-weight:750}
.admin-body .admin-list-toolbar .media-filter-form{display:flex;align-items:center;gap:8px;min-width:0}
.admin-body .admin-list-toolbar .media-search{height:38px;min-height:38px;border-color:var(--admin-line);border-radius:10px;background:#fff;box-shadow:none}
.admin-body .admin-list-toolbar .media-search input{height:36px;color:var(--admin-ink);font-size:13px}
.admin-body .admin-list-toolbar .media-search .button{height:30px;min-height:30px;margin-right:4px;border-radius:7px;font-size:12px}
.admin-body .admin-list-toolbar .media-filter-control select{height:38px;min-height:38px;border-color:var(--admin-line);border-radius:10px;color:#4e5968;background:#fff;font-size:13px}
.admin-body .admin-list-toolbar .media-filter-reset{height:38px;min-height:38px;border-color:var(--admin-line);border-radius:8px;color:#4e5968;font-size:12px}
.admin-body .admin-list-toolbar-actions{gap:8px}
.admin-body .admin-list-toolbar-actions .button{height:40px;min-height:40px;border-radius:8px;font-size:13px}
.admin-body .admin-list-toolbar .media-add-button{height:40px;min-height:40px;border-radius:8px;background:var(--admin-accent);border-color:var(--admin-accent);font-size:13px}
.admin-body .admin-list-toolbar .media-add-button:hover{background:#1b64da;border-color:#1b64da}
.admin-body .admin-list-panel{margin:0;padding:0!important;border:0;background:transparent;box-shadow:none}
.admin-body .admin-list-panel>.admin-table-wrap{margin-top:0;border:1px solid var(--admin-line);border-radius:14px;background:#fff;box-shadow:0 1px 2px rgba(25,31,40,.025);overflow-x:auto}
.admin-body .admin-list-panel>.admin-table-wrap .admin-table{min-width:0;width:100%}
.admin-body .admin-table th{padding:13px 14px;border-bottom:1px solid var(--admin-line);background:#fff;color:#8b95a1;font-size:11px!important;font-weight:700!important;line-height:18px!important;letter-spacing:0}
.admin-body .admin-table td{padding:14px;border-bottom:1px solid #f0f1f2;color:#4e5968;font-size:13px!important;line-height:20px!important}
.admin-body .admin-table tbody tr:hover{background:#fafaf8}
.admin-body .admin-table tbody tr:last-child td{border-bottom:0}
.admin-body .admin-table .table-title strong{color:var(--admin-ink);font-size:14px!important;line-height:20px!important;font-weight:700!important}
.admin-body .admin-table .table-title small{display:block;margin-top:3px;color:#667585;font-size:12px!important;line-height:18px!important}
.admin-body .admin-table .table-action{color:#1b64da;font-size:13px!important;font-weight:700!important}
.admin-body .button{height:40px;min-height:40px;border-radius:8px;background:var(--admin-accent);border-color:var(--admin-accent);font-size:13px;font-weight:700}
.admin-body .button:hover{background:#1b64da;border-color:#1b64da}
.admin-body .button.ghost,.admin-body .button.secondary{border-color:var(--admin-line);background:#fff;color:#4e5968}
.admin-body .button.ghost:hover,.admin-body .button.secondary:hover{border-color:#cbd3dc;background:#f7f8fa;color:var(--admin-ink)}
.admin-body .panel{border-color:var(--admin-line);border-radius:14px;background:#fff;box-shadow:0 1px 2px rgba(25,31,40,.025)}
.admin-body input,.admin-body select,.admin-body textarea{font-family:inherit}
.admin-body .field input,.admin-body .field select,.admin-body .field textarea{border-color:var(--admin-line);border-radius:10px;background:#fff;color:var(--admin-ink)}
.admin-body .field input,.admin-body .field select{height:46px;min-height:46px}
.admin-body .field textarea{min-height:120px}
.admin-body .field input:focus,.admin-body .field select:focus,.admin-body .field textarea:focus{border-color:#8ab8f7;box-shadow:0 0 0 3px rgba(49,130,246,.1);outline:0}
@media (max-width:900px){
  .admin-body .admin-main{max-width:none;padding:32px 20px 80px}
  .admin-body .admin-list-toolbar{grid-template-columns:1fr;align-items:stretch;gap:10px}
  .admin-body .admin-list-toolbar .media-filter-form{flex-wrap:wrap}
  .admin-body .admin-list-toolbar .media-search{flex-basis:100%;max-width:none}
  .admin-body .admin-list-toolbar-actions{width:100%;min-width:0;justify-content:flex-end}
}
@media (max-width:760px){
  .admin-body .admin-shell{display:block}
  .admin-body .admin-side{position:fixed;z-index:20;inset:0 auto 0 0;width:264px;transform:translateX(-100%);transition:transform .2s ease}
  .admin-body .admin-side.is-open,.admin-body .admin-side.open{transform:none}
  .admin-body .admin-main{padding:58px 14px 72px}
  .admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2,.admin-body .admin-detail-heading h2{font-size:28px!important;line-height:34px!important}
  .admin-body .admin-page-heading p,.admin-body .admin-editor-heading p,.admin-body .admin-detail-heading p{font-size:13px!important;line-height:20px!important}
  .admin-body .admin-list-toolbar-actions{justify-content:stretch}
  .admin-body .admin-list-toolbar-actions .button{flex:1}
  .admin-body .admin-list-panel>.admin-table-wrap{border-radius:12px}
}

/* Final JoripCMS rhythm: one frame, one control height, and generous list spacing. */
.admin-body .admin-shell{grid-template-columns:260px minmax(0,1fr)}
.admin-body .admin-content-frame{box-sizing:border-box;width:min(1040px,100%);min-width:0;margin:0 auto}
.admin-body .admin-main{max-width:none;margin:0;padding:40px 24px 112px}
.admin-body .admin-main:has(.media-library){max-width:none}
.admin-body .admin-main:has(.media-library) .admin-content-frame{width:min(1440px,100%)}
.admin-body .admin-page-heading{padding-bottom:26px;border-bottom:1px solid var(--admin-line)}
.admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2,.admin-body .admin-detail-heading h2{font-size:36px!important;line-height:42px!important}
.admin-body .admin-page-heading p,.admin-body .admin-editor-heading p,.admin-body .admin-detail-heading p{margin-top:10px}
.admin-body .admin-list-toolbar,.admin-body .media-toolbar{margin-top:28px;margin-bottom:24px}
.admin-body .admin-list-toolbar .media-search,.admin-body .admin-list-toolbar .media-filter-control select,.admin-body .admin-list-toolbar .media-filter-reset{height:36px;min-height:36px}
.admin-body .admin-list-toolbar .media-search input{height:34px}
.admin-body .admin-list-toolbar .media-search .button,.admin-body .admin-list-toolbar-actions .button{height:36px;min-height:36px}
.admin-body .media-toolbar .media-search,.admin-body .media-toolbar .media-filter-control select,.admin-body .media-toolbar .media-filter-reset{height:36px;min-height:36px}
.admin-body .media-toolbar .media-search input{height:34px}
.admin-body .media-toolbar .media-search .button,.admin-body .media-toolbar .media-add-button{height:36px;min-height:36px}
.admin-body .admin-list-panel>.admin-table-wrap{margin-top:0}
.admin-body .panel:not(.admin-list-panel){padding:24px}
.admin-body .field{margin-bottom:24px}
.admin-body .field-grid{row-gap:24px}
.admin-body .admin-drawer-panel{width:40vw;min-width:40vw}
.admin-body .admin-drawer-body{padding:24px}
@media (max-width:900px){
  .admin-body .admin-main{padding:40px 20px 96px}
  .admin-body .admin-content-frame{width:100%}
}
@media (max-width:760px){
  .admin-body .admin-main{padding:58px 16px 80px}
  .admin-body .admin-page-heading{padding-bottom:22px}
  .admin-body .admin-page-heading h2,.admin-body .admin-editor-heading h2,.admin-body .admin-detail-heading h2{font-size:30px!important;line-height:36px!important}
  .admin-body .admin-drawer-panel{width:100%;min-width:0}
  .admin-body .admin-drawer-body{padding:20px 16px}
}

/* Search controls use one quiet capsule and a compact SVG action button. */
.admin-body .admin-search,
.admin-body .media-search{
  box-sizing:border-box;
  display:flex;
  align-items:center;
  height:40px;
  min-height:40px;
  overflow:hidden;
  border:1px solid #dfe3e8;
  border-radius:10px;
  background:#fff;
  box-shadow:0 1px 2px rgba(25,31,40,.02);
  transition:border-color .16s ease,box-shadow .16s ease;
}
.admin-body .admin-search:focus-within,
.admin-body .media-search:focus-within{
  border-color:#8ab8f7;
  box-shadow:0 0 0 3px rgba(49,130,246,.1);
}
.admin-body .admin-search input,
.admin-body .media-search input{
  box-sizing:border-box;
  flex:1;
  width:100%;
  min-width:0;
  height:38px;
  border:0!important;
  outline:0!important;
  padding:0 12px;
  background:transparent;
  box-shadow:none!important;
  color:var(--admin-ink);
  font-size:13px;
}
.admin-body .admin-search input::placeholder,
.admin-body .media-search input::placeholder{color:#9aa3ad}
.admin-body .admin-search input::-webkit-search-cancel-button,
.admin-body .media-search input::-webkit-search-cancel-button{appearance:none}
.admin-body .admin-search .button,
.admin-body .media-search .button,
.admin-body .media-library-dialog-toolbar .button{
  position:relative;
  display:grid;
  flex:0 0 36px;
  place-items:center;
  width:36px;
  height:36px;
  min-height:36px;
  margin:0 2px 0 0;
  padding:0;
  border-radius:8px;
  font-size:0;
  line-height:0;
}
.admin-body .admin-search .button::before,
.admin-body .media-search .button::before,
.admin-body .media-library-dialog-toolbar .button::before{
  content:"";
  width:16px;
  height:16px;
  background:currentColor;
  -webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Ccircle cx='11' cy='11' r='6.5' fill='none' stroke='black' stroke-width='2'/%3E%3Cpath d='m16 16 5 5' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E") center/contain no-repeat;
  mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Ccircle cx='11' cy='11' r='6.5' fill='none' stroke='black' stroke-width='2'/%3E%3Cpath d='m16 16 5 5' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E") center/contain no-repeat;
}
.admin-body .media-toolbar .media-search,
.admin-body .admin-list-toolbar .media-search{height:40px;min-height:40px}
.admin-body .media-toolbar .media-search input,
.admin-body .admin-list-toolbar .media-search input{height:38px}
.admin-body .media-toolbar .media-search .button,
.admin-body .admin-list-toolbar .media-search .button,
.admin-body .admin-toolbar .admin-search .button{font-size:0!important;line-height:0!important}
@media (max-width:760px){
  .admin-body .admin-search,
  .admin-body .media-search{width:100%;max-width:none}
}

/* Sidebar follows the JoripNote navigation rhythm: a quiet surface, a 64px
   workspace header, and 36px navigation rows with no decorative bars. */
.admin-body .admin-side{
  box-sizing:border-box;
  display:flex;
  flex-direction:column;
  width:auto;
  min-width:0;
  height:100vh;
  min-height:100vh;
  padding:0 10px;
  background:#f7f8fa;
  border-right:0;
  box-shadow:none;
  color:#191f28;
  font-family:"SUIT Variable",SUIT,Inter,Pretendard,"Noto Sans KR",system-ui,-apple-system,sans-serif;
}
.admin-body .admin-side-head{
  box-sizing:border-box;
  display:flex;
  align-items:center;
  flex:0 0 64px;
  height:64px;
  min-height:64px;
  margin:0;
  padding:0 8px;
  border-bottom:0;
}
.admin-body .admin-brand{
  display:flex;
  align-items:center;
  min-width:0;
  min-height:36px;
  color:#191f28;
  font-size:16px;
  font-weight:750;
  line-height:22px;
  letter-spacing:-.025em;
}
.admin-body .admin-side-head-actions{
  display:flex;
  align-items:center;
  gap:4px;
  margin-left:auto;
}
.admin-body .admin-side-head .admin-site-link{
  display:grid;
  place-items:center;
  width:30px;
  height:30px;
  min-width:30px;
  padding:0;
  border:0;
  border-radius:8px;
  color:#8b95a1;
  background:transparent;
}
.admin-body .admin-side-head .admin-site-link:hover,
.admin-body .admin-side-head .admin-site-link:focus-visible{
  background:#eef0f2;
  color:#6b7684;
}
.admin-body .admin-external-icon{width:16px;height:16px}
.admin-body .admin-nav{
  display:flex;
  flex:1 1 auto;
  flex-direction:column;
  min-height:0;
  gap:2px;
  padding:12px 0 16px;
  overflow-y:auto;
  scrollbar-width:none;
}
.admin-body .admin-nav::-webkit-scrollbar{display:none}
.admin-body .admin-nav-group{
  display:grid;
  gap:2px;
  min-width:0;
  margin:0;
}
.admin-body .admin-nav-group.divider-before{
  margin-top:12px;
  padding-top:12px;
  border-top:0;
}
.admin-body .admin-nav-parent,
.admin-body .admin-nav-parent.admin-nav-toggle{
  box-sizing:border-box;
  display:flex;
  align-items:center;
  gap:8px;
  width:100%;
  height:36px;
  min-height:36px;
  padding:0 10px;
  border:0;
  border-radius:8px;
  background:transparent;
  color:#4e5968;
  font-family:inherit;
  font-size:14px!important;
  font-weight:600;
  line-height:20px;
  letter-spacing:-.018em;
  text-align:left;
}
.admin-body .admin-nav-parent:hover,
.admin-body .admin-nav-parent:focus-visible{
  background:#eef0f2;
  color:#191f28;
  outline:none;
}
.admin-body .admin-nav-parent.is-active,
.admin-body .admin-nav-parent.admin-nav-toggle.is-active{
  background:#eef5ff!important;
  color:#1b64da!important;
  font-weight:700!important;
}
.admin-body .admin-nav-icon{
  display:grid;
  place-items:center;
  width:20px;
  height:20px;
  flex:0 0 20px;
  color:#8b95a1!important;
}
.admin-body .admin-nav-parent.is-active .admin-nav-icon,
.admin-body .admin-nav-parent.admin-nav-toggle.is-active .admin-nav-icon{
  color:#8b95a1!important;
}
.admin-body .admin-nav-chevron-wrap{
  display:grid;
  place-items:center;
  width:30px;
  height:30px;
  margin-left:auto;
  color:#8b95a1!important;
}
.admin-body .admin-nav-chevron{
  width:16px;
  height:16px;
}
.admin-body .admin-nav-group.is-open>.admin-nav-parent .admin-nav-chevron{transform:rotate(180deg)}
.admin-body .admin-subnav{
  display:grid;
  gap:2px;
  margin:3px 0 8px 28px;
  padding-left:8px;
  border-left:1px solid #e4e7eb;
}
.admin-body .admin-nav-group:not(.is-open) .admin-subnav{display:none}
.admin-body .admin-subnav-link{
  box-sizing:border-box;
  display:flex;
  align-items:center;
  height:36px;
  min-height:36px;
  padding:0 10px;
  border-radius:8px;
  color:#6b7684;
  font-family:inherit;
  font-size:14px!important;
  font-weight:600!important;
  line-height:20px;
  letter-spacing:-.018em;
  white-space:nowrap;
}
.admin-body .admin-subnav-link:hover,
.admin-body .admin-subnav-link:focus-visible{
  background:#eef0f2;
  color:#191f28;
  outline:none;
}
.admin-body .admin-subnav-link.is-active{
  background:#eef5ff!important;
  color:#1b64da!important;
  font-weight:700!important;
}
.admin-body .admin-side-footer{
  box-sizing:border-box;
  display:grid;
  flex:0 0 auto;
  gap:2px;
  margin:0 -10px;
  padding:12px 19px 16px;
  border-top:1px solid #eef0f2;
  background:#fff;
}
.admin-body .admin-side-logout{
  box-sizing:border-box;
  width:100%;
  height:36px;
  min-height:36px;
  padding:0 10px;
  border:0;
  border-radius:8px;
  background:transparent;
  color:#6b7684;
  font-family:inherit;
  font-size:14px!important;
  font-weight:600!important;
  line-height:20px;
  text-align:left;
}
.admin-body .admin-side-logout:hover,
.admin-body .admin-side-logout:focus-visible{
  background:#eef0f2;
  color:#191f28;
  outline:none;
}
@media (max-width:760px){
  .admin-body .admin-side{
    width:min(286px,86vw);
    min-width:0;
    padding:0 10px;
  }
  .admin-body .admin-side-head{flex-basis:64px;height:64px;min-height:64px}
  .admin-body .admin-side-footer{margin:0 -10px;padding-left:19px;padding-right:19px}
}

/* Shared list controls: every page uses the same 40px alignment grid. The
   search action stays 36px inside its 40px search capsule by design. */
.admin-body .admin-list-toolbar,
.admin-body .media-toolbar{
  align-items:center;
}
.admin-body .admin-list-toolbar .media-filter-form,
.admin-body .media-toolbar .media-filter-form{
  display:flex;
  align-items:center;
  min-height:40px;
}
.admin-body .admin-list-toolbar .media-filter-control,
.admin-body .media-toolbar .media-filter-control{
  display:flex;
  align-items:center;
  height:40px;
  min-height:40px;
}
.admin-body .admin-list-toolbar .media-search,
.admin-body .media-toolbar .media-search,
.admin-body .admin-search{
  height:40px!important;
  min-height:40px!important;
  box-sizing:border-box;
}
.admin-body .admin-list-toolbar .media-search input,
.admin-body .media-toolbar .media-search input,
.admin-body .admin-search input{
  height:38px!important;
  min-height:38px;
  box-sizing:border-box;
}
.admin-body .admin-list-toolbar .media-filter-control select,
.admin-body .media-toolbar .media-filter-control select,
.admin-body .admin-toolbar>select{
  height:40px!important;
  min-height:40px!important;
  box-sizing:border-box;
  line-height:20px;
  vertical-align:middle;
}
.admin-body .admin-list-toolbar .media-filter-reset,
.admin-body .media-toolbar .media-filter-reset,
.admin-body .media-toolbar .media-add-button,
.admin-body .admin-list-toolbar-actions .button,
.admin-body .admin-toolbar>.button{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  box-sizing:border-box;
  height:40px!important;
  min-height:40px!important;
  line-height:20px;
}
.admin-body .admin-list-toolbar .media-search .button,
.admin-body .media-toolbar .media-search .button,
.admin-body .admin-toolbar .admin-search .button{
  display:grid;
  align-items:center;
  justify-content:center;
  width:36px;
  height:36px!important;
  min-height:36px!important;
  align-self:center;
}
.admin-body .admin-toolbar{
  display:flex;
  align-items:center;
  flex-wrap:wrap;
  gap:8px;
  margin-bottom:24px;
}
.admin-body .admin-toolbar .admin-search{
  flex:1 1 420px;
  max-width:680px;
}
@media (max-width:900px){
  .admin-body .admin-list-toolbar,
  .admin-body .media-toolbar{
    align-items:stretch;
  }
  .admin-body .admin-list-toolbar .media-filter-form,
  .admin-body .media-toolbar .media-filter-form{
    align-items:stretch;
  }
  .admin-body .admin-toolbar{flex-wrap:wrap}
}
@media (max-width:760px){
  .admin-body .admin-toolbar{align-items:stretch}
  .admin-body .admin-toolbar .admin-search{
    flex:1 1 100%;
    max-width:none;
  }
  .admin-body .admin-toolbar>select{flex:1 1 0}
.admin-body .admin-toolbar>.button{flex:0 0 auto}
}

/* Keep the search glyph mathematically centered in every search action. */
.admin-body .admin-search .button,
.admin-body .media-search .button,
.admin-body .media-library-dialog-toolbar .button{position:relative}
.admin-body .admin-search .button::before,
.admin-body .media-search .button::before,
.admin-body .media-library-dialog-toolbar .button::before{
  position:absolute;
  top:50%;
  left:50%;
  margin:0;
  transform:translate(-50%,-50%);
}

/* List pages share the same wide working frame; editor and settings screens
   keep their narrower reading width. */
.admin-body .admin-main:has(.admin-list-panel) .admin-content-frame,
.admin-body .admin-main:has(.admin-list-toolbar) .admin-content-frame,
.admin-body .admin-main:has(.media-toolbar) .admin-content-frame,
.admin-body .admin-main:has(.admin-settings-page) .admin-content-frame,
.admin-body .admin-main:has(.admin-modules-page) .admin-content-frame{width:min(1400px,100%)}
.admin-body .admin-toggle-list{display:grid;gap:14px}
.admin-body .admin-toggle-list .admin-toggle{width:100%;justify-content:flex-start}

/* Settings keep a readable working width so labels, help text, and save actions
   stay in one visual group on wide screens. */
.admin-body .admin-settings-page .admin-settings-tabs{
  max-width:760px;
  margin:28px 0 24px;
  padding:0 0 8px;
  gap:8px;
  border-bottom:1px solid var(--admin-line);
}
.admin-body .admin-settings-page .admin-settings-tab{
  min-height:40px;
  padding:0 14px;
  border-radius:10px;
  color:#687586;
  font-size:13px;
  font-weight:650;
}
.admin-body .admin-settings-page .admin-settings-tab:hover{background:#f4f8fd;color:#1769d2}
.admin-body .admin-settings-page .admin-settings-tab.is-active{background:var(--admin-accent-soft);color:#1769d2;font-weight:750}
.admin-body .admin-settings-page .settings-panel{
  width:100%;
  max-width:760px!important;
  padding:24px!important;
  border:1px solid var(--admin-line);
  border-radius:16px;
  background:#fff;
  box-shadow:0 1px 2px rgba(25,31,40,.025);
}
.admin-body .admin-settings-page .settings-section-heading{
  margin:0 0 20px;
  padding:0 0 16px;
  border-bottom:1px solid var(--admin-line);
}
.admin-body .admin-settings-page .settings-section-heading .eyebrow{margin:0 0 6px;color:#7d8996;font-size:11px;line-height:14px;letter-spacing:.14em}
.admin-body .admin-settings-page .settings-section-heading h3{margin:0;color:var(--admin-ink);font-size:20px;line-height:28px;font-weight:750;letter-spacing:-.025em}
.admin-body .admin-settings-page .settings-section-heading p.muted{margin:7px 0 0;color:var(--admin-muted);font-size:13px;line-height:20px}
.admin-body .admin-settings-page .settings-section{
  margin:0;
  padding:0 0 32px;
  border-bottom:1px solid var(--admin-line);
}
.admin-body .admin-settings-page .settings-section+.settings-section{padding-top:32px}
.admin-body .admin-settings-page .settings-section:last-of-type{padding-bottom:0;border-bottom:0}
.admin-body .admin-settings-page .settings-section-heading h3{font-size:18px;line-height:25px}
.admin-body .admin-settings-page .settings-section-heading p:not(.eyebrow):not(.muted){margin:0}
.admin-body .admin-settings-page .settings-panel form{width:100%;max-width:680px;min-width:0}
.admin-body .admin-settings-page .settings-panel .form-actions{
  margin-top:24px;
  padding-top:20px;
  border-top:1px solid var(--admin-line);
}
.admin-body .admin-settings-page .admin-toggle-list{gap:12px}
.admin-body .admin-settings-page .admin-toggle-list .admin-toggle{
  display:flex;
  align-items:center;
  justify-content:flex-start;
  min-height:64px;
  padding:0 18px;
  border:1px solid var(--admin-line);
  border-radius:12px;
  background:#fff;
}
.admin-body .admin-settings-page .admin-toggle-list .admin-toggle:hover{border-color:#c7d9ee;background:#fbfdff}
.admin-body .admin-settings-page .admin-toggle-list .admin-toggle-label{order:1;margin-right:auto;color:var(--admin-ink);font-size:14px;font-weight:650;line-height:20px}
.admin-body .admin-settings-page .admin-toggle-list .admin-toggle-track{order:2;margin-left:auto}

.admin-body .admin-modules-page .module-config-panel{
  width:100%;
  max-width:none!important;
  margin-top:28px;
  padding:0!important;
  border:0!important;
  border-radius:0!important;
  background:transparent!important;
  box-shadow:none!important;
}
.admin-body .admin-modules-page .module-config-panel .module-grid{display:grid;gap:8px}
.admin-body .admin-modules-page .module-config-panel .module-card{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:16px;min-height:64px;padding:12px 16px;border-radius:12px}
.admin-body .admin-modules-page .module-toggle-label{display:flex;align-items:center;min-width:0;gap:12px}
.admin-body .admin-modules-page .module-toggle-copy{display:grid;min-width:0;gap:2px}
.admin-body .admin-modules-page .module-toggle-copy strong{color:var(--admin-ink);font-size:14px;line-height:20px}
.admin-body .admin-modules-page .module-toggle-copy small{min-width:0;overflow:hidden;color:var(--admin-muted);font-size:12px;line-height:18px;text-overflow:ellipsis;white-space:nowrap}
.admin-body .admin-modules-page .module-toggle-control{display:flex;align-items:center;flex:0 0 auto;gap:7px}
.admin-body .admin-modules-page .module-state{padding:3px 7px;font-size:11px;line-height:16px;white-space:nowrap}
.admin-body .admin-modules-page .module-row-action{min-width:60px;text-align:right}
.admin-body .admin-modules-page .module-config-panel .form-actions{margin-top:36px;padding-top:28px;border-top:1px solid var(--admin-line)}
@media (max-width:760px){
  .admin-body .admin-settings-page .admin-settings-tabs{max-width:none;margin:22px -4px 20px;padding:0 4px 8px}
  .admin-body .admin-settings-page .settings-panel{max-width:none!important;padding:20px!important;border-radius:14px}
  .admin-body .admin-settings-page .settings-panel form{max-width:none}
  .admin-body .admin-settings-page .settings-section-heading{margin-bottom:22px;padding-bottom:18px}
  .admin-body .admin-settings-page .settings-section{padding-bottom:24px}
  .admin-body .admin-settings-page .settings-section+.settings-section{padding-top:24px}
  .admin-body .admin-modules-page .module-config-panel{margin-top:22px}
}

/* 관리자 작업 흐름: 상태를 먼저 읽고, 필요한 다음 행동으로 이어지도록 정렬한다. */
.admin-body .admin-page-heading,.admin-body .admin-editor-heading,.admin-body .admin-detail-heading{display:flex;justify-content:space-between;align-items:flex-end;min-width:0;gap:18px}
.admin-body .admin-welcome{display:flex;justify-content:space-between;align-items:center;gap:24px}
.admin-body .admin-welcome-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.admin-body .stats,.admin-body .dashboard-status-stats{display:grid}
.admin-body .admin-dashboard-grid{display:grid;align-items:start}
.admin-body .content-metrics{display:grid}
.admin-body .panel-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}
.admin-body .filter-chips{display:flex;align-items:center;gap:7px;overflow-x:auto}
.admin-body .admin-toolbar{display:flex;align-items:center;gap:9px}
.admin-body .admin-search{display:flex;align-items:center;flex:1;min-width:0}
.admin-body .inquiry-detail{display:grid;grid-template-columns:minmax(0,1fr) 390px;gap:20px;align-items:start}
.admin-body .status-flow{display:flex}
.admin-body .status-step{display:flex;align-items:center;flex:1;min-width:0}
.admin-body .admin-main:has(.admin-dashboard-grid),.admin-body .admin-main:has(.admin-board-table),.admin-body .admin-main:has(.admin-inquiry-table),.admin-body .admin-main:has(.media-library){max-width:none}
.admin-body .admin-main:has(.admin-dashboard-grid) .admin-content-frame,.admin-body .admin-main:has(.admin-board-table) .admin-content-frame,.admin-body .admin-main:has(.admin-inquiry-table) .admin-content-frame,.admin-body .admin-main:has(.media-library) .admin-content-frame{width:100%;max-width:none}
.admin-body .admin-main:has(.admin-editor-form) .admin-content-frame,
.admin-body .admin-main:has(.inquiry-detail) .admin-content-frame{width:min(1120px,100%)}
.admin-body .admin-dashboard-grid{align-items:start}
.admin-body .dashboard-priority{margin:26px 0 20px}
.admin-body .dashboard-section-heading{display:flex;align-items:end;justify-content:space-between;gap:16px;margin-bottom:12px}
.admin-body .dashboard-section-heading h2{margin:0;color:var(--admin-ink);font-size:20px;line-height:28px;letter-spacing:-.025em}
.admin-body .admin-welcome .eyebrow,.admin-body .dashboard-section-heading .eyebrow,.admin-body .panel-heading .eyebrow,.admin-body .media-detail-head .eyebrow{display:block;margin:0 0 4px;color:#7d8996;font-size:11px;font-weight:800;line-height:14px;letter-spacing:.03em}
.admin-body .dashboard-status-stats{grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0}
.admin-body .dashboard-status-stats .stat{display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:5px;min-width:0;padding:18px 20px}
.admin-body .dashboard-status-stats .stat-label{min-width:0;color:#4e5968;font-size:13px;line-height:19px;overflow-wrap:anywhere}
.admin-body .dashboard-status-stats .stat strong{margin:4px 0 0;color:var(--admin-ink);font-size:30px;line-height:34px}
.admin-body .dashboard-status-stats .stat small{min-height:19px;color:#7d8996;font-size:12px;line-height:18px;overflow-wrap:anywhere}
.admin-body .dashboard-status-stats .stat-action{margin-top:4px;color:#1b64da;font-size:12px;font-weight:750;line-height:18px}
.admin-body .dashboard-recent-panel,.admin-body .dashboard-content-panel{min-width:0}
.admin-body .dashboard-recent-panel .admin-table-wrap{overflow-x:hidden}
.admin-body .dashboard-recent-panel .admin-table{width:100%;min-width:0;table-layout:fixed}
.admin-body .dashboard-recent-panel .admin-inquiry-table th:nth-child(2),.admin-body .dashboard-recent-panel .admin-inquiry-table td:nth-child(2){width:96px;white-space:nowrap}
.admin-body .dashboard-recent-panel .admin-inquiry-table th:nth-child(3),.admin-body .dashboard-recent-panel .admin-inquiry-table td:nth-child(3){width:100px;white-space:nowrap}
.admin-body .dashboard-recent-panel .admin-inquiry-table th:nth-child(4),.admin-body .dashboard-recent-panel .admin-inquiry-table td:nth-child(4){width:140px;white-space:nowrap}
.admin-body .dashboard-recent-panel .admin-inquiry-table th:nth-child(5),.admin-body .dashboard-recent-panel .admin-inquiry-table td:nth-child(5){width:52px;white-space:nowrap}
.admin-body .dashboard-content-panel .content-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
.admin-body .dashboard-content-panel .content-metrics .content-metric{display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:3px;min-width:0;min-height:104px;padding:14px;border:1px solid #e6edf5;border-radius:12px;background:#fbfdff}
.admin-body .dashboard-content-panel .content-metrics .content-metric:hover{border-color:#a8cdf0;background:#f3f9ff}
.admin-body .dashboard-content-panel .content-metric-name{grid-column:1/-1;min-width:0;overflow:hidden;color:#3f5369;font-size:13px;font-weight:800;line-height:19px;text-overflow:ellipsis;white-space:nowrap}
.admin-body .dashboard-content-panel .content-metric-total,.admin-body .dashboard-content-panel .content-metric-published{display:flex;align-items:baseline;justify-content:space-between;min-width:0;gap:8px;color:#7d8996;font-size:11px;line-height:18px;white-space:nowrap}
.admin-body .dashboard-content-panel .content-metric-total strong{color:#0b63ce;font-size:24px;line-height:28px}
.admin-body .dashboard-content-panel .content-metric-published b{color:#536b84;font-size:14px;line-height:20px}
.admin-body .admin-empty{min-height:112px}
@media (min-width:1360px){.admin-body .media-library{grid-template-columns:repeat(5,minmax(0,1fr));gap:14px}}

/* 목록은 좁은 표를 압축하지 않고, 모바일에서 의미 단위 카드로 읽는다. */
@media (max-width:760px){
  .admin-body .admin-page-heading,.admin-body .admin-editor-heading,.admin-body .admin-detail-heading{align-items:flex-start;flex-direction:column;gap:12px}
  .admin-body .admin-welcome{align-items:flex-start;flex-direction:column}
  .admin-body .admin-toolbar{align-items:stretch;flex-wrap:wrap}
  .admin-body .admin-search{flex-basis:100%;max-width:none}
  .admin-body .admin-dashboard-grid{grid-template-columns:1fr}
  .admin-body .admin-main:has(.admin-dashboard-grid) .admin-content-frame,.admin-body .admin-main:has(.admin-board-table) .admin-content-frame,.admin-body .admin-main:has(.admin-inquiry-table) .admin-content-frame,.admin-body .admin-main:has(.media-library) .admin-content-frame{width:100%}
  .admin-body .inquiry-detail{display:block}
  .admin-body .dashboard-status-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .admin-body .dashboard-status-stats .stat{padding:15px}
  .admin-body .dashboard-status-stats .stat strong{font-size:25px;line-height:29px}
  .admin-body .dashboard-section-heading{align-items:flex-start;flex-direction:column;gap:7px}
  .admin-body .dashboard-content-panel .content-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
  .admin-body .admin-empty{min-height:96px;padding:22px 16px}
  .admin-body .admin-board-table{display:block;min-width:0!important;table-layout:auto!important}
  .admin-body .admin-board-table tbody{display:block;width:100%}
  .admin-body .admin-board-table tr{display:grid!important;grid-template-columns:minmax(0,1fr) auto;gap:0 12px;margin-bottom:10px;padding:11px 12px}
  .admin-body .admin-board-table td,.admin-body .admin-board-table td:nth-child(n){display:flex;align-items:center;justify-content:flex-start;gap:7px;width:auto!important;padding:4px 0;border:0;white-space:normal!important;word-break:keep-all;overflow-wrap:anywhere;text-align:left}
  .admin-body .admin-board-table td[data-label="게시판"]{grid-column:1/-1;display:block;width:auto!important;padding:0 0 8px;text-align:left}
  .admin-body .admin-board-table td[data-label="게시판"]:before{display:none}
  .admin-body .admin-board-table td[data-label="게시판"] .table-title{max-width:none}
  .admin-body .admin-board-table td[data-label="게시판"] .table-title small{display:block;overflow:visible;white-space:normal;word-break:keep-all;overflow-wrap:anywhere}
  .admin-body .admin-board-table td[data-label="게시판"] .board-slug,.admin-body .admin-board-table td[data-label="게시판"] .board-slug-separator{display:none}
  .admin-body .admin-board-table td[data-label="게시물"]{grid-column:1;grid-row:2}
  .admin-body .admin-board-table td[data-label="작성 권한"]{grid-column:1;grid-row:3}
  .admin-body .admin-board-table td[data-label="상태"]{grid-column:2;grid-row:2 / span 2;justify-content:flex-end;align-self:center}
  .admin-body .admin-board-table td[data-label="동작"]{grid-column:2;grid-row:4;justify-content:flex-end;align-self:end}
  .admin-body .admin-board-table td:before{flex:0 0 auto;color:#858b93;font-size:11px;line-height:18px;white-space:nowrap}
  .admin-body .admin-board-posts-table tr{display:block!important;padding:10px 12px}
  .admin-body .admin-board-posts-table td{min-height:0!important;padding:4px 0!important}
  .admin-body .admin-board-posts-table td[data-label="선택"]{display:flex!important;justify-content:flex-start;width:auto!important;padding:0 0 5px!important}
  .admin-body .admin-board-posts-table td[data-label="게시물"]{display:block!important;width:100%!important;padding:4px 0 9px!important;text-align:left!important}
  .admin-body .admin-board-posts-table td[data-label="게시물"]:before{display:none}
  .admin-body .admin-board-posts-table td[data-label="게시물"] .table-title{display:grid;width:100%;max-width:none;gap:3px}
  .admin-body .admin-board-posts-table td[data-label="분류"]:empty{display:none!important}
  .admin-body .admin-board-posts-table td[data-label="게시판"],.admin-body .admin-board-posts-table td[data-label="분류"],.admin-body .admin-board-posts-table td[data-label="상태"],.admin-body .admin-board-posts-table td[data-label="수정일"]{display:flex;justify-content:flex-start;width:auto!important;gap:7px;text-align:left}
  .admin-body .admin-inquiry-table tr{display:flex!important;flex-wrap:wrap;align-items:center;gap:0 12px;padding:13px}
  .admin-body .admin-inquiry-table td{display:flex;align-items:center;justify-content:flex-start;width:auto!important;padding:5px 0;border:0;text-align:left}
  .admin-body .admin-inquiry-table td:before{display:none}
  .admin-body .admin-inquiry-table td[data-label="문의"]{display:block;flex:1 0 100%;padding:0 0 8px}
  .admin-body .admin-inquiry-table td[data-label="문의"]:before{display:none}
  .admin-body .admin-inquiry-table td[data-label="동작"]{margin-left:auto}
  .admin-body .admin-inquiry-table .table-title{max-width:none}
}

/* 문의 단계는 번호·현재 상태·다음 행동을 각각 읽을 수 있게 유지한다. */
.admin-body .status-flow{min-width:0}
.admin-body .status-step{min-width:0}
.admin-body .status-step b{font-weight:800;white-space:normal}
.admin-body .inquiry-reply-empty{margin:0 0 8px;color:#7d8996;font-size:13px;line-height:20px}
.admin-body .inquiry-reply-panel .reply-new .field,
.admin-body .inquiry-reply-panel .reply-editor .field,
.admin-body .inquiry-process-panel .field{width:100%;min-width:0}
.admin-body .inquiry-reply-panel .reply-new textarea,
.admin-body .inquiry-reply-panel .reply-editor textarea{width:100%;min-width:0;min-height:220px;resize:vertical}
.admin-body .inquiry-process-panel form+form{margin-top:20px;padding-top:20px;border-top:1px solid var(--admin-line,#e3e8ee)}
.admin-body .inquiry-process-panel form+form textarea{width:100%;min-width:0;min-height:170px;resize:vertical}
.admin-body .admin-inquiry-table .table-title{gap:4px;max-width:none}
.admin-body .admin-inquiry-table .code-small{display:block;color:#687586;font-size:12px;line-height:18px}
.admin-body .admin-inquiry-table .table-title strong{display:block;overflow-wrap:anywhere;white-space:normal}
.admin-body .admin-members-table .table-title{gap:3px;max-width:360px}
.admin-body .admin-members-table .table-title small{display:block;max-width:100%;overflow-wrap:anywhere;white-space:normal}
@media (max-width:760px){
  .admin-body .status-flow{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;overflow:visible;padding:10px}
  .admin-body .status-step{display:grid;grid-template-columns:28px minmax(0,1fr);min-width:0;align-items:center;gap:6px;font-size:11px;line-height:15px}
  .admin-body .status-step i{width:28px;height:28px;font-size:12px}
  .admin-body .status-step:not(:last-child):after{display:none}
}

/* 작성기는 핵심 입력과 보조 설정을 분리하고, 모바일에서는 상태를 먼저 보여준다. */
.admin-body .editor-secondary-settings{margin:8px 0 24px;border:1px solid var(--admin-line);border-radius:10px;background:#fbfcfd}
.admin-body .editor-secondary-settings summary{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 15px;color:var(--admin-ink);font-size:13px;font-weight:750;cursor:pointer}
.admin-body .editor-secondary-settings summary span{color:#8b95a1;font-size:11px;font-weight:600}
.admin-body .editor-secondary-settings[open]{padding-bottom:4px}
.admin-body .editor-secondary-settings[open] .field,.admin-body .editor-secondary-settings[open] .field-grid{margin-inline:15px}
.admin-body .editor-note-warning{border-color:#f0d58b;background:#fff9e8}
.admin-body .editor-note-warning strong{color:#8a5a00}
.admin-body .post-schedule-field[hidden]{display:none!important}
.admin-body .rich-editor-toolbar .rich-editor-advanced{display:none}
.admin-body .rich-editor-toolbar .rich-editor-divider:has(+ .rich-editor-advanced){display:none}
.admin-body .rich-editor-more{display:inline-flex;align-items:center;justify-content:center;height:30px;min-height:30px;padding:0 10px;border:1px solid #d9dde2;border-radius:5px;background:#fff;color:#3f454d;font-size:12px;font-weight:700}
.admin-body .rich-editor.is-expanded .rich-editor-advanced{display:flex}
.admin-body .rich-editor.is-expanded .rich-editor-divider:has(+ .rich-editor-advanced){display:block}
@media (max-width:760px){
  .admin-body .admin-editor-form .admin-editor-layout{display:flex;flex-direction:column;gap:0}
  .admin-body .admin-editor-form .admin-inspector{display:contents}
  .admin-body .admin-editor-form .admin-editor-main{display:contents}
  .admin-body .admin-editor-form .editor-primary-fields{display:contents}
  .admin-body .admin-editor-form .editor-primary-fields>.editor-note{order:0;margin:0 0 12px}
  .admin-body .admin-editor-form .editor-primary-fields>.field{order:1}
  .admin-body .admin-editor-form .admin-inspector>.panel{width:100%;box-sizing:border-box}
  .admin-body .admin-editor-form .admin-inspector>.panel:first-child{order:2;margin:4px 0 0}
  .admin-body .admin-editor-form .admin-editor-main>.editor-secondary-settings,.admin-body .admin-editor-form .admin-editor-main>.custom-fields-section{order:3}
  .admin-body .admin-editor-form .admin-inspector>.panel:not(:first-child){order:4;margin-top:14px}
}

/* 드로어는 데스크톱에서 읽기 폭, 모바일에서 닫기 쉬운 전체 화면으로 동작한다. */
.admin-body .admin-drawer-panel{width:min(760px,calc(100vw - 32px));min-width:0;max-width:100vw}
.admin-body .admin-drawer-body .board-settings-tabs{display:flex;gap:4px;overflow-x:auto;margin:0 0 22px;padding:2px 0 8px;border-bottom:1px solid var(--admin-line);scrollbar-width:thin}
.admin-body .admin-drawer-body .board-settings-tab{flex:0 0 auto;min-height:36px;padding:0 11px;border-radius:8px;color:#687586;font-size:12px;font-weight:700;white-space:nowrap}
.admin-body .admin-drawer-body .board-settings-tab.is-active{background:var(--admin-accent-soft);color:#1769d2}
.admin-body .admin-drawer-body .board-settings-section-head{margin-bottom:18px}
.admin-body .admin-drawer-body .board-field-locked{margin:16px 0;padding:14px;border:1px solid #e7ebef;border-radius:10px;background:#fafbfc}
.admin-body .admin-drawer-body .board-field-locked h4,.admin-body .admin-drawer-body .board-field-new h4{margin:0 0 8px;color:var(--admin-ink);font-size:13px}
.admin-body .admin-drawer-body .board-field-locked-list{display:flex;flex-wrap:wrap;gap:6px;color:#687586;font-size:12px}
.admin-body .admin-drawer-body .board-field-locked-list span{padding:4px 7px;border-radius:5px;background:#eef1f4}
@media (max-width:760px){
  .admin-body .admin-drawer-panel{width:100%;height:100%;max-width:none}
  .admin-body .admin-drawer-body .board-settings-tabs{margin-inline:-4px;padding-inline:4px}
}

/* 저장 상태와 조건부 설정은 작업 결과를 가까이에서 설명한다. */
.admin-body .admin-dirty-state{display:inline-flex;align-items:center;min-height:28px;padding:0 9px;border-radius:999px;background:#fff5d9;color:#7a5700;font-size:11px;font-weight:800}
.admin-body .admin-dirty-state[hidden]{display:none!important}
.admin-body .settings-state-note{margin:10px 0 18px;color:#7d8996;font-size:12px;line-height:18px}
.admin-body .settings-state-note.is-enabled{color:#087443}
.admin-body .admin-conditional-settings{padding:0;border-bottom:1px solid var(--admin-line)}
.admin-body .admin-conditional-settings summary{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 0;color:var(--admin-ink);cursor:pointer;list-style:none}
.admin-body .admin-conditional-settings summary::-webkit-details-marker{display:none}
.admin-body .admin-conditional-settings summary>span:first-child{display:grid;gap:3px}
.admin-body .admin-conditional-settings summary strong{font-size:14px}
.admin-body .admin-conditional-settings summary small{color:#7d8996;font-size:12px;line-height:18px}
.admin-body .settings-summary-action{color:#1769d2;font-size:12px;font-weight:750;white-space:nowrap}
.admin-body .admin-conditional-settings[open] .settings-summary-action{font-size:0}
.admin-body .admin-conditional-settings[open] .settings-summary-action:after{content:'접기';font-size:12px}
.admin-body .admin-conditional-settings .settings-section-content{padding:8px 0 20px}
.admin-body .admin-settings-page .settings-fields-section .field{margin-bottom:0}
.admin-body .admin-settings-page .settings-fields-section .field-grid{row-gap:14px}
.admin-body .upload-file-state{margin:8px 0 0;color:#1769d2;font-size:12px;font-weight:700;overflow-wrap:anywhere}
.admin-body .member-legal-document{margin-top:16px;padding:20px;border:1px solid var(--admin-line);border-radius:12px;background:#fbfcfd}
.admin-body .member-legal-document:first-of-type{margin-top:0}
.admin-body .member-legal-document .panel-heading{margin-bottom:18px}
.admin-body .member-legal-document .rich-editor{background:#fff}

/* 미디어 카드는 식별 정보와 사용 여부를 먼저 읽고, 세부 정보는 드로어에서 확인한다. */
.admin-body .media-card-body>strong{display:block;overflow:visible;white-space:normal;overflow-wrap:anywhere;word-break:break-word}
.admin-body .media-card-body>span{overflow-wrap:anywhere}
.admin-body .media-card>.row-actions{align-items:stretch}
.admin-body .media-card>.row-actions .button:disabled{cursor:not-allowed}
.admin-body .media-card>.row-actions [data-media-delete]:disabled{border-color:#d5d7dc;background:#f0f0f2;color:#9a9ba0;opacity:1}
.admin-body .media-usage-note{display:block;flex-basis:100%;color:#8a5a00;font-size:11px;line-height:16px;overflow-wrap:anywhere}
@media (max-width:760px){
  .admin-body .media-card{display:block;padding:10px}
  .admin-body .media-card-open{display:grid;grid-template-columns:84px minmax(0,1fr);align-items:start;gap:10px}
  .admin-body .media-card-open .media-card-preview{grid-column:1;width:84px;height:84px;aspect-ratio:1;border-radius:8px}
  .admin-body .media-card-open .media-card-body{grid-column:2;min-width:0;align-content:center;padding:0;gap:3px}
  .admin-body .media-card>.row-actions{display:flex;flex-wrap:wrap;gap:6px;padding:8px 0 0}
  .admin-body .media-card>.row-actions .button{flex:1 1 0;min-width:0;padding-inline:9px}
  .admin-body .media-card>.row-actions .media-usage-note{order:3}
  .admin-body .media-card-body>strong{font-size:13px;line-height:18px}
}

/* 관리자 화면의 공통 기준: 표·작업 단계·저장 결과를 먼저 읽는다. */
.admin-body{font-variant-numeric:tabular-nums}
.admin-body .panel{box-shadow:none}
.admin-body .admin-welcome{background:#fff;border-color:#dfe5eb;border-radius:12px;box-shadow:none}
.admin-body .admin-welcome .eyebrow,.admin-body .dashboard-section-heading .eyebrow,.admin-body .panel-heading .eyebrow,.admin-body .media-detail-head .eyebrow{display:none}
.admin-body .settings-section-heading .eyebrow,.admin-body .admin-drawer-head .eyebrow{display:none}
.admin-body .admin-welcome-actions .button.secondary{border-color:#d8e0e8;background:#fff;color:#536170}
.admin-body .reply-editor{border-left:1px solid #dfe5eb}
.admin-body .media-detail-image-placeholder{padding:24px;color:#7d8996;font-size:13px;line-height:20px}
.admin-body .stat,.admin-body .media-card{box-shadow:none}
.admin-body .stat:hover,.admin-body .media-card:hover{box-shadow:none;transform:none}
.admin-body .admin-empty{min-height:0!important;padding:24px 16px;border:0!important;border-top:1px solid var(--admin-line,#e3e8ee)!important;border-radius:0;background:transparent!important;text-align:left}
.admin-body .admin-empty p{max-width:58ch}
.admin-body .admin-board-posts-table{width:100%;min-width:0;table-layout:fixed}
.admin-body .admin-board-posts-table [data-label="선택"]{width:50px}
.admin-body .admin-board-posts-table [data-label="상태"]{width:168px}
.admin-body .admin-board-posts-table [data-label="수정일"]{width:142px;white-space:nowrap}
.admin-body .admin-board-posts-table [data-label="게시판"],.admin-body .admin-board-posts-table [data-label="분류"]{width:116px;overflow-wrap:anywhere}
.admin-body .admin-board-posts-table [data-label="동작"]{width:126px}
.admin-body .admin-board-posts-table td[data-label="상태"] .publish-state,.admin-body .admin-board-posts-table td[data-label="수정일"]{white-space:nowrap}
.admin-body .admin-board-posts-table .table-title strong{white-space:normal;overflow-wrap:anywhere}
.admin-body .admin-board-posts-table .table-title{display:grid;gap:3px;max-width:none}
.admin-body .admin-board-posts-table .table-title small{overflow-wrap:anywhere;white-space:normal}
.admin-body .media-card{content-visibility:auto;contain-intrinsic-size:0 220px}
.admin-body .media-card-open .media-card-preview{display:grid;place-items:center;background:#f5f6f8}
.admin-body .media-card-open .media-card-preview img{object-fit:contain;padding:8px}
.admin-body .media-card>.row-actions{display:flex;align-items:center;gap:6px;min-width:0}
.admin-body .media-card>.row-actions [data-copy]{color:#4e5968}
.admin-body .media-card>.row-actions [data-media-delete]{margin-left:auto}
.admin-body .media-card>.row-actions [data-media-delete]:disabled{border-color:#d5d7dc;background:#f0f0f2;color:#7d8996}
.admin-body .media-usage-note{font-size:12px;line-height:18px}
.admin-body .admin-drawer-panel:has(.board-settings-panel[data-tab="basic"]),.admin-body .admin-drawer-panel:has(.board-settings-panel[data-tab="seo"]){width:min(540px,calc(100vw - 32px))}
.admin-body .admin-drawer-panel:has(.board-settings-panel[data-tab="permissions"]),.admin-body .admin-drawer-panel:has(.board-settings-panel[data-tab="features"]),.admin-body .admin-drawer-panel:has(.board-settings-panel[data-tab="display"]),.admin-body .admin-drawer-panel:has(.board-settings-panel[data-tab="fields"]){width:min(760px,calc(100vw - 32px))}
.admin-body .admin-drawer[data-admin-drawer="media-upload"] .admin-drawer-panel{width:min(500px,calc(100vw - 32px))}
.admin-body .rich-editor-surface,.admin-body .rich-editor-surface .ql-editor{min-height:360px}
.admin-body .status-flow{display:grid;grid-template-columns:minmax(190px,230px) minmax(0,1fr);align-items:center;gap:18px;padding:14px 18px}
.admin-body .status-flow-summary{min-width:0;padding-right:18px;border-right:1px solid var(--admin-line,#e3e8ee)}
.admin-body .status-flow-summary>span{display:block;color:#7d8996;font-size:12px;line-height:18px}
.admin-body .status-flow-summary strong{display:block;margin-top:2px;color:var(--admin-ink,#1f2933);font-size:18px;line-height:25px}
.admin-body .status-flow-summary p{margin:4px 0 0;color:#687586;font-size:12px;line-height:18px;overflow-wrap:anywhere}
.admin-body .status-flow-steps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:0;padding:0;list-style:none}
.admin-body .status-flow-steps .status-step{position:relative;display:flex;align-items:center;gap:7px;min-width:0;color:#9aaaba;font-size:12px;line-height:18px;font-weight:800}
.admin-body .status-flow-steps .status-step:not(:last-child)::after{content:"";height:1px;flex:1;margin:0 4px;background:#e1e9f2}
.admin-body .status-flow-steps .status-step i{display:grid;place-items:center;flex:0 0 26px;width:26px;height:26px;border-radius:50%;background:#edf1f5;color:#8b9bad;font-style:normal;font-size:12px}
.admin-body .status-flow-steps .status-step.done{color:#1769d2}
.admin-body .status-flow-steps .status-step.done i{background:#eaf3ff;color:#1769d2}
.admin-body .status-flow-steps .status-step.current{color:#0d315b}
.admin-body .status-flow-steps .status-step.current i{background:#1769d2;color:#fff}
@media (max-width:760px){
  .admin-body .admin-editor-heading-actions{width:100%;justify-content:stretch}
  .admin-body .admin-editor-heading-actions .button{flex:1 1 0;min-width:0}
  .admin-body .admin-editor-form .admin-editor-layout{align-items:stretch}
  .admin-body .admin-editor-form .editor-primary-fields>.field{width:100%}
  .admin-body .field-grid,
  .admin-body .admin-settings-grid,
  .admin-body .board-settings-grid,
  .admin-body .board-field-editor-grid,
  .admin-body .custom-fields-grid,
  .admin-body .admin-drawer-body .field-grid{grid-template-columns:minmax(0,1fr)}
  .admin-body .admin-board-posts-table{table-layout:auto}
  .admin-body .admin-board-posts-table [data-label]{min-width:0;width:auto;white-space:normal}
  .admin-body .media-card-open .media-card-preview img{padding:5px}
  .admin-body .rich-editor-surface,.admin-body .rich-editor-surface .ql-editor{min-height:180px}
  .admin-body .status-flow{grid-template-columns:1fr;gap:12px;padding:12px}
  .admin-body .status-flow-summary{padding:0 0 10px;border-right:0;border-bottom:1px solid var(--admin-line,#e3e8ee)}
  .admin-body .status-flow-steps{grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
  .admin-body .status-flow-steps .status-step{display:grid;grid-template-columns:1fr;justify-items:center;gap:5px;text-align:center;font-size:11px;line-height:15px}
  .admin-body .status-flow-steps .status-step:not(:last-child)::after{display:none}
  .admin-body .status-flow-steps .status-step i{width:28px;height:28px;flex-basis:28px;font-size:12px}
 }

 /* 태블릿에서는 고정 사이드바가 작업 영역을 압축하지 않도록 접이식 탐색으로 바꾼다. */
 @media (min-width:761px) and (max-width:900px){
   .admin-body .admin-shell{display:block}
   .admin-body .admin-side{position:fixed;left:0;top:0;bottom:0;width:min(300px,86vw);height:100vh;z-index:30;transform:translateX(-105%);transition:transform .18s ease;box-shadow:10px 0 28px rgba(30,35,40,.16)}
   .admin-body .admin-side.is-open{transform:translateX(0)}
   .admin-body .admin-nav-backdrop{position:fixed;inset:0;z-index:20;display:block;background:rgba(24,29,35,.32);opacity:0;pointer-events:none;transition:opacity .18s ease}
   .admin-body .admin-nav-backdrop.is-open{opacity:1;pointer-events:auto}
   .admin-body.admin-nav-open{overflow:hidden}
   .admin-body .admin-main{padding:0 28px 56px}
   .admin-body .admin-top{margin:0 -28px 28px;padding:0 28px;min-height:70px}
   .admin-body .admin-menu-button{display:grid;place-items:center;width:36px;height:36px;border:1px solid #dfe2e6;border-radius:6px;background:#fff;color:#4b535c;font-size:1rem}
   .admin-body .admin-side-close{display:grid;place-items:center;width:32px;height:32px;border:0;border-radius:6px;background:transparent;color:#6b7178;font-size:1.25rem}
   .admin-body .admin-top-actions .button:first-child{display:none}
   .admin-body .admin-editor-form .admin-editor-layout{grid-template-columns:1fr;gap:0}
   .admin-body .admin-editor-form .admin-editor-main{order:1}
   .admin-body .admin-editor-form .admin-inspector{order:2}
   .admin-body .inquiry-detail{display:block}
   .admin-body .inquiry-detail>aside{margin-top:16px}
 }
/* 공개 사이트: 선과 여백으로 구분하는 차분한 문서형 스타일 */
:root{--navy:#10233d;--navy-2:#21406a;--blue:#1d4f91;--blue-2:#eef1f5;--ink:#2d3846;--muted:#5f6b7a;--line:#dcd8cf;--line-strong:#cfcabe;--surface:#f5f3ee;--shadow:none}
body{color:var(--ink);word-break:keep-all}
.eyebrow{color:var(--muted);font-weight:600;font-size:.9rem;letter-spacing:0}
.header{background:#fff;backdrop-filter:none}.nav a:hover,.nav a[aria-current=page]{color:var(--navy);border-color:var(--navy)}.header-cta{border-radius:4px}.header-cta:hover{background:var(--navy-2)}
.button{min-height:48px;padding:0 22px;border-color:var(--navy);border-radius:4px;background:var(--navy);font-weight:700;transition:background .15s ease}.button:hover{border-color:var(--navy-2);background:var(--navy-2)}.button.secondary{background:#fff;color:var(--navy)}.button.secondary:hover{background:var(--surface)}.button.ghost{border-color:var(--line-strong)}.button.ghost:hover{background:var(--surface)}.button.small{min-height:38px}
.text-link{padding-bottom:2px;border-bottom:1px solid currentColor;color:var(--navy);font-weight:700}
.page-title{padding:72px 0 44px;border-bottom:1px solid var(--line);background:#fff}.page-title .eyebrow{margin-bottom:14px}.page-title h1{font-size:clamp(2rem,3.4vw,2.9rem);font-weight:800;line-height:1.25;letter-spacing:-.04em}.page-title p{max-width:40em;margin-top:14px;color:var(--ink);font-size:1.05rem;line-height:1.7}
.section{padding:64px 0 96px}.section.soft{background:var(--surface)}.section-head h2{font-weight:800;letter-spacing:-.04em}
.card{border-color:var(--line);border-radius:4px;box-shadow:none}a.card{transition:border-color .15s ease}a.card:hover{border-color:var(--navy)}.card h3{font-weight:700}.card p{color:var(--muted);line-height:1.65}
.tag{padding:3px 8px;border-radius:2px;background:var(--surface);color:var(--navy);font-weight:700}
.chips{gap:26px;align-items:center;overflow-y:hidden;margin-top:8px;padding:0;border-bottom:1px solid var(--line)}.activity-tabs{gap:28px;align-items:center;overflow-y:hidden;margin-bottom:40px;border-bottom:1px solid var(--line)}.chip{min-height:50px;margin-bottom:-1px;padding:0 1px;border:0;border-bottom:2px solid transparent;border-radius:0;background:none;color:var(--muted);font-weight:700}.chip.active,.chip:hover{border-color:var(--navy);background:none;color:var(--navy)}.chip-count{margin-left:6px;color:var(--muted);font-weight:500;font-variant-numeric:tabular-nums}
.search input{border-color:var(--line-strong);border-radius:4px 0 0 4px}.search button{border-radius:0 4px 4px 0;background:var(--navy)}.toolbar select{border-color:var(--line-strong);border-radius:4px}
.cta-panel{padding:24px 0 0;border:0;border-top:2px solid var(--navy);border-radius:0;background:none}.cta-panel h3{font-size:1.1rem;line-height:1.45}.cta-panel p{color:var(--muted);line-height:1.65}
.empty{padding:48px 24px;border:1px solid var(--line);border-radius:4px;background:var(--surface);color:var(--muted)}.empty strong{color:var(--navy);font-size:1.05rem}.empty h1,.empty h2{color:var(--navy);letter-spacing:-.03em}.empty .button{margin-top:6px}
.notice{border-color:#e4d6ad;border-radius:4px;background:#fbf7ec;color:#5c4a14;line-height:1.65}
.faq-list{gap:0;max-width:900px;border-top:2px solid var(--navy)}.faq-list details{padding:0;border:0;border-bottom:1px solid var(--line);border-radius:0;background:none}.faq-list summary{display:flex;justify-content:space-between;align-items:baseline;gap:24px;padding:22px 0;font-size:1.05rem;font-weight:700;list-style:none}.faq-list summary::-webkit-details-marker{display:none}.faq-list summary:after{content:"+";flex:0 0 auto;color:var(--navy);font-size:1.4rem;font-weight:400;line-height:1}.faq-list details[open] summary:after{content:"−"}.faq-list summary:hover{color:var(--navy-2)}.faq-list p{max-width:46em;margin:0 0 24px;color:var(--ink);line-height:1.8}
.prose{max-width:860px}.prose p,.prose li{line-height:1.8}.prose p{color:var(--ink)}.prose h2{margin:56px 0 18px;padding-top:22px;border-top:2px solid var(--navy);font-size:1.5rem;letter-spacing:-.03em}.prose>p:first-child{font-size:1.08rem}.prose h3{margin-top:36px}.prose h4{margin:28px 0 8px;color:var(--navy)}.prose ol{padding-left:20px}.prose ol li{padding-left:4px}
.data-table th,.data-table td{border-color:var(--line)}.data-table th{background:var(--surface);font-weight:700}
.check-list{gap:0 28px}.check-list li{padding:13px 2px;border-bottom:1px solid var(--line);border-radius:0;background:none}.check-list li:before{color:var(--navy)}
.profile{gap:64px}.profile-panel{padding:24px 0 0;border-top:2px solid var(--navy);border-radius:0;background:none;color:var(--ink)}.profile-panel h2{color:var(--navy);font-size:1.4rem}.profile-panel ul{margin:0;padding:0;list-style:none}.profile-panel li{margin:0;padding:13px 0;border-bottom:1px solid var(--line);color:var(--navy);font-weight:600}.profile>div:last-child>h2{margin:0 0 14px;font-size:1.6rem;line-height:1.4;letter-spacing:-.03em}.profile>div:last-child>p{line-height:1.8}
.location{margin-top:36px;padding:24px 0 0;border:0;border-top:2px solid var(--navy);border-radius:0;background:none}.location h3{margin-top:0}.map-placeholder{border-radius:4px;background:var(--surface)}
.form-card{padding:36px;border-color:var(--line);border-radius:4px;box-shadow:none}.field label{color:var(--navy);font-weight:700}.field input,.field select,.field textarea{padding:13px 14px;border-color:var(--line-strong);border-radius:4px;transition:border-color .15s ease}.field input:focus,.field select:focus,.field textarea:focus{border-color:var(--navy)}.field small{line-height:1.6}.checkbox{line-height:1.65}.receipt{border-radius:4px}
.gallery{gap:40px 24px}.gallery-item{overflow:visible;border:0;border-radius:0;background:none}.gallery-item img{border-radius:2px;background:var(--surface)}.gallery-item.publication img{aspect-ratio:3/4;padding:22px}.gallery-award .gallery-item img{object-fit:contain;padding:14px}.gallery-copy{padding:14px 0 0}.gallery-copy h3{font-size:1.02rem;line-height:1.45}.gallery-copy p{margin-top:3px;font-variant-numeric:tabular-nums}a.gallery-item:hover h3{text-decoration:underline;text-underline-offset:4px}
.activity-list{margin:0;padding:0;list-style:none;border-top:2px solid var(--navy)}.activity-list a{display:grid;grid-template-columns:minmax(0,1fr) auto 18px;gap:20px;align-items:baseline;padding:18px 0;border-bottom:1px solid var(--line)}.activity-list a:after{content:"↗";color:var(--navy)}.activity-list span{color:var(--navy);font-weight:700}.activity-list small{color:var(--muted);font-size:.86rem}.activity-list a:hover span{text-decoration:underline;text-underline-offset:4px}
.cases-section{padding-top:28px}.services-index>.home-services{max-width:960px}.container.prose{max-width:none}.container.prose>*{max-width:860px}.prose .check-list{padding-left:0}.inquiry-form{margin-inline:0}.inquiry-followup{margin-inline:0}.container.faq-list{max-width:none;border-top:0}.container.faq-list>details{max-width:900px}.container.faq-list>details:first-child{border-top:2px solid var(--navy)}.post-featured{border-radius:4px}.account-section{background:var(--surface)}
.footer{background:var(--navy)}
@media (max-width:760px){.nav{border-bottom-color:var(--line)}.page-title{padding:44px 0 30px}.page-title p{font-size:1rem}.section{padding:44px 0 64px}.chips{gap:20px}.activity-tabs{gap:20px;flex-wrap:nowrap;overflow-x:auto;margin-bottom:28px;scrollbar-width:none}.activity-tabs::-webkit-scrollbar{display:none}.activity-tabs .chip{flex:0 0 auto}.gallery{gap:28px 14px}.gallery-copy h3{font-size:.95rem}.gallery-copy p{font-size:.8rem}.form-card{padding:22px}.profile{gap:40px}.activity-list a{grid-template-columns:minmax(0,1fr) 18px;gap:4px 12px}.activity-list small{grid-row:2}.mobile-actions{border-top-color:var(--line);box-shadow:none}.mobile-actions a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:var(--navy);font-size:.76rem;font-weight:700}.mobile-actions svg{width:20px;height:20px}.mobile-actions a.disabled{color:#9aa1ab}}
/* 홈: 대외활동을 중심에 둔 편집형 첫 화면 */
.home-hero{padding:64px 0 76px;border-bottom:1px solid var(--line)}.home-hero-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.08fr);gap:64px;align-items:center}
.home-place{margin:0 0 24px;color:var(--muted);font-size:.92rem;font-weight:600}
.home h1,.home h2,.home h3{color:var(--navy);font-weight:800;letter-spacing:-.035em}
.home-hero h1{margin:0 0 24px;font-size:clamp(2.2rem,3.9vw,3.5rem);line-height:1.24;letter-spacing:-.045em}
.home-lead{max-width:32em;margin:0 0 36px;font-size:1.08rem;line-height:1.8}
.home-actions{display:flex;align-items:center;gap:28px;flex-wrap:wrap}
.home-button{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:0 26px;border-radius:4px;background:var(--navy);color:#fff;font-weight:700;transition:background .15s ease}.home-button:hover{background:var(--navy-2)}.home-button.inverse{background:#fff;color:var(--navy)}.home-button.inverse:hover{background:#e9e6df}
.home-more{display:inline-flex;align-items:center;gap:8px;padding-bottom:2px;border-bottom:1px solid currentColor;color:var(--navy);font-size:.95rem;font-weight:700}.home-more:after{content:"→";transition:transform .15s ease}.home-more:hover:after{transform:translateX(3px)}
.lecture-figure{margin:0}.lecture-figure img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:2px;background:var(--surface);transition:opacity .15s ease}.lecture-figure figcaption{display:grid;gap:2px;padding-top:12px;line-height:1.5}.lecture-figure time{color:var(--muted);font-size:.84rem;font-variant-numeric:tabular-nums}.lecture-figure strong{color:var(--navy);font-weight:700}.lecture-figure span{color:var(--muted);font-size:.88rem}
a:hover>.lecture-figure img{opacity:.88}a:hover>.lecture-figure strong{text-decoration:underline;text-underline-offset:4px}
.home-hero-photo{display:block}.home-hero-photo .lecture-figure img{aspect-ratio:3/2}
.home-section{padding:96px 0}.home-paper{background:var(--surface)}
.home-work-head{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:48px;align-items:end;margin-bottom:44px;padding-bottom:30px;border-bottom:2px solid var(--navy)}.home-work-head h2{margin:0 0 12px;font-size:clamp(1.9rem,3vw,2.6rem);line-height:1.3}.home-work-head p{max-width:36em;margin:0;color:var(--muted);line-height:1.75}
.home-counts{display:flex;margin:0;padding:0;list-style:none}.home-counts li+li{border-left:1px solid var(--line)}.home-counts a{display:grid;gap:4px;padding:0 26px}.home-counts li:last-child a{padding-right:0}.home-counts strong{color:var(--navy);font-size:2.3rem;font-weight:800;line-height:1;letter-spacing:-.03em;font-variant-numeric:tabular-nums}.home-counts span{color:var(--muted);font-size:.88rem;font-weight:600;white-space:nowrap}.home-counts a:hover span{color:var(--navy);text-decoration:underline;text-underline-offset:3px}
.home-lectures{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px 24px;margin:0 0 36px;padding:0;list-style:none}
.home-books{display:grid;grid-template-columns:240px minmax(0,1fr);gap:48px;align-items:end;margin-top:80px;padding-top:32px;border-top:1px solid var(--line)}.home-books-head h3{margin:0 0 8px;font-size:1.4rem}.home-books-head p{margin:0 0 20px;color:var(--muted);font-size:.92rem;line-height:1.6}
.home-book-list{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:14px;align-items:end;margin:0;padding:0;list-style:none}.home-book-list img{width:100%;aspect-ratio:3/4;object-fit:contain;padding:10px;border-radius:2px;background:var(--surface)}.home-book-list span{display:block;margin-top:8px;color:var(--muted);font-size:.84rem;text-align:center;font-variant-numeric:tabular-nums}
.home-split{display:grid;grid-template-columns:minmax(0,.78fr) minmax(0,1.6fr);gap:72px}.home-split-head{position:sticky;top:112px;align-self:start}.home-split-head h2{margin:0 0 14px;font-size:clamp(1.65rem,2.3vw,2.1rem);line-height:1.38}.home-split-head p{max-width:22em;margin:0 0 24px;color:var(--muted);line-height:1.75}
.home-ledger{margin:0;border-top:2px solid var(--navy)}.home-ledger>div{display:grid;grid-template-columns:64px 1fr;gap:16px;padding:16px 0;border-bottom:1px solid var(--line)}.home-ledger dt{padding-top:2px;color:var(--muted);font-size:.88rem;font-weight:600}.home-ledger dd{margin:0;color:var(--navy);font-size:1.02rem;font-weight:700;line-height:1.5}.home-ledger dd span{display:block;color:var(--muted);font-size:.88rem;font-weight:400}
.home-services{margin:0;padding:0;list-style:none;border-top:2px solid var(--navy)}.home-services>li{border-bottom:1px solid var(--line)}.home-services>li>a,.home-service-pair{position:relative;display:block;padding:32px 56px 32px 0}.home-services>li>a:after{content:"→";position:absolute;top:34px;right:6px;color:var(--navy);font-size:1.25rem;transition:transform .15s ease}.home-services>li>a:hover:after{transform:translateX(4px)}.home-services>li>a:hover h3{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:7px}
.home-services h3{margin:0 0 10px;color:var(--navy);font-size:1.5rem;font-weight:800;letter-spacing:-.035em}.home-services p{max-width:36em;margin:0 0 14px;line-height:1.75}.home-topics{display:block;color:var(--muted);font-size:.88rem;line-height:1.6}.home-pair-links{display:flex;gap:28px;flex-wrap:wrap}.home-pair-links a{padding-bottom:2px;border-bottom:1px solid currentColor;color:var(--navy);font-size:.95rem;font-weight:700}.home-pair-links a:after{content:" →"}
.home-closing{padding:84px 0;border-bottom:1px solid rgba(255,255,255,.12);background:var(--navy);color:#c3d0de}.home .home-closing h2{margin:0 0 14px;color:#fff;font-size:clamp(1.6rem,2.7vw,2.25rem);line-height:1.4}.home-closing p{margin:0}.home-closing-row{display:flex;align-items:flex-end;justify-content:space-between;gap:40px}
@media (max-width:1000px){.home-hero-grid{grid-template-columns:1fr;gap:48px}.home-work-head{grid-template-columns:1fr;gap:28px}.home-counts li:first-child a{padding-left:0}.home-lectures{grid-template-columns:repeat(2,minmax(0,1fr))}.home-books{grid-template-columns:1fr;gap:24px}.home-split{grid-template-columns:1fr;gap:34px}.home-split-head{position:static}.home-split-head p{max-width:36em}}
@media (max-width:760px){.home-hero{padding:40px 0 52px}.home-place{margin-bottom:16px;font-size:.85rem}.home-hero h1{margin-bottom:18px;font-size:2rem}.home-lead{margin-bottom:28px;font-size:1rem}.home-actions{gap:22px}.home-section{padding:60px 0}.home-work-head{margin-bottom:32px;padding-bottom:24px}.home-counts a{padding:0 14px}.home-counts strong{font-size:1.65rem}.home-counts span{font-size:.8rem}.home-lectures{gap:28px 14px}.lecture-figure figcaption{padding-top:9px}.lecture-figure strong{font-size:.92rem}.lecture-figure span,.lecture-figure time{font-size:.8rem}.home-books{margin-top:56px}.home-book-list{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:92px;overflow-x:auto;padding-bottom:6px}.home-services>li>a,.home-service-pair{padding:26px 40px 26px 0}.home-services>li>a:after{top:28px}.home-services h3{font-size:1.3rem}.home-ledger>div{grid-template-columns:48px 1fr}.home-closing{padding:60px 0}.home-closing-row{flex-direction:column;align-items:flex-start;gap:28px}}
@media (max-width:430px){.home-hero h1{font-size:1.72rem}.home-counts a{padding:0 10px}.home-counts strong{font-size:1.45rem}}
.inquiry-fab{position:fixed;right:28px;bottom:28px;z-index:46;display:grid;place-items:center;align-content:center;gap:6px;width:112px;height:112px;padding:12px;border:1px solid rgba(255,255,255,.28);border-radius:28px;background:var(--navy);color:#fff;box-shadow:0 9px 22px rgba(20,55,90,.2);font-size:1rem;font-weight:800;line-height:1.2;letter-spacing:-.02em;transition:transform .16s ease,border-color .16s ease,background-color .16s ease,box-shadow .16s ease}.inquiry-fab:hover{transform:translateY(-2px);border-color:rgba(255,255,255,.46);background:var(--navy-2);box-shadow:0 13px 28px rgba(20,55,90,.24)}.inquiry-fab:active{transform:translateY(0)}.inquiry-fab:focus-visible{outline:3px solid #ffbf47;outline-offset:4px}.inquiry-fab svg{width:30px;height:30px}.inquiry-fab span{white-space:nowrap}
@media (max-width:760px){.inquiry-fab{right:16px;bottom:calc(68px + 16px + env(safe-area-inset-bottom, 0px));width:88px;height:88px;padding:8px;border-radius:24px;font-size:.84rem;font-weight:800;gap:6px}.inquiry-fab svg{width:24px;height:24px}}
/* 모바일 하단 상담 바 임시 비활성화 */
@media (max-width:760px){body{padding-bottom:0}.inquiry-fab{bottom:calc(16px + env(safe-area-inset-bottom, 0px))}}
.cart-page{max-width:1080px;margin:0 auto;padding:24px 0 84px}.cart-page-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:26px}.cart-page-heading h1{margin:0;color:var(--navy);font-size:2.15rem;letter-spacing:-.035em}.cart-page-heading p:last-child{margin:7px 0 0;color:var(--muted)}.cart-progress{display:flex;gap:28px;margin:0 0 22px;padding:0;list-style:none;color:var(--muted);font-size:.88rem;font-weight:750}.cart-progress li{display:flex;align-items:center;gap:8px}.cart-progress li>span{display:grid;place-items:center;width:27px;height:27px;border-radius:50%;background:#edf2f7;color:#62748a;font-size:.8rem}.cart-progress li.is-current{color:var(--navy)}.cart-progress li.is-current>span{background:var(--navy);color:#fff}.cart-checkout-grid{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(360px,.88fr);gap:22px;align-items:start}.cart-left-column{min-width:0}.cart-panel,.cart-form{padding:26px;border:1px solid var(--line);border-radius:16px;background:#fff;box-shadow:var(--shadow)}.cart-panel-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px}.cart-panel-heading>div{display:flex;align-items:center;gap:10px}.cart-panel-heading h2{margin:0;color:var(--navy);font-size:1.15rem}.cart-panel-heading>span{color:var(--muted);font-size:.84rem}.cart-step-number{display:grid;place-items:center;min-width:30px;height:30px;padding:0 7px;border-radius:9px;background:#edf5ff;color:var(--blue);font-size:.74rem;font-weight:900}.cart-product-list{display:grid}.cart-product-row{display:grid;grid-template-columns:48px minmax(0,1fr) auto;align-items:center;gap:14px;padding:18px 0;border-top:1px solid var(--line)}.cart-product-icon{display:grid;place-items:center;width:46px;height:46px;border-radius:12px;background:#f2f6fb;font-size:1.2rem}.cart-product-info{display:grid;gap:3px;min-width:0}.cart-product-type{color:var(--blue);font-size:.72rem;font-weight:800}.cart-product-info>strong{color:var(--navy);font-size:.96rem;line-height:1.45}.cart-product-info>small,.cart-product-price small{color:var(--muted);font-size:.78rem}.cart-product-price{margin-top:3px;font-weight:750}.cart-product-actions{grid-column:2;display:flex;align-items:center;gap:14px}.cart-product-actions form{display:flex;align-items:center;gap:8px;margin:0}.cart-product-actions form:first-child{display:grid;gap:4px}.cart-product-actions label{color:var(--muted);font-size:.72rem}.cart-quantity-control{display:flex;align-items:center;gap:6px}.cart-quantity-control input{width:62px;height:35px;border:1px solid var(--line);border-radius:7px;padding:0 8px}.cart-product-actions .text-link{border:0;background:none;padding:7px 0;font-size:.8rem}.cart-line-total{grid-column:3;grid-row:1;align-self:start;color:var(--navy);font-size:.92rem;white-space:nowrap}.cart-totals{display:grid;gap:8px;margin:10px 0 0;padding-top:18px;border-top:1px solid var(--line)}.cart-totals>div{display:flex;justify-content:space-between;gap:14px;color:#53657a;font-size:.88rem}.cart-totals dt,.cart-totals dd{margin:0}.cart-totals dd{font-weight:700;color:var(--ink)}.cart-totals .cart-total-final{margin-top:8px;padding-top:14px;border-top:1px solid var(--line);color:var(--navy);font-size:1rem;font-weight:800}.cart-totals .cart-total-final dd{font-size:1.28rem}.cart-digital-note{display:flex;gap:8px;margin:16px 0 0;padding:12px 13px;border-radius:9px;background:#f1f8f5;color:#24664b;font-size:.82rem}.cart-form{display:grid;gap:20px}.cart-form-section{padding-bottom:20px;border-bottom:1px solid var(--line)}.cart-section-hint{margin:-8px 0 16px;color:var(--muted);font-size:.84rem}.cart-form .field-grid{gap:14px}.cart-form .field{margin-bottom:2px}.cart-form .field label{font-size:.84rem}.checkout-payment-methods{display:grid;gap:9px}.checkout-payment-method{display:grid;grid-template-columns:19px minmax(0,1fr);align-items:center;gap:12px;padding:14px;border:1px solid var(--line);border-radius:11px;background:#fff;cursor:pointer;transition:border-color .15s,background .15s}.checkout-payment-method:has(input:checked){border-color:var(--blue);background:#f5f9ff;box-shadow:0 0 0 1px var(--blue)}.checkout-payment-method>input{position:absolute;opacity:0;width:1px;height:1px}.checkout-payment-method:has(input:focus-visible){outline:3px solid #ffbf47;outline-offset:2px}.checkout-payment-radio{display:grid;place-items:center;width:18px;height:18px;border:1.5px solid #9aabc0;border-radius:50%}.checkout-payment-radio:after{content:"";width:8px;height:8px;border-radius:50%;background:transparent}.checkout-payment-method:has(input:checked) .checkout-payment-radio{border-color:var(--blue)}.checkout-payment-method:has(input:checked) .checkout-payment-radio:after{background:var(--blue)}.checkout-payment-method>span:last-child{display:grid;gap:2px}.checkout-payment-method strong{color:var(--navy);font-size:.9rem}.checkout-payment-method small{color:var(--muted);font-size:.78rem;line-height:1.45}.cart-no-payment-method{padding:16px;border:1px solid #f4d27d;border-radius:10px;background:#fff9e8;color:#654b00}.cart-no-payment-method p{margin:5px 0 0;font-size:.82rem}.cart-evidence{border-bottom:1px solid var(--line);padding-bottom:16px}.cart-evidence summary{cursor:pointer;color:var(--navy);font-weight:750}.cart-evidence summary span{margin-left:8px;color:var(--muted);font-size:.76rem;font-weight:500}.cart-evidence .field-grid{margin-top:16px}.cart-terms-note,.cart-stock-note{margin:0;color:var(--muted);font-size:.76rem;line-height:1.5}.cart-submit{width:100%;min-height:52px;font-size:.98rem}.cart-stock-note{text-align:center;margin-top:-12px}.cart-empty{max-width:680px;margin:35px auto;padding:54px 24px;text-align:center}.cart-empty-icon{display:grid;place-items:center;width:62px;height:62px;margin:0 auto 16px;border-radius:50%;background:#f1f5f9;font-size:1.55rem}.cart-empty h2{margin:0;color:var(--navy)}.cart-empty p{margin:7px 0 22px;color:var(--muted)}
@media(max-width:900px){.cart-checkout-grid{grid-template-columns:1fr}.cart-panel{position:static}.cart-page{max-width:760px}}
@media(max-width:600px){.cart-page{padding:12px 0 56px}.cart-page-heading{align-items:flex-start}.cart-page-heading h1{font-size:1.75rem}.cart-page-heading>form .button{font-size:.75rem;padding-inline:9px}.cart-progress{justify-content:space-between;gap:8px;font-size:.75rem}.cart-progress li{gap:5px}.cart-progress li>span{width:24px;height:24px}.cart-panel,.cart-form{padding:18px}.cart-product-row{grid-template-columns:40px minmax(0,1fr) auto;gap:10px;padding:15px 0}.cart-product-icon{width:38px;height:38px}.cart-product-info>strong{font-size:.88rem}.cart-line-total{font-size:.82rem}.cart-product-actions{gap:10px}.cart-quantity-control input{width:54px}.cart-quantity-control .button{min-height:32px;padding:0 8px}.cart-form .field-grid{grid-template-columns:1fr}.cart-form .field.full{grid-column:auto}}
  `;

// 공개 사이트의 기존 STYLES는 호환성을 위해 그대로 유지하고, 관리자에는
// 충돌하는 과거 관리자 규칙을 보내지 않고 단일 관리자 전용 규칙만 제공한다.
const adminSharedEnd = STYLES.indexOf('.header{position:sticky');
export const ADMIN_STYLES = `${STYLES.slice(0, adminSharedEnd)}.admin-shell{display:grid}${ADMIN_THEME}`;
