'use client';

import { useState, useEffect, useRef, useCallback, useLayoutEffect } from 'react';
import { getInfo, fmtBytes } from '../utils/turboDownload';

// The "Secure page" popover of the download page (opens right under the pill in the top bar).
// Every line is a REAL check run in the visitor's own browser just now. Nothing here shows our private setup:
// no server names, no link hosts, no keys, no internal addresses (outside requests are only COUNTED, never named).

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
const I = {
    shield: <svg width="22" height="22" viewBox="0 0 24 24" {...S} strokeWidth="1.8"><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg>,
    check: <svg width="10" height="10" viewBox="0 0 24 24" {...S} strokeWidth="3.4"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
    warn: <svg width="10" height="10" viewBox="0 0 24 24" {...S} strokeWidth="3.4"><path d="M12 6v8M12 18h.01" /></svg>,
    x: <svg width="10" height="10" viewBox="0 0 24 24" {...S} strokeWidth="3.4"><path d="M6 6l12 12M18 6L6 18" /></svg>,
    close: <svg width="14" height="14" viewBox="0 0 24 24" {...S}><path d="M6 6l12 12M18 6L6 18" /></svg>,
    refresh: <svg width="14" height="14" viewBox="0 0 24 24" {...S} strokeWidth="2.2"><path d="M20 12a8 8 0 10-2.3 5.6" /><path d="M20 5v5h-5" /></svg>,
    chev: <svg width="11" height="11" viewBox="0 0 24 24" {...S} strokeWidth="2.6"><path d="M6 9l6 6 6-6" /></svg>,
    lock: <svg width="13" height="13" viewBox="0 0 24 24" {...S}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>,
    globe: <svg width="13" height="13" viewBox="0 0 24 24" {...S}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.8 2.6 15.2 0 18M12 3c-2.6 2.8-2.6 15.2 0 18" /></svg>,
    link: <svg width="13" height="13" viewBox="0 0 24 24" {...S}><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" /></svg>,
    eye: <svg width="13" height="13" viewBox="0 0 24 24" {...S}><path d="M3 3l18 18" /><path d="M10.6 6.2A9.8 9.8 0 0112 6c5 0 8.5 4 9.5 6a12.6 12.6 0 01-2.7 3.3M6.2 7.6C4.3 9 3 11 2.5 12c1 2 4.5 6 9.5 6 1.6 0 3-.4 4.2-1" /></svg>,
    cookie: <svg width="13" height="13" viewBox="0 0 24 24" {...S}><path d="M21 12a9 9 0 11-9-9 3 3 0 003 3 3 3 0 003 3 3 3 0 003 3z" /><path d="M8.5 11.5h.01M12 16h.01M15.5 13h.01" /></svg>,
    frame: <svg width="13" height="13" viewBox="0 0 24 24" {...S}><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M3 9h18" /></svg>,
    file: <svg width="13" height="13" viewBox="0 0 24 24" {...S}><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5" /></svg>,
    user: <svg width="12" height="12" viewBox="0 0 24 24" {...S}><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" /></svg>,
    code: <svg width="13" height="13" viewBox="0 0 24 24" {...S}><path d="M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14" /></svg>,
    server: <svg width="13" height="13" viewBox="0 0 24 24" {...S}><rect x="4" y="4" width="16" height="6" rx="1.8" /><rect x="4" y="14" width="16" height="6" rx="1.8" /><path d="M8 7h.01M8 17h.01" /></svg>,
    list: <svg width="13" height="13" viewBox="0 0 24 24" {...S}><path d="M4 7h16M4 12h16M4 17h10" /></svg>,
};

// the same link rules the download popup applies before it opens a link (kept here so the count below is the real one)
function linkProblems(raw) {
    let u;
    try { u = new URL(raw); } catch (e) { return 1; }
    let n = 0;
    if (u.protocol !== 'https:') n++;
    if (u.username || u.password) n++;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(u.hostname) || u.hostname.includes(':')) n++;
    if (u.hostname.split('.').some((p) => p.startsWith('xn--'))) n++;
    if (u.port && u.port !== '443') n++;
    if (!u.hostname.includes('.')) n++;
    return n;
}

// what the page itself answered (headers of this very page; asked from this browser, nothing is sent anywhere else)
async function readHeaders() {
    try {
        const r = await fetch(window.location.href.split('#')[0], { method: 'HEAD', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(5000) });
        const h = (k) => r.headers.get(k) || '';
        return { hsts: /max-age=\d{5,}/.test(h('strict-transport-security')), nosniff: /nosniff/i.test(h('x-content-type-options')) };
    } catch (e) {
        return null;
    }
}

const GROUPS = [{ id: 'conn', label: 'Connection' }, { id: 'page', label: 'This page' }, { id: 'link', label: 'Links & file' }];

function runChecks(urls) {
    const out = [];
    let proto = ''; let host = ''; let origin = '';
    try { proto = window.location.protocol; host = window.location.hostname; origin = window.location.origin; } catch (e) { /* ignore */ }
    const secure = proto === 'https:' && window.isSecureContext !== false;
    out.push({ id: 'https', g: 'conn', icon: I.lock, title: 'Encrypted connection', ok: secure, sum: 'HTTPS', sumBad: 'Not HTTPS', det: 'HTTPS is on. What you send and receive on this page is encrypted.', detBad: 'This page is not using HTTPS. Do not enter anything private here.' });

    // every request this page made so far: any plain-http one would be "mixed content"
    let reqs = 0; let plain = 0; let outside = 0;
    try {
        const list = performance.getEntriesByType('resource') || [];
        list.forEach((e) => {
            const u = String(e.name || '');
            if (!/^https?:/i.test(u)) return;
            reqs++;
            if (/^http:/i.test(u)) plain++;
            if (origin && !u.startsWith(origin)) outside++;
        });
    } catch (e) { reqs = 0; }
    if (reqs > 0) out.push({ id: 'mixed', g: 'conn', icon: I.list, title: 'Secure requests', ok: plain === 0, sum: `All ${reqs} HTTPS`, sumBad: `${plain} not HTTPS`, det: `All ${reqs} requests this page made so far used HTTPS (no mixed content).`, detBad: `${plain} of ${reqs} requests used plain http, which is not encrypted.`, soft: true });

    let top = true; try { top = window.top === window.self; } catch (e) { top = false; }
    out.push({ id: 'frame', g: 'page', icon: I.frame, title: 'Opened on its own', ok: top, sum: 'Not framed', sumBad: 'Inside a site', det: 'This page is not hidden inside another website.', detBad: 'This page is shown inside another website. Open it directly in your browser to be sure.' });

    // scripts: only counted, never named
    let ext = 0; let scripts = 0;
    try { Array.from(document.scripts).forEach((s) => { if (!s.src) return; scripts++; try { if (new URL(s.src, window.location.href).origin !== origin) ext++; } catch (e) { ext++; } }); } catch (e) { ext = 0; }
    out.push({ id: 'scripts', g: 'page', icon: I.code, title: 'No outside scripts', ok: ext === 0, sum: scripts ? `${scripts} · all ours` : 'None', sumBad: `${ext} outside`, det: `Every script on this page (${scripts}) is served from this same site. No ad or tracking scripts are loaded here.`, detBad: `${ext} script${ext === 1 ? '' : 's'} on this page come from another site.`, soft: true });

    let cookies = -1; try { cookies = document.cookie ? document.cookie.split(';').filter((x) => x.trim()).length : 0; } catch (e) { cookies = -1; }
    out.push({ id: 'cookies', g: 'page', icon: I.cookie, title: 'No cookies', ok: cookies === 0, sum: 'None set', sumBad: cookies > 0 ? `${cookies} found` : 'Unknown', det: 'This page has set no cookies in your browser.', detBad: cookies > 0 ? `Your browser holds ${cookies} cookie${cookies === 1 ? '' : 's'} for this address.` : 'Your browser did not say.', soft: true });

    let ref = ''; try { const m = document.querySelector('meta[name="referrer"]'); ref = m ? String(m.getAttribute('content') || '') : ''; } catch (e) { ref = ''; }
    out.push({ id: 'ref', g: 'page', icon: I.eye, title: 'Private link opening', ok: ref === 'no-referrer', sum: 'No referrer', sumBad: 'Not private', det: 'Links open in a new tab without telling the next site which page you came from.', detBad: 'This page may tell the next site where you came from.' });

    const total = urls.length;
    const bad = urls.filter((u) => linkProblems(u) > 0).length;
    if (total) out.push({ id: 'links', g: 'link', icon: I.link, title: 'Download links', ok: bad === 0, sum: `${total} of ${total} passed`, sumBad: `${total - bad} of ${total} passed`, det: `All ${total} download link${total === 1 ? '' : 's'} passed the address check: HTTPS, no hidden login, no raw IP, no look-alike name.`, detBad: `${total - bad} of ${total} links passed. The others are blocked automatically if you open them.`, soft: true });
    out.push({ id: 'host', g: 'link', icon: I.globe, title: 'Address', ok: !!host, sum: host || '-', sumBad: 'Unknown', det: 'Compare this with the address bar of your browser. They must be the same.', detBad: 'Could not read the address.', mono: true });
    return out;
}

export default function SecureInfo({ id, urls, anchorRef, onClose }) {
    const [rows, setRows] = useState([]);
    const [file, setFile] = useState(undefined); // undefined = running, null = not applicable, object = answer
    const [hdr, setHdr] = useState(undefined);   // same for the page headers
    const [shown, setShown] = useState(0);
    const [open, setOpen] = useState({});
    const [pos, setPos] = useState(null);
    const timer = useRef(null);
    const urlsRef = useRef(urls);
    urlsRef.current = urls;

    const run = useCallback(() => {
        if (timer.current) clearInterval(timer.current);
        const r = runChecks(urlsRef.current || []);
        setRows(r); setShown(0); setFile(undefined); setHdr(undefined);
        let n = 0;
        timer.current = setInterval(() => { n++; setShown(n); if (n >= r.length + 2) { clearInterval(timer.current); timer.current = null; } }, 150);
        let dead = false;
        // a source that answered "busy" proves nothing, so only a real answer with the exact size counts
        const slow = new Promise((res) => setTimeout(() => res(null), 7000));
        Promise.race([getInfo(id), slow]).then((i) => { if (!dead) setFile(i && !i.warn && i.size ? i : null); });
        readHeaders().then((h) => { if (!dead) setHdr(h); });
        return () => { dead = true; };
    }, [id]);

    useEffect(() => {
        const stop = run();
        return () => { if (timer.current) clearInterval(timer.current); if (stop) stop(); };
    }, [run]);

    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    // sits right under the pill that opened it (arrow points at the pill); falls back to the top-right corner
    useLayoutEffect(() => {
        const place = () => {
            const vw = window.innerWidth;
            const w = Math.min(vw <= 480 ? 292 : 340, vw - 16);
            let top = 62; let left = vw - w - 8; let ax = w - 32;
            const a = anchorRef && anchorRef.current;
            if (a) {
                const r = a.getBoundingClientRect();
                top = Math.round(r.bottom + 10);
                left = Math.max(8, Math.min(vw - w - 8, Math.round(r.right - w)));
                ax = Math.max(20, Math.min(w - 20, Math.round(r.left + r.width / 2 - left)));
            }
            setPos({ top, left, w, ax });
        };
        place();
        window.addEventListener('resize', place);
        return () => window.removeEventListener('resize', place);
    }, [anchorRef]);

    // checks that ask the network join when they answer (they are about the page and the file, not about our setup)
    const extra = [];
    if (hdr) extra.push({ id: 'headers', g: 'conn', icon: I.server, title: 'Browser protections', ok: hdr.hsts, sum: hdr.hsts ? (hdr.nosniff ? 'HSTS · nosniff' : 'HSTS on') : 'No HSTS', sumBad: 'No HSTS', det: `Your browser is told to always use HTTPS for this site (HSTS)${hdr.nosniff ? ' and not to guess file types (nosniff)' : ''}.`, detBad: 'The page did not ask your browser to always use HTTPS.', soft: true });
    if (file) extra.push({ id: 'file', g: 'link', icon: I.file, title: 'File is there', ok: true, sum: fmtBytes(file.size), det: `Found and readable. Exact size ${fmtBytes(file.size)}.` });
    const all = [];
    GROUPS.forEach((g) => { rows.concat(extra).filter((c) => c.g === g.id).forEach((c) => all.push(c)); });
    const revealed = Math.min(shown, all.length);
    const waiting = file === undefined || hdr === undefined;
    const running = shown < rows.length + 1 || waiting;
    const passed = all.slice(0, revealed).filter((c) => c.ok).length;
    const hard = all.filter((c) => !c.ok && !c.soft).length;
    const soft = all.filter((c) => !c.ok && c.soft).length;
    const done = !running && revealed === all.length;
    const tone = !done ? 'run' : hard ? 'bad' : soft ? 'warn' : 'ok';
    const pct = all.length ? Math.round((passed / all.length) * 100) : 0;
    const R = 19; const C = 2 * Math.PI * R;
    const toggle = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));

    return (
        <div className="sx-ov" onClick={onClose}>
            <style>{CSS}</style>
            {pos && (
                <div
                    className="sx"
                    role="dialog"
                    aria-label="Page security"
                    style={{ top: pos.top, left: pos.left, width: pos.w, maxHeight: `calc(100dvh - ${pos.top + 12}px)`, '--ax': `${pos.ax}px` }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <i className="sx-arrow" />
                    <div className="sx-h">
                        <div className={`sx-ring ${tone}`}>
                            <svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">
                                <circle cx="22" cy="22" r={R} className="bg" />
                                <circle cx="22" cy="22" r={R} className="fg" strokeDasharray={C} strokeDashoffset={C - (C * pct) / 100} transform="rotate(-90 22 22)" />
                            </svg>
                            <span className="sx-sh">{I.shield}</span>
                        </div>
                        <div className="sx-ht">
                            <b>{!done ? 'Checking this page…' : hard ? 'Be careful on this page' : soft ? 'Safe, with a note' : 'This page is secure'}</b>
                            <small>{!done ? 'Live checks in your browser' : `${passed} of ${all.length} checks passed · just now`}</small>
                        </div>
                        <button type="button" className="sx-ib" onClick={run} disabled={!done} aria-label="Check again" title="Check again">{I.refresh}</button>
                        <button type="button" className="sx-ib" onClick={onClose} aria-label="Close">{I.close}</button>
                    </div>

                    <div className="sx-b">
                        {GROUPS.map((g) => {
                            const items = all.map((c, i) => ({ c, i })).filter((x) => x.c.g === g.id);
                            const pend = (g.id === 'link' && file === undefined) || (g.id === 'conn' && hdr === undefined);
                            if (!items.length && !pend) return null;
                            return (
                                <section key={g.id}>
                                    <h4>{g.label}</h4>
                                    <ul>
                                        {items.map(({ c, i }) => {
                                            const on = i < revealed; const st = !on ? 'wait' : c.ok ? 'ok' : c.soft ? 'warn' : 'bad';
                                            const ex = !!open[c.id] && on;
                                            return (
                                                <li key={c.id} className={`st-${st}${ex ? ' ex' : ''}`}>
                                                    <button type="button" onClick={() => on && toggle(c.id)} aria-expanded={ex}>
                                                        <span className="ic">{c.icon}</span>
                                                        <span className="tt">{c.title}</span>
                                                        <span className={`vl${c.mono ? ' mono' : ''}`}>{!on ? '…' : c.ok ? c.sum : c.sumBad}</span>
                                                        <span className="dt">{!on ? <i className="sx-spin" /> : c.ok ? I.check : c.soft ? I.warn : I.x}</span>
                                                    </button>
                                                    {ex && <p>{c.ok ? c.det : c.detBad}</p>}
                                                </li>
                                            );
                                        })}
                                        {pend && revealed >= rows.length ? (
                                            <li className="st-wait"><button type="button" tabIndex={-1}><span className="ic">{g.id === 'link' ? I.file : I.server}</span><span className="tt">{g.id === 'link' ? 'File is there' : 'Browser protections'}</span><span className="vl">…</span><span className="dt"><i className="sx-spin" /></span></button></li>
                                        ) : null}
                                    </ul>
                                </section>
                            );
                        })}
                    </div>

                    <div className="sx-f">
                        <span><i>{I.user}</i>No account</span>
                        <span><i>{I.eye}</i>No personal data</span>
                        <span><i>{I.link}</i>Links checked first</span>
                    </div>
                    <p className="sx-n">We check the <b>page and the links</b>, not the file inside a download. Scan downloads with your antivirus.</p>
                </div>
            )}
        </div>
    );
}

const CSS = `
.sx-ov { position: fixed; inset: 0; z-index: 90; background: rgba(2,3,6,.5); animation: sx-fade .18s ease both; }
.sx { --g: #d9b24c; --g-hi: #ecc965; --g-rgb: 217,178,76; position: fixed; z-index: 91; display: flex; flex-direction: column; overflow: hidden; border-radius: 16px; font-family: Inter, system-ui, -apple-system, 'Segoe UI', sans-serif; color: #e6e9f0; background: linear-gradient(180deg, rgba(var(--s-c1, 18,19,24), .99) 0%, rgba(var(--s-c2, 8,9,12), 1) 100%); border: 1px solid rgba(255,255,255,.1); box-shadow: 0 22px 60px rgba(0,0,0,.75), 0 0 0 1px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.05); transform-origin: var(--ax) -8px; animation: sx-pop .2s cubic-bezier(.2,.9,.3,1.1) both; }
.sx * { box-sizing: border-box; }
.sx::before { content: ''; position: absolute; left: 14%; right: 14%; top: 0; height: 1px; background: linear-gradient(90deg, transparent, rgba(var(--g-rgb), .85), transparent); }
.sx-arrow { position: absolute; top: -6px; left: var(--ax); width: 10px; height: 10px; margin-left: -5px; transform: rotate(45deg); background: rgb(var(--s-c1, 18,19,24)); border-left: 1px solid rgba(255,255,255,.1); border-top: 1px solid rgba(255,255,255,.1); }
.sx-h { display: flex; align-items: center; gap: 10px; padding: 12px 10px 10px 12px; background: radial-gradient(ellipse at 14% 0%, rgba(var(--g-rgb), .08), transparent 65%); border-bottom: 1px solid var(--line, rgba(255,255,255,.08)); }
.sx-ring { position: relative; width: 44px; height: 44px; flex-shrink: 0; }
.sx-ring svg { display: block; }
.sx-ring .bg { fill: none; stroke: rgba(255,255,255,.08); stroke-width: 3; }
.sx-ring .fg { fill: none; stroke: var(--g-hi); stroke-width: 3; stroke-linecap: round; transition: stroke-dashoffset .45s ease, stroke .3s; }
.sx-ring.warn .fg { stroke: #fb923c; } .sx-ring.bad .fg { stroke: #f87171; }
.sx-sh { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: var(--g-hi); }
.sx-ring.warn .sx-sh { color: #fb923c; } .sx-ring.bad .sx-sh { color: #f87171; }
.sx-ring.run .sx-sh { animation: sx-p 1.4s ease-in-out infinite; }
.sx-sh svg { width: 19px; height: 19px; }
.sx-ht { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.sx-ht b { font-size: 13.5px; font-weight: 700; color: #fff; line-height: 1.25; }
.sx-ht small { font-size: 11px; color: #8e9bb0; }
.sx-ib { width: 28px; height: 28px; flex-shrink: 0; border-radius: 9px; display: flex; align-items: center; justify-content: center; cursor: pointer; color: #aab4c5; background: rgba(255,255,255,.05); border: 1px solid var(--line, rgba(255,255,255,.08)); transition: background .2s, color .2s, border-color .2s; -webkit-tap-highlight-color: transparent; }
.sx-ib:hover:not(:disabled) { background: rgba(255,255,255,.1); color: #fff; border-color: rgba(255,255,255,.18); }
.sx-ib:disabled { opacity: .4; cursor: default; }
.sx-b { flex: 1; min-height: 0; overflow-y: auto; padding: 2px 10px 4px; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.18) transparent; }
.sx-b h4 { display: flex; align-items: center; gap: 6px; margin: 11px 2px 5px; font-size: 9px; font-weight: 700; letter-spacing: .15em; text-transform: uppercase; color: #7d889c; }
.sx-b h4::before { content: ''; width: 10px; height: 2px; border-radius: 2px; background: var(--g); opacity: .9; }
.sx-b ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
.sx-b li { border-radius: 10px; border: 1px solid var(--line, rgba(255,255,255,.08)); background: rgba(255,255,255,.028); transition: opacity .25s, border-color .25s, background .25s; }
.sx-b li:hover { background: rgba(255,255,255,.045); }
.sx-b li.st-wait { opacity: .5; }
.sx-b li.st-warn { border-color: rgba(251,146,60,.4); background: rgba(251,146,60,.06); }
.sx-b li.st-bad { border-color: rgba(239,68,68,.45); background: rgba(239,68,68,.07); }
.sx-b li.ex { border-color: rgba(255,255,255,.17); }
.sx-b li button { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 32px; padding: 5px 8px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.sx-b .ic { width: 22px; height: 22px; flex-shrink: 0; border-radius: 7px; display: flex; align-items: center; justify-content: center; color: #c3cbda; background: rgba(255,255,255,.06); }
.st-ok .ic { color: var(--g-hi); background: rgba(var(--g-rgb), .1); }
.st-warn .ic { color: #fdba74; background: rgba(251,146,60,.14); } .st-bad .ic { color: #fca5a5; background: rgba(239,68,68,.14); }
.sx-b .tt { flex: 1; min-width: 0; font-size: 12px; font-weight: 600; color: #eef1f6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sx-b .vl { flex-shrink: 1; max-width: 46%; font-size: 10.5px; color: #8e9bb0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sx-b .vl.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: #c3cbda; }
.st-warn .vl { color: #fdba74; } .st-bad .vl { color: #fca5a5; }
.sx-b .dt { width: 16px; height: 16px; flex-shrink: 0; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; background: rgba(255,255,255,.1); }
.st-ok .dt { background: #16a34a; box-shadow: 0 0 0 3px rgba(34,197,94,.12); } .st-warn .dt { background: #ea7a1a; } .st-bad .dt { background: #dc2626; }
.sx-b li p { margin: 0; padding: 0 10px 9px 38px; font-size: 10.5px; line-height: 1.5; color: #8e9bb0; animation: sx-fade .18s ease both; }
.sx-spin { width: 9px; height: 9px; border-radius: 50%; border: 2px solid rgba(255,255,255,.2); border-top-color: var(--g-hi); animation: sx-spin .7s linear infinite; display: inline-block; }
.sx-f { display: flex; flex-wrap: wrap; gap: 5px; padding: 8px 10px 0; border-top: 1px solid var(--line, rgba(255,255,255,.08)); margin-top: 4px; }
.sx-f span { display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px 3px 4px; border-radius: 999px; font-size: 10px; font-weight: 600; color: #c3cbda; background: rgba(255,255,255,.04); border: 1px solid var(--line, rgba(255,255,255,.08)); }
.sx-f i { width: 16px; height: 16px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: var(--g-hi); background: rgba(var(--g-rgb), .12); }
.sx-n { margin: 0; padding: 7px 12px 10px; font-size: 10px; line-height: 1.5; color: #6f7c92; }
.sx-n b { color: #9aa6b8; font-weight: 600; }
@keyframes sx-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes sx-pop { from { opacity: 0; transform: translateY(-6px) scale(.94); } to { opacity: 1; transform: none; } }
@keyframes sx-spin { to { transform: rotate(360deg); } }
@keyframes sx-p { 50% { transform: scale(1.1); opacity: .7; } }
@media (max-width: 480px) {
  .sx { border-radius: 14px; }
  .sx-h { gap: 8px; padding: 10px 8px 8px 10px; }
  .sx-ring, .sx-ring svg { width: 38px; height: 38px; } .sx-sh svg { width: 16px; height: 16px; }
  .sx-ht b { font-size: 12.5px; } .sx-ht small { font-size: 10px; }
  .sx-ib { width: 26px; height: 26px; }
  .sx-b { padding: 0 8px 2px; } .sx-b h4 { margin: 8px 2px 4px; font-size: 8.5px; }
  .sx-b li button { min-height: 29px; padding: 4px 7px; gap: 7px; }
  .sx-b .ic { width: 20px; height: 20px; } .sx-b .tt { font-size: 11.5px; } .sx-b .vl { font-size: 10px; }
  .sx-b li p { padding: 0 8px 7px 34px; font-size: 10px; }
  .sx-f { padding: 7px 8px 0; gap: 4px; } .sx-f span { font-size: 9.5px; }
  .sx-n { padding: 6px 10px 9px; font-size: 9.5px; }
}
@media (prefers-reduced-motion: reduce) { .sx, .sx-ov, .sx-ring.run .sx-sh, .sx-spin, .sx-b li p { animation: none; } }
`;
