// ==========================================================================
// Player + download page settings, in ONE place.
//
//  - The admin page (/player-settings) saves { defaults, locked } as JSON in the `settings` table (key "player_config").
//  - public_file() hands that JSON to the embed page and the download page.
//  - A visitor's own choices live only in their browser (localStorage, overrides only), so a changed admin default reaches
//    everybody who has not chosen something themselves. A setting the admin LOCKED always uses the admin value.
// Plain JS, no React: safe to import from server and client components.
// ==========================================================================

import { MASCOT_IDS } from './mascots';

export const THEMES = [
    { id: 'red', name: 'Crimson', ac: '#e5383b', hi: '#ff6b73', rgb: '229,56,59', tint: '#ffc2c4' },
    { id: 'blue', name: 'Ocean', ac: '#3b7bf5', hi: '#6ba6ff', rgb: '59,123,245', tint: '#b9d3ff' },
    { id: 'green', name: 'Emerald', ac: '#10b981', hi: '#34d399', rgb: '16,185,129', tint: '#a7f3d0' },
    { id: 'violet', name: 'Violet', ac: '#8b5cf6', hi: '#a78bfa', rgb: '139,92,246', tint: '#ddd6fe' },
    { id: 'amber', name: 'Amber', ac: '#f59e0b', hi: '#fbbf24', rgb: '245,158,11', tint: '#fde68a' },
    { id: 'pink', name: 'Rose', ac: '#ec4899', hi: '#f472b6', rgb: '236,72,153', tint: '#fbcfe8' },
    { id: 'cyan', name: 'Cyan', ac: '#06b6d4', hi: '#22d3ee', rgb: '6,182,212', tint: '#a5f3fc' },
    { id: 'orange', name: 'Sunset', ac: '#f97316', hi: '#fb923c', rgb: '249,115,22', tint: '#fed7aa' },
    { id: 'indigo', name: 'Indigo', ac: '#6366f1', hi: '#818cf8', rgb: '99,102,241', tint: '#c7d2fe' },
    { id: 'teal', name: 'Teal', ac: '#14b8a6', hi: '#2dd4bf', rgb: '20,184,166', tint: '#99f6e4' },
    { id: 'gold', name: 'Gold', ac: '#c9992b', hi: '#e8be55', rgb: '201,153,43', tint: '#f3dfa2' },
    { id: 'steel', name: 'Steel', ac: '#64748b', hi: '#94a3b8', rgb: '100,116,139', tint: '#cbd5e1' },
];

// Base tone of the download page (the dark surfaces under the accent colour). Triplets are "r,g,b" so CSS can add its own alpha.
//   bg = page, top = top bar, btn = round buttons, panel = popups, c1/c2 = card gradient (top / bottom), deep = video tile
export const SURFACES = [
    { id: 'obsidian', name: 'Obsidian', note: 'True black', bg: '#050608', top: '4,5,8', btn: '14,15,19', panel: '9,10,13', c1: '18,19,24', c2: '8,9,12', deep: '3,4,6', line: 'rgba(255,255,255,.075)' },
    { id: 'midnight', name: 'Midnight', note: 'Classic navy', bg: '#0a0f18', top: '8,12,20', btn: '14,20,30', panel: '10,15,24', c1: '18,26,40', c2: '9,13,21', deep: '7,11,18', line: 'rgba(255,255,255,.08)' },
    { id: 'graphite', name: 'Graphite', note: 'Soft charcoal', bg: '#0e1013', top: '13,15,18', btn: '25,28,33', panel: '17,19,23', c1: '28,31,37', c2: '15,17,21', deep: '9,10,13', line: 'rgba(255,255,255,.085)' },
    { id: 'abyss', name: 'Abyss', note: 'Deep blue-black', bg: '#03060e', top: '3,6,14', btn: '11,17,30', panel: '6,10,20', c1: '11,19,37', c2: '4,8,18', deep: '2,4,10', line: 'rgba(130,170,255,.09)' },
    { id: 'plum', name: 'Plum', note: 'Violet-black', bg: '#09060f', top: '8,5,14', btn: '20,14,32', panel: '12,8,21', c1: '22,15,37', c2: '9,6,17', deep: '5,3,10', line: 'rgba(190,150,255,.09)' },
    { id: 'forest', name: 'Forest', note: 'Green-black', bg: '#050c09', top: '4,10,7', btn: '12,24,19', panel: '7,15,11', c1: '14,28,22', c2: '5,12,9', deep: '3,7,5', line: 'rgba(120,230,180,.08)' },
    { id: 'wine', name: 'Wine', note: 'Red-black', bg: '#0e0507', top: '13,5,8', btn: '28,12,17', panel: '17,8,11', c1: '30,13,19', c2: '12,5,8', deep: '7,3,5', line: 'rgba(255,140,150,.09)' },
];

// One-click looks: accent colour + base tone + 3D background together
export const TEMPLATES = [
    { id: 'cinema', name: 'Cinema', theme: 'red', surface: 'obsidian', bg: 'grid' },
    { id: 'noir', name: 'Noir Gold', theme: 'gold', surface: 'obsidian', bg: 'aurora' },
    { id: 'neon', name: 'Neon Night', theme: 'violet', surface: 'abyss', bg: 'warp' },
    { id: 'ocean', name: 'Ocean Deep', theme: 'blue', surface: 'abyss', bg: 'globe' },
    { id: 'studio', name: 'Emerald Studio', theme: 'green', surface: 'forest', bg: 'terrain' },
    { id: 'royal', name: 'Royal Plum', theme: 'indigo', surface: 'plum', bg: 'helix' },
    { id: 'sunset', name: 'Sunset', theme: 'orange', surface: 'wine', bg: 'tunnel' },
    { id: 'slate', name: 'Slate Pro', theme: 'cyan', surface: 'graphite', bg: 'cubes' },
];
export const LOADERS = [['ring', 'Ring'], ['dots', 'Dots'], ['bars', 'Bars'], ['pulse', 'Pulse'], ['orbit', 'Orbit']];
export const LOOKS = [['dark', 'Dark'], ['glass', 'Glass'], ['black', 'Black']];
export const WAITS = [[10, '10s'], [15, '15s'], [25, '25s'], [40, '40s']];
export const LEVELS = ['strict', 'relaxed', 'off'];
// download page / landing page: 3D background scene and the animated name
export const BGS = [['grid', 'Grid'], ['cubes', 'Cubes'], ['warp', 'Warp'], ['globe', 'Globe'], ['aurora', 'Aurora'], ['terrain', 'Terrain'], ['helix', 'Helix'], ['tunnel', 'Tunnel'], ['none', 'Off']];
export const BRANDS = [['shine', 'Shine'], ['flip', 'Flip'], ['tilt', 'Tilt 3D'], ['glow', 'Glow'], ['glitch', 'Glitch'], ['none', 'Still']];

// the values everybody gets when the admin has not set anything (the original red look)
export const FACTORY = {
    theme: 'red', customColor: '#e5383b', surface: 'obsidian', look: 'dark', loader: 'ring', anim: true,
    bg: 'grid', brand: 'shine', brandName: 'MultiServer',
    mascot: true, mascotChar: 'sana', mascotTalk: true,
    autoSwitch: false, autoSec: 15,
    block: true, guard: false, download: true, fullscreen: true, lock: true, party: false, title: true,
    sb: {},
};

// every setting the admin can control: key, label, description
export const SETTING_ROWS = {
    look: [
        { key: 'theme', label: 'Theme colour', desc: 'Colour of the player and the download page' },
        { key: 'surface', label: 'Background tone', desc: 'Base colour of the download page: true black, midnight, graphite ...' },
        { key: 'look', label: 'Panel style', desc: 'How the menus and buttons are drawn' },
        { key: 'loader', label: 'Loading animation', desc: 'Shown while a server loads' },
        { key: 'anim', label: 'Animations', desc: 'Panel, button and background motion' },
        { key: 'bg', label: '3D background', desc: 'Moving background of the download page' },
        { key: 'brand', label: 'Name animation', desc: 'Animated logo and name on the download page' },
        { key: 'mascot', label: 'Mascot', desc: 'A small animated helper character (download page and your dashboard pages)' },
    ],
    behave: [
        { key: 'block', label: 'Pop-up blocker', desc: 'Sandbox that blocks new tabs and redirects' },
        { key: 'guard', label: 'Redirect guard', desc: 'Asks before the page is left or reloaded' },
        { key: 'autoSwitch', label: 'Auto-switch server', desc: 'Moves on when a server does not work' },
        { key: 'download', label: 'Download link', desc: 'Shown in the server menu' },
        { key: 'fullscreen', label: 'Fullscreen button', desc: 'Shown on the top bar' },
        { key: 'lock', label: 'Lock button', desc: 'Shown on the top bar' },
        { key: 'party', label: 'Watch Party', desc: 'Shown on the top bar' },
        { key: 'title', label: 'Title overlay', desc: 'The "Now playing" badge' },
    ],
};

// locking one setting also locks the values that belong to it
const ALIAS = { customColor: 'theme', autoSec: 'autoSwitch', sb: 'block', mascotChar: 'mascot', mascotTalk: 'mascot' };
export const isLocked = (locked, key) => !!(locked && locked[ALIAS[key] || key]);

const BOOLS = ['mascot', 'mascotTalk', 'anim', 'autoSwitch', 'block', 'guard', 'download', 'fullscreen', 'lock', 'party', 'title'];
const HEX = /^#[0-9a-f]{6}$/i;

// keeps only known keys with valid values (works for admin config and for visitor overrides)
export function sanitize(obj) {
    const out = {};
    if (!obj || typeof obj !== 'object') return out;
    BOOLS.forEach((k) => { if (typeof obj[k] === 'boolean') out[k] = obj[k]; });
    if (obj.theme === 'custom' || THEMES.some((t) => t.id === obj.theme)) out.theme = obj.theme;
    if (typeof obj.customColor === 'string' && HEX.test(obj.customColor)) out.customColor = obj.customColor;
    if (SURFACES.some((x) => x.id === obj.surface)) out.surface = obj.surface;
    if (LOOKS.some(([k]) => k === obj.look)) out.look = obj.look;
    if (LOADERS.some(([k]) => k === obj.loader)) out.loader = obj.loader;
    if (BGS.some(([k]) => k === obj.bg)) out.bg = obj.bg;
    if (BRANDS.some(([k]) => k === obj.brand)) out.brand = obj.brand;
    if (MASCOT_IDS.includes(obj.mascotChar)) out.mascotChar = obj.mascotChar;
    if (typeof obj.brandName === 'string') {
        const n = obj.brandName.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24);
        if (n) out.brandName = n;
    }
    if (WAITS.some(([k]) => k === Number(obj.autoSec))) out.autoSec = Number(obj.autoSec);
    if (obj.sb && typeof obj.sb === 'object' && !Array.isArray(obj.sb)) {
        const sb = {};
        Object.keys(obj.sb).slice(0, 60).forEach((k) => { if (LEVELS.includes(obj.sb[k])) sb[String(k).slice(0, 40)] = obj.sb[k]; });
        out.sb = sb;
    }
    return out;
}

// Server settings that live in the same JSON (public_file already hands it to the pages), next to defaults/locked:
//   order         = the owner's own server order (list of server ids; the first one is shown first, number 01)
//   defaultPlayer = server id that opens first in the player ('' = automatic)
//   direct        = Direct (Fast) / HLS players on or off (default on)
//   vlcPlayer / vlcPage = the "Open in VLC" button in the player menu / on the download page (default on)
//   sourceDomains = the owner's own sites for the "Source" button of the download page (see pickSource)
//   hiddenServers = server ids switched off with "Show on pages" in Manage Sites: hidden from the download page and the player (old links too)
export function extrasOf(raw) {
    let o = raw;
    if (typeof raw === 'string') {
        try { o = JSON.parse(raw); } catch (e) { o = null; }
    }
    const order = o && Array.isArray(o.order) ? [...new Set(o.order.filter((x) => typeof x === 'string' && /^[a-z0-9_]{2,24}$/.test(x)))].slice(0, 60) : [];
    const defaultPlayer = o && typeof o.defaultPlayer === 'string' && /^[a-z0-9_]{2,24}$/.test(o.defaultPlayer) ? o.defaultPlayer : '';
    const direct = !(o && o.direct === false);
    const vlcPlayer = !(o && o.vlcPlayer === false); // "Open in VLC" in the player menu (default on)
    const vlcPage = !(o && o.vlcPage === false);     // "Play in VLC" button on the download page (default on)
    const sourceDomains = cleanSourceList(o && o.sourceDomains);
    const hiddenServers = o && Array.isArray(o.hiddenServers) ? [...new Set(o.hiddenServers.filter((x) => typeof x === 'string' && /^[a-z0-9_]{2,24}$/.test(x)))].slice(0, 80) : [];
    return { order, defaultPlayer, direct, vlcPlayer, vlcPage, sourceDomains, hiddenServers };
}

// ---- "Source" (download page): where the visitor goes back to ----
// The owner lists his OWN sites here (first line = the page visitors are sent to when the embed is on somebody else's site).
// The embed page tells the download page which page it was shown on (?src=...). If that page belongs to a listed site the Source button
// goes to that exact page; if it is another site (somebody else embedded the link) the button goes to the first listed site instead.
// Nothing is blocked: the video still plays everywhere, only the "back to the source" button is controlled. Empty list = no Source button.
const hostPart = (u) => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return ''; } };

// text / list -> clean list of https://host[/path] (max 10, no duplicates, no login details)
export function cleanSourceList(raw) {
    const parts = Array.isArray(raw) ? raw : String(raw || '').split(/[\s,]+/);
    const out = [];
    for (let x of parts) {
        x = String(x || '').trim();
        if (!x || x.length > 200) continue;
        if (!/^https?:\/\//i.test(x)) x = `https://${x}`;
        let u;
        try { u = new URL(x); } catch (e) { continue; }
        if (u.username || u.password || !/^[a-z0-9.-]+$/i.test(u.hostname) || !u.hostname.includes('.')) continue;
        const path = u.pathname.replace(/\/+$/, '');
        const clean = `https://${u.hostname.toLowerCase()}${u.port && u.port !== '443' ? `:${u.port}` : ''}${path}`;
        if (!out.includes(clean)) out.push(clean);
        if (out.length >= 10) break;
    }
    return out;
}

// src = the page the embed was shown on (may be missing or forged: it is only ever followed when it belongs to a listed site)
// stored = the page where the player of this file was last seen on one of the owner's sites (database, see /api/source-page); it is what a shared
//          direct download link (no src at all) or an embed on somebody else's site leads to
// answer: null (feature off) or { url, host, own } where own = the exact page of a listed site, else the first listed site
// order: exact own page from src > stored own page > own site address from src (home) > first listed site
export function pickSource(src, list, stored) {
    const sites = Array.isArray(list) ? list : [];
    if (!sites.length) return null;
    const ownPage = (raw) => {
        try {
            const u = new URL(String(raw || ''));
            if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.username || u.password || String(raw).length > 900) return null;
            u.hash = '';
            const h = u.hostname.toLowerCase().replace(/^www\./, '');
            if (!sites.some((e) => { const eh = hostPart(e); return eh && (h === eh || h.endsWith(`.${eh}`)); })) return null;
            return { url: u.href, host: h, exact: u.pathname.replace(/\/+$/, '') !== '' || !!u.search };
        } catch (e) { return null; }
    };
    const a = ownPage(src);
    if (a && a.exact) return { url: a.url, host: a.host, own: true };
    const b = ownPage(stored);
    if (b) return { url: b.url, host: b.host, own: true };
    if (a) return { url: a.url, host: a.host, own: true };
    return { url: sites[0], host: hostPart(sites[0]), own: false };
}

// is this address an exact page (not just the home page) of one of the listed sites? Used before a page is remembered for a file.
export function ownExactPage(raw, list) {
    const sites = Array.isArray(list) ? list : [];
    if (!sites.length) return '';
    const r = pickSource(raw, sites);
    if (!r || !r.own) return '';
    try { const u = new URL(r.url); if (u.pathname.replace(/\/+$/, '') === '' && !u.search) return ''; return u.href.length <= 600 ? u.href : ''; } catch (e) { return ''; }
}

// the page worth REMEMBERING for a file: an exact page of the owner's own sites that is not an embed wrapper page (/embed/123 is the small
// page that holds the player inside the real page, visitors should never be sent there)
export function rememberPage(raw, list) {
    const page = ownExactPage(raw, list);
    if (!page) return '';
    try { return /^\/(embed|player|iframe)(\/|$)/i.test(new URL(page).pathname) ? '' : page; } catch (e) { return ''; }
}

// raw = JSON string or object from the database (anything else -> no admin config)
export function parseConfig(raw) {
    let o = raw;
    if (typeof raw === 'string') {
        try { o = JSON.parse(raw); } catch (e) { o = null; }
    }
    const defaults = sanitize(o && o.defaults);
    const locked = {};
    if (o && o.locked && typeof o.locked === 'object') {
        Object.keys(o.locked).forEach((k) => { if (o.locked[k] === true && (k in FACTORY) && k !== 'sb' && k !== 'customColor' && k !== 'autoSec' && k !== 'mascotChar' && k !== 'mascotTalk') locked[k] = true; });
    }
    return { defaults, locked, ...extrasOf(o) };
}

// admin defaults, then the visitor's own choices on top (except locked settings)
export function resolvePrefs(config, overrides) {
    const cfg = config && config.defaults ? config : parseConfig(config);
    const out = { ...FACTORY, ...cfg.defaults };
    const ov = sanitize(overrides);
    Object.keys(ov).forEach((k) => { if (k !== 'brandName' && !isLocked(cfg.locked, k)) out[k] = ov[k]; }); // the name is the admin's alone
    return out;
}

export const LS_PREFS = 'ms_player_prefs_v4'; // v4 stores ONLY what the visitor changed

export function readOverrides() {
    try { return sanitize(JSON.parse(localStorage.getItem(LS_PREFS) || 'null')); } catch (e) { return {}; }
}
export function saveOverrides(o) {
    try { localStorage.setItem(LS_PREFS, JSON.stringify(o)); } catch (e) { /* ignore */ }
    try { setTimeout(() => window.dispatchEvent(new Event('ms-prefs')), 0); } catch (e) { /* ignore */ }
}

const mixHex = (hex, toward, amt) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (toward - v) * amt));
};

// CSS variables for the chosen theme (inline style on the root element)
// withSurface = also the base tone (download page only; the player keeps its own black)
export function themeVars(prefs, withSurface) {
    const sf = SURFACES.find((x) => x.id === prefs.surface) || SURFACES[0];
    const surf = !withSurface ? {} : { '--bg': sf.bg, '--s-top': sf.top, '--s-btn': sf.btn, '--s-panel': sf.panel, '--s-c1': sf.c1, '--s-c2': sf.c2, '--s-deep': sf.deep, '--line': sf.line };
    const t = THEMES.find((x) => x.id === prefs.theme) || (prefs.theme === 'custom' ? null : THEMES[0]);
    if (t) return { '--ac': t.ac, '--ac-hi': t.hi, '--ac-rgb': t.rgb, '--ac-tint': t.tint, '--acsoft': `rgba(${t.rgb},.10)`, ...surf };
    const c = HEX.test(prefs.customColor || '') ? prefs.customColor : THEMES[0].ac;
    const rgb = mixHex(c, 0, 0).join(',');
    return {
        '--ac': c,
        '--ac-hi': `rgb(${mixHex(c, 255, 0.3).join(',')})`,
        '--ac-rgb': rgb,
        '--ac-tint': `rgb(${mixHex(c, 255, 0.7).join(',')})`,
        '--acsoft': `rgba(${rgb},.10)`,
        ...surf,
    };
}
