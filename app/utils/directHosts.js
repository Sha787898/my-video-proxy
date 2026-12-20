// ==========================================================================
// FileSunny + TodayFiles: the site talks to the host's own API (no upload Worker, no D1 column needed).
//   FileSunny  (https://api.filesunny.com)   v2: POST /v2/videos { title, url }  (Bearer key)  -> { id: 'vid_..', status: 'preparing' }  ... later playback.url holds the Play ID
//                                            old v1 key (X-Api-Key): POST /v1/files/fetch { url, title } -> { code }   (kept as a fallback)
//   TodayFiles (https://api.todayfiles.com)  POST /v1/url-uploads  { url, title } -> { id, status }  the video id (Play ID) exists when the host has fetched the file
// The host downloads the video itself from a link we give it: first choice your fast Worker link (Server B), backup = the direct Google Drive link.
// Each function returns { state: 'ready' | 'pending' | 'failed', code?, error?, note?, retryable? }:
//   ready   = the host has the file          pending = the host is still working (note = what the host said)
//   failed  = the host refused / could not download it
// Optional Vercel env: FILESUNNY_API (old v1 address), FILESUNNY_API_V2, TODAYFILES_API (only when a host moves its API to another address).
// ==========================================================================
import { createHash } from 'crypto';

const FS_API = (process.env.FILESUNNY_API || 'https://api.filesunny.com/v1').replace(/\/+$/, '');
const FS_V2 = (process.env.FILESUNNY_API_V2 || 'https://api.filesunny.com/v2').replace(/\/+$/, '');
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

const SCALE = Number(process.env.DIRECT_TEST_SCALE) || 1; // only the test harness sets this (shortens every wait)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms * SCALE));
const text = (v) => { if (v == null) return ''; if (typeof v === 'string') return v; try { return JSON.stringify(v); } catch (e) { return String(v); } };

async function call(url, init, ms = 20000) {
    const res = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(ms) });
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    return {
        ok: res.ok,
        status: res.status,
        data: data && typeof data === 'object' ? data : {},
        retryAfter: Number(res.headers.get('retry-after')) || 0,
        replayed: String(res.headers.get('idempotent-replayed') || '').toLowerCase() === 'true',
    };
}
// friendly one-line reason from a host answer: "HTTP 422 url_rejected: The import service refused this link." (never contains the API key)
function why(r) {
    const d = r.data || {};
    const e = d.error && typeof d.error === 'object' ? d.error : null;
    const code = (e && (e.code || e.type)) || (typeof d.error === 'string' ? d.error : '') || (typeof d.code === 'string' ? d.code : '');
    const m = (e && e.message) || d.message || d.msg || d.detail || '';
    return `HTTP ${r.status}${code ? ' ' + text(code).slice(0, 40) : ''}${m ? ': ' + text(m).slice(0, 140) : ''}`;
}
const net = (e) => (e && (e.name === 'TimeoutError' || e.name === 'AbortError') ? 'no answer (timeout)' : String((e && e.message) || e).slice(0, 120));
// some hosts wrap the object ({data:{..}}, {video:{..}}): take the inner one that holds the wanted field
const pick = (d, field, wrappers) => {
    if (d && d[field] !== undefined) return d;
    for (const w of wrappers) if (d && d[w] && typeof d[w] === 'object' && d[w][field] !== undefined) return d[w];
    return d || {};
};
const hash = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 32);

// -------------------- FileSunny --------------------
// v2 (key from filesunny.com/dashboard/api-keys, looks like fs_live_...): Authorization: Bearer <key>
// v1 (old key): X-Api-Key header (or ?key=). A key that one version refuses is tried on the other version once.
const BAD_FS_KEY = 'FileSunny refused the API key (HTTP 401). Make a new key at filesunny.com/dashboard/api-keys and paste it in Manage Sites > FileSunny';
const fs2 = (path, key, init = {}, ms) => call(FS_V2 + path, { ...init, headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, ...(init.headers || {}) } }, ms);
async function fs1(path, key, init = {}, ms) {
    const base = { Accept: 'application/json', 'Content-Type': 'application/json', ...(init.headers || {}) };
    let r = await call(FS_API + path, { ...init, headers: { ...base, 'X-Api-Key': key } }, ms);
    if (r.status === 401 || r.status === 403) r = await call(FS_API + path + (path.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(key), { ...init, headers: base }, ms);
    return r;
}
const fsOrder = (key) => (/^fs_/i.test(key) ? ['v2', 'v1'] : ['v1', 'v2']);

// the Play ID: the last part of playback.url (https://filesunny-play.com/<code>), else the first link inside playback.embed_html
function fsPlayCode(v) {
    const p = v && v.playback;
    if (!p || typeof p !== 'object') return '';
    const links = [p.url];
    String(p.embed_html || '').replace(/(?:src|href)\s*=\s*["']([^"']+)["']/gi, (_, u) => { links.push(u); return ''; });
    for (const u of links) {
        if (!u) continue;
        try {
            const parts = new URL(String(u), 'https://x.invalid').pathname.split('/').filter((s) => s && s.toLowerCase() !== 'download');
            if (parts.length) return decodeURIComponent(parts[parts.length - 1]);
        } catch (e) { /* next */ }
    }
    return '';
}
const fsVideoState = (v) => {
    const st = String((v && v.status) || '').toLowerCase();
    if (st === 'ready') return 'ready';
    if (st === 'failed' || st === 'disabled') return 'failed';
    return 'pending';
};
const fsProgress = (v) => { const p = v && v.processing; return p && typeof p === 'object' && p.total ? ` (${String(p.stage || 'working')} ${Math.round((Number(p.done) || 0) * 100 / Number(p.total))}%)` : ''; };

// ---- v2 ----
async function fsStatusV2(key, code, title) {
    try {
        if (/^vid_[a-z0-9]+$/i.test(code)) {
            const g = await fs2('/videos/' + code, key);
            if (g.status === 401) return 'auth';
            if (g.status === 404 || g.status === 410) return 'gone';
            return g.ok ? fsVideoState(g.data) : 'unknown';
        }
        if (/^[a-z0-9]{3,12}$/i.test(code)) { // a Play ID that was taken from the video id while FileSunny was still preparing it
            const g = await fs2('/videos/vid_' + code.toLowerCase(), key);
            if (g.status === 401) return 'auth';
            if (g.ok && (fsPlayCode(g.data) === code || fsVideoState(g.data) !== 'ready')) return fsVideoState(g.data);
        }
        const q = String(title || '').trim().slice(0, 100);
        if (!q) return 'unknown';
        let cursor = '';
        for (let page = 0; page < 3; page++) {
            const r = await fs2(`/videos?limit=100&q=${encodeURIComponent(q)}${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`, key);
            if (r.status === 401) return 'auth';
            if (!r.ok) return 'unknown';
            const list = Array.isArray(r.data.data) ? r.data.data : [];
            const hit = list.find((v) => v && fsPlayCode(v) === code);
            if (hit) return fsVideoState(hit);
            if (!(r.data.has_more && r.data.next_cursor)) break;
            cursor = String(r.data.next_cursor);
        }
        return 'unknown'; // not found in the list: the host's search may not cover it, so this is not proof that it is gone
    } catch (e) { return 'unknown'; }
}

// one look at a video we already created (never sends anything). State: ready | pending | failed | gone | nocode
//   idmap === 'same' (learned from an earlier finished video: the Play ID is the video id without "vid_") lets the Play ID be taken while the video is still preparing
const fsLearn = (id, code) => (/^vid_/.test(String(id)) ? (String(id).slice(4) === String(code) ? 'same' : 'diff') : '');
async function fsLookRef(key, id, idmap) {
    const g = await fs2('/videos/' + encodeURIComponent(id), key).catch((e) => ({ ok: false, status: 0, data: {}, e }));
    if (g.status === 401) return { state: 'failed', auth: true, error: BAD_FS_KEY, retryable: false };
    if (g.status === 404 || g.status === 410) return { state: 'gone', ref: id };
    if (!g.ok) return { state: 'pending', ref: id, note: `FileSunny accepted the link (${id}) but its status check failed: ${g.status ? why(g) : 'no answer'}` };
    const v = g.data, st = fsVideoState(v);
    if (st === 'ready') {
        const code = fsPlayCode(v);
        if (code) return { state: 'ready', code, ref: id, play: v.playback && v.playback.url ? String(v.playback.url) : '', learned: fsLearn(id, code) };
        return { state: 'nocode', ref: id, note: 'FileSunny has the video but gave no player link (playback is empty). Open your FileSunny dashboard, set up the live player, then try again' };
    }
    if (st === 'failed') return { state: 'failed', ref: id, retryable: true, error: String(v.status).toLowerCase() === 'disabled' ? 'FileSunny disabled this video' : 'FileSunny could not download this link' };
    const out = { state: 'pending', ref: id, note: `FileSunny is preparing it${fsProgress(v)}` };
    if (idmap === 'same' && /^vid_[a-z0-9]+$/i.test(id)) { out.code = String(id).slice(4); out.early = true; } // the link works as soon as FileSunny is done: no need to wait for the encoding
    return out;
}

async function fsV2Wait(key, id, waitMs, soft, idmap) {
    const end = Date.now() + waitMs * SCALE;
    let r;
    while (true) {
        r = await fsLookRef(key, id, idmap);
        if (r.state === 'ready' || r.auth) return r;
        if (r.state === 'failed' && !soft) return r;
        if (Date.now() >= end) break;
        await sleep(3000);
    }
    if (r.state === 'nocode') return waitMs >= 6000 ? { state: 'failed', ref: id, retryable: false, error: r.note } : { state: 'pending', ref: id, note: r.note };
    if (r.state === 'failed') return { state: 'pending', ref: id, note: 'FileSunny has not confirmed the import yet (it may still finish by itself)' };
    if (r.state === 'gone') return { state: 'pending', ref: id, note: `FileSunny accepted the link (${id}) but cannot find it again yet` };
    return r;
}

async function fsV2Import(key, url, title, waitMs, idemBase, force, idmap) {
    const body = JSON.stringify({ title: String(title || '').slice(0, 200) || 'Untitled', url });
    const send = async (k) => {
        let r = await fs2('/videos', key, { method: 'POST', headers: { 'Idempotency-Key': k }, body }, 30000);
        if (r.status === 409 && /in_use/i.test(text(r.data))) { await sleep(2500); r = await fs2('/videos', key, { method: 'POST', headers: { 'Idempotency-Key': k }, body }, 30000); }
        return r;
    };
    // one key per file+link (kept 24 h by the host): the same call twice gives the same video back, never a second copy
    let k = force ? `${idemBase}-f${Math.floor(Date.now() / 60000)}` : idemBase;
    for (let round = 0; round < 2; round++) {
        let r;
        try { r = await send(k); } catch (e) { return { state: 'failed', error: 'FileSunny: ' + net(e), retryable: true }; }
        if (r.status === 401) return { state: 'failed', auth: true, error: BAD_FS_KEY, retryable: false };
        const err = r.data && r.data.error && typeof r.data.error === 'object' ? r.data.error : {};
        const id = (/^vid_/.test(String(r.data.id || '')) ? r.data.id : '') || (typeof err.video_id === 'string' ? err.video_id : '');
        if (r.status === 422) return { state: 'failed', error: 'FileSunny: ' + why(r), retryable: true, ref: id || undefined }; // refused link: the next source link is tried
        if (r.status === 429) return { state: 'failed', error: 'FileSunny: ' + why(r) + (r.retryAfter ? ` (try again in ${r.retryAfter}s)` : ''), retryable: true };
        if (!id) return { state: 'failed', error: 'FileSunny: ' + why(r), retryable: r.status === 0 || r.status === 409 || r.status >= 500 };
        const soft = r.status === 503; // "not confirmed": the import may still be running, so never send the link again, only look
        const w = await fsV2Wait(key, id, waitMs, soft, idmap);
        const age = Date.now() - (Date.parse(r.data.created_at) || Date.now());
        if (w.state === 'failed' && w.retryable !== false && !w.auth && r.replayed && !soft && round === 0 && age > 15 * 60 * 1000) {
            k = `${idemBase}-r${Math.floor(Date.now() / 900000)}`; // the earlier copy failed a while ago: make a fresh one
            continue;
        }
        return w;
    }
    return { state: 'failed', error: 'FileSunny could not download this link', retryable: true };
}

// ---- v1 (old key) ----
async function fsStatusV1(key, code) {
    try {
        const r = await fs1('/files/' + encodeURIComponent(code), key);
        if (r.status === 401 || r.status === 403) return 'auth';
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

async function fsV1Fetch(key, url, title, waitMs) {
    let made;
    try { made = await fs1('/files/fetch', key, { method: 'POST', body: JSON.stringify({ url, title: String(title || '').slice(0, 200) || undefined }) }, 25000); }
    catch (e) { return { state: 'failed', error: 'FileSunny: ' + net(e), retryable: true }; }
    const o = pick(made.data, 'code', ['data', 'file']);
    if (!made.ok || !o.code) {
        if (made.status === 401 || made.status === 403) return { state: 'failed', auth: true, error: BAD_FS_KEY, retryable: false };
        return { state: 'failed', error: 'FileSunny: ' + why(made), retryable: made.status !== 400 && made.status !== 422 };
    }
    const code = String(o.code);
    if (String(o.core_state || '').toLowerCase() === 'ready') return { state: 'ready', code };
    const end = Date.now() + waitMs * SCALE;
    while (Date.now() < end) {
        await sleep(3000);
        const st = await fsStatusV1(key, code);
        if (st === 'ready') return { state: 'ready', code };
        if (st === 'failed') return { state: 'failed', code, error: 'FileSunny could not download this link', retryable: true };
    }
    return { state: 'pending', code, note: 'FileSunny is still downloading it' };
}

// 'ready' | 'pending' | 'failed' | 'gone' | 'unknown'
export async function fileSunnyStatus(key, code, title) {
    for (const v of fsOrder(key)) {
        const s = v === 'v2' ? await fsStatusV2(key, code, title) : await fsStatusV1(key, code);
        if (s !== 'auth') return s;
    }
    return 'unknown';
}

async function fileSunnyFetch(key, url, title, waitMs, idem, force, idmap) {
    for (const v of fsOrder(key)) {
        const r = v === 'v2' ? await fsV2Import(key, url, title, waitMs, 'ms-' + hash(`${idem}|${url}|${title}`), force, idmap) : await fsV1Fetch(key, url, title, waitMs);
        if (!r.auth) return r;
    }
    return { state: 'failed', error: BAD_FS_KEY, retryable: false };
}

// The video is created and the call returns at once: the host keeps downloading + encoding by itself and the site looks again later by the saved ref
// (the "vid_.." id). It never waits for the encoding.
//   ref   = the video id we got when the link was sent      look = only look, never send      wait = how long to wait for "ready" after sending (ms)
//   idmap = 'same' | 'diff' | '' (learned: is the Play ID the video id without "vid_")
// attempts = [{ via, url }]: fast Worker link first, Drive link as the backup
export async function ensureFileSunny(key, { have, force, look, title, attempts, idem, ref, idmap, wait }) {
    const W = Number.isFinite(Number(wait)) ? Number(wait) : 8000;
    if (ref && !force) {
        const r = await fsV2Wait(key, ref, 0, false, idmap);
        if (r.auth) return r;
        if (r.state === 'ready' || r.state === 'pending') return r;
        if (look && r.state === 'failed') return r;
        // gone / failed -> the copy we hold below, else a fresh one
    }
    if (have && !force) {
        const st = await fileSunnyStatus(key, have, title);
        if (st === 'ready' || st === 'pending' || st === 'unknown') return { state: st === 'unknown' ? 'pending' : st, code: have, kept: true };
        // gone / failed -> a fresh copy below
    }
    if (look) return { state: 'none' };
    let last = { state: 'failed', error: 'No source link for this file' };
    for (let i = 0; i < attempts.length; i++) {
        last = await fileSunnyFetch(key, attempts[i].url, title, W, idem || title, !!force, idmap);
        last.via = attempts[i].via;
        if (last.state !== 'failed') return last;
        if (last.retryable === false) return last;
    }
    return last;
}

// -------------------- TodayFiles --------------------
const tf = (path, key, init = {}, ms) => call(TF_API + path, { ...init, headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, ...(init.headers || {}) } }, ms);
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

// The host may write the link back a little differently (encoding, case), so uploads are matched by what identifies the file:
// the file id inside our Worker link (/d/<id>/...), the Drive id of the backup link, else the plain address.
function urlKey(u) {
    const s = String(u || '');
    const w = s.match(/\/d\/([a-z0-9]{6,12})\//i);
    if (w) return 'w:' + w[1].toLowerCase();
    const g = s.match(/[?&]id=([\w-]{15,})/);
    if (g) return 'g:' + g[1];
    let n = s; try { n = decodeURI(s); } catch (e) { /* keep as is */ }
    return 'u:' + n.toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
}
const tfRank = (x) => { const s = String(x.status || '').toLowerCase(); return s === 'ready' ? 0 : s === 'fetching' ? 1 : 2; };

// finds the url-upload we already made for this link (so a second look never sends the same file twice)
async function tfFindUpload(key, url) {
    const want = urlKey(url);
    let cursor = '';
    try {
        for (let page = 0; page < 5; page++) {
            const r = await tf(`/url-uploads?limit=100${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`, key);
            if (!r.ok) return null;
            const list = Array.isArray(r.data.data) ? r.data.data : (Array.isArray(r.data.items) ? r.data.items : (Array.isArray(r.data) ? r.data : []));
            const hits = list.filter((x) => x && x.url && urlKey(x.url) === want);
            if (hits.length) {
                hits.sort((a, b) => tfRank(a) - tfRank(b) || String(b.created_at || '').localeCompare(String(a.created_at || '')));
                return hits[0];
            }
            if (!(r.data.has_more && r.data.next_cursor)) break;
            cursor = String(r.data.next_cursor);
        }
    } catch (e) { /* no answer */ }
    return null;
}

// the video id of a url-upload answer (the host may name it video_id, video.id, or only give the player address)
function tfVideoId(o) {
    if (!o || typeof o !== 'object') return '';
    for (const v of [o.video_id, o.videoId, o.video_code, o.video && typeof o.video === 'object' ? o.video.id : o.video]) if (v && typeof v === 'string') return v;
    const pu = o.player_url || (o.video && o.video.player_url) || (o.playback && o.playback.player_url) || '';
    if (pu) {
        try { const parts = new URL(String(pu), 'https://x.invalid').pathname.split('/').filter((x) => x && x.toLowerCase() !== 'download'); if (parts.length) return decodeURIComponent(parts[parts.length - 1]); } catch (e) { /* none */ }
    }
    return '';
}
const tfTime = (v) => Date.parse(String((v && (v.created_at || v.createdAt)) || '')) || 0;

// While the host is still "fetching" our link its dashboard may already show the video (encoding in progress). The video list tells: a video with our title
// that appeared after the upload began and is "processing" or "ready" is this file's copy. (If the host does not list it yet, nothing is taken.)
async function tfPeek(key, title, sinceMs) {
    const q = String(title || '').trim().slice(0, 100);
    if (!q) return null;
    try {
        const r = await tf(`/videos?limit=20&q=${encodeURIComponent(q)}`, key);
        if (!r.ok) return null;
        const list = Array.isArray(r.data.data) ? r.data.data : (Array.isArray(r.data.items) ? r.data.items : (Array.isArray(r.data) ? r.data : []));
        const want = vNames(title);
        const from = Number(sinceMs || 0) - 60 * 1000;
        const hits = list.filter((v) => v && v.id && /^(processing|ready)$/i.test(String(v.status || '')) && !v.disabled_by_moderation && vNames(v.title || v.name).some((t) => want.includes(t)) && (!sinceMs || tfTime(v) >= from));
        if (!hits.length) return null;
        hits.sort((x, y) => tfTime(y) - tfTime(x));
        return { id: String(hits[0].id), status: String(hits[0].status).toLowerCase() };
    } catch (e) { return null; }
}

// waitMs = 0 -> exactly one look
async function tfWait(key, id, waitMs, opt = {}) {
    const end = Date.now() + waitMs * SCALE;
    let last = null, bad = '';
    while (true) {
        const r = await tf('/url-uploads/' + encodeURIComponent(id), key).catch(() => ({ ok: false, status: 0, data: {} }));
        if (r.status === 401 || r.status === 403) return { state: 'failed', auth: true, ref: id, retryable: false, error: 'TodayFiles refused the API key (' + why(r) + '). Manage Sites > TodayFiles > API key' };
        if (r.status === 404 || r.status === 410) return { state: 'gone', ref: id, note: `TodayFiles accepted the link (upload ${id}) but its status check failed: ${why(r)}` };
        if (r.ok) {
            last = tfUpload(r.data); bad = '';
            const st = String(last.status || '').toLowerCase();
            const vid = tfVideoId(last);
            if (st === 'ready' && vid) return { state: 'ready', code: vid, ref: id };
            if (st === 'failed') return { state: 'failed', ref: id, error: 'TodayFiles could not download this link' + (last.failure ? ': ' + text(last.failure.message || last.failure.code || last.failure).slice(0, 120) : ''), retryable: last.can_retry !== false };
            // still downloading / encoding: is the video already there?
            const pk = opt.title ? await tfPeek(key, opt.title, opt.since || tfTime(last)) : null;
            if (pk) return { state: pk.status === 'ready' ? 'ready' : 'pending', code: pk.id, ref: id, early: pk.status !== 'ready', note: 'TodayFiles is encoding it' };
        } else bad = r.status ? why(r) : 'no answer';
        if (Date.now() >= end) break;
        await sleep(3000);
    }
    const st = last ? String(last.status || '').toLowerCase() : '';
    const pct = last && Number.isFinite(Number(last.progress)) && Number(last.progress) > 0 ? ` (${Math.round(Number(last.progress) <= 1 ? Number(last.progress) * 100 : Number(last.progress))}%)` : '';
    const note = !last ? `TodayFiles accepted the link (upload ${id}) but its status check failed: ${bad || 'no answer'}`
        : st === 'ready' ? `TodayFiles says upload ${id} is ready but gave no video id yet`
            : `TodayFiles is still downloading it${pct} (upload ${id})`;
    return { state: 'pending', ref: id, note };
}

// ref = the upload id we got when the link was sent     look = only look, never send     wait = ms to wait for "ready" after sending
export async function ensureTodayFiles(key, { have, force, look, title, attempts, ref, wait }) {
    const W = Number.isFinite(Number(wait)) ? Number(wait) : 8000;
    if (ref && !force) {
        const w = await tfWait(key, ref, 0, { title });
        if (w.auth) return w;
        if (w.state === 'ready' || w.state === 'pending') return w;
        if (look && w.state === 'failed') return w;
        // gone / failed -> the copy we hold below, else a fresh one
    }
    if (have && !force) {
        const st = await todayFilesStatus(key, have);
        if (st === 'ready' || st === 'pending' || st === 'unknown') return { state: st === 'unknown' ? 'pending' : st, code: have, kept: true };
    }
    let last = look ? { state: 'none' } : { state: 'failed', error: 'No source link for this file' };
    for (let i = 0; i < attempts.length; i++) {
        const url = attempts[i].url;
        let id = null;
        const old = force ? null : await tfFindUpload(key, url);
        if (old) {
            const st = String(old.status || '').toLowerCase();
            if (st === 'ready' && tfVideoId(old)) return { state: 'ready', code: tfVideoId(old), ref: old.id, via: attempts[i].via, adopted: true };
            if (st === 'fetching' || st === 'ready') { const w = await tfWait(key, old.id, look ? 0 : W, { title, since: tfTime(old) }); w.via = attempts[i].via; if (w.state !== 'failed' && w.state !== 'gone') return w; last = w; continue; }
            if (look) { last = { state: 'failed', ref: old.id, error: 'TodayFiles could not download this link', retryable: old.can_retry !== false }; continue; }
            if (st === 'failed' && old.can_retry !== false) {
                const rt = await tf('/url-uploads/' + encodeURIComponent(old.id) + '/retry', key, { method: 'POST', body: '{}' }).catch(() => null);
                if (rt && rt.ok) id = old.id;
            }
        }
        if (look) continue; // nothing of ours on the host: never send from a look
        if (!id) {
            let made = null, cut = false;
            try { made = await tf('/url-uploads', key, { method: 'POST', body: JSON.stringify({ url, title: String(title || '').slice(0, 200) || undefined }) }, 30000); }
            catch (e) { cut = true; last = { state: 'failed', error: 'TodayFiles: ' + net(e), retryable: true }; }
            if (cut) {
                // no answer does not mean "not created": look for the upload before trying anything else
                const f = await tfFindUpload(key, url);
                if (f && f.id) id = f.id; else continue;
            } else {
                const o = tfUpload(made.data);
                if (!made.ok || !o.id) {
                    const bad = made.status === 401 || made.status === 403;
                    last = { state: 'failed', error: bad ? 'TodayFiles refused the API key (' + why(made) + '). Manage Sites > TodayFiles > API key' : 'TodayFiles: ' + why(made), retryable: !bad && made.status !== 400 && made.status !== 422 };
                    if (bad) return last;
                    continue;
                }
                id = o.id;
                if (String(o.status || '').toLowerCase() === 'ready' && tfVideoId(o)) return { state: 'ready', code: tfVideoId(o), ref: id, via: attempts[i].via };
            }
        }
        const w = await tfWait(key, id, W, { title, since: Date.now() - 20000 });
        w.via = attempts[i].via;
        if (w.state !== 'failed' && w.state !== 'gone') return w;
        last = w.state === 'gone' ? { state: 'pending', ref: id, note: w.note } : w;
        if (w.state === 'gone') return last;
        if (w.retryable === false) return w;
    }
    if (last.state === 'gone') return { state: 'pending', ref: last.ref, note: last.note || 'TodayFiles cannot find the upload yet' };
    return last;
}


// -------------------- DropLoad --------------------
// API: https://dropload.co/api/...?key=...   upload by link: GET /upload/url?key=&url=  -> { status: 200, result: { filecode } }  (the host then fetches the file itself)
// check: GET /file/info?key=&file_code=  (canplay)     queue: GET /file/url_uploads?key=  (status / progress of the links it is fetching)
// The file name comes from the END of the link, so the fast Worker link (/d/<id>/<file name>) is the right source (the old "?id=..&up=1" link has no name).
const DL_API = (process.env.DROPLOAD_API || 'https://dropload.co/api').replace(/\/+$/, '');
const dlq = (path, key, params = {}, ms) => call(`${DL_API}${path}?${new URLSearchParams({ key, ...params })}`, { method: 'GET', headers: { Accept: 'application/json' } }, ms);
// XFileSharing style: HTTP 200 with { status: 200 | 400 | 403 ..., msg }
const dlOk = (r) => r.ok && (r.data.status === undefined || Number(r.data.status) === 200);
const dlWhy = (r) => `HTTP ${Number(r.data.status) || r.status}${r.data.msg ? ': ' + text(r.data.msg).slice(0, 140) : ''}`;
const dlBadKey = (r) => r.status === 401 || r.status === 403 || Number(r.data.status) === 401 || Number(r.data.status) === 403 || /invalid.*key|wrong.*key|key.*invalid/i.test(text(r.data.msg));
const BAD_DL_KEY = 'DropLoad refused the API key. Manage Sites > DropLoad > API key (dropload.co > My Account > API key)';

function dlQueue(r) {
    const res = r && r.data ? r.data.result : null;
    const list = Array.isArray(res) ? res : (res && (Array.isArray(res.queue) ? res.queue : (Array.isArray(res.files) ? res.files : (Array.isArray(res.requests) ? res.requests : []))));
    return Array.isArray(list) ? list : [];
}
const dlCode = (x) => String((x && (x.file_code || x.filecode || x.code)) || '');

async function dropStatus(key, code) {
    try {
        const r = await dlq('/file/info', key, { file_code: code });
        if (!r.ok) return 'unknown';
        if (dlBadKey(r)) return 'unknown';
        const f = Array.isArray(r.data.result) ? r.data.result[0] : null;
        if (!f) return Number(r.data.status) === 200 ? 'gone' : 'unknown';
        if (Number(f.status) === 404 || /not found|no such|wrong/i.test(text(f.msg))) return 'gone';
        if (String(f.canplay) === '1' || f.canplay === true) return 'ready';
        // not playable yet: is the link still being fetched, or did that fail?
        const q = await dlq('/file/url_uploads', key, { file_code: code }).catch(() => null);
        const e = q && q.ok ? dlQueue(q).find((x) => dlCode(x) === code) : null;
        if (e && /error|fail/i.test(String(e.status || ''))) return 'failed';
        return 'pending';
    } catch (e) { return 'unknown'; }
}

// the link was sent before but the answer was lost: it is in the host's queue under the same address
async function dropFind(key, url, skipCode) {
    try {
        const r = await dlq('/file/url_uploads', key, {});
        if (!dlOk(r)) return null;
        const want = urlKey(url);
        const hits = dlQueue(r).filter((x) => x && urlKey(x.remote_url || x.url) === want && dlCode(x) && dlCode(x) !== String(skipCode || ''));
        if (!hits.length) return null;
        const live = hits.find((x) => !/error|fail/i.test(String(x.status || '')));
        return live ? { code: dlCode(live), status: String(live.status || '') } : null;
    } catch (e) { return null; }
}

export async function ensureDropLoad(key, { have, force, look, attempts }) {
    const dead = have ? String(have) : ''; // the copy we hold is gone/failed: a queue entry for that same code is not a new copy
    if (have && !force) {
        const st = await dropStatus(key, have);
        if (st === 'ready' || st === 'pending' || st === 'unknown') return { state: st === 'unknown' ? 'pending' : st, code: have, kept: true };
        // gone / failed -> a fresh copy below
    }
    let last = look ? { state: 'none' } : { state: 'failed', error: 'No source link for this file' };
    for (let i = 0; i < attempts.length; i++) {
        const url = attempts[i].url;
        if (!force) {
            const old = await dropFind(key, url, dead);
            if (old) return { state: 'pending', code: old.code, via: attempts[i].via, adopted: true, note: 'DropLoad is already fetching it' };
        }
        if (look) continue; // a look never sends
        let r = null, cut = false;
        try { r = await dlq('/upload/url', key, { url }, 30000); } catch (e) { cut = true; last = { state: 'failed', error: 'DropLoad: ' + net(e), retryable: true }; }
        if (cut) {
            const f = await dropFind(key, url, dead); // no answer does not mean "not queued"
            if (f) return { state: 'pending', code: f.code, via: attempts[i].via, adopted: true };
            continue;
        }
        if (dlBadKey(r)) return { state: 'failed', error: BAD_DL_KEY, retryable: false };
        const code = r.data && r.data.result && (r.data.result.filecode || r.data.result.file_code);
        if (!dlOk(r) || !code) {
            const f = await dropFind(key, url, dead); // a bad answer does not prove the link was not queued
            if (f) return { state: 'pending', code: f.code, via: attempts[i].via, adopted: true };
            last = { state: 'failed', error: 'DropLoad: ' + dlWhy(r), retryable: r.status !== 400 };
            continue;
        }
        return { state: 'pending', code: String(code), via: attempts[i].via, note: 'DropLoad is fetching the file' };
    }
    return last;
}

// -------------------- VikingFile --------------------
// API: https://vikingfile.com/api   "user" = the account's user hash (Manage Sites > VikingFile > key).
//   link upload: GET /get-server -> { server }, then POST <server> (form: link, user, name) -> { name, size, hash, url }   (answers when the file is saved: can be slow)
//   check: POST /check-file { hash } -> { exist }        list: POST /list-files { user, page } -> { files: [{ hash, name }], maxPages }
// Without a user hash VikingFile still goes through PDLink (nothing changes).
const VK_API = (process.env.VIKINGFILE_API || 'https://vikingfile.com/api').replace(/\/+$/, '');
async function vkPost(url, fields, ms) {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, String(v));
    return call(url, { method: 'POST', body: form, headers: { Accept: 'application/json' } }, ms);
}
const vkName = (s) => String(s || '').trim().toLowerCase();

async function vkCheck(hash) {
    try {
        const r = await vkPost(`${VK_API}/check-file`, { hash }, 12000);
        if (!r.ok) return 'unknown';
        const d = r.data || {};
        if (d.exist === undefined && d.exists === undefined) return 'unknown';
        const ex = d.exist !== undefined ? d.exist : d.exists;
        return ex === true || ex === 'true' || ex === 1 || ex === '1' ? 'ready' : 'gone';
    } catch (e) { return 'unknown'; }
}

// finds a file of this account by its name (the name we sent with the link)
async function vkFindByName(user, name) {
    const want = vkName(name);
    if (!want) return null;
    const seen = new Set();
    let pages = 1;
    try {
        for (let n = 0, page = 1; n < 6 && page >= 1 && page <= pages; n++) {
            if (seen.has(page)) break;
            seen.add(page);
            const r = await vkPost(`${VK_API}/list-files`, { user, page }, 10000);
            if (!r.ok || !Array.isArray(r.data.files)) return null;
            const hit = r.data.files.filter((f) => f && f.hash && vkName(f.name) === want);
            if (hit.length) return String(hit.sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')))[0].hash);
            pages = Number(r.data.maxPages) || 1;
            // first pages, then the last ones (the list may start with the oldest files)
            page = n < 2 ? page + 1 : (n === 2 ? pages : page - 1);
        }
    } catch (e) { /* no answer */ }
    return null;
}

export async function ensureVikingFile(key, { have, force, look, title, attempts }) {
    if (have && !force) {
        const st = await vkCheck(have);
        if (st === 'ready' || st === 'unknown') return { state: st === 'unknown' ? 'pending' : st, code: have, kept: true };
        // gone -> a fresh copy below
    }
    if (!force) {
        const found = await vkFindByName(key, title); // a copy of this name is already there (also what a slow upload leaves behind)
        if (found) return { state: 'ready', code: found, adopted: true };
    }
    if (look) return { state: 'none' };
    let last = { state: 'failed', error: 'No source link for this file' };
    for (let i = 0; i < attempts.length; i++) {
        let server = '';
        try {
            const g = await call(`${VK_API}/get-server`, { method: 'GET', headers: { Accept: 'application/json' } }, 10000);
            server = g.ok && g.data && g.data.server ? String(g.data.server) : '';
            if (!server) { last = { state: 'failed', error: 'VikingFile: no upload server (' + why(g) + ')', retryable: true }; continue; }
        } catch (e) { last = { state: 'failed', error: 'VikingFile: ' + net(e), retryable: true }; continue; }
        try {
            const r = await vkPost(server, { link: attempts[i].url, user: key, name: String(title || '').slice(0, 250) }, 38000 * SCALE);
            const hash = r.data && (r.data.hash || (r.data.url && String(r.data.url).split('/').filter(Boolean).pop()));
            if (hash) return { state: 'ready', code: String(hash), via: attempts[i].via };
            const bad = r.status === 401 || r.status === 403;
            last = { state: 'failed', error: 'VikingFile: ' + (bad ? 'refused the user hash (' + why(r) + ')' : (r.data.error && typeof r.data.error === 'string' ? r.data.error.slice(0, 140) : why(r))), retryable: !bad };
            if (bad) return last;
        } catch (e) {
            // no answer in time = VikingFile is most likely still saving the file: never send it again, the site looks by name
            if (e && (e.name === 'TimeoutError' || e.name === 'AbortError')) return { state: 'pending', via: attempts[i].via, note: 'VikingFile is still saving it (the site looks again by itself)' };
            last = { state: 'failed', error: 'VikingFile: ' + net(e), retryable: true };
        }
    }
    return last;
}

// the Repair check: 'ok' | 'dead' | 'pending' | 'unknown'
export async function checkDirectHost(server, key, code, title) {
    const st = server === 'filesunny' ? await fileSunnyStatus(key, code, title)
        : server === 'dropload' ? await dropStatus(key, code)
            : server === 'vikingfile' ? await vkCheck(code)
                : await todayFilesStatus(key, code);
    if (st === 'ready') return 'ok';
    if (st === 'gone' || st === 'failed') return 'dead';
    if (st === 'pending') return 'pending';
    return 'unknown';
}

// -------------------- Vidara: find a copy that is already there --------------------
// Vidara downloads the whole file before it answers /upload/url, so a slow answer used to be cut off: the file landed on Vidara but its code
// never reached us. Vidara's own file list (video/list, partial `title` match, up to 200 per page) is used to find it again.
// Vidara names the file from the link it downloaded, so the title can differ from our name: spaces may come back as %20, the extension may be
// gone, a long name may be cut. So the match ignores case/symbols/%XX/extension and also accepts a cut-off name. As a last resort (recover look
// after a send) the ONE new video that appeared since the send and belongs to no other file is taken.
const VIDARA_API = 'https://api.vidara.so/v1';
const EXT = /\.(mkv|mp4|avi|mov|wmv|flv|webm|m4v|ts|mts|m2ts|3gp|mpg|mpeg|ogv|zip)$/i;
const norm = (s) => String(s || '').toLowerCase().replace(EXT, '').replace(/[^a-z0-9]+/g, '');
const safeDec = (s) => { try { return decodeURIComponent(String(s)); } catch (e) { return String(s); } };
const vNames = (s) => {
    const raw = String(s || '');
    const out = new Set([norm(raw), norm(safeDec(raw)), norm(safeDec(safeDec(raw))), norm(raw.replace(/%[0-9a-f]{2}/gi, ''))]);
    out.delete('');
    return [...out];
};
const vOk = (v) => v && v.filecode && !/^(blocked|error)$/i.test(String(v.status || ''));
const vTime = (v) => Date.parse(String(v.uploaded || '').replace(' ', 'T')) || Date.parse(v.uploaded || '') || 0;
const vNewest = (a, b) => vTime(b) - vTime(a) || (Number(b.vid_id) || 0) - (Number(a.vid_id) || 0);

async function vidaraList(key, title, page = 1) {
    try {
        const q = `api_key=${encodeURIComponent(key)}&limit=200&page=${page}${title ? '&title=' + encodeURIComponent(title) : ''}`;
        const r = await call(`${VIDARA_API}/video/list?${q}`, { method: 'GET', headers: { Accept: 'application/json' } }, 12000);
        if (!r.ok) return null;
        const d = r.data || {};
        const res = d.result || d.data || {};
        const list = Array.isArray(res.videos) ? res.videos : (Array.isArray(res.files) ? res.files : (Array.isArray(d.videos) ? d.videos : (Array.isArray(res) ? res : [])));
        return { list, pages: Number(res.total_pages) || 1 };
    } catch (e) { return null; }
}

// opts.since  = time (ms) the file was sent to Vidara; opts.claimed(code) -> true when another file already uses that code (both only for the last-resort match)
export async function vidaraFind(key, fileName, opts = {}) {
    const base = String(fileName || '').replace(EXT, '').trim();
    if (!key || base.length < 3) return null;
    const want = vNames(fileName);
    if (!want.length) return null;
    const queries = [base.slice(0, 100)];
    const tok = (safeDec(base).match(/[A-Za-z0-9]{4,}/) || [])[0];
    if (tok && tok.toLowerCase() !== base.toLowerCase()) queries.push(tok);
    queries.push(''); // newest videos, no filter (the title filter itself may not match a re-written name)
    const seen = new Map();
    let answered = false;
    for (const q of queries) {
        const got = await vidaraList(key, q);
        if (!got) continue;
        answered = true;
        for (const v of got.list) if (vOk(v)) seen.set(String(v.filecode), v);
        const all = [...seen.values()];
        const exact = all.filter((v) => vNames(v.title).some((t) => want.includes(t)));
        if (exact.length) return String(exact.sort(vNewest)[0].filecode);
        // a name that the host cut short (or one that we cut): one is the start of the other
        const w0 = want[0];
        const cut = all.filter((v) => vNames(v.title).some((t) => t.length >= 12 && w0.length >= 12 && (w0.startsWith(t) || t.startsWith(w0))));
        if (cut.length) return String(cut.sort(vNewest)[0].filecode);
        if (q === '' && got.pages > 1 && opts.since) {
            // the list may start with the oldest videos: look at the last page too
            const last = await vidaraList(key, '', got.pages);
            if (last) for (const v of last.list) if (vOk(v)) seen.set(String(v.filecode), v);
        }
    }
    if (answered && opts.since && typeof opts.claimed === 'function') {
        const from = Number(opts.since) - 5 * 60 * 1000;
        const fresh = [...seen.values()].filter((v) => vTime(v) >= from);
        if (fresh.length === 1 && !(await opts.claimed(String(fresh[0].filecode)))) return String(fresh[0].filecode);
    }
    return null;
}


// -------------------- shared by /api/direct and Check & repair --------------------
const driveIdIn = (s) => {
    const m = String(s || '').match(/\/d\/([\w-]{15,})|[?&]id=([\w-]{15,})/);
    return m ? (m[1] || m[2]) : null;
};
// the title the host shows + the links it may download from (fast Worker link first, direct Google Drive link as the backup)
export function sourceAttempts(file, origin) {
    const did = driveIdIn(file.original_url);
    const title = String(file.name || '').trim() || (did ? `Drive file ${did.slice(0, 8)}` : 'Untitled');
    const attempts = [];
    const base = fastBase(origin);
    if (base) attempts.push({ via: 'worker', url: `${base}/d/${encodeURIComponent(file.id)}/${encodeURIComponent(title)}` });
    if (did) attempts.push({ via: 'drive', url: `https://drive.usercontent.google.com/download?id=${did}&export=download&confirm=t` });
    return { title, attempts };
}
export const DIRECT_RUN = { filesunny: ensureFileSunny, todayfiles: ensureTodayFiles, dropload: ensureDropLoad, vikingfile: ensureVikingFile };
// only look at what the host already has for this file (nothing is ever sent): { state: 'ready' | 'pending' | 'none' | 'failed', code?, note? }
export function lookDirect(server, key, opts) {
    return DIRECT_RUN[server](key, { ...opts, look: true, wait: 0 });
}
