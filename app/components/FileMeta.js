'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { DL_BASE, getInfo, fmtBytes } from '../utils/turboDownload';
import { langName } from '../utils/trackNames';

// The Metadata popup of the download page.
// It reads the same facts the Pro player reads from the file itself (container, video / audio codecs, HDR, every audio track,
// subtitles, chapters, bit rate) and shows them in tabs. Nothing private is shown: no links, no server names, no keys.
// When the file cannot be read (or the fast download server is off), the facts that are in the file NAME are shown instead.

async function getJson(path, ms) {
    if (!DL_BASE) return null;
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const t = ctl ? setTimeout(() => ctl.abort(), ms) : null;
    try {
        const r = await fetch(`${DL_BASE}${path}`, { credentials: 'omit', signal: ctl ? ctl.signal : undefined });
        if (!r.ok) return null;
        const j = await r.json();
        return j && j.ok ? j : null;
    } catch (e) { return null; } finally { if (t) clearTimeout(t); }
}

const pad = (n) => String(n).padStart(2, '0');
function clock(s) {
    s = Math.max(0, Math.round(Number(s) || 0));
    const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const x = s % 60;
    return h ? `${h}:${pad(m)}:${pad(x)}` : `${m}:${pad(x)}`;
}
function longDur(s) {
    s = Math.round(Number(s) || 0);
    if (!s) return '';
    const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60);
    return h ? `${h} h ${m} min` : `${m} min ${s % 60 ? `${s % 60} s` : ''}`.trim();
}
const rate = (br) => (!br ? '' : br >= 1e6 ? `${(br / 1e6).toFixed(br >= 1e7 ? 0 : 1)} Mbps` : `${Math.round(br / 1000)} kbps`);
const chan = (n) => (n === 1 ? 'Mono' : n === 2 ? 'Stereo' : n === 6 ? '5.1' : n === 8 ? '7.1' : n ? `${n} ch` : '');
const langOf = (c) => { const x = String(c || '').trim(); if (!x || /^(und|unk|zxx)$/i.test(x)) return ''; return langName(x) || x.toUpperCase(); };
function ratio(w, h) {
    if (!w || !h) return '';
    const r = w / h;
    const known = [[1.33, '4:3'], [1.6, '16:10'], [1.78, '16:9'], [1.85, '1.85:1'], [2.0, '2:1'], [2.2, '2.20:1'], [2.35, '2.35:1'], [2.39, '2.39:1'], [2.4, '2.40:1']];
    let best = null;
    known.forEach(([v, l]) => { if (Math.abs(v - r) < 0.025 && (!best || Math.abs(v - r) < best[0])) best = [Math.abs(v - r), l]; });
    return best ? best[1] : `${r.toFixed(2)}:1`;
}

const I = {
    info: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.5h.01" /></svg>,
    x: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>,
    copy: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5 15V6a2 2 0 012-2h9" /></svg>,
    list: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" /></svg>,
};

function Tile({ k, v, copy }) {
    return <button type="button" className="fm-c" style={k === 'File name' ? { gridColumn: '1 / -1' } : undefined} onClick={() => copy(k, v)} title="Tap to copy"><span>{k}</span><b>{v}</b></button>;
}
function Skel({ n = 4 }) {
    return <div className="fm-g">{Array.from({ length: n }).map((_, i) => <div key={i} className="fm-c fm-skel" />)}</div>;
}

export default function FileMeta({ file, id, rows, onClose }) {
    const [live, setLive] = useState(undefined); // the file itself: undefined = reading, null = not available
    const [dl, setDl] = useState(undefined);     // size / resume support: undefined = reading, null = not available
    const [extra, setExtra] = useState(null);    // extra audio / subtitle / quality files the owner attached
    const [tab, setTab] = useState('overview');
    const [flash, setFlash] = useState('');

    useEffect(() => {
        let dead = false;
        getJson(`/meta/${encodeURIComponent(id)}`, 20000).then((j) => { if (!dead) setLive(j && j.meta ? j.meta : null); });
        getInfo(id).then((i) => { if (!dead) setDl(i); });
        getJson(`/tracks/${encodeURIComponent(id)}`, 8000).then((j) => { if (!dead && j) setExtra(j); });
        return () => { dead = true; };
    }, [id]);

    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
    }, [onClose]);

    const copy = useCallback(async (label, text) => {
        try { await navigator.clipboard.writeText(String(text)); setFlash(label); setTimeout(() => setFlash(''), 1500); } catch (e) { /* ignore */ }
    }, []);

    const m = live || null;
    const audios = useMemo(() => (m && Array.isArray(m.audios) ? m.audios : []), [m]);
    const subs = useMemo(() => (m && Array.isArray(m.subs) ? m.subs : []), [m]);
    const chapters = useMemo(() => (m && Array.isArray(m.chapters) ? m.chapters : []), [m]);
    const xa = extra && Array.isArray(extra.audio) ? extra.audio : [];
    const xs = extra && Array.isArray(extra.subs) ? extra.subs : [];
    const xv = extra && Array.isArray(extra.video) ? extra.video : [];

    // facts that are in the file name (used for what the file itself did not tell)
    const nameRows = useMemo(() => {
        const o = {};
        (rows || []).forEach((g) => g.items.forEach(([k, v]) => { o[k] = v; }));
        return o;
    }, [rows]);

    const size = (dl && dl.size) || (m && m.size) || 0;
    const resText = m && (m.w || m.h) ? `${m.w || '?'} × ${m.h || '?'}` : '';
    const vline = [m && m.vc, resText, m && m.hdr].filter(Boolean).join(' · ');

    // ---- tiles ----
    const keep = (arr) => arr.filter(([, v]) => v);
    const fileTiles = keep([
        ['File name', file.name],
        ['File size', size ? `${fmtBytes(size)}` : nameRows['File size']],
        ['Exact size', size ? `${Number(size).toLocaleString()} bytes` : ''],
        ['Format', nameRows['File format'] || (m && m.container)],
        ['Container', m && m.container],
        ['Duration', m && m.dur ? `${clock(m.dur)} (${longDur(m.dur)})` : ''],
        ['Overall bit rate', m && m.br ? rate(m.br) : ''],
        ['Added on', nameRows['Added on']],
        ['File ID', id],
    ]);
    const streamTiles = keep([
        ['Video', vline],
        ['Audio', audios.length ? `${audios.length} ${audios.length === 1 ? 'track' : 'tracks'} · ${[...new Set(audios.map((a) => langOf(a.lang)).filter(Boolean))].slice(0, 4).join(', ') || 'languages not set'}` : (m && m.ac ? [m.ac, chan(m.ch)].filter(Boolean).join(' · ') : '')],
        ['Subtitles', subs.length ? `${subs.length} embedded` : ''],
        ['Chapters', chapters.length ? String(chapters.length) : ''],
        ['Extra files', xa.length + xs.length + xv.length ? [xv.length && `${xv.length} quality`, xa.length && `${xa.length} audio`, xs.length && `${xs.length} subtitle`].filter(Boolean).join(' · ') : ''],
    ]);
    const deliveryTiles = dl ? keep([
        ['MIME type', dl.mime],
        ['Resume & multi-connection', dl.ranges ? 'Supported' : 'Not supported'],
        ['Fast download', dl.warn ? 'Busy right now' : 'Ready'],
    ]) : [];

    const videoTiles = keep([
        ['Resolution', resText || nameRows.Resolution],
        ['Quality', (m && m.q) || nameRows.Resolution],
        ['Aspect ratio', m ? ratio(m.w, m.h) : ''],
        ['Video codec', (m && m.vc) || nameRows['Video codec']],
        ['HDR', (m && m.hdr) || nameRows.HDR],
        ['Bit depth', nameRows['Bit depth']],
        ['Source', nameRows.Source],
        ['Container', m && m.container],
        ['Overall bit rate', m && m.br ? rate(m.br) : ''],
        ['Duration', m && m.dur ? clock(m.dur) : ''],
    ]);

    const tabs = [{ id: 'overview', label: 'Overview' }];
    if (videoTiles.length) tabs.push({ id: 'video', label: 'Video', n: xv.length || 0 });
    if (audios.length || xa.length) tabs.push({ id: 'audio', label: 'Audio', n: audios.length + xa.length });
    if (subs.length || xs.length) tabs.push({ id: 'subs', label: 'Subtitles', n: subs.length + xs.length });
    if (chapters.length) tabs.push({ id: 'chapters', label: 'Chapters', n: chapters.length });
    const cur = tabs.some((t) => t.id === tab) ? tab : 'overview';

    const copyAll = () => {
        const L = [];
        L.push(`File: ${file.name}`);
        fileTiles.concat(streamTiles).concat(deliveryTiles).forEach(([k, v]) => { if (k !== 'File name') L.push(`${k}: ${v}`); });
        audios.forEach((a, i) => L.push(`Audio ${i + 1}: ${[langOf(a.lang) || 'Unknown', a.ac, chan(a.ch), a.title].filter(Boolean).join(' · ')}`));
        subs.forEach((s, i) => L.push(`Subtitle ${i + 1}: ${[langOf(s.lang) || 'Unknown', s.fmt, s.title].filter(Boolean).join(' · ')}`));
        chapters.forEach((c, i) => L.push(`Chapter ${i + 1}: ${clock(c.t)} ${c.title || ''}`.trim()));
        copy('All details', L.join('\n'));
    };

    const status = live === undefined ? 'Reading the file…' : live ? 'Read from the file itself' : 'From the file name';

    return (
        <div className="dl-back" onClick={onClose} role="dialog" aria-modal="true" aria-label="File metadata">
            <style>{CSS}</style>
            <div className="dl-meta fm" onClick={(e) => e.stopPropagation()}>
                <div className="dl-meta-h">
                    <span className="dl-meta-ic">{I.info}</span>
                    <div className="dl-meta-t"><b>Metadata</b><small title={file.name}>{file.name}</small></div>
                    <button type="button" className="dl-meta-x" aria-label="Close" onClick={onClose}>{I.x}</button>
                </div>

                <div className="fm-hero">
                    {((m && m.q) || nameRows.Resolution) && <span className="fm-q">{(m && m.q) || nameRows.Resolution}</span>}
                    <div className="fm-hero-t">
                        <b>{vline || nameRows['Video codec'] || 'Media details'}</b>
                        <small>{[m && m.container, m && m.dur ? longDur(m.dur) : '', size ? fmtBytes(size) : (nameRows['File size'] || '')].filter(Boolean).join(' · ')}</small>
                    </div>
                    <span className={`fm-src ${live === undefined ? 'wait' : live ? 'ok' : ''}`}><i />{status}</span>
                </div>

                {tabs.length > 1 && (
                    <div className="fm-tabs" role="tablist">
                        {tabs.map((t) => (
                            <button key={t.id} type="button" role="tab" aria-selected={cur === t.id} className={cur === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
                                {t.label}{t.n ? <em>{t.n}</em> : null}
                            </button>
                        ))}
                    </div>
                )}

                <div className="dl-meta-b fm-b">
                    {cur === 'overview' && (<>
                        <section><h3>File</h3><div className="fm-g">{fileTiles.map(([k, v]) => <Tile key={k} k={k} v={v} copy={copy} />)}</div></section>
                        {(live === undefined || streamTiles.length > 0) && (
                            <section><h3>What is inside</h3>{live === undefined ? <Skel n={4} /> : <div className="fm-g">{streamTiles.map(([k, v]) => <Tile key={k} k={k} v={v} copy={copy} />)}</div>}</section>
                        )}
                        {(dl === undefined || deliveryTiles.length > 0) && (
                            <section><h3>Delivery</h3>{dl === undefined ? <Skel n={3} /> : <div className="fm-g">{deliveryTiles.map(([k, v]) => <Tile key={k} k={k} v={v} copy={copy} />)}</div>}</section>
                        )}
                        {live === null && <p className="fm-note">The file could not be read right now, so only what is in the file name is shown. Try again in a minute.</p>}
                    </>)}

                    {cur === 'video' && (<>
                        <section><h3>Main video</h3><div className="fm-g">{videoTiles.map(([k, v]) => <Tile key={k} k={k} v={v} copy={copy} />)}</div></section>
                        {xv.length > 0 && (
                            <section><h3>Other quality versions</h3>
                                <ul className="fm-l">{xv.map((v, i) => (
                                    <li key={`${v.label}-${i}`}><span className="fm-n">{i + 1}</span><span className="fm-t"><b>{v.label}</b><small>{[v.meta && v.meta.vc, v.meta && v.meta.size ? fmtBytes(v.meta.size) : '', v.meta && v.meta.br ? rate(v.meta.br) : ''].filter(Boolean).join(' · ')}</small></span><span className="fm-tag">Extra file</span></li>
                                ))}</ul>
                            </section>
                        )}
                    </>)}

                    {cur === 'audio' && (
                        <section><h3>Audio tracks</h3>
                            <ul className="fm-l">
                                {audios.map((a, i) => (
                                    <li key={`a${i}`}>
                                        <span className="fm-n">{i + 1}</span>
                                        <span className="fm-t"><b>{langOf(a.lang) || a.title || 'Audio'}</b><small>{[a.title && langOf(a.lang) ? a.title : '', a.ac, chan(a.ch)].filter(Boolean).join(' · ') || 'Embedded track'}</small></span>
                                        <span className="fm-chips">{a.ac && <em className="hi">{a.ac}</em>}{chan(a.ch) && <em>{chan(a.ch)}</em>}</span>
                                    </li>
                                ))}
                                {xa.map((a, i) => (
                                    <li key={`x${i}`}>
                                        <span className="fm-n">{audios.length + i + 1}</span>
                                        <span className="fm-t"><b>{a.label}</b><small>{[a.meta && a.meta.ac, a.meta && chan(a.meta.ch), a.meta && a.meta.br ? rate(a.meta.br) : ''].filter(Boolean).join(' · ') || 'Extra audio'}</small></span>
                                        <span className="fm-tag">Extra file</span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    {cur === 'subs' && (
                        <section><h3>Subtitles</h3>
                            <ul className="fm-l">
                                {subs.map((s, i) => (
                                    <li key={`s${i}`}>
                                        <span className="fm-n">{i + 1}</span>
                                        <span className="fm-t"><b>{langOf(s.lang) || s.title || 'Subtitle'}</b><small>{[s.title && langOf(s.lang) ? s.title : '', s.img ? 'Picture subtitle' : 'Text subtitle'].filter(Boolean).join(' · ')}</small></span>
                                        <span className="fm-chips">{s.fmt && <em className={s.img ? '' : 'hi'}>{s.fmt}</em>}</span>
                                    </li>
                                ))}
                                {xs.map((s, i) => (
                                    <li key={`xs${i}`}>
                                        <span className="fm-n">{subs.length + i + 1}</span>
                                        <span className="fm-t"><b>{s.label}</b><small>{(s.meta && s.meta.fmt) || 'Extra subtitle'}</small></span>
                                        <span className="fm-tag">Extra file</span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    {cur === 'chapters' && (
                        <section><h3>Chapters</h3>
                            <ul className="fm-l">
                                {chapters.map((c, i) => (
                                    <li key={`c${i}`}>
                                        <span className="fm-n">{i + 1}</span>
                                        <span className="fm-t"><b>{c.title || `Chapter ${i + 1}`}</b></span>
                                        <span className="fm-time">{clock(c.t)}</span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </div>

                <div className="dl-meta-f">
                    <button type="button" onClick={copyAll}>{I.list}Copy all</button>
                    <button type="button" onClick={() => copy('Page link', window.location.href)}>{I.copy}Page link</button>
                    <button type="button" onClick={() => copy('File name', file.name)}>{I.copy}File name</button>
                </div>
                <div className={`dl-meta-toast ${flash ? 'on' : ''}`}>{flash ? `${flash} copied` : ''}</div>
            </div>
        </div>
    );
}

const CSS = `
.dl-meta.fm { width: min(640px, 100%); max-height: min(88vh, 760px); }
.fm-hero { flex-shrink: 0; display: flex; align-items: center; gap: 12px; margin: 12px 16px 0; padding: 12px 14px; border-radius: 14px; border: 1px solid rgba(var(--ac-rgb), .28); background: linear-gradient(135deg, rgba(var(--ac-rgb), .16), rgba(255,255,255,.025) 70%); flex-wrap: wrap; }
.fm-q { min-width: 54px; padding: 9px 10px; text-align: center; border-radius: 11px; font-size: 15px; font-weight: 800; letter-spacing: .02em; color: #fff; background: rgba(var(--ac-rgb), .42); border: 1px solid rgba(var(--ac-rgb), .6); }
.fm-hero-t { flex: 1; min-width: 150px; display: flex; flex-direction: column; gap: 2px; text-align: left; }
.fm-hero-t b { font-size: 13.5px; font-weight: 700; color: #fff; overflow-wrap: anywhere; }
.fm-hero-t small { font-size: 11.5px; color: #9aa6b8; }
.fm-src { display: inline-flex; align-items: center; gap: 6px; font-size: 10.5px; font-weight: 700; color: #9aa6b8; padding: 4px 9px; border-radius: 999px; background: rgba(255,255,255,.05); border: 1px solid var(--line); white-space: nowrap; }
.fm-src i { width: 6px; height: 6px; border-radius: 50%; background: #67748a; }
.fm-src.ok { color: #86efac; border-color: rgba(34,197,94,.3); background: rgba(34,197,94,.08); } .fm-src.ok i { background: #22c55e; }
.fm-src.wait i { background: var(--ac-hi, #ff8a8f); animation: fm-b 1s ease-in-out infinite; }
@keyframes fm-b { 50% { opacity: .25; } }
.fm-tabs { flex-shrink: 0; display: flex; gap: 6px; padding: 12px 16px 4px; overflow-x: auto; scrollbar-width: none; }
.fm-tabs::-webkit-scrollbar { display: none; }
.fm-tabs button { flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 13px; border-radius: 10px; border: 1px solid var(--line); background: rgba(255,255,255,.035); color: #aab5c7; font-family: inherit; font-size: 12px; font-weight: 700; cursor: pointer; transition: background .2s, border-color .2s, color .2s; }
.fm-tabs button:hover { color: #fff; border-color: rgba(var(--ac-rgb), .4); }
.fm-tabs button.on { color: #fff; border-color: rgba(var(--ac-rgb), .65); background: rgba(var(--ac-rgb), .2); }
.fm-tabs em { font-style: normal; font-size: 10px; font-weight: 800; padding: 1px 6px; border-radius: 999px; background: rgba(255,255,255,.1); color: #dbe2ee; }
.fm-b { flex: 1 1 auto; min-height: 120px; }
.fm-g { display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: 6px; }
.fm-c { display: flex; flex-direction: column; gap: 3px; text-align: left; padding: 9px 11px; border-radius: 11px; border: 1px solid var(--line); background: rgba(255,255,255,.03); min-width: 0; cursor: pointer; font-family: inherit; color: inherit; transition: border-color .2s, background .2s; }
.fm-c:hover { border-color: rgba(var(--ac-rgb), .45); background: rgba(var(--ac-rgb), .07); }
.fm-c span { font-size: 9.5px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #67748a; }
.fm-c b { font-size: 12.5px; font-weight: 600; color: #f1f1f3; overflow-wrap: anywhere; }
.fm-c.fm-skel { min-height: 48px; cursor: default; background: linear-gradient(90deg, rgba(255,255,255,.03), rgba(255,255,255,.09), rgba(255,255,255,.03)); background-size: 200% 100%; animation: dl-sh 1.2s linear infinite; }
.fm-l { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.fm-l li { display: flex; align-items: center; gap: 11px; padding: 9px 11px; border-radius: 12px; border: 1px solid var(--line); background: rgba(255,255,255,.03); }
.fm-n { width: 26px; height: 26px; flex-shrink: 0; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; color: var(--ac-tint, #ffc2c4); background: rgba(var(--ac-rgb), .16); border: 1px solid rgba(var(--ac-rgb), .3); }
.fm-t { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; text-align: left; }
.fm-t b { font-size: 13px; font-weight: 650; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fm-t small { font-size: 11px; color: #8e9bb0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fm-chips { display: flex; gap: 4px; flex-shrink: 0; }
.fm-chips em { font-style: normal; font-size: 10.5px; font-weight: 800; padding: 3px 7px; border-radius: 7px; background: rgba(255,255,255,.08); color: #aab6c8; }
.fm-chips em.hi { background: rgba(var(--ac-rgb), .22); color: #ffd0d3; }
.fm-tag { font-size: 9.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; padding: 3px 8px; border-radius: 999px; background: rgba(255,255,255,.06); color: #aab5c7; white-space: nowrap; }
.fm-time { font-size: 12px; font-weight: 700; color: var(--ac-tint, #ffc2c4); font-variant-numeric: tabular-nums; }
.fm-note { margin: 14px 2px 4px; font-size: 11.5px; line-height: 1.5; color: #9aa6b8; }
@media (max-width: 480px) { .fm-hero { margin: 10px 12px 0; } .fm-tabs { padding: 10px 12px 4px; } .fm-b { padding-left: 12px; padding-right: 12px; } .fm-g { grid-template-columns: 1fr 1fr; } .fm-chips em { padding: 2px 5px; } }
@media (prefers-reduced-motion: reduce) { .fm-c.fm-skel, .fm-src.wait i { animation: none; } }
`;
