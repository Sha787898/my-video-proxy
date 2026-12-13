'use client';

import { useEffect } from 'react';
import { parseTitle, subLine } from '../../../utils/titleParse';
import { DIRECT_CSS, DIRECT_JS } from './playerCode';
import { hdrOf, langName } from './hdr';

// where the Pro engine lives: the Lite player borrows its audio decoder (DTS / AC3 / TrueHD) when the browser cannot play the sound.
// Keep PRO_V equal to ENGINE_V in ProPlayer.js (and ?v= in page.js) so both players share one cached copy of the engine.
const PRO_BASE = (process.env.NEXT_PUBLIC_PRO_BASE || '/player/pro').replace(/\/+$/, '');
const PRO_V = '53';

// Our own player (used inside the embed page as the "Direct (Fast)" and "HLS" servers).
//   mode 'direct' : plays the Drive file straight from the fast Worker with HTTP Range (instant seek, source link hidden)
//   mode 'hls'    : plays the adaptive stream made by the transcode job (quality / audio / subtitle menus, seek thumbnails)
// When the video cannot play (codec, Drive busy) it tells the parent player, which then switches to the next server.
const HLS_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.13/hls.min.js';

function loadHls() {
    return new Promise((resolve) => {
        if (window.Hls) return resolve(true);
        const s = document.createElement('script');
        s.src = HLS_SRC;
        s.onload = () => resolve(true);
        s.onerror = () => resolve(false);
        document.head.appendChild(s);
    });
}

export default function DirectPlayer({ id, name, mode, base, vlc = true, info }) {
    useEffect(() => {
        let dead = false;
        const tellParent = () => { try { window.parent.postMessage({ msPlayer: 'fail', mode, why: 'load' }, '*'); } catch (e) { /* ignore */ } };
        (async () => {
            if (mode === 'hls' && !(await loadHls())) { tellParent(); return; }
            if (dead) return;
            // the behaviour script wires up the markup below and creates window.msDirect
            // eslint-disable-next-line no-new-func
            new Function(DIRECT_JS)();
            const url = mode === 'hls'
                ? `${base}/hls/${encodeURIComponent(id)}/master.m3u8`
                : `${base}/p/${encodeURIComponent(id)}/${encodeURIComponent(name || 'video.mp4')}`; // /p/ = the player's own stream: only a browser video element may read it (no download managers); /d/ stays the public download link
            window.msDirect.vlc = vlc !== false;
            window.msDirect.pro = PRO_BASE; window.msDirect.pv = PRO_V; window.msDirect.name = name || '';
            window.msDirect.info = info || {}; // what the file name says (resolution, codec) and its size: shown in the Quality menu
            // the title card (same three lines as the Pro player) and the helpers it needs; quality / HDR change with the chosen version
            const t = parseTitle(name || '');
            window.msDirect.head = { title: t.title, line: subLine(t), source: t.source };
            window.msDirect.hdrOf = hdrOf; window.msDirect.lang = langName;
            window.msDirect.load(url, tellParent, mode === 'hls' ? '' : `${base}/tracks/${encodeURIComponent(id)}`);
            if (mode !== 'hls') { // what the worker read from the file itself: every audio track, subtitle, picture type (HDR / DV)
                fetch(`${base}/meta/${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : null)).then((j) => {
                    if (!dead && j && j.ok && window.msDirect && window.msDirect.setMeta) window.msDirect.setMeta(j.meta);
                }).catch(() => { /* the player works without it */ });
            }
        })();
        return () => { dead = true; try { window.msDirect && window.msDirect.stop(); } catch (e) { /* ignore */ } };
    }, [id, name, mode, base, vlc, info]);

    return (
        <div style={{ position: 'fixed', inset: 0, background: '#000', ['--accent-color']: '#ef4444', ['--accent-rgb']: '239,68,68', fontFamily: 'system-ui, sans-serif' }}>
            <style dangerouslySetInnerHTML={{ __html: DIRECT_CSS }} />
            <div className="dp" id="directPlayer" data-id={id}>
                <video playsInline preload="metadata" controlsList="nodownload" draggable={false}></video>
                <div className="dp-top"><div className="dp-head"></div></div>
                <div className="dp-load"></div>
                <button className="dp-big" aria-label="Play"></button>
                <div className="dp-pf"></div>
                <div className="dp-flash l"></div><div className="dp-flash r"></div>
                <div className="dp-sub"></div>
                <div className="dp-toast"></div>
                <div className="dp-stats"></div>
                <div className="dp-note"></div>
                <button className="dp-skip" type="button"><span><b>Skip Intro</b><svg viewBox="0 0 24 24"><path d="M5 5l7 7-7 7M13 5l7 7-7 7"/></svg></span><i></i></button>
                <div className="dp-err">
                    <p>Could not play</p>
                    <small>Switching to the next server...</small>
                    <div className="row"><button data-a="retry">Retry</button><button className="alt" data-a="next">Next server</button></div>
                </div>
                <div className="dp-resume"><span>Resume from <b className="rt">0:00</b>?</span><button data-a="rs0">From start</button><button className="pri" data-a="rs1">Resume</button></div>
                <div className="dp-menu"></div>
                <div className="dp-ctx"></div>
                <div className="dp-shade"></div>
                <div className="dp-bar">
                    <div className="dp-times"><span className="dp-cur">0:00</span><span className="dp-dur">0:00</span></div>
                    <div className="dp-seek"><div className="dp-track"><div className="dp-buf"></div><div className="dp-fill"></div><div className="dp-knob"></div></div><div className="dp-tip"><div className="dp-th"></div><span>0:00</span></div></div>
                    <div className="dp-row">
                        <button className="dp-b dp-pp" aria-label="Play or pause"></button>
                        <button className="dp-b dp-back" aria-label="Back 10 seconds"></button>
                        <button className="dp-b dp-fwd" aria-label="Forward 10 seconds"></button>
                        <span className="dp-vwrap">
                            <button className="dp-b dp-mute" aria-label="Mute"></button>
                            <input className="dp-vol" type="range" min="0" max="1" step="0.05" defaultValue="1" aria-label="Volume" />
                        </span>
                        <span className="dp-sp"></span>
                        <button className="dp-b dp-more" aria-label="More" title="More"></button>
                        <button className="dp-b dp-pip" aria-label="Picture in picture" title="Picture in picture"></button>
                        <button className="dp-b dp-fit" aria-label="Fit or fill the screen" title="Fit / fill"></button>
                        <button className="dp-t dp-spd" aria-label="Playback speed" title="Playback speed">1x</button>
                        <button className="dp-t dp-aud" aria-label="Audio"></button>
                        <button className="dp-t dp-cc" aria-label="Subtitles"></button>
                        <button className="dp-t dp-q" aria-label="Quality"></button>
                        <button className="dp-b dp-fs" aria-label="Fullscreen"></button>
                    </div>
                </div>
            </div>
        </div>
    );
}
