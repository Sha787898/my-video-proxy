'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { parseTitle, subLine } from '../../../utils/titleParse';
import { hdrOf, langName, qBadge } from './hdr';

// ===== Pro engine =====
// Plays what a normal <video> cannot: MKV, HEVC / AV1, DDP 5.1 (E-AC3), DTS, TrueHD, embedded chapters, every audio track and subtitle.
// The decoder is an Apache-2.0 open-source WebAssembly player (see THIRD_PARTY_NOTICES.txt), served from /player/pro with neutral names.
const BASE = (process.env.NEXT_PUBLIC_PRO_BASE || '/player/pro').replace(/\/+$/, '');
const TAG = 'ps-player';
const ENGINE_V = '53'; // bump when public/player/pro/core.js changes: browsers keep the engine for a week, this makes them fetch the new one
const importModule = new Function('u', 'return import(u)'); // a plain dynamic import: the bundler must not try to bundle the engine
const ACCENT = '#ef4444 #f87171';
const SKIP_MS = 8000;

const INTRO_RE = /\b(intro|opening|op\d*|title sequence|recap|previously|cold open)\b/i;
const OUTRO_RE = /\b(outro|ending|ed\d*|end credits|credits|closing)\b/i;

// the title card and the Skip button live INSIDE the player's own page (shadow root): the player is what goes full screen, anything outside it disappears
const OVER_CSS = `
.ms-over { position:absolute; inset:0; z-index:10; pointer-events:none; font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; }
/* title, like a streaming app: name, year or season / episode, languages */
.ms-head { position:absolute; left:0; right:0; top:0; padding:22px max(22px,env(safe-area-inset-right)) 46px max(22px,env(safe-area-inset-left)); opacity:0; transform:translateY(-8px); transition:opacity .35s ease, transform .35s ease; background:linear-gradient(180deg, rgba(0,0,0,.78), rgba(0,0,0,.35) 60%, transparent); }
.ms-head.on { opacity:1; transform:none; }
.ms-head h1 { margin:0; font-weight:700; font-size:clamp(16px,1.9vw,22px); line-height:1.2; letter-spacing:-.01em; color:#fff; text-shadow:0 2px 14px rgba(0,0,0,.6); max-width:80%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ms-head p { margin:4px 0 0; font-weight:500; font-size:clamp(11px,1vw,13px); line-height:1.35; color:#cbd5e1; text-shadow:0 1px 8px rgba(0,0,0,.7); }
.ms-head p b { color:#fdba74; font-weight:700; }
.ms-head p.src { font-size:11px; color:#94a3b8; letter-spacing:.03em; margin-top:3px; }
/* hover (mouse only - a phone never reacts to it, so nothing extra runs there) on the languages or the quality line: every audio / every quality slides out; let go and it folds back */
.ms-hit { display:block; width:fit-content; max-width:100%; pointer-events:auto; cursor:default; }
@media (hover:none), (pointer:coarse) { .ms-hit { pointer-events:none !important; } }
.ms-head:not(.on) .ms-hit { pointer-events:none; }
.ms-n { display:inline-block; margin-left:7px; padding:0 6px; border-radius:6px; font-style:normal; font-weight:700; font-size:.92em; line-height:1.5; background:rgba(255,255,255,.14); color:#fff; vertical-align:baseline; transition:background .2s; }
.ms-hit:hover .ms-n, .ms-peek .ms-n { background:rgba(239,68,68,.85); }
.ms-peek > p { white-space:normal !important; overflow:visible !important; text-overflow:clip !important; }
.ms-hit.ms-peek { max-width:100%; } /* same width as when closed: if it got narrower, a pointer resting on the right end would flip it open and shut forever */
.ms-ex { display:inline; animation:msPkC .35s cubic-bezier(.2,.9,.3,1.15) both; }
.ms-pk { display:flex; flex-wrap:wrap; gap:6px; margin:7px 0 2px; max-width:min(560px,92vw); animation:msPk .26s cubic-bezier(.2,.8,.25,1) both; }
.ms-pk span { display:inline-flex; align-items:baseline; gap:6px; padding:5px 10px; border-radius:10px; font:600 12px/1.2 system-ui,sans-serif; color:#e2e8f0; border:1px solid rgba(255,255,255,.18); background:linear-gradient(155deg,rgba(60,66,84,.5),rgba(14,16,24,.62)); -webkit-backdrop-filter:blur(14px); backdrop-filter:blur(14px); box-shadow:0 8px 22px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.1); animation:msPkC .3s cubic-bezier(.2,.9,.3,1.15) both; animation-delay:calc(var(--i,0) * 45ms); }
.ms-pk span em { font-style:normal; font-weight:800; font-size:10px; padding:1px 5px; border-radius:5px; background:#ef4444; color:#fff; letter-spacing:.03em; align-self:center; }
.ms-pk span small { font-size:10px; font-weight:600; color:#94a3b8; }
.ms-pk span.cur { border-color:rgba(239,68,68,.9); background:linear-gradient(155deg,rgba(239,68,68,.38),rgba(60,10,16,.6)); color:#fff; } .ms-pk span.cur small { color:#fecaca; }
@keyframes msPk { from { opacity:0; transform:translateY(-6px); } to { opacity:1; transform:none; } }
@keyframes msPkC { from { opacity:0; transform:translateX(-18px) scale(.96); } to { opacity:1; transform:none; } }
.ms-stuck { position:absolute; left:50%; bottom:92px; transform:translateX(-50%); pointer-events:auto; display:flex; align-items:center; gap:10px; width:max-content; max-width:92%; padding:9px 10px 9px 14px; border-radius:12px; background:rgba(16,18,24,.94); border:1px solid rgba(255,255,255,.2); color:#e2e8f0; font:600 12px/1.3 system-ui,sans-serif; box-shadow:0 12px 34px rgba(0,0,0,.5); }
.ms-stuck button { flex:none; border:0; border-radius:8px; padding:7px 11px; background:#ef4444; color:#fff; font:700 12px system-ui,sans-serif; cursor:pointer; }
.ms-stuck button:hover { background:#f87171; }
/* skip intro / credits */
.ms-skip { position:absolute; right:22px; bottom:104px; pointer-events:auto; display:flex; flex-direction:column; align-items:stretch; border:1px solid rgba(255,255,255,.28); border-radius:12px; background:rgba(16,18,24,.88); color:#fff; cursor:pointer; overflow:hidden; font:700 13px system-ui,sans-serif; letter-spacing:.01em; box-shadow:0 12px 34px rgba(0,0,0,.5); animation:msSkipIn .45s cubic-bezier(.2,.9,.3,1.3) both; transition:transform .2s cubic-bezier(.2,.9,.3,1.4), background .2s, border-color .2s, box-shadow .2s; }
.ms-skip span { display:flex; align-items:center; gap:7px; padding:9px 14px 8px; } .ms-skip svg { width:16px; height:16px; transition:transform .25s; }
.ms-skip i { display:block; height:3px; background:linear-gradient(90deg,#ef4444,#ff8a8f); transform-origin:left; animation:msSkipT ${SKIP_MS}ms linear forwards; }
.ms-skip:hover { transform:translateY(-3px) scale(1.04); background:rgba(239,68,68,.9); border-color:rgba(255,255,255,.55); box-shadow:0 18px 40px -8px rgba(239,68,68,.6); } .ms-skip:hover svg { transform:translateX(4px); } .ms-skip:active { transform:scale(.95); }
@media (hover:hover) and (pointer:fine) { .ms-skip { background:rgba(16,18,24,.74); -webkit-backdrop-filter:blur(16px); backdrop-filter:blur(16px); } }
@keyframes msSkipIn { from { opacity:0; transform:translateX(26px) scale(.92); } to { opacity:1; transform:none; } } @keyframes msSkipT { from { transform:scaleX(1); } to { transform:scaleX(0); } }
/* phones (upright or sideways): a small, quiet title card and a small Skip button */
@media (max-width:640px), (max-height:480px) {
  .ms-head { padding:10px max(14px,env(safe-area-inset-right)) 22px max(14px,env(safe-area-inset-left)); background:linear-gradient(180deg, rgba(0,0,0,.7), rgba(0,0,0,.28) 62%, transparent); }
  .ms-head h1 { font-size:14px; max-width:90%; }
  .ms-head p, .ms-head p.src { font-size:10.5px; margin-top:2px; max-width:92%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .ms-head p.src { font-size:9.5px; }
  .ms-hit { max-width:92%; } .ms-head .ms-hit > p, .ms-head .ms-hit > p.src { max-width:none; }
  .ms-pk { gap:4px; margin:5px 0 1px; } .ms-pk span { padding:3px 7px; font-size:10px; border-radius:7px; gap:4px; } .ms-pk span em { font-size:8.5px; padding:0 4px; } .ms-pk span small { font-size:8.5px; }
  .ms-skip { right:max(10px,env(safe-area-inset-right)); bottom:72px; font-size:11.5px; border-radius:10px; }
  .ms-skip span { padding:7px 11px 6px; gap:5px; } .ms-skip svg { width:14px; height:14px; }
}
@media (prefers-reduced-motion: reduce) { .ms-skip, .ms-pk, .ms-pk span { animation:none; } }
`;

const CSS = `
.pp { position:fixed; inset:0; background:#000; overflow:hidden; }
/* one pixel of black above and below the picture: on a screen with 125% / 150% scaling the edge row of a picture is half-blended, and showed as a thin bright line above the shadow */
.pp-edge { position:absolute; left:0; right:0; top:0; height:4px; z-index:3; pointer-events:none; opacity:0; transition:opacity .35s ease; background:rgba(0,0,0,.8); } .pp-edge.on { opacity:1; }
.pp ${TAG} { position:absolute; left:0; right:0; top:1px; bottom:1px; display:block; width:100%; height:calc(100% - 2px); }
.pp-load { position:absolute; inset:0; z-index:6; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:18px; color:#e5e7eb; font:600 12px system-ui,sans-serif; background:radial-gradient(900px 500px at 50% 35%, rgba(239,68,68,.16), transparent 65%), #05070d; transition:opacity .45s ease, visibility .45s; }
.pp-load.out { opacity:0; visibility:hidden; pointer-events:none; }
.pp-orb { position:relative; width:74px; height:74px; }
.pp-orb i { position:absolute; inset:0; border-radius:50%; border:2px solid transparent; border-top-color:#ef4444; border-right-color:rgba(239,68,68,.35); animation:ppSpin 1.1s linear infinite; }
.pp-orb i:nth-child(2) { inset:9px; border-top-color:#ff8a8f; border-right-color:rgba(255,138,143,.3); animation-duration:1.6s; animation-direction:reverse; }
.pp-orb i:nth-child(3) { inset:20px; border-top-color:#fff; border-right-color:rgba(255,255,255,.25); animation-duration:2.2s; }
.pp-orb b { position:absolute; left:50%; top:50%; width:10px; height:10px; margin:-5px 0 0 -5px; border-radius:50%; background:#ef4444; box-shadow:0 0 22px 6px rgba(239,68,68,.65); animation:ppPulse 1.4s ease-in-out infinite; }
@keyframes ppSpin { to { transform:rotateZ(360deg); } }
@keyframes ppPulse { 50% { transform:scale(1.5); opacity:.7; } }
.pp-t { text-align:center; line-height:1.5; } .pp-t small { display:block; color:#94a3b8; font-weight:500; font-size:11px; }
.pp-bar { width:180px; height:3px; border-radius:3px; background:rgba(255,255,255,.1); overflow:hidden; } .pp-bar i { display:block; width:40%; height:100%; border-radius:3px; background:linear-gradient(90deg,transparent,#ef4444,#ff8a8f,transparent); animation:ppBar 1.3s ease-in-out infinite; }
@keyframes ppBar { from { transform:translateX(-120%); } to { transform:translateX(320%); } }
.pp-btn { height:38px; padding:0 18px; border:0; border-radius:999px; background:rgba(255,255,255,.12); color:#fff; font:700 13px system-ui,sans-serif; cursor:pointer; transition:transform .18s, background .18s, box-shadow .18s; }
.pp-btn:hover { background:rgba(239,68,68,.85); transform:translateY(-2px) scale(1.03); box-shadow:0 8px 24px rgba(239,68,68,.35); }
@media (prefers-reduced-motion: reduce) { .pp-orb i, .pp-orb b, .pp-bar i { animation-duration:6s; } }
`;
// styles inside the player's own (shadow) page: the chips we add to its quality and audio menus
const INNER_CSS = `.ms-chip{margin-left:8px;padding:2px 7px;border-radius:6px;font:600 9.5px system-ui,sans-serif;letter-spacing:.02em;background:rgba(255,255,255,.1);color:#cbd5e1;white-space:nowrap;display:inline-block;vertical-align:middle}.ms-chip.hdr{background:rgba(251,191,36,.2);color:#fcd34d}.ms-chip.dv{background:rgba(236,72,153,.2);color:#f9a8d4}.ms-chip.cd{background:rgba(248,113,113,.16);color:#fca5a5}.ps-context-menu-submenu,.ps-context-menu-submenu-audio,.ps-context-menu-submenu-subtitle,.ps-context-menu-submenu-audiodevice{max-height:min(64vh,440px)!important}.ps-context-menu-submenu,.ps-context-menu-submenu-audio,.ps-context-menu-submenu-subtitle,.ps-context-menu-submenu-audiodevice,.ps-audio-track-menu,.ps-subtitle-track-menu,.ps-quality-menu,.ps-speed-menu{scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.38) transparent}.ps-context-menu-submenu::-webkit-scrollbar,.ps-context-menu-submenu-audio::-webkit-scrollbar,.ps-context-menu-submenu-subtitle::-webkit-scrollbar,.ps-context-menu-submenu-audiodevice::-webkit-scrollbar,.ps-audio-track-menu::-webkit-scrollbar,.ps-subtitle-track-menu::-webkit-scrollbar,.ps-quality-menu::-webkit-scrollbar,.ps-speed-menu::-webkit-scrollbar{width:8px}.ps-context-menu-submenu::-webkit-scrollbar-thumb,.ps-context-menu-submenu-audio::-webkit-scrollbar-thumb,.ps-context-menu-submenu-subtitle::-webkit-scrollbar-thumb,.ps-context-menu-submenu-audiodevice::-webkit-scrollbar-thumb,.ps-audio-track-menu::-webkit-scrollbar-thumb,.ps-subtitle-track-menu::-webkit-scrollbar-thumb,.ps-quality-menu::-webkit-scrollbar-thumb,.ps-speed-menu::-webkit-scrollbar-thumb{background:rgba(255,255,255,.32)!important;border:2px solid transparent;background-clip:padding-box;border-radius:8px}.ps-context-menu-submenu::-webkit-scrollbar-thumb:hover,.ps-context-menu-submenu-audio::-webkit-scrollbar-thumb:hover,.ps-context-menu-submenu-subtitle::-webkit-scrollbar-thumb:hover,.ps-audio-track-menu::-webkit-scrollbar-thumb:hover,.ps-subtitle-track-menu::-webkit-scrollbar-thumb:hover{background:rgba(248,113,113,.8)!important;background-clip:padding-box}`;

const rate = (br) => (br ? `${(br / 1e6).toFixed(br >= 1e7 ? 0 : 1)} Mbps` : '');
const sizeTxt = (b) => (!b ? '' : b >= 1073741824 ? `${(b / 1073741824).toFixed(1)} GB` : `${Math.round(b / 1048576)} MB`);

export default function ProPlayer({ id, name, base }) {
    const host = useRef(null);
    const [stage, setStage] = useState('engine'); // engine | file | ready | slow | error
    const [msg, setMsg] = useState('');
    const [why, setWhy] = useState('');
    const [hot, setHot] = useState(true);
    const [gone, setGone] = useState(false);
    const [paused, setPaused] = useState(true);
    const [stuck, setStuck] = useState(false); // playing was asked for, but the picture has not moved for a while
    const [bar, setBar] = useState(null); // is the player's control bar showing? (null = not known yet)
    const [langs, setLangs] = useState([]);
    const [meta, setMeta] = useState(null);
    const [skip, setSkip] = useState(null); // { label, to, key }
    const [curQ, setCurQ] = useState(null); // the extra quality version being played (null = the original file)
    const [qx, setQx] = useState([]); // the extra quality versions the owner added
    const [peek, setPeek] = useState(''); // '' | 'a' (all audio) | 'q' (all qualities): the title card, opened by hover or press-and-hold
    const hold = useRef({ tm: 0, on: false, leave: 0 });
    const [ov, setOv] = useState(null); // the layer inside the player's own page that carries the title card and the Skip button
    const ctl = useRef({}); // lets the Skip button talk to the effect below
    const t = parseTitle(name);

    useEffect(() => {
        let dead = false; let el = null; let slow = null; let mo = null; let mo2 = null; let decTimer = null; let skipTimer = null; let sub = null; let ovEl = null; let moC = null; let ccEl = null; let stuckTimer = null;
        const chapters = []; const dismissed = new Set(); let info = null; const quals = { byLabel: {}, list: [] };
        setOv(null); setSkip(null); setBar(null); setStuck(false); setCurQ(null); setQx([]); setPeek(''); ctl.current = { dismiss: (k) => dismissed.add(k) };
        const toLite = () => { try { const u = new URL(location.href); u.searchParams.set('e', 'lite'); location.replace(u.toString()); } catch (e) { /* ignore */ } };

        // chips in the player's quality / audio menus: codec, SDR or HDR, Mbps, size (it reads them from our own file facts)
        const decorate = () => {
            const sr = el && el.shadowRoot; if (!sr) return;
            if (!sr.querySelector('style[data-ms]')) { const st = document.createElement('style'); st.setAttribute('data-ms', '1'); st.textContent = INNER_CSS; sr.appendChild(st); }
            const mk = (txt, cls) => { const s = document.createElement('span'); s.className = `ms-chip ${cls || ''}`; s.textContent = txt; return s; };
            const hdrTxt = hdrOf(info, name);
            if (info) sr.querySelectorAll('.ps-quality-item').forEach((row) => {
                if (row.querySelector('.ms-chip')) return;
                const lab = row.querySelector('.ps-quality-label');
                const txt = ((lab || row).textContent || '').trim();
                if (!txt || /^auto/i.test(txt) || txt.indexOf('\u00b7') >= 0) return; // our extra versions already carry their details in the name
                const orig = /^original/i.test(txt);
                const parts = [];
                if (info.vc) parts.push(mk(info.vc, 'cd'));
                if (hdrTxt) parts.push(mk(hdrTxt, /^(DV|Dolby)/i.test(hdrTxt) ? 'dv' : 'hdr')); else if (info.vc) parts.push(mk('SDR'));
                if (orig && info.br) parts.push(mk(rate(info.br)));
                if (orig && info.size) parts.push(mk(sizeTxt(info.size)));
                const wrap = row.querySelector('.ps-quality-label-wrap') || row;
                parts.forEach((x) => wrap.appendChild(x));
            });
            const portal = document.querySelector('[data-ps-menu-portal]');
            [sr, portal && portal.shadowRoot].forEach((root) => root && root.querySelectorAll('.ps-audio-track-item *, .ps-context-menu-item *').forEach((n) => { // Dolby names people know
                if (n.children.length === 0 && /\b(EAC3|AC3)\b/.test(n.textContent)) n.textContent = n.textContent.replace(/\bEAC3\b/, 'DD+').replace(/\bAC3\b/, 'DD');
            }));
            // the right-click menu lives in its own layer outside the player: watch it too, once it exists
            if (portal && portal.shadowRoot && !portal.shadowRoot.querySelector('style[data-ms]')) { const st2 = document.createElement('style'); st2.setAttribute('data-ms', '1'); st2.textContent = INNER_CSS; portal.shadowRoot.appendChild(st2); }
            if (portal && portal.shadowRoot && !mo2) { mo2 = new MutationObserver(onMut); mo2.observe(portal.shadowRoot, { childList: true, subtree: true }); }
            if (ovEl && sr.lastElementChild !== ovEl) sr.appendChild(ovEl); // our layer stays on top of the player's own layers
            watchBar();
        };
        // the title card follows the player's own control bar: it shows and hides at the very same moment
        const watchBar = () => {
            const c = el && el.shadowRoot && el.shadowRoot.querySelector('.ps-controls-container');
            if (!c || c === ccEl) return;
            ccEl = c; if (moC) moC.disconnect();
            const sync = () => setBar(c.classList.contains('ps-controls-visible') && !c.classList.contains('ps-controls-hidden'));
            sync(); moC = new MutationObserver(sync); moC.observe(c, { attributes: true, attributeFilter: ['class'] });
        };

        const schedule = () => { if (decTimer) return; decTimer = setTimeout(() => { decTimer = null; if (!dead) decorate(); }, 140); };
        const onMut = (recs) => { for (const r of recs) { if (ovEl && ovEl.contains(r.target)) continue; for (const n of r.addedNodes) if (n.nodeType === 1) { schedule(); return; } } }; // a clock tick only swaps a text node: skip it

        const onTime = () => {
            if (!el || !chapters.length) return;
            const tm = el.currentTime || 0;
            let i = -1;
            for (let k = 0; k < chapters.length; k++) if (chapters[k].t <= tm + 0.05) i = k;
            const c = i >= 0 ? chapters[i] : null;
            const kind = c ? (INTRO_RE.test(c.title) ? 'intro' : OUTRO_RE.test(c.title) ? 'outro' : '') : '';
            if (!c || !kind || dismissed.has(i)) { setSkip((s) => (s && s.key !== i ? null : s && !c ? null : s)); return; }
            const end = i + 1 < chapters.length ? chapters[i + 1].t : (el.duration || 0);
            if (!(end > tm + 1.5)) { setSkip(null); return; }
            setSkip((s) => {
                if (s && s.key === i) return s;
                clearTimeout(skipTimer);
                skipTimer = setTimeout(() => { dismissed.add(i); setSkip(null); }, SKIP_MS);
                return { key: i, to: end, label: kind === 'intro' ? (/recap|previous/i.test(c.title) ? 'Skip Recap' : 'Skip Intro') : 'Skip Credits' };
            });
        };

        (async () => {
            try {
                const get = (u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
                const metaP = get(`${base}/meta/${encodeURIComponent(id)}`); const tracksP = get(`${base}/tracks/${encodeURIComponent(id)}`);
                await importModule(`${BASE}/core.js?v=${ENGINE_V}`);
                await customElements.whenDefined(TAG);
                const [mj, tr0] = await Promise.all([metaP, tracksP]);
                const tr = tr0 || {};
                info = mj && mj.ok ? mj.meta : null;
                if (dead) return;
                const extraA = (Array.isArray(tr.audio) ? tr.audio : []).map((a) => langName(a.lang) || String(a.label || '').trim().slice(0, 20)).filter(Boolean);
                if (info) setMeta(info);
                const mainA = info && Array.isArray(info.audios) ? info.audios.map((a) => langName(a.lang)).filter(Boolean) : [];
                if (mainA.length || extraA.length) setLangs([...new Set([...mainA, ...extraA])]);
                setQx(Array.isArray(tr.video) ? tr.video : []);
                setStage('file');
                const url = `${base}/p/${encodeURIComponent(id)}/${encodeURIComponent(name || 'video.mkv')}`;
                el = document.createElement(TAG);
                const set = (k, v) => el.setAttribute(k, v === true ? '' : String(v));
                set('controls', true); set('theme', 'dark'); set('themecolor', ACCENT);
                set('wasmurl', `${BASE}/core.wasm`); set('crossorigin', 'anonymous');
                set('preload', 'auto'); set('buffersize', 48);
                set('resume', true); set('resumekey', id);
                set('persist', 'volume speed audiolang subtitlelang ambient');
                set('fastseek', true); set('thumb', true); set('doubletap', true); set('playsinline', true);
                // when the phone's hardware refuses a codec the player decodes it itself (software), at once and without a prompt: audio tracks, subtitles and chapters all stay.
                // (no `fallback=native`: that handed the file to the plain <video> first, which has none of them)
                set('sw', 'auto');
                if (info && Array.isArray(info.chapters) && info.chapters.length) { // the chapter list from our own reader: shown even when the file keeps it at the very end
                    info.chapters.forEach((c) => chapters.push({ t: c.t, title: c.title || '' }));
                    set('chapters', JSON.stringify(chapters.map((c) => ({ title: c.title || 'Chapter', start: c.t }))));
                }
                const kids = [];
                const mkEl = (tag, attrs) => { const n = document.createElement(tag); Object.keys(attrs).forEach((k) => { if (attrs[k] !== undefined && attrs[k] !== '') n.setAttribute(k, attrs[k] === true ? '' : attrs[k]); }); kids.push(n); };
                const extraQ = Array.isArray(tr.video) ? tr.video : [];
                if (extraQ.length) { // quality ladder: the original file + the extra versions the owner added
                    mkEl('source', { src: url, 'data-height': (info && info.h) || 2160, 'data-label': 'Original', default: true });
                    const labOf = {}; // engine label -> the version, to know which one is playing
                    extraQ.forEach((q) => { const m = q.meta || {}; const lab = [q.label, m.vc, hdrOf(m, q.label) || (m.vc ? 'SDR' : ''), rate(m.br), sizeTxt(m.size)].filter(Boolean).join(' · '); labOf[lab] = q; mkEl('source', { src: q.url, 'data-height': m.h || parseInt(q.label, 10) || 720, 'data-label': lab }); });
                    quals.byLabel = labOf; quals.list = extraQ;
                } else set('src', url);
                (Array.isArray(tr.audio) ? tr.audio : []).forEach((a) => mkEl('source', { src: a.url, kind: 'audio', type: 'audio/mp4', srclang: a.lang || '', label: a.label }));
                // the engine keys every external subtitle by its language: tracks that share one (or have none) need their own key, or only one of them stays
                const seenL = {}; const seenN = {};
                (Array.isArray(tr.subs) ? tr.subs : []).forEach((s, i) => {
                    const l0 = String(s.lang || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'x';
                    seenL[l0] = (seenL[l0] || 0) + 1;
                    const key = seenL[l0] > 1 ? `${l0}-${seenL[l0]}` : l0; // eng, eng-2, eng-3 ...
                    let lab = String(s.label || '').trim() || langName(s.lang) || `Subtitle ${i + 1}`;
                    seenN[lab] = (seenN[lab] || 0) + 1; if (seenN[lab] > 1) lab = `${lab} (${seenN[lab]})`;
                    mkEl('track', { kind: 'subtitles', src: s.url, srclang: key, label: lab });
                });
                kids.forEach((k) => el.appendChild(k));

                const ready = () => { if (dead) return; setStage('ready'); clearTimeout(slow); try { setLangs((l) => [...new Set([...l, ...(el.audioTracks || []).map((a) => langName(a.language)).filter(Boolean)])]); } catch (e) { /* ignore */ } };
                ['loadedmetadata', 'canplay', 'playing'].forEach((ev) => el.addEventListener(ev, ready, { once: true }));
                el.addEventListener('errordisplay', (e) => { if (!dead) { setStage('ready'); setMsg((e.detail && e.detail.message) || ''); } });
                el.addEventListener('qualitychange', (e) => { // the title card follows the version that plays now
                    const d = (e && e.detail) || {}; if (dead || !quals.list.length) return;
                    if (!d.src && !d.label) return; // the engine also reports plain heights (no version named): those must not reset the title back to the original file
                    const hit = quals.byLabel[d.label] || quals.list.find((q) => q.url === d.src);
                    setCurQ(hit || null);
                });
                el.addEventListener('timeupdate', onTime); el.addEventListener('contextmenu', () => setTimeout(schedule, 120));
                // mouse wheel over the volume button = louder / quieter (like YouTube); the page does not scroll meanwhile
                el.addEventListener('wheel', (e) => {
                    try {
                        const path = e.composedPath ? e.composedPath() : [];
                        const onVol = path.some((n) => n && n.classList && (n.classList.contains('ps-volume-container') || n.classList.contains('ps-volume-btn') || n.classList.contains('ps-volume-slider-container')));
                        if (!onVol) return;
                        e.preventDefault(); e.stopPropagation();
                        const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 100 : 1); if (!dy) return;
                        const step = Math.max(0.01, Math.min(0.1, Math.abs(dy) / 100 * 0.05)) * (dy < 0 ? 1 : -1);
                        const cur = el.muted ? 0 : (Number(el.volume) || 0);
                        const cap = cur > 1 ? (typeof el.getMaxVolume === 'function' ? el.getMaxVolume() : 2) : 1; // 100% unless already boosted
                        const nv = Math.round(Math.max(0, Math.min(cap, cur + step)) * 100) / 100;
                        if (nv > 0 && el.muted) el.muted = false;
                        el.volume = nv;
                        if (typeof el.showOSD === 'function') el.showOSD('', 'Volume ' + Math.round(nv * 100) + '%');
                    } catch (x) { /* ignore */ }
                }, { passive: false });
                let lastT = -1; let same = 0;
                stuckTimer = setInterval(() => { // heavy files on a slow phone can stall for good: say so, and offer the normal player
                    if (!el || el.paused || el.ended) { same = 0; setStuck(false); return; }
                    const t = el.currentTime;
                    if (t !== lastT) { lastT = t; same = 0; setStuck(false); } else if (++same >= 10) setStuck(true);
                }, 1000);
                el.addEventListener('play', () => setPaused(false)); el.addEventListener('pause', () => setPaused(true)); el.addEventListener('ended', () => setPaused(true));
                host.current.insertBefore(el, host.current.firstChild);
                slow = setTimeout(() => { if (!dead) setStage((s) => (s === 'ready' ? s : 'slow')); }, 14000);
                // watch the player's menus so our chips are there whenever one opens
                const arm = () => { if (!el.shadowRoot) return; if (!ovEl) { ovEl = document.createElement('div'); ovEl.className = 'ms-over'; el.shadowRoot.appendChild(ovEl); setOv(ovEl); ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'touchstart', 'touchend', 'contextmenu'].forEach((ty) => ovEl.addEventListener(ty, (ev) => { const n = ev.target; if (n && n.closest && n.closest('.ms-hit')) ev.stopPropagation(); /* a hold or a click on the title card is not the player's tap / pause */ if (ty === 'contextmenu' && n && n.closest && n.closest('.ms-hit')) ev.preventDefault(); })); } if (mo) return; mo = new MutationObserver(onMut); mo.observe(el.shadowRoot, { childList: true, subtree: true }); decorate(); };
                arm(); el.addEventListener('loadedmetadata', arm, { once: true }); sub = setInterval(() => { if (el && el.shadowRoot) { arm(); clearInterval(sub); } }, 400);
            } catch (e) {
                if (dead) return;
                // the engine could not be loaded (files missing / old browser): go back to the normal player by itself
                try { console.warn('[pro player] could not start:', e); sessionStorage.setItem('ms_pro_fail', '1'); } catch (x) { /* ignore */ }
                setStage('error'); setMsg('The Pro player could not start.'); setWhy(String((e && e.message) || e || '').slice(0, 90));
                setTimeout(toLite, 1200);
            }
        })();
        return () => { dead = true; clearTimeout(hold.current.tm); clearTimeout(hold.current.leave); clearTimeout(slow); clearTimeout(skipTimer); clearTimeout(decTimer); clearInterval(sub); clearInterval(stuckTimer); try { if (mo) mo.disconnect(); if (mo2) mo2.disconnect(); if (moC) moC.disconnect(); if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e) { /* ignore */ } };
    }, [id, name, base]);

    useEffect(() => { if (stage !== 'ready') return undefined; const tm = setTimeout(() => setGone(true), 800); return () => clearTimeout(tm); }, [stage]);

    // fallback only (when the control bar can not be watched): the title shows on any movement, while paused, and for a moment at the start
    useEffect(() => {
        let tm = null; const root = host.current;
        const show = () => { setHot(true); clearTimeout(tm); tm = setTimeout(() => setHot(false), 3400); };
        show();
        const evs = ['mousemove', 'touchstart', 'keydown', 'pointerdown'];
        evs.forEach((e) => root && root.addEventListener(e, show, { passive: true }));
        return () => { clearTimeout(tm); evs.forEach((e) => root && root.removeEventListener(e, show)); };
    }, []);

    const lite = () => { try { localStorage.setItem(`ms_engine_${id}`, 'lite'); const u = new URL(location.href); u.searchParams.set('e', 'lite'); location.replace(u.toString()); } catch (e) { /* ignore */ } };
    const doSkip = () => { const el = host.current && host.current.querySelector(TAG); if (el && skip) { try { el.currentTime = skip.to; } catch (e) { /* ignore */ } if (ctl.current.dismiss) ctl.current.dismiss(skip.key); } setSkip(null); };
    const line = subLine(t);
    // third line of the title card: source, quality and picture type of the version that plays now
    const qm = curQ ? { ...(curQ.meta || {}), q: (curQ.meta && curQ.meta.q) || (curQ.label ? String(curQ.label).split(' ')[0] : '') } : meta;
    const qh = curQ ? hdrOf(curQ.meta || {}, curQ.label) : hdrOf(meta, name);
    const showHead = stage === 'ready' && (!!peek || (bar === null ? (hot || paused) : bar));
    // every quality (the original file + the extra versions), best first; the one that plays now is marked
    const qItems = (() => {
        if (!qx.length) return [];
        const mk = (m, lab, cur) => { const q = (m && m.q) || String(lab || '').split(' ')[0]; const hd = hdrOf(m || {}, lab) || (m && m.vc ? 'SDR' : ''); return { q, b: qBadge(q), tag: [m && m.vc, hd].filter(Boolean).join(' \u00b7 '), cur, h: parseInt(q, 10) || (m && m.h) || 0 }; };
        const all = [mk(meta || {}, name, !curQ), ...qx.map((x) => mk(x.meta || {}, x.label, curQ === x))];
        return all.sort((a, b) => b.h - a.h);
    })();
    const peekOn = (k) => { clearTimeout(hold.current.leave); setPeek(k); };
    const peekOff = (soon) => { clearTimeout(hold.current.tm); clearTimeout(hold.current.leave); hold.current.on = false; if (soon) hold.current.leave = setTimeout(() => setPeek(''), 140); else setPeek(''); };
    const peekProps = (k) => ({
        onPointerEnter: (e) => { if (e.pointerType === 'mouse') peekOn(k); },
        onPointerLeave: (e) => { if (e.pointerType === 'mouse') peekOff(true); },
    });
    return (
        <div className="pp" ref={host}>
            <style>{CSS}</style>
            <div className={`pp-edge ${showHead ? 'on' : ''}`} />
            {ov && createPortal(
                <>
                    <style>{OVER_CSS}</style>
                    <div className={`ms-head ${showHead ? 'on' : ''}`}>
                        <h1>{t.title}</h1>
                        {(line.length > 0 || langs.length > 0) && (
                            <div className={`ms-hit ${peek === 'a' ? 'ms-peek' : ''}`} {...(langs.length > 0 ? peekProps('a') : {})}>
                                <p>{line.join(' \u00b7 ')}{line.length > 0 && langs.length > 0 ? ' \u00b7 ' : ''}{langs.length > 0 && <b>{langs.slice(0, 12).join(', ')}{peek === 'a' ? (langs.length > 12 ? <span className="ms-ex">{`, ${langs.slice(12).join(', ')}`}</span> : null) : (langs.length > 12 ? ` +${langs.length - 12}` : '')}</b>}</p>
                            </div>
                        )}
                        {(t.source || (qm && (qm.q || qm.hdr)) || qh) && (
                            <div className={`ms-hit ${peek === 'q' ? 'ms-peek' : ''}`} {...(qItems.length > 1 ? peekProps('q') : {})}>
                                <p className="src">{[t.source, qm && qm.q, qh].filter(Boolean).join(' \u00b7 ')}{qItems.length > 1 && <i className="ms-n">{`+${qItems.length - 1}`}</i>}</p>
                                {peek === 'q' && qItems.length > 1 && <div className="ms-pk">{qItems.map((x, i) => <span key={i} className={x.cur ? 'cur' : ''} style={{ '--i': Math.min(i, 9) }}>{x.b && <em>{x.b}</em>}{x.q}{x.tag && <small>{x.tag}</small>}</span>)}</div>}
                            </div>
                        )}
                    </div>
                    {stuck && (
                        <div className="ms-stuck" role="status">
                            <span>Not playing yet. This file is heavy for this device.</span>
                            <button type="button" onClick={lite}>Normal player</button>
                        </div>
                    )}
                    {skip && (
                        <button type="button" className="ms-skip" onClick={doSkip} aria-label={skip.label} data-to={skip.to}>
                            <span>{skip.label}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 5l7 7-7 7M13 5l7 7-7 7" /></svg></span>
                            <i />
                        </button>
                    )}
                </>,
                ov
            )}
            {!gone && <div className={`pp-load ${stage === 'ready' ? 'out' : ''}`} role="status" aria-live="polite">
                <div className="pp-orb"><i /><i /><i /><b /></div>
                <div className="pp-t">
                    {stage === 'engine' && <>Starting the Pro player<small>Loading the decoder (only the first time)</small></>}
                    {stage === 'file' && <>Reading the video<small>DDP 5.1, chapters and every audio track are detected</small></>}
                    {stage === 'slow' && <>Still working...<small>Large file or slow connection</small></>}
                    {stage === 'error' && <>{msg}<small>Switching to the normal player{why ? ` (${why})` : ''}</small></>}
                </div>
                {stage !== 'error' && <div className="pp-bar"><i /></div>}
                {(stage === 'slow' || stage === 'file') && <button type="button" className="pp-btn" onClick={lite}>Use the Lite player instead</button>}
            </div>}
        </div>
    );
}
