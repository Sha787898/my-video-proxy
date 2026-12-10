'use client';

import { useEffect, useState } from 'react';
import DirectPlayer from './DirectPlayer';
import ProPlayer from './ProPlayer';

// One address, two engines:
//   lite = our own light <video> player (instant start, plain MP4 / WebM)
//   pro  = the Movi engine (MKV, HEVC, DDP 5.1 / DTS audio, chapters, every embedded audio track and subtitle)
// Pick: ?e=pro|lite in the address, else what the viewer chose for this file ("ms_engine_<id>"), else automatic:
// from the file name, and (for the ones the name does not give away) from the file itself: several audio tracks, or DTS / DD / TrueHD audio.
const NEEDS_PRO_AUDIO = /DTS|E-?AC-?3|\bAC-?3\b|TRUE-?HD|MLP|ALAC/i;
function fileNeedsPro(m) {
    if (!m || typeof m !== 'object') return false;
    const audios = Array.isArray(m.audios) ? m.audios : [];
    if (audios.length > 1) return true;
    if (audios.some((a) => a && NEEDS_PRO_AUDIO.test(String(a.ac || '')))) return true;
    if (NEEDS_PRO_AUDIO.test(String(m.ac || ''))) return true;
    return false;
}

export default function DirectEngine(props) {
    const { id, mode, auto, base } = props;
    const [eng, setEng] = useState('');
    useEffect(() => {
        let done = false; let tm = null; const ac = typeof AbortController === 'function' ? new AbortController() : null;
        const pick = (v) => { if (done) return; done = true; clearTimeout(tm); setEng(v); };
        if (mode === 'hls') { pick('lite'); return () => { done = true; }; }
        let e = '';
        try { e = new URLSearchParams(window.location.search).get('e') || localStorage.getItem(`ms_engine_${id}`) || ''; } catch (x) { /* storage blocked */ }
        let failed = false; try { failed = sessionStorage.getItem('ms_pro_fail') === '1'; } catch (x) { /* ignore */ }
        if (e === 'pro' || e === 'lite') { pick(e); return () => { done = true; }; }
        if (auto === 'pro') { pick(failed ? 'lite' : 'pro'); return () => { done = true; }; } // the Pro files failed once in this visit: go straight to the normal player
        if (failed || !base) { pick('lite'); return () => { done = true; }; }
        // the name looks plain: ask the file itself (answer is cached, the Pro player reuses it); never wait longer than 1.8 s
        tm = setTimeout(() => { if (ac) ac.abort(); pick('lite'); }, 1800);
        fetch(`${base}/meta/${encodeURIComponent(id)}`, ac ? { signal: ac.signal } : undefined)
            .then((r) => (r.ok ? r.json() : null))
            .then((j) => pick(j && j.ok && fileNeedsPro(j.meta) ? 'pro' : 'lite'))
            .catch(() => pick('lite'));
        return () => { done = true; clearTimeout(tm); if (ac) ac.abort(); };
    }, [id, mode, auto, base]);
    if (!eng) return <div style={{ position: 'fixed', inset: 0, background: '#000' }} />;
    return eng === 'pro' ? <ProPlayer {...props} /> : <DirectPlayer {...props} />;
}
