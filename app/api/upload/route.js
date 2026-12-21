import { NextResponse } from 'next/server';
import { embedBase } from '../../utils/embedOrigin';
import { createClient } from '@supabase/supabase-js';
import { SERVERS, PDLINK_SERVERS, KEY_MAP, DEFAULT_ACTIVE, DIRECT_HOSTS, buildMirror, resolveMirrors, domainsFromSettings } from '../../utils/mirrors';
import { vidaraFind, fastBase } from '../../utils/directHosts';
import { parseProfiles, PROFILES_KEY } from '../../utils/profiles';
import { parseQuality } from '../../utils/quality';

// Vercel-এ অনেক লিংক একসাথে দিলে timeout এড়াতে (বিল্ড এরর দিলে এই লাইনটা মুছে দিন)
export const maxDuration = 60;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Vercel Environment Variables-এ সেট করুন:
//   WORKER_URL   = https://multiserver-worker.shabidalhasan.workers.dev
//   SITE_SECRET  = (একটা লম্বা random লেখা; Worker-এও একই SITE_SECRET দিন)
const WORKER_URL = process.env.WORKER_URL || 'https://multiserver-worker.shabidalhasan.workers.dev';
const SITE_SECRET = process.env.SITE_SECRET;

// Worker-এর result-এ কিছু সার্ভারের নাম আলাদা
const RESULT_KEY = {
    filepress: 'fp_id',
    streamp2p: 'p2p_task',
    player4me: 'p4me_task',
    upnshare: 'upn_task',
    rpmshare: 'rpmshare_task',
    streamtape: 'streamtape_task',
};
const STATUS_KEY = {
    streamp2p: 'p2p_status',
    player4me: 'p4me_status',
    upnshare: 'upn_status',
    rpmshare: 'rpmshare_status',
    streamtape: 'streamtape_status',
};

// settings-এ `${id}_active` সেভ না থাকলে ডিফল্ট: utils/mirrors.js (DEFAULT_ACTIVE)

function formatSize(sizeVal) {
    const bytes = parseInt(sizeVal, 10);
    if (!bytes || Number.isNaN(bytes)) return 'Unknown Size';
    return bytes > 1024 * 1024 * 1024
        ? (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB'
        : (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

export async function POST(request) {
    try {
        // ---------- 1) লগইন যাচাই (Supabase JWT) ----------
        const authHeader = request.headers.get('authorization') || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
        if (!token) {
            return NextResponse.json({ error: 'Not logged in. Please login again.' }, { status: 401 });
        }

        // ইউজারের নিজের token দিয়ে client => RLS ঠিকভাবে কাজ করে
        const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            global: { headers: { Authorization: `Bearer ${token}` } },
        });
        const { data: userData, error: userErr } = await supabase.auth.getUser(token);
        if (userErr || !userData?.user) {
            return NextResponse.json({ error: 'Session expired. Please login again.' }, { status: 401 });
        }
        const userId = userData.user.id;

        if (!SITE_SECRET) {
            return NextResponse.json({ error: 'SITE_SECRET is not set in Vercel environment variables.' }, { status: 500 });
        }

        // ---------- 2) লিংক ----------
        const body = await request.json();
        const { links } = body;
        // the instant-link flow (/api/queue) already made the file row and its MultiServer id; mirror results go to that same id
        const wantId = typeof body.fileId === 'string' && /^[a-z0-9]{6,12}$/.test(body.fileId) ? body.fileId : null;
        if (!links || typeof links !== 'string' || links.trim() === '') {
            return NextResponse.json({ error: 'No links provided' }, { status: 400 });
        }
        const linkArray = links
            .split('\n')
            .map((l) => l.trim())
            .filter((l) => l.length > 0 && !l.includes('1xxxxxxx') && !l.includes('2xxxxxxx'));
        if (linkArray.length === 0) {
            return NextResponse.json({ error: 'Please enter valid Google Drive links' }, { status: 400 });
        }

        // ---------- 3) ইউজারের সব সেটিং পড়ে Worker config বানানো ----------
        const { data: rows, error: setErr } = await supabase
            .from('settings')
            .select('key, value')
            .eq('user_id', userId);
        if (setErr) {
            return NextResponse.json({ error: 'Could not read settings: ' + setErr.message }, { status: 500 });
        }
        const get = (k) => rows?.find((r) => r.key === k)?.value || '';

        let activeServers = Object.keys(DEFAULT_ACTIVE).filter((id) => {
            const saved = get(`${id}_active`);
            return saved === '' ? DEFAULT_ACTIVE[id] : saved === 'true';
        });

        // an upload profile (Manage Sites) overrides the ON/OFF switches: only its own servers receive the upload
        let profileUsed = null;
        const profileId = typeof body.profile === 'string' ? body.profile.slice(0, 12) : '';
        if (profileId && profileId !== 'default') {
            const prof = parseProfiles(get(PROFILES_KEY)).find((p) => p.id === profileId);
            if (!prof) {
                return NextResponse.json({ error: 'Upload profile not found. Open Manage Sites and check your profiles.' }, { status: 400 });
            }
            const ids = prof.servers.filter((id) => id in DEFAULT_ACTIVE || id === 'vidshared');
            if (ids.length === 0) {
                return NextResponse.json({ error: `Profile "${prof.name}" has no servers. Pick servers for it in Manage Sites.` }, { status: 400 });
            }
            activeServers = ids.filter((id) => id in DEFAULT_ACTIVE); // VidShared has its own route (/api/vidshared)
            profileUsed = prof;
        }

        // PDLink master switch (Manage Sites > PDLink box): OFF = the five PDLink hosts are not asked at all
        // (VikingFile still goes on by itself when its own user hash is saved; that does not use PDLink)
        const pdlinkOff = get('pdlink_active') === 'false';
        if (pdlinkOff) activeServers = activeServers.filter((id) => !PDLINK_SERVERS.includes(id) || (id === 'vikingfile' && !!get('vikingfile_api_key')));

        const keys = {};
        for (const [id, workerKey] of Object.entries(KEY_MAP)) {
            if (DIRECT_HOSTS.includes(id)) continue; // FileSunny / TodayFiles / DropLoad keys stay on the site (they are used by /api/direct)
            const v = get(`${id}_api_key`);
            if (v) keys[workerKey] = v;
        }
        const mixEmail = get('mixdrop_email');
        if (mixEmail) keys.mixdrop_email = mixEmail;
        const stLogin = get('streamtape_login');
        if (stLogin) keys.streamtape_login = stLogin;

        // phase: 'main' = every server except the slow/limited ones, 'serial' = only those (one file at a time, from the queue); default 'all'
        const SERIAL_SERVERS = ['vidara'];
        const phase = body.phase === 'main' || body.phase === 'serial' ? body.phase : 'all';
        // repair tool: upload ONLY these servers (the rest are not touched, so nothing is uploaded twice); `force` = retry even if a link exists
        const onlyList = Array.isArray(body.only) ? body.only.map((x) => String(x)) : null;
        const forceList = Array.isArray(body.force) ? body.force.map((x) => String(x)) : [];
        if (onlyList) activeServers = activeServers.filter((id) => onlyList.includes(id));
        if (phase === 'main') activeServers = activeServers.filter((id) => !SERIAL_SERVERS.includes(id));
        if (phase === 'serial') activeServers = activeServers.filter((id) => SERIAL_SERVERS.includes(id));
        // FileSunny / TodayFiles are uploaded by /api/direct (the site talks to their API), never by the Worker
        // VikingFile goes direct only when its user hash is saved; otherwise it stays in the PDLink group
        const isDirect = (id) => DIRECT_HOSTS.includes(id) && (id !== 'vikingfile' || !!get('vikingfile_api_key'));
        const directWanted = activeServers.filter(isDirect);
        activeServers = activeServers.filter((id) => !isDirect(id));
        // recover = only look for copies that are already on Vidara (nothing is sent again)
        const recoverOnly = body.recover === true;
        // when the look-only call was made: a new Vidara video that appeared after this time (and belongs to no other file) may be this file's copy
        const sinceMs = Number(body.since) > Date.now() - 3 * 24 * 3600 * 1000 && Number(body.since) <= Date.now() ? Number(body.since) : 0;
        const requestStart = Date.now();
        // does another file already use this Vidara code? (when the look fails, answer yes: then nothing is taken by guess)
        const vidaraClaimed = async (code) => {
            try {
                let { data, error } = await supabase.from('files').select('id, mirrors').order('created_at', { ascending: false }).limit(150);
                if (error) ({ data, error } = await supabase.from('files').select('id, mirrors').limit(300));
                if (error || !Array.isArray(data)) return true;
                return data.some((f) => f.id !== wantId && Array.isArray(f.mirrors) && f.mirrors.some((m) => m && m.id === 'vidara' && String(m.code) === String(code)));
            } catch (e) { return true; }
        };
        if ((phase !== 'all' || directWanted.length > 0) && activeServers.length === 0) {
            return NextResponse.json({ success: true, skipped: true, files: [], errors: [] });
        }

        if (activeServers.length === 0) {
            return NextResponse.json({ error: 'কোনো সার্ভার চালু নেই। Manage Sites থেকে অন্তত একটা সার্ভার ON করুন।' }, { status: 400 });
        }

        // কোন সার্ভার চালু আছে কিন্তু key নেই (ব্যবহারকারীকে জানানোর জন্য)
        const missingKeys = activeServers.filter(
            (id) => KEY_MAP[id] && !keys[KEY_MAP[id]] && !PDLINK_SERVERS.includes(id)
        );

        const config = { servers: activeServers, keys };

        // ---------- 4) প্রতিটি লিংক Worker-এ (সমান্তরালে) ----------
        const DL_BASE = (process.env.NEXT_PUBLIC_DL_BASE || process.env.NEXT_PUBLIC_DL_WORKER || '').replace(/\/+$/, '');
        const processLink = async (link) => {
            // for the fast Worker link (Vidara etc. download from it: path ends with the file name, so the title comes through)
            // and for "which servers do we already hold a code for" (so a re-run only retries what is missing)
            const single = linkArray.length === 1 && wantId;
            let have = [];
            let prevRow = null;
            if (single) {
                try {
                    const { data: prev0 } = await supabase.from('files').select('mirrors, name, size').eq('id', wantId).maybeSingle();
                    prevRow = prev0 || null;
                    if (prev0 && Array.isArray(prev0.mirrors)) have = prev0.mirrors.filter((m) => m && m.code).map((m) => m.id);
                } catch (e) { /* ignore */ }
            }

            // ---- Vidara: look for a copy that is ALREADY on Vidara (found by its name) before anything is sent ----
            // Vidara downloads the whole file before it answers, so a slow answer used to be cut off: the file was on Vidara but its code never
            // reached the site (and a blind second send made another copy). A copy that is already there is simply taken over.
            const vKey = keys[KEY_MAP.vidara] || process.env.VIDARA_API_KEY || '';
            let workerServers = activeServers;
            const adopted = {};
            if (single && vKey && workerServers.includes('vidara') && !have.includes('vidara') && prevRow && prevRow.name && (recoverOnly || !forceList.includes('vidara'))) {
                const found = await vidaraFind(vKey, prevRow.name, recoverOnly && sinceMs ? { since: sinceMs, claimed: vidaraClaimed } : {});
                if (found) { adopted.vidara = found; workerServers = workerServers.filter((x) => x !== 'vidara'); }
            }
            if (recoverOnly) workerServers = workerServers.filter((x) => x !== 'vidara');

            let resData = {};
            if (workerServers.length === 0 && single && prevRow) {
                // nothing for the Worker to do (the copy was just found, or only a look was asked): use what the file row already knows
                resData = { status: 'success', data: { id: wantId, title: prevRow.name, size: null, sizeText: prevRow.size, results: {}, fromDb: true } };
            } else {
                const FAST = fastBase(new URL(request.url).origin) || DL_BASE;
                const linkConfig = { ...config, servers: workerServers, have, force: forceList, ...(FAST && single ? { fast: { base: FAST, id: wantId } } : {}) };
                let workerRes;
                try {
                    workerRes = await fetch(WORKER_URL, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Site-Secret': SITE_SECRET,
                        },
                        body: JSON.stringify({ driveUrl: link, uid: userId, config: linkConfig }),
                        signal: AbortSignal.timeout(55000),
                    });
                } catch (e) {
                    return { ok: false, original_url: link, error: 'Worker unreachable: ' + e.message };
                }

                try {
                    resData = await workerRes.json();
                } catch {
                    return { ok: false, original_url: link, error: `Worker returned invalid response (HTTP ${workerRes.status})` };
                }

                if (!workerRes.ok || resData.status !== 'success') {
                    return { ok: false, original_url: link, error: resData.message || `Worker error (HTTP ${workerRes.status})` };
                }
            }

            const info = resData.data || {};
            const results = info.results || {};
            Object.assign(results, adopted);
            // the Worker stopped waiting (or Vidara answered too slowly) but the file may be on Vidara by now: take its code
            if (vKey && activeServers.includes('vidara') && !recoverOnly && !adopted.vidara && !buildMirror('vidara', results.vidara) && info.title && !info.fromDb) {
                const late = await vidaraFind(vKey, info.title, { since: requestStart - 60000, claimed: vidaraClaimed });
                if (late) results.vidara = late;
            }

            const mirrors = [];
            const failed = [];
            for (const id of activeServers) {
                const m = buildMirror(id, results[RESULT_KEY[id] || id]);
                if (m) {
                    mirrors.push(m);
                } else {
                    const raw = results[RESULT_KEY[id] || id];
                    const stat = STATUS_KEY[id] ? results[STATUS_KEY[id]] : null;
                    const reason = typeof raw === 'string' && raw.startsWith('Failed')
                        ? raw
                        : (stat && String(stat).startsWith('Failed')
                            ? String(stat)
                            : (KEY_MAP[id] && !keys[KEY_MAP[id]]
                                ? 'API key missing'
                                : (SERVERS[id]?.type === 'stream' || SERVERS[id]?.type === 'task'
                                    ? 'No result (Worker-এ PROXY_WORKERS সেট আছে কি?)'
                                    : 'No result')));
                    failed.push({ id, name: SERVERS[id]?.name || id, reason });
                }
            }

            // PDLink-এর ৫টা সার্ভার একই share id দেয় (আলাদা আলাদা হোস্টের id নয়)।
            // তাই pixeldrain.com/u/<share id> এর মতো লিংক ভুল। সবগুলোকে একটা PDLink লিংকে একত্র করি।
            const pdMirrors = mirrors.filter((m) => PDLINK_SERVERS.includes(m.id));
            if (pdMirrors.length > 0) {
                const code = pdMirrors[0].code;
                for (const m of pdMirrors) {
                    mirrors.splice(mirrors.indexOf(m), 1);
                }
                mirrors.push({
                    id: 'pdlink',
                    name: 'PDLink (' + pdMirrors.map((m) => m.name).join(' / ') + ')',
                    type: 'download',
                    code,
                });
            }

            // PDLink: keep the last answer it gave, so the Repair window can say WHY a file is "not uploaded yet" (cleared again when PDLink works)
            try {
                const pdAsked = activeServers.filter((id) => PDLINK_SERVERS.includes(id));
                if (pdAsked.length) {
                    if (pdMirrors.length) {
                        await supabase.from('settings').delete().eq('user_id', userId).eq('key', 'pdlink_last_error');
                    } else {
                        const pf = failed.find((f) => PDLINK_SERVERS.includes(f.id));
                        const reason = String((pf && pf.reason) || 'No answer from PDLink').slice(0, 220);
                        await supabase.from('settings').upsert({ user_id: userId, key: 'pdlink_last_error', value: JSON.stringify({ at: new Date().toISOString(), reason }) }, { onConflict: 'user_id,key' });
                    }
                }
            } catch (e) { /* only a hint: never stops the upload */ }

            // আগে সফল হওয়া কিন্তু এবার Worker-এ না আসা লিংক (যেমন Vidara) মুছে না ফেলে রেখে দিই
            try {
                const fileId = (linkArray.length === 1 && wantId) || info.id;
                if (fileId) {
                    const { data: prev } = await supabase.from('files').select('mirrors').eq('id', fileId).maybeSingle();
                    if (prev && Array.isArray(prev.mirrors)) {
                        for (const pm of prev.mirrors) {
                            if (pm && pm.id && pm.code && !mirrors.some((m) => m.id === pm.id)) {
                                mirrors.push({ id: pm.id, name: pm.name, type: pm.type, code: pm.code });
                                const fi = failed.findIndex((f) => f.id === pm.id);
                                if (fi >= 0) failed.splice(fi, 1);
                            }
                        }
                    }
                }
            } catch (e) { /* ignore */ }

            if (info.pending || info.status === 'Processing') {
                failed.push({
                    id: 'pending',
                    name: 'কিছু সার্ভার',
                    reason: 'এখনো চলছে (বড় ফাইল) — ১-২ মিনিট পরে একই Drive লিংক আবার দিন, বাকি লিংক যোগ হবে',
                });
            }

            // দেখানোর জন্য বর্তমান ডোমেইন দিয়ে লিংক বানাই (ডাটাবেজে শুধু code যায়)
            const domains = domainsFromSettings(rows);
            domains.__origin = new URL(request.url).origin; // the PDLink link is this site's own address (/api/pdlink), so it needs the site address
            const resolved = resolveMirrors(mirrors, domains);

            // সেরা ডাউনলোড লিংক: আগে download-type, না থাকলে যেকোনো একটা
            // (a PDLink link is made fresh at every visit, so it is only the "best" link when nothing else exists)
            const bestDownload = resolved.find((m) => m.type === 'download' && !m.dynamic) || resolved.find((m) => m.type === 'stream') || resolved.find((m) => m.type === 'download') || null;
            const best = bestDownload?.url || null;

            const fileResult = {
                ok: true,
                id: (linkArray.length === 1 && wantId) || info.id || Math.random().toString(36).substring(2, 10),
                name: info.title || 'GDrive_Video.mp4',
                size: info.fromDb ? (info.sizeText || 'Unknown Size') : formatSize(info.size),
                status: resolved.some((m) => m.type !== 'task') ? 'Active' : 'Processing',
                download_link: best || 'Processing Mirror Links...',
                url: best || 'Processing Mirror Links...',
                original_url: link,
                already_exists: !!resData.exists,
                profile: profileUsed ? profileUsed.id : 'default',
                profile_name: profileUsed ? profileUsed.name : 'Default',
                mirrors: resolved,
                failed,
                results,
            };

            // ---------- Supabase-এ সেভ (সবসময়: ফাইল ম্যানেজার/embed/download এখান থেকেই পড়ে) ----------
            const siteOrigin = new URL(request.url).origin;
            const row = {
                id: fileResult.id,
                name: fileResult.name,
                size: fileResult.size,
                quality: parseQuality(fileResult.name).label || '', // read from the file name (HDR / DoVi / codec / source); nothing is guessed
                date: new Date().toISOString().split('T')[0],
                status: fileResult.status,
                download_link: best,
                // পুরনো টেবিলে `url` NOT NULL কলাম আছে, তাই সবসময় একটা মান দিই
                url: best || `${siteOrigin}/file/${fileResult.id}`,
                embed_url: `${embedBase(siteOrigin)}/embed/${fileResult.id}`,
                original_url: link,
                user_id: userId,
                profile: profileUsed ? profileUsed.id : 'default', // optional column (sql/5-profiles.sql); dropped automatically when the column does not exist
                mirrors, // শুধু {id,name,type,code}
            };
            // কোনো কলাম টেবিলে না থাকলে সেটা বাদ দিয়ে আবার চেষ্টা (বাকি তথ্য অন্তত সেভ হোক)
            const missingCols = [];
            let dbErr = null;
            for (let attempt = 0; attempt < 8; attempt++) {
                const res = await supabase.from('files').upsert([row], { onConflict: 'id' });
                dbErr = res.error;
                if (!dbErr) break;
                const m = (dbErr.message || '').match(/'([A-Za-z0-9_]+)' column/);
                if (m && m[1] in row && m[1] !== 'id') {
                    missingCols.push(m[1]);
                    delete row[m[1]];
                    continue;
                }
                break;
            }
            const requiredMissing = missingCols.filter((c) => c !== 'profile'); // 'profile' is optional
            if (requiredMissing.length > 0 && !dbErr) {
                dbErr = { message: `files টেবিলে এই কলামগুলো নেই: ${requiredMissing.join(', ')}। SQL চালিয়ে যোগ করুন (embed/download এর জন্য 'mirrors' জরুরি)।` };
            }
            if (dbErr) {
                console.error('Supabase save error:', dbErr.message);
                fileResult.db_error = dbErr.message;
            }

            return fileResult;
        };

        const all = await Promise.all(linkArray.map(processLink));
        const files = all.filter((r) => r.ok);
        const errors = all.filter((r) => !r.ok).map((r) => ({ link: r.original_url, error: r.error }));

        if (files.length === 0) {
            return NextResponse.json(
                { error: errors[0]?.error || 'Upload failed', errors },
                { status: 502 }
            );
        }

        return NextResponse.json({
            success: true,
            count: files.length,
            files,
            errors,
            missingKeys,
        });
    } catch (err) {
        console.error('Proxy Route Error:', err);
        return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
    }
}
