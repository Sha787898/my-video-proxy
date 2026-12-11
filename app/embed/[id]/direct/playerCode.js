// CSS + behaviour of our own player (kept as plain strings: no backticks / template placeholders inside)
export const DIRECT_CSS = String.raw`.dp { position:absolute; inset:0; background:#000; display:none; user-select:none; -webkit-user-select:none; font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; color:#f1f5f9; overflow:hidden; }
.dp.on { display:block; }
.dp video { width:100%; height:100%; object-fit:contain; background:#000; display:block; outline:none; }
.dp.fill video { object-fit:cover; }
.dp video::cue { background:rgba(0,0,0,.7); color:#fff; font-size:1.15em; }
.dp svg { width:20px; height:20px; fill:currentColor; display:block; pointer-events:none; }
.dp-shade { position:absolute; left:0; right:0; bottom:0; height:190px; background:linear-gradient(transparent,rgba(0,0,0,.85)); pointer-events:none; opacity:0; transition:opacity .25s; }
.dp-top { position:absolute; left:0; right:0; top:0; height:70px; background:linear-gradient(rgba(0,0,0,.6),transparent); pointer-events:none; opacity:0; transition:opacity .25s; }
.dp-bar { position:absolute; left:0; right:0; bottom:0; padding:0 12px calc(6px + env(safe-area-inset-bottom)); opacity:0; transition:opacity .25s; z-index:3; }
.dp.ui .dp-bar, .dp.ui .dp-shade, .dp.ui .dp-top, .dp.paused .dp-bar, .dp.paused .dp-shade, .dp.paused .dp-top { opacity:1; }
.dp.hide { cursor:none; }
.dp-seek { position:relative; height:20px; display:flex; align-items:center; cursor:pointer; touch-action:none; }
.dp-track { position:relative; width:100%; height:4px; border-radius:4px; background:rgba(255,255,255,.25); transition:height .12s; }
.dp-seek:hover .dp-track, .dp-seek.drag .dp-track { height:6px; }
.dp-buf, .dp-fill { position:absolute; left:0; top:0; bottom:0; border-radius:4px; width:0; }
.dp-buf { background:rgba(255,255,255,.35); }
.dp-fill { background:var(--accent-color,#ef4444); }
.dp-knob { position:absolute; top:50%; left:0; width:14px; height:14px; margin:-7px 0 0 -7px; border-radius:50%; background:#fff; transform:scale(0); transition:transform .12s; box-shadow:0 1px 6px rgba(0,0,0,.6); }
.dp-seek:hover .dp-knob, .dp-seek.drag .dp-knob { transform:scale(1); }
@media (hover:none) { .dp-knob { transform:scale(1); } }
.dp-tip { position:absolute; bottom:24px; transform:translateX(-50%); background:rgba(15,23,42,.96); color:#fff; font-size:11px; font-weight:700; padding:3px; border-radius:8px; display:none; pointer-events:none; text-align:center; }
.dp-tip span { display:block; padding:2px 6px; }
.dp-th { display:none; border-radius:5px; background-repeat:no-repeat; margin-bottom:2px; }
.dp-seek:hover .dp-tip, .dp-seek.drag .dp-tip { display:block; }
.dp-row { display:flex; align-items:center; gap:2px; height:40px; }
.dp-b { background:none; border:0; color:#f1f5f9; width:38px; height:38px; border-radius:10px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; padding:0; -webkit-tap-highlight-color:transparent; }
.dp-b:hover { background:rgba(255,255,255,.14); }
.dp-b:active { transform:scale(.92); }
.dp-time { font-size:12px; font-weight:600; color:#e2e8f0; padding:0 8px; white-space:nowrap; font-variant-numeric:tabular-nums; }
.dp-sp { flex:1; }
.dp-vwrap { display:inline-flex; align-items:center; }
.dp-vol { width:0; opacity:0; transition:width .2s,opacity .2s; accent-color:var(--accent-color,#ef4444); height:4px; cursor:pointer; }
.dp-vwrap:hover .dp-vol, .dp-vol:focus { width:72px; opacity:1; margin-right:8px; }
.dp-big { position:absolute; left:50%; top:50%; width:68px; height:68px; margin:-34px 0 0 -34px; border-radius:50%; background:rgba(0,0,0,.55); backdrop-filter:blur(8px); -webkit-backdrop-filter:blur(8px); color:#fff; display:none; align-items:center; justify-content:center; z-index:2; border:1px solid rgba(255,255,255,.18); cursor:pointer; padding:0; }
.dp-big svg { width:30px; height:30px; margin-left:3px; }
.dp.paused:not(.wait):not(.err) .dp-big { display:flex; }
.dp-load { position:absolute; left:50%; top:50%; width:46px; height:46px; margin:-23px 0 0 -23px; border-radius:50%; border:3px solid rgba(255,255,255,.15); border-top-color:var(--accent-color,#ef4444); animation:spin .8s linear infinite; display:none; z-index:2; pointer-events:none; }
.dp.wait .dp-load { display:block; }
.dp-toast { position:absolute; top:14px; left:50%; transform:translateX(-50%); background:rgba(15,23,42,.94); border:1px solid rgba(255,255,255,.12); color:#e2e8f0; font-size:12px; font-weight:600; padding:7px 14px; border-radius:999px; z-index:8; opacity:0; transition:opacity .25s; pointer-events:none; max-width:90%; text-align:center; }
.dp-toast.show { opacity:1; }
.dp-sub { position:absolute; left:0; right:0; bottom:calc(5% + env(safe-area-inset-bottom)); z-index:2; text-align:center; pointer-events:none; padding:0 6%; transition:bottom .2s; }
.dp.ui .dp-sub, .dp.paused .dp-sub { bottom:calc(112px + env(safe-area-inset-bottom)); }
.dp-sub span { display:inline-block; max-width:100%; background:rgba(0,0,0,.72); color:#fff; font-size:clamp(14px,2.6vw,26px); line-height:1.35; font-weight:600; padding:3px 10px; border-radius:6px; white-space:pre-line; text-shadow:0 1px 2px #000; }
.dp-sub:empty { display:none; }
.dp-sub.sz-s span { font-size:clamp(11px,2vw,19px); } .dp-sub.sz-l span { font-size:clamp(17px,3.4vw,34px); } .dp-sub.nobg span { background:none; text-shadow:0 0 3px #000,0 0 6px #000,0 1px 2px #000; }
.dp-menu .dp-vlc { display:flex; align-items:center; gap:8px; } .dp-menu .dp-vlc svg { width:16px; height:16px; flex-shrink:0; }
.dp-seg { display:flex; align-items:center; gap:4px; padding:4px 6px 6px; } .dp-seg span { flex:1; font-size:12px; color:#94a3b8; font-weight:600; } .dp-seg button { width:auto !important; flex:0 0 auto; padding:6px 10px !important; font-size:11.5px !important; justify-content:center !important; background:rgba(255,255,255,.06) !important; } .dp-seg button.on { background:rgba(var(--accent-rgb,239,68,68),.35) !important; color:#fff !important; }
.dp-menu h4 small { text-transform:none; letter-spacing:0; font-weight:600; opacity:.7; }
.dp-menu { position:absolute; right:12px; bottom:92px; background:rgba(10,15,29,.97); border:1px solid rgba(255,255,255,.12); border-radius:14px; padding:6px; min-width:190px; max-height:70%; overflow:auto; z-index:7; display:none; box-shadow:0 16px 40px rgba(0,0,0,.8); }
.dp-menu.open { display:block; }
.dp-menu h4 { font-size:10px; text-transform:uppercase; color:#64748b; padding:8px 10px 4px; letter-spacing:.6px; margin:0; font-weight:700; }
.dp-menu button { display:flex; width:100%; align-items:center; justify-content:space-between; gap:12px; background:none; border:0; color:#cbd5e1; font:600 13px/1.2 inherit; font-family:inherit; padding:9px 10px; border-radius:8px; cursor:pointer; text-align:left; }
.dp-menu button:hover { background:rgba(255,255,255,.08); color:#fff; }
.dp-menu button.on { color:var(--accent-color,#ef4444); }
.dp-menu button.on::after { content:''; width:8px; height:8px; border-radius:50%; background:currentColor; flex:none; }
.dp-stats { position:absolute; left:12px; top:58px; background:rgba(0,0,0,.75); color:#cbd5e1; font:11px/1.6 ui-monospace,Menlo,monospace; padding:8px 10px; border-radius:8px; z-index:6; display:none; pointer-events:none; }
.dp-stats.show { display:block; }
.dp-flash { position:absolute; top:50%; width:92px; height:92px; margin-top:-46px; border-radius:50%; background:rgba(255,255,255,.18); color:#fff; font-size:13px; font-weight:800; display:flex; align-items:center; justify-content:center; opacity:0; pointer-events:none; z-index:2; }
.dp-flash.l { left:10%; } .dp-flash.r { right:10%; }
.dp-flash.go { animation:dpf .55s ease; }
@keyframes dpf { 0%{opacity:0;transform:scale(.7)} 30%{opacity:1} 100%{opacity:0;transform:scale(1.1)} }
.dp-note { position:absolute; left:12px; right:12px; bottom:104px; z-index:7; display:none; background:rgba(15,23,42,.96); border:1px solid rgba(245,158,11,.45); border-radius:14px; padding:12px 14px; font-size:12.5px; line-height:1.45; max-width:460px; margin:0 auto; }
.dp-note.show { display:block; }
.dp-note b { color:#fbbf24; }
.dp-note .row { display:flex; gap:8px; margin-top:10px; flex-wrap:wrap; }
.dp-note button { background:rgba(255,255,255,.1); border:0; color:#fff; font:700 12px inherit; font-family:inherit; padding:8px 12px; border-radius:8px; cursor:pointer; }
.dp-note button.pri { background:var(--accent-color,#ef4444); }
.dp-err { position:absolute; inset:0; z-index:9; display:none; align-items:center; justify-content:center; flex-direction:column; gap:10px; background:rgba(0,0,0,.78); text-align:center; padding:20px; }
.dp.err .dp-err { display:flex; }
.dp-err p { margin:0; font-size:14px; font-weight:600; max-width:420px; }
.dp-err small { color:#94a3b8; font-size:12px; max-width:420px; }
.dp-err .row { display:flex; gap:8px; margin-top:6px; }
.dp-err button { background:var(--accent-color,#ef4444); border:0; color:#fff; font:700 13px inherit; font-family:inherit; padding:10px 16px; border-radius:10px; cursor:pointer; }
.dp-err button.alt { background:rgba(255,255,255,.12); }
/* quality chip (text, no icon) + audio + subtitle buttons beside the gear */
.dp-b { position:relative; }
/* times above the progress line, labelled buttons on the right (audio / subtitles / quality) */
.dp-times { display:flex; justify-content:space-between; padding:0 2px 1px; font:600 13px/1 ui-monospace,Menlo,Consolas,monospace; color:#e5e7eb; letter-spacing:.02em; text-shadow:0 1px 4px rgba(0,0,0,.9); }
.dp-t { display:none; align-items:center; gap:7px; height:38px; padding:0 10px; border:0; border-radius:10px; background:none; color:#f1f5f9; font:700 13.5px/1 inherit; font-family:inherit; white-space:nowrap; cursor:pointer; -webkit-tap-highlight-color:transparent; }
.dp-t:hover { background:rgba(255,255,255,.14); } .dp-t:active { transform:scale(.96); }
.dp-t svg { width:20px; height:20px; flex:none; }
.dp-t.has, .dp-spd { display:inline-flex; }
.dp-spd { min-width:40px; justify-content:center; font-variant-numeric:tabular-nums; }
.dp-aud .lb, .dp-cc .lb { color:var(--accent-color,#ef4444); font-weight:800; letter-spacing:.03em; }
.dp-aud.off .lb, .dp-cc.off .lb { color:#cbd5e1; font-weight:700; }
.dp-q .lb { color:#94a3b8; font-weight:700; } .dp-q .qv { color:#f8fafc; }
.dp-q svg { width:18px; height:18px; }
.dp-resume { position:absolute; left:50%; bottom:calc(118px + env(safe-area-inset-bottom)); transform:translateX(-50%); z-index:8; display:none; align-items:center; gap:10px; padding:9px 10px 9px 20px; border-radius:16px; background:rgba(28,28,32,.94); box-shadow:0 10px 34px rgba(0,0,0,.55); font-size:15px; color:#e2e8f0; white-space:nowrap; }
.dp-resume.show { display:flex; } .dp-resume b { color:#fff; }
.dp-resume button { border:0; border-radius:999px; padding:10px 17px; background:rgba(255,255,255,.14); color:#fff; font:700 14px inherit; font-family:inherit; cursor:pointer; }
.dp-resume button.pri { background:#fff; color:#111; }
.dp-menu.rich { min-width:270px; max-width:min(370px, calc(100% - 24px)); }
.dp-menu .mi { display:flex; flex-direction:column; gap:5px; align-items:flex-start; min-width:0; }
.dp-menu .mi b { font-weight:700; font-size:13px; color:inherit; }
.dp-chips { display:flex; flex-wrap:wrap; gap:4px; font-style:normal; }
.dp-chips em { font-style:normal; font-size:10px; font-weight:700; line-height:1; padding:3px 6px; border-radius:6px; background:rgba(255,255,255,.08); color:#aab6c8; letter-spacing:.2px; white-space:nowrap; }
.dp-chips em.hi { background:rgba(var(--accent-rgb,239,68,68),.2); color:#fecaca; }
.dp-chips em.warn { background:rgba(245,158,11,.18); color:#fcd34d; }
.dp-find { display:block; width:calc(100% - 8px); height:34px; margin:2px 4px 6px; box-sizing:border-box; border-radius:9px; border:1px solid rgba(255,255,255,.14); background:rgba(255,255,255,.06); color:#fff; font:600 13px inherit; font-family:inherit; padding:0 10px; outline:none; }
.dp-find:focus { border-color:var(--accent-color,#ef4444); }
.dp-seg button.val { background:transparent !important; cursor:default; min-width:54px; color:#e2e8f0 !important; }
.dp-sub.col-y span { color:#facc15; }
@media (max-width:600px) {
  .dp-vwrap { display:none; } .dp-pip { display:none; }
  .dp-b { width:36px; height:36px; } .dp-time { font-size:11px; padding:0 4px; }
  .dp-bar { padding-left:6px; padding-right:6px; }
  .dp-menu { left:8px; right:8px; bottom:62px; min-width:0; }
  .dp-menu.rich { min-width:0; max-width:none; }
}
@media (max-width:520px) { .dp-back, .dp-fwd { display:none; } }
@media (max-width:600px) {
  .dp-fit { display:none; } .dp-t { padding:0 7px; gap:5px; height:36px; font-size:12.5px; }
  .dp-aud .lb, .dp-cc .lb, .dp-q .lb { display:none; }
  .dp-menu { bottom:84px; } .dp-times { font-size:12px; }
  .dp-resume { bottom:calc(104px + env(safe-area-inset-bottom)); font-size:13px; gap:7px; padding:7px 8px 7px 14px; } .dp-resume button { padding:8px 12px; font-size:12.5px; }
}
@media (max-width:360px) { .dp-b { width:33px; } .dp-q { padding:0 6px; margin:0 3px 0 0; } .dp-time { font-size:10.5px; padding:0 2px; } }
/* play button + flash icon */
.dp-big { width:60px; height:60px; margin:-30px 0 0 -30px; background:none; border:0; box-shadow:none; -webkit-backdrop-filter:none; backdrop-filter:none; border-radius:50%; transition:transform .18s ease; animation:dpBigIn .32s cubic-bezier(.2,.9,.3,1.3) both; cursor:pointer; }
.dp-big:hover svg { transform:scale(1.14); } .dp-big:active svg { transform:scale(.88); }
.dp-big svg { width:34px; height:34px; margin-left:3px; transition:transform .18s cubic-bezier(.2,.9,.3,1.4); filter:drop-shadow(0 1px 3px rgba(0,0,0,.85)) drop-shadow(0 3px 14px rgba(0,0,0,.55)); }
@keyframes dpBigIn { from { opacity:0; transform:scale(.55); } to { opacity:1; transform:scale(1); } }
.dp-pf { position:absolute; left:50%; top:50%; width:60px; height:60px; margin:-30px 0 0 -30px; background:none; display:flex; align-items:center; justify-content:center; opacity:0; pointer-events:none; z-index:4; }
.dp-pf svg { width:34px; height:34px; color:#fff; filter:drop-shadow(0 1px 3px rgba(0,0,0,.85)) drop-shadow(0 3px 14px rgba(0,0,0,.55)); }
.dp-pf.go { animation:dpPf .55s ease-out; }
@keyframes dpPf { 0% { opacity:1; transform:scale(.7); } 35% { opacity:1; transform:scale(1.08); } 100% { opacity:0; transform:scale(1.35); } }
/* subtitle style (size, colour, background, edge, font, position) */
.dp-sub { bottom:calc(5% + var(--pos,0px) + env(safe-area-inset-bottom)); }
.dp.ui .dp-sub, .dp.paused .dp-sub { bottom:calc(112px + var(--pos,0px) + env(safe-area-inset-bottom)); }
.dp-sub span { font-size:calc(clamp(14px,2.6vw,26px) * var(--sz,1)); color:var(--col,#fff); background:var(--bgc,rgba(0,0,0,.72)); text-shadow:var(--edge,0 1px 2px #000); font-family:var(--ff,inherit); }
.dp-prev { margin:2px 6px 8px; padding:14px 8px; border-radius:10px; background:linear-gradient(135deg,#475569,#0f172a); text-align:center; }
.dp-prev span { display:inline-block; padding:3px 10px; border-radius:6px; line-height:1.35; font-weight:600; font-size:calc(15px * var(--sz,1)); color:var(--col,#fff); background:var(--bgc,rgba(0,0,0,.72)); text-shadow:var(--edge,none); font-family:var(--ff,inherit); }
.dp-seg button.sw { width:24px !important; height:24px; padding:0 !important; border-radius:50%; border:2px solid transparent; }
.dp-seg button.sw.on { border-color:#fff; box-shadow:0 0 0 2px rgba(0,0,0,.5); }
/* right-click menu */
.dp-ctx { position:absolute; z-index:12; width:254px; padding:6px; border-radius:14px; background:rgba(24,26,33,.97); border:1px solid rgba(255,255,255,.1); box-shadow:0 18px 50px rgba(0,0,0,.65); backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px); display:none; user-select:none; }
.dp-ctx.open { display:block; animation:dpCtx .13s ease-out; }
@keyframes dpCtx { from { opacity:0; transform:scale(.96) translateY(-4px); } to { opacity:1; transform:none; } }
.dp-ctx button { display:flex; align-items:center; gap:11px; width:100%; height:38px; padding:0 10px; border:0; border-radius:9px; background:none; color:#e5e7eb; font:600 13px inherit; font-family:inherit; cursor:pointer; text-align:left; }
.dp-ctx button:hover { background:rgba(255,255,255,.09); } .dp-ctx button.on { color:#fff; }
.dp-ctx .ci { width:20px; height:20px; display:inline-flex; align-items:center; justify-content:center; opacity:.9; } .dp-ctx .ci svg { width:18px; height:18px; }
.dp-ctx .cl { flex:1; } .dp-ctx .cv { color:#9ca3af; font-size:12px; } .dp-ctx .cx { color:#9ca3af; font-size:11px; width:12px; text-align:center; } .dp-ctx .ck { color:var(--accent-color,#ef4444); font-weight:900; }
.dp-ctx .csub { display:flex; flex-wrap:wrap; gap:4px; padding:2px 6px 8px 41px; }
.dp-ctx .csub button { width:auto; height:30px; padding:0 11px; border-radius:8px; background:rgba(255,255,255,.07); font-size:12px; } .dp-ctx .csub button.on { background:var(--accent-color,#ef4444); color:#fff; }
.dp-ctx .csep { display:block; height:1px; margin:5px 6px; background:rgba(255,255,255,.1); }
.dp-ctx .cft { padding:4px 10px 3px; font-size:11px; color:#6b7280; letter-spacing:.04em; }
@keyframes spin { to { transform: rotate(360deg); } }
`;

export const DIRECT_JS = String.raw`(function () {
  var box = document.getElementById('directPlayer');
  if (!box) return;
  var v = box.querySelector('video');
  var $ = function (s) { return box.querySelector(s); };
  var ID = box.getAttribute('data-id');
  var ICON = {
    play: '<svg viewBox="0 0 24 24"><path d="M9.2 4.9c-1-.65-2.3.07-2.3 1.27v11.66c0 1.2 1.3 1.92 2.3 1.27l9.1-5.83c.92-.59.92-1.95 0-2.54z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><rect x="6.2" y="4.8" width="4.1" height="14.4" rx="1.5"/><rect x="13.7" y="4.8" width="4.1" height="14.4" rx="1.5"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M12 5V2L7 6.5 12 11V8c3.3 0 6 2.7 6 6s-2.7 6-6 6-6-2.7-6-6H4c0 4.4 3.6 8 8 8s8-3.6 8-8-3.6-8-8-8z"/><text x="12" y="16.5" font-size="7" font-weight="700" text-anchor="middle" fill="#000" stroke="none">10</text></svg>',
    fwd: '<svg viewBox="0 0 24 24"><path d="M12 5V2l5 4.5L12 11V8c-3.3 0-6 2.7-6 6s2.7 6 6 6 6-2.7 6-6h2c0 4.4-3.6 8-8 8s-8-3.6-8-8 3.6-8 8-8z"/><text x="12" y="16.5" font-size="7" font-weight="700" text-anchor="middle" fill="#000" stroke="none">10</text></svg>',
    vol: '<svg viewBox="0 0 24 24"><path d="M3 10v4h4l5 4V6L7 10H3zm13.5 2a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M3 10v4h4l5 4V6L7 10H3zm13.6 2 2.4-2.4-1.4-1.4-2.4 2.4-2.4-2.4-1.4 1.4 2.4 2.4-2.4 2.4 1.4 1.4 2.4-2.4 2.4 2.4 1.4-1.4z"/></svg>',
    cog: '<svg viewBox="0 0 24 24"><path d="M19.4 13a7.7 7.7 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3.2h-4l-.4 2.7c-.6.2-1.2.6-1.7 1l-2.5-1-2 3.5L6.6 11a7.7 7.7 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.8 1.7 1l.4 2.7h4l.4-2.7c.6-.2 1.2-.6 1.7-1l2.5 1 2-3.5L19.4 13zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>',
    loop: '<svg viewBox="0 0 24 24"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>',
    spdc: '<svg viewBox="0 0 24 24"><path d="M20.4 8.6l-1.2 1.9a8 8 0 0 1-.2 7.5H5.1A8 8 0 0 1 15.6 6.9l1.9-1.2A10 10 0 0 0 3.4 19a2 2 0 0 0 1.7 1h13.8a2 2 0 0 0 1.7-1 10 10 0 0 0-.2-10.4zm-9.8 6.8a2 2 0 0 0 2.8 0l5.7-8.5-8.5 5.7a2 2 0 0 0 0 2.8z"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9c0-.5 0-.9-.1-1.4a5.4 5.4 0 0 1-4.4 2.3A5.4 5.4 0 0 1 13.4 3.1C13 3 12.5 3 12 3z"/></svg>',
    info: '<svg viewBox="0 0 24 24"><path d="M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm0 18c-4.4 0-8-3.6-8-8s3.6-8 8-8 8 3.6 8 8-3.6 8-8 8z"/></svg>',
    link: '<svg viewBox="0 0 24 24"><path d="M3.9 12c0-1.7 1.4-3.1 3.1-3.1h4V7H7c-2.8 0-5 2.2-5 5s2.2 5 5 5h4v-1.9H7c-1.7 0-3.1-1.4-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.7 0 3.1 1.4 3.1 3.1s-1.4 3.1-3.1 3.1h-4V17h4c2.8 0 5-2.2 5-5s-2.2-5-5-5z"/></svg>',
    dl: '<svg viewBox="0 0 24 24"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="M7.41 15.41 12 10.83l4.59 4.58L18 14l-6-6-6 6z"/></svg>',
    fit: '<svg viewBox="0 0 24 24"><path d="M17 4h3c1.1 0 2 .9 2 2v2h-2V6h-3V4zM4 8V6h3V4H4c-1.1 0-2 .9-2 2v2h2zm16 8v2h-3v2h3c1.1 0 2-.9 2-2v-2h-2zM7 18H4v-2H2v2c0 1.1.9 2 2 2h3v-2zM18 8H6v8h12V8z"/></svg>',
    more: '<svg viewBox="0 0 24 24"><path d="M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>',
    aud: '<svg viewBox="0 0 24 24"><path d="M12 1a9 9 0 0 0-9 9v7a3 3 0 0 0 3 3h3v-8H5v-2a7 7 0 0 1 14 0v2h-4v8h3a3 3 0 0 0 3-3v-7a9 9 0 0 0-9-9z"/></svg>',
    cc: '<svg viewBox="0 0 24 24"><path d="M19 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm-8 7H9.5v-.5h-2v3h2V13H11v1a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1zm7 0h-1.5v-.5h-2v3h2V13H18v1a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1z"/></svg>',
    pip: '<svg viewBox="0 0 24 24"><path d="M19 7h-8v6h8V7zm2-4H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H3V5h18v14z"/></svg>',
    vlc: '<svg viewBox="0 0 24 24"><path fill="#ff8800" d="M12 2.5c-.7 0-1.2.4-1.5 1.1L6.2 17.2h11.6L13.5 3.6c-.3-.7-.8-1.1-1.5-1.1z"/><path fill="#fff" d="M9.3 11.4h5.4l.9 2.9H8.4zM7.4 15.2h9.2l.8 2.4H6.6z"/><path fill="#ff8800" d="M4.5 18.4c0-.5.4-.9.9-.9h13.2c.5 0 .9.4.9.9v.9c0 1.1-.9 2-2 2H6.5c-1.1 0-2-.9-2-2z"/></svg>',
    fs: '<svg viewBox="0 0 24 24"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>',
    fsx: '<svg viewBox="0 0 24 24"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/></svg>'
  };
  function put(sel, name) { var e = $(sel); if (e) e.innerHTML = ICON[name]; }
  put('.dp-big', 'play'); put('.dp-pp', 'play'); put('.dp-back', 'back'); put('.dp-fwd', 'fwd'); put('.dp-mute', 'vol'); put('.dp-more', 'more'); put('.dp-fit', 'fit'); put('.dp-pip', 'pip'); put('.dp-fs', 'fs');

  var seek = $('.dp-seek'), fill = $('.dp-fill'), buf = $('.dp-buf'), knob = $('.dp-knob'), tip = $('.dp-tip');
  var tipT = tip.querySelector('span'), th = tip.querySelector('.dp-th');
  var tcur = $('.dp-cur'), tdur = $('.dp-dur'), toast = $('.dp-toast'), menu = $('.dp-menu'), stats = $('.dp-stats'), note = $('.dp-note'), errBox = $('.dp-err');
  var vol = $('.dp-vol');
  var key = 'ms_pos_' + ID;
  var hideT, toastT, drag = false, started = false, wantFallback = null, mediaTry = 0, hls = null, cues = [], base = '', isHls = false, audioChecked = false, lastSave = 0;
  // extra audio (a second <audio> kept in sync with the video) and subtitles (drawn by us) made by the owner
  var curUrl = '', origUrl = '', lastT = 0, lastPlay = false, qIdx = -1, switching = null, subSz = load('ms_subsz') || 'm', subBg = load('ms_subbg') !== '0', subCol = load('ms_subcol') || 'w', menuMode = 'main', side = { audio: [], subs: [], video: [] }, sa = null, saIdx = -1, dub = false, uMute = false, subIdx = -1, subCues = [], subOff = 0, subT = null, sideUrl = '';

  function fmt(t) { if (!isFinite(t)) return '0:00'; t = Math.max(0, Math.floor(t)); var h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s; }
  function say(msg, ms) { toast.textContent = msg; toast.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { toast.classList.remove('show'); }, ms || 2200); }
  function ui() { box.classList.add('ui'); box.classList.remove('hide'); clearTimeout(hideT); if (!v.paused && !menu.classList.contains('open')) hideT = setTimeout(function () { box.classList.remove('ui'); box.classList.add('hide'); }, 3000); }
  function toggle() { if (v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); if (dub && sa) { try { saFollow(true); } catch (e) {} saPlay(); } flashPP('play'); } else { v.pause(); flashPP('pause'); } }
  function flashPP(k) { var f = $('.dp-pf'); if (!f) return; f.innerHTML = ICON[k]; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  function skip(d) { if (!v.duration) return; v.currentTime = Math.min(Math.max(0, v.currentTime + d), v.duration); }
  function store(k, val) { try { localStorage.setItem(k, String(val)); } catch (e) {} }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function tellParent(why) { try { window.parent.postMessage({ msPlayer: 'fail', why: why || '' }, '*'); } catch (e) {} }

  // ---------- thumbnails (HLS) ----------
  function parseVtt(txt, root) {
    var out = [], re = /(\d+):(\d\d):(\d\d\.\d+)\s*-->\s*(\d+):(\d\d):(\d\d\.\d+)\s*\n(\S+)#xywh=(\d+),(\d+),(\d+),(\d+)/g, m;
    var sec = function (h, mi, s) { return +h * 3600 + +mi * 60 + parseFloat(s); };
    while ((m = re.exec(txt))) out.push({ a: sec(m[1], m[2], m[3]), b: sec(m[4], m[5], m[6]), u: root + m[7], x: +m[8], y: +m[9], w: +m[10], h: +m[11] });
    return out;
  }
  function thumbAt(t) {
    if (!cues.length) return;
    var c = cues[cues.length - 1];
    for (var i = 0; i < cues.length; i++) if (t >= cues[i].a && t < cues[i].b) { c = cues[i]; break; }
    th.style.display = 'block'; th.style.width = c.w + 'px'; th.style.height = c.h + 'px';
    th.style.backgroundImage = 'url(' + c.u + ')'; th.style.backgroundPosition = '-' + c.x + 'px -' + c.y + 'px';
  }
  function destroyHls() { if (hls) { try { hls.destroy(); } catch (e) {} hls = null; } cues = []; th.style.display = 'none'; }

  // ---------- extra audio + subtitles ----------
  function muted() { return dub ? uMute : v.muted; }
  function setMute(b) { if (dub) { uMute = !!b; if (sa) sa.muted = uMute; paintVol(); } else v.muted = !!b; }
  function paintVol() { vol.value = muted() ? 0 : v.volume; $('.dp-mute').innerHTML = (muted() || v.volume === 0) ? ICON.mute : ICON.vol; }
  function saPlay() { if (!dub || !sa) return; var p = sa.play(); if (p && p.catch) p.catch(function () { say('Tap play once more to start the dub audio', 2600); }); }
  function saFollow(hard) {
    if (!dub || !sa) return;
    if (sa.playbackRate !== v.playbackRate) sa.playbackRate = v.playbackRate;
    if (dx && sa === dx.el) { dxFollow(hard); return; }
    if (hard || Math.abs(sa.currentTime - v.currentTime) > 0.35) { try { sa.currentTime = v.currentTime; } catch (e) {} }
  }
  function pickAudio(i, quiet) {
    if (dx) { dxStop(); sa = null; }
    if (i < 0 || !side.audio[i]) {
      if (sa) { try { sa.pause(); } catch (e) {} sa.removeAttribute('src'); try { sa.load(); } catch (e) {} }
      if (dub) { dub = false; v.muted = uMute; }
      saIdx = -1; store('ms_pa', ''); if (!quiet) { store('ms_dx_' + ID, '0'); say('Audio: Original', 1500); } paintVol(); return;
    }
    if (!sa) {
      sa = new Audio(); sa.preload = 'auto'; if (v.crossOrigin === 'anonymous') sa.crossOrigin = 'anonymous';
      sa.addEventListener('error', function () { if (dub) { say('That audio track could not be loaded, back to original', 3000); pickAudio(-1, true); drawMenu(); } });
    }
    if (!dub) uMute = v.muted;
    dub = true; v.muted = true; saIdx = i;
    if (actx && !srcA && sa.crossOrigin === 'anonymous') { try { srcA = actx.createMediaElementSource(sa); applyGraph(); } catch (e) {} }
    sa.src = side.audio[i].url; sa.muted = uMute; sa.volume = v.volume;
    try { sa.currentTime = v.currentTime; } catch (e) {}
    if (!v.paused) saPlay();
    store('ms_pa', side.audio[i].label); if (!quiet) say('Audio: ' + side.audio[i].label, 1500); paintVol();
  }
  v.addEventListener('play', function () { if (dub) { saFollow(true); saPlay(); } });
  v.addEventListener('pause', function () { if (sa && dub) sa.pause(); });
  v.addEventListener('seeked', function () { if (dub) { saFollow(true); if (!v.paused) saPlay(); } });
  v.addEventListener('waiting', function () { if (dub && sa) sa.pause(); });
  v.addEventListener('playing', function () { if (dub) { saFollow(true); saPlay(); } });
  v.addEventListener('ratechange', function () { if (dub && sa) { sa.playbackRate = v.playbackRate; if (dx && dx.ready) { dx.tries = 0; clearTimeout(dx.rt); dx.rt = setTimeout(function () { dxFollow(true); }, 700); } } }); // the engine restarts its sound when the speed changes: aim again once it has
  v.addEventListener('timeupdate', function () { if (dub && !v.paused) saFollow(false); });

  // ---------- sound decoder ----------
  // Some phones / browsers cannot decode DTS, AC3, EAC3 or TrueHD, so the picture plays without sound. The Pro engine can decode them
  // in software: we load it only when it is needed, keep the browser's <video> for the picture (light on a weak phone) and let the
  // engine play only the sound (audio-only element, no picture decoding), kept in step with the video.
  var dx = null;
  function dxBase() { return String((window.msDirect && window.msDirect.pro) || '/player/pro').replace(/\/+$/, ''); }
  function dxOk() { return !isHls && !!curUrl && typeof WebAssembly === 'object' && !!window.customElements; }
  function dxWarm() { // file name says DTS / TrueHD: fetch the engine in the background so it starts at once when the sound turns out to be missing
    if (!dxOk() || dxWarm.done || !/DTS|TRUE-?HD|MLP|ATMOS/i.test((window.msDirect && window.msDirect.name) || '')) return;
    dxWarm.done = true;
    try { var b = dxBase(), q = '?v=' + ((window.msDirect && window.msDirect.pv) || '1'); fetch(b + '/core.js' + q, { credentials: 'omit' }).catch(function () {}); fetch(b + '/core.wasm', { credentials: 'omit' }).catch(function () {}); } catch (e) {}
  }
  function dxName(t, n) { // a track the engine calls "Track 2" gets its language name when the file says one
    var l = String(t.language || '').toLowerCase(), nm = '';
    if (t.label && !/^Track \d+$/i.test(t.label)) nm = t.label;
    else if (l && l !== 'und') { try { nm = new Intl.DisplayNames([navigator.language || 'en'], { type: 'language' }).of(l) || ''; } catch (e) {} }
    return nm && nm.toLowerCase() !== l ? nm : 'Track ' + (n + 1);
  }
  function dxStop() {
    if (!dx) return;
    var d = dx; dx = null; clearInterval(d.poll);
    if (d.el) { try { d.el.pause(); } catch (e) {} try { d.el.removeAttribute('src'); } catch (e) {} try { d.el.remove(); } catch (e) {} }
  }
  function dxFail(why, silent) {
    var wasOn = dx && dx.ready; dxStop(); sa = null;
    if (dub) { dub = false; v.muted = uMute; saIdx = -1; paintVol(); }
    store('ms_dx_' + ID, '0');
    if (!silent) say(wasOn ? 'The sound decoder stopped' : 'The sound decoder could not start', 3200);
    if (!silent) dxNote(); drawMenu();
  }
  function dxNote() {
    note.innerHTML = '<b>No sound?</b> This phone or browser cannot play this file\'s audio format (AC3 / EAC3 / DTS / TrueHD), so only the picture plays. ' +
      'Open the <b>⋯</b> menu and choose <b>Pro engine</b>, or <b>Open in VLC</b>. The <b>HLS</b> server (if listed) or another server will have sound.' +
      '<div class="row"><button class="pri" data-n="next">Try another server</button><button data-n="dx">Retry sound decoder</button><button data-n="close">Keep watching</button></div>';
    note.classList.add('show');
  }
  function dxStart(auto) {
    if (dx || !dxOk()) { if (!dxOk()) say('The sound decoder is not available here', 2600); return; }
    var url = curUrl, d = dx = { el: null, ready: false, t0: Date.now(), tries: 0, seekAt: 0, moving: false, lead: 0, target: 0, L: Math.min(6, Math.max(0.15, parseFloat(load('ms_dxl')) || 1)) };
    note.classList.remove('show');
    say('Starting the sound decoder...', 2400);
    new Function('u', 'return import(u)')(dxBase() + '/core.js?v=' + ((window.msDirect && window.msDirect.pv) || '1')).then(function () {
      return window.customElements.whenDefined('ps-player');
    }).then(function () {
      if (dx !== d || curUrl !== url) return;
      var el = document.createElement('ps-player');
      el.setAttribute('wasmurl', dxBase() + '/core.wasm'); el.setAttribute('crossorigin', 'anonymous');
      el.setAttribute('audioonly', ''); el.setAttribute('sw', 'auto'); el.setAttribute('preload', 'auto'); el.setAttribute('playsinline', '');
      el.setAttribute('buffersize', '24'); el.setAttribute('aria-hidden', 'true');
      el.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
      el.addEventListener('error', function () { if (dx === d) dxFail('engine'); });
      d.el = el; box.appendChild(el); el.setAttribute('src', url);
      d.poll = setInterval(function () {
        if (dx !== d) { clearInterval(d.poll); return; }
        var dur = 0; try { dur = el.duration; } catch (e) {}
        if (!d.ready && dur > 0) { d.ready = true; dxReady(d); }
        else if (!d.ready && Date.now() - d.t0 > 30000) dxFail('timeout');
      }, 300);
    }).catch(function () { if (dx === d) dxFail('load'); });
  }
  function dxReady(d) {
    var el = d.el;
    if (!el.audioTracks || !el.audioTracks.length) { dxFail('no audio'); return; }
    if (!dub) uMute = v.muted;
    sa = el; dub = true; v.muted = true; saIdx = -2;
    try { el.volume = v.volume; el.muted = uMute; el.playbackRate = v.playbackRate; } catch (e) {}
    dxFollow(true);
    store('ms_dx_' + ID, '1'); say('Sound decoder on', 1800); paintVol(); drawMenu();
    clearInterval(d.poll); // from now on only watch that the decoder stays alive
    d.poll = setInterval(function () { if (dx !== d) { clearInterval(d.poll); return; } try { if (!(el.duration > 0) && Date.now() - d.t0 > 5000) dxFail('lost'); } catch (e) { dxFail('lost'); } }, 3000);
  }
  // keep the sound on the picture. The engine needs about a second to start playing after a seek (it fills a sound cushion first), so a
  // seek aims that far ahead of the picture. The delay is measured on every start and remembered, so the aim gets exact on this device.
  function dxAim() {
    var d = dx; if (!d || !sa) return;
    d.seekAt = Date.now(); d.moving = false; d.lead = v.paused ? 0 : d.L * v.playbackRate; d.target = v.currentTime + d.lead; // L is in real seconds, the aim in movie seconds
    try { sa.currentTime = d.target; } catch (e) {}
    if (!v.paused) saPlay();
  }
  function dxFollow(hard) {
    var d = dx; if (!d || !d.ready || !sa || v.paused || v.ended) return;
    var now = Date.now(), e, vt = v.currentTime;
    if (hard) { if (now - d.seekAt > 250) { d.tries = 0; dxAim(); } return; }
    try { e = sa.currentTime; } catch (x) { return; }
    if (sa.paused) { if (now - d.seekAt > 600) dxAim(); return; }
    var diff = e - vt;
    if (!d.moving) { // right after a seek the engine clock waits at the target until the sound really starts
      if (e - d.target > 0.1 || now - d.seekAt > 8000) {
        d.moving = true;
        if (d.lead > 0 && e - d.target > 0.1) { d.L = Math.min(6, Math.max(0.15, (d.lead - diff) / v.playbackRate)); store('ms_dxl', d.L.toFixed(2)); }
        if (Math.abs(diff) > 0.12 && d.tries++ < 3) dxAim(); else d.tries = 0; // the first start is the slowest, so it is the one most likely to need a second aim
      }
      return;
    }
    if (Math.abs(diff) > (v.playbackRate === 1 ? 0.4 : 0.8) && now - d.seekAt > 3000) dxAim(); // the engine clock is less steady away from 1x
  }
  box.addEventListener('click', function () { if (dx && dx.ready && sa && !v.paused && sa.paused) { dxFollow(true); saPlay(); } }, true);

  // extra quality versions (720p, 480p...) the owner attached: same movie, switch without losing the position
  function pickQuality(i, quiet, at) {
    var url = i < 0 || !side.video[i] ? origUrl : side.video[i].url;
    if (i >= 0 && !side.video[i]) i = -1;
    if (i === qIdx && v.currentSrc && v.currentSrc.indexOf(url) === 0) return;
    switching = at || (quiet && !started ? { t: 0, play: false, init: true } : { t: v.currentTime || 0, play: !v.paused });
    qIdx = i; started = false; mediaTry = 0; box.classList.add('wait');
    v.src = url; v.load();
    store('ms_pq', i < 0 ? '' : side.video[i].label);
    if (!quiet) say(i < 0 ? 'Quality: Original' : 'Quality: ' + side.video[i].label, 1500);
  }
  function cycle(list, cur, set) { if (!list.length) return false; set(cur + 1 >= list.length ? -1 : cur + 1); drawMenu(); return true; }

  function parseSub(txt) {
    var out = [], blocks = String(txt || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/);
    var re = /((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})\s*-->\s*((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})[^\n]*\n([\s\S]+)/;
    var sec = function (t) { var p = t.replace(',', '.').split(':'), n = 0; for (var i = 0; i < p.length; i++) n = n * 60 + parseFloat(p[i]); return n; };
    blocks.forEach(function (b) {
      var m = re.exec(b); if (!m) return;
      var t = m[3].replace(/\{[^}]*\}/g, '').replace(/<\/?(?:c|v|lang|ruby|rt)[^>]*>/gi, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      t = t.replace(/&lt;(\/?)(i|b|u)&gt;/gi, '<$1$2>').replace(/&amp;(nbsp|lrm|rlm);/g, ' ');
      out.push({ a: sec(m[1]), b: sec(m[2]), t: t.trim() });
    });
    out.sort(function (x, y) { return x.a - y.a; });
    return out;
  }
  var subBox = $('.dp-sub'), lastSub = -2;
  function defSty() { return { sz: 100, col: '#ffffff', bg: 0.72, edge: 'shadow', font: 'sans', pos: 0 }; }
  function loadSty() { var d = defSty(), o = null; try { o = JSON.parse(load('ms_substyle') || 'null'); } catch (e) {} if (o) for (var k in d) if (o[k] !== undefined) d[k] = o[k]; return d; }
  var sty = loadSty();
  function saveSty() { store('ms_substyle', JSON.stringify(sty)); }
  function styleVars() {
    var ed = sty.edge === 'outline' ? '-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,1px 1px 0 #000,0 0 4px #000' : sty.edge === 'shadow' ? '0 1px 3px #000,0 0 7px rgba(0,0,0,.85)' : 'none';
    var ff = sty.font === 'serif' ? 'Georgia,Times New Roman,serif' : sty.font === 'mono' ? 'ui-monospace,Menlo,Consolas,monospace' : 'inherit';
    return '--sz:' + (sty.sz / 100).toFixed(2) + ';--col:' + sty.col + ';--bgc:rgba(0,0,0,' + sty.bg + ');--edge:' + ed + ';--ff:' + ff + ';--pos:' + sty.pos + 'px';
  }
  function styleSub() { if (subBox) { subBox.className = 'dp-sub'; subBox.setAttribute('style', styleVars()); } }
  styleSub();
  function paintSub() {
    if (subIdx < 0 || !subBox) return;
    var t = v.currentTime - subOff, cur = -1, i, lo = 0, hi = subCues.length - 1;
    while (lo <= hi) { var mid = (lo + hi) >> 1; if (subCues[mid].a <= t) { cur = mid; lo = mid + 1; } else hi = mid - 1; }
    // overlapping cues: look a few back
    var lines = [];
    for (i = cur; i >= 0 && i > cur - 4; i--) if (subCues[i].a <= t && t < subCues[i].b) lines.unshift(subCues[i].t);
    var key = lines.join('|');
    if (key === lastSub) return; lastSub = key;
    subBox.innerHTML = lines.length ? '<span>' + lines.join('<br>') + '</span>' : '';
  }
  function pickSub(i, quiet) {
    clearInterval(subT); lastSub = -2;
    if (i < 0 || !side.subs[i]) { subIdx = -1; subCues = []; if (subBox) subBox.innerHTML = ''; store('ms_ps', 'off'); if (!quiet) say('Subtitles off', 1500); return; }
    var want = i; subIdx = i; subCues = [];
    fetch(side.subs[i].url).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
      if (subIdx !== want) return;
      subCues = parseSub(t); subT = setInterval(paintSub, 150); paintSub();
      if (!subCues.length) say('This subtitle file is empty', 2500);
    }).catch(function () { if (subIdx === want) { say('Could not load that subtitle', 2500); subIdx = -1; drawMenu(); } });
    store('ms_ps', side.subs[i].label); if (!quiet) say('Subtitles: ' + side.subs[i].label, 1500);
  }
  function loadSide(url) {
    side = { audio: [], subs: [], video: [] }; if (sideUrl === url) return; sideUrl = url;
    fetch(url).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || sideUrl !== url) return;
      side = { audio: j.audio || [], subs: j.subs || [], video: j.video || [] };
      var pa = load('ms_pa'), ps = load('ms_ps'), pq = load('ms_pq'), i;
      if (pq) for (i = 0; i < side.video.length; i++) if (side.video[i].label === pq) { pickQuality(i, true); break; }
      if (pa) for (i = 0; i < side.audio.length; i++) if (side.audio[i].label === pa) { pickAudio(i, true); break; }
      if (ps && ps !== 'off') for (i = 0; i < side.subs.length; i++) if (side.subs[i].label === ps) { pickSub(i, true); break; }
      drawMenu();
    }).catch(function () {});
  }

  // ---------- "Resume from 41:13?" ----------
  var resumeBox = $('.dp-resume'), resumeT, resumeAt = 0, resumeDone = false;
  // the length of the video can arrive late (some MKV / WebM files): ask again on durationchange / canplay until it is known
  function maybeResume() {
    if (resumeDone) return;
    var p = parseFloat(load(key));
    if (!(p > 15)) { resumeDone = true; return; }
    var d = v.duration; if (!d || !isFinite(d)) return;
    resumeDone = true;
    if (p < d - 30 && v.currentTime < 5) showResume(p);
  }
  function savePos() { if (v.currentTime > 5 && v.duration && isFinite(v.duration) && v.currentTime < v.duration - 5) store(key, v.currentTime); }
  v.addEventListener('pause', savePos); window.addEventListener('pagehide', savePos);
  document.addEventListener('visibilitychange', function () { if (document.hidden) savePos(); });
  function hideResume() { if (resumeBox) resumeBox.classList.remove('show'); clearTimeout(resumeT); }
  function showResume(p) {
    if (!resumeBox) { v.currentTime = p; return; }
    resumeAt = p; resumeBox.querySelector('.rt').textContent = fmt(p); resumeBox.classList.add('show');
    clearTimeout(resumeT); resumeT = setTimeout(hideResume, 15000);
  }
  if (resumeBox) resumeBox.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; e.stopPropagation();
    v.currentTime = b.dataset.a === 'rs1' ? resumeAt : 0; hideResume();
    var pp = v.play(); if (pp && pp.catch) pp.catch(function () {});
  });

  // ---------- load / stop ----------
  window.msDirect = {
    load: function (url, onFail, tracksUrl) {
      destroyHls(); pickAudio(-1, true); pickSub(-1, true); side = { audio: [], subs: [], video: [] }; sideUrl = '';
      wantFallback = onFail; started = false; mediaTry = 0; audioChecked = false; resumeDone = false;
      box.classList.remove('err'); note.classList.remove('show');
      box.classList.add('on', 'wait', 'paused');
      curUrl = url; origUrl = url; qIdx = -1; switching = null; isHls = /\.m3u8(\?|$)/.test(url);
      if (isHls || graphOn()) v.crossOrigin = 'anonymous'; else v.removeAttribute('crossorigin');
      corsPending = graphOn();
      var sp = parseFloat(load('ms_rate')); if (sp > 0) v.playbackRate = sp;
      var vv = parseFloat(load('ms_vol')); if (vv >= 0 && vv <= 1) v.volume = vv;
      if (isHls && window.Hls && window.Hls.isSupported()) {
        base = url.replace(/[^\/]*$/, '');
        hls = new window.Hls({ maxBufferLength: 40, enableWorker: true, startLevel: -1 });
        var E = window.Hls.Events;
        hls.on(E.MANIFEST_PARSED, drawMenu); hls.on(E.AUDIO_TRACKS_UPDATED, drawMenu); hls.on(E.SUBTITLE_TRACKS_UPDATED, drawMenu); hls.on(E.LEVEL_SWITCHED, drawMenu);
        hls.on(E.ERROR, function (e, d) {
          if (!d.fatal) return;
          if (d.type === window.Hls.ErrorTypes.MEDIA_ERROR && mediaTry++ < 2) { hls.recoverMediaError(); return; }
          if (d.type === window.Hls.ErrorTypes.NETWORK_ERROR && mediaTry++ < 2) { hls.startLoad(); return; }
          fail('The adaptive stream could not be played');
        });
        hls.loadSource(url); hls.attachMedia(v);
        fetch(base + 'thumbs/thumbs.vtt').then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) { if (t) cues = parseVtt(t, base + 'thumbs/'); }).catch(function () {});
      } else { v.src = url; v.load(); }
      if (!isHls && tracksUrl) loadSide(tracksUrl);
      drawMenu();
    },
    stop: function () { destroyHls(); pickAudio(-1, true); pickSub(-1, true); box.classList.remove('on'); try { v.pause(); } catch (e) {} v.removeAttribute('src'); try { v.load(); } catch (e) {} }
  };

  // ---------- media events ----------
  v.addEventListener('loadedmetadata', function () {
    tdur.textContent = fmt(v.duration);
    drawMenu();
    if (corsPending) { corsPending = false; if (ensureGraph()) applyGraph(); }
    if (switching && switching.init) switching = null; // the saved quality was applied while the video was still loading: this is still the first start
    if (switching) { var sw = switching; switching = null; try { v.currentTime = Math.min(sw.t, (v.duration || sw.t) - 0.5); } catch (e) {} if (sw.play) { var pp = v.play(); if (pp && pp.catch) pp.catch(function () {}); } return; }
    maybeResume();
    dxWarm(); if (!dx && !dub && !isHls && load('ms_dx_' + ID) === '1') dxStart(true);
    // no picture = a video codec this browser cannot decode (HEVC / AV1 / 10-bit)
    setTimeout(function () { if (!isHls && v.videoWidth === 0 && v.readyState >= 1 && v.duration) fail('This video format cannot be played by your browser'); }, 1800);
  });
  v.addEventListener('canplay', function () { started = true; box.classList.remove('wait'); maybeResume(); });
  v.addEventListener('durationchange', maybeResume);
  v.addEventListener('ended', function () { store(key, 0); });
  v.addEventListener('playing', function () { started = true; box.classList.remove('wait', 'paused'); $('.dp-pp').innerHTML = ICON.pause; ui(); });
  v.addEventListener('pause', function () { box.classList.add('paused'); $('.dp-pp').innerHTML = ICON.play; ui(); });
  v.addEventListener('waiting', function () { if (!v.paused) box.classList.add('wait'); });
  v.addEventListener('seeking', function () { box.classList.add('wait'); });
  v.addEventListener('seeked', function () { box.classList.remove('wait'); });
  v.addEventListener('error', function () {
    if (corsPending && v.crossOrigin === 'anonymous') { corsPending = false; v.removeAttribute('crossorigin'); boost = 1; night = false; store('ms_boost', 1); store('ms_night', '0'); say('Boost is not available for this server', 3500); reloadSrc(); drawMenu(); return; }
    if (qIdx >= 0) { say('That quality could not be played, back to the original', 3500); pickQuality(-1, true, { t: lastT, play: lastPlay }); drawMenu(); return; }
    fail(started ? 'Playback stopped' : 'This file could not be loaded');
  });
  v.addEventListener('volumechange', function () { if (dub) { if (!v.muted) v.muted = true; if (sa) sa.volume = v.volume; } paintVol(); store('ms_vol', v.volume); });
  v.addEventListener('ratechange', function () { store('ms_rate', v.playbackRate); paintBar(); });
  v.addEventListener('progress', function () { try { var b = v.buffered; if (b.length && v.duration) buf.style.width = (b.end(b.length - 1) / v.duration * 100) + '%'; } catch (e) {} });
  v.addEventListener('timeupdate', function () {
    if (!drag && v.duration) { var p = v.currentTime / v.duration * 100; fill.style.width = p + '%'; knob.style.left = p + '%'; }
    tcur.textContent = fmt(v.currentTime);
    if (!switching && v.currentTime > 0.5) { lastT = v.currentTime; lastPlay = !v.paused; }
    var n = Date.now();
    if (n - lastSave > 5000 && v.currentTime > 5) { lastSave = n; store(key, v.currentTime); }
    if (stats.classList.contains('show')) paintStats();
    if (!audioChecked && !isHls && v.currentTime > 1.5 && !v.paused) { audioChecked = true; checkAudio(); }
  });
  v.addEventListener('ended', function () { try { localStorage.removeItem(key); } catch (e) {} });

  // The picture plays but there is no sound: the audio track is a format browsers cannot decode (AC3 / EAC3 / DTS / TrueHD)
  function checkAudio() {
    if (muted() || v.volume === 0 || dub) return;
    var silent = false;
    if (typeof v.webkitAudioDecodedByteCount === 'number') silent = v.webkitAudioDecodedByteCount === 0;
    else if (typeof v.mozHasAudio === 'boolean') silent = v.mozHasAudio === false;
    else if (v.audioTracks && typeof v.audioTracks.length === 'number') silent = v.audioTracks.length === 0;
    if (!silent) return;
    if (dxOk() && !dx && load('ms_dx_' + ID) !== '0') { dxStart(true); return; }
    dxNote();
  }
  note.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.n === 'next') tellParent('audio'); note.classList.remove('show'); if (b.dataset.n === 'dx') { store('ms_dx_' + ID, ''); dxStart(false); } });

  function fail(msg) {
    box.classList.remove('wait'); box.classList.add('err');
    errBox.querySelector('p').textContent = msg;
    if (wantFallback) { var f = wantFallback; wantFallback = null; setTimeout(f, 1200); }
  }
  errBox.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a === 'retry') { var s = v.currentSrc || v.src; box.classList.remove('err'); box.classList.add('wait'); if (hls) { hls.startLoad(); } else { v.load(); } }
    if (b.dataset.a === 'next') tellParent('manual');
  });

  // ---------- seek bar ----------
  function at(e) { var r = seek.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); }
  function move(e) { var f = at(e); fill.style.width = (f * 100) + '%'; knob.style.left = (f * 100) + '%'; tcur.textContent = fmt(f * (v.duration || 0)); }
  seek.addEventListener('pointerdown', function (e) { drag = true; seek.classList.add('drag'); try { seek.setPointerCapture(e.pointerId); } catch (x) {} move(e); });
  seek.addEventListener('pointermove', function (e) { var f = at(e); tip.style.left = Math.min(92, Math.max(8, f * 100)) + '%'; tipT.textContent = fmt(f * (v.duration || 0)); thumbAt(f * (v.duration || 0)); if (drag) move(e); });
  seek.addEventListener('pointerup', function (e) { if (drag && v.duration) v.currentTime = at(e) * v.duration; drag = false; seek.classList.remove('drag'); });
  seek.addEventListener('pointercancel', function () { drag = false; seek.classList.remove('drag'); });

  // ---------- buttons ----------
  $('.dp-pp').onclick = toggle; $('.dp-big').onclick = toggle;
  $('.dp-back').onclick = function () { skip(-10); }; $('.dp-fwd').onclick = function () { skip(10); };
  $('.dp-mute').onclick = function () { setMute(!muted()); };
  vol.oninput = function () { v.volume = parseFloat(vol.value); setMute(v.volume === 0); };
  function fsToggle() {
    var d = document;
    if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
    var el = box; var p = (el.requestFullscreen || el.webkitRequestFullscreen || v.webkitEnterFullscreen);
    if (!p) return;
    var r = p.call(p === v.webkitEnterFullscreen ? v : el);
    if (r && r.then) r.then(function () { try { if (screen.orientation && screen.orientation.lock && v.videoWidth > v.videoHeight) screen.orientation.lock('landscape').catch(function () {}); } catch (e) {} }).catch(function () {});
  }
  $('.dp-fs').onclick = fsToggle;
  document.addEventListener('fullscreenchange', function () { $('.dp-fs').innerHTML = document.fullscreenElement ? ICON.fsx : ICON.fs; });
  var pip = $('.dp-pip'); if (!document.pictureInPictureEnabled) pip.style.display = 'none';
  pip.onclick = function () { if (document.pictureInPictureElement) document.exitPictureInPicture(); else if (v.requestPictureInPicture) v.requestPictureInPicture().catch(function () {}); };
  function openMenu(mode, e) {
    e.stopPropagation();
    if (menu.classList.contains('open') && menuMode === mode) { menu.classList.remove('open'); return; }
    hideResume(); menuMode = mode; drawMenu(); menu.classList.add('open'); ui();
    var bt = e.currentTarget || (e.target && e.target.closest && e.target.closest('button'));
    menu.style.right = (bt && box.clientWidth > 600) ? Math.max(8, Math.round(box.getBoundingClientRect().right - bt.getBoundingClientRect().right)) + 'px' : '';
    var f = menu.querySelector('.dp-find'); if (f && !(window.matchMedia && window.matchMedia('(hover:none)').matches)) f.focus();
  }
  $('.dp-more').onclick = function (e) { openMenu('main', e); };
  $('.dp-spd').onclick = function (e) { openMenu('spd', e); };
  $('.dp-fit').onclick = function (e) { e.stopPropagation(); box.classList.toggle('fill'); say(box.classList.contains('fill') ? 'Fill screen' : 'Fit to screen', 1200); };
  if ($('.dp-q')) $('.dp-q').onclick = function (e) { openMenu('q', e); };
  if ($('.dp-aud')) $('.dp-aud').onclick = function (e) { openMenu('a', e); };
  if ($('.dp-cc')) $('.dp-cc').onclick = function (e) { openMenu('s', e); };
  menu.onclick = function (e) { e.stopPropagation(); };

  // ---------- menus: quality chip, audio, subtitles and settings ----------
  var speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function inf() { return window.msDirect.info || {}; }
  // the usual name of a picture size: width first (1920x800 = 1080p), then height; an odd size keeps its own height
  function snapQ(w, h) {
    var near = function (x, list) { for (var i = 0; i < list.length; i++) if (x >= list[i][0] * 0.94 && x <= list[i][0] * 1.06) return list[i][1]; return 0; };
    return near(w || 0, [[3840, 2160], [2560, 1440], [1920, 1080], [1280, 720], [854, 480], [640, 360], [426, 240], [256, 144]]) || near(h || 0, [[2160, 2160], [1440, 1440], [1080, 1080], [720, 720], [576, 576], [480, 480], [360, 360], [240, 240], [144, 144]]) || h || 0;
  }
  function fmtSize(b) { if (!b) return ''; return b >= 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : b >= 1048576 ? (b / 1048576).toFixed(b >= 1.05e8 ? 0 : 1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function fmtRate(bps) { if (!bps || !isFinite(bps)) return ''; return bps >= 1e6 ? (bps / 1e6).toFixed(bps >= 1e7 ? 0 : 1) + ' Mbps' : Math.round(bps / 1000) + ' kbps'; }
  function chan(n) { return n === 1 ? 'Mono' : n === 2 ? 'Stereo' : n === 6 ? '5.1' : n === 8 ? '7.1' : n ? n + 'ch' : ''; }
  function badge(h) { return h >= 2160 ? '4K' : h >= 720 ? 'HD' : ''; }
  function chips(list) { var h = ''; list.forEach(function (c) { if (c && c[0]) h += '<em' + (c[1] ? ' class="' + c[1] + '"' : '') + '>' + esc(c[0]) + '</em>'; }); return h ? '<i class="dp-chips">' + h + '</i>' : ''; }
  function row(attr, idx, on, title, list) { return '<button ' + attr + '="' + idx + '" class="' + (on ? 'on' : '') + '"><span class="mi"><b>' + esc(title) + '</b>' + chips(list || []) + '</span></button>'; }
  function hlsCodec(L) { var c = String((L && L.videoCodec) || '').toLowerCase(); return /^(avc|h264)/.test(c) ? 'H.264' : /^(hvc|hev)/.test(c) ? 'HEVC' : /^av01/.test(c) ? 'AV1' : /^vp0?9/.test(c) ? 'VP9' : ''; }
  function lang(t, m) { var l = String((t && t.lang) || (m && m.lang) || '').toUpperCase(); return l.length > 3 ? '' : l; }

  // short text for the bar buttons
  function codecOf(c) { return c === 'H.264' || c === 'AVC' ? 'H.264' : c || ''; }
  function chShort(n) { return n === 1 ? '1.0' : n === 2 ? '2.0' : n === 6 ? '5.1' : n === 8 ? '7.1' : n ? n + 'ch' : ''; }
  function qLabel() {  // [prefix, value]  e.g. ['Original', '1080p HEVC'] or ['', '720p H.264']
    var o = inf(), h = 0, c = '';
    if (hls && hls.levels && hls.levels.length > 1) {
      var L = hls.levels[hls.currentLevel]; h = L ? L.height : 0; c = hlsCodec(L);
      return [hls.autoLevelEnabled ? 'Auto' : '', (h ? h + 'p' : 'Auto') + (c ? ' ' + c : '')];
    }
    if (qIdx >= 0 && side.video[qIdx]) { var m = side.video[qIdx].meta || {}; return ['', (m.q || side.video[qIdx].label) + (m.vc ? ' ' + codecOf(m.vc) : '')]; }
    h = v.videoHeight ? snapQ(v.videoWidth, v.videoHeight) : (parseInt(o.res, 10) || 0);
    return ['Original', (h ? h + 'p' : 'Auto') + (o.codec ? ' ' + o.codec : '')];
  }
  function btn(icon, label, cls) { return icon + (label ? '<span class="lb' + (cls ? ' ' + cls : '') + '">' + esc(label) + '</span>' : ''); }
  // show only the buttons that have something to choose
  function paintBar() {
    var qb = $('.dp-q'), ab = $('.dp-aud'), cb = $('.dp-cc'), sp = $('.dp-spd'); if (!qb || !ab || !cb) return;
    var hq = !!(hls && hls.levels && hls.levels.length > 1), ha = !!(hls && hls.audioTracks && hls.audioTracks.length > 1), hs = !!(hls && hls.subtitleTracks && hls.subtitleTracks.length);
    var hasQ = isHls ? hq : side.video.length > 0;
    var hasA = isHls ? ha : true; // the audio button also holds the volume boost
    var hasS = isHls ? hs : side.subs.length > 0;
    qb.classList.toggle('has', hasQ); ab.classList.toggle('has', hasA); cb.classList.toggle('has', hasS);
    if (sp) sp.textContent = (v.playbackRate === 1 ? '1' : String(v.playbackRate)) + '×';
    if (hasQ) { var ql = qLabel(); qb.innerHTML = ICON.up + '<span>' + (ql[0] ? '<span class="lb">' + esc(ql[0]) + ' · </span>' : '') + '<span class="qv">' + esc(ql[1]) + '</span></span>'; qb.title = 'Quality: ' + (ql[0] ? ql[0] + ' · ' : '') + ql[1]; }
    if (hasA) {
      var al = 'Original', on = false;
      if (isHls) { var ht = hls.audioTracks[hls.audioTrack]; if (ht) { al = String(ht.lang || ht.name || '').toUpperCase().slice(0, 6); on = hls.audioTrack > 0; } }
      else if (saIdx >= 0 && side.audio[saIdx]) { var at = side.audio[saIdx], am = at.meta || {}; al = (String(at.lang || am.lang || at.label).toUpperCase().slice(0, 3) + ' ' + chShort(am.ch)).trim(); on = true; }
      ab.innerHTML = btn(ICON.mic, al); ab.classList.toggle('off', !on && !graphOn()); ab.title = 'Audio: ' + al;
    }
    if (hasS) {
      var sl = 'Off', son = false;
      if (isHls) { var st = hls.subtitleTrack > -1 ? hls.subtitleTracks[hls.subtitleTrack] : null; if (st) { sl = String(st.lang || st.name).toUpperCase().slice(0, 4); son = true; } }
      else if (subIdx >= 0 && side.subs[subIdx]) { var sb = side.subs[subIdx]; sl = String(sb.lang || (sb.meta && sb.meta.lang) || sb.label).toUpperCase().slice(0, 4); son = true; }
      cb.innerHTML = btn(ICON.cc, sl); cb.classList.toggle('off', !son); cb.title = 'Subtitles: ' + sl;
    }
  }

  function menuQ() {
    var h = '<h4>Quality</h4>', i, dur = v.duration || 0;
    if (hls && hls.levels && hls.levels.length > 1) {
      var cur = hls.currentLevel > -1 && hls.levels[hls.currentLevel] ? hls.levels[hls.currentLevel].height + 'p' : '';
      h += row('data-q', -1, hls.autoLevelEnabled, 'Auto', [[hls.autoLevelEnabled ? cur : '', 'hi']]);
      for (i = hls.levels.length - 1; i >= 0; i--) h += row('data-q', i, !hls.autoLevelEnabled && hls.currentLevel === i, hls.levels[i].height + 'p', [[hlsCodec(hls.levels[i])], [fmtRate(hls.levels[i].bitrate)]]);
      return h;
    }
    var o = inf(), oh = v.videoHeight ? snapQ(v.videoWidth, v.videoHeight) : (parseInt(o.res, 10) || 0);
    h += row('data-sq', -1, qIdx < 0, 'Original', [[oh ? oh + 'p' : '', 'hi'], [o.codec], [fmtSize(o.bytes)], [o.bytes && dur ? fmtRate(o.bytes * 8 / dur) : '']]);
    side.video.forEach(function (t, n) {
      var m = t.meta || {};
      h += row('data-sq', n, qIdx === n, t.label, [[m.vc], [fmtSize(m.size)], [fmtRate(m.br || (m.size && dur ? m.size * 8 / dur : 0))]]);
    });
    return h;
  }
  function segRow(name, attr, items) { return '<div class="dp-seg"><span>' + name + '</span>' + items.map(function (x) { return '<button ' + attr + '="' + x[0] + '" class="' + (x[2] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
  // ---------- volume boost + night mode (Web Audio). The video must be read with CORS for this, so it is switched on only when asked for ----------
  var actx = null, gnode = null, comp = null, srcV = null, srcA = null, boost = parseFloat(load('ms_boost')) || 1, night = load('ms_night') === '1', corsPending = false;
  function graphOn() { return boost > 1.001 || night; }
  function ensureGraph() {
    if (actx) return true;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { actx = new AC(); srcV = actx.createMediaElementSource(v); gnode = actx.createGain(); comp = actx.createDynamicsCompressor(); if (sa && sa.crossOrigin === 'anonymous') srcA = actx.createMediaElementSource(sa); return true; } catch (e) { actx = null; return false; }
  }
  function applyGraph() {
    if (!actx) return;
    try {
      srcV.disconnect(); if (srcA) srcA.disconnect(); gnode.disconnect(); comp.disconnect();
      srcV.connect(gnode); if (srcA) srcA.connect(gnode);
      gnode.gain.value = boost * (night ? 2.2 : 1);
      if (night) { comp.threshold.value = -38; comp.knee.value = 28; comp.ratio.value = 10; comp.attack.value = 0.004; comp.release.value = 0.3; }
      else { comp.threshold.value = -2; comp.knee.value = 0; comp.ratio.value = 20; comp.attack.value = 0.002; comp.release.value = 0.1; }
      if (graphOn()) { gnode.connect(comp); comp.connect(actx.destination); } else gnode.connect(actx.destination);
      if (actx.state === 'suspended') actx.resume();
    } catch (e) {}
  }
  function reloadSrc() { switching = { t: v.currentTime || 0, play: !v.paused }; started = false; mediaTry = 0; box.classList.add('wait'); v.src = qIdx >= 0 && side.video[qIdx] ? side.video[qIdx].url : origUrl; v.load(); }
  function useGraph() {
    if (!isHls && v.crossOrigin !== 'anonymous') { v.crossOrigin = 'anonymous'; corsPending = true; reloadSrc(); return; }
    if (ensureGraph()) applyGraph();
  }
  function setBoost(x) { boost = x; store('ms_boost', x); if (graphOn() || actx) useGraph(); say(x > 1.001 ? 'Volume boost ' + Math.round(x * 100) + '%' : 'Volume boost off', 1400); paintBar(); }
  function setNight(b) { night = !!b; store('ms_night', night ? '1' : '0'); if (graphOn() || actx) useGraph(); say(night ? 'Night mode on' : 'Night mode off', 1400); paintBar(); }
  box.addEventListener('pointerdown', function () { if (actx && actx.state === 'suspended') actx.resume(); }, true);
  v.addEventListener('play', function () { if (actx && actx.state === 'suspended') actx.resume(); });

  function menuA() {
    var h = '<h4>Audio</h4>', i;
    if (hls && hls.audioTracks && hls.audioTracks.length > 1) {
      hls.audioTracks.forEach(function (t, n) { h += row('data-au', n, hls.audioTrack === n, t.name, [[lang(t)]]); });
    } else if (!isHls && side.audio.length) {
      h += row('data-sa', -1, saIdx < 0, 'Original', [['Default']]);
      side.audio.forEach(function (t, n) { var m = t.meta || {}; h += row('data-sa', n, saIdx === n, t.label, [[lang(t, m), 'hi'], [m.ac], [chan(m.ch)], [fmtRate(m.br)], [fmtSize(m.size)]]); });
    } else if (!isHls && v.audioTracks && v.audioTracks.length > 1) {
      for (i = 0; i < v.audioTracks.length; i++) h += row('data-na', i, v.audioTracks[i].enabled, v.audioTracks[i].label || v.audioTracks[i].language || ('Track ' + (i + 1)), []);
    }
    if (!isHls && dxOk()) {
      var on = !!(dx && dx.ready);
      if (h === '<h4>Audio</h4>') h = '';
      h += '<h4>Sound decoder</h4>';
      if (on && sa && sa.audioTracks && sa.audioTracks.length) {
        for (i = 0; i < sa.audioTracks.length; i++) { var at = sa.audioTracks[i]; h += row('data-dxt', i, !!at.enabled, dxName(at, i), [[String(at.language || '').toUpperCase().slice(0, 3), 'hi']]); }
        h += '<button data-dx="off"><span class="mi"><b>Turn off the sound decoder</b><i class="dp-chips"><em>back to the original sound</em></i></span></button>';
      } else if (dx) {
        h += '<button disabled><span class="mi"><b>Starting the sound decoder...</b></span></button>';
      } else {
        h += '<button data-dx="on"><span class="mi"><b>Use the sound decoder</b><i class="dp-chips"><em>for DTS, AC3, EAC3, TrueHD sound</em></i></span></button>';
      }
    }
    if (dx && dx.ready) return h;
    h += '<h4>Sound</h4>' + segRow('Volume boost', 'data-boost', [['1', 'Off', Math.abs(boost - 1) < 0.01], ['1.5', '150%', Math.abs(boost - 1.5) < 0.01], ['2', '200%', Math.abs(boost - 2) < 0.01], ['3', '300%', Math.abs(boost - 3) < 0.01]]);
    h += '<button data-night="1" class="' + (night ? 'on' : '') + '"><span class="mi"><b>Night mode</b><i class="dp-chips"><em>evens out loud and quiet parts</em></i></span></button>';
    return h;
  }
  function menuS() {
    var useHls = !!(hls && hls.subtitleTracks && hls.subtitleTracks.length), list = useHls ? hls.subtitleTracks : side.subs;
    var h = '<h4>Subtitles <small>(' + list.length + ')</small></h4>';
    if (list.length > 7) h += '<input class="dp-find" type="search" placeholder="Search subtitles" aria-label="Search subtitles" autocomplete="off">';
    if (useHls) {
      h += row('data-su', -1, hls.subtitleTrack === -1, 'Off', []);
      list.forEach(function (t, n) { h += row('data-su', n, hls.subtitleTrack === n, t.name, [[lang(t)]]); });
      return h;
    }
    h += row('data-ss', -1, subIdx < 0, 'Off', []);
    list.forEach(function (t, n) { var m = t.meta || {}; h += row('data-ss', n, subIdx === n, t.label, [[lang(t, m), 'hi'], [m.fmt]]); });
    if (subIdx >= 0) {
      h += '<h4>Style</h4><div class="dp-prev" style="' + styleVars() + '"><span>Sample subtitle text</span></div>';
      h += '<div class="dp-seg"><span>Size</span><button data-sty="sz-">&minus;</button><button class="val" disabled>' + sty.sz + '%</button><button data-sty="sz+">+</button></div>';
      h += '<div class="dp-seg"><span>Color</span>' + ['#ffffff', '#ffe14d', '#7df9ff', '#8dff8a', '#ff9ad5'].map(function (c) { return '<button class="sw' + (sty.col === c ? ' on' : '') + '" data-col="' + c + '" style="background:' + c + '" aria-label="Color"></button>'; }).join('') + '</div>';
      h += segRow('Background', 'data-bg', [['0', 'Off', sty.bg === 0], ['0.4', 'Light', sty.bg === 0.4], ['0.72', 'Dark', sty.bg === 0.72], ['1', 'Solid', sty.bg === 1]]);
      h += segRow('Edge', 'data-edge', [['none', 'None', sty.edge === 'none'], ['shadow', 'Shadow', sty.edge === 'shadow'], ['outline', 'Outline', sty.edge === 'outline']]);
      h += segRow('Font', 'data-font', [['sans', 'Sans', sty.font === 'sans'], ['serif', 'Serif', sty.font === 'serif'], ['mono', 'Mono', sty.font === 'mono']]);
      h += '<div class="dp-seg"><span>Position</span><button data-sty="pos-">Lower</button><button data-sty="pos+">Higher</button></div>';
      h += '<div class="dp-seg"><span>Delay</span><button data-sd="-0.5">&minus;</button><button class="val" disabled>' + (subOff > 0 ? '+' : '') + subOff.toFixed(1) + 's</button><button data-sd="0.5">+</button></div>';
      h += '<button data-sty="reset"><span>Reset style</span></button>';
    }
    return h;
  }
  function menuSpd() {
    var h = '<h4>Playback speed</h4>';
    speeds.forEach(function (x) { h += '<button data-s="' + x + '" class="' + (v.playbackRate === x ? 'on' : '') + '"><span>' + (x === 1 ? 'Normal' : x + 'x') + '</span></button>'; });
    return h;
  }
  function menuMain() {
    var h = '<h4>More</h4>';
    if (!isHls && curUrl && window.msDirect.vlc !== false) h += '<button data-a="vlc"><span class="dp-vlc">' + ICON.vlc + 'Open in VLC <small>(all audio + subtitles)</small></span></button>';
    if (!isHls) h += '<button data-a="pro"><span>Pro engine <small>(DDP 5.1, chapters, HEVC, MKV)</small></span></button>';
    h += '<button data-a="stats"><span>Stats for nerds</span></button><button data-a="dl"><span>Download page</span></button>';
    return h;
  }
  function drawMenu() {
    paintBar();
    var f = menu.querySelector('.dp-find');
    if (f && document.activeElement === f) return; // the viewer is typing in the search box: do not wipe it
    menu.classList.toggle('rich', menuMode === 'q' || menuMode === 'a' || menuMode === 's');
    menu.innerHTML = menuMode === 'q' ? menuQ() : menuMode === 'a' ? menuA() : menuMode === 's' ? menuS() : menuMode === 'spd' ? menuSpd() : menuMain();
  }
  // type to filter a long subtitle list; Esc closes the menu
  menu.addEventListener('input', function (e) {
    if (!e.target.classList || !e.target.classList.contains('dp-find')) return;
    var q = e.target.value.trim().toLowerCase(), bs = menu.querySelectorAll('button[data-ss],button[data-su]');
    for (var i = 0; i < bs.length; i++) { var off = bs[i].dataset.ss === '-1' || bs[i].dataset.su === '-1'; bs[i].style.display = (!q || off || bs[i].textContent.toLowerCase().indexOf(q) >= 0) ? '' : 'none'; }
  });
  menu.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); menu.classList.remove('open'); } });
  menu.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var d = b.dataset, keep = false;
    if (d.q !== undefined && hls) { hls.currentLevel = +d.q; say(+d.q < 0 ? 'Quality: Auto' : 'Quality: ' + hls.levels[+d.q].height + 'p', 1500); }
    if (d.au !== undefined && hls) { hls.audioTrack = +d.au; say('Audio: ' + hls.audioTracks[+d.au].name, 1500); }
    if (d.na !== undefined) { for (var i = 0; i < v.audioTracks.length; i++) v.audioTracks[i].enabled = i === +d.na; }
    if (d.su !== undefined && hls) { hls.subtitleTrack = +d.su; say(+d.su < 0 ? 'Subtitles off' : 'Subtitles: ' + hls.subtitleTracks[+d.su].name, 1500); }
    if (d.sq !== undefined) pickQuality(+d.sq);
    if (d.sty) { var o = d.sty; if (o === 'sz-') sty.sz = Math.max(50, sty.sz - 10); else if (o === 'sz+') sty.sz = Math.min(220, sty.sz + 10); else if (o === 'pos-') sty.pos = Math.max(-40, sty.pos - 12); else if (o === 'pos+') sty.pos = Math.min(160, sty.pos + 12); else if (o === 'reset') sty = defSty(); saveSty(); styleSub(); keep = true; }
    if (d.col) { sty.col = d.col; saveSty(); styleSub(); keep = true; }
    if (d.bg !== undefined) { sty.bg = parseFloat(d.bg); saveSty(); styleSub(); keep = true; }
    if (d.edge) { sty.edge = d.edge; saveSty(); styleSub(); keep = true; }
    if (d.font) { sty.font = d.font; saveSty(); styleSub(); keep = true; }
    if (d.boost !== undefined) { setBoost(parseFloat(d.boost)); keep = true; }
    if (d.night) { setNight(!night); keep = true; }
    if (d.dx === 'on') dxStart(false);
    if (d.dx === 'off') pickAudio(-1);
    if (d.dxt !== undefined && dx && dx.ready) { try { sa.audioTracks[+d.dxt].enabled = true; } catch (e) {} setTimeout(function () { try { dxFollow(true); if (!v.paused) saPlay(); } catch (e) {} drawMenu(); }, 500); keep = true; }
    if (d.sa !== undefined) pickAudio(+d.sa);
    if (d.ss !== undefined) pickSub(+d.ss);
    if (d.sd !== undefined) { subOff += parseFloat(d.sd); lastSub = -2; paintSub(); say('Subtitle delay ' + (subOff > 0 ? '+' : '') + subOff.toFixed(1) + 's', 1200); keep = true; }
    if (d.s) { v.playbackRate = parseFloat(d.s); say('Speed ' + d.s + 'x', 1200); }
    if (d.a === 'fit') box.classList.toggle('fill');
    if (d.a === 'vlc') openVlc();
    if (d.a === 'pro') { store('ms_engine_' + ID, 'pro'); try { var pu = new URL(location.href); pu.searchParams.set('e', 'pro'); location.replace(pu.toString()); } catch (e) { location.reload(); } }
    if (d.a === 'stats') stats.classList.toggle('show');
    if (d.a === 'dl') window.open(location.origin + '/file/' + ID, '_blank');
    drawMenu(); if (!keep) menu.classList.remove('open');
  });
  // hand the same link to VLC (it shows every audio track and subtitle of the file)
  function openVlc() {
    var u = curUrl.replace(/[?&]inline=1/, '').replace(/\/p\/([^\/?]+\/)/, '/d/$1'), ua = navigator.userAgent || '', nm = (decodeURIComponent((u.split('?')[0].split('/').pop()) || 'video') || 'video').replace(/\.[a-z0-9]{1,4}$/i, '');
    v.pause();
    if (/Android/i.test(ua)) { location.href = 'intent:' + u.replace(/^https?:\/\//, '//') + '#Intent;scheme=' + (u.indexOf('https') === 0 ? 'https' : 'http') + ';package=org.videolan.vlc;type=video/*;end'; say('Opening VLC...', 2500); return; }
    if (/iPhone|iPad|iPod/i.test(ua)) { location.href = 'vlc-x-callback://x-callback-url/stream?url=' + encodeURIComponent(u); say('Opening VLC...', 2500); return; }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['#EXTM3U\n#EXTINF:-1,' + nm + '\n' + u + '\n'], { type: 'audio/x-mpegurl' }));
    a.download = nm.slice(0, 60) + '.m3u'; document.body.appendChild(a); a.click(); a.remove();
    say('Open the downloaded .m3u file with VLC', 4000);
  }
  function paintStats() {
    var q = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality() : {}, b = 0;
    try { var r = v.buffered; if (r.length) b = r.end(r.length - 1) - v.currentTime; } catch (e) {}
    var lv = hls && hls.currentLevel > -1 ? hls.levels[hls.currentLevel] : null;
    stats.innerHTML = 'Mode: ' + (isHls ? 'HLS adaptive' : 'Direct' + (qIdx >= 0 ? ' (' + side.video[qIdx].label + ')' : '')) + '<br>Resolution: ' + v.videoWidth + 'x' + v.videoHeight + '<br>Buffer: ' + b.toFixed(1) + 's<br>Dropped: ' + (q.droppedVideoFrames || 0) + ' / ' + (q.totalVideoFrames || 0) + '<br>Speed: ' + v.playbackRate + 'x' + (lv ? '<br>Level: ' + lv.height + 'p @ ' + Math.round(lv.bitrate / 1000) + ' kbps<br>Bandwidth: ' + (Math.round((hls.bandwidthEstimate || 0) / 1e5) / 10) + ' Mbps' : '');
  }

  // ---------- right-click menu (like YouTube): loop, speed, audio boost, night mode, subtitles, copy link ... ----------
  var ctx = $('.dp-ctx'), ctxAcc = '';
  var CI = { loop: ICON.loop, spd: ICON.spdc, vol: ICON.vol, moon: ICON.moon, cc: ICON.cc, pip: ICON.pip, link: ICON.link, info: ICON.info, vlc: ICON.vlc, dl: ICON.dl };
  function citem(ic, label, attr, o) {
    o = o || {};
    return '<button ' + attr + (o.on ? ' class="on"' : '') + '><span class="ci">' + CI[ic] + '</span><span class="cl">' + label + '</span>' + (o.val ? '<span class="cv">' + o.val + '</span>' : '') + (o.chev ? '<span class="cx">' + (ctxAcc === o.chev ? '&#9662;' : '&#9656;') + '</span>' : '') + (o.on ? '<span class="ck">&#10003;</span>' : '') + '</button>';
  }
  function buildCtx() {
    var h = citem('loop', 'Loop', 'data-c="loop"', { on: v.loop });
    h += citem('spd', 'Playback speed', 'data-c="spd"', { val: v.playbackRate === 1 ? 'Normal' : v.playbackRate + 'x', chev: 'spd' });
    if (ctxAcc === 'spd') h += '<div class="csub">' + speeds.map(function (x) { return '<button data-c="speed" data-x="' + x + '" class="' + (v.playbackRate === x ? 'on' : '') + '">' + (x === 1 ? 'Normal' : x + 'x') + '</button>'; }).join('') + '</div>';
    h += citem('vol', 'Audio boost', 'data-c="boost"', { val: boost > 1.001 ? Math.round(boost * 100) + '%' : 'Off', chev: 'boost' });
    if (ctxAcc === 'boost') h += '<div class="csub">' + [[1, 'Off'], [1.5, '150%'], [2, '200%'], [3, '300%']].map(function (x) { return '<button data-c="bst" data-x="' + x[0] + '" class="' + (Math.abs(boost - x[0]) < 0.01 ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
    h += citem('moon', 'Night mode', 'data-c="night"', { on: night });
    if (side.subs.length || (hls && hls.subtitleTracks && hls.subtitleTracks.length)) h += citem('cc', 'Subtitles and style', 'data-c="subs"');
    h += '<i class="csep"></i>';
    if (document.pictureInPictureEnabled) h += citem('pip', 'Picture in picture', 'data-c="pip"');
    h += citem('link', 'Copy video link', 'data-c="copy"');
    h += citem('info', 'Stats for nerds', 'data-c="stats"', { on: stats.classList.contains('show') });
    if (!isHls && curUrl && window.msDirect.vlc !== false) h += citem('vlc', 'Open in VLC', 'data-c="vlc"');
    h += citem('dl', 'Download page', 'data-c="dl"');
    h += '<i class="csep"></i><div class="cft">MultiServer Player</div>';
    ctx.innerHTML = h;
  }
  function rebuildCtx() { var l = ctx.style.left, t = ctx.style.top; buildCtx(); ctx.style.left = l; ctx.style.top = t; }
  function openCtx(x, y) {
    menu.classList.remove('open'); hideResume(); buildCtx(); ctx.classList.add('open');
    var r = box.getBoundingClientRect(), w = ctx.offsetWidth, hh = ctx.offsetHeight;
    var l = Math.max(8, Math.min(x - r.left, r.width - w - 8)), t = y - r.top; if (t + hh > r.height - 8) t = Math.max(8, r.height - hh - 8);
    ctx.style.left = l + 'px'; ctx.style.top = t + 'px'; ui();
  }
  function closeCtx() { if (ctx) { ctx.classList.remove('open'); ctxAcc = ''; } }
  function copyText(t) { try { navigator.clipboard.writeText(t).then(function () { say('Link copied', 1400); }, function () { say('Could not copy the link', 1400); }); } catch (e) { say('Could not copy the link', 1400); } }
  box.addEventListener('contextmenu', function (e) { e.preventDefault(); e.stopPropagation(); openCtx(e.clientX, e.clientY); }, true);
  v.addEventListener('dragstart', function (e) { e.preventDefault(); });
  ctx.addEventListener('click', function (e) {
    e.stopPropagation(); var b = e.target.closest('button'); if (!b) return;
    var c = b.dataset.c, x = parseFloat(b.dataset.x);
    if (c === 'spd' || c === 'boost') { ctxAcc = ctxAcc === c ? '' : c; rebuildCtx(); return; }
    if (c === 'speed') v.playbackRate = x;
    else if (c === 'bst') setBoost(x);
    else if (c === 'night') setNight(!night);
    else if (c === 'loop') { v.loop = !v.loop; say(v.loop ? 'Loop on' : 'Loop off', 1200); }
    else if (c === 'subs') { menuMode = 's'; drawMenu(); menu.style.right = ''; menu.classList.add('open'); }
    else if (c === 'pip') $('.dp-pip').click();
    else if (c === 'copy') copyText(location.origin + '/file/' + ID);
    else if (c === 'stats') stats.classList.toggle('show');
    else if (c === 'vlc') openVlc();
    else if (c === 'dl') window.open(location.origin + '/file/' + ID, '_blank');
    if (c === 'speed' || c === 'bst' || c === 'night' || c === 'loop') { rebuildCtx(); return; }
    closeCtx();
  });
  document.addEventListener('click', closeCtx); window.addEventListener('blur', closeCtx); window.addEventListener('resize', closeCtx);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeCtx(); });

  // ---------- gestures + keyboard ----------
  var lastTap = 0, tapT;
  function flash(side, txt) { var f = $('.dp-flash.' + side); f.textContent = txt; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  v.addEventListener('click', function (e) {
    var now = Date.now(), r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
    if (menu.classList.contains('open')) { menu.classList.remove('open'); return; }
    if (now - lastTap < 300) {
      clearTimeout(tapT); lastTap = 0;
      if (x < 0.35) { skip(-10); flash('l', '-10s'); } else if (x > 0.65) { skip(10); flash('r', '+10s'); } else fsToggle();
      return;
    }
    lastTap = now;
    var touch = e.pointerType === 'touch' || (window.matchMedia && window.matchMedia('(hover:none)').matches);
    tapT = setTimeout(function () { if (touch && !box.classList.contains('ui') && !v.paused) ui(); else toggle(); }, 300);
  });
  box.addEventListener('mousemove', ui); box.addEventListener('touchstart', ui, { passive: true });
  document.addEventListener('click', function () { menu.classList.remove('open'); });
  document.addEventListener('keydown', function (e) {
    if (!box.classList.contains('on') || /INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) return;
    var k = e.key;
    if (k === ' ' || k === 'k') { e.preventDefault(); toggle(); }
    else if (k === 'ArrowRight') { skip(5); flash('r', '+5s'); } else if (k === 'ArrowLeft') { skip(-5); flash('l', '-5s'); }
    else if (k === 'j') { skip(-10); flash('l', '-10s'); } else if (k === 'l') { skip(10); flash('r', '+10s'); }
    else if (k === 'ArrowUp') { e.preventDefault(); setMute(false); v.volume = Math.min(1, v.volume + 0.1); say('Volume ' + Math.round(v.volume * 100) + '%', 900); }
    else if (k === 'ArrowDown') { e.preventDefault(); v.volume = Math.max(0, v.volume - 0.1); say('Volume ' + Math.round(v.volume * 100) + '%', 900); }
    else if (k === 'c' || k === 'C') { if (cycle(side.subs, subIdx, function (n) { pickSub(n); })) { /* toast by pickSub */ } else say('No subtitles for this video', 1500); }
    else if (k === 'a' || k === 'A') { if (!cycle(side.audio, saIdx, function (n) { pickAudio(n); })) say('No extra audio for this video', 1500); }
    else if (k === 'q' || k === 'Q') { if (!cycle(side.video, qIdx, function (n) { pickQuality(n); })) say('No other quality for this video', 1500); }
    else if (k === 'm') setMute(!muted()); else if (k === 'f') fsToggle(); else if (k === 'i') stats.classList.toggle('show');
    else if (k === '>') { v.playbackRate = Math.min(2, v.playbackRate + 0.25); say(v.playbackRate + 'x', 900); }
    else if (k === '<') { v.playbackRate = Math.max(0.25, v.playbackRate - 0.25); say(v.playbackRate + 'x', 900); }
    else if (/^[0-9]$/.test(k) && v.duration) v.currentTime = v.duration * (+k) / 10;
    ui();
  });
  box.classList.add('paused');
})();
`;
