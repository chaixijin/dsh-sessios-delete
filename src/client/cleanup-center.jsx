export const CLEANUP_CSS = `
/* v4 会话清理中心：自有外壳 + 五个工作区。颜色全部走 DSH 主题令牌，青绿=安全、琥珀=需确认、红橙=危险。 */
.cwc.archv{max-width:1060px;gap:14px;padding:8px 2px 32px;--cwc-safe:#0f766e;--cwc-on-safe:#f0fdfa;--cwc-review:#b45309;--cwc-danger:var(--dsw-alias-state-error-primary)}
body[data-ds-dark-theme] .cwc.archv{--cwc-safe:#2dd4bf;--cwc-on-safe:#03201c;--cwc-review:#fbbf24}
.cwc button:focus-visible,.cwc input:focus-visible,.cwc select:focus-visible,.cwc summary:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.cwc *{box-sizing:border-box}
.cwc-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px 18px;flex-wrap:wrap;padding:2px 0 2px}
.cwc-head-main{min-width:0;display:flex;flex-direction:column;gap:2px}
.cwc-eyebrow{font-size:10.5px;font-weight:650;letter-spacing:.14em;color:var(--cwc-safe);line-height:1.5}
.cwc-title{margin:0;font-size:26px;line-height:1.2;font-weight:720;letter-spacing:-.02em;color:var(--dsw-alias-label-primary)}
.cwc-sub{margin:2px 0 0;font-size:12.5px;color:var(--dsw-alias-label-secondary);line-height:1.55}
.cwc-head-side{display:flex;align-items:center;gap:8px;flex:none;flex-wrap:wrap}
.cwc-head-side .archv-stamp{appearance:none;font-family:inherit;line-height:1.5}
.cwc-body{display:flex;flex-direction:column;gap:14px;align-items:stretch;min-width:0}
.cwc-nav{position:sticky;top:8px;z-index:30;display:flex;flex-direction:row;align-items:center;gap:4px;width:100%;min-width:0;overflow-x:auto;scrollbar-width:thin;padding:5px;border:1px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-layer-2)}
.cwc-nav-item{appearance:none;display:flex;align-items:center;gap:8px;flex:none;width:auto;min-height:34px;padding:0 12px;border:none;border-radius:9px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;font-weight:500;white-space:nowrap;cursor:pointer;text-align:left;transition:background-color .15s ease,color .15s ease}
.cwc-nav-item:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.cwc-nav-on,.cwc-nav-on:hover{background:color-mix(in srgb,var(--cwc-safe) 13%,transparent);color:var(--dsw-alias-label-primary);font-weight:650}
.cwc-nav-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-border-l3);flex:none;transition:background-color .15s ease}
.cwc-nav-on .cwc-nav-dot{background:var(--cwc-safe)}
.cwc-nav-badge{margin-left:auto;font-size:10.5px;font-weight:650;font-variant-numeric:tabular-nums;padding:1px 6px;border-radius:999px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}
.cwc-main{min-width:0;display:flex;flex-direction:column;gap:14px}
.cwc-sessions{display:flex;flex-direction:column;gap:4px;min-width:0}
.cwc-sessbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 12px}
.cwc-sessbar .archv-seg{margin-left:0}
.cwc-btn{appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:34px;padding:0 14px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;font-weight:550;cursor:pointer;white-space:nowrap;transition:background-color .15s ease,border-color .15s ease,color .15s ease,transform .1s ease}
.cwc-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l3)}
.cwc-btn:active:not(:disabled){transform:scale(.98)}
.cwc-btn:disabled{opacity:.48;cursor:not-allowed}
.cwc-btn-ghost{background:transparent;border-color:transparent;color:var(--dsw-alias-label-secondary);padding:0 10px}
.cwc-btn-ghost:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
.cwc-btn-primary{background:var(--cwc-safe);border-color:var(--cwc-safe);color:var(--cwc-on-safe);font-weight:680}
.cwc-btn-primary:hover:not(:disabled){background:color-mix(in srgb,var(--cwc-safe) 86%,#ffffff);border-color:var(--cwc-safe);color:var(--cwc-on-safe)}
.cwc-btn-danger{border-color:color-mix(in srgb,var(--cwc-danger) 50%,transparent);background:color-mix(in srgb,var(--cwc-danger) 9%,transparent);color:var(--cwc-danger)}
.cwc-btn-danger:hover:not(:disabled){background:color-mix(in srgb,var(--cwc-danger) 16%,transparent);border-color:var(--cwc-danger)}
.cwc-btn-danger-solid{background:var(--cwc-danger);border-color:var(--cwc-danger);color:#ffffff;font-weight:680}
.cwc-btn-danger-solid:hover:not(:disabled){background:color-mix(in srgb,var(--cwc-danger) 86%,#000000);border-color:var(--cwc-danger);color:#ffffff}
.cwc-btnrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cwc-view{display:flex;flex-direction:column;gap:14px;min-width:0}
.cwc-view-head{display:flex;justify-content:space-between;align-items:flex-end;gap:10px 14px;flex-wrap:wrap}
.cwc-h3{margin:2px 0 4px;font-size:18px;font-weight:680;letter-spacing:-.01em;color:var(--dsw-alias-label-primary);line-height:1.35}
.cwc-desc{margin:0;font-size:12.5px;line-height:1.65;color:var(--dsw-alias-label-secondary);max-width:70ch}
.cwc-panel{border:1px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-layer-2);padding:14px 16px;display:flex;flex-direction:column;gap:10px;min-width:0}
.cwc-panel-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap}
.cwc-panel-title{margin:2px 0 0;font-size:14px;font-weight:680;color:var(--dsw-alias-label-primary);letter-spacing:-.005em}
.cwc-note{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.cwc-muted{color:var(--dsw-alias-label-tertiary)}
.cwc-num{font-variant-numeric:tabular-nums}
.cwc-mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;overflow-wrap:anywhere;color:var(--dsw-alias-label-tertiary)}
.cwc-hero{display:flex;align-items:flex-end;gap:14px 24px;flex-wrap:wrap;padding:20px 22px;border:1px solid color-mix(in srgb,var(--cwc-safe) 36%,var(--dsw-alias-border-l2));border-radius:16px;background:linear-gradient(135deg,color-mix(in srgb,var(--cwc-safe) 12%,var(--dsw-alias-bg-layer-2)),var(--dsw-alias-bg-layer-2) 64%)}
.cwc-hero-main{display:flex;flex-direction:column;gap:2px;min-width:0}
.cwc-hero-label{font-size:11.5px;font-weight:650;letter-spacing:.06em;color:var(--dsw-alias-label-secondary)}
.cwc-hero-num{font-size:44px;line-height:1.1;font-weight:720;letter-spacing:-.03em;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.cwc-hero-sub{font-size:12.5px;color:var(--dsw-alias-label-secondary);line-height:1.55;max-width:62ch}
.cwc-hero-side{margin-left:auto;display:flex;flex-direction:column;gap:2px;align-items:flex-end;font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-tertiary);text-align:right;font-variant-numeric:tabular-nums}
.cwc-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.cwc-card{appearance:none;display:flex;flex-direction:column;gap:3px;align-items:flex-start;text-align:left;padding:12px 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-2);color:inherit;font:inherit;min-width:0}
button.cwc-card{cursor:pointer;transition:border-color .15s ease,background-color .15s ease}
button.cwc-card:hover{border-color:var(--dsw-alias-border-l4);background:var(--dsw-alias-bg-layer-1)}
.cwc-card-k{font-size:11.5px;font-weight:600;color:var(--dsw-alias-label-secondary);display:flex;align-items:center;gap:6px;line-height:1.5}
.cwc-card-v{font-size:22px;font-weight:680;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);line-height:1.25}
.cwc-card-s{font-size:11.5px;color:var(--dsw-alias-label-tertiary);line-height:1.5}
.cwc-dot{display:inline-block;width:7px;height:7px;border-radius:50%;flex:none;background:var(--dsw-alias-border-l3)}
.cwc-dot-safe{background:var(--cwc-safe)}
.cwc-dot-review{background:var(--cwc-review)}
.cwc-dot-danger{background:var(--cwc-danger)}
.cwc-dot-muted{background:var(--dsw-alias-border-l3)}
.cwc-badge{display:inline-flex;align-items:center;gap:4px;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:650;line-height:1.55;white-space:nowrap;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);font-variant-numeric:tabular-nums}
.cwc-badge-safe{color:var(--cwc-safe);border-color:color-mix(in srgb,var(--cwc-safe) 45%,transparent);background:color-mix(in srgb,var(--cwc-safe) 10%,transparent)}
.cwc-badge-review{color:var(--cwc-review);border-color:color-mix(in srgb,var(--cwc-review) 50%,transparent);background:color-mix(in srgb,var(--cwc-review) 11%,transparent)}
.cwc-badge-protected{color:var(--dsw-alias-label-secondary);border-color:var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-layer-1)}
.cwc-badge-gone{color:var(--dsw-alias-label-tertiary);border-style:dashed;background:transparent}
.cwc-badge-danger{color:var(--cwc-danger);border-color:color-mix(in srgb,var(--cwc-danger) 45%,transparent);background:color-mix(in srgb,var(--cwc-danger) 9%,transparent)}
.cwc-badge-info{color:var(--dsw-alias-state-business-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 9%,transparent)}
.cwc-alert{display:flex;gap:10px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;padding:10px 12px;border-radius:10px;border:1px solid color-mix(in srgb,var(--cwc-danger) 42%,transparent);background:color-mix(in srgb,var(--cwc-danger) 8%,transparent);color:var(--cwc-danger);font-size:12.5px;line-height:1.6}
.cwc-alert-warn{border-color:color-mix(in srgb,var(--cwc-review) 50%,transparent);background:color-mix(in srgb,var(--cwc-review) 10%,transparent);color:var(--dsw-alias-label-primary)}
.cwc-alert-info{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}
.cwc-alert-main{flex:1 1 240px;min-width:0;overflow-wrap:anywhere}
.cwc-alert-title{font-weight:680;margin:0 0 2px;color:var(--dsw-alias-label-primary)}
.cwc-skel{display:flex;flex-direction:column;gap:10px}
.cwc-skel-bar{height:14px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);animation:cwc-pulse 1.4s ease-in-out infinite}
.cwc-skel-bar-lg{height:72px;border-radius:16px}
.cwc-skel-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.cwc-skel-tile{height:72px;border-radius:12px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);animation:cwc-pulse 1.4s ease-in-out infinite}
@keyframes cwc-pulse{0%,100%{opacity:.55}50%{opacity:1}}
.cwc-empty{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:28px 18px;border:1px dashed var(--dsw-alias-border-l3);border-radius:14px;color:var(--dsw-alias-label-secondary);background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 50%,transparent)}
.cwc-empty-title{font-size:14px;font-weight:680;color:var(--dsw-alias-label-primary);margin:0}
.cwc-empty-text{margin:0 0 6px;font-size:12px;line-height:1.65;max-width:56ch}
.cwc-ov-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:14px;align-items:start}
.cwc-entries{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.cwc-entry{appearance:none;display:flex;flex-direction:column;gap:4px;align-items:flex-start;text-align:left;padding:12px 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-2);color:inherit;font:inherit;cursor:pointer;min-width:0;transition:border-color .15s ease,background-color .15s ease,transform .1s ease}
.cwc-entry:hover{border-color:var(--dsw-alias-border-l4);background:var(--dsw-alias-bg-layer-1)}
.cwc-entry:active{transform:scale(.99)}
.cwc-entry-t{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;font-weight:650;color:var(--dsw-alias-label-primary)}
.cwc-entry-n{font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary);padding:1px 7px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);font-variant-numeric:tabular-nums}
.cwc-entry-d{font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary)}
.cwc-entry-go{font-size:11.5px;font-weight:600;color:var(--cwc-safe);margin-top:2px}
.cwc-safety{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:7px;counter-reset:cwc-safe}
.cwc-safety li{counter-increment:cwc-safe;position:relative;padding-left:24px;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.cwc-safety li::before{content:counter(cwc-safe);position:absolute;left:0;top:2px;width:17px;height:17px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:var(--cwc-safe);background:color-mix(in srgb,var(--cwc-safe) 12%,transparent);border:1px solid color-mix(in srgb,var(--cwc-safe) 35%,transparent)}
.cwc-safety b{color:var(--dsw-alias-label-primary);font-weight:650}
.cwc-legend{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;font-size:11.5px;color:var(--dsw-alias-label-secondary);line-height:1.55}
.cwc-legend-item{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.cwc-usage{display:flex;flex-direction:column;gap:9px}
.cwc-usage-row{display:grid;grid-template-columns:minmax(70px,140px) minmax(0,1fr) auto;gap:10px;align-items:center;font-size:12px}
.cwc-usage-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-weight:550}
.cwc-usage-track{display:flex;height:8px;border-radius:999px;background:var(--dsw-alias-bg-layer-1);overflow:hidden;border:1px solid var(--dsw-alias-border-l1)}
.cwc-usage-safe{background:var(--cwc-safe);height:100%}
.cwc-usage-review{background:var(--cwc-review);height:100%}
.cwc-usage-bytes{font-size:11.5px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap}
.cwc-recent{display:flex;flex-direction:column;gap:0;margin:0;padding:0;list-style:none}
.cwc-recent-row{display:flex;align-items:center;gap:6px 10px;flex-wrap:wrap;padding:7px 0;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:12px;line-height:1.55}
.cwc-recent-row:last-child{border-bottom:none}
.cwc-recent-time{color:var(--dsw-alias-label-tertiary);font-size:11.5px;font-variant-numeric:tabular-nums;white-space:nowrap}
.cwc-recent-sum{flex:1 1 200px;min-width:0;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.cwc-tools{display:grid;grid-template-columns:minmax(0,2.2fr) repeat(4,minmax(0,1fr));gap:8px;align-items:end}
.cwc-field{display:flex;flex-direction:column;gap:3px;min-width:0}
.cwc-field label{font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.cwc-field input,.cwc-field select{display:block;box-sizing:border-box;width:100%;min-height:34px;padding:0 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px}
.cwc-field input::placeholder{color:var(--dsw-alias-label-tertiary)}
.cwc-orphan-head{display:flex;flex-wrap:wrap;align-items:flex-end;gap:12px 22px;padding:14px 16px;border:1px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-layer-2)}
.cwc-stat{display:flex;flex-direction:column;gap:1px;min-width:92px}
.cwc-stat-k{font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary);display:flex;align-items:center;gap:5px;line-height:1.5}
.cwc-stat-v{font-size:20px;font-weight:680;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);line-height:1.3;overflow-wrap:anywhere}
.cwc-stat-v small{font-size:11.5px;font-weight:500;color:var(--dsw-alias-label-tertiary);letter-spacing:0}
.cwc-stat-safe .cwc-stat-v{color:var(--cwc-safe)}
.cwc-stat-review .cwc-stat-v{color:var(--cwc-review)}
.cwc-stat-meta{margin-left:auto;font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-tertiary);text-align:right;font-variant-numeric:tabular-nums}
.cwc-selbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cwc-selbar-info{font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.cwc-groups{display:flex;flex-direction:column;gap:10px}
.cwc-group{border:1px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-layer-2);overflow:hidden}
.cwc-group-head{display:flex;align-items:center;gap:8px 10px;flex-wrap:wrap;padding:9px 14px;background:var(--dsw-alias-bg-layer-1);border-bottom:1px solid var(--dsw-alias-border-l1)}
.cwc-group-title{font-size:13px;font-weight:650;color:var(--dsw-alias-label-primary);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:0 1 auto;max-width:100%}
.cwc-group-cwd{font-size:11px;color:var(--dsw-alias-label-tertiary);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1 1 110px}
.cwc-group-chips{display:flex;gap:5px;flex-wrap:wrap;align-items:center}
.cwc-group-head .cwc-btn{min-height:28px;padding:0 10px;font-size:11.5px}
.cwc-files{display:flex;flex-direction:column;min-width:0}
.cwc-file{display:flex;gap:10px;align-items:flex-start;padding:10px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);min-width:0;cursor:default;transition:background-color .12s ease}
.cwc-file-hit{display:flex;align-items:flex-start;gap:10px;flex:1 1 auto;min-width:0;cursor:pointer}
.cwc-file-off .cwc-file-hit{cursor:default}
.cwc-file:last-child{border-bottom:none}
.cwc-file:hover{background:color-mix(in srgb,var(--dsw-alias-interactive-bg-hover) 60%,transparent)}
.cwc-file-review{box-shadow:inset 3px 0 0 var(--cwc-review)}
.cwc-file-safe{box-shadow:inset 3px 0 0 color-mix(in srgb,var(--cwc-safe) 70%,transparent)}
.cwc-file-off{background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 55%,transparent);cursor:default}
.cwc-file-off:hover{background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 55%,transparent)}
.cwc-file-on{background:color-mix(in srgb,var(--cwc-safe) 7%,transparent)}
.cwc-file-on:hover{background:color-mix(in srgb,var(--cwc-safe) 10%,transparent)}
.cwc-file-check{margin:2px 0 0;width:15px;height:15px;accent-color:var(--cwc-safe);flex:none;cursor:pointer}
.cwc-file-check:disabled{cursor:not-allowed;opacity:.55}
.cwc-file-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px}
.cwc-file-top{display:flex;align-items:center;gap:7px;flex-wrap:wrap;min-width:0}
.cwc-file-name{font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;min-width:0;line-height:1.5}
.cwc-file-size{font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.cwc-file-path{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;line-height:1.55;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
.cwc-file-reason{font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.cwc-file-review .cwc-file-reason{color:var(--cwc-review)}
.cwc-reveal-btn{flex:none;min-height:28px;padding:0 9px;font-size:11px;align-self:flex-start}
.cwc-planrow .cwc-reveal-btn,.cwc-list-row .cwc-reveal-btn{min-height:24px;padding:0 7px;font-size:11px;align-self:center}
.cwc-reveal-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:1200;width:max-content;max-width:min(640px,calc(100vw - 24px));box-shadow:0 10px 30px rgb(0 0 0/.25);pointer-events:none;margin:0}
.cwc-actionbar{position:sticky;bottom:8px;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:10px 12px;flex-wrap:wrap;padding:10px 12px 10px 16px;border:1px solid var(--dsw-alias-border-l3);border-radius:14px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 93%,transparent);backdrop-filter:blur(10px);box-shadow:0 6px 20px rgb(0 0 0/.12)}
.cwc-actionbar-info{font-size:12.5px;line-height:1.55;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.cwc-actionbar-info strong{color:var(--dsw-alias-label-primary);font-weight:680}
.cwc-actionbar .cwc-btnrow{flex:none}
.cwc-trash-tools{display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap}
.cwc-inline{display:inline-flex;flex-direction:column;gap:3px;font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.cwc-inline select{min-height:34px;padding:0 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;font-weight:400}
.cwc-trash-list{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none}
.cwc-trash-row{display:flex;align-items:center;gap:10px 12px;flex-wrap:wrap;padding:11px 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-2)}
.cwc-trash-main{flex:1 1 220px;min-width:0;display:flex;flex-direction:column;gap:3px}
.cwc-trash-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;line-height:1.45}
.cwc-trash-meta{display:flex;align-items:center;gap:4px 10px;flex-wrap:wrap;font-size:11.5px;color:var(--dsw-alias-label-tertiary);line-height:1.5}
.cwc-trash-id{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;overflow-wrap:anywhere}
.cwc-trash-acts{display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex:none}
.cwc-trash-acts .cwc-btn{min-height:30px;padding:0 11px;font-size:12px}
.cwc-hist{display:flex;flex-direction:column;gap:8px}
.cwc-hist-item{border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-2);overflow:hidden}
.cwc-hist-head{appearance:none;width:100%;display:flex;align-items:center;gap:6px 12px;flex-wrap:wrap;padding:11px 14px;border:none;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.cwc-hist-head:hover{background:var(--dsw-alias-bg-layer-1)}
.cwc-hist-when{font-size:12px;font-weight:650;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums;white-space:nowrap}
.cwc-hist-sum{flex:1 1 220px;min-width:0;font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.55;overflow-wrap:anywhere}
.cwc-hist-chev{flex:none;font-size:10.5px;color:var(--dsw-alias-label-tertiary);transition:transform .16s ease}
.cwc-hist-open .cwc-hist-chev{transform:rotate(180deg)}
.cwc-hist-body{padding:12px 14px 14px;border-top:1px solid var(--dsw-alias-border-l1);display:flex;flex-direction:column;gap:10px;min-width:0}
.cwc-kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px 10px;margin:0}
.cwc-kv div{display:flex;flex-direction:column;gap:1px;min-width:0;padding:7px 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-1)}
.cwc-kv dt{font-size:10.5px;color:var(--dsw-alias-label-tertiary);font-weight:600;line-height:1.5}
.cwc-kv dd{margin:0;font-size:14px;font-weight:680;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums;overflow-wrap:anywhere;line-height:1.4}
.cwc-subhead{font-size:11.5px;font-weight:680;color:var(--dsw-alias-label-secondary);margin:0 0 4px}
.cwc-list{display:flex;flex-direction:column;gap:4px;margin:0;padding:0;list-style:none}
.cwc-list-row{display:flex;align-items:baseline;gap:4px 8px;flex-wrap:wrap;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary);min-width:0;overflow-wrap:anywhere}
.cwc-list-name{color:var(--dsw-alias-label-primary);font-weight:550;overflow-wrap:anywhere;min-width:0}
.cwc-warnlist{margin:0;padding-left:18px;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.cwc-details{font-size:12px;line-height:1.55}
.cwc-details summary{cursor:pointer;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary);padding:3px 0;overflow-wrap:anywhere}
.cwc-details[open] summary{margin-bottom:6px;color:var(--dsw-alias-label-primary)}
.cwc-backdrop{position:fixed;inset:0;z-index:1000;display:flex;align-items:flex-start;justify-content:center;padding:24px 14px;overflow-y:auto;background:rgb(0 0 0/.46)}
.cwc-dialog{box-sizing:border-box;width:min(780px,100%);margin:auto;display:flex;flex-direction:column;gap:12px;padding:18px 18px 16px;border:1px solid var(--dsw-alias-border-l3);border-radius:16px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);box-shadow:0 24px 64px rgb(0 0 0/.32);outline:none}
.cwc-dialog-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.cwc-dialog-title{margin:0;font-size:18px;font-weight:700;letter-spacing:-.01em;line-height:1.4;overflow-wrap:anywhere}
.cwc-dialog-title:focus{outline:none}
.cwc-dialog-x{appearance:none;flex:none;width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;border:1px solid transparent;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:16px;line-height:1;cursor:pointer}
.cwc-dialog-x:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.cwc-dialog-x:disabled{opacity:.4;cursor:not-allowed}
.cwc-dialog-body{display:flex;flex-direction:column;gap:12px;min-width:0}
.cwc-dialog-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding-top:4px}
.cwc-checkline{display:flex;align-items:flex-start;gap:8px;font-size:12.5px;line-height:1.6;color:var(--dsw-alias-label-primary);cursor:pointer;min-width:0}
.cwc-checkline input{margin:2px 0 0;width:15px;height:15px;accent-color:var(--cwc-safe);flex:none}
.cwc-checkline input:disabled{cursor:not-allowed}
.cwc-checkline span{min-width:0;overflow-wrap:anywhere}
.cwc-reviewbox{display:flex;flex-direction:column;gap:8px;padding:11px 12px;border:1px solid color-mix(in srgb,var(--cwc-review) 55%,transparent);border-radius:11px;background:color-mix(in srgb,var(--cwc-review) 10%,transparent);min-width:0}
.cwc-reviewbox-title{font-size:12.5px;font-weight:680;color:var(--cwc-review);margin:0;line-height:1.55}
.cwc-ledgerbox{display:flex;flex-direction:column;gap:5px;padding:10px 12px;border:1px dashed var(--dsw-alias-border-l3);border-radius:11px;min-width:0}
.cwc-planlist{display:flex;flex-direction:column;gap:8px}
.cwc-plangroup{border:1px solid var(--dsw-alias-border-l2);border-radius:11px;overflow:hidden;background:var(--dsw-alias-bg-layer-1);min-width:0}
.cwc-plangroup-head{display:flex;gap:4px 8px;align-items:baseline;flex-wrap:wrap;padding:7px 11px;font-size:12px;font-weight:650;color:var(--dsw-alias-label-primary);border-bottom:1px solid var(--dsw-alias-border-l1);line-height:1.5}
.cwc-planrow{display:flex;gap:4px 8px;flex-wrap:wrap;align-items:baseline;padding:6px 11px;font-size:11.5px;line-height:1.55;border-bottom:1px solid var(--dsw-alias-border-l1);min-width:0;overflow-wrap:anywhere}
.cwc-planrow:last-child{border-bottom:none}
.cwc-scroll{max-height:250px;overflow-y:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:11px;padding:4px 8px;background:var(--dsw-alias-bg-layer-1)}
.cwc-pick-group{padding:2px 0;border-bottom:1px solid var(--dsw-alias-border-l1)}
.cwc-pick-group:last-child{border-bottom:none}
.cwc-pick-head{display:flex;gap:4px 8px;flex-wrap:wrap;align-items:baseline;padding:5px 6px 2px;font-size:12px;line-height:1.5}
.cwc-pick-group .cwc-file{padding:8px 6px}
.cwc-result-hero{display:flex;flex-direction:column;gap:2px;padding:14px 16px;border-radius:13px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1)}
.cwc-result-hero.is-ok{border-color:color-mix(in srgb,var(--cwc-safe) 45%,transparent);background:color-mix(in srgb,var(--cwc-safe) 9%,var(--dsw-alias-bg-layer-1))}
.cwc-result-hero.is-warn{border-color:color-mix(in srgb,var(--cwc-review) 55%,transparent);background:color-mix(in srgb,var(--cwc-review) 10%,var(--dsw-alias-bg-layer-1))}
.cwc-result-hero.is-bad{border-color:color-mix(in srgb,var(--cwc-danger) 50%,transparent);background:color-mix(in srgb,var(--cwc-danger) 8%,var(--dsw-alias-bg-layer-1))}
.cwc-result-title{font-size:16px;font-weight:700;margin:0;line-height:1.4}
.cwc-result-freed{font-size:30px;font-weight:720;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1.25;overflow-wrap:anywhere}
@media (max-width:900px){.cwc-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.cwc-entries{grid-template-columns:1fr}.cwc-ov-grid{grid-template-columns:1fr}.cwc-tools{grid-template-columns:repeat(2,minmax(0,1fr))}.cwc-tools .cwc-field-search{grid-column:1/-1}.cwc-skel-row{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:760px){.cwc.archv{padding:6px 0 26px}.cwc-title{font-size:22px}.cwc-body{display:flex;flex-direction:column;gap:12px}.cwc-nav{position:static;flex-direction:row;width:100%;overflow-x:auto;scrollbar-width:none;padding:4px;border-radius:12px}.cwc-nav::-webkit-scrollbar{display:none}.cwc-nav-item{width:auto;flex:none;white-space:nowrap;min-height:32px;padding:0 12px}.cwc-hero{padding:16px}.cwc-hero-num{font-size:34px}.cwc-hero-side{margin-left:0;align-items:flex-start;text-align:left}.cwc-modal-pad{padding:0}}
@media (max-width:560px){.cwc-cards{grid-template-columns:1fr}.cwc-tools{grid-template-columns:1fr}.cwc-stat-meta{margin-left:0;text-align:left}.cwc-usage-row{grid-template-columns:minmax(70px,110px) minmax(0,1fr) auto}.cwc-actionbar .cwc-btnrow{flex:1 1 100%}.cwc-actionbar .cwc-btn{flex:1 1 auto}.cwc-backdrop{padding:10px}.cwc-dialog{padding:14px 12px 12px}.cwc-dialog-foot .cwc-btn{flex:1 1 auto}}
@media (prefers-reduced-motion:reduce){.cwc *,.cwc *::before,.cwc *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CLEANUP_MAX_FILES, CLEANUP_NO_WORKSPACE, CLEANUP_VIEWS,
  TIER_META, tierMeta, normalizeScan, reasonText, fileKey, isSelectable, scanIsExecutable,
  orphanRows, orphanStats, overviewProjectUsage, countTiers,
  extensionChoices, workspaceChoices, filterOrphanFiles, sortFiles, groupFilesBySession,
  toggleSelection, selectSafeIn, selectedRows, selectionStats,
  buildPlanRequest, buildCleanupList, validatePlanRequest, normalizePlan, canSendExecute, buildExecuteBody,
  normalizeResult, describeCleanupError, cleanupErrorCode, isStaleCleanupError, isBusyCleanupError, isUncertainCleanupError,
  formatBytes, formatDateTime, formatDuration, statusLabel, resultHasTrouble, resultHeadline,
  historySummaryText, historyToJSON, historyExportFilename, headerStatus,
} from './cleanup-center-logic.js'

export function TierBadge({ tier }) {
  const meta = tierMeta(tier)
  return <span className={'cwc-badge cwc-badge-' + meta.tone} title={meta.hint}>{meta.label}</span>
}

export function RevealNotice({ note }) {
  if (!note) return null
  return (
    <div className={'cwc-reveal-toast cwc-alert ' + (note.ok ? 'cwc-alert-info' : 'cwc-alert-warn')} role={note.ok ? 'status' : 'alert'} aria-live={note.ok ? 'polite' : 'assertive'}>
      <div className='cwc-alert-main'>{note.text}</div>
    </div>
  )
}

// Opening a folder is read-only and deliberately separate from selection: the
// button is a sibling of the checkbox label, never a control nested in it.
export function FolderRevealButton({ api, path, onResult, disabled }) {
  const [busy, setBusy] = useState(false)
  const aliveRef = useRef(true)
  const busyRef = useRef(false)
  useEffect(() => {
    aliveRef.current = true
    return () => { aliveRef.current = false }
  }, [])
  const open = async (e) => {
    if (e) { e.preventDefault(); e.stopPropagation() }
    if (busyRef.current || disabled || !path || !api || typeof api.reveal !== 'function') return
    busyRef.current = true
    setBusy(true)
    if (onResult) onResult(null)
    try {
      const res = await api.reveal(path)
      if (!aliveRef.current) return
      if (onResult) onResult({ ok: true, text: '已打开所在文件夹：' + (res && res.folder ? res.folder : path) })
    } catch (err) {
      if (aliveRef.current && onResult) onResult({ ok: false, text: describeCleanupError(err) })
    } finally {
      busyRef.current = false
      if (aliveRef.current) setBusy(false)
    }
  }
  return (
    <button type='button' className='cwc-btn cwc-btn-ghost cwc-reveal-btn' onClick={open} disabled={!!disabled || busy || !path || !api || typeof api.reveal !== 'function'} title='在系统文件管理器中显示这个文件；文件已不存在时只打开所在文件夹' aria-label={'打开所在文件夹：' + (path || '')}>
      {busy ? '打开中…' : '打开所在文件夹'}
    </button>
  )
}

function statusTone(status) {
  if (status === 'completed' || status === 'removed' || status === 'purged' || status === 'cleaned') return 'safe'
  if (status === 'partial' || status === 'skipped') return 'review'
  if (status === 'orphan') return 'info'
  return 'danger'
}

export function StatusBadge({ status }) {
  return <span className={'cwc-badge cwc-badge-' + statusTone(status)}>{statusLabel(status)}</span>
}

function OverviewSkeleton() {
  return (
    <div className='cwc-skel' aria-label='正在读取扫描结果' role='status'>
      <div className='cwc-skel-bar cwc-skel-bar-lg' />
      <div className='cwc-skel-row'><div className='cwc-skel-tile' /><div className='cwc-skel-tile' /><div className='cwc-skel-tile' /><div className='cwc-skel-tile' /></div>
      <div className='cwc-skel-bar' />
      <div className='cwc-skel-bar' />
    </div>
  )
}

export function CleanupHeader({ scan, busy, error, version, onCopyStamp, onRescan }) {
  return (
    <header className='cwc-head'>
      <div className='cwc-head-main'>
        <span className='cwc-eyebrow'>DSH 本地工具</span>
        <h2 className='cwc-title'>会话清理中心</h2>
        <p className='cwc-sub' role='status'>{headerStatus(scan, busy, error)}</p>
      </div>
      <div className='cwc-head-side'>
        <button type='button' className='archv-stamp' title='点击复制版本信息' onClick={() => { if (onCopyStamp) onCopyStamp() }}>v{version}</button>
        <button type='button' className='cwc-btn' onClick={onRescan} disabled={!!busy}>{busy ? '扫描中…' : '重新扫描'}</button>
      </div>
    </header>
  )
}

export function CleanupNav({ view, onChange, trashCount }) {
  return (
    <nav className='cwc-nav' aria-label='清理中心导航'>
      {CLEANUP_VIEWS.map((v) => {
        const active = v.id === view
        return (
          <button key={v.id} type='button' className={'cwc-nav-item' + (active ? ' cwc-nav-on' : '')} aria-current={active ? 'page' : undefined} title={v.hint} onClick={() => onChange(v.id)}>
            <span className='cwc-nav-dot' aria-hidden='true' />
            <span>{v.label}</span>
            {v.id === 'trash' && trashCount > 0 ? <span className='cwc-nav-badge' aria-label={trashCount + ' 个会话在回收站'}>{trashCount}</span> : null}
          </button>
        )
      })}
    </nav>
  )
}

export function OverviewView({ scan, busy, error, onRescan, history, historyBusy, historyError, historyWarning, historyLoaded, onReloadHistory, onOpenHistory, onOpenOrphans, onOpenTrash, onOpenSessions, trashCount }) {
  const historyItems = Array.isArray(history) ? history : []
  const recent = historyItems.slice(0, 3)
  const usage = useMemo(() => overviewProjectUsage(scan), [scan])
  const orphan = useMemo(() => orphanStats(scan), [scan])
  const summary = scan && scan.summary ? scan.summary : null
  const reloadHistory = onReloadHistory || (() => {})
  return (
    <div className='cwc-view' aria-label='总览'>
      {error ? (
        <div className='cwc-alert' role='alert'>
          <div className='cwc-alert-main'>
            <p className='cwc-alert-title'>{scan ? '重新扫描没有成功' : '读取扫描结果失败'}</p>
            <span>{describeCleanupError(error)}</span>{scan ? <span> 下面显示的是上一次成功扫描的结果，可能已经过时。</span> : null}
          </div>
          <button type='button' className='cwc-btn' onClick={onRescan} disabled={!!busy}>{busy ? '扫描中…' : '重试'}</button>
        </div>
      ) : null}
      {!scan && busy ? <OverviewSkeleton /> : null}
      {!scan && !busy && !error ? (
        <div className='cwc-empty'>
          <p className='cwc-empty-title'>还没有扫描结果</p>
          <p className='cwc-empty-text'>扫描只读取本地会话和归档台账，不会删除任何东西。扫描完成后，这里会显示可以安全回收的空间。</p>
          <button type='button' className='cwc-btn cwc-btn-primary' onClick={onRescan}>开始扫描</button>
        </div>
      ) : null}
      {scan && summary ? (
        <>
          {scan.complete !== true ? (
            <div className='cwc-alert cwc-alert-warn' role='alert'>
              <div className='cwc-alert-main'>
                <p className='cwc-alert-title'>本次扫描不完整</p>
                <span>{scan.available === false ? '当前环境无法完成扫描。' : '为避免误删，扫描不完整时不会执行清理。'}可以重新扫描后再试。</span>
              </div>
              <button type='button' className='cwc-btn' onClick={onRescan} disabled={!!busy}>{busy ? '扫描中…' : '重新扫描'}</button>
            </div>
          ) : null}
          {scan.warnings && scan.warnings.length > 0 ? (
            <div className='cwc-alert cwc-alert-warn' role='status'>
              <div className='cwc-alert-main'>
                <p className='cwc-alert-title'>扫描提示（{scan.warnings.length}）</p>
                <ul className='cwc-warnlist'>{scan.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
              </div>
            </div>
          ) : null}
          <section className='cwc-hero' aria-label='可回收空间'>
            <div className='cwc-hero-main'>
              <span className='cwc-hero-label'>预计可回收空间</span>
              <span className='cwc-hero-num'>{formatBytes(summary.candidateBytes)}</span>
              <span className='cwc-hero-sub'>来自 {summary.candidateFiles} 个可清理候选文件：未改动 {summary.safeFiles} 个 · 有变化需确认 {summary.reviewFiles} 个。实际释放量以执行结果为准。</span>
            </div>
            <div className='cwc-hero-side'>
              <span>扫描于 {formatDateTime(scan.generatedAt)}</span>
              <span>耗时 {formatDuration(scan.durationMs)}</span>
              <span>扫描编号 <span className='cwc-mono'>{scan.scanId || '—'}</span></span>
            </div>
          </section>
          <div className='cwc-cards'>
            <button type='button' className='cwc-card' onClick={onOpenOrphans} title='查看无主文件'>
              <span className='cwc-card-k'><span className='cwc-dot cwc-dot-safe' aria-hidden='true' />未改动 · 可自动选中</span>
              <span className='cwc-card-v'>{summary.safeFiles} 个</span>
              <span className='cwc-card-s'>{formatBytes(summary.safeBytes)} · 仍需你确认后才会删除</span>
            </button>
            <button type='button' className='cwc-card' onClick={onOpenOrphans} title='查看有变化的文件'>
              <span className='cwc-card-k'><span className='cwc-dot cwc-dot-review' aria-hidden='true' />有变化 · 需逐个确认</span>
              <span className='cwc-card-v'>{summary.reviewFiles} 个</span>
              <span className='cwc-card-s'>{formatBytes(summary.reviewBytes)} · 永远不会自动选中</span>
            </button>
            <button type='button' className='cwc-card' onClick={onOpenTrash} title='打开回收站'>
              <span className='cwc-card-k'><span className='cwc-dot cwc-dot-muted' aria-hidden='true' />回收站会话</span>
              <span className='cwc-card-v'>{typeof trashCount === 'number' ? trashCount : summary.trashSessions} 个</span>
              <span className='cwc-card-s'>可恢复；永久删除前先预览候选文件</span>
            </button>
            <button type='button' className='cwc-card' onClick={onOpenOrphans} title='查看无主文件'>
              <span className='cwc-card-k'><span className='cwc-dot cwc-dot-review' aria-hidden='true' />无主残留</span>
              <span className='cwc-card-v'>{summary.orphanSessions} 个会话</span>
              <span className='cwc-card-s'>可清理文件 {orphan.files} 个 · {formatBytes(orphan.bytes)}</span>
            </button>
          </div>
          <div className='cwc-ov-grid'>
            <section className='cwc-panel'>
              <h3 className='cwc-panel-title'>安全承诺</h3>
              <ol className='cwc-safety'>
                <li><b>先扫描、再计划、最后确认。</b>每一步都由你发起，不会在后台自动删除任何会话或文件。</li>
                <li><b>只有未改动文件才能批量选中。</b>有变化、基线缺失或需要逐个确认的文件永远不参与「选择全部未改动」。</li>
                <li><b>受保护文件不可勾选。</b>不属于工作区、位于工作区外、被共享、非普通文件或账本无法确认边界的，一律不进入计划。</li>
                <li><b>确认前不会执行。</b>取消、按 ESC 或关闭确认框都不会发出执行请求；执行后以服务端结果和清理记录为准。</li>
              </ol>
            </section>
            <section className='cwc-panel'>
              <div className='cwc-panel-head'>
                <h3 className='cwc-panel-title'>按项目分布</h3>
                <span className='cwc-legend'><span className='cwc-legend-item'><span className='cwc-dot cwc-dot-safe' aria-hidden='true' />未改动</span><span className='cwc-legend-item'><span className='cwc-dot cwc-dot-review' aria-hidden='true' />有变化</span></span>
              </div>
              {usage.length === 0 ? (
                <p className='cwc-note'>这次扫描没有发现可清理的候选文件。</p>
              ) : (
                <div className='cwc-usage'>
                  {usage.map((u) => {
                    const max = usage[0].totalBytes > 0 ? usage[0].totalBytes : 1
                    return (
                      <div className='cwc-usage-row' key={u.key}>
                        <span className='cwc-usage-name' title={u.cwd || '未归属工作区'}>{u.label}</span>
                        <span className='cwc-usage-track' role='img' aria-label={u.label + '：未改动 ' + formatBytes(u.safeBytes) + '，有变化 ' + formatBytes(u.reviewBytes)}>
                          {u.safeBytes > 0 ? <span className='cwc-usage-safe' style={{ width: (u.safeBytes / max * 100) + '%' }} /> : null}
                          {u.reviewBytes > 0 ? <span className='cwc-usage-review' style={{ width: (u.reviewBytes / max * 100) + '%' }} /> : null}
                        </span>
                        <span className='cwc-usage-bytes' title={u.safeFiles + ' 个未改动 · ' + u.reviewFiles + ' 个有变化'}>{formatBytes(u.totalBytes)}</span>
                      </div>
                    )
                  })}
                </div>
              )}
              <p className='cwc-note'>按工作区汇总候选文件大小；受保护和已不存在的文件不计入。</p>
            </section>
          </div>
          <div className='cwc-entries'>
            <button type='button' className='cwc-entry' onClick={onOpenOrphans}>
              <span className='cwc-entry-t'>清理无主文件{orphan.files > 0 ? <span className='cwc-entry-n'>{orphan.files} 个可清理</span> : null}</span>
              <span className='cwc-entry-d'>{orphan.sessions > 0 ? orphan.sessions + ' 个会话的台账已不存在，残留文件约 ' + formatBytes(orphan.bytes) + '；有变化或受保护的文件不会自动选中。' : '这次扫描没有发现无主残留会话。'}</span>
              <span className='cwc-entry-go'>查看无主文件 →</span>
            </button>
            <button type='button' className='cwc-entry' onClick={onOpenTrash}>
              <span className='cwc-entry-t'>查看回收站{(typeof trashCount === 'number' ? trashCount : summary.trashSessions) > 0 ? <span className='cwc-entry-n'>{typeof trashCount === 'number' ? trashCount : summary.trashSessions} 个会话</span> : null}</span>
              <span className='cwc-entry-d'>{(typeof trashCount === 'number' ? trashCount : summary.trashSessions) > 0 ? '仍可恢复的会话；要永久删除时，先预览候选文件再确认。' : '回收站里没有会话。删除会话后会先进入这里，可以恢复或彻底删除。'}</span>
              <span className='cwc-entry-go'>打开回收站 →</span>
            </button>
            <button type='button' className='cwc-entry' onClick={onOpenSessions}>
              <span className='cwc-entry-t'>管理会话</span>
              <span className='cwc-entry-d'>搜索、筛选、标签、归档、移动、收藏、导出与存储统计，原有会话管理功能都在。</span>
              <span className='cwc-entry-go'>进入会话工作台 →</span>
            </button>
          </div>
          <section className='cwc-panel'>
            <div className='cwc-panel-head'>
              <div>
                <h3 className='cwc-panel-title'>最近清理</h3>
                <p className='cwc-note'>来自服务端清理记录，按时间倒序，只显示真实执行过的结果。</p>
              </div>
              <div className='cwc-btnrow'>
                <button type='button' className='cwc-btn cwc-btn-ghost' onClick={reloadHistory} disabled={!!historyBusy}>{historyBusy ? '读取中…' : '刷新记录'}</button>
                <button type='button' className='cwc-btn' onClick={onOpenHistory}>全部清理记录</button>
              </div>
            </div>
            {historyError ? (
              <div className='cwc-alert cwc-alert-warn' role='alert'>
                <div className='cwc-alert-main'>读取清理记录失败：{describeCleanupError(historyError)}</div>
                <button type='button' className='cwc-btn' onClick={reloadHistory} disabled={!!historyBusy}>重试</button>
              </div>
            ) : null}
            {historyWarning ? <div className='cwc-alert cwc-alert-warn' role='status'><div className='cwc-alert-main'>{historyWarning}</div></div> : null}
            {historyBusy && historyItems.length === 0 && !historyError ? <p className='cwc-note'>正在读取清理记录…</p> : null}
            {!historyBusy && !historyError && historyLoaded !== false && historyItems.length === 0 ? <p className='cwc-note'>还没有清理记录。执行过一次清理后，这里会出现最近的结果。</p> : null}
            {recent.length > 0 ? (
              <ul className='cwc-recent'>
                {recent.map((it, i) => (
                  <li key={it.id || ('recent-' + i)} className='cwc-recent-row'>
                    <span className='cwc-recent-time'>{formatDateTime(it.at)}</span>
                    <StatusBadge status={it.status} />
                    <span className='cwc-recent-sum'>{historySummaryText(it)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  )
}

export function OrphanWorkspace({ scan, busy, error, onRescan, api, onExecuted, onOpenHistory }) {
  const [query, setQuery] = useState('')
  const [workspace, setWorkspace] = useState('')
  const [risk, setRisk] = useState('')
  const [ext, setExt] = useState('')
  const [sort, setSort] = useState('size-desc')
  const [selected, setSelected] = useState({})
  const [notice, setNotice] = useState(null)
  const [revealNote, setRevealNote] = useState(null)
  const [dialogReq, setDialogReq] = useState(null)
  const scanId = scan && scan.scanId ? scan.scanId : ''
  useEffect(() => { setSelected({}); setNotice(null); setRevealNote(null) }, [scanId])
  const rows = useMemo(() => orphanRows(scan), [scan])
  const stats = useMemo(() => orphanStats(scan), [scan])
  const counts = useMemo(() => countTiers(rows), [rows])
  const wsChoices = useMemo(() => workspaceChoices(rows), [rows])
  const extChoices = useMemo(() => extensionChoices(rows), [rows])
  const filtered = useMemo(() => sortFiles(filterOrphanFiles(rows, { query, risk, workspace, ext }), sort), [rows, query, risk, workspace, ext, sort])
  const groups = useMemo(() => groupFilesBySession(filtered), [filtered])
  const sel = selectionStats(rows, selected)
  const hasFilters = !!(query.trim() || workspace || risk || ext)
  const filteredSafe = filtered.filter((r) => isSelectable(r) && r.tier === 'safe').length
  const resetFilters = () => { setQuery(''); setWorkspace(''); setRisk(''); setExt(''); setNotice(null) }
  const onToggle = (row) => {
    const res = toggleSelection(selected, row, CLEANUP_MAX_FILES)
    if (res.changed) setSelected(res.selected)
    setNotice(res.notice || null)
  }
  const onSelectAllSafe = () => {
    const res = selectSafeIn(selected, filtered, CLEANUP_MAX_FILES)
    setSelected(res.selected)
    setNotice(res.notice || (res.added > 0 ? '已在当前筛选结果中选中 ' + res.added + ' 个未改动文件。' : '当前结果里没有可自动选中的未改动文件。'))
  }
  const onClear = () => { setSelected({}); setNotice(null) }
  const onGroupSafe = (groupFiles, allPicked) => {
    if (allPicked) {
      const next = Object.assign({}, selected)
      for (const r of groupFiles) { if (isSelectable(r) && r.tier === 'safe') delete next[fileKey(r)] }
      setSelected(next)
      setNotice(null)
      return
    }
    const res = selectSafeIn(selected, groupFiles, CLEANUP_MAX_FILES)
    setSelected(res.selected)
    setNotice(res.notice || (res.added > 0 ? '已在本组选中 ' + res.added + ' 个未改动文件。' : '本组没有可自动选中的未改动文件。'))
  }
  const openPlan = () => {
    const picked = selectedRows(rows, selected)
    if (!picked.length || !scan || !scan.scanId) return
    setNotice(null)
    setDialogReq({ mode: 'orphans', scanId: scan.scanId, rows: picked })
  }
  const canPlan = scanIsExecutable(scan) && sel.count > 0 && !sel.overLimit && !busy
  const planHint = !scanIsExecutable(scan) ? '扫描不完整或不可用，请先重新扫描' : sel.overLimit ? '选择超过上限，请减少到 ' + CLEANUP_MAX_FILES + ' 个以内' : sel.count === 0 ? '先勾选要清理的文件' : '列出将清理的文件并再次确认'
  return (
    <div className='cwc-view' aria-label='无主文件'>
      <RevealNotice note={revealNote} />
      <div className='cwc-view-head'>
        <div>
          <h3 className='cwc-h3'>无主文件</h3>
          <p className='cwc-desc'>这些残留文件来自归档台账，但对应会话的记录已经不在了。这里把它们作为证据列出来：只有未改动文件可以批量选中，有变化的必须逐个手动勾选，受保护和已不存在的文件不可选。</p>
        </div>
        <div className='cwc-btnrow'>
          <button type='button' className='cwc-btn' onClick={onRescan} disabled={!!busy}>{busy ? '扫描中…' : '重新扫描'}</button>
        </div>
      </div>
      {error ? (
        <div className='cwc-alert' role='alert'>
          <div className='cwc-alert-main'>
            <p className='cwc-alert-title'>{scan ? '重新扫描没有成功' : '读取扫描结果失败'}</p>
            <span>{describeCleanupError(error)}</span>{scan ? <span> 下面显示的是上一次成功扫描的结果，可能已经过时。</span> : null}
          </div>
          <button type='button' className='cwc-btn' onClick={onRescan} disabled={!!busy}>{busy ? '扫描中…' : '重试'}</button>
        </div>
      ) : null}
      {!scan && busy ? <OverviewSkeleton /> : null}
      {!scan && !busy && !error ? (
        <div className='cwc-empty'>
          <p className='cwc-empty-title'>还没有扫描结果</p>
          <p className='cwc-empty-text'>先扫描一次，看看有没有会话已不存在、却仍留在磁盘上的残留文件。</p>
          <button type='button' className='cwc-btn cwc-btn-primary' onClick={onRescan}>开始扫描</button>
        </div>
      ) : null}
      {scan ? (
        <>
          {!scanIsExecutable(scan) ? (
            <div className='cwc-alert cwc-alert-warn' role='alert'>
              <div className='cwc-alert-main'>
                <p className='cwc-alert-title'>本次扫描不完整，暂时不能清理</p>
                <span>{scan.available === false ? '当前环境无法完成后端扫描。' : '为避免误删，扫描不完整时服务端会拒绝执行清理。'}可以先查看已发现的内容，清理前请重新扫描成功。</span>
              </div>
              <button type='button' className='cwc-btn' onClick={onRescan} disabled={!!busy}>{busy ? '扫描中…' : '重新扫描'}</button>
            </div>
          ) : null}
          {scan.warnings && scan.warnings.length > 0 ? (
            <div className='cwc-alert cwc-alert-warn' role='status'>
              <div className='cwc-alert-main'>
                <p className='cwc-alert-title'>扫描提示（{scan.warnings.length}）</p>
                <ul className='cwc-warnlist'>{scan.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
              </div>
            </div>
          ) : null}
          <div className='cwc-orphan-head'>
            <div className='cwc-stat'><span className='cwc-stat-k'>无主会话</span><span className='cwc-stat-v'>{stats.sessions}</span></div>
            <div className='cwc-stat'><span className='cwc-stat-k'>可清理文件</span><span className='cwc-stat-v'>{stats.files} <small>/ 共 {stats.rows.length} 个</small></span></div>
            <div className='cwc-stat'><span className='cwc-stat-k'>预计可回收</span><span className='cwc-stat-v'>{formatBytes(stats.bytes)}</span></div>
            <div className='cwc-stat cwc-stat-safe'><span className='cwc-stat-k'><span className='cwc-dot cwc-dot-safe' aria-hidden='true' />未改动 · 可批量选</span><span className='cwc-stat-v'>{stats.safeFiles} <small>{formatBytes(stats.safeBytes)}</small></span></div>
            <div className='cwc-stat cwc-stat-review'><span className='cwc-stat-k'><span className='cwc-dot cwc-dot-review' aria-hidden='true' />有变化 · 逐个确认</span><span className='cwc-stat-v'>{stats.reviewFiles} <small>{formatBytes(stats.reviewBytes)}</small></span></div>
            <div className='cwc-stat'><span className='cwc-stat-k'>已选择</span><span className='cwc-stat-v'>{sel.count} <small>个 · {formatBytes(sel.bytes)}</small></span></div>
            <div className='cwc-stat-meta'>扫描于 {formatDateTime(scan.generatedAt)}<br />耗时 {formatDuration(scan.durationMs)} · 受保护 {stats.protectedFiles} 个 · 已不存在 {stats.goneFiles} 个</div>
          </div>
          {stats.rows.length === 0 ? (
            <div className='cwc-empty'>
              <p className='cwc-empty-title'>没有发现无主文件</p>
              <p className='cwc-empty-text'>这次扫描没有找到「会话记录已不存在、台账却还留着文件」的残留。若刚删过会话或文件，可以重新扫描确认。</p>
            </div>
          ) : (
            <>
              <div className='cwc-tools'>
                <div className='cwc-field cwc-field-search'>
                  <label htmlFor='cwc-orphan-q'>搜索</label>
                  <input id='cwc-orphan-q' type='search' value={query} placeholder='文件名、路径、会话标题或 ID' onChange={(e) => setQuery(e.target.value)} />
                </div>
                <div className='cwc-field'>
                  <label htmlFor='cwc-orphan-ws'>工作区</label>
                  <select id='cwc-orphan-ws' value={workspace} onChange={(e) => setWorkspace(e.target.value)}>
                    <option value=''>全部工作区</option>
                    {wsChoices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div className='cwc-field'>
                  <label htmlFor='cwc-orphan-risk'>风险状态</label>
                  <select id='cwc-orphan-risk' value={risk} onChange={(e) => setRisk(e.target.value)}>
                    <option value=''>全部状态（{rows.length}）</option>
                    <option value='safe'>未改动（{counts.safe}）</option>
                    <option value='review'>有变化 · 需确认（{counts.review}）</option>
                    <option value='protected'>受保护（{counts.protected}）</option>
                    <option value='gone'>已不存在（{counts.gone}）</option>
                  </select>
                </div>
                <div className='cwc-field'>
                  <label htmlFor='cwc-orphan-ext'>文件类型</label>
                  <select id='cwc-orphan-ext' value={ext} onChange={(e) => setExt(e.target.value)}>
                    <option value=''>全部类型</option>
                    {extChoices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div className='cwc-field'>
                  <label htmlFor='cwc-orphan-sort'>排序</label>
                  <select id='cwc-orphan-sort' value={sort} onChange={(e) => setSort(e.target.value)}>
                    <option value='size-desc'>大小：从大到小</option>
                    <option value='name-asc'>文件名：A → Z</option>
                    <option value='latest-desc'>修改时间：从新到旧</option>
                  </select>
                </div>
              </div>
              <div className='cwc-selbar'>
                <button type='button' className='cwc-btn cwc-btn-primary' onClick={onSelectAllSafe} disabled={filteredSafe === 0 || !!busy} title={filteredSafe === 0 ? '当前筛选结果里没有可自动选中的未改动文件' : '只选当前筛选结果里的未改动文件，不含有变化、受保护和已不存在的文件'}>选择全部未改动（当前结果 {filteredSafe} 个）</button>
                <button type='button' className='cwc-btn' onClick={onClear} disabled={sel.count === 0 || !!busy}>取消已选</button>
                {hasFilters ? <button type='button' className='cwc-btn cwc-btn-ghost' onClick={resetFilters}>清除筛选</button> : null}
                <span className='cwc-selbar-info'>已选 {sel.count} / {CLEANUP_MAX_FILES} 个文件 · {formatBytes(sel.bytes)}（未改动 {sel.safeCount} 个 · 有变化 {sel.reviewCount} 个）· 当前显示 {filtered.length} / {rows.length} 个</span>
              </div>
              {notice ? <div className='cwc-alert cwc-alert-info' role='status'><div className='cwc-alert-main'>{notice}</div></div> : null}
              {groups.length === 0 ? (
                <div className='cwc-empty'>
                  <p className='cwc-empty-title'>当前筛选下没有文件</p>
                  <p className='cwc-empty-text'>换一个关键词或清除筛选条件再看看。</p>
                  <button type='button' className='cwc-btn' onClick={resetFilters}>清除筛选</button>
                </div>
              ) : (
                <div className='cwc-groups'>
                  {groups.map((g) => {
                    const safeFiles = g.files.filter((r) => isSelectable(r) && r.tier === 'safe')
                    const allPicked = safeFiles.length > 0 && safeFiles.every((r) => selected[fileKey(r)] === true)
                    return (
                      <section className='cwc-group' key={g.sessionId || g.title || 'orphan-group'}>
                        <div className='cwc-group-head'>
                          <span className='cwc-group-title' title={g.title || '未命名会话'}>{g.title || '未命名会话'}</span>
                          <span className='cwc-group-cwd' title={g.cwd || '未归属工作区'}>{g.cwd || '未归属工作区'}</span>
                          <span className='cwc-group-chips'>
                            {g.counts.safe > 0 ? <span className='cwc-badge cwc-badge-safe'>未改动 {g.counts.safe}</span> : null}
                            {g.counts.review > 0 ? <span className='cwc-badge cwc-badge-review'>有变化 {g.counts.review}</span> : null}
                            {g.counts.protected > 0 ? <span className='cwc-badge cwc-badge-protected'>受保护 {g.counts.protected}</span> : null}
                            {g.counts.gone > 0 ? <span className='cwc-badge cwc-badge-gone'>已不存在 {g.counts.gone}</span> : null}
                            {g.ledgerPresent ? <span className='cwc-badge cwc-badge-info'>账本仍在</span> : null}
                          </span>
                          <button type='button' className='cwc-btn' onClick={() => onGroupSafe(g.files, allPicked)} disabled={safeFiles.length === 0 || !!busy} title={safeFiles.length === 0 ? '本组没有可自动选中的未改动文件' : '只选本组未改动文件'}>{allPicked ? '取消本组未改动' : '选中本组未改动（' + safeFiles.length + '）'}</button>
                        </div>
                        <div className='cwc-files'>
                          {g.files.map((row) => {
                            const selectable = isSelectable(row)
                            const key = fileKey(row)
                            const checked = selected[key] === true && selectable
                            const meta = tierMeta(row.tier)
                            const cls = 'cwc-file cwc-file-' + row.tier + (checked ? ' cwc-file-on' : '') + (selectable ? '' : ' cwc-file-off')
                            return (
                              <div key={key} className={cls} title={selectable ? undefined : meta.hint}>
                                <label className='cwc-file-hit'>
                                <input type='checkbox' className='cwc-file-check' checked={checked} disabled={!selectable} onChange={() => onToggle(row)} aria-label={(selectable ? '选择 ' : '不可选择：') + meta.label + '文件 ' + (row.name || row.path)} />
                                <span className='cwc-file-main'>
                                  <span className='cwc-file-top'>
                                    <span className='cwc-file-name'>{row.name || row.path || '未命名文件'}</span>
                                    <TierBadge tier={row.tier} />
                                    <span className='cwc-file-size'>{row.sizeNow != null ? formatBytes(row.sizeNow) : '大小未知'}</span>
                                  </span>
                                  <span className='cwc-file-path'>{row.path || '路径未知'}</span>
                                  <span className='cwc-file-reason'>{reasonText(row.reason)}{row.sharedWith && row.sharedWith.length > 0 ? '（共享会话：' + row.sharedWith.join('、') + '）' : ''}</span>
                                </span>
                                </label>
                                {row.path ? <FolderRevealButton api={api} path={row.path} onResult={setRevealNote} /> : null}
                              </div>
                            )
                          })}
                        </div>
                      </section>
                    )
                  })}
                </div>
              )}
              <div className='cwc-actionbar'>
                <div className='cwc-actionbar-info'>已选 <strong>{sel.count}</strong> 个文件（未改动 {sel.safeCount} · 有变化 {sel.reviewCount}，上限 {CLEANUP_MAX_FILES}）· 预计释放 <strong>{formatBytes(sel.bytes)}</strong></div>
                <div className='cwc-btnrow'>
                  {sel.count > 0 ? <button type='button' className='cwc-btn cwc-btn-ghost' onClick={onClear} disabled={!!busy}>清空选择</button> : null}
                  <button type='button' className='cwc-btn cwc-btn-primary' onClick={openPlan} disabled={!canPlan} title={planHint}>生成清理计划…</button>
                </div>
              </div>
            </>
          )}
        </>
      ) : null}
      {dialogReq && api ? (
        <CleanupPlanDialog
          key={dialogReq.scanId}
          mode='orphans'
          request={dialogReq}
          api={api}
          onClose={() => setDialogReq(null)}
          onExecuted={onExecuted}
          onRescan={onRescan}
          onOpenHistory={onOpenHistory}
        />
      ) : null}
    </div>
  )
}

export function TrashWorkspace({ trash, trashSettings, trashBusy, trashCheck, canPurge, canRestoreTrash, onRetention, onVerify, onRestore, onPurge }) {
  const items = Array.isArray(trash) ? trash : []
  const busy = trashBusy !== null && trashBusy !== undefined
  const purgeAllowed = !canPurge || canPurge.available !== false
  const restoreAllowed = !canRestoreTrash || canRestoreTrash.available !== false
  const check = trashCheck || null
  const days = trashSettings && trashSettings.retentionDays != null ? trashSettings.retentionDays : 0
  const knownDays = [0, 7, 30, 90].map(String)
  const purgeAllHint = !purgeAllowed ? (canPurge && canPurge.reason) || '当前 DSH 版本不支持物理删除' : items.length === 0 ? '回收站里没有会话' : '先预览残留文件、生成清理计划并确认，再永久删除'
  return (
    <div className='cwc-view' aria-label='回收站'>
      <div className='cwc-view-head'>
        <div>
          <h3 className='cwc-h3'>回收站{items.length > 0 ? ' · ' + items.length + ' 个会话' : ''}</h3>
          <p className='cwc-desc'>软删除的会话先进入这里，仍可恢复。永久删除不可恢复：清理中心会先扫描候选残留文件、生成计划，再由你确认执行，并把结果写入清理记录。</p>
        </div>
      </div>
      <div className='cwc-panel'>
        <div className='cwc-trash-tools'>
          <label className='cwc-inline'>自动清理保留天数
            <select value={String(days)} disabled={busy} onChange={(e) => onRetention(e.target.value)} aria-label='自动清理保留天数'>
              <option value='0'>不自动清理</option>
              <option value='7'>保留 7 天</option>
              <option value='30'>保留 30 天</option>
              <option value='90'>保留 90 天</option>
              {knownDays.indexOf(String(days)) === -1 ? <option value={String(days)}>保留 {days} 天</option> : null}
            </select>
          </label>
          <button type='button' className='cwc-btn' onClick={onVerify} disabled={busy}>{trashBusy === '__verify' ? '校验中…' : '校验日志完整性'}</button>
          <button type='button' className='cwc-btn cwc-btn-danger' onClick={() => onPurge('__all')} disabled={busy || items.length === 0 || !purgeAllowed} aria-disabled={items.length === 0 || !purgeAllowed} title={purgeAllHint}>永久删除全部回收站会话…</button>
        </div>
        <p className='cwc-note'>回收站是软删除：日志仍留在原工作区目录，移入这里本身不会释放磁盘空间。永久删除时，先由你决定是否把台账里的残留文件一并加入计划；不勾选任何候选文件时只删除会话日志。</p>
        {!purgeAllowed ? (
          <div className='cwc-alert cwc-alert-info' role='status'><div className='cwc-alert-main'>{(canPurge && canPurge.reason) || '当前 DSH 版本不支持物理删除'}。回收站条目会一直保留，可随时恢复；当前版本下移入回收站不会释放磁盘空间。</div></div>
        ) : null}
        {check ? (
          <div className={'cwc-alert ' + (check.missing > 0 ? '' : 'cwc-alert-info')} role='status'><div className='cwc-alert-main'>{check.missing > 0 ? '校验发现问题：' : '校验完成：'}{check.healthy != null ? check.healthy : 0} 条正常，{check.missing != null ? check.missing : 0} 条日志缺失，{check.unverified != null ? check.unverified : 0} 条无法直接核验。</div></div>
        ) : null}
      </div>
      {items.length === 0 ? (
        <div className='cwc-empty'>
          <p className='cwc-empty-title'>回收站是空的</p>
          <p className='cwc-empty-text'>在「会话」工作台归档或删除的会话会先进入这里，可以随时恢复；要彻底释放空间时再永久删除。</p>
        </div>
      ) : (
        <ul className='cwc-trash-list'>
          {items.map((t) => (
            <li key={t.sessionId} className='cwc-trash-row'>
              <div className='cwc-trash-main'>
                <span className='cwc-trash-title'>{t.title || '未命名会话'}</span>
                <span className='cwc-trash-meta'><span>删除于 {formatDateTime(t.deletedAt)}</span><span className='cwc-trash-id' title={t.sessionId}>{t.sessionId}</span></span>
              </div>
              <div className='cwc-trash-acts'>
                <button type='button' className='cwc-btn' onClick={() => onRestore(t.sessionId)} disabled={busy || !restoreAllowed} title={!restoreAllowed ? (canRestoreTrash && canRestoreTrash.reason) || '当前 DSH 版本不支持恢复回收站会话' : '恢复到删除前的位置与归档状态'}>{trashBusy === t.sessionId ? '恢复中…' : '恢复'}</button>
                <button type='button' className='cwc-btn cwc-btn-danger' onClick={() => onPurge(t.sessionId)} disabled={busy || !purgeAllowed} title={!purgeAllowed ? (canPurge && canPurge.reason) || '当前 DSH 版本不支持物理删除' : '先预览候选文件、生成清理计划并确认，再永久删除'}>{trashBusy === t.sessionId ? '处理中…' : '永久删除…'}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ResultDetails({ result, api }) {
  const [revealNote, setRevealNote] = useState(null)
  useEffect(() => { setRevealNote(null) }, [result])
  if (!result) return null
  const c = result.counts || {}
  return (
    <>
      <RevealNotice note={revealNote} />
      <dl className='cwc-kv'>
        <div><dt>删除会话</dt><dd>{c.purgeSessions || 0}</dd></div>
        <div><dt>清理文件</dt><dd>{c.cleanedFiles || 0}</dd></div>
        <div><dt>释放空间</dt><dd>{formatBytes(c.freedBytes || 0)}</dd></div>
        <div><dt>跳过文件</dt><dd>{c.skippedFiles || 0}</dd></div>
        <div><dt>失败文件</dt><dd>{c.failedFiles || 0}</dd></div>
        <div><dt>移除账本</dt><dd>{c.removedLedgers || 0}</dd></div>
        <div><dt>失败账本</dt><dd>{c.failedLedgers || 0}</dd></div>
        <div><dt>耗时</dt><dd>{formatDuration(result.durationMs)}</dd></div>
      </dl>
      {result.id || result.at ? <p className='cwc-note'>执行时间 {formatDateTime(result.at)}{result.id ? <> · 记录编号 <span className='cwc-mono'>{result.id}</span></> : null}</p> : null}
      {result.warnings && result.warnings.length > 0 ? (
        <div role='status'>
          <p className='cwc-subhead'>服务端提示（{result.warnings.length}）</p>
          <ul className='cwc-warnlist'>{result.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
        </div>
      ) : null}
      {result.sessions && result.sessions.length > 0 ? (
        <div>
          <p className='cwc-subhead'>会话（{result.sessions.length}）</p>
          <ul className='cwc-list'>
            {result.sessions.map((s, i) => (
              <li key={(s.sessionId || 's') + '-' + i} className='cwc-list-row'>
                <StatusBadge status={s.status} />
                <span className='cwc-list-name'>{s.title || '未命名会话'}</span>
                <span className='cwc-mono'>{s.sessionId}</span>
                {s.error ? <span>错误：{s.error}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {result.items && result.items.length > 0 ? (
        <div>
          <p className='cwc-subhead'>文件（{result.items.length}）</p>
          <ul className='cwc-list'>
            {result.items.map((it, i) => (
              <li key={(it.sessionId || 'f') + '-' + i} className='cwc-list-row'>
                <StatusBadge status={it.status} />
                <span className='cwc-list-name'>{it.name || it.path || '未命名文件'}</span>
                {it.reason ? <span>{reasonText(it.reason)}</span> : null}
                {it.error ? <span>错误：{it.error}</span> : null}
                {it.path ? <span className='cwc-mono'>{it.path}</span> : null}
                {it.path && api ? <FolderRevealButton api={api} path={it.path} onResult={setRevealNote} /> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {result.ledgers && result.ledgers.length > 0 ? (
        <div>
          <p className='cwc-subhead'>无主账本（{result.ledgers.length}）</p>
          <ul className='cwc-list'>
            {result.ledgers.map((l, i) => (
              <li key={(l.sessionId || 'l') + '-' + i} className='cwc-list-row'>
                <StatusBadge status={l.status} />
                <span className='cwc-mono'>{l.sessionId}</span>
                {l.error ? <span>错误：{l.error}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  )
}

export function HistoryView({ items, busy, error, loaded, warning, onReload, api }) {
  const list = Array.isArray(items) ? items : []
  const [expanded, setExpanded] = useState({})
  const [exportNote, setExportNote] = useState(null)
  const reload = onReload || (() => {})
  const toggle = (key) => {
    setExpanded((prev) => {
      const next = Object.assign({}, prev)
      if (next[key]) delete next[key]
      else next[key] = true
      return next
    })
  }
  const exportJson = () => {
    if (list.length === 0) return
    try {
      const text = historyToJSON(list)
      const blob = new Blob([text], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = historyExportFilename()
      a.style.display = 'none'
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => { try { URL.revokeObjectURL(url) } catch (e) {} }, 1500)
      setExportNote('已生成 JSON 导出文件（' + list.length + ' 条记录），请查看浏览器下载。')
    } catch (e) {
      setExportNote('导出失败：当前环境无法生成下载文件。')
    }
  }
  return (
    <div className='cwc-view' aria-label='清理记录'>
      <div className='cwc-view-head'>
        <div>
          <h3 className='cwc-h3'>清理记录</h3>
          <p className='cwc-desc'>服务端记录的每一次清理执行结果，按时间从新到旧排列（最多保留最近 100 条）。展开任意一条可以看到每个会话、文件和账本的结局，以及跳过或失败的原因；记录为空时不会编造历史。</p>
        </div>
        <div className='cwc-btnrow'>
          <button type='button' className='cwc-btn' onClick={reload} disabled={!!busy}>{busy ? '读取中…' : '刷新记录'}</button>
          <button type='button' className='cwc-btn cwc-btn-primary' onClick={exportJson} disabled={list.length === 0} title={list.length === 0 ? '还没有可导出的清理记录' : '把当前显示的清理记录导出为 JSON 文件'}>导出 JSON</button>
        </div>
      </div>
      {warning ? <div className='cwc-alert cwc-alert-warn' role='status'><div className='cwc-alert-main'>{warning}</div></div> : null}
      {error ? (
        <div className='cwc-alert' role='alert'>
          <div className='cwc-alert-main'><p className='cwc-alert-title'>读取清理记录失败</p><span>{describeCleanupError(error)}</span>{list.length > 0 ? <span> 下面仍是上一次成功读取的记录。</span> : null}</div>
          <button type='button' className='cwc-btn' onClick={reload} disabled={!!busy}>{busy ? '读取中…' : '重试'}</button>
        </div>
      ) : null}
      {exportNote ? <div className='cwc-alert cwc-alert-info' role='status'><div className='cwc-alert-main'>{exportNote}</div></div> : null}
      {busy && list.length === 0 ? <p className='cwc-note' role='status'>正在读取清理记录…</p> : null}
      {!busy && !error && loaded !== false && list.length === 0 ? (
        <div className='cwc-empty'>
          <p className='cwc-empty-title'>还没有清理记录</p>
          <p className='cwc-empty-text'>在「无主文件」或「回收站」确认执行清理后，服务端会记录每一次结果，并显示在这里，可展开查看或导出 JSON。</p>
        </div>
      ) : null}
      {list.length > 0 ? (
        <div className='cwc-hist'>
          {list.map((item, idx) => {
            const key = (item.id || ('idx-' + idx)) + ':' + idx
            const open = expanded[key] === true
            const bodyId = 'cwc-hist-body-' + idx
            const trouble = resultHasTrouble(item)
            return (
              <article key={key} className={'cwc-hist-item' + (open ? ' cwc-hist-open' : '')}>
                <button type='button' className='cwc-hist-head' aria-expanded={open} aria-controls={bodyId} onClick={() => toggle(key)}>
                  <span className='cwc-hist-when'>{formatDateTime(item.at)}</span>
                  <StatusBadge status={item.status} />
                  <span className='cwc-hist-sum'>{historySummaryText(item)}{trouble ? ' · 展开查看跳过、失败原因或提示' : ''}</span>
                  <span className='cwc-hist-chev' aria-hidden='true'>▼</span>
                </button>
                {open ? <div className='cwc-hist-body' id={bodyId}><ResultDetails result={item} api={api} /></div> : null}
              </article>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

function FilePickRow({ row, checked, onToggle, api, onResult }) {
  const selectable = isSelectable(row)
  const active = checked === true && selectable
  const meta = tierMeta(row.tier)
  const cls = 'cwc-file cwc-file-' + row.tier + (active ? ' cwc-file-on' : '') + (selectable ? '' : ' cwc-file-off')
  return (
    <div className={cls} title={selectable ? undefined : meta.hint}>
      <label className='cwc-file-hit'>
      <input type='checkbox' className='cwc-file-check' checked={active} disabled={!selectable} onChange={() => onToggle(row)} aria-label={(selectable ? '选择 ' : '不可选择：') + meta.label + '文件 ' + (row.name || row.path)} />
      <span className='cwc-file-main'>
        <span className='cwc-file-top'>
          <span className='cwc-file-name'>{row.name || row.path || '未命名文件'}</span>
          <TierBadge tier={row.tier} />
          <span className='cwc-file-size'>{row.sizeNow != null ? formatBytes(row.sizeNow) : '大小未知'}</span>
        </span>
        <span className='cwc-file-path'>{row.path || '路径未知'}</span>
        <span className='cwc-file-reason'>{reasonText(row.reason)}</span>
      </span>
      </label>
      {row.path ? <FolderRevealButton api={api} path={row.path} onResult={onResult} /> : null}
    </div>
  )
}

export function CleanupPlanDialog({ mode, request, api, onClose, onExecuted, onRescan, onOpenHistory }) {
  const isPurge = mode === 'purge'
  const req = request || {}
  const [phase, setPhase] = useState(isPurge ? 'load' : 'planning')
  const [cand, setCand] = useState(null)
  const [picked, setPicked] = useState({})
  const [notice, setNotice] = useState(null)
  const [withLedgers, setWithLedgers] = useState(false)
  const [plan, setPlan] = useState(null)
  const [confirmReview, setConfirmReview] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const [revealNote, setRevealNote] = useState(null)
  const [historyWarning, setHistoryWarning] = useState(null)
  const dialogRef = useRef(null)
  const headingRef = useRef(null)
  const prevFocusRef = useRef(null)
  const aliveRef = useRef(true)
  const busyRef = useRef(false)
  const planSeqRef = useRef(0)
  const closeRef = useRef(null)
  const ledgerIds = useMemo(() => {
    if (isPurge || !Array.isArray(req.rows)) return []
    const seen = new Set()
    const out = []
    for (const r of req.rows) {
      if (r && r.groupStatus === 'orphan' && r.ledgerPresent === true && r.sessionId && !seen.has(r.sessionId)) { seen.add(r.sessionId); out.push(r.sessionId) }
    }
    return out
  }, [])

  useEffect(() => {
    aliveRef.current = true
    return () => { aliveRef.current = false }
  }, [])

  const startPurgeLoad = async (force) => {
    if (busyRef.current) return
    busyRef.current = true
    planSeqRef.current++
    setPhase('load'); setError(null); setNotice(null); setCand(null); setPicked({}); setConfirmReview(false)
    try {
      const raw = await api.scan(force === true)
      if (!aliveRef.current) return
      const scan = normalizeScan(raw)
      if (!scan) { setError({ code: 'BAD_RESPONSE', where: force ? 'reload' : 'load', text: '扫描结果无法识别，没有执行任何删除。请重试。' }); setPhase('error'); return }
      const ids = Array.isArray(req.purgeSessionIds) ? req.purgeSessionIds : []
      const groups = scan.groups.filter((g) => ids.indexOf(g.sessionId) !== -1)
      const rows = groups.flatMap((g) => g.files)
      setCand({ scan, groups, rows })
      setPicked({})
      setPhase('pick')
    } catch (e) {
      if (aliveRef.current) { setError({ code: cleanupErrorCode(e), where: force ? 'reload' : 'load', text: describeCleanupError(e) }); setPhase('error') }
    } finally { busyRef.current = false }
  }

  const runPlan = async (useLedgers) => {
    if (busyRef.current) return
    const scanId = isPurge ? (cand && cand.scan ? cand.scan.scanId : '') : (req.scanId || '')
    const cleanup = isPurge ? buildCleanupList(selectedRows(cand ? cand.rows : [], picked)) : buildCleanupList(req.rows || [])
    const body = isPurge
      ? buildPlanRequest({ scanId, purgeSessionIds: req.purgeSessionIds || [], cleanup })
      : buildPlanRequest({ scanId, cleanup, removeOrphanLedgerIds: useLedgers === true ? ledgerIds : [] })
    const invalid = validatePlanRequest(body)
    if (invalid) { setNotice(invalid); return }
    const seq = ++planSeqRef.current
    busyRef.current = true
    setPhase('planning'); setError(null); setNotice(null); setConfirmReview(false)
    try {
      const raw = await api.plan(body)
      if (!aliveRef.current || seq !== planSeqRef.current) return
      const p = normalizePlan(raw && raw.plan ? raw.plan : raw)
      if (!p) { setError({ code: 'BAD_RESPONSE', where: 'plan', text: '服务端返回的清理计划无法识别，没有执行任何清理。请重试。' }); setPhase('error'); return }
      setPlan(p)
      setPhase('review')
    } catch (e) {
      if (!aliveRef.current || seq !== planSeqRef.current) return
      setError({ code: cleanupErrorCode(e), where: 'plan', text: describeCleanupError(e) })
      setPhase('error')
    } finally { busyRef.current = false }
  }

  useEffect(() => {
    if (isPurge) startPurgeLoad(false)
    else runPlan(false)
  }, [])

  const close = () => {
    if (phase === 'executing') return
    if (phase === 'planning' || phase === 'load') { planSeqRef.current++; busyRef.current = false }
    onClose()
  }
  closeRef.current = close

  // 背景 inert：对话框在设置页的树内渲染，不能只给某一个固定父节点加 inert。
  // 沿 dialog → body 的祖先链，把每一层不在当前对话框分支上的兄弟子树都标成
  // inert + aria-hidden；关闭时逐一还原原值（不碰原本就有的 inert / aria-hidden）。
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || typeof document === 'undefined') return undefined
    // 必须在给背景加 inert 之前记住打开前的焦点：inert 可能让浏览器立刻移走焦点。
    prevFocusRef.current = document.activeElement
    const changed = []
    let node = dialog
    while (node && node !== document.body) {
      const parent = node.parentElement
      if (!parent) break
      for (const sib of Array.from(parent.children)) {
        if (sib === node) continue
        changed.push({ el: sib, hadInert: sib.hasAttribute('inert'), prevInert: sib.inert, prevAria: sib.getAttribute('aria-hidden') })
        sib.setAttribute('inert', '')
        try { sib.inert = true } catch (e) {}
        sib.setAttribute('aria-hidden', 'true')
      }
      node = parent
    }
    return () => {
      for (const item of changed) {
        const el = item.el
        if (!item.hadInert) { el.removeAttribute('inert'); try { el.inert = item.prevInert === true } catch (e) {} }
        if (item.prevAria === null) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', item.prevAria)
      }
      // 背景恢复可交互后再把焦点还给打开它的控件（若该控件仍挂载）。
      const prev = prevFocusRef.current
      if (prev && typeof prev.focus === 'function') { try { if (!document.contains || document.contains(prev)) prev.focus() } catch (e) {} }
    }
  }, [])

  // 每次进入新阶段都把焦点移到对话框标题（tabIndex=-1 只可编程聚焦），
  // 让读屏用户听到「生成计划 → 确认 → 执行中 → 结果 / 错误」的变化。
  useEffect(() => {
    setRevealNote(null)
    const el = headingRef.current
    if (el && typeof el.focus === 'function') { try { el.focus({ preventScroll: true }) } catch (e) { try { el.focus() } catch (e2) {} } }
  }, [phase])

  // 键盘：ESC 关闭（执行中由 close 拦截）；Tab / Shift+Tab 在对话框的可聚焦
  // 控件间循环，焦点意外跑到外面也拉回第一个 / 最后一个控件。
  useEffect(() => {
    const focusables = () => {
      const root = dialogRef.current
      if (!root) return []
      return Array.from(root.querySelectorAll('button, [href], input, select, textarea, [tabindex]')).filter((el) => {
        if (el.disabled || el.hidden) return false
        if (el.getAttribute('tabindex') === '-1') return false
        if (el.getAttribute('aria-hidden') === 'true') return false
        if (el.tagName === 'INPUT' && el.type === 'hidden') return false
        return true
      })
    }
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); if (closeRef.current) closeRef.current(); return }
      if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return
      const root = dialogRef.current
      if (!root) return
      const list = focusables()
      if (list.length === 0) { e.preventDefault(); if (typeof root.focus === 'function') { try { root.focus() } catch (err) {} } return }
      const idx = list.indexOf(document.activeElement)
      const next = e.shiftKey ? (idx <= 0 ? list[list.length - 1] : list[idx - 1]) : (idx === -1 || idx === list.length - 1 ? list[0] : list[idx + 1])
      e.preventDefault()
      if (next && typeof next.focus === 'function') { try { next.focus() } catch (err) {} }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const togglePick = (row) => {
    const res = toggleSelection(picked, row, CLEANUP_MAX_FILES)
    if (res.changed) setPicked(res.selected)
    setNotice(res.notice || null)
  }
  const pickAllSafe = () => {
    const res = selectSafeIn(picked, cand ? cand.rows : [], CLEANUP_MAX_FILES)
    setPicked(res.selected)
    setNotice(res.notice || (res.added > 0 ? '已选中 ' + res.added + ' 个未改动文件。' : '没有可自动选中的未改动文件。'))
  }
  const clearPicked = () => { setPicked({}); setNotice(null) }

  const execute = async () => {
    if (!plan || busyRef.current) return
    if (!canSendExecute(plan, confirmReview)) return
    busyRef.current = true
    setError(null)
    setPhase('executing')
    try {
      const raw = await api.execute(buildExecuteBody(plan, confirmReview))
      if (!aliveRef.current) return
      const payload = raw && raw.result ? raw.result : raw
      const res = payload && typeof payload === 'object' && payload.counts && Array.isArray(payload.items) ? normalizeResult(payload) : null
      if (!res) { const bad = new Error('服务端返回的执行结果无法识别'); bad.code = 'BAD_RESPONSE'; throw bad }
      const warning = raw && raw.historyWarning ? String(raw.historyWarning) : null
      setResult(res)
      setHistoryWarning(warning)
      setPhase('done')
      if (onExecuted) onExecuted(res, { historyWarning: warning })
    } catch (e) {
      if (!aliveRef.current) return
      const where = 'execute'
      const code = cleanupErrorCode(e)
      setError({ code, where, text: describeCleanupError(e) })
      if (isUncertainCleanupError(code)) {
        try { if (onExecuted) onExecuted(null, { uncertain: true, error: e }) } catch (_) {}
      }
      setPhase('error')
    } finally { busyRef.current = false }
  }

  const ids = Array.isArray(req.purgeSessionIds) ? req.purgeSessionIds : []
  const titles = req.titles && typeof req.titles === 'object' ? req.titles : {}
  const candRows = cand ? cand.rows : []
  const candSel = selectionStats(candRows, picked)
  const candSafe = candRows.filter((r) => isSelectable(r) && r.tier === 'safe').length
  const candOk = !!(cand && scanIsExecutable(cand.scan))
  const planGroups = plan ? groupFilesBySession(plan.items) : []
  const planReviewCount = plan ? plan.items.filter((r) => r.tier === 'review').length : 0
  const canExecute = plan ? canSendExecute(plan, confirmReview) : false
  const errCode = error ? error.code : ''
  const errWhere = error ? error.where : ''
  const errStale = isStaleCleanupError(errCode)
  const errBusy = isBusyCleanupError(errCode)
  const errUncertain = errWhere === 'execute' && isUncertainCleanupError(errCode)
  const errReview = errCode === 'DSM_CLEANUP_REVIEW_REQUIRED'
  const title = phase === 'done' ? '清理结果' : phase === 'error' ? (errUncertain ? '执行结果未知' : errWhere === 'execute' ? '清理没有执行' : '操作没有完成') : phase === 'review' || phase === 'executing' ? (isPurge ? '确认永久删除' : '确认清理计划') : isPurge ? '永久删除回收站会话' : '生成清理计划'

  return (
    <div className='cwc-backdrop' onClick={(e) => { if (e.target === e.currentTarget) close() }}>
      <div ref={dialogRef} className='cwc-dialog' role='dialog' aria-modal='true' aria-labelledby='cwc-plan-title' tabIndex={-1}>
        <div className='cwc-dialog-head'>
          <h3 id='cwc-plan-title' ref={headingRef} tabIndex={-1} className='cwc-dialog-title'>{title}</h3>
          <button type='button' className='cwc-dialog-x' aria-label='关闭' title={phase === 'executing' ? '清理执行中，暂不能关闭' : '关闭'} onClick={close} disabled={phase === 'executing'}>×</button>
        </div>
        <div className='cwc-dialog-body'>
          <RevealNotice note={revealNote} />
          {phase === 'load' ? (
            <p className='cwc-note' role='status'>正在读取最新扫描结果，确认这些回收站会话还残留哪些文件…</p>
          ) : null}

          {phase === 'pick' && cand ? (
            <>
              <p className='cwc-desc'>即将永久删除以下 <strong>{ids.length}</strong> 个回收站会话，删除后无法恢复。若要把残留文件一并清理，请在下面显式勾选；不勾选则只删除会话日志。</p>
              <div className='cwc-scroll'>
                <ul className='cwc-list'>
                  {ids.map((sid) => (
                    <li key={sid} className='cwc-list-row'><span className='cwc-list-name'>{titles[sid] || '未命名会话'}</span><span className='cwc-mono'>{sid}</span></li>
                  ))}
                </ul>
              </div>
              {!candOk ? (
                <div className='cwc-alert cwc-alert-warn' role='alert'>
                  <div className='cwc-alert-main'><p className='cwc-alert-title'>扫描不完整，暂时不能生成清理计划</p><span>为避免误删，服务端会拒绝执行不完整扫描产生的计划。请先重新扫描。</span></div>
                  <button type='button' className='cwc-btn' onClick={() => startPurgeLoad(true)}>重新扫描</button>
                </div>
              ) : null}
              {cand.groups.length === 0 ? (
                <p className='cwc-note'>扫描里没有找到这些会话的残留文件，可以直接只删除会话日志。</p>
              ) : (
                <>
                  <p className='cwc-subhead'>可一并清理的残留文件（可选，共 {candRows.length} 个）</p>
                  <div className='cwc-selbar'>
                    <button type='button' className='cwc-btn cwc-btn-primary' onClick={pickAllSafe} disabled={candSafe === 0}>选择全部未改动（{candSafe} 个）</button>
                    <button type='button' className='cwc-btn' onClick={clearPicked} disabled={candSel.count === 0}>取消已选</button>
                    <span className='cwc-selbar-info'>已选 {candSel.count} / {CLEANUP_MAX_FILES} 个 · {formatBytes(candSel.bytes)}（未改动 {candSel.safeCount} 个 · 有变化 {candSel.reviewCount} 个）</span>
                  </div>
                  {notice ? <div className='cwc-alert cwc-alert-info' role='status'><div className='cwc-alert-main'>{notice}</div></div> : null}
                  <div className='cwc-scroll'>
                    <div className='cwc-groups'>
                      {cand.groups.map((g) => (
                        <section key={g.sessionId} className='cwc-group'>
                          <div className='cwc-group-head'>
                            <span className='cwc-group-title' title={g.title || '未命名会话'}>{g.title || '未命名会话'}</span>
                            <span className='cwc-group-cwd' title={g.cwd || '未归属工作区'}>{g.cwd || '未归属工作区'}</span>
                            <span className='cwc-group-chips'>
                              {g.counts.safe > 0 ? <span className='cwc-badge cwc-badge-safe'>未改动 {g.counts.safe}</span> : null}
                              {g.counts.review > 0 ? <span className='cwc-badge cwc-badge-review'>有变化 {g.counts.review}</span> : null}
                              {g.counts.protected > 0 ? <span className='cwc-badge cwc-badge-protected'>受保护 {g.counts.protected}</span> : null}
                              {g.counts.gone > 0 ? <span className='cwc-badge cwc-badge-gone'>已不存在 {g.counts.gone}</span> : null}
                            </span>
                          </div>
                          <div className='cwc-files'>
                            {g.files.map((row) => <FilePickRow key={fileKey(row)} row={row} checked={picked[fileKey(row)] === true} onToggle={togglePick} api={api} onResult={setRevealNote} />)}
                          </div>
                        </section>
                      ))}
                    </div>
                  </div>
                </>
              )}
              <div className='cwc-dialog-foot'>
                <button type='button' className='cwc-btn' onClick={close}>取消</button>
                <button type='button' className='cwc-btn cwc-btn-danger-solid' onClick={() => runPlan(false)} disabled={!candOk || ids.length === 0 || candSel.overLimit} title={!candOk ? '扫描不完整，请先重新扫描' : '先列出完整计划，再确认才会执行'}>生成清理计划…</button>
              </div>
            </>
          ) : null}

          {phase === 'planning' ? (
            <p className='cwc-note' role='status'>{isPurge ? '正在生成清理计划…' : withLedgers ? '正在把无主账本加入计划，重新生成…' : '正在根据扫描结果生成清理计划…'}这一步只读取信息，不会删除任何内容。</p>
          ) : null}

          {phase === 'review' && plan ? (
            <>
              <dl className='cwc-kv'>
                <div><dt>永久删除会话</dt><dd>{plan.counts.purgeSessions}</dd></div>
                <div><dt>清理文件</dt><dd>{plan.counts.cleanupFiles}</dd></div>
                <div><dt>预计释放</dt><dd>{formatBytes(plan.counts.cleanupBytes)}</dd></div>
                <div><dt>其中未改动</dt><dd>{plan.counts.safeFiles}</dd></div>
                <div><dt>其中需确认</dt><dd>{plan.counts.reviewFiles}</dd></div>
                <div><dt>移除无主账本</dt><dd>{plan.counts.removeLedgers}</dd></div>
              </dl>
              <p className='cwc-note'>计划{plan.expiresAt ? '有效期至 ' + formatDateTime(plan.expiresAt) : '仅在短时间内有效'}，且只能执行一次。服务端生成计划时不会删除任何内容；只有你点击确认执行后才会生效。</p>
              {plan.counts.purgeSessions > 0 || plan.actions.purgeSessionIds.length > 0 ? (
                <div>
                  <p className='cwc-subhead'>将被永久删除的会话（{plan.actions.purgeSessionIds.length || plan.counts.purgeSessions}）</p>
                  <div className='cwc-scroll'>
                    <ul className='cwc-list'>
                      {plan.actions.purgeSessionIds.map((sid) => (
                        <li key={sid} className='cwc-list-row'><span className='cwc-list-name'>{titles[sid] || '未命名会话'}</span><span className='cwc-mono'>{sid}</span></li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : null}
              {planGroups.length > 0 ? (
                <div>
                  <p className='cwc-subhead'>将清理的文件（{plan.items.length} 个，预计释放 {formatBytes(plan.counts.cleanupBytes)}）</p>
                  <div className='cwc-scroll'>
                    <div className='cwc-planlist'>
                      {planGroups.map((g) => (
                        <div key={g.sessionId || g.title || 'plan-group'} className='cwc-plangroup'>
                          <div className='cwc-plangroup-head'><span>{g.title || '未命名会话'}</span>{g.cwd ? <span className='cwc-mono'>{g.cwd}</span> : null}</div>
                          {g.files.map((r) => (
                            <div key={fileKey(r)} className='cwc-planrow'>
                              <TierBadge tier={r.tier} />
                              <span className='cwc-list-name'>{r.name || r.path}</span>
                              <span className='cwc-file-size'>{r.sizeNow != null ? formatBytes(r.sizeNow) : '大小未知'}</span>
                              <span className='cwc-mono'>{r.path}</span>
                              {r.path ? <FolderRevealButton api={api} path={r.path} onResult={setRevealNote} /> : null}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : plan.counts.purgeSessions === 0 && plan.counts.removeLedgers === 0 ? (
                <p className='cwc-note'>这份计划没有列出任何要清理的文件。</p>
              ) : null}
              {plan.actions.removeOrphanLedgerIds.length > 0 ? (
                <p className='cwc-note'>将移除 {plan.actions.removeOrphanLedgerIds.length} 个无主账本：<span className='cwc-mono'>{plan.actions.removeOrphanLedgerIds.join('、')}</span></p>
              ) : null}
              {ledgerIds.length > 0 ? (
                <div className='cwc-ledgerbox'>
                  <label className='cwc-checkline'>
                    <input type='checkbox' checked={withLedgers} onChange={(e) => { const next = e.target.checked; setWithLedgers(next); runPlan(next) }} />
                    <span><strong>同时移除这些无主账本（{ledgerIds.length} 个）</strong>：默认不勾选、不会移除。勾选后会重新生成计划，把这些无主会话残留的归档台账一并删除；对应的会话记录已经不存在。</span>
                  </label>
                </div>
              ) : null}
              {plan.requiresReview ? (
                <div className='cwc-reviewbox' role='group' aria-label='需要确认的文件'>
                  <p className='cwc-reviewbox-title'>其中 {planReviewCount || plan.counts.reviewFiles} 个文件有变化或需要逐个确认</p>
                  <p className='cwc-note'>这些文件的内容与快照基线不一致，或无法自动校验。服务端要求你明确确认后才会删除；不勾选下面的确认项就无法执行，取消或关闭不会删除任何内容。</p>
                  <label className='cwc-checkline'>
                    <input type='checkbox' checked={confirmReview} onChange={(e) => setConfirmReview(e.target.checked)} />
                    <span>我已查看上面的文件列表，确认连同有变化、需逐个确认的文件一起永久清理。</span>
                  </label>
                </div>
              ) : null}
              <div className='cwc-dialog-foot'>
                <button type='button' className='cwc-btn' onClick={close}>取消</button>
                <button type='button' className='cwc-btn cwc-btn-danger-solid' onClick={execute} disabled={!canExecute} title={!canExecute ? '请先勾选确认有变化、需逐个确认的文件' : '执行这份清理计划'}>{canExecute ? '确认并永久清理' : '请先勾选确认需确认的文件'}</button>
              </div>
            </>
          ) : null}

          {phase === 'executing' ? (
            <p className='cwc-note' role='status'>正在执行清理，请不要关闭窗口或刷新页面…结果以服务端返回为准。</p>
          ) : null}

          {phase === 'done' && result ? (
            <>
              <div role='status' aria-live='polite' className={'cwc-result-hero ' + (result.status === 'completed' && !resultHasTrouble(result) ? 'is-ok' : result.status === 'failed' ? 'is-bad' : 'is-warn')}>
                <p className='cwc-result-title'>{resultHeadline(result)} <StatusBadge status={result.status} /></p>
                <span className='cwc-hero-label'>已释放空间（以服务端执行结果为准）</span>
                <span className='cwc-result-freed'>{formatBytes(result.counts.freedBytes)}</span>
              </div>
              {historyWarning ? <div className='cwc-alert cwc-alert-warn' role='alert'><div className='cwc-alert-main'><p className='cwc-alert-title'>清理已执行，但写入清理记录失败</p><span>{historyWarning}。上面的结果来自本次执行响应；刷新后若记录缺失，请以此结果为准。</span></div></div> : null}
              <ResultDetails result={result} api={api} />
              <div className='cwc-dialog-foot'>
                {onOpenHistory ? <button type='button' className='cwc-btn' onClick={() => { onOpenHistory(); close() }}>查看清理记录</button> : null}
                <button type='button' className='cwc-btn cwc-btn-primary' onClick={close}>完成</button>
              </div>
            </>
          ) : null}

          {phase === 'error' && error ? (
            <>
              <div className='cwc-alert' role='alert'>
                <div className='cwc-alert-main'>
                  <p className='cwc-alert-title'>{errUncertain ? '执行结果未知' : errWhere === 'execute' ? '清理没有执行' : '操作没有完成'}</p>
                  <span>{error.text}</span>
                </div>
              </div>
              {errUncertain ? <p className='cwc-note'>请求可能已经到达服务端，也可能没有。请不要直接重复提交；先查看清理记录确认本次是否执行，再决定下一步。</p> : null}
              {errReview ? <p className='cwc-note'>返回计划后，需要勾选确认有变化、需逐个确认的文件才能执行。</p> : null}
              <div className='cwc-dialog-foot'>
                {errStale ? (
                  <button type='button' className='cwc-btn cwc-btn-primary' onClick={() => { if (onRescan) onRescan(); close() }}>刷新数据并重新扫描</button>
                ) : errBusy ? (
                  <>
                    <button type='button' className='cwc-btn' onClick={close}>关闭</button>
                    <button type='button' className='cwc-btn cwc-btn-primary' onClick={() => { if (errWhere === 'execute') execute(); else if (errWhere === 'plan') runPlan(withLedgers); else startPurgeLoad(errWhere === 'reload') }}>重试</button>
                  </>
                ) : errUncertain ? (
                  <>
                    <button type='button' className='cwc-btn' onClick={close}>关闭</button>
                    {onOpenHistory ? <button type='button' className='cwc-btn cwc-btn-primary' onClick={() => { onOpenHistory(); close() }}>查看清理记录</button> : null}
                  </>
                ) : errReview ? (
                  <>
                    <button type='button' className='cwc-btn' onClick={close}>取消</button>
                    <button type='button' className='cwc-btn cwc-btn-primary' onClick={() => { setError(null); setConfirmReview(false); setPhase('review') }}>返回计划确认</button>
                  </>
                ) : (errWhere === 'plan' || errWhere === 'load' || errWhere === 'reload') ? (
                  <>
                    <button type='button' className='cwc-btn' onClick={close}>关闭</button>
                    <button type='button' className='cwc-btn cwc-btn-primary' onClick={() => { if (errWhere === 'plan') runPlan(withLedgers); else startPurgeLoad(errWhere === 'reload') }}>重试</button>
                  </>
                ) : (
                  <button type='button' className='cwc-btn cwc-btn-primary' onClick={close}>关闭</button>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
