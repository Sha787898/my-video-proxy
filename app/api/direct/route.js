import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { parseProfiles } from '../../utils/profiles';
import { SERVERS, DIRECT_HOSTS } from '../../utils/mirrors';
import { ensureFileSunny, ensureTodayFiles, ensureDropLoad, ensureVikingFile, fastBase } from '../../utils/directHosts';

// FileSunny + TodayFiles + DropLoad + VikingFile mirrors. The host downloads the video itself from a link we give it, so nothing passes through Vercel:
//   1st choice: your fast Worker link  (<fast Worker>/d/<file id>/<name>  - Server B, no Drive quota; address from DL_WORKER_URL or NEXT_PUBLIC_DL_BASE)
//   backup    : the direct Google Drive link
// Settings (Manage Sites > the server's card): API key (+ custom domain, used when the page is shown).
// Called from the background queue, Check & repair and the file page: POST { fileId, server, profile, force, look }   (look = only look for a copy, never send the link again)
//   -> { skipped: true, reason }                         nothing to do (no key / switched off / not in the profile)
//   -> { ok: true, state: 'ready' | 'pending', saved }   saved = the Play ID is now stored on the file
//   -> { ok: false, state: 'failed', error }
export const maxDuration = 60;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const driveIdOf = (s) => {
    const m = String(s || '').match(/\/d\/([\w-]{15,})|[?&]id=([\w-]{15,})/);
    return m ? (m[1] || m[2]) : null;
};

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

        const { data: rows } = await supabase.from('settings').select('key, value').eq('user_id', u.user.id).in('key', [`${server}_api_key`, `${server}_active`, 'upload_profiles']);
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

        const did = driveIdOf(file.original_url);
        const title = String(file.name || '').trim() || (did ? `Drive file ${did.slice(0, 8)}` : 'Untitled');
        const attempts = [];
        const DL_BASE = fastBase(new URL(request.url).origin);
        if (DL_BASE) attempts.push({ via: 'worker', url: `${DL_BASE}/d/${encodeURIComponent(file.id)}/${encodeURIComponent(title)}` });
        if (did) attempts.push({ via: 'drive', url: `https://drive.usercontent.google.com/download?id=${did}&export=download&confirm=t` });
        if (!attempts.length && !cur) return NextResponse.json({ error: 'No source link for this file' }, { status: 400 });

        const run = { filesunny: ensureFileSunny, todayfiles: ensureTodayFiles, dropload: ensureDropLoad, vikingfile: ensureVikingFile }[server];
        const result = await run(key, { have: cur ? String(cur.code) : '', force: !!body.force, look: !!body.look, title, attempts, idem: file.id });

        // the Play ID is kept like every other server's code (the domain is added when the page is shown)
        if (result.code && result.state !== 'failed') {
            if (!cur || String(cur.code) !== String(result.code)) {
                // other background jobs (Vidara ...) write this row too: read it fresh, add our code, and check it is still there afterwards
                let saved = false, saveErr = '';
                for (let i = 0; i < 4 && !saved; i++) {
                    const { data: fresh } = await supabase.from('files').select('mirrors').eq('id', file.id).maybeSingle();
                    const base = (fresh && Array.isArray(fresh.mirrors) ? fresh.mirrors : mirrors).filter((m) => m && m.id !== server);
                    base.push({ id: server, name, type: SERVERS[server].type, code: String(result.code) });
                    const { error: se } = await supabase.from('files').update({ mirrors: base }).eq('id', file.id);
                    if (se) { saveErr = se.message; break; }
                    await new Promise((r) => setTimeout(r, 600));
                    const { data: chk } = await supabase.from('files').select('mirrors').eq('id', file.id).maybeSingle();
                    saved = !!(chk && Array.isArray(chk.mirrors) && chk.mirrors.some((m) => m && m.id === server && String(m.code) === String(result.code)));
                }
                if (!saved) return NextResponse.json({ ok: false, error: 'Could not save: ' + (saveErr || 'the row kept changing, try again'), retryable: true }, { status: 500 });
            }
            return NextResponse.json({ ok: true, state: result.state, saved: true, code: result.code, via: result.via || null, play: result.play || '' });
        }
        if (result.state === 'pending') return NextResponse.json({ ok: true, state: 'pending', saved: false, via: result.via || null, note: result.note || '' });
        return NextResponse.json({ ok: false, state: 'failed', error: result.error || `${name} failed`, retryable: result.retryable !== false }, { status: 502 });
    } catch (e) {
        return NextResponse.json({ error: e.message || 'Internal Server Error' }, { status: 500 });
    }
}
