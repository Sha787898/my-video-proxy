// A release file name -> a clean title for the player:  "Melbourne.Mates.S01E02.Melbourne.Moments.1080p.NF.WEB-DL.DDP5.1.H.264-Group.mkv"
//   -> { title: 'Melbourne Mates', season: 1, episode: 2, epTitle: 'Melbourne Moments', year: '', source: 'NF · WEB-DL' }
const SRC_RE = /^(NF|AMZN|DSNP|HMAX|MAX|ATVP|HULU|PCOK|PMTP|SHO|STAN|ZEE5|SONYLIV|HOTSTAR|JC|WEB-?DL|WEB-?RIP|WEB|BLU-?RAY|BDRIP|BRRIP|HDRIP|HDTV|DVDRIP|DVD|REMUX|CAM|HDCAM|HDTS|PRE-?DVD)$/i;
const STOP_RE = /^(\d{3,4}p|4K|8K|UHD|HDR10\+?|HDR|DV|DOVI|SDR|10BIT|8BIT|X26[45]|H\.?26[45]|HEVC|AVC|AV1|VP9|AAC\d?|AC3|EAC3|E-?AC-?3|DDP?\d?|DD\+|DTS(-?HD)?|TRUEHD|ATMOS|FLAC|OPUS|MP3|MULTI|DUAL|SUB|SUBS|ESUB|ESUBS|HC|PROPER|REPACK|EXTENDED|UNCUT|REMASTERED|IMAX|AMZN|NF|DSNP|HMAX|MAX|ATVP|HULU|WEB|WEB-?DL|WEB-?RIP|BLU-?RAY|BDRIP|BRRIP|HDRIP|HDTV|DVDRIP|REMUX|CAM|HDCAM|HDTS)$/i;
const cap = (w) => (w.length > 1 && w === w.toUpperCase() && /[A-Z]{4,}/.test(w) ? w[0] + w.slice(1).toLowerCase() : w);

export function parseTitle(fileName) {
    let s = String(fileName || '').replace(/\.[a-z0-9]{2,4}$/i, '');
    s = s.replace(/^\s*[\[(][^\])]{1,30}[\])]\s*/, ''); // [Group] at the front
    let year = '';
    s = s.replace(/[(\[]((?:19|20)\d\d)[)\]]/g, (m, y) => { year = year || y; return ' ' + y + ' '; });
    s = s.replace(/[._]+/g, ' ').replace(/\s+-\s+/g, ' - ').replace(/-(?!DL$|RIP$)(?=[A-Za-z0-9]+$)/, ' -').replace(/\s+/g, ' ').trim(); // "-Group" at the end stays apart
    const tok = s.split(' ');
    let season = 0, episode = 0, idx = -1, k = 0;
    for (; k < tok.length; k++) {
        const t = tok[k];
        let m = /^S(\d{1,2})E(\d{1,3})(?:-?E?\d{1,3})?$/i.exec(t);
        if (m) { season = +m[1]; episode = +m[2]; idx = k; break; }
        m = /^(\d{1,2})x(\d{2,3})$/i.exec(t);
        if (m) { season = +m[1]; episode = +m[2]; idx = k; break; }
        m = /^S(\d{1,2})$/i.exec(t);
        if (m && /^E(\d{1,3})$/i.test(tok[k + 1] || '')) { season = +m[1]; episode = +(/^E(\d{1,3})$/i.exec(tok[k + 1])[1]); idx = k + 1; break; }
    }
    // the title ends at the first year / season marker / technical word
    let end = tok.length;
    for (let i = 0; i < tok.length; i++) {
        const t = tok[i];
        if (i === idx || (idx > 0 && i === idx - 1 && /^S\d{1,2}$/i.test(t))) { end = Math.min(end, idx > 0 && /^S\d{1,2}$/i.test(tok[idx - 1]) ? idx - 1 : idx); break; }
        if (i > 0 && /^(19|20)\d\d$/.test(t) && !year) { year = t; end = i; break; }
        if (i > 0 && /^(19|20)\d\d$/.test(t)) { year = t; end = i; break; }
        if (i > 0 && STOP_RE.test(t)) { end = i; break; }
        if (t === '-' && i > 0 && /^\d{1,3}$/.test(tok[i + 1] || '') && !season) { episode = +tok[i + 1]; end = i; break; }
    }
    let title = tok.slice(0, end).join(' ').replace(/\s*-\s*$/, '').trim();
    // the episode name sits between the S01E02 marker and the first technical word
    let epTitle = '';
    if (idx >= 0) {
        const rest = [];
        for (let i = idx + 1; i < tok.length; i++) { const t = tok[i]; if (STOP_RE.test(t) || /^(19|20)\d\d$/.test(t) || /^-[A-Za-z0-9]+$/.test(t)) break; rest.push(t); }
        epTitle = rest.join(' ').replace(/^-\s*/, '').trim();
        if (epTitle.length > 70) epTitle = '';
    }
    const src = []; for (const t of tok) { if (SRC_RE.test(t) && src.length < 2 && !src.some((x) => x.toLowerCase() === t.toLowerCase())) src.push(t.replace(/^web-?dl$/i, 'WEB-DL').replace(/^blu-?ray$/i, 'BluRay').replace(/^web-?rip$/i, 'WEBRip')); }
    if (!title) title = tok.slice(0, 6).join(' ');
    title = title.split(' ').map(cap).join(' ');
    return { title, year, season, episode, epTitle: epTitle.split(' ').map(cap).join(' '), source: src.join(' · ') };
}

// "S01 · E02 · Episode name" or the year, whichever the file has
export function subLine(p) {
    const a = [];
    if (p.season || p.episode) { if (p.season) a.push(`S${String(p.season).padStart(2, '0')}`); if (p.episode) a.push(`E${String(p.episode).padStart(2, '0')}`); const se = a.join(''); a.length = 0; a.push(se); if (p.epTitle) a.push(p.epTitle); }
    else if (p.year) a.push(p.year);
    return a;
}
