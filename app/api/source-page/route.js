import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { extrasOf, rememberPage } from '../../utils/playerConfig';

// The player tells us the exact page of the owner's site it is shown on, and we remember it for that file (sql/source-pages.sql),
// so the "Source" button of a shared direct download link (/file/<id>) can still open that page.
// Only same-origin requests from the player are answered, and only an exact page of one of the owner's listed sites (Player Settings > Source) is kept.
const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const reply = (status, body) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request) {
    let sameHost = false;
    try {
        const origin = request.headers.get('origin');
        sameHost = !!origin && new URL(origin).host === request.headers.get('host');
    } catch (e) { /* invalid origin */ }
    const site = request.headers.get('sec-fetch-site');
    if (!sameHost || (site && site !== 'same-origin')) return reply(403, { error: 'Forbidden' });

    let body;
    try { body = await request.json(); } catch (e) { return reply(400, { error: 'Bad request' }); }
    const id = String(body?.id || '').slice(0, 64);
    if (!/^[A-Za-z0-9_-]+$/.test(id)) return reply(400, { error: 'Bad request' });

    const { data: file, error } = await supabase.rpc('public_file', { p_id: id });
    if (error || !file) return reply(404, { error: 'Not found' });
    const page = rememberPage(String(body?.url || ''), extrasOf(file.config).sourceDomains);
    if (!page) return reply(200, { ok: false, why: 'page' }); // not one of the owner's pages: nothing is kept

    const { error: e2 } = await supabase.rpc('report_source_page', { p_id: id, p_url: page });
    return reply(200, e2 ? { ok: false, why: 'sql' } : { ok: true });
}

// Player Settings asks whether sql/source-pages.sql has been run (both functions exist)
export async function GET(request) {
    const site = request.headers.get('sec-fetch-site');
    if (site && site !== 'same-origin') return reply(403, { error: 'Forbidden' });
    const a = await supabase.rpc('get_source_page', { p_id: '_check' });
    const b = await supabase.rpc('report_source_page', { p_id: '_check', p_url: '' });
    return reply(200, { installed: !a.error && !b.error });
}
