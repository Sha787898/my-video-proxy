'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { getInfo, fmtBytes } from '../utils/turboDownload';

// The "Secure page" popup of the download page (opened from the green pill in the top bar).
// Every line is a REAL check run in the visitor's own browser just now. Nothing here shows our private setup:
// no server names, no link hosts, no keys. It only shows what the visitor can see for themselves.

const I = {
    shield: <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg>,
    check: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
    warn: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 6v8M12 18h.01" /></svg>,
    x: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>,
    refresh: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 12a8 8 0 10-2.3 5.6" /><path d="M20 5v5h-5" /></svg>,
    lock: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>,
    globe: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.8 2.6 15.2 0 18M12 3c-2.6 2.8-2.6 15.2 0 18" /></svg>,
    link: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" /></svg>,
    eye: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3l18 18" /><path d="M10.6 6.2A9.8 9.8 0 0112 6c5 0 8.5 4 9.5 6a12.6 12.6 0 01-2.7 3.3M6.2 7.6C4.3 9 3 11 2.5 12c1 2 4.5 6 9.5 6 1.6 0 3-.4 4.2-1" /></svg>,
    cookie: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 11-9-9 3 3 0 003 3 3 3 0 003 3 3 3 0 003 3z" /><path d="M8.5 11.5h.01M12 16h.01M15.5 13h.01" /></svg>,
    frame: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M3 9h18" /></svg>,
    file: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5" /></svg>,
    user: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" /></svg>,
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

function runChecks(urls) {
    const out = [];
    let proto = ''; let host = '';
    try { proto = window.location.protocol; host = window.location.hostname; } catch (e) { /* ignore */ }
    const secure = proto === 'https:' && window.isSecureContext !== false;
    out.push({ id: 'https', icon: I.lock, title: 'Encrypted connection', ok: secure, okText: 'HTTPS is on. What you send and receive on this page is encrypted.', badText: 'This page is not using HTTPS. Do not enter anything private here.' });

    let top = true; try { top = window.top === window.self; } catch (e) { top = false; }
    out.push({ id: 'frame', icon: I.frame, title: 'Opened on its own', ok: top, okText: 'This page is not hidden inside another website.', badText: 'This page is shown inside another website. Open it directly in your browser to be sure.' });

    let cookies = -1; try { cookies = document.cookie ? document.cookie.split(';').filter((x) => x.trim()).length : 0; } catch (e) { cookies = -1; }
    out.push({ id: 'cookies', icon: I.cookie, title: 'No cookies', ok: cookies === 0, okText: 'This page has set no cookies in your browser.', badText: cookies > 0 ? `Your browser holds ${cookies} cookie${cookies === 1 ? '' : 's'} for this address.` : 'Your browser did not say.', soft: true });

    let ref = ''; try { const m = document.querySelector('meta[name="referrer"]'); ref = m ? String(m.getAttribute('content') || '') : ''; } catch (e) { ref = ''; }
    out.push({ id: 'ref', icon: I.eye, title: 'Private link opening', ok: ref === 'no-referrer', okText: 'Links open in a new tab without telling the next site which page you came from.', badText: 'This page may tell the next site where you came from.' });

    const total = urls.length;
    const bad = urls.filter((u) => linkProblems(u) > 0).length;
    if (total) out.push({ id: 'links', icon: I.link, title: 'Download links checked', ok: bad === 0, okText: `All ${total} download link${total === 1 ? '' : 's'} passed the address check (HTTPS, no hidden login, no raw IP, no look-alike name).`, badText: `${total - bad} of ${total} links passed. The others are blocked automatically if you open them.`, soft: true });
    out.push({ id: 'host', icon: I.globe, title: 'Address', ok: !!host, okText: host, badText: 'Could not read the address.', mono: true, tipText: 'Compare this with the address bar of your browser.' });
    return out;
}

export default function SecureInfo({ id, urls, onClose }) {
    const [rows, setRows] = useState([]);
    const [file, setFile] = useState(undefined); // file check: undefined = running, null = not applicable, object = answer
    const [shown, setShown] = useState(0);
    const [at, setAt] = useState(0);
    const timer = useRef(null);
    const urlsRef = useRef(urls);
    urlsRef.current = urls;

    const run = useCallback(() => {
        if (timer.current) clearInterval(timer.current);
        const r = runChecks(urlsRef.current || []);
        setRows(r); setShown(0); setFile(undefined); setAt(Date.now());
        let n = 0;
        timer.current = setInterval(() => { n++; setShown(n); if (n >= r.length + 1) { clearInterval(timer.current); timer.current = null; } }, 230);
        let dead = false;
        // a source that answered "busy" proves nothing, so only a real answer with the exact size counts
        const slow = new Promise((res) => setTimeout(() => res(null), 7000));
        Promise.race([getInfo(id), slow]).then((i) => { if (!dead) setFile(i && !i.warn && i.size ? i : null); });
        return () => { dead = true; };
    }, [id]);

    useEffect(() => {
        const stop = run();
        return () => { if (timer.current) clearInterval(timer.current); if (stop) stop(); };
    }, [run]);

    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
    }, [onClose]);

    // the file check joins the list when the file server answers (it is not about our setup, only: is the file there and readable)
    const all = rows.concat(file ? [{ id: 'file', icon: I.file, title: 'File is there', ok: true, okText: `Found and readable · exact size ${fmtBytes(file.size)}.` }] : []);
    const revealed = Math.min(shown, all.length);
    const running = shown < rows.length + 1 || file === undefined;
    const passed = all.slice(0, revealed).filter((c) => c.ok).length;
    const hard = all.filter((c) => !c.ok && !c.soft).length;
    const soft = all.filter((c) => !c.ok && c.soft).length;
    const done = !running && revealed === all.length;
    const tone = !done ? 'run' : hard ? 'bad' : soft ? 'warn' : 'ok';
    const pct = all.length ? Math.round((passed / all.length) * 100) : 0;
    const R = 26; const C = 2 * Math.PI * R;

    return (
        <div className="dl-back" onClick={onClose} role="dialog" aria-modal="true" aria-label="Page security">
            <style>{CSS}</style>
            <div className="dl-meta si" onClick={(e) => e.stopPropagation()}>
                <div className="si-top">
                    <button type="button" className="dl-meta-x si-x" aria-label="Close" onClick={onClose}>{I.x}</button>
                    <div className={`si-ring ${tone}`}>
                        <svg viewBox="0 0 64 64" width="92" height="92" aria-hidden="true">
                            <circle cx="32" cy="32" r={R} className="bg" />
                            <circle cx="32" cy="32" r={R} className="fg" strokeDasharray={C} strokeDashoffset={C - (C * pct) / 100} transform="rotate(-90 32 32)" />
                        </svg>
                        <span className="si-sh">{I.shield}</span>
                    </div>
                    <h3>{!done ? 'Checking this page…' : hard ? 'Be careful on this page' : soft ? 'Safe, with a note' : 'This page is secure'}</h3>
                    <p>{!done ? 'Running live checks in your browser' : `${passed} of ${all.length} checks passed · just now`}</p>
                </div>

                <div className="si-b">
                    <h4>Live checks</h4>
                    <ul className="si-l">
                        {all.map((c, i) => {
                            const on = i < revealed; const st = !on ? 'wait' : c.ok ? 'ok' : c.soft ? 'warn' : 'bad';
                            return (
                                <li key={c.id} className={`st-${st}`}>
                                    <span className="si-i">{c.icon}</span>
                                    <span className="si-t">
                                        <b>{c.title}</b>
                                        <small className={c.mono ? 'mono' : ''}>{!on ? 'Checking…' : c.ok ? c.okText : c.badText}</small>
                                        {on && c.tipText && <small className="tip">{c.tipText}</small>}
                                    </span>
                                    <span className="si-d">{!on ? <i className="si-spin" /> : c.ok ? I.check : c.soft ? I.warn : I.x}</span>
                                </li>
                            );
                        })}
                        {file === undefined && revealed >= rows.length && <li className="st-wait"><span className="si-i">{I.file}</span><span className="si-t"><b>File is there</b><small>Checking…</small></span><span className="si-d"><i className="si-spin" /></span></li>}
                    </ul>

                    <h4>Our promise</h4>
                    <ul className="si-p">
                        <li><span>{I.user}</span><div><b>No account, no password</b><small>This page never asks you to log in, sign up or pay.</small></div></li>
                        <li><span>{I.eye}</span><div><b>Nothing personal collected</b><small>Only an anonymous visit counter. No name, no email, no tracking cookies.</small></div></li>
                        <li><span>{I.lock}</span><div><b>Every link is checked first</b><small>Before a link opens we check its address, then open it in a new tab.</small></div></li>
                    </ul>

                    <p className="si-n">We check the <b>page and the links</b>, not the file inside a download. Scan any downloaded file with your antivirus, as you would with any file from the internet.</p>
                </div>

                <div className="dl-meta-f">
                    <button type="button" onClick={run} disabled={!done}>{I.refresh}Check again</button>
                    <button type="button" className="si-ok" onClick={onClose}>Got it</button>
                </div>
            </div>
        </div>
    );
}

const CSS = `
.dl-meta.si { width: min(440px, 100%); max-height: min(90vh, 760px); }
.si-top { position: relative; padding: 22px 18px 14px; text-align: center; background: radial-gradient(ellipse at 50% 0%, rgba(34,197,94,.16), transparent 68%); border-bottom: 1px solid var(--line); border-radius: 20px 20px 0 0; }
.si-x { position: absolute; top: 12px; right: 12px; }
.si-ring { position: relative; width: 92px; height: 92px; margin: 0 auto 10px; }
.si-ring svg { display: block; }
.si-ring .bg { fill: none; stroke: rgba(255,255,255,.09); stroke-width: 4; }
.si-ring .fg { fill: none; stroke: #4ade80; stroke-width: 4; stroke-linecap: round; transition: stroke-dashoffset .5s ease, stroke .3s; }
.si-ring.warn .fg { stroke: #fbbf24; } .si-ring.bad .fg { stroke: #f87171; } .si-ring.run .fg { stroke: var(--ac-hi, #ff8a8f); }
.si-sh { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #4ade80; }
.si-ring.warn .si-sh { color: #fbbf24; } .si-ring.bad .si-sh { color: #f87171; } .si-ring.run .si-sh { color: var(--ac-hi, #ff8a8f); animation: si-p 1.4s ease-in-out infinite; }
@keyframes si-p { 50% { transform: scale(1.08); opacity: .7; } }
.si-top h3 { margin: 0; font-size: 17px; font-weight: 700; color: #fff; }
.si-top p { margin: 4px 0 0; font-size: 12px; color: #8e9bb0; }
.si-b { padding: 4px 16px 6px; overflow-y: auto; text-align: left; }
.si-b h4 { margin: 14px 2px 8px; font-size: 10px; font-weight: 700; letter-spacing: .13em; text-transform: uppercase; color: #8e9bb0; }
.si-l, .si-p { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.si-l li { display: flex; align-items: flex-start; gap: 11px; padding: 10px 11px; border-radius: 12px; border: 1px solid var(--line); background: rgba(255,255,255,.03); transition: opacity .3s, border-color .3s, background .3s; }
.si-l li.st-wait { opacity: .5; }
.si-l li.st-ok { border-color: rgba(34,197,94,.22); }
.si-l li.st-warn { border-color: rgba(245,158,11,.4); background: rgba(245,158,11,.06); }
.si-l li.st-bad { border-color: rgba(239,68,68,.45); background: rgba(239,68,68,.07); }
.si-i { width: 30px; height: 30px; flex-shrink: 0; border-radius: 9px; display: flex; align-items: center; justify-content: center; color: #cdd5e2; background: rgba(255,255,255,.06); }
.st-ok .si-i { color: #86efac; background: rgba(34,197,94,.12); } .st-warn .si-i { color: #fcd34d; background: rgba(245,158,11,.14); } .st-bad .si-i { color: #fca5a5; background: rgba(239,68,68,.14); }
.si-t { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.si-t b { font-size: 12.5px; font-weight: 650; color: #f3f4f6; }
.si-t small { font-size: 11px; line-height: 1.45; color: #8e9bb0; overflow-wrap: anywhere; }
.si-t small.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; color: #c9d1de; }
.si-t small.tip { color: #67748a; }
.si-d { width: 20px; height: 20px; flex-shrink: 0; margin-top: 5px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; background: rgba(255,255,255,.1); }
.st-ok .si-d { background: #16a34a; } .st-warn .si-d { background: #d97706; } .st-bad .si-d { background: #dc2626; }
.si-spin { width: 11px; height: 11px; border-radius: 50%; border: 2px solid rgba(255,255,255,.2); border-top-color: var(--ac-hi, #ff8a8f); animation: dl-spin .7s linear infinite; display: inline-block; }
.si-p li { display: flex; gap: 11px; align-items: flex-start; padding: 2px 2px; }
.si-p li > span { width: 30px; height: 30px; flex-shrink: 0; border-radius: 9px; display: flex; align-items: center; justify-content: center; color: var(--ac-hi, #ff8a8f); background: rgba(var(--ac-rgb), .12); border: 1px solid rgba(var(--ac-rgb), .25); }
.si-p b { display: block; font-size: 12.5px; font-weight: 650; color: #f3f4f6; }
.si-p small { display: block; margin-top: 1px; font-size: 11px; line-height: 1.45; color: #8e9bb0; }
.si-n { margin: 14px 2px 8px; font-size: 10.5px; line-height: 1.55; color: #67748a; }
.si-n b { color: #97a3b8; font-weight: 600; }
.si-ok { background: rgba(34,197,94,.16) !important; border-color: rgba(34,197,94,.45) !important; color: #bbf7d0 !important; }
@media (prefers-reduced-motion: reduce) { .si-ring.run .si-sh, .si-spin { animation: none; } }
`;
