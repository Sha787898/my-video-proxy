// ==========================================================================
// সব সার্ভারের লিংক বানানোর একটাই জায়গা.
// ডাটাবেজে শুধু code সেভ হয় (url নয়); লিংক বানানো হয় দেখানোর সময়,
// বর্তমান ডোমেইন সেটিং দিয়ে। তাই Manage Sites-এ ডোমেইন বদলালেই
// আগের সব ফাইলের লিংক নিজে থেকে নতুন ডোমেইনে হয়ে যায়।
// ==========================================================================

// এই ৫টা সার্ভার Worker-এ PDLink দিয়ে যায় (আলাদা key লাগে না)
export const PDLINK_SERVERS = ['gofile', 'pixeldrain', 'vikingfile', 'buzzheavier', 'mega'];

// settings-এ `${id}_active` সেভ না থাকলে এই ডিফল্ট (কোন সার্ভার চালু ধরা হবে)
export const DEFAULT_ACTIVE = {
    vidmoly: true, abyss: true, gcloud: true, pixeldrain: true,
    vikingfile: false, gofile: false, voe: false, sendnow: false, streamhg: false,
    earnvids: false, turboviplay: false, dropload: false, ruby: false, byse: false,
    mixdrop: false, buzzheavier: false, mega: false,
    vidara: false, filepress: false, streamp2p: false, player4me: false,
    upnshare: false, rpmshare: false, streamtape: false,
    filesunny: false, todayfiles: false,
};

// FileSunny / TodayFiles / DropLoad / VikingFile are NOT sent through the upload Worker: the site talks to their API itself (app/api/direct), one file at a time from the background queue.
// (VikingFile only when its user hash is saved in Manage Sites; without it VikingFile keeps going through PDLink as before.)
// Vidara is also one-at-a-time (it downloads the whole file before it answers).
export const DIRECT_HOSTS = ['filesunny', 'todayfiles', 'dropload', 'vikingfile'];
export const SERIAL_SERVERS = ['vidara', ...DIRECT_HOSTS];

// manage-sites server id -> the key name the upload Worker expects (also used by the Check & repair tool: add a new server HERE and in SERVERS)
export const KEY_MAP = {
    voe: 'voe_key',
    sendnow: 'sendnow_key',
    streamhg: 'streamhg_key',
    earnvids: 'earnvids_key',
    vidmoly: 'vidmoly_key',
    turboviplay: 'turboviplay_key',
    dropload: 'dropload_key',
    ruby: 'ruby_key',
    byse: 'byse_key',
    abyss: 'abyss_key',
    gcloud: 'gcloud_key',
    mixdrop: 'mixdrop_key',
    vidara: 'vidara_key',
    filepress: 'filepress_key',
    streamp2p: 'p2p_key',
    player4me: 'p4me_key',
    upnshare: 'upnshare_key',
    rpmshare: 'rpmshare_key',
    streamtape: 'streamtape_key',
    filesunny: 'filesunny_key',
    todayfiles: 'todayfiles_key',
};

// PDLink has no permanent share page (its API makes 1-hour links): see resolveMirror and app/utils/pdlink.js


// {c} = Worker থেকে পাওয়া code/id
//   type 'stream'   => প্লেয়ার/embed হয়
//   type 'download' => শুধু ডাউনলোড/স্টোরেজ লিংক
// ✅ = নিশ্চিত, ⚠️ = আন্দাজ (সার্ভারের ড্যাশবোর্ডে নিজের embed লিংক দেখে মিলিয়ে নিন)
export const SERVERS = {
    vidmoly:     { name: 'Vidmoly',      type: 'stream',   host: 'https://vidmoly.org',        view: '/w/{c}', embed: '/embed-{c}.html' }, // ✅
    // Abyss also gives a download row ("Abyss (download)"): https://download.openx.xyz/?v=<code>. Change the download domain in Manage Sites > Abyss > Set download link
    abyss:       { name: 'Abyss',        type: 'stream',   host: 'https://player.abyssplayer.com', view: '/{c}', embed: '/{c}', dlHost: 'https://download.openx.xyz' }, // ✅
    voe:         { name: 'VOE',          type: 'stream',   host: 'https://voe.sx',             view: '/{c}',   embed: '/e/{c}' },          // ✅
    mixdrop:     { name: 'MixDrop',      type: 'stream',   host: 'https://mixdrop.ag',         view: '/f/{c}', embed: '/e/{c}' },          // ✅
    streamhg:    { name: 'StreamHG',     type: 'stream',   host: 'https://hgcloud.to',       view: '/{c}',   embed: '/e/{c}.html' }, // ⚠️
    earnvids:    { name: 'EarnVids',     type: 'stream',   host: 'https://morencius.com',       view: '/{c}',   embed: '/embed/{c}' }, // ⚠️
    dropload:    { name: 'DropLoad',     type: 'stream',   host: 'https://dropload.io',        view: '/{c}',   embed: '/embed-{c}.html' }, // ⚠️
    ruby:        { name: 'Ruby',         type: 'stream',   host: 'https://streamruby.com',     view: '/{c}',   embed: '/embed-{c}.html' }, // ⚠️
    byse:        { name: 'Byse',         type: 'stream',   host: 'https://byse.sx',            view: '/{c}',   embed: '/e/{c}' },          // ⚠️
    turboviplay: { name: 'TurboViPlay',  type: 'stream',   host: 'https://turboviplay.com',    view: '/{c}',   embed: '/embed/{c}' },      // ⚠️
    pixeldrain:  { name: 'Pixeldrain',   type: 'download', host: 'https://pixeldrain.com',     view: '/u/{c}' },                           // ✅
    gofile:      { name: 'GoFile',       type: 'download', host: 'https://gofile.io',          view: '/d/{c}' },                           // ✅
    vikingfile:  { name: 'VikingFile',   type: 'download', host: 'https://vikingfile.com',     view: '/f/{c}' },                           // ⚠️
    buzzheavier: { name: 'BuzzHeavier',  type: 'download', host: 'https://buzzheavier.com',    view: '/{c}' },                             // ⚠️
    sendnow:     { name: 'Send.now',     type: 'download', host: 'https://send.now',           view: '/{c}' },                             // ⚠️
    mega:        { name: 'Cloud',        type: 'download', host: '',                           view: '{c}' },
    gcloud:      { name: 'Google Cloud', type: 'download', host: '',                           view: '{c}' },
    vidara:      { name: 'Vidara',       type: 'stream',   host: 'https://vidara.so',          view: '/v/{c}', embed: '/e/{c}' },      // ✅ view (docs), ⚠️ embed
    // VidShared: the player link is set in Manage Sites (VidShared > Set player link), e.g. https://your-player.com/e  (or with {code} in it)
    vidshared:   { name: 'VidShared',   type: 'stream',   host: '',                           view: '/{c}',   embed: '/{c}' },
    filepress:   { name: 'Filepress',    type: 'download', host: 'https://filebee.xyz',        view: '/file/{c}' },                        // ⚠️

    // FileSunny / TodayFiles: the watch page is the embed page (host/{c}); `dl` makes a second row (host/download/{c}) that is listed as a download link.
    // Change the domain any time in Manage Sites > Set custom domain: every old file follows.
    filesunny:   { name: 'FileSunny',    type: 'stream',   host: 'https://filesunny-play.com', view: '/{c}',   embed: '/{c}', dl: '/download/{c}' }, // ✅ (links from the owner)
    todayfiles:  { name: 'TodayFiles',   type: 'stream',   host: 'https://todayfiles-play.com', view: '/{c}',  embed: '/{c}', dl: '/download/{c}' }, // ✅ (links from the owner)

    // type 'task' = রিমোট-আপলোড শুরু হয়েছে, Worker শুধু task id পায়; চূড়ান্ত ভিডিও লিংক হোস্টের স্ট্যাটাস API দিয়ে পরে আনতে হয়
    streamp2p:   { name: 'StreamP2P',    type: 'task',     host: 'https://streamp2p.com',      view: '' },
    player4me:   { name: 'Player4Me',    type: 'task',     host: 'https://player4me.com',      view: '' },
    upnshare:    { name: 'UpnShare',     type: 'task',     host: 'https://upnshare.com',       view: '' },
    rpmshare:    { name: 'RPMShare',     type: 'task',     host: 'https://rpmshare.com',       view: '' },
    streamtape:  { name: 'Streamtape',   type: 'task',     host: 'https://streamtape.com',     view: '' },
};

const isUrl = (s) => /^https?:\/\//i.test(String(s || ''));

// "vidmoly.org", "https://vidmoly.org/" যেকোনোটা => "https://vidmoly.org"
export function normDomain(d) {
    let x = String(d || '').trim().replace(/\/+$/, '');
    if (!x) return '';
    if (!/^https?:\/\//i.test(x)) x = 'https://' + x;
    return x;
}

// settings-এর সারি [{key,value}] থেকে { vidmoly_domain: '...', ... } বানায়
export function domainsFromSettings(rows) {
    const out = {};
    for (const r of rows || []) {
        if (r && typeof r.key === 'string' && r.key.endsWith('_domain') && r.value) out[r.key] = r.value;
    }
    return out;
}

// ডাটাবেজে রাখার জন্য: শুধু id/name/type/code (কোনো url নয়). ব্যর্থ হলে null
export function buildMirror(serverId, rawCode) {
    const cfg = SERVERS[serverId];
    if (!cfg) return null;
    if (rawCode === null || rawCode === undefined) return null;
    const code = String(rawCode).trim();
    if (!code || code.startsWith('Failed')) return null;
    return { id: serverId, name: cfg.name, type: cfg.type, code };
}

// দেখানোর জন্য: বর্তমান ডোমেইন দিয়ে url ও embed বানায়
export function resolveMirror(m, domains = {}) {
    const code = String(m.code ?? '').trim();

    if (m.id === 'pdlink') {
        // PDLink has no permanent share page: its API makes a link that lasts 1 hour. So the "PDLink" link is this site's own /api/pdlink address,
        // which asks PDLink for a fresh link each time it is opened (the download page asks the same way and lets the visitor pick a mirror).
        // Only if PDLink ever gives a permanent page: Manage Sites > PDLink > domain, written with {code}  (https://x.com/s/{code})  and it is used as written.
        const custom = normDomain(domains.pdlink_domain);
        const shareId = isUrl(code) ? ((code.match(/\/g\/([A-Za-z0-9_-]{4,64})/) || [])[1] || '') : code;
        if (custom && custom.includes('{code}') && shareId) return { ...m, url: custom.replace('{code}', encodeURIComponent(shareId)), embed: null };
        if (!shareId) return { ...m, url: isUrl(code) ? code : '', embed: null };
        const origin = String((domains && domains.__origin) || (typeof window !== 'undefined' && window.location ? window.location.origin : '') || process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/+$/, '');
        return { ...m, url: `${origin}/api/pdlink?share=${encodeURIComponent(shareId)}&go=1`, dynamic: true, share: shareId, embed: null };
    }

    const cfg = SERVERS[m.id];
    if (!cfg) return { ...m, url: m.url || code, embed: m.embed || null };

    const custom = normDomain(domains[`${m.id}_domain`]);
    if (m.id === 'vidshared' && custom.includes('{code}')) {
        const u = custom.replace('{code}', encodeURIComponent(code));
        return { ...m, url: u, embed: u };
    }
    const host = custom || cfg.host || '';
    const embedHost = custom || cfg.embedHost || cfg.host || '';
    const fill = (tpl) => tpl.replace('{c}', code);

    if (cfg.type === 'task') {
        return { ...m, name: `${cfg.name} (⏳ task ${code})`, url: host, embed: null };
    }

    const viewPath = fill(cfg.view);
    return {
        ...m,
        // a server with no host yet (VidShared before its player link is set) gives no link instead of a broken "/code"
        url: isUrl(code) ? code : (!host && viewPath.startsWith('/') ? '' : `${host}${viewPath}`),
        embed: cfg.type === 'stream' && cfg.embed && !isUrl(code) && embedHost ? `${embedHost}${fill(cfg.embed)}` : null,
    };
}

// The download link of FileSunny / TodayFiles. Manage Sites > Set download link:
//   https://download.example.xyz/?v={code}   -> used as written          https://download.example.xyz/?v=   -> the code is added at the end
//   https://download.example.xyz              -> https://download.example.xyz/?v=<code>      https://x.com/d  -> https://x.com/d/<code>
export function dlLinkFrom(dl, rawCode) {
    const code = encodeURIComponent(String(rawCode).trim());
    if (dl.includes('{code}')) return dl.replace('{code}', code);
    if (/[?&][\w.-]+=$/.test(dl)) return dl + code;
    let path = '';
    try { path = new URL(dl).pathname; } catch (e) { path = ''; }
    return !path || path === '/' ? `${dl}/?v=${code}` : `${dl}/${code}`;
}

// hidden = server ids the owner switched off in Manage Sites ("Show on pages"): their links (old ones too) are left out of the download page and the player.
// The links stay saved; switching the server on again brings them back. Repair / upload call this without `hidden`, so they still see everything.
// PDLink's own hosts (GoFile, Pixeldrain, VikingFile, BuzzHeavier, Cloud/MEGA) are hidden one by one inside the PDLink row (`hide` = their PDLink ids).
export const PD_HOST_ID = { gofile: 'gofile', pixeldrain: 'pixeldrain', vikingfile: 'vikingfile', buzzheavier: 'buzzheavier', mega: 'cloud' };
export function resolveMirrors(list, domains = {}, hidden = null) {
    const out = [];
    const off = Array.isArray(hidden) && hidden.length ? new Set(hidden.map(String)) : null;
    const pdOff = off ? Object.keys(PD_HOST_ID).filter((k) => off.has(k)).map((k) => PD_HOST_ID[k]) : [];
    for (const m of Array.isArray(list) ? list : []) {
        if (off && m && off.has(String(m.id))) continue;
        if (off && m && m.id === 'pdlink' && pdOff.length >= Object.keys(PD_HOST_ID).length) continue; // every PDLink host is switched off
        out.push(pdOff.length && m && m.id === 'pdlink' ? withPdHide(resolveMirror(m, domains), pdOff) : resolveMirror(m, domains));
        // VidShared also gives a multi-quality download: shown as its own download link once "Set download link" is filled in Manage Sites
        // servers with a `dl` path (FileSunny, TodayFiles) or a `dlHost` (Abyss) also give their download page as its own download row
        const sc = m && SERVERS[m.id];
        if (sc && (sc.dl || sc.dlHost) && m.code && !isUrl(m.code) && !String(m.code).startsWith('Failed')) {
            const host = normDomain(domains[`${m.id}_domain`]) || sc.host || '';
            const own = normDomain(domains[`${m.id}_dl_domain`]); // your own download page, e.g. https://download.example.xyz/?v={code}
            const dlUrl = own ? dlLinkFrom(own, m.code) : (sc.dlHost ? dlLinkFrom(sc.dlHost, m.code) : (host ? `${host}${sc.dl.replace('{c}', String(m.code).trim())}` : ''));
            if (dlUrl) out.push({ id: `${m.id}_dl`, name: `${sc.name} (download)`, type: 'download', code: m.code, url: dlUrl, embed: null });
        }
        if (m && m.id === 'vidshared' && m.code && domains.vidshared_dl_domain) {
            const dl = normDomain(domains.vidshared_dl_domain);
            const code = encodeURIComponent(String(m.code).trim());
            const url = dl.includes('{code}') ? dl.replace('{code}', code) : `${dl}/${code}`;
            out.push({ id: 'vidshared_dl', name: 'VidShared (multi-quality download)', type: 'download', code: m.code, url, embed: null });
        }
    }
    return out;
}
function withPdHide(r, pdOff) {
    if (!r || !r.dynamic || !r.url) return r;
    return { ...r, hide: pdOff, url: `${r.url}${r.url.includes('?') ? '&' : '?'}hide=${pdOff.join(',')}` };
}
// The owner's own server order (Manage Sites > Server order). Works on any list whose items have an `id`.
// Listed ids come first, in that order; servers that are not in the list keep their old order after them.
// A server's extra download row (VidShared, FileSunny, TodayFiles, Abyss: id ends with _dl) follows its server.
export function sortByOrder(list, order) {
    const arr = Array.isArray(list) ? list : [];
    if (!Array.isArray(order) || !order.length) return arr;
    const rank = (id) => {
        const base = String(id).endsWith('_dl') ? String(id).slice(0, -3) : id;
        const i = order.indexOf(base);
        return i < 0 ? 1e6 : i;
    };
    return arr.map((m, i) => ({ m, i })).sort((a, b) => (rank(a.m.id) - rank(b.m.id)) || (a.i - b.i)).map((x) => x.m);
}
