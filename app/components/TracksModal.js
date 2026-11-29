'use client';

import { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import { fmtBytes } from '../utils/turboDownload';

// Owner tool on the download page: "Audio, subtitles & quality".
// Paste the Google Drive link(s) of your audio / quality / subtitle files. The Worker reads the beginning of each file
// (POST /probe) and fills in everything itself: name, resolution, codec, language, size, Mbps. Nothing is typed by hand.
// To choose your own name write it in front of the link:   Hindi dub | https://drive.google.com/...
const DL_BASE = (process.env.NEXT_PUBLIC_DL_BASE || process.env.NEXT_PUBLIC_DL_WORKER || '').replace(/\/+$/, '');
const TRK_KEY = (id) => `tracks:${id}`;

let _sb = null;
const sb = () => { if (!_sb) _sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY); return _sb; };

const LANG = { eng: 'English', hin: 'Hindi', ben: 'Bangla', urd: 'Urdu', tam: 'Tamil', tel: 'Telugu', mal: 'Malayalam', kan: 'Kannada', mar: 'Marathi', guj: 'Gujarati', pan: 'Punjabi', nep: 'Nepali', ara: 'Arabic', fas: 'Persian', per: 'Persian', tur: 'Turkish', heb: 'Hebrew', jpn: 'Japanese', kor: 'Korean', chi: 'Chinese', zho: 'Chinese', tha: 'Thai', vie: 'Vietnamese', ind: 'Indonesian', may: 'Malay', msa: 'Malay', fre: 'French', fra: 'French', ger: 'German', deu: 'German', spa: 'Spanish', por: 'Portuguese', ita: 'Italian', rus: 'Russian', ukr: 'Ukrainian', pol: 'Polish', dut: 'Dutch', nld: 'Dutch', swe: 'Swedish', gre: 'Greek', ell: 'Greek' };
const LANG2 = { en: 'eng', hi: 'hin', bn: 'ben', ur: 'urd', ta: 'tam', te: 'tel', ml: 'mal', kn: 'kan', mr: 'mar', gu: 'guj', pa: 'pan', ne: 'nep', ar: 'ara', fa: 'fas', tr: 'tur', he: 'heb', ja: 'jpn', ko: 'kor', zh: 'zho', th: 'tha', vi: 'vie', id: 'ind', ms: 'msa', fr: 'fra', de: 'deu', es: 'spa', pt: 'por', it: 'ita', ru: 'rus', uk: 'ukr', pl: 'pol', nl: 'nld', sv: 'swe', el: 'ell' };
const NAMES = Object.values(LANG).map((n) => n.toLowerCase());
const langName = (c) => { c = String(c || '').toLowerCase(); return LANG[c] || LANG[LANG2[c]] || ''; };
// language from the file name: the tool's own pattern (Movie.audio2.hin.m4a) or a full language word (Hindi, English ...)
function langInFile(n) {
  n = String(n || '');
  const m = /\.(?:audio|sub)\d+\.([a-z]{3})\./i.exec(n);
  if (m && langName(m[1])) return langName(m[1]);
  for (const t of n.split(/[^A-Za-z]+/)) { const l = t.toLowerCase(); if (l === 'bengali') return 'Bangla'; if (l.length > 3 && NAMES.includes(l)) return l[0].toUpperCase() + l.slice(1); }
  return '';
}
const stripExt = (n) => String(n || '').replace(/\.[a-z0-9]{1,5}$/i, '');
function autoLabel(kind, r) {
  const m = r.meta || {};
  if (kind === 'video') return m.q || (m.h ? `${m.h}p` : (/(\d{3,4})p/i.exec(r.name || '') || [])[1] ? `${/(\d{3,4})p/i.exec(r.name)[1]}p` : 'Quality');
  if (kind === 'audio') return langName(m.lang) || langInFile(r.name) || (m.title || '').slice(0, 30) || 'Audio';
  return langName(m.lang) || langInFile(r.name) || stripExt(r.name).slice(0, 30) || 'Subtitles';
}
// a link / file id -> what the Worker understands; '' when it is not a link
function normSrc(v) {
  v = String(v || '').trim();
  if (!v) return '';
  if (/drive\.google\.com|docs\.google\.com/i.test(v)) return v;
  if (/^drive:/i.test(v)) return v;
  if (/^[A-Za-z0-9_-]{25,}$/.test(v)) return `drive:${v}`;
  if (/^https:\/\//i.test(v)) return v;
  return '';
}
const rate = (br) => (!br ? '' : br >= 1e6 ? `${(br / 1e6).toFixed(br >= 1e7 ? 0 : 1)} Mbps` : `${Math.round(br / 1000)} kbps`);
const chan = (n) => (n === 1 ? 'Mono' : n === 2 ? 'Stereo' : n === 6 ? '5.1' : n === 8 ? '7.1' : n ? `${n}ch` : '');
function chipsOf(kind, t) {
  const m = t.meta || {};
  if (kind === 'video') return [[m.q || '', 'hi'], [m.vc || ''], [m.size ? fmtBytes(m.size) : ''], [rate(m.br)], [m.container || '']];
  if (kind === 'audio') return [[String(m.lang || t.lang || '').toUpperCase(), 'hi'], [m.ac || ''], [chan(m.ch)], [rate(m.br)], [m.size ? fmtBytes(m.size) : '']];
  return [[String(m.lang || t.lang || '').toUpperCase(), 'hi'], [m.fmt || '']];
}
const uniq = (label, list) => { let n = label, i = 2; while (list.some((t) => t.label === n)) n = `${label} ${i++}`; return n; };

async function probe(token, src) {
  if (!DL_BASE) throw new Error('NEXT_PUBLIC_DL_BASE (the fast Worker address) is not set');
  let r;
  try { r = await fetch(`${DL_BASE}/probe`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ src }) }); }
  catch (e) { throw new Error('Could not reach the fast Worker. Deploy the new fast-download-worker.js first.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.error || `The Worker answered ${r.status}`);
  return j;
}

const X = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>;
const KIND_LABEL = { video: 'Quality versions', audio: 'Audio tracks', subs: 'Subtitles' };

export default function TracksModal({ id, onClose }) {
    const [phase, setPhase] = useState('loading'); // loading | ready | saving | error
    const [lists, setLists] = useState({ video: [], audio: [], subs: [] });
    const [kind, setKind] = useState('auto');
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState([]);
    const [ok, setOk] = useState('');
    const uidRef = useRef('');
    useEffect(() => {
        const k = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', k);
        return () => window.removeEventListener('keydown', k);
    }, [onClose]);
    useEffect(() => {
        let dead = false;
        (async () => {
            try {
                const { data } = await sb().auth.getSession();
                const uid = data && data.session && data.session.user.id;
                if (!uid) { setPhase('error'); setMsg(['Please log in to your dashboard first.']); return; }
                uidRef.current = uid;
                const { data: row } = await sb().from('settings').select('value').eq('user_id', uid).eq('key', TRK_KEY(id)).maybeSingle();
                let j = null; try { j = row && row.value ? JSON.parse(row.value) : null; } catch (e) { j = null; }
                if (dead) return;
                const arr = (x) => (Array.isArray(x) ? x : []);
                setLists({ video: arr(j && j.video), audio: arr(j && j.audio), subs: arr(j && j.subs) });
                setPhase('ready');
            } catch (e) { if (!dead) { setPhase('error'); setMsg(['Could not load. Try again.']); } }
        })();
        return () => { dead = true; };
    }, [id]);

    const patch = (k, fn) => { setLists((l) => ({ ...l, [k]: fn(l[k]) })); setOk(''); };
    const rename = (k, i, label) => patch(k, (a) => a.map((t, n) => (n === i ? { ...t, label: label.slice(0, 40) } : t)));
    const del = (k, i) => patch(k, (a) => a.filter((_, n) => n !== i));
    const mv = (k, i, d) => patch(k, (a) => { const b = [...a]; const j = i + d; if (j < 0 || j >= b.length) return a; [b[i], b[j]] = [b[j], b[i]]; return b; });

    const addLinks = async () => {
        setMsg([]); setOk('');
        const lines = text.split(/\n+/).map((s) => s.trim()).filter(Boolean).slice(0, 12);
        if (!lines.length) { setMsg(['Paste one or more Google Drive links first.']); return; }
        setBusy(true);
        const { data } = await sb().auth.getSession();
        const token = data && data.session && data.session.access_token;
        if (!token) { setBusy(false); setMsg(['Please log in to your dashboard again.']); return; }
        const next = { video: [...lists.video], audio: [...lists.audio], subs: [...lists.subs] };
        const failed = []; const errs = []; let added = 0;
        for (const line of lines) {
            let name = ''; let link = line;
            const bar = line.indexOf('|');
            if (bar > 0) { name = line.slice(0, bar).trim(); link = line.slice(bar + 1).trim(); }
            const src = normSrc(link);
            if (!src) { failed.push(line); errs.push(`"${line.slice(0, 40)}" is not a link`); continue; }
            if ([...next.video, ...next.audio, ...next.subs].some((t) => t.src === src)) { errs.push('Already added: ' + (name || link.slice(0, 40))); continue; }
            try {
                const r = await probe(token, src);
                const m = r.meta || {};
                const k = kind !== 'auto' ? kind : m.kind === 'video' ? 'video' : m.kind === 'audio' ? 'audio' : m.kind === 'sub' ? 'subs' : '';
                if (!k) { failed.push(line); errs.push(`${r.name || link.slice(0, 40)}: could not tell what this file is. Pick a type above, or write "Name | link".`); continue; }
                const label = uniq(name || autoLabel(k, r), next[k]);
                next[k].push({ label, lang: String(m.lang || '').slice(0, 12), src, meta: m });
                added++;
            } catch (e) { failed.push(line); errs.push(`${link.slice(0, 44)}: ${e.message}`); }
        }
        setLists(next); setText(failed.join('\n')); setMsg(errs); setBusy(false);
        if (added) setOk(`${added} added. Press "Save tracks" to publish.`);
    };

    const save = async () => {
        setPhase('saving'); setMsg([]); setOk('');
        try {
            const value = JSON.stringify({ v: 1, audio: lists.audio, subs: lists.subs, video: lists.video });
            const { error } = await sb().from('settings').upsert({ user_id: uidRef.current, key: TRK_KEY(id), value }, { onConflict: 'user_id,key' });
            if (error) { setPhase('ready'); setMsg([error.message || 'Could not save.']); return; }
            setPhase('ready'); setOk('Saved. The player picks it up within a minute.');
        } catch (e) { setPhase('ready'); setMsg(['Could not save. Try again.']); }
    };

    const Row = ({ k, t, i, n }) => (
        <li className="dl-tr-row">
            <span className="dl-tr-n">
                <input className="dl-tr-name" value={t.label} onChange={(e) => rename(k, i, e.target.value)} aria-label="Name" maxLength={40} />
                <span className="dl-tr-chips">{chipsOf(k, t).filter((c) => c[0]).map((c, x) => <em key={x} className={c[1] || ''}>{c[0]}</em>)}</span>
            </span>
            <span className="dl-tr-a">
                <button type="button" onClick={() => mv(k, i, -1)} disabled={i === 0} aria-label="Move up">▲</button>
                <button type="button" onClick={() => mv(k, i, 1)} disabled={i === n - 1} aria-label="Move down">▼</button>
                <button type="button" className="x" onClick={() => del(k, i)} aria-label="Remove">{X}</button>
            </span>
        </li>
    );
    return (
        <div className="dl-back" onClick={onClose} role="dialog" aria-modal="true" aria-label="Audio, subtitles and quality">
            <div className="dl-meta dl-rep" onClick={(e) => e.stopPropagation()}>
                <div className="dl-meta-h">
                    <div className="dl-meta-t"><b>Audio, subtitles &amp; quality</b><small>Paste a link, the details are detected for you</small></div>
                    <button type="button" className="dl-meta-x" onClick={onClose} aria-label="Close">{X}</button>
                </div>
                <div className="dl-meta-b">
                    {phase === 'loading' && <div className="dl-rep-wait"><i className="dl-rep-spin" />Loading...</div>}
                    {phase === 'error' && <div className="dl-rep-note bad">{msg[0]}</div>}
                    {phase !== 'loading' && phase !== 'error' && (
                        <>
                            {['video', 'audio', 'subs'].map((k) => (
                                <div key={k}>
                                    <p className="dl-tr-h">{KIND_LABEL[k]} <small>({lists[k].length})</small></p>
                                    {lists[k].length ? <ul className="dl-tr-list">{lists[k].map((t, i) => <Row key={`${k}${i}${t.src}`} k={k} t={t} i={i} n={lists[k].length} />)}</ul> : <p className="dl-tr-e">{k === 'video' ? 'None. Only the original file plays.' : k === 'audio' ? "None. The video's own audio plays." : 'None yet.'}</p>}
                                </div>
                            ))}
                            <p className="dl-tr-h">Add from Google Drive links</p>
                            <div className="dl-tr-form">
                                <div className="dl-tr-seg" role="group" aria-label="Type">
                                    {[['auto', 'Auto'], ['audio', 'Audio'], ['video', 'Quality'], ['subs', 'Subtitle']].map(([k, l]) => <button key={k} type="button" className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}
                                </div>
                                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder={'One link per line. Quality, audio and subtitle files are recognised by themselves.\nOptional own name:  Hindi dub | https://drive.google.com/file/d/...'} aria-label="Google Drive links" spellCheck={false} />
                                <button type="button" className="dl-tr-add" onClick={addLinks} disabled={busy}>{busy ? 'Reading the files...' : '+ Detect & add'}</button>
                            </div>
                            <p className="dl-tr-e">Share each Drive file with <b>Anyone with the link</b> (or with the Google account of Server B). Make the files with <b>ms-track-tool</b>: audio as .m4a, quality as .mp4 (H.264), subtitles as .srt.</p>
                            {msg.map((m, i) => <div key={i} className="dl-rep-note bad">{m}</div>)}
                            {ok && <div className="dl-rep-note ok"><span>{ok}</span></div>}
                        </>
                    )}
                </div>
                <div className="dl-meta-f">
                    <button type="button" onClick={onClose}>Close</button>
                    <button type="button" className="dl-rep-go" onClick={save} disabled={phase !== 'ready' || busy}>{phase === 'saving' ? 'Saving...' : 'Save tracks'}</button>
                </div>
            </div>
        </div>
    );
}
