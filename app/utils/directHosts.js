// ==========================================================================
// FileSunny + TodayFiles: the site talks to the host's own API (no upload Worker, no D1 column needed).
//   FileSunny  (https://api.filesunny.com)   POST /v1/files/fetch  { url, title } -> { code }        the Play ID is known at once
//   TodayFiles (https://api.todayfiles.com)  POST /v1/url-uploads  { url, title } -> { id, status }  the video id (Play ID) exists when the host has fetched the file
// The host downloads the video itself from a link we give it: first choice your fast Worker link (Server B), backup = the direct Google Drive link.
// Each function returns { state: 'ready' | 'pending' | 'failed', code?, error?, retryable? }:
//   ready   = the host has the file          pending = the host is still working (code is set when the host already gave one)
//   failed  = the host refused / could not download it
// Optional Vercel env: FILESUNNY_API / TODAYFILES_API (only when a host moves its API to another address).
// ==========================================================================

const FS_API = (process.env.FILESUNNY_API || 'https://api.filesunny.com/v1').replace(/\/+$/, '');
const TF_API = (process.env.TODAYFILES_API || 'https://api.todayfiles.com/v1').replace(/\/+$/, '');

// The link a host downloads from. It must be a full https:// address (a host cannot open "/dl").
//   1) NEXT_PUBLIC_DL_BASE / NEXT_PUBLIC_DL_WORKER when it is a full address (your fast Worker, or its custom domain)
//   2) DL_WORKER_URL (server-only env) = your fast Worker itself (used when NEXT_PUBLIC_DL_BASE is only "/dl")
//   3) NEXT_PUBLIC_DL_BASE = /dl  ->  this site's own address + /dl (works, but the data then passes through Vercel)
export function fastBase(origin) {
    const pub = String(process.env.NEXT_PUBLIC_DL_BASE || process.env.NEXT_PUBLIC_DL_WORKER || '').trim().replace(/\/+$/, '');
    if (/^https?:\/\//i.test(pub)) return pub;
    const direct = String(process.env.DL_WORKER_URL || '').trim().replace(/\/+$/, '');
    if (/^https?:\/\//i.test(direct)) return direct;
    if (pub.startsWith('/') && origin) return origin.replace(/\/+$/, '') + pub;
    return '';
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (v) => { if (v == null) return ''; if (typeof v === 'string') return v; try { return JSON.stringify(v); } catch (e) { return String(v); } };

async function call(url, init, ms = 20000) {
    const res = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(ms) });
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    return { ok: res.ok, status: res.status, data: data && typeof data === 'object' ? data : {}, retryAfter: Number(res.headers.get('retry-after')) || 0 };
}
// friendly one-line reason from a host answer (never contains the API key)
function why(r) {
    const d = r.data || {};
    const m = (d.error && (d.error.message || d.error.code || d.error)) || d.message || d.msg || d.detail || '';
    return `HTTP ${r.status}${m ? ' ' + text(m).slice(0, 140) : ''}`;
}
const net = (e) => (e && (e.name === 'TimeoutError' || e.name === 'AbortError') ? 'no answer (timeout)' : String((e && e.message) || e).slice(0, 120));
// some hosts wrap the object ({data:{..}}, {video:{..}}): take the inner one that holds the wanted field
const pick = (d, field, wrappers) => {
    if (d && d[field] !== undefined) return d;
    for (const w of wrappers) if (d && d[w] && typeof d[w] === 'object' && d[w][field] !== undefined) return d[w];
    return d || {};
};

// -------------------- FileSunny --------------------
// A v2 key looks like fs_live_...: sent as a Bearer token; an older key goes in X-Api-Key. If the host says 401/403 the other style is tried once.
const fsStyle = (key, bearer) => (bearer
    ? { Authorization: `Bearer ${key}` }
    : { 'X-Api-Key': key });
async function fs(path, key, init = {}) {
    const first = /^fs_/i.test(key);
    let r = null;
    for (const bearer of [first, !first]) {
        r = await call(FS_API + path, { ...init, headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...fsStyle(key, bearer), ...(init.headers || {}) } });
        if (r.status !== 401 && r.status !== 403) return r;
    }
    return r;
}

export async function fileSunnyStatus(key, code) {
    try {
        const r = await fs('/files/' + encodeURIComponent(code), key);
        if (r.status === 404 || r.status === 410) return 'gone';
        if (!r.ok) return 'unknown';
        const o = pick(r.data, 'core_state', ['data', 'file']);
        if (o.disabled_by_admin) return 'failed';
        const st = String(o.core_state || o.status || '').toLowerCase();
        if (st === 'ready' || st === 'ready_tiktok' || st === 'active') return 'ready';
        if (st === 'failed') return 'failed';
        return 'pending';
    } catch (e) { return 'unknown'; }
}

async function fileSunnyFetch(key, url, title, waitMs) {
    let made;
    try { made = await fs('/files/fetch', key, { method: 'POST', body: JSON.stringify({ url, title: String(title || '').slice(0, 200) || undefined }) }); }
    catch (e) { return { state: 'failed', error: 'FileSunny: ' + net(e), retryable: true }; }
    const o = pick(made.data, 'code', ['data', 'file']);
    if (!made.ok || !o.code) {
        const bad = made.status === 401 || made.status === 403;
        return { state: 'failed', error: bad ? 'FileSunny refused the API key (Manage Sites > FileSunny > API key)' : 'FileSunny: ' + why(made), retryable: !bad && made.status !== 400 && made.status !== 422 };
    }
    const code = String(o.code);
    if (String(o.core_state || '').toLowerCase() === 'ready') return { state: 'ready', code };
    const end = Date.now() + waitMs;
    while (Date.now() < end) {
        await sleep(3000);
        const st = await fileSunnyStatus(key, code);
        if (st === 'ready') return { state: 'ready', code };
        if (st === 'failed') return { state: 'failed', code, error: 'FileSunny could not download this link', retryable: true };
    }
    return { state: 'pending', code };
}

// attempts = [{ via, url }]: fast Worker link first, Drive link as the backup
export async function ensureFileSunny(key, { have, force, title, attempts }) {
    if (have && !force) {
        const st = await fileSunnyStatus(key, have);
        if (st === 'ready' || st === 'pending' || st === 'unknown') return { state: st === 'unknown' ? 'pending' : st, code: have, kept: true };
        // gone / failed -> a fresh copy below
    }
    let last = { state: 'failed', error: 'No source link for this file' };
    for (let i = 0; i < attempts.length; i++) {
        last = await fileSunnyFetch(key, attempts[i].url, title, i === 0 && attempts.length > 1 ? 18000 : 26000);
        last.via = attempts[i].via;
        if (last.state !== 'failed') return last;
        if (last.retryable === false) return last;
    }
    return last;
}

// -------------------- TodayFiles --------------------
async function tf(path, key, init = {}) {
    return call(TF_API + path, { ...init, headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, ...(init.headers || {}) } });
}
const tfUpload = (d) => pick(d, 'status', ['data', 'url_upload', 'upload']);

export async function todayFilesStatus(key, videoId) {
    try {
        const r = await tf('/videos/' + encodeURIComponent(videoId), key);
        if (r.status === 404 || r.status === 410) return 'gone';
        if (!r.ok) return 'unknown';
        const o = pick(r.data, 'status', ['data', 'video']);
        if (o.disabled_by_moderation || o.enabled === false) return 'failed';
        const st = String(o.status || '').toLowerCase();
        if (st === 'ready') return 'ready';
        if (st === 'failed') return 'failed';
        return 'pending';
    } catch (e) { return 'unknown'; }
}

// finds the url-upload we already made for this exact link (so a second look never sends the same file twice)
async function tfFindUpload(key, urls) {
    try {
        const r = await tf('/url-uploads?limit=100', key);
        if (!r.ok) return null;
        const list = Array.isArray(r.data.data) ? r.data.data : (Array.isArray(r.data.items) ? r.data.items : (Array.isArray(r.data) ? r.data : []));
        const hits = list.filter((x) => x && urls.includes(x.url));
        hits.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
        return hits[0] || null;
    } catch (e) { return null; }
}
async function tfWait(key, id, waitMs) {
    const end = Date.now() + waitMs;
    let last = null;
    while (true) {
        const r = await tf('/url-uploads/' + encodeURIComponent(id), key).catch(() => null);
        if (r && r.ok) {
            last = tfUpload(r.data);
            const st = String(last.status || '').toLowerCase();
            if (st === 'ready' && last.video_id) return { state: 'ready', code: String(last.video_id), ref: id };
            if (st === 'failed') return { state: 'failed', ref: id, error: 'TodayFiles could not download this link' + (last.failure ? ': ' + text(last.failure.message || last.failure.code || last.failure).slice(0, 120) : ''), retryable: last.can_retry !== false };
        }
        if (Date.now() >= end) break;
        await sleep(3000);
    }
    return { state: 'pending', ref: id };
}

export async function ensureTodayFiles(key, { have, force, title, attempts }) {
    if (have && !force) {
        const st = await todayFilesStatus(key, have);
        if (st === 'ready' || st === 'pending' || st === 'unknown') return { state: st === 'unknown' ? 'pending' : st, code: have, kept: true };
    }
    const urls = attempts.map((a) => a.url);
    let last = { state: 'failed', error: 'No source link for this file' };
    for (let i = 0; i < attempts.length; i++) {
        const url = attempts[i].url;
        const waitMs = i === 0 && attempts.length > 1 ? 18000 : 28000;
        let id = null;
        const old = await tfFindUpload(key, [url]);
        if (old) {
            const st = String(old.status || '').toLowerCase();
            if (st === 'ready' && old.video_id) return { state: 'ready', code: String(old.video_id), ref: old.id, via: attempts[i].via, adopted: true };
            if (st === 'fetching') { const w = await tfWait(key, old.id, waitMs); w.via = attempts[i].via; if (w.state !== 'failed') return w; last = w; continue; }
            if (st === 'failed' && old.can_retry !== false) {
                const rt = await tf('/url-uploads/' + encodeURIComponent(old.id) + '/retry', key, { method: 'POST', body: '{}' }).catch(() => null);
                if (rt && rt.ok) id = old.id;
            }
        }
        if (!id) {
            let made;
            try { made = await tf('/url-uploads', key, { method: 'POST', body: JSON.stringify({ url, title: String(title || '').slice(0, 200) || undefined }) }); }
            catch (e) { last = { state: 'failed', error: 'TodayFiles: ' + net(e), retryable: true }; continue; }
            const o = tfUpload(made.data);
            if (!made.ok || !o.id) {
                const bad = made.status === 401 || made.status === 403;
                last = { state: 'failed', error: bad ? 'TodayFiles refused the API key (Manage Sites > TodayFiles > API key)' : 'TodayFiles: ' + why(made), retryable: !bad && made.status !== 400 && made.status !== 422 };
                if (bad) return last;
                continue;
            }
            id = o.id;
            if (String(o.status || '').toLowerCase() === 'ready' && o.video_id) return { state: 'ready', code: String(o.video_id), ref: id, via: attempts[i].via };
        }
        const w = await tfWait(key, id, waitMs);
        w.via = attempts[i].via;
        if (w.state !== 'failed') return w;
        last = w;
        if (w.retryable === false) return w;
    }
    return last;
}

// the Repair check: 'ok' | 'dead' | 'pending' | 'unknown'
export async function checkDirectHost(server, key, code) {
    const st = server === 'filesunny' ? await fileSunnyStatus(key, code) : await todayFilesStatus(key, code);
    if (st === 'ready') return 'ok';
    if (st === 'gone' || st === 'failed') return 'dead';
    if (st === 'pending') return 'pending';
    return 'unknown';
}

// -------------------- Vidara: find a copy that is already there --------------------
// Vidara downloads the whole file before it answers /upload/url, so a slow answer used to be cut off: the file landed on Vidara but its code never
// reached us (and Repair later "found" it). Now we ask Vidara's own file list (video/list?title=) for a file with this name and take its code.
const VIDARA_API = 'https://api.vidara.so/v1';
const EXT = /\.(mkv|mp4|avi|mov|wmv|flv|webm|m4v|ts|mts|m2ts|3gp|mpg|mpeg|ogv|zip)$/i;
const norm = (s) => String(s || '').toLowerCase().replace(EXT, '').replace(/[^a-z0-9]+/g, '');

export async function vidaraFind(key, fileName) {
    const base = String(fileName || '').replace(EXT, '').trim();
    if (!key || base.length < 3) return null;
    try {
        const q = `api_key=${encodeURIComponent(key)}&title=${encodeURIComponent(base.slice(0, 100))}&limit=50`;
        const r = await call(`${VIDARA_API}/video/list?${q}`, { method: 'GET', headers: { Accept: 'application/json' } }, 12000);
        if (!r.ok) return null;
        const d = r.data || {};
        const res = d.result || d.data || {};
        const list = Array.isArray(res.videos) ? res.videos : (Array.isArray(res.files) ? res.files : (Array.isArray(d.videos) ? d.videos : (Array.isArray(res) ? res : [])));
        const want = norm(fileName);
        if (!want) return null;
        const hits = list.filter((v) => v && v.filecode && norm(v.title) === want && !/^(blocked|error)$/i.test(String(v.status || '')));
        if (!hits.length) return null;
        hits.sort((a, b) => (Date.parse(b.uploaded || '') || 0) - (Date.parse(a.uploaded || '') || 0) || (Number(b.vid_id) || 0) - (Number(a.vid_id) || 0));
        return String(hits[0].filecode);
    } catch (e) { return null; }
}
