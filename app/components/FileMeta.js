'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { DL_BASE, getInfo } from '../utils/turboDownload';
import { langOf as langInfo } from '../utils/trackNames';

// The Metadata popup of the download page, laid out like MediaInfo: the tracks on the left (General, Video, Audio #n, Subtitle #n ...),
// the full details of the chosen track on the right. Every value is read from the file itself (/mi on the fast download server;
// older servers answer /meta, which has fewer rows). When the file cannot be read, the facts in the file NAME are shown instead.
// Nothing private is shown: no links, no server names, no keys.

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

// ---------- MediaInfo-style formatting ----------
const NB = '\u00a0';
const grp = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
function sizeText(b) {
    b = Number(b) || 0;
    if (!b) return '';
    const u = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
    const i = Math.min(4, Math.floor(Math.log(b) / Math.log(1024)));
    const v = b / 1024 ** i;
    return i === 0 ? `${b} B` : `${v.toFixed(i >= 3 ? 2 : v >= 100 ? 0 : 1)} ${u[i]}`;
}
function durText(s) {
    s = Number(s) || 0;
    if (!s) return '';
    const t = Math.round(s * 1000);
    const h = Math.floor(t / 3600000); const m = Math.floor((t % 3600000) / 60000); const x = Math.floor((t % 60000) / 1000); const ms = t % 1000;
    if (h) return `${h} h ${m} min`;
    if (m) return `${m} min ${x} s`;
    return `${x} s ${ms} ms`;
}
function rateText(b) {
    b = Number(b) || 0;
    if (!b) return '';
    if (b >= 1e7) return `${(b / 1e6).toFixed(1)} Mb/s`;
    if (b >= 1000) return `${grp(b / 1000)} kb/s`;
    return `${Math.round(b)} b/s`;
}
const FPS = [[23.976, '23.976 (24000/1001) FPS'], [24, '24.000 FPS'], [25, '25.000 FPS'], [29.97, '29.970 (30000/1001) FPS'], [30, '30.000 FPS'], [47.952, '47.952 (48000/1001) FPS'], [48, '48.000 FPS'], [50, '50.000 FPS'], [59.94, '59.940 (60000/1001) FPS'], [60, '60.000 FPS'], [120, '120.000 FPS']];
function fpsText(f) {
    f = Number(f) || 0;
    if (!f) return '';
    const h = FPS.find(([v]) => Math.abs(v - f) < 0.006);
    return h ? h[1] : `${f.toFixed(3)} FPS`;
}
function ratioText(w, h, dar) {
    const r = dar || (w && h ? w / h : 0);
    if (!r) return '';
    const known = [[1.333, '4:3'], [1.6, '16:10'], [1.778, '16:9'], [1.85, '1.85:1'], [2.0, '2.00:1'], [2.2, '2.20:1'], [2.35, '2.35:1'], [2.39, '2.39:1'], [2.4, '2.40:1']];
    let best = null;
    known.forEach(([v, l]) => { if (Math.abs(v - r) < 0.02 && (!best || Math.abs(v - r) < best[0])) best = [Math.abs(v - r), l]; });
    return best ? best[1] : `${r.toFixed(3)}:1`;
}
const px = (n) => (n ? `${grp(n)} pixels` : '');
const khz = (n) => (n ? `${(n / 1000).toFixed(1)} kHz` : '');
const chText = (n) => (n ? `${n} channel${n === 1 ? '' : 's'}` : '');
const LAYOUT = { 1: 'C', 2: 'L R', 6: 'L R C LFE Ls Rs', 8: 'L R C LFE Ls Rs Lb Rb' };
const chShort = (n) => (n === 1 ? 'Mono' : n === 2 ? 'Stereo' : n === 6 ? '5.1' : n === 8 ? '7.1' : n ? `${n} ch` : '');
const yn = (b) => (b ? 'Yes' : 'No');
const INFO = { 'HEVC': 'High Efficiency Video Coding', 'H.264': 'Advanced Video Codec', 'AV1': 'AOMedia Video 1', 'E-AC-3': 'Enhanced AC-3', 'AC-3': 'Audio Coding 3', 'AAC': 'Advanced Audio Codec', 'DTS': 'Digital Theater Systems', 'FLAC': 'Free Lossless Audio Codec', 'MPEG Audio': 'MPEG Audio', 'Opus': 'Opus', 'TrueHD': 'Dolby TrueHD' };
const HDRFMT = { 'HDR10': 'SMPTE ST 2086, HDR10 compatible', 'HDR10+': 'SMPTE ST 2094 App 4, HDR10+ Profile B compatible', 'HLG': 'HLG', 'PQ': 'PQ' };
const COMPAT_ID = { HDR10: 1, SDR: 2, HLG: 4 };
function langPair(code) {
    const c = String(code || '').trim();
    if (!c || /^(und|unk|zxx)$/i.test(c)) return { name: '', code: '' };
    const o = langInfo(c);
    return o ? { name: o.name, code: o.code.toUpperCase() } : { name: c.toUpperCase(), code: c.slice(0, 3).toUpperCase() };
}
function quality(w, h) {
    const W = Number(w) || 0; const H = Number(h) || 0;
    if (!W && !H) return '';
    if (W >= 7000 || H >= 4000) return '8K';
    if (W >= 3200 || H >= 1800) return '4K';
    if (W >= 2400 || H >= 1300) return '1440p';
    if (W >= 1700 || H >= 950) return '1080p';
    if (W >= 1180 || H >= 650) return '720p';
    if (W >= 800 || H >= 450) return '480p';
    return 'SD';
}
const clock = (s) => {
    s = Math.max(0, Math.round(Number(s) || 0));
    const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const x = s % 60;
    const p = (n) => String(n).padStart(2, '0');
    return h ? `${h}:${p(m)}:${p(x)}` : `${m}:${p(x)}`;
};
const encDate = (iso) => (iso ? String(iso).replace('T', ' ').replace(/\.\d+Z$/, ' UTC').replace(/Z$/, ' UTC') : '');
const MIMES = {};

// ---------- rows of each track (MediaInfo names) ----------
// A row is { k, v, note?, chip? } or a section heading { h }. Empty values are left out, and a heading only shows when something follows it.
function tidy(list) {
    const out = [];
    list.forEach((r) => {
        if (r.h) { out.push(r); return; }
        if (r.v === undefined || r.v === null || r.v === '' || r.v === false) return;
        out.push(r);
    });
    return out.filter((r, i) => !r.h || (out[i + 1] && !out[i + 1].h));
}

function genRows(m, ctx) {
    const g = m.gen || {};
    const size = ctx.size || g.size || 0;
    return tidy([
        { h: 'File' },
        { k: 'Complete name', v: ctx.file.name },
        { k: 'Format', v: g.fmt },
        { k: 'Format version', v: g.ver ? `Version ${g.ver}` : '' },
        { k: 'File size', v: size ? sizeText(size) : ctx.nameRows['File size'], note: size ? `${Number(size).toLocaleString('en-US')} bytes` : '' },
        { k: 'Duration', v: durText(g.dur) },
        { k: 'Overall bit rate', v: rateText(g.br) },
        { k: 'Frame rate', v: fpsText(g.fps) },
        { k: 'Title', v: g.title },
        { h: 'Encoding' },
        { k: 'Encoded date', v: encDate(g.enc) },
        { k: 'Writing application', v: g.app },
        { k: 'Writing library', v: g.lib },
        { k: 'Chapters', v: g.chapters ? String(g.chapters) : (m.chap && m.chap.length ? String(m.chap.length) : '') },
        { h: 'On this site' },
        { k: 'File ID', v: ctx.id },
        { k: 'Added on', v: ctx.nameRows['Added on'] },
        { k: 'MIME type', v: ctx.dl && ctx.dl.mime },
        { k: 'Resume & multi-connection', v: ctx.dl ? (ctx.dl.ranges ? 'Supported' : 'Not supported') : '' },
        { k: 'Fast download', v: ctx.dl ? (ctx.dl.warn ? 'Busy right now' : 'Ready') : '' },
    ]);
}

function dvText(v) {
    if (!v.dv) return '';
    const cid = COMPAT_ID[v.dv.compat] || 0;
    return [`Dolby Vision, Version ${v.dv.ver}`, `Profile ${v.dv.profile}${cid ? `.${cid}` : ''}`, `${v.dv.code}.${v.dv.level}`, v.dv.set, v.dv.compat ? `${v.dv.compat} compatible` : ''].filter(Boolean).join(', ');
}
function hdrText(v) {
    const parts = [];
    if (v.dv) parts.push(dvText(v));
    if (v.hdr && v.hdr !== 'Dolby Vision') parts.push(HDRFMT[v.hdr] ? `${HDRFMT[v.hdr]}` : v.hdr);
    return parts.join(' / ');
}
function videoRows(v, deep) {
    const lum = v.mdMax ? `min: ${v.mdMin >= 0 && v.mdMin !== undefined ? v.mdMin : 0.0001} cd/m2, max: ${v.mdMax} cd/m2` : '';
    return tidy([
        { h: 'Format' },
        { k: 'ID', v: v.n ? String(v.n) : '' },
        { k: 'Format', v: v.fmt },
        { k: 'Format/Info', v: INFO[v.fmt] },
        { k: 'Format profile', v: v.prof },
        { k: 'HDR format', v: hdrText(v), chip: true },
        { k: 'Codec ID', v: v.codec },
        { h: 'Picture' },
        { k: 'Width', v: px(v.w) },
        { k: 'Height', v: px(v.h) },
        { k: 'Resolution', v: !v.w && v.res ? v.res : '' },
        { k: 'Display aspect ratio', v: ratioText(v.w, v.h, v.dar) },
        { k: 'Frame rate mode', v: v.fps ? 'Constant' : '' },
        { k: 'Frame rate', v: fpsText(v.fps) },
        { k: 'Color space', v: v.chroma ? 'YUV' : '' },
        { k: 'Chroma subsampling', v: v.chroma },
        { k: 'Bit depth', v: v.bd ? `${v.bd} bits` : v.bdText },
        { h: 'Colour & HDR' },
        { k: 'Color range', v: v.range },
        { k: 'Color primaries', v: v.prim },
        { k: 'Transfer characteristics', v: v.trc },
        { k: 'Matrix coefficients', v: v.mtx },
        { k: 'Mastering display luminance', v: lum },
        { k: 'Maximum Content Light Level', v: v.cll ? `${v.cll} cd/m2` : '' },
        { k: 'Maximum Frame-Average Light Level', v: v.fall ? `${v.fall} cd/m2` : '' },
        { k: 'Dolby Vision profile', v: v.dv ? `Profile ${v.dv.profile} · ${v.dv.code}.${v.dv.level}` : '' },
        { k: 'Dolby Vision layers', v: v.dv ? v.dv.set : '' },
        { k: 'HDR compatibility', v: v.dv && v.dv.compat ? v.dv.compat : '' },
        { k: 'Source', v: v.source },
        { h: 'Stream' },
        { k: 'Duration', v: durText(v.dur) },
        { k: 'Bit rate', v: rateText(v.br) },
        { k: 'Stream size', v: v.size ? sizeText(v.size) : '' },
        { k: 'Title', v: v.title },
        { k: 'Default', v: deep ? yn(v.def) : '' },
        { k: 'Forced', v: deep && v.forced ? 'Yes' : '' },
        { k: 'Unique ID', v: v.id },
    ]);
}
function audioRows(a, deep) {
    const lang = langPair(a.lang);
    const showBd = a.bd && !(a.comp === 'Lossy' && a.bd >= 32);
    return tidy([
        { h: 'Format' },
        { k: 'ID', v: a.n ? String(a.n) : '' },
        { k: 'Format', v: a.fmt },
        { k: 'Format/Info', v: INFO[a.fmt] },
        { k: 'Commercial name', v: a.com },
        { k: 'Format profile', v: a.prof },
        { k: 'Codec ID', v: a.codec },
        { k: 'Compression mode', v: a.comp },
        { h: 'Audio' },
        { k: 'Channel(s)', v: chText(a.ch) },
        { k: 'Channel layout', v: LAYOUT[a.ch] },
        { k: 'Sampling rate', v: khz(a.rate) },
        { k: 'Bit depth', v: showBd ? `${a.bd} bits` : '' },
        { h: 'Stream' },
        { k: 'Duration', v: durText(a.dur) },
        { k: 'Bit rate', v: rateText(a.br) },
        { k: 'Stream size', v: a.size ? sizeText(a.size) : '' },
        { k: 'Title', v: a.title },
        { k: 'Language', v: lang.name },
        { k: 'Default', v: deep ? yn(a.def) : '' },
        { k: 'Forced', v: deep && a.forced ? 'Yes' : '' },
        { k: 'Unique ID', v: a.id },
    ]);
}
function textRows(s, deep) {
    const lang = langPair(s.lang);
    return tidy([
        { h: 'Format' },
        { k: 'ID', v: s.n ? String(s.n) : '' },
        { k: 'Format', v: s.fmt },
        { k: 'Codec ID', v: s.codec },
        { k: 'Type', v: s.fmt ? (s.img ? 'Picture subtitle' : 'Text subtitle') : '' },
        { h: 'Stream' },
        { k: 'Duration', v: durText(s.dur) },
        { k: 'Bit rate', v: rateText(s.br) },
        { k: 'Stream size', v: s.size ? sizeText(s.size) : '' },
        { k: 'Title', v: s.title },
        { k: 'Language', v: lang.name },
        { k: 'Default', v: deep ? yn(s.def) : '' },
        { k: 'Forced', v: deep && s.forced ? 'Yes' : '' },
        { k: 'Unique ID', v: s.id },
    ]);
}

// plain-text report like MediaInfo's "Text" view: "Label                : value"
function report(title, rows) {
    const L = [title];
    rows.forEach((r) => { if (!r.h) L.push(`${r.k.padEnd(32)}: ${r.v}${r.note ? ` (${r.note})` : ''}`); });
    return L.join('\n');
}

// ---------- the model: what the file told us (or less, when only the old server or the file name is available) ----------
function buildModel(mi, legacy, nameRows) {
    if (mi) return { src: 'mi', deep: !!mi.deep, gen: mi.gen || {}, v: mi.v || [], a: mi.a || [], s: mi.s || [], chap: mi.chap || [] };
    if (legacy) {
        return {
            src: 'meta', deep: false,
            gen: { fmt: legacy.container || '', dur: legacy.dur || 0, br: legacy.br || 0, size: legacy.size || 0, chapters: (legacy.chapters || []).length },
            v: legacy.vc || legacy.w ? [{ n: 1, fmt: legacy.vc || '', w: legacy.w || 0, h: legacy.h || 0, hdr: legacy.hdr || '', bdText: nameRows['Bit depth'] || '', source: nameRows.Source || '' }] : [],
            a: (legacy.audios || []).map((a, i) => ({ n: i + 2, fmt: a.ac || '', ch: a.ch || 0, lang: a.lang || '', title: a.title || '' })),
            s: (legacy.subs || []).map((s, i) => ({ n: i + 2 + (legacy.audios || []).length, fmt: s.fmt || '', lang: s.lang || '', title: s.title || '', img: !!s.img })),
            chap: (legacy.chapters || []).map((c) => ({ t: c.t, title: c.title })),
        };
    }
    const res = nameRows.Resolution || '';
    const hasV = res || nameRows['Video codec'] || nameRows.HDR || nameRows['Bit depth'] || nameRows.Source;
    return {
        src: 'name', deep: false, gen: {},
        v: hasV ? [{ n: 1, fmt: nameRows['Video codec'] || '', res, hdr: nameRows.HDR || '', bdText: nameRows['Bit depth'] || '', source: nameRows.Source || '' }] : [],
        a: [], s: [], chap: [],
    };
}

// ---------- icons ----------
const SV = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
const I = {
    info: <svg width="18" height="18" viewBox="0 0 24 24" {...SV}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.5h.01" /></svg>,
    x: <svg width="13" height="13" viewBox="0 0 24 24" {...SV} strokeWidth="3"><path d="M6 6l12 12M18 6L6 18" /></svg>,
    copy: <svg width="13" height="13" viewBox="0 0 24 24" {...SV} strokeWidth="2.2"><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5 15V6a2 2 0 012-2h9" /></svg>,
    check: <svg width="13" height="13" viewBox="0 0 24 24" {...SV} strokeWidth="3"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
    back: <svg width="14" height="14" viewBox="0 0 24 24" {...SV} strokeWidth="2.4"><path d="M15 6l-6 6 6 6" /></svg>,
    search: <svg width="13" height="13" viewBox="0 0 24 24" {...SV}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>,
    gen: <svg width="16" height="16" viewBox="0 0 24 24" {...SV}><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg>,
    video: <svg width="16" height="16" viewBox="0 0 24 24" {...SV}><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M10 9.5l5 2.5-5 2.5z" /></svg>,
    audio: <svg width="16" height="16" viewBox="0 0 24 24" {...SV}><path d="M11 5L6 9H3v6h3l5 4z" /><path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13" /></svg>,
    sub: <svg width="16" height="16" viewBox="0 0 24 24" {...SV}><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M7 11h3M7 15h6M14 11h3" /></svg>,
    chap: <svg width="16" height="16" viewBox="0 0 24 24" {...SV}><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" /></svg>,
    extra: <svg width="16" height="16" viewBox="0 0 24 24" {...SV}><path d="M21 12.5l-8.5 8.5a5.5 5.5 0 01-7.8-7.8l9-9a3.7 3.7 0 015.2 5.2l-9 9a1.8 1.8 0 01-2.6-2.6l8.2-8.2" /></svg>,
};
const KIND_ICON = { gen: I.gen, video: I.video, audio: I.audio, sub: I.sub, chap: I.chap, extra: I.extra };

function Skel({ n = 6 }) {
    return <div className="mi-sk">{Array.from({ length: n }).map((_, i) => <i key={i} style={{ width: `${88 - ((i * 13) % 34)}%` }} />)}</div>;
}

export default function FileMeta({ file, id, rows, onClose }) {
    const [mi, setMi] = useState(undefined);       // /mi answer: undefined = reading, null = not available
    const [legacy, setLegacy] = useState(undefined); // /meta answer (older server)
    const [dl, setDl] = useState(undefined);       // size / resume support
    const [extra, setExtra] = useState(null);      // audio / subtitle / quality files the owner attached
    const [sel, setSel] = useState('gen');
    const [view, setView] = useState('detail');    // phones show one pane at a time: 'list' or 'detail'
    const [q, setQ] = useState('');
    const [flash, setFlash] = useState('');
    const mainRef = useRef(null);

    useEffect(() => {
        let dead = false;
        (async () => {
            const j = await getJson(`/mi/${encodeURIComponent(id)}`, 28000);
            if (dead) return;
            if (j && j.mi) { setMi(j.mi); setLegacy(null); return; }
            setMi(null);
            const l = await getJson(`/meta/${encodeURIComponent(id)}`, 20000);
            if (!dead) setLegacy(l && l.meta ? l.meta : null);
        })();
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
        try { await navigator.clipboard.writeText(String(text)); setFlash(label); setTimeout(() => setFlash(''), 1600); } catch (e) { /* ignore */ }
    }, []);

    const nameRows = useMemo(() => {
        const o = {};
        (rows || []).forEach((g) => g.items.forEach(([k, v]) => { o[k] = v; }));
        return o;
    }, [rows]);

    const reading = mi === undefined || (mi === null && legacy === undefined);
    const m = useMemo(() => buildModel(mi, legacy, nameRows), [mi, legacy, nameRows]);
    const size = (dl && dl.size) || (m.gen && m.gen.size) || 0;
    const ctx = useMemo(() => ({ file, id, dl, size, nameRows }), [file, id, dl, size, nameRows]);

    const xa = extra && Array.isArray(extra.audio) ? extra.audio : [];
    const xs = extra && Array.isArray(extra.subs) ? extra.subs : [];
    const xv = extra && Array.isArray(extra.video) ? extra.video : [];
    const nExtra = xa.length + xs.length + xv.length;

    // every track with its rows (built once, used by the list, the detail and the reports)
    const tracks = useMemo(() => {
        const T = [];
        T.push({ key: 'gen', kind: 'gen', group: '', title: 'General', kick: 'GENERAL', sub: [m.gen.fmt ? `${m.gen.fmt}${m.gen.ver ? ` v${m.gen.ver}` : ''}` : '', size ? sizeText(size) : nameRows['File size']].filter(Boolean).join(' · '), tag: m.gen.fmt === 'Matroska' ? 'MKV' : m.gen.fmt === 'WebM' ? 'WEBM' : m.gen.fmt === 'MPEG-4' ? 'MP4' : '', rows: genRows(m, ctx), report: 'General' });
        m.v.forEach((v, i) => {
            const label = m.v.length > 1 ? `Video #${i + 1}` : 'Video';
            const qual = quality(v.w, v.h);
            T.push({ key: `v${i}`, kind: 'video', group: 'Video', title: label, kick: label.toUpperCase(), sub: [v.fmt, v.prof ? v.prof.split('@')[0] : '', v.w ? `${v.w}×${v.h}` : v.res, v.dv ? 'Dolby Vision' : v.hdr].filter(Boolean).join(' · '), tag: qual || '', rows: videoRows(v, m.deep), report: label, chips: [qual, v.dv ? 'Dolby Vision' : v.hdr, v.bd ? `${v.bd}-bit` : '', v.fps ? `${+v.fps.toFixed(3)} fps` : ''].filter(Boolean), head: [v.fmt, v.prof].filter(Boolean).join(' · ') });
        });
        m.a.forEach((a, i) => {
            const lang = langPair(a.lang);
            const label = `Audio #${i + 1}`;
            T.push({ key: `a${i}`, kind: 'audio', group: 'Audio', title: label, kick: label.toUpperCase(), sub: [lang.name || 'Unknown language', a.fmt, chShort(a.ch)].filter(Boolean).join(' · '), tag: lang.code, rows: audioRows(a, m.deep), report: label, chips: [a.fmt, chShort(a.ch), a.rate ? khz(a.rate) : '', a.def && m.deep ? 'Default' : ''].filter(Boolean), head: [lang.name, a.title].filter(Boolean).join(' · ') || 'Audio track' });
        });
        m.s.forEach((s, i) => {
            const lang = langPair(s.lang);
            const label = `Subtitle #${i + 1}`;
            T.push({ key: `s${i}`, kind: 'sub', group: 'Subtitles', title: label, kick: label.toUpperCase(), sub: [lang.name || 'Unknown language', s.fmt, s.forced ? 'Forced' : ''].filter(Boolean).join(' · '), tag: lang.code, rows: textRows(s, m.deep), report: `Text #${i + 1}`, chips: [s.fmt, s.img ? 'Picture' : 'Text', s.forced ? 'Forced' : '', s.def && m.deep ? 'Default' : ''].filter(Boolean), head: [lang.name, s.title].filter(Boolean).join(' · ') || 'Subtitle track' });
        });
        if (m.chap.length) T.push({ key: 'chap', kind: 'chap', group: 'More', title: 'Chapters', kick: 'CHAPTERS', sub: `${m.chap.length} chapters · ${clock(m.chap[m.chap.length - 1].t)}`, tag: String(m.chap.length), rows: [], report: 'Chapters', head: `${m.chap.length} chapters` });
        if (nExtra) T.push({ key: 'extra', kind: 'extra', group: 'More', title: 'Extra files', kick: 'EXTRA FILES', sub: [xv.length && `${xv.length} quality`, xa.length && `${xa.length} audio`, xs.length && `${xs.length} subtitle`].filter(Boolean).join(' · '), tag: String(nExtra), rows: [], report: 'Extra files', head: 'Files attached to this one' });
        return T;
    }, [m, ctx, size, nameRows, nExtra, xv.length, xa.length, xs.length]);

    const cur = tracks.find((t) => t.key === sel) || tracks[0];
    const shown = useMemo(() => {
        const s = q.trim().toLowerCase();
        return s ? tracks.filter((t) => `${t.title} ${t.sub} ${t.tag}`.toLowerCase().includes(s)) : tracks;
    }, [tracks, q]);
    const many = tracks.length > 12;

    const pick = (key) => { setSel(key); setView('detail'); if (mainRef.current) mainRef.current.scrollTop = 0; };
    const onListKey = (e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        const i = shown.findIndex((t) => t.key === cur.key);
        const n = shown[Math.max(0, Math.min(shown.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
        if (n) { setSel(n.key); const el = document.getElementById(`mi-it-${n.key}`); if (el) { el.focus(); el.scrollIntoView({ block: 'nearest' }); } }
    };

    const fullReport = () => tracks.filter((t) => t.rows.length).map((t) => report(t.report, t.rows)).join('\n\n')
        + (m.chap.length ? `\n\nChapters\n${m.chap.map((c, i) => `${clock(c.t).padEnd(10)}: ${c.title || `Chapter ${i + 1}`}`).join('\n')}` : '');

    const nV = m.v.length; const nA = m.a.length; const nS = m.s.length;
    const vq = m.v[0] ? quality(m.v[0].w, m.v[0].h) : '';
    const hdrTag = m.v[0] ? (m.v[0].dv ? 'Dolby Vision' : m.v[0].hdr) : '';
    const total = nV + nA + nS;
    const subtitleLine = [m.gen.fmt ? `${m.gen.fmt}${m.gen.ver ? ` v${m.gen.ver}` : ''}` : '', total ? `${total} track${total === 1 ? '' : 's'}` : '', size ? sizeText(size) : nameRows['File size']].filter(Boolean).join(' · ');
    const status = reading ? 'Reading the file…' : m.src === 'mi' ? (m.deep ? 'Read from the file itself' : 'Read from the file header') : m.src === 'meta' ? 'Read from the file' : 'From the file name';
    const groups = [];
    shown.forEach((t) => { const g = groups.find((x) => x.name === t.group); if (g) g.items.push(t); else groups.push({ name: t.group, items: [t] }); });
    const groupCount = (name) => tracks.filter((t) => t.group === name).length;

    return (
        <div className="dl-back" onClick={onClose} role="dialog" aria-modal="true" aria-label="File metadata">
            <style>{CSS}</style>
            <div className="mi" data-view={view} onClick={(e) => e.stopPropagation()}>
                <div className="mi-top">
                    <span className="mi-ic">{I.info}</span>
                    <div className="mi-tt">
                        <b>Metadata</b>
                        <small title={file.name}>{subtitleLine || file.name}</small>
                    </div>
                    <div className="mi-hchips">
                        {vq && <em className="q">{vq}</em>}
                        {hdrTag && <em className="h">{hdrTag}</em>}
                        {nA > 0 && <em>{nA} audio</em>}
                        {nS > 0 && <em>{nS} subs</em>}
                    </div>
                    <button type="button" className="mi-btn" onClick={() => copy('Full report', fullReport())} title="Copy every track as text">{I.copy}<span>Copy report</span></button>
                    <button type="button" className="mi-x" aria-label="Close" onClick={onClose}>{I.x}</button>
                </div>

                <div className="mi-body">
                    <aside className="mi-side" aria-label="Tracks">
                        <div className="mi-sh">
                            <span>Tracks</span>
                            <span className={`mi-st ${reading ? 'wait' : m.src === 'name' ? '' : 'ok'}`}><i />{status}</span>
                        </div>
                        {many && (
                            <label className="mi-find">{I.search}<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a track (language, format…)" aria-label="Find a track" /></label>
                        )}
                        <div className="mi-list" role="tablist" aria-orientation="vertical" onKeyDown={onListKey}>
                            {groups.map((g) => (
                                <div key={g.name || 'top'} className="mi-grp">
                                    {g.name && <h4>{g.name}<em>{groupCount(g.name)}</em></h4>}
                                    {g.items.map((t) => (
                                        <button key={t.key} id={`mi-it-${t.key}`} type="button" role="tab" aria-selected={cur.key === t.key} className={`mi-it ${cur.key === t.key ? 'on' : ''}`} onClick={() => pick(t.key)}>
                                            <span className={`mi-ib k-${t.kind}`}>{KIND_ICON[t.kind]}</span>
                                            <span className="mi-it-t"><b>{t.title}</b><small>{t.sub || '—'}</small></span>
                                            {t.tag && <span className="mi-tag">{t.tag}</span>}
                                        </button>
                                    ))}
                                </div>
                            ))}
                            {reading && <Skel n={5} />}
                            {!reading && shown.length === 0 && <p className="mi-none">No track matches “{q}”.</p>}
                        </div>
                    </aside>

                    <section className="mi-main" ref={mainRef} aria-live="polite">
                        <div className="mi-mh">
                            <button type="button" className="mi-back" onClick={() => setView('list')}>{I.back}<span>All tracks</span><em>{tracks.length}</em></button>
                            <div className="mi-mt">
                                <span className={`mi-ib big k-${cur.kind}`}>{KIND_ICON[cur.kind]}</span>
                                <div className="mi-mtt">
                                    <small>{cur.kick}</small>
                                    <b>{cur.head || (cur.kind === 'gen' ? file.name : cur.title)}</b>
                                </div>
                            </div>
                            {cur.rows.length > 0 && <button type="button" className="mi-btn ghost" onClick={() => copy(cur.report, report(cur.report, cur.rows))}>{I.copy}<span>Copy all</span></button>}
                        </div>
                        {cur.chips && cur.chips.length > 0 && <div className="mi-chips">{cur.chips.map((c, i) => <em key={`${c}-${i}`} className={/Dolby|HDR|HLG/i.test(c) ? 'h' : /^(4K|8K|1080p|1440p)$/.test(c) ? 'q' : ''}>{c}</em>)}</div>}

                        {cur.kind === 'chap' ? (
                            <ul className="mi-chap">
                                {m.chap.map((c, i) => (
                                    <li key={`c${i}`}><button type="button" onClick={() => copy('Chapter', `${clock(c.t)} ${c.title || ''}`.trim())} title="Click to copy"><span className="n">{i + 1}</span><b>{c.title || `Chapter ${i + 1}`}</b><time>{clock(c.t)}</time></button></li>
                                ))}
                            </ul>
                        ) : cur.kind === 'extra' ? (
                            <div className="mi-ex">
                                {[['Quality versions', xv, (e) => [e.meta && e.meta.vc, e.meta && e.meta.size ? sizeText(e.meta.size) : ''].filter(Boolean).join(' · ')],
                                    ['Audio files', xa, (e) => [e.meta && e.meta.ac, e.meta && chShort(e.meta.ch), e.meta && e.meta.br ? rateText(e.meta.br) : ''].filter(Boolean).join(' · ')],
                                    ['Subtitle files', xs, (e) => (e.meta && e.meta.fmt) || '']].filter((x) => x[1].length).map(([t, list, f]) => (
                                    <div key={t} className="mi-exg">
                                        <h5>{t}</h5>
                                        {list.map((e, i) => <div key={`${t}${i}`} className="mi-exr"><b>{e.label}</b><small>{f(e) || 'Extra file'}</small></div>)}
                                    </div>
                                ))}
                            </div>
                        ) : cur.rows.length ? (
                            <dl className="mi-kv">
                                {cur.rows.map((r, i) => (r.h
                                    ? <h5 key={`h${i}`}>{r.h}</h5>
                                    : (
                                        <button key={`${r.k}${i}`} type="button" className="mi-r" onClick={() => copy(r.k, r.note ? `${r.v} (${r.note})` : r.v)} title="Click to copy">
                                            <dt>{r.k}</dt>
                                            <dd className={r.chip ? 'chip' : ''}>{r.v}{r.note ? <small>{r.note}</small> : null}</dd>
                                            <span className="cp">{I.copy}</span>
                                        </button>
                                    )))}
                            </dl>
                        ) : reading ? <Skel n={9} /> : <p className="mi-none">Nothing more is known about this track.</p>}

                        {cur.kind === 'gen' && !reading && m.src !== 'mi' && (
                            <p className="mi-note">{m.src === 'name' ? 'The file could not be read right now, so only what is in the file name is shown. Try again in a minute.' : 'More detail (HDR, bit depth, every track) shows when the fast download server is up to date.'}</p>
                        )}
                    </section>
                </div>
                <div className={`mi-toast ${flash ? 'on' : ''}`}>{flash ? <>{I.check}<span>{flash} copied</span></> : null}</div>
            </div>
        </div>
    );
}

const CSS = `
.mi { position: relative; width: min(1040px, 100%); height: min(88vh, 760px); display: flex; flex-direction: column; border-radius: 20px; overflow: hidden; background: linear-gradient(180deg, rgba(var(--s-c1, 18,19,24), .99), rgba(var(--s-c2, 8,9,12), 1)); border: 1px solid var(--line, rgba(255,255,255,.08)); border-top-color: rgba(var(--ac-rgb), .55); box-shadow: 0 34px 90px rgba(0,0,0,.78), inset 0 1px 0 rgba(255,255,255,.04); animation: dl-pop .28s cubic-bezier(.2,.9,.3,1) both; text-align: left; font-family: Inter, system-ui, -apple-system, 'Segoe UI', sans-serif; }
.mi * { box-sizing: border-box; }
.mi button { font-family: inherit; -webkit-tap-highlight-color: transparent; }
.mi-top { flex-shrink: 0; display: flex; align-items: center; gap: 11px; padding: 13px 14px 13px 16px; border-bottom: 1px solid var(--line, rgba(255,255,255,.08)); background: radial-gradient(ellipse at 6% 0%, rgba(var(--ac-rgb), .13), transparent 60%); }
.mi-ic { width: 38px; height: 38px; flex-shrink: 0; border-radius: 11px; display: flex; align-items: center; justify-content: center; color: var(--ac-tint, #ffc2c4); background: rgba(var(--ac-rgb), .14); border: 1px solid rgba(var(--ac-rgb), .35); }
.mi-tt { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px; }
.mi-tt b { font-size: 15px; font-weight: 700; color: #fff; }
.mi-tt small { font-size: 11.5px; color: #8e9bb0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mi-hchips { display: flex; gap: 5px; flex-shrink: 0; }
.mi-hchips em, .mi-chips em { font-style: normal; font-size: 10.5px; font-weight: 700; letter-spacing: .02em; padding: 3px 9px; border-radius: 999px; color: #c3cbda; background: rgba(255,255,255,.06); border: 1px solid var(--line, rgba(255,255,255,.08)); white-space: nowrap; }
.mi-hchips em.q, .mi-chips em.q { color: #86efac; background: rgba(34,197,94,.1); border-color: rgba(34,197,94,.32); }
.mi-hchips em.h, .mi-chips em.h { color: #f3d27a; background: rgba(217,178,76,.11); border-color: rgba(217,178,76,.38); }
.mi-btn { flex-shrink: 0; display: inline-flex; align-items: center; gap: 7px; height: 34px; padding: 0 13px; border-radius: 10px; font-size: 12px; font-weight: 650; cursor: pointer; color: #fff; border: 1px solid rgba(var(--ac-rgb), .6); background: linear-gradient(180deg, rgba(var(--ac-rgb), .5), rgba(var(--ac-rgb), .3)); transition: filter .2s, transform .15s; }
.mi-btn:hover { filter: brightness(1.18); } .mi-btn:active { transform: scale(.97); }
.mi-btn.ghost { color: #d6dce8; border-color: var(--line, rgba(255,255,255,.1)); background: rgba(255,255,255,.05); height: 30px; font-size: 11px; padding: 0 11px; }
.mi-btn.ghost:hover { background: rgba(255,255,255,.1); border-color: rgba(var(--ac-rgb), .5); filter: none; }
.mi-x { width: 34px; height: 34px; flex-shrink: 0; border-radius: 10px; display: flex; align-items: center; justify-content: center; cursor: pointer; color: #aab4c5; background: rgba(255,255,255,.05); border: 1px solid var(--line, rgba(255,255,255,.08)); }
.mi-x:hover { color: #fff; background: rgba(255,255,255,.1); }
.mi-body { flex: 1; min-height: 0; display: grid; grid-template-columns: 300px minmax(0, 1fr); }
.mi-side { min-height: 0; display: flex; flex-direction: column; border-right: 1px solid var(--line, rgba(255,255,255,.08)); background: rgba(0,0,0,.18); }
.mi-sh { flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px 14px 8px; font-size: 10px; font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: #7d889c; }
.mi-st { display: inline-flex; align-items: center; gap: 5px; font-size: 9.5px; font-weight: 700; letter-spacing: .03em; text-transform: none; color: #8e9bb0; }
.mi-st i { width: 6px; height: 6px; border-radius: 50%; background: #67748a; }
.mi-st.ok { color: #86efac; } .mi-st.ok i { background: #22c55e; }
.mi-st.wait i { background: var(--ac-hi, #ff8a8f); animation: mi-b 1s ease-in-out infinite; }
@keyframes mi-b { 50% { opacity: .25; } }
.mi-find { flex-shrink: 0; display: flex; align-items: center; gap: 7px; margin: 0 10px 6px; padding: 0 10px; height: 34px; border-radius: 10px; color: #7d889c; background: rgba(255,255,255,.045); border: 1px solid var(--line, rgba(255,255,255,.08)); }
.mi-find:focus-within { border-color: rgba(var(--ac-rgb), .6); }
.mi-find input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: none; color: #fff; font: inherit; font-size: 12px; }
.mi-list { flex: 1; min-height: 0; overflow-y: auto; padding: 0 8px 12px; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.16) transparent; }
.mi-grp h4 { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; justify-content: space-between; margin: 0; padding: 12px 8px 6px; font-size: 9.5px; font-weight: 800; letter-spacing: .15em; text-transform: uppercase; color: #7d889c; background: linear-gradient(180deg, rgb(var(--s-c1, 18,19,24)) 70%, transparent); }
.mi-grp h4 em { font-style: normal; font-size: 9.5px; letter-spacing: 0; padding: 1px 7px; border-radius: 999px; background: rgba(255,255,255,.07); color: #aab4c5; }
.mi-it { width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 9px; margin-bottom: 2px; border-radius: 12px; border: 1px solid transparent; background: none; color: inherit; cursor: pointer; text-align: left; transition: background .15s, border-color .15s; }
.mi-it:hover { background: rgba(255,255,255,.05); }
.mi-it:focus-visible { outline: 2px solid rgba(var(--ac-rgb), .7); outline-offset: -2px; }
.mi-it.on { background: rgba(var(--ac-rgb), .14); border-color: rgba(var(--ac-rgb), .42); box-shadow: inset 3px 0 0 var(--ac); }
.mi-ib { width: 32px; height: 32px; flex-shrink: 0; border-radius: 10px; display: flex; align-items: center; justify-content: center; color: #c3cbda; background: rgba(255,255,255,.06); border: 1px solid var(--line, rgba(255,255,255,.08)); }
.mi-ib.big { width: 42px; height: 42px; border-radius: 12px; } .mi-ib.big svg { width: 19px; height: 19px; }
.mi-ib.k-video { color: #ff9aa0; background: rgba(var(--ac-rgb), .14); border-color: rgba(var(--ac-rgb), .3); }
.mi-ib.k-audio { color: #7dd3fc; background: rgba(56,189,248,.1); border-color: rgba(56,189,248,.25); }
.mi-ib.k-sub { color: #f3d27a; background: rgba(217,178,76,.1); border-color: rgba(217,178,76,.28); }
.mi-ib.k-chap { color: #86efac; background: rgba(34,197,94,.1); border-color: rgba(34,197,94,.25); }
.mi-it-t { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.mi-it-t b { font-size: 12.5px; font-weight: 650; color: #f1f3f8; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mi-it-t small { font-size: 10.5px; color: #8e9bb0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mi-tag { flex-shrink: 0; font-size: 9.5px; font-weight: 800; letter-spacing: .05em; padding: 3px 7px; border-radius: 7px; color: #c3cbda; background: rgba(255,255,255,.07); }
.mi-it.on .mi-tag { color: #fff; background: rgba(var(--ac-rgb), .38); }
.mi-none { margin: 14px 10px; font-size: 12px; color: #8e9bb0; }
.mi-main { min-width: 0; min-height: 0; overflow-y: auto; padding: 16px 18px 22px; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.16) transparent; }
.mi-mh { display: flex; align-items: center; gap: 12px; }
.mi-mt { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; }
.mi-mtt { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.mi-mtt small { font-size: 10px; font-weight: 800; letter-spacing: .16em; color: var(--ac-tint, #ffc2c4); }
.mi-mtt b { font-size: 16px; font-weight: 700; color: #fff; line-height: 1.3; overflow-wrap: anywhere; }
.mi-back { display: none; align-items: center; gap: 6px; height: 32px; padding: 0 11px 0 8px; border-radius: 10px; font-size: 12px; font-weight: 650; color: #d6dce8; cursor: pointer; background: rgba(255,255,255,.06); border: 1px solid var(--line, rgba(255,255,255,.1)); }
.mi-back em { font-style: normal; font-size: 10px; padding: 1px 6px; border-radius: 999px; background: rgba(255,255,255,.1); }
.mi-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0 2px; }
.mi-kv { margin: 6px 0 0; display: flex; flex-direction: column; }
.mi-kv h5 { margin: 16px 0 4px; padding: 0 10px; display: flex; align-items: center; gap: 8px; font-size: 10px; font-weight: 800; letter-spacing: .15em; text-transform: uppercase; color: #7d889c; }
.mi-kv h5::after { content: ''; flex: 1; height: 1px; background: var(--line, rgba(255,255,255,.08)); }
.mi-r { position: relative; display: grid; grid-template-columns: minmax(120px, 34%) minmax(0, 1fr); gap: 14px; align-items: start; width: 100%; padding: 7px 34px 7px 10px; border: 0; border-radius: 9px; background: none; color: inherit; text-align: left; cursor: pointer; transition: background .12s; }
.mi-r:nth-of-type(even) { background: rgba(255,255,255,.018); }
.mi-r:hover { background: rgba(var(--ac-rgb), .09); }
.mi-r dt { font-size: 12px; color: #8793a8; line-height: 1.5; }
.mi-r dd { margin: 0; font-size: 12.5px; font-weight: 550; color: #f1f3f8; line-height: 1.5; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.mi-r dd small { margin-left: 8px; font-size: 10.5px; font-weight: 500; color: #7d889c; }
.mi-r dd.chip { color: #f3d27a; }
.mi-r .cp { position: absolute; right: 10px; top: 9px; color: #8e9bb0; opacity: 0; transition: opacity .12s; }
.mi-r:hover .cp { opacity: 1; }
.mi-chap, .mi-ex { list-style: none; margin: 12px 0 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.mi-chap button { width: 100%; display: flex; align-items: center; gap: 12px; padding: 9px 11px; border-radius: 11px; border: 1px solid var(--line, rgba(255,255,255,.08)); background: rgba(255,255,255,.03); color: inherit; cursor: pointer; text-align: left; }
.mi-chap button:hover { border-color: rgba(var(--ac-rgb), .45); background: rgba(var(--ac-rgb), .07); }
.mi-chap .n { width: 26px; height: 26px; flex-shrink: 0; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; color: var(--ac-tint, #ffc2c4); background: rgba(var(--ac-rgb), .14); }
.mi-chap b { flex: 1; min-width: 0; font-size: 13px; font-weight: 600; color: #f1f3f8; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mi-chap time { font-size: 12px; font-weight: 700; color: var(--ac-tint, #ffc2c4); font-variant-numeric: tabular-nums; }
.mi-ex { gap: 14px; }
.mi-exg h5 { margin: 0 0 6px; font-size: 10px; font-weight: 800; letter-spacing: .15em; text-transform: uppercase; color: #7d889c; }
.mi-exr { display: flex; flex-direction: column; gap: 2px; padding: 9px 11px; margin-bottom: 4px; border-radius: 11px; border: 1px solid var(--line, rgba(255,255,255,.08)); background: rgba(255,255,255,.03); }
.mi-exr b { font-size: 13px; color: #f1f3f8; } .mi-exr small { font-size: 11px; color: #8e9bb0; }
.mi-note { margin: 18px 4px 0; font-size: 11.5px; line-height: 1.55; color: #8e9bb0; }
.mi-sk { display: flex; flex-direction: column; gap: 9px; padding: 10px 6px; }
.mi-sk i { display: block; height: 14px; border-radius: 7px; background: linear-gradient(90deg, rgba(255,255,255,.04), rgba(255,255,255,.1), rgba(255,255,255,.04)); background-size: 200% 100%; animation: dl-sh 1.2s linear infinite; }
.mi-toast { position: absolute; left: 50%; bottom: 14px; transform: translate(-50%, 10px); display: flex; align-items: center; gap: 7px; padding: 8px 14px; border-radius: 999px; font-size: 12px; font-weight: 650; color: #fff; background: rgba(22,163,74,.92); box-shadow: 0 8px 24px rgba(0,0,0,.5); opacity: 0; pointer-events: none; transition: opacity .2s, transform .2s; }
.mi-toast.on { opacity: 1; transform: translate(-50%, 0); }
@media (max-width: 920px) { .mi-hchips { display: none; } }
@media (max-width: 760px) {
  .mi { height: min(94dvh, 100%); border-radius: 18px; }
  .mi-top { padding: 11px 10px 11px 12px; gap: 9px; }
  .mi-ic { width: 34px; height: 34px; }
  .mi-btn span { display: none; } .mi-btn { width: 34px; padding: 0; justify-content: center; }
  .mi-btn.ghost span { display: inline; } .mi-btn.ghost { width: auto; padding: 0 10px; }
  .mi-body { grid-template-columns: 1fr; }
  .mi[data-view="detail"] .mi-side { display: none; } .mi[data-view="list"] .mi-main { display: none; }
  .mi-side { border-right: 0; background: none; }
  .mi-main { padding: 12px 12px 20px; }
  .mi-mh { flex-wrap: wrap; row-gap: 10px; } .mi-back { display: inline-flex; } .mi-mt { flex-basis: 100%; order: 3; } .mi-mh .mi-btn.ghost { margin-left: auto; }
  .mi-mtt b { font-size: 14.5px; }
  .mi-r { grid-template-columns: 1fr; gap: 1px; padding: 8px 30px 8px 10px; }
  .mi-r dt { font-size: 10.5px; letter-spacing: .02em; }
  .mi-r .cp { opacity: .5; top: 11px; }
}
@media (prefers-reduced-motion: reduce) { .mi, .mi-sk i, .mi-st.wait i { animation: none; } }
`;
