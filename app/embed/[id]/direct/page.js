import { Suspense } from 'react';
import DirectEngine from './DirectEngine';
import { preconnect, preload, preloadModule } from 'react-dom';
import { createClient } from '@supabase/supabase-js';
import { extrasOf } from '../../../utils/playerConfig';
import { parseQuality } from '../../../utils/quality';

// /embed/<id>/direct?m=direct|hls  -> our own player. It lives under /embed/ so it is also served on the separate player host (proxy.js).
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const MOVI = (process.env.NEXT_PUBLIC_MOVI_BASE || 'https://cdn.jsdelivr.net/npm/movi-player@0.4.1/dist').replace(/\/+$/, '');
// files that a plain <video> usually cannot play well (MKV, HEVC, DDP / DTS audio ...) open in the Pro engine by themselves
const NEEDS_PRO = /\.(mkv|avi|ts|m2ts|wmv|flv|mov)$|HEVC|x265|H[. ]?265|DDP|DD\+|E-?AC-?3|DTS|TrueHD|Atmos|\bAC3\b/i;
const BASE = (process.env.NEXT_PUBLIC_DL_BASE || process.env.NEXT_PUBLIC_DL_WORKER || '').replace(/\/+$/, '');

async function Content({ params, searchParams }) {
    const { id } = await params;
    const sp = await searchParams;
    const mode = sp && sp.m === 'hls' ? 'hls' : 'direct';
    const { data: file } = await supabase.rpc('public_file', { p_id: id });
    if (!BASE || !file) {
        return <div style={{ position: 'fixed', inset: 0, background: '#05070d', color: '#f87171', padding: 24, fontFamily: 'monospace', fontSize: 13 }}>Player unavailable</div>;
    }
    // what the file name tells about the main video (shown in the Quality menu next to the extra versions)
    const q = parseQuality(file.name || '');
    const mm = String(file.size || '').match(/([\d.]+)\s*(TB|GB|MB|KB)/i);
    const bytes = mm ? Math.round(parseFloat(mm[1]) * { KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776 }[mm[2].toUpperCase()]) : 0;
    const codec = /HEVC|265/.test(q.codec) ? 'HEVC' : /AV1/.test(q.codec) ? 'AV1' : /AVC|264/.test(q.codec) ? 'H.264' : '';
    const auto = mode === 'direct' && NEEDS_PRO.test(file.name || '') ? 'pro' : 'lite';
    if (auto === 'pro') { // start fetching the engine while the page itself is still loading
        try { preconnect(new URL(MOVI).origin, { crossOrigin: 'anonymous' }); preloadModule(`${MOVI}/element.slim.js`, { as: 'script', crossOrigin: 'anonymous' }); preload(`${MOVI}/movi.wasm`, { as: 'fetch', crossOrigin: 'anonymous' }); } catch (e) { /* relative base: nothing to preconnect */ }
    }
    return <DirectEngine id={String(id)} name={file.name} mode={mode} base={BASE} vlc={extrasOf(file.config).vlcPlayer} info={{ res: q.res, codec, bytes }} auto={auto} />;
}

export default function Page({ params, searchParams }) {
    return (
        <Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: '#000' }} />}>
            <Content params={params} searchParams={searchParams} />
        </Suspense>
    );
}
