'use client';

import { useEffect, useRef, useState } from 'react';

// ===== Pro engine =====
// Plays what a normal <video> cannot: MKV, HEVC / AV1, DDP 5.1 (E-AC3), DTS, TrueHD, embedded chapters, every embedded audio track
// and subtitle. It uses the open-source Movi player (Apache-2.0, https://github.com/mrujjwalg/movi-player): FFmpeg compiled to WASM
// + WebCodecs, no server transcoding. The engine files are loaded on demand from a CDN; to host them yourself copy
// dist/element.slim.js and dist/movi.wasm of the npm package "movi-player" to /public/player/movi and set NEXT_PUBLIC_MOVI_BASE=/player/movi.
const MOVI = (process.env.NEXT_PUBLIC_MOVI_BASE || 'https://cdn.jsdelivr.net/npm/movi-player@0.4.1/dist').replace(/\/+$/, '');
const importModule = new Function('u', 'return import(u)'); // a plain dynamic import: the bundler must not try to bundle the CDN file
const ACCENT = '#ef4444 #ff8a8f';

const CSS = `
.pp { position:fixed; inset:0; background:#000; overflow:hidden; --movi-radius:14px; }
.pp movi-player { position:absolute; inset:0; display:block; width:100%; height:100%; }
.pp-load { position:absolute; inset:0; z-index:5; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:18px; color:#e5e7eb; font:600 13px system-ui,sans-serif; background:radial-gradient(900px 500px at 50% 35%, rgba(239,68,68,.16), transparent 65%), #05070d; transition:opacity .45s ease, visibility .45s; }
.pp-load.out { opacity:0; visibility:hidden; pointer-events:none; }
.pp-orb { position:relative; width:74px; height:74px; perspective:300px; }
.pp-orb i { position:absolute; inset:0; border-radius:50%; border:2px solid transparent; border-top-color:#ef4444; border-right-color:rgba(239,68,68,.35); animation:ppSpin 1.1s linear infinite; }
.pp-orb i:nth-child(2) { inset:9px; border-top-color:#ff8a8f; border-right-color:rgba(255,138,143,.3); animation-duration:1.6s; animation-direction:reverse; }
.pp-orb i:nth-child(3) { inset:20px; border-top-color:#fff; border-right-color:rgba(255,255,255,.25); animation-duration:2.2s; }
.pp-orb b { position:absolute; left:50%; top:50%; width:10px; height:10px; margin:-5px 0 0 -5px; border-radius:50%; background:#ef4444; box-shadow:0 0 22px 6px rgba(239,68,68,.65); animation:ppPulse 1.4s ease-in-out infinite; }
@keyframes ppSpin { to { transform:rotateZ(360deg); } }
@keyframes ppPulse { 50% { transform:scale(1.5); opacity:.7; } }
.pp-t { text-align:center; line-height:1.5; } .pp-t small { display:block; color:#94a3b8; font-weight:500; font-size:12px; }
.pp-bar { width:180px; height:3px; border-radius:3px; background:rgba(255,255,255,.1); overflow:hidden; } .pp-bar i { display:block; width:40%; height:100%; border-radius:3px; background:linear-gradient(90deg,transparent,#ef4444,#ff8a8f,transparent); animation:ppBar 1.3s ease-in-out infinite; }
@keyframes ppBar { from { transform:translateX(-120%); } to { transform:translateX(320%); } }
.pp-btn { margin-top:2px; height:38px; padding:0 18px; border:0; border-radius:999px; background:rgba(255,255,255,.12); color:#fff; font:700 13px system-ui,sans-serif; cursor:pointer; transition:transform .18s, background .18s, box-shadow .18s; }
.pp-btn:hover { background:rgba(239,68,68,.85); transform:translateY(-2px) scale(1.03); box-shadow:0 8px 24px rgba(239,68,68,.35); }
@media (prefers-reduced-motion: reduce) { .pp-orb i, .pp-orb b, .pp-bar i { animation-duration:6s; } }
`;

export default function ProPlayer({ id, name, base, vlc = true }) {
    const host = useRef(null);
    const [stage, setStage] = useState('engine'); // engine | file | ready | slow | error
    const [msg, setMsg] = useState('');

    useEffect(() => {
        let dead = false; let el = null; let slow = null;
        const toLite = () => { try { const u = new URL(location.href); u.searchParams.set('e', 'lite'); location.replace(u.toString()); } catch (e) { /* ignore */ } };
        (async () => {
            try {
                const tracksP = fetch(`${base}/tracks/${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
                await importModule(`${MOVI}/element.slim.js`);
                await customElements.whenDefined('movi-player');
                const tr = (await tracksP) || {};
                if (dead) return;
                setStage('file');
                const url = `${base}/p/${encodeURIComponent(id)}/${encodeURIComponent(name || 'video.mkv')}`;
                el = document.createElement('movi-player');
                const set = (k, v) => el.setAttribute(k, v === true ? '' : String(v));
                set('controls', true); set('theme', 'dark'); set('themecolor', ACCENT);
                set('wasmurl', `${MOVI}/movi.wasm`); set('crossorigin', 'anonymous');
                set('preload', 'auto'); set('buffersize', 48);
                set('resume', true); set('resumekey', id);
                set('persist', 'volume speed audiolang subtitlelang ambient');
                set('title', String(name || '').replace(/\.[a-z0-9]{2,4}$/i, '')); set('showtitle', true);
                set('fastseek', true); set('doubletap', true); set('playsinline', true); set('fallback', 'native');
                const kids = [];
                const mk = (tag, attrs) => { const n = document.createElement(tag); Object.keys(attrs).forEach((k) => { if (attrs[k] !== undefined && attrs[k] !== '') n.setAttribute(k, attrs[k] === true ? '' : attrs[k]); }); kids.push(n); };
                const extraQ = Array.isArray(tr.video) ? tr.video : [];
                if (extraQ.length) { // quality ladder: the original file + the extra versions the owner added
                    mk('source', { src: url, 'data-height': 2160, 'data-label': 'Original', default: true });
                    extraQ.forEach((q) => mk('source', { src: q.url, 'data-height': (q.meta && q.meta.h) || parseInt(q.label, 10) || 720, 'data-label': q.label }));
                } else set('src', url);
                (Array.isArray(tr.audio) ? tr.audio : []).forEach((a) => mk('source', { src: a.url, kind: 'audio', type: 'audio/mp4', srclang: a.lang || '', label: a.label }));
                (Array.isArray(tr.subs) ? tr.subs : []).forEach((s) => mk('track', { kind: 'subtitles', src: s.url, srclang: s.lang || '', label: s.label }));
                kids.forEach((k) => el.appendChild(k));

                const ready = () => { if (!dead) { setStage('ready'); clearTimeout(slow); } };
                ['loadedmetadata', 'canplay', 'playing'].forEach((ev) => el.addEventListener(ev, ready, { once: true }));
                el.addEventListener('errordisplay', (e) => { if (!dead) { setStage('ready'); setMsg((e.detail && e.detail.message) || ''); } });
                host.current.appendChild(el);
                slow = setTimeout(() => { if (!dead) setStage((s) => (s === 'ready' ? s : 'slow')); }, 14000);

            } catch (e) {
                if (dead) return;
                // the engine could not be loaded (CDN blocked / old browser): go back to the normal player by itself
                setStage('error'); setMsg('The Pro engine could not start.');
                setTimeout(toLite, 1500);
            }
        })();
        return () => { dead = true; clearTimeout(slow); try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e) { /* ignore */ } };
    }, [id, name, base, vlc]);

    const lite = () => { try { localStorage.setItem(`ms_engine_${id}`, 'lite'); const u = new URL(location.href); u.searchParams.set('e', 'lite'); location.replace(u.toString()); } catch (e) { /* ignore */ } };
    return (
        <div className="pp" ref={host}>
            <style>{CSS}</style>
            <div className={`pp-load ${stage === 'ready' ? 'out' : ''}`} role="status" aria-live="polite">
                <div className="pp-orb"><i /><i /><i /><b /></div>
                <div className="pp-t">
                    {stage === 'engine' && <>Starting the Pro player<small>Loading the decoder (only the first time)</small></>}
                    {stage === 'file' && <>Reading the video<small>DDP 5.1, chapters and every audio track are detected</small></>}
                    {stage === 'slow' && <>Still working...<small>Large file or slow connection</small></>}
                    {stage === 'error' && <>{msg}<small>Switching to the normal player</small></>}
                </div>
                {stage !== 'error' && <div className="pp-bar"><i /></div>}
                {(stage === 'slow' || stage === 'file') && <button type="button" className="pp-btn" onClick={lite}>Use the Lite player instead</button>}
            </div>
        </div>
    );
}
