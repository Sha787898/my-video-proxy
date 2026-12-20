import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { parseProfiles } from '../../utils/profiles';
import { SERVERS, DIRECT_HOSTS } from '../../utils/mirrors';
import { DIRECT_RUN, sourceAttempts } from '../../utils/directHosts';
import { refKey, parseRef, setRef, clearRef, setLearned, saveMirrorCode } from '../../utils/directSave';

// FileSunny + TodayFiles + DropLoad + VikingFile mirrors. The host downloads the video itself from a link we give it, so nothing passes through Vercel:
//   1st choice: your fast Worker link  (<fast Worker>/d/<file id>/<name>  - Server B, no Drive quota; address from DL_WORKER_URL or NEXT_PUBLIC_DL_BASE)
//   backup    : the direct Google Drive link
// Settings (Manage Sites > the server's card): API key (+ custom domain, used when the page is shown).
// The host keeps downloading + encoding by itself: the call returns within seconds (default wait for "ready" 8 s, body.wait up to 25 s) and the site looks again later
// with the saved ref (stored in the settings table until the Play ID is confirmed), so a slow host never blocks the queue.
// Called from the background queue, Check & repair and the file page: POST { fileId, server, profile, force, look, wait }   (look = only look for a copy, never send the link again)
//   -> { skipped: true, reason }                         nothing to do (no key / switched off / not in the profile)
//   -> { ok: true, state: 'ready' | 'pending', saved, note }   saved = the Play ID is now stored on the file
//   -> { ok: false, state: 'failed', error }
export const maxDuration = 60;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export async function POST(request) {
    try {
        const authHeader = request.headers.get('authorization') || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
        if (!token) return NextResponse.json({ error: 'Not logged in.' }, { status: 401 });
        const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: `Bearer ${token}` } } });
        const { data: u, error: ue } = await supabase.auth.getUser(token);
        if (ue || !u?.user) return NextResponse.json({ error: 'Session expired.' }, { status: 401 });

        const body = await request.json();
        const fileId = typeof body.fileId === 'string' && /^[a-z0-9]{6,12}$/.test(body.fileId) ? body.fileId : null;
        const server = typeof body.server === 'string' && DIRECT_HOSTS.includes(body.server) ? body.server : null;
        if (!fileId || !server) return NextResponse.json({ error: 'fileId / server missing' }, { status: 400 });
        const name = SERVERS[server].name;

        const { data: rows } = await supabase.from('settings').select('key, value').eq('user_id', u.user.id).in('key', [`${server}_api_key`, `${server}_active`, 'upload_profiles', `${server}_idmap`, refKey(fileId, server)]);
        const get = (k) => ((rows || []).find((r) => r.key === k) || {}).value || '';
        const key = get(`${server}_api_key`).trim();
        if (!key) return NextResponse.json({ skipped: true, reason: `No ${name} API key (Manage Sites > ${name} > Add API key)` });
        // an upload profile decides the servers; without one the ON/OFF switch decides (these servers start OFF)
        const profileId = typeof body.profile === 'string' ? body.profile.slice(0, 12) : '';
        if (profileId && profileId !== 'default') {
            const prof = parseProfiles(get('upload_profiles')).find((p) => p.id === profileId);
            if (prof && !prof.servers.includes(server)) return NextResponse.json({ skipped: true, reason: `${name} is not in this upload profile` });
        } else if (get(`${server}_active`) !== 'true') return NextResponse.json({ skipped: true, reason: `${name} is switched off` });

        const { data: file } = await supabase.from('files').select('id, name, original_url, mirrors').eq('id', fileId).eq('user_id', u.user.id).maybeSingle();
        if (!file) return NextResponse.json({ error: 'File not found' }, { status: 404 });
        const mirrors = Array.isArray(file.mirrors) ? file.mirrors.filter(Boolean) : [];
        const cur = mirrors.find((m) => m.id === server && m.code && !String(m.code).startsWith('Failed'));

        const { title, attempts } = sourceAttempts(file, new URL(request.url).origin);
        if (!attempts.length && !cur) return NextResponse.json({ error: 'No source link for this file' }, { status: 400 });

        const ref = parseRef(get(refKey(fileId, server)));
        const idmap = get(`${server}_idmap`);
        const wait = Math.max(0, Math.min(25000, Number.isFinite(Number(body.wait)) ? Number(body.wait) : 8000));
        const result = await DIRECT_RUN[server](key, { have: cur ? String(cur.code) : '', force: !!body.force, look: !!body.look, title, attempts, idem: file.id, ref, idmap, wait });
        // FileSunny: remember whether its Play ID equals the video id (learned from a finished video)
        if (result.learned) await setLearned(supabase, u.user.id, server, result.learned, idmap);

        // the Play ID is kept like every other server's code (the domain is added when the page is shown)
        if (result.code && result.state !== 'failed') {
            if (!cur || String(cur.code) !== String(result.code)) {
                const sv = await saveMirrorCode(supabase, file, server, result.code);
                if (!sv.saved) return NextResponse.json({ ok: false, error: 'Could not save: ' + (sv.err || 'the row kept changing, try again'), retryable: true }, { status: 500 });
            }
            // confirmed by the host -> the ref is not needed any more; a code taken early keeps its ref so that a later look can confirm it
            if (result.state === 'ready' && !result.early) { if (ref) await clearRef(supabase, u.user.id, file.id, server); }
            else if (result.ref && result.ref !== ref) await setRef(supabase, u.user.id, file.id, server, result.ref);
            return NextResponse.json({ ok: true, state: result.state, saved: true, code: result.code, via: result.via || null, play: result.play || '', note: result.note || '' });
        }
        if (result.state === 'pending' && result.ref && result.ref !== ref) await setRef(supabase, u.user.id, file.id, server, result.ref);
        else if (result.state === 'failed' && ref && !result.auth) await clearRef(supabase, u.user.id, file.id, server); // the video we knew is dead: the next round sends a fresh copy
        if (result.state === 'none') return NextResponse.json({ ok: true, state: 'pending', saved: false, via: null, note: `Nothing of this file on ${name} yet` });
        if (result.state === 'pending') return NextResponse.json({ ok: true, state: 'pending', saved: false, via: result.via || null, note: result.note || '' });
        return NextResponse.json({ ok: false, state: 'failed', error: result.error || `${name} failed`, retryable: result.retryable !== false }, { status: 502 });
    } catch (e) {
        return NextResponse.json({ error: e.message || 'Internal Server Error' }, { status: 500 });
    }
}
