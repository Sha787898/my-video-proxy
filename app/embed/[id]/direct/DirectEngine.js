'use client';

import { useEffect, useState } from 'react';
import DirectPlayer from './DirectPlayer';
import ProPlayer from './ProPlayer';

// One address, two engines:
//   lite = our own light <video> player (instant start, plain MP4 / WebM)
//   pro  = the Movi engine (MKV, HEVC, DDP 5.1 / DTS audio, chapters, every embedded audio track and subtitle)
// Pick: ?e=pro|lite in the address, else what the viewer chose for this file ("ms_engine_<id>"), else automatic from the file name.
export default function DirectEngine(props) {
    const { id, mode, auto } = props;
    const [eng, setEng] = useState('');
    useEffect(() => {
        if (mode === 'hls') { setEng('lite'); return; }
        let e = '';
        try { e = new URLSearchParams(window.location.search).get('e') || localStorage.getItem(`ms_engine_${id}`) || ''; } catch (x) { /* storage blocked */ }
        let failed = false; try { failed = sessionStorage.getItem('ms_pro_fail') === '1'; } catch (x) { /* ignore */ }
        setEng(e === 'pro' || e === 'lite' ? e : (auto === 'pro' && failed ? 'lite' : auto)); // the Pro files failed once in this visit: go straight to the normal player
    }, [id, mode, auto]);
    if (!eng) return <div style={{ position: 'fixed', inset: 0, background: '#000' }} />;
    return eng === 'pro' ? <ProPlayer {...props} /> : <DirectPlayer {...props} />;
}
