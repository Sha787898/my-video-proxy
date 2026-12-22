import { NextResponse } from 'next/server';
import { askPdlink, PD_NAMES } from '../../utils/pdlink';

// Public. A visitor of the download page (or somebody who follows a copied PDLink link) gets a fresh temporary PDLink link here.
//   GET /api/pdlink?share=<share id>          -> { ok, links: [{ id, name, url }], waiting: [names] }
//   GET /api/pdlink?share=<share id>&go=1     -> redirects to the first ready link (this is the permanent link that is shown / copied for "PDLink")
// The API key is never here: the Worker holds it.
// (reads the request, so it is always dynamic: no route config needed with Cache Components)

const page = (title, text) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>${title}</title></head>`
    + `<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0f17;color:#e8ecf3;font-family:system-ui,sans-serif;text-align:center;padding:24px">`
    + `<div style="max-width:420px"><h1 style="font-size:20px;margin:0 0 10px">${title}</h1><p style="margin:0;color:#9aa6b8;line-height:1.5">${text}</p></div></body></html>`;

export async function GET(request) {
    const u = new URL(request.url);
    const share = (u.searchParams.get('share') || '').trim();
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(share)) return NextResponse.json({ ok: false, error: 'Bad share id' }, { status: 400 });
    const out = await askPdlink(share, true);
    // &hide=gofile,cloud : hosts the owner switched off in Manage Sites ("Show on pages") are not offered
    const hide = new Set(String(u.searchParams.get('hide') || '').split(',').map((x) => x.trim()).filter((x) => PD_NAMES[x]));
    const links = out.ok ? (out.links || []).filter((l) => !hide.has(l.id)).map((l) => ({ id: l.id, name: PD_NAMES[l.id] || l.id, url: l.url })) : [];

    if (u.searchParams.get('go')) {
        if (links[0]) return new NextResponse(null, { status: 302, headers: { Location: links[0].url, 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' } });
        const pending = out.ok;
        return new NextResponse(
            pending ? page('Almost ready', 'PDLink is still copying this file to its servers. Please try again in a minute.') : page('Not available right now', 'This download could not be prepared. Please try again later.'),
            { status: pending ? 202 : 503, headers: { 'content-type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } }
        );
    }
    return NextResponse.json(
        { ok: out.ok, links, waiting: out.ok ? (out.waiting || []).filter((id) => !hide.has(id)).map((id) => PD_NAMES[id] || id) : [], status: out.ok ? out.status || '' : '', error: out.ok ? '' : 'This download could not be prepared right now.' },
        { headers: { 'Cache-Control': 'no-store' } }
    );
}
