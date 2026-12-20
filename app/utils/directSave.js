// Small helpers shared by /api/direct and Check & repair (FileSunny / TodayFiles / DropLoad / VikingFile mirrors).
import { SERVERS } from './mirrors';

// the host's own id of what we sent ("vid_.." for FileSunny, the upload id for TodayFiles) is kept in the settings table until the Play ID is confirmed,
// so every later look is exact and never sends the link again
export const refKey = (fileId, server) => `dref_${fileId}_${server}`;
export function parseRef(v) {
    if (!v) return '';
    try { const o = JSON.parse(v); return o && typeof o.ref === 'string' ? o.ref.slice(0, 80) : ''; } catch (e) { return String(v).slice(0, 80); }
}
export async function setRef(supabase, userId, fileId, server, ref) {
    try { await supabase.from('settings').upsert({ user_id: userId, key: refKey(fileId, server), value: JSON.stringify({ ref: String(ref).slice(0, 80), at: Date.now() }) }, { onConflict: 'user_id,key' }); } catch (e) { /* best effort */ }
}
export async function clearRef(supabase, userId, fileId, server) {
    try { await supabase.from('settings').delete().eq('user_id', userId).eq('key', refKey(fileId, server)); } catch (e) { /* best effort */ }
}
// FileSunny: is the Play ID the video id without "vid_"?  learned from finished videos: 'same' | 'diff'
export async function setLearned(supabase, userId, server, value, current) {
    if (!value || value === current) return;
    try { await supabase.from('settings').upsert({ user_id: userId, key: `${server}_idmap`, value }, { onConflict: 'user_id,key' }); } catch (e) { /* best effort */ }
}

// the Play ID is kept like every other server's code (the domain is added when the page is shown)
// other background jobs (Vidara ...) write this row too: read it fresh, add our code, and check it is still there afterwards
export async function saveMirrorCode(supabase, file, server, code) {
    const sv = SERVERS[server];
    let saved = false, err = '';
    for (let i = 0; i < 4 && !saved; i++) {
        const { data: fresh } = await supabase.from('files').select('mirrors').eq('id', file.id).maybeSingle();
        const base = (fresh && Array.isArray(fresh.mirrors) ? fresh.mirrors : (Array.isArray(file.mirrors) ? file.mirrors : [])).filter((m) => m && m.id !== server);
        base.push({ id: server, name: sv.name, type: sv.type, code: String(code) });
        const { error: se } = await supabase.from('files').update({ mirrors: base }).eq('id', file.id);
        if (se) { err = se.message; break; }
        await new Promise((r) => setTimeout(r, 600));
        const { data: chk } = await supabase.from('files').select('mirrors').eq('id', file.id).maybeSingle();
        saved = !!(chk && Array.isArray(chk.mirrors) && chk.mirrors.some((m) => m && m.id === server && String(m.code) === String(code)));
    }
    return { saved, err };
}
