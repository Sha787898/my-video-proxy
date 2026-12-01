'use client';

import { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import { fmtBytes } from '../utils/turboDownload';
import { parseTrackName, langName, kindOfName, stripExt, isFolderLink } from '../utils/trackNames';

// Owner tool on the download page: "Audio, subtitles & quality".
// Paste the Google Drive link(s) of your audio / quality / subtitle files. The Worker reads the beginning of each file
// (POST /probe) and fills in everything itself: name, resolution, codec, language, size, Mbps. Nothing is typed by hand.
// To choose your own name write it in front of the link:   Hindi dub | https://drive.google.com/...
const DL_BASE = (process.env.NEXT_PUBLIC_DL_BASE || process.env.NEXT_PUBLIC_DL_WORKER || '').replace(/\/+$/, '');
const TRK_KEY = (id) => `tracks:${id}`;

let _sb = null;
const sb = () => { if (!_sb) _sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY); return _sb; };

const nameOf = (r) => String(r.name || '');
function autoLabel(kind, r) {
  const m = r.meta || {}; const pn = parseTrackName(nameOf(r));
  if (kind === 'video') return m.q || (m.h ? `${m.h}p` : (/(\d{3,4})p/i.exec(nameOf(r)) || [])[1] ? `${/(\d{3,4})p/i.exec(nameOf(r))[1]}p` : 'Quality');
  // the language: from the file name first (it also knows Forced / SDH), then from the file's own metadata
  const l = langName(m.lang);
  if (pn.label && (!l || pn.langName === l)) return pn.label;
  if (l) return l + (pn.tag ? ` (${pn.tag})` : '');
  if (kind === 'audio') return (m.title || '').slice(0, 30) || 'Audio';
  return stripExt(nameOf(r)).slice(0, 30) || 'Subtitles';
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

async function listFolder(token, src) {
  if (!DL_BASE) throw new Error('NEXT_PUBLIC_DL_BASE (the fast Worker address) is not set');
  let r;
  try { r = await fetch(`${DL_BASE}/folder`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ src }) }); }
  catch (e) { throw new Error('Could not reach the fast Worker. Deploy the new fast-download-worker.js first.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.error || `The Worker answered ${r.status}`);
  return j.files || [];
}
// run async jobs a few at a time
async function pool(items, size, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } }));
}

const X = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>;
const KIND_LABEL = { video: 'Quality versions', audio: 'Audio tracks', subs: 'Subtitles' };

export default function TracksModal({ id, onClose }) {
    const [phase, setPhase] = useState('loading'); // loading | ready | saving | error
    const [lists, setLists] = useState({ video: [], audio: [], subs: [] });
    const [kind, setKind] = useState('auto');
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [prog, setProg] = useState('');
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
        const lines = text.split(/\n+/).map((x) => x.trim()).filter(Boolean).slice(0, 40);
        if (!lines.length) { setMsg(['Paste one or more Google Drive links (a folder link works too).']); return; }
        setBusy(true); setProg('Starting...');
        const { data } = await sb().auth.getSession();
        const token = data && data.session && data.session.access_token;
        if (!token) { setBusy(false); setProg(''); setMsg(['Please log in to your dashboard again.']); return; }
        const next = { video: [...lists.video], audio: [...lists.audio], subs: [...lists.subs] };
        const failed = []; const errs = []; const fresh = { video: [], audio: [], subs: [] }; let skipped = 0;
        // 1) turn every line into jobs: a file link is one job, a folder link becomes one job per file inside it
        const jobs = [];
        for (const line of lines) {
            let name = ''; let link = line;
            const bar = line.indexOf('|');
            if (bar > 0 && !/^https?:/i.test(line.slice(0, bar).trim())) { name = line.slice(0, bar).trim(); link = line.slice(bar + 1).trim(); }
            if (isFolderLink(link)) {
                try {
                    setProg('Reading the folder...');
                    const files = await listFolder(token, link);
                    let used = 0;
                    for (const f of files.slice(0, 150)) { const k = kindOfName(f.name); if (!k) { skipped++; continue; } jobs.push({ src: `drive:${f.id}`, name: '', file: f.name, size: f.size, hint: k, line: link }); used++; }
                    if (!used) errs.push('The folder has no audio, video or subtitle files.');
                } catch (e) { failed.push(line); errs.push(`Folder: ${e.message}`); }
                continue;
            }
            const src = normSrc(link);
            if (!src) { failed.push(line); errs.push(`"${line.slice(0, 40)}" is not a link`); continue; }
            jobs.push({ src, name, file: '', size: 0, hint: '', line });
        }
        // 2) read them (3 at a time). Subtitle files need no reading: their name already says what they are.
        const seen = new Set([...next.video, ...next.audio, ...next.subs].map((t) => t.src));
        const todo = jobs.filter((j) => { if (seen.has(j.src)) { errs.push('Already added: ' + (j.name || j.file || j.src.slice(0, 40))); return false; } seen.add(j.src); return true; });
        let done = 0;
        await pool(todo, 3, async (j) => {
            try {
                let r;
                if (j.hint === 'subs') {
                    const pn = parseTrackName(j.file);
                    r = { name: j.file, meta: { kind: 'sub', fmt: (/\.([a-z0-9]{2,4})$/i.exec(j.file) || [])[1].toUpperCase(), lang: pn.lang || undefined, size: j.size || undefined } };
                } else r = await probe(token, j.src);
                const m = r.meta || {};
                const k = kind !== 'auto' ? kind : m.kind === 'video' ? 'video' : m.kind === 'audio' ? 'audio' : m.kind === 'sub' ? 'subs' : '';
                if (!k) { failed.push(j.line); errs.push(`${r.name || j.src.slice(0, 40)}: could not tell what this file is. Pick a type above, or write "Name | link".`); return; }
                const pn = parseTrackName(r.name || j.file);
                fresh[k].push({ label: j.name || autoLabel(k, r), lang: String(m.lang || pn.lang || '').slice(0, 12), src: j.src, meta: m, _n: pn.n });
            } catch (e) { if (j.line && !j.file) failed.push(j.line); errs.push(`${(j.file || j.src).slice(0, 44)}: ${e.message}`); }
            done++; setProg(`Reading files ${done} / ${todo.length}`);
        });
        // 3) put them in order: by the number in the file name (sub_1, sub_2 ...), qualities from the biggest picture down
        let added = 0;
        fresh.subs.sort((x, y) => (x._n || 999) - (y._n || 999)); fresh.audio.sort((x, y) => (x._n || 999) - (y._n || 999));
        fresh.video.sort((x, y) => ((y.meta && y.meta.h) || 0) - ((x.meta && x.meta.h) || 0));
        for (const k of ['video', 'audio', 'subs']) for (const t of fresh[k]) { delete t._n; t.label = uniq(t.label, next[k]); next[k].push(t); added++; }
        setLists(next); setText([...new Set(failed)].join('\n')); setMsg(errs.slice(0, 12)); setBusy(false); setProg('');
        if (added) setOk(`${added} added${skipped ? ` (${skipped} other files in the folder skipped)` : ''}. Press "Save tracks" to publish.`);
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
                    <div className="dl-meta-t"><b>Audio, subtitles &amp; quality</b><small>Paste a file or folder link, the details are detected for you</small></div>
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
                                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder={'Paste Drive links, one per line: a file, or a whole FOLDER link.\nQuality, audio and subtitle files are recognised by themselves, e.g. Hindi_sub_3-Forced.hin.srt = Hindi (Forced).\nYour own name:  Hindi dub | https://drive.google.com/...'} aria-label="Google Drive links" spellCheck={false} />
                                <button type="button" className="dl-tr-add" onClick={addLinks} disabled={busy}>{busy ? (prog || 'Reading the files...') : '+ Detect & add'}</button>
                            </div>
                            <p className="dl-tr-e">Share the file or folder with <b>Anyone with the link</b> (or with the Google account of Server B; a folder link needs Server B). Upload the whole <b>ms-track-tool</b> output folder and paste its link: audio (.m4a), quality (.mp4) and subtitles (.srt) are all recognised.</p>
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
