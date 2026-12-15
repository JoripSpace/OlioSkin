export const PRODUCT_ADMIN_STYLES = String.raw`
.admin-body .admin-content-frame:has(.catalog-controls){--admin-accent:#2451c5;--admin-accent-strong:#173fa6;--admin-accent-soft:#e9f0ff}
.admin-body .admin-content-frame:has(.catalog-controls) .button:not(.ghost):not(.secondary):not(.danger){background:var(--admin-accent);border-color:var(--admin-accent);color:#fff}
.admin-body .admin-content-frame:has(.catalog-controls) .button:not(.ghost):not(.secondary):not(.danger):hover{background:var(--admin-accent-strong)}
.admin-body .admin-catalog-table th:first-child{width:32%}
.admin-body .catalog-controls{border-bottom:1px solid var(--admin-line)}
.admin-body .catalog-filter-form{display:grid;gap:8px;border-bottom:0}
.admin-body .catalog-filter-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-width:0}
.admin-body .catalog-applied{display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:0 16px 12px}
.admin-body .catalog-applied a{padding:4px 8px;border-radius:4px;color:var(--admin-accent-strong);background:var(--admin-accent-soft);font-size:13px;font-weight:650}
.admin-body .catalog-applied .catalog-clear{background:none;color:var(--admin-muted);text-decoration:underline}
.admin-body .product-kind-list{max-width:920px;padding:0}
.admin-body .product-kind-list h3{margin:0;padding:14px 16px;border-bottom:1px solid var(--admin-line);font-size:16px}
.admin-body .product-kind-list a{display:grid;grid-template-columns:minmax(0,1fr) 160px auto;align-items:center;gap:14px;padding:14px 16px;border-bottom:1px solid var(--admin-line-soft);color:var(--admin-ink)}
.admin-body .product-kind-list a:last-child{border-bottom:0}
.admin-body .product-kind-list a:hover{background:var(--admin-accent-soft)}
.admin-body .product-kind-list a div{display:grid;gap:3px}
.admin-body .product-kind-list a small,.admin-body .product-kind-list a div span{color:var(--admin-muted);font-size:13px}
.admin-body .product-pass-form{display:grid;gap:16px}
.admin-body .product-pass-form>.panel{margin:0}
.admin-body .product-pass-form .field-grid{row-gap:16px}
.admin-body .product-pass-form .field-grid>.field{margin:0}
.admin-body .product-editor-actions{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);max-width:100%}
.admin-body .admin-view-on-site{display:inline-flex;align-items:center;justify-content:center;gap:6px}
.admin-body .admin-view-on-site .admin-external-icon{width:14px;height:14px;flex:none}
.admin-body .product-editor-actions>.button{white-space:normal}
.admin-body :is(.product-registration,[data-product-form]) .rich-editor:has(:is(.rich-editor-surface,.ql-editor,.rich-editor-source):focus){outline:2px solid var(--admin-accent);outline-offset:0}
.admin-body :is(.product-registration,[data-product-form]) .rich-editor :is(.rich-editor-surface,.ql-editor,.rich-editor-source):focus{outline:0;box-shadow:none}
.admin-body :is([data-product-form],.product-pass-form) .editor-description-field{margin-bottom:16px}
.admin-body [data-product-form] .editor-inline-pair>.field[hidden]{display:none!important}
.admin-body [data-product-form] .editor-inline-pair:has(>.field[hidden]){grid-template-columns:minmax(0,1fr)}
.admin-body :is(.product-registration,[data-product-form]) .order-date-range>.button,
.admin-body :is(.product-registration,[data-product-form]) .rich-editor-toolbar :is(.rich-editor-button,select){height:var(--admin-control-height);min-height:var(--admin-control-height);border-radius:var(--admin-control-radius)}
.admin-body :is(.product-registration,[data-product-form]) .order-date-range>.button{padding-inline:14px;font-size:14px}
.admin-body :is(.product-registration,[data-product-form]) .rich-editor-button{width:var(--admin-control-height);min-width:var(--admin-control-height)}
.admin-body :is(.product-registration,[data-product-form]) .field input[type=file]::file-selector-button{height:var(--admin-control-height);padding-inline:14px;border-radius:var(--admin-control-radius);font-size:14px}
.admin-body .booking-subsection{margin-top:20px;padding-top:20px;border-top:1px solid var(--admin-line-soft)}
.admin-body .booking-subsection__head{display:flex;align-items:flex-end;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:12px}
.admin-body .booking-subsection__head label{margin-bottom:2px}
.admin-body .booking-subsection__head small{display:block}
.admin-body .booking-times-controls{display:flex;align-items:center;gap:8px;flex-wrap:nowrap}
.admin-body .booking-times-controls input[type=time]{width:142px;flex:0 0 auto;height:var(--admin-control-height);min-height:var(--admin-control-height);border-radius:var(--admin-control-radius);font-variant-numeric:tabular-nums}
.admin-body .booking-times-controls .button{flex:0 0 auto;height:var(--admin-control-height);min-height:var(--admin-control-height);border-radius:var(--admin-control-radius)}
.admin-body .booking-times-chips{display:flex;flex-wrap:wrap;gap:8px;min-height:40px;padding:8px 10px;border:1px solid var(--admin-line);border-radius:var(--admin-control-radius);background:var(--admin-surface,#f8fafc);align-items:center}
.admin-body .booking-times-empty{font-size:13px;color:var(--admin-muted);padding:2px 4px}
.admin-body .booking-time-chip{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 8px 0 12px;border:1px solid rgba(36,81,197,.22);border-radius:var(--admin-control-radius);background:var(--admin-accent-soft,#e9f0ff);color:var(--admin-accent-strong,#173fa6);font-size:13px;font-variant-numeric:tabular-nums}
.admin-body .booking-time-chip strong{font-weight:700}
.admin-body .booking-time-chip button{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border:0;border-radius:4px;background:none;color:inherit;font-size:15px;line-height:1;padding:0;cursor:pointer;opacity:.75}
.admin-body .booking-time-chip button:hover{opacity:1;background:rgba(23,63,166,.12)}
.admin-body .booking-times-presets-panel{margin-top:12px;padding:14px;border:1px solid var(--admin-line-soft);border-radius:var(--admin-control-radius);background:#fff}
.admin-body .booking-times-presets__bar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:10px}
.admin-body .booking-times-presets__label{font-size:13px;font-weight:650;color:var(--admin-ink)}
.admin-body .booking-minute-tabs{display:inline-grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:3px;border:1px solid var(--admin-line);border-radius:var(--admin-control-radius);background:var(--admin-surface,#f8fafc)}
.admin-body .booking-minute-tab{height:calc(var(--admin-control-height) - 8px);min-width:56px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:var(--admin-muted);font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}
.admin-body .booking-minute-tab:hover{color:var(--admin-ink)}
.admin-body .booking-minute-tab.is-active{background:#fff;color:var(--admin-accent-strong,#173fa6);box-shadow:0 1px 2px rgba(15,23,42,.08)}
.admin-body .booking-times-presets{display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:8px}
.admin-body .booking-time-preset{box-sizing:border-box;height:var(--admin-control-height);padding:0 8px;border-radius:var(--admin-control-radius);border:1px solid var(--admin-line);background:#fff;color:var(--admin-ink);font-size:14px;font-weight:600;font-variant-numeric:tabular-nums;cursor:pointer;transition:border-color .15s,background-color .15s,color .15s}
.admin-body .booking-time-preset:hover{border-color:var(--admin-accent,#2451c5);color:var(--admin-accent-strong,#173fa6)}
.admin-body .booking-time-preset.is-active{background:var(--admin-accent,#2451c5);border-color:var(--admin-accent,#2451c5);color:#fff}
.admin-body .booking-weekdays{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}
.admin-body .booking-weekday-pill{position:relative;box-sizing:border-box;display:flex;align-items:center;justify-content:center;height:var(--admin-control-height);padding:0 8px;border-radius:var(--admin-control-radius);border:1px solid var(--admin-line);background:#fff;color:var(--admin-muted);font-size:14px;font-weight:650;cursor:pointer;user-select:none;transition:border-color .15s,background-color .15s,color .15s}
.admin-body .booking-weekday-pill:hover{border-color:var(--admin-accent,#2451c5);color:var(--admin-ink)}
.admin-body .booking-weekday-pill input{position:absolute;opacity:0;inset:0;margin:0;cursor:pointer}
.admin-body .booking-weekday-pill:has(input:checked){background:var(--admin-accent,#2451c5);border-color:var(--admin-accent,#2451c5);color:#fff}
.admin-body .booking-weekday-pill:has(input:focus-visible){outline:2px solid var(--admin-accent,#2451c5);outline-offset:2px}
.admin-body .booking-extra-fields .booking-subsection__head .button{flex:0 0 auto;height:var(--admin-control-height);min-height:var(--admin-control-height);border-radius:var(--admin-control-radius)}
.admin-body .booking-extra-fields__list{display:grid;gap:8px;margin-top:4px}
.admin-body .booking-extra-fields__list:empty{display:none}
.admin-body .booking-extra-fields__row{display:grid;grid-template-columns:minmax(150px,210px) minmax(0,1fr) auto;gap:8px;align-items:center}
.admin-body .booking-extra-fields__row .button{height:var(--admin-control-height);min-height:var(--admin-control-height);border-radius:var(--admin-control-radius)}
@media(max-width:760px){
 .admin-body .booking-extra-fields__row{grid-template-columns:minmax(0,1fr)}
 .admin-body .catalog-filter-row select{flex:1 1 126px;max-width:100%}
 .admin-body .product-kind-list a{grid-template-columns:minmax(0,1fr) auto}
 .admin-body .product-kind-list a small{display:none}
 .admin-body .catalog-applied{padding-inline:12px}
}
`;
