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

async function fsV2Wait(key, id, waitMs, soft) {
    const end = Date.now() + waitMs * SCALE;
    let last = null, bad = '';
    while (true) {
        const g = await fs2('/videos/' + encodeURIComponent(id), key).catch((e) => ({ ok: false, status: 0, data: {}, e }));
        if (g.status === 401) return { state: 'failed', auth: true, error: BAD_FS_KEY, retryable: false };
        if (g.ok) {
            last = g.data; bad = '';
            const st = fsVideoState(last);
            if (st === 'ready') {
                let code = fsPlayCode(last);
                for (let i = 0; i < 2 && !code; i++) { // the player link can appear a moment after "ready"
                    await sleep(2500);
                    const g2 = await fs2('/videos/' + encodeURIComponent(id), key).catch(() => null);
                    if (g2 && g2.ok) { last = g2.data; code = fsPlayCode(last); }
                }
                if (code) return { state: 'ready', code, ref: id, play: last.playback && last.playback.url ? String(last.playback.url) : '' };
                return { state: 'failed', ref: id, retryable: false, error: 'FileSunny has the video but gave no player link (playback is empty). Open your FileSunny dashboard, set up the live player, then try again' };
            }
            if (st === 'failed' && !soft) return { state: 'failed', ref: id, retryable: true, error: String(last.status).toLowerCase() === 'disabled' ? 'FileSunny disabled this video' : 'FileSunny could not download this link' };
        } else bad = g.status ? why(g) : 'no answer';
        if (Date.now() >= end) break;
        await sleep(3000);
    }
    const note = last ? (fsVideoState(last) === 'failed' ? 'FileSunny has not confirmed the import yet (it may still finish by itself)' : `FileSunny is still downloading it${fsProgress(last)}`) : `FileSunny accepted the link (${id}) but its status check failed: ${bad || 'no answer'}`;
    return { state: 'pending', ref: id, note };
}

async function fsV2Import(key, url, title, waitMs, idemBase, force) {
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
        const w = await fsV2Wait(key, id, waitMs, soft);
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

async function fileSunnyFetch(key, url, title, waitMs, idem, force) {
    for (const v of fsOrder(key)) {
        const r = v === 'v2' ? await fsV2Import(key, url, title, waitMs, 'ms-' + hash(`${idem}|${url}|${title}`), force) : await fsV1Fetch(key, url, title, waitMs);
        if (!r.auth) return r;
    }
    return { state: 'failed', error: BAD_FS_KEY, retryable: false };
}

// attempts = [{ via, url }]: fast Worker link first, Drive link as the backup
export async function ensureFileSunny(key, { have, force, title, attempts, idem }) {
    if (have && !force) {
        const st = await fileSunnyStatus(key, have, title);
        if (st === 'ready' || st === 'pending' || st === 'unknown') return { state: st === 'unknown' ? 'pending' : st, code: have, kept: true };
        // gone / failed -> a fresh copy below
    }
    let last = { state: 'failed', error: 'No source link for this file' };
    for (let i = 0; i < attempts.length; i++) {
        last = await fileSunnyFetch(key, attempts[i].url, title, i === 0 && attempts.length > 1 ? 20000 : 28000, idem || title, !!force);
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

async function tfWait(key, id, waitMs) {
    const end = Date.now() + waitMs * SCALE;
    let last = null, bad = '';
    while (true) {
        const r = await tf('/url-uploads/' + encodeURIComponent(id), key).catch(() => ({ ok: false, status: 0, data: {} }));
        if (r.ok) {
            last = tfUpload(r.data); bad = '';
            const st = String(last.status || '').toLowerCase();
            if (st === 'ready' && last.video_id) return { state: 'ready', code: String(last.video_id), ref: id };
            if (st === 'failed') return { state: 'failed', ref: id, error: 'TodayFiles could not download this link' + (last.failure ? ': ' + text(last.failure.message || last.failure.code || last.failure).slice(0, 120) : ''), retryable: last.can_retry !== false };
        } else bad = r.status ? why(r) : 'no answer';
        if (Date.now() >= end) break;
        await sleep(3000);
    }
    const st = last ? String(last.status || '').toLowerCase() : '';
    const note = !last ? `TodayFiles accepted the link (upload ${id}) but its status check failed: ${bad || 'no answer'}`
        : st === 'ready' ? `TodayFiles says upload ${id} is ready but gave no video id yet`
            : `TodayFiles is still downloading it (upload ${id})`;
    return { state: 'pending', ref: id, note };
}

export async function ensureTodayFiles(key, { have, force, title, attempts }) {
    if (have && !force) {
        const st = await todayFilesStatus(key, have);
        if (st === 'ready' || st === 'pending' || st === 'unknown') return { state: st === 'unknown' ? 'pending' : st, code: have, kept: true };
    }
    let last = { state: 'failed', error: 'No source link for this file' };
    for (let i = 0; i < attempts.length; i++) {
        const url = attempts[i].url;
        const waitMs = i === 0 && attempts.length > 1 ? 22000 : 28000;
        let id = null;
        const old = force ? null : await tfFindUpload(key, url);
        if (old) {
            const st = String(old.status || '').toLowerCase();
            if (st === 'ready' && old.video_id) return { state: 'ready', code: String(old.video_id), ref: old.id, via: attempts[i].via, adopted: true };
            if (st === 'fetching' || st === 'ready') { const w = await tfWait(key, old.id, waitMs); w.via = attempts[i].via; if (w.state !== 'failed') return w; last = w; continue; }
            if (st === 'failed' && old.can_retry !== false) {
                const rt = await tf('/url-uploads/' + encodeURIComponent(old.id) + '/retry', key, { method: 'POST', body: '{}' }).catch(() => null);
                if (rt && rt.ok) id = old.id;
            }
        }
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
                if (String(o.status || '').toLowerCase() === 'ready' && o.video_id) return { state: 'ready', code: String(o.video_id), ref: id, via: attempts[i].via };
            }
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
export async function checkDirectHost(server, key, code, title) {
    const st = server === 'filesunny' ? await fileSunnyStatus(key, code, title) : await todayFilesStatus(key, code);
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
