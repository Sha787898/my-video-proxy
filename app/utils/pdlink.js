// PDLink: temporary download links.
// PDLink has no permanent share page. Its API makes a link that works for 1 hour (GET /api/v2/link) and tells which mirrors are ready (GET /api/v2/check).
// So the site asks for a fresh link each time somebody opens a PDLink download. The API key stays in the Cloudflare Worker (PDLINK_API_KEY); the
// site only talks to the Worker with the site secret, the same way the upload does.

const WORKER_URL = process.env.WORKER_URL || 'https://multiserver-worker.shabidalhasan.workers.dev';

export const PD_NAMES = { gofile: 'GoFile', pixeldrain: 'Pixeldrain', vikingfile: 'VikingFile', buzzheavier: 'BuzzHeavier', cloud: 'Cloud' };

// a saved PDLink code is the share id (older uploads may hold a whole share link: https://<old domain>/g/<id>)
export function pdShareId(code) {
    const c = String(code || '').trim();
    if (!c) return '';
    if (/^https?:\/\//i.test(c)) return (c.match(/\/g\/([A-Za-z0-9_-]{4,64})/) || [])[1] || '';
    return /^[A-Za-z0-9_-]{4,64}$/.test(c) ? c : '';
}

const memo = new Map(); // share id -> { at, out }  (the Worker keeps its own copy too; this one spares a trip when the same page is opened again and again)

// links = false: only "which mirrors are ready" (Repair). Answer: { ok, status, active: [ids], links: [{ id, url }], waiting: [ids] } or { ok: false, error, detail }
export async function askPdlink(shareId, links = true) {
    const share = pdShareId(shareId);
    if (!share) return { ok: false, error: 'bad', detail: 'No PDLink share id' };
    const hit = memo.get(`${share}|${links ? 1 : 0}`);
    if (hit && Date.now() - hit.at < (links ? 240000 : 30000)) return hit.out;
    const secret = process.env.SITE_SECRET;
    if (!secret) return { ok: false, error: 'setup', detail: 'SITE_SECRET is not set in Vercel' };
    try {
        const r = await fetch(WORKER_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Site-Secret': secret },
            body: JSON.stringify({ action: 'pdlink', share, links: !!links }),
            cache: 'no-store',
            signal: AbortSignal.timeout(25000),
        });
        let j = null;
        try { j = await r.json(); } catch (e) { j = null; }
        if (!j || typeof j !== 'object' || typeof j.ok !== 'boolean') {
            return { ok: false, error: 'worker', detail: r.status === 401 ? 'The Worker did not accept the site secret (SITE_SECRET must be the same in Vercel and the Worker)' : `The Worker answered HTTP ${r.status}; deploy the newest worker/multiserver-worker.js` };
        }
        const out = j.ok ? j : { ok: false, error: /^PDLink:/.test(String(j.error || '')) ? 'pdlink' : 'worker', detail: String(j.error || 'failed') };
        if (out.ok && (!links || (out.links && out.links.length))) { if (memo.size > 200) memo.clear(); memo.set(`${share}|${links ? 1 : 0}`, { at: Date.now(), out }); }
        return out;
    } catch (e) {
        return { ok: false, error: 'worker', detail: 'The Worker did not answer' };
    }
}
