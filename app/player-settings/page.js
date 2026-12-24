'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import Sidebar from '../components/Sidebar';
import { IconPlay, IconActivity, IconCheck, IconLock, IconRefresh, IconInfo, IconAlert } from '../components/Icons';
import {
    THEMES, SURFACES, TEMPLATES, LOADERS, LOOKS, WAITS, BGS, BRANDS, FACTORY, SETTING_ROWS, parseConfig, extrasOf, resolvePrefs, themeVars, cleanSourceList,
} from '../utils/playerConfig';
import { MASCOTS } from '../utils/mascots';
import { Bg3D, BrandMark } from '../components/Bg3D';

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const CONFIG_KEY = 'player_config';

function Toggle({ on, onChange, label, disabled }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!on)}
            className={`relative shrink-0 w-11 h-6 rounded-full border transition ${on ? 'bg-blue-500 border-blue-400' : 'bg-slate-700 border-slate-600'} ${disabled ? 'opacity-40' : ''}`}
        >
            <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
        </button>
    );
}

function Seg({ value, options, onChange }) {
    return (
        <div className="flex flex-wrap gap-2">
            {options.map(([k, l]) => (
                <button
                    key={String(k)}
                    type="button"
                    onClick={() => onChange(k)}
                    className={`min-h-[38px] px-3.5 rounded-lg border text-[13px] font-semibold transition ${value === k ? 'bg-blue-500/15 border-blue-400/60 text-blue-200' : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08]'}`}
                >
                    {l}
                </button>
            ))}
        </div>
    );
}

function Swatches({ value, custom, onPick, onCustom }) {
    return (
        <div className="flex flex-wrap items-center gap-2.5">
            {THEMES.map((t) => (
                <button
                    key={t.id}
                    type="button"
                    title={t.name}
                    aria-label={t.name}
                    onClick={() => onPick(t.id)}
                    className="w-9 h-9 rounded-full border-2 transition"
                    style={{ background: t.ac, borderColor: value === t.id ? '#fff' : 'rgba(255,255,255,.14)', boxShadow: value === t.id ? `0 0 0 3px rgba(${t.rgb},.5)` : 'none' }}
                />
            ))}
            <label
                title="Custom colour"
                className="relative w-9 h-9 rounded-full border-2 overflow-hidden cursor-pointer"
                style={{ background: 'conic-gradient(#e5383b,#f59e0b,#10b981,#06b6d4,#8b5cf6,#ec4899,#e5383b)', borderColor: value === 'custom' ? '#fff' : 'rgba(255,255,255,.14)' }}
            >
                <input type="color" value={custom} onChange={(e) => onCustom(e.target.value)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" aria-label="Custom colour" />
            </label>
        </div>
    );
}

// small live preview of what visitors will see
function Preview({ prefs }) {
    const vars = themeVars(prefs);
    const kind = prefs.loader;
    return (
        <div style={vars} className="rounded-2xl border border-white/10 overflow-hidden bg-black">
            <style>{`
                .pv-ld { display: flex; align-items: center; justify-content: center; height: 46px; }
                .pv-ring { width: 34px; height: 34px; border-radius: 50%; border: 2px solid rgba(255,255,255,.08); border-top-color: var(--ac); animation: pv-spin .8s linear infinite; }
                @keyframes pv-spin { to { transform: rotate(360deg); } }
                .pv-dots span { width: 9px; height: 9px; margin: 0 3px; border-radius: 50%; background: var(--ac); animation: pv-b 1s infinite ease-in-out; }
                .pv-dots span:nth-child(2) { animation-delay: .15s; } .pv-dots span:nth-child(3) { animation-delay: .3s; }
                @keyframes pv-b { 0%,80%,100% { transform: scale(.4); opacity: .4; } 40% { transform: scale(1); opacity: 1; } }
                .pv-bars span { width: 4px; height: 24px; margin: 0 2px; border-radius: 2px; background: var(--ac); animation: pv-bar 1s infinite ease-in-out; }
                .pv-bars span:nth-child(2) { animation-delay: .1s; } .pv-bars span:nth-child(3) { animation-delay: .2s; } .pv-bars span:nth-child(4) { animation-delay: .3s; } .pv-bars span:nth-child(5) { animation-delay: .4s; }
                @keyframes pv-bar { 0%,40%,100% { transform: scaleY(.35); } 20% { transform: scaleY(1); } }
                .pv-pulse i { width: 34px; height: 34px; border-radius: 50%; background: var(--ac); animation: pv-p 1.3s infinite ease-out; }
                @keyframes pv-p { 0% { transform: scale(.3); opacity: .9; } 100% { transform: scale(1.3); opacity: 0; } }
                .pv-orbit { position: relative; width: 40px; height: 40px; }
                .pv-orbit i { position: absolute; top: 0; right: 0; bottom: 0; left: 0; border-radius: 50%; border: 2px solid transparent; border-top-color: var(--ac); animation: pv-spin 1s linear infinite; }
                .pv-orbit i + i { top: 7px; right: 7px; bottom: 7px; left: 7px; border-top-color: var(--ac-hi); animation-duration: 1.5s; animation-direction: reverse; }
            `}</style>
            <div className="relative aspect-video flex items-center justify-center">
                <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2.5 h-7 rounded-lg text-[11px] font-semibold text-white" style={{ background: prefs.look === 'glass' ? 'rgba(255,255,255,.12)' : prefs.look === 'black' ? '#000' : 'rgba(16,24,38,.95)', border: '1px solid rgba(var(--ac-rgb),.4)' }}>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Server
                </div>
                <div className="absolute top-2 right-2 flex gap-1.5">
                    {prefs.lock && <span className="w-7 h-7 rounded-lg border border-white/10 bg-slate-900/90 flex items-center justify-center text-slate-300"><IconLock size={13} /></span>}
                    {prefs.fullscreen && <span className="w-7 h-7 rounded-lg border border-white/10 bg-slate-900/90" />}
                </div>
                <div className="pv-ld">
                    {kind === 'dots' && <div className="pv-ld pv-dots"><span /><span /><span /></div>}
                    {kind === 'bars' && <div className="pv-ld pv-bars"><span /><span /><span /><span /><span /></div>}
                    {kind === 'pulse' && <div className="pv-ld pv-pulse"><i /></div>}
                    {kind === 'orbit' && <div className="pv-orbit"><i /><i /></div>}
                    {kind === 'ring' && <div className="pv-ring" />}
                </div>
            </div>
            <div className="p-3 flex items-center gap-3 border-t border-white/10 bg-[#0a0f18]">
                <span className="flex-1 h-9 rounded-lg flex items-center justify-center text-[12px] font-bold text-white" style={{ background: 'linear-gradient(180deg, rgba(var(--ac-rgb),.6), rgba(var(--ac-rgb),.35))', border: '1px solid rgba(var(--ac-rgb),.6)' }}>Download page button</span>
                <span className="w-24 h-1.5 rounded-full bg-white/10 overflow-hidden"><i className="block h-full w-2/3 rounded-full" style={{ background: 'linear-gradient(90deg, var(--ac), var(--ac-hi))' }} /></span>
            </div>
        </div>
    );
}

// one setting: label + control on the left, "visitors can change" switch on the right
function PagePreview({ prefs }) {
    const vars = themeVars(prefs, true);
    return (
        <div style={{ ...vars, background: 'var(--bg)' }} className="relative h-44 rounded-2xl border border-white/10 overflow-hidden">
            <Bg3D contained kind={prefs.bg} rgb={vars['--ac-rgb']} animate={prefs.anim !== false} />
            <div className="relative z-10 h-full flex flex-col items-center justify-center gap-3 px-3">
                <BrandMark name={prefs.brandName} anim={prefs.brand} animate={prefs.anim !== false} size={24} fontSize={13} />
                <span className="px-5 h-9 rounded-lg flex items-center text-[12px] font-bold text-white" style={{ background: 'linear-gradient(180deg, rgba(var(--ac-rgb),.6), rgba(var(--ac-rgb),.35))', border: '1px solid rgba(var(--ac-rgb),.6)' }}>Download</span>
            </div>
        </div>
    );
}

// background tone picker
function Tones({ value, onPick }) {
    return (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {SURFACES.map((x) => (
                <button
                    key={x.id}
                    type="button"
                    onClick={() => onPick(x.id)}
                    title={`${x.name} · ${x.note}`}
                    aria-label={x.name}
                    className="flex flex-col items-center gap-1.5 p-1.5 rounded-xl border transition min-w-0"
                    style={{ borderColor: value === x.id ? 'rgba(96,165,250,.8)' : 'rgba(255,255,255,.1)', background: value === x.id ? 'rgba(59,130,246,.1)' : 'transparent' }}
                >
                    <span className="block w-full h-8 rounded-lg border border-white/10" style={{ background: `linear-gradient(135deg, rgb(${x.c1}), ${x.bg})` }} />
                    <span className="text-[11px] font-semibold" style={{ color: value === x.id ? '#fff' : '#94a3b8' }}>{x.name}</span>
                </button>
            ))}
        </div>
    );
}

// one-click templates: accent + tone + 3D background together
function Templates({ cur, onPick }) {
    return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {TEMPLATES.map((t) => {
                const sf = SURFACES.find((x) => x.id === t.surface) || SURFACES[0];
                const th = THEMES.find((x) => x.id === t.theme) || THEMES[0];
                const on = cur.theme === t.theme && cur.surface === t.surface && cur.bg === t.bg;
                return (
                    <button
                        key={t.id}
                        type="button"
                        onClick={() => onPick(t)}
                        className="text-left rounded-xl border overflow-hidden transition"
                        style={{ borderColor: on ? 'rgba(96,165,250,.8)' : 'rgba(255,255,255,.1)', boxShadow: on ? '0 0 0 2px rgba(59,130,246,.22)' : 'none' }}
                    >
                        <span className="block h-12 relative" style={{ background: `linear-gradient(135deg, rgb(${sf.c1}) 0%, ${sf.bg} 75%)` }}>
                            <span className="absolute left-2.5 bottom-2.5 h-1.5 w-9 rounded-full" style={{ background: th.ac, boxShadow: `0 0 12px rgba(${th.rgb},.75)` }} />
                            <span className="absolute left-2.5 top-2.5 h-1 w-6 rounded-full bg-white/20" />
                            <span className="absolute right-2.5 top-2.5 h-3 w-3 rounded-full" style={{ background: `rgba(${th.rgb},.35)`, border: `1px solid rgba(${th.rgb},.8)` }} />
                        </span>
                        <span className="block px-2.5 py-1.5 text-[12px] font-semibold text-slate-200 bg-white/[0.03]">{t.name}</span>
                    </button>
                );
            })}
        </div>
    );
}

function Row({ title, desc, locked, onLock, children = null }) {
    return (
        <div className="py-4 border-b border-white/[0.06] last:border-b-0 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="min-w-0 space-y-2.5">
                <div>
                    <p className="text-sm font-semibold text-white">{title}</p>
                    <p className="ms-muted text-xs">{desc}</p>
                </div>
                {children}
            </div>
            <label className="flex items-center gap-2.5 text-xs text-slate-400 sm:flex-col sm:items-end sm:gap-1.5">
                <span className="flex items-center gap-1.5">{locked ? <IconLock size={12} className="text-amber-400" /> : null}{locked ? 'Locked for visitors' : 'Visitors can change'}</span>
                <Toggle on={!locked} onChange={(v) => onLock(!v)} label={`Visitors can change ${title}`} />
            </label>
        </div>
    );
}

export default function PlayerSettingsPage() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [defaults, setDefaults] = useState({ ...FACTORY });
    const [locked, setLocked] = useState({});
    const [savedJson, setSavedJson] = useState('');
    const [saving, setSaving] = useState(false);
    const [msg, setMsg] = useState(null); // { ok, text }
    const [btns, setBtns] = useState({ vlcPlayer: true, vlcPage: true }); // extra buttons the admin can switch off
    const [srcText, setSrcText] = useState(''); // "Source" sites, one per line (first = where visitors go when the embed is on somebody else's site)
    const [pageOrigins, setPageOrigins] = useState([]); // the player addresses the "page address" snippet answers to
    const [snipCopied, setSnipCopied] = useState(false);
    const [srcMem, setSrcMem] = useState(null); // null = checking, true = sql/source-pages.sql is installed, false = not yet
    useEffect(() => {
        let dead = false;
        fetch('/api/source-page', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (!dead) setSrcMem(!!(j && j.installed)); }).catch(() => { if (!dead) setSrcMem(null); });
        return () => { dead = true; };
    }, []);
    useEffect(() => {
        const o = [];
        const e = String(process.env.NEXT_PUBLIC_EMBED_ORIGIN || '').replace(/\/+$/, '');
        if (/^https?:\/\//i.test(e)) o.push(e);
        try { o.push(window.location.origin); } catch (x) { /* ignore */ }
        setPageOrigins([...new Set(o)]);
    }, []);
    const snippet = `<script>\naddEventListener('message', function (e) {\n  var d = e.data;\n  if (d && d.ms === 'where' && e.source && ${JSON.stringify(pageOrigins.length ? pageOrigins : ['https://YOUR-SITE'])}.indexOf(e.origin) > -1) {\n    var u; try { u = top.location.href; } catch (x) { u = location.href; }\n    e.source.postMessage({ ms: 'page', url: String(u).split('#')[0] }, e.origin);\n  }\n});\n</` + `script>`;
    const copySnippet = async () => { try { await navigator.clipboard.writeText(snippet); setSnipCopied(true); setTimeout(() => setSnipCopied(false), 1800); } catch (x) { /* ignore */ } };

    useEffect(() => {
        let dead = false;
        (async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) { router.push('/login'); return; }
            if (dead) return;
            setUser(session.user);
            const { data } = await supabase.from('settings').select('value').eq('user_id', session.user.id).eq('key', CONFIG_KEY).maybeSingle();
            if (dead) return;
            const cfg = parseConfig(data && data.value);
            const d = { ...FACTORY, ...cfg.defaults };
            setDefaults(d);
            setLocked(cfg.locked);
            const b = { vlcPlayer: cfg.vlcPlayer, vlcPage: cfg.vlcPage };
            setBtns(b);
            const st = cfg.sourceDomains.join('\n');
            setSrcText(st);
            setSavedJson(JSON.stringify({ d, l: cfg.locked, b, s: st }));
            setLoading(false);
        })();
        return () => { dead = true; };
    }, [router]);

    const dirty = useMemo(() => JSON.stringify({ d: defaults, l: locked, b: btns, s: srcText }) !== savedJson, [defaults, locked, btns, srcText, savedJson]);
    const preview = useMemo(() => resolvePrefs({ defaults, locked }, {}), [defaults, locked]);

    const setDef = (patch) => { setMsg(null); setDefaults((d) => ({ ...d, ...patch })); };
    const setLock = (key, v) => {
        setMsg(null);
        setLocked((l) => {
            const next = { ...l };
            if (v) next[key] = true; else delete next[key];
            return next;
        });
    };

    const save = async () => {
        if (!user || saving) return;
        setSaving(true);
        setMsg(null);
        // keep the server order / default player / Direct switch that Manage Sites saved in the same JSON
        const { data: cur } = await supabase.from('settings').select('value').eq('user_id', user.id).eq('key', CONFIG_KEY).maybeSingle();
        const sourceDomains = cleanSourceList(srcText);
        const payload = JSON.stringify({ defaults, locked, ...extrasOf(cur && cur.value), vlcPlayer: btns.vlcPlayer, vlcPage: btns.vlcPage, sourceDomains });
        const { error } = await supabase.from('settings').upsert({ user_id: user.id, key: CONFIG_KEY, value: payload }, { onConflict: 'user_id,key' });
        setSaving(false);
        if (error) { setMsg({ ok: false, text: `Could not save: ${error.message}` }); return; }
        const st = sourceDomains.join('\n');
        setSrcText(st);
        setSavedJson(JSON.stringify({ d: defaults, l: locked, b: btns, s: st }));
        setMsg({ ok: true, text: 'Saved. Player and download pages use it right away.' });
    };

    const factory = () => { setMsg(null); setDefaults({ ...FACTORY }); setLocked({}); setBtns({ vlcPlayer: true, vlcPage: true }); }; // (the Source sites are kept: they are not a look setting)

    if (loading) {
        return (
            <div className="ms-app flex items-center justify-center">
                <div className="flex items-center gap-3 text-sm text-blue-400"><IconActivity size={18} className="ms-spin" /><span>Loading settings…</span></div>
            </div>
        );
    }

    const behaveToggle = (r) => (
        <div className="flex items-center gap-3">
            <Toggle on={!!defaults[r.key]} onChange={(v) => setDef({ [r.key]: v })} label={`${r.label} default`} />
            <span className="text-xs text-slate-400">{defaults[r.key] ? 'On by default' : 'Off by default'}</span>
        </div>
    );

    return (
        <div className="ms-app flex">
            <Sidebar />
            <div className="flex-1 flex flex-col min-w-0">
                <header className="ms-topbar">
                    <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 shrink-0 rounded-xl bg-blue-500/10 border border-blue-500/25 text-blue-400 flex items-center justify-center"><IconPlay size={18} /></span>
                        <h1 className="ms-h1 truncate">Player &amp; download settings</h1>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button type="button" onClick={factory} className="ms-btn ms-btn-ghost ms-btn-sm"><IconRefresh size={14} /><span className="hidden sm:inline">Original defaults</span></button>
                        <button type="button" onClick={save} disabled={!dirty || saving} className="ms-btn ms-btn-primary ms-btn-sm"><IconCheck size={14} /><span>{saving ? 'Saving…' : 'Save'}</span></button>
                    </div>
                </header>

                <main className="ms-main w-full max-w-5xl mx-auto space-y-5">
                    <div className="ms-card p-4 flex gap-3 text-xs text-slate-300">
                        <IconInfo size={16} className="text-blue-400 shrink-0 mt-0.5" />
                        <p>
                            These values are the <b className="text-white">default</b> for every visitor of your files. <b className="text-white">Visitors can change</b> decides whether a visitor may change that setting from the player menu.
                            When it is off, your value is always used and the option is hidden. Visitors who already picked something keep it only for settings you leave open.
                        </p>
                    </div>

                    {msg && (
                        <div className={`ms-alert ${msg.ok ? 'ms-alert-green' : 'ms-alert-red'} flex items-center gap-2 text-sm`}>
                            {msg.ok ? <IconCheck size={15} /> : <IconAlert size={15} />}<span>{msg.text}</span>
                        </div>
                    )}

                    <div className="grid gap-5 lg:grid-cols-[1fr_320px] items-start">
                        <div className="space-y-5 min-w-0">
                            <section className="ms-card p-4 sm:p-5">
                                <h2 className="ms-h2 mb-1">Look</h2>
                                <div className="pt-3 pb-4 border-b border-white/[0.06] space-y-2.5">
                                    <div>
                                        <p className="text-sm font-semibold text-white">Templates</p>
                                        <p className="ms-muted text-xs">One click sets the theme colour, the background tone and the 3D background together. You can still change each one below.</p>
                                    </div>
                                    <Templates cur={defaults} onPick={(t) => setDef({ theme: t.theme, surface: t.surface, bg: t.bg })} />
                                </div>
                                {SETTING_ROWS.look.map((r) => (
                                    <Row key={r.key} title={r.label} desc={r.desc} locked={!!locked[r.key]} onLock={(v) => setLock(r.key, v)}>
                                        {r.key === 'theme' && (
                                            <Swatches value={defaults.theme} custom={defaults.customColor} onPick={(id) => setDef({ theme: id })} onCustom={(c) => setDef({ theme: 'custom', customColor: c })} />
                                        )}
                                        {r.key === 'surface' && <Tones value={defaults.surface} onPick={(v) => setDef({ surface: v })} />}
                                        {r.key === 'look' && <Seg value={defaults.look} options={LOOKS} onChange={(v) => setDef({ look: v })} />}
                                        {r.key === 'loader' && <Seg value={defaults.loader} options={LOADERS} onChange={(v) => setDef({ loader: v })} />}
                                        {r.key === 'anim' && behaveToggle(r)}
                                        {r.key === 'bg' && <Seg value={defaults.bg} options={BGS} onChange={(v) => setDef({ bg: v })} />}
                                        {r.key === 'brand' && <Seg value={defaults.brand} options={BRANDS} onChange={(v) => setDef({ brand: v })} />}
                                        {r.key === 'mascot' && (
                                            <div className="space-y-3">
                                                {behaveToggle(r)}
                                                {defaults.mascot && (
                                                    <>
                                                        <div className="space-y-1.5">
                                                            <p className="ms-muted text-xs">Default character (visitors can pick another one unless you lock this)</p>
                                                            <Seg value={defaults.mascotChar} options={MASCOTS.map((m) => [m.id, m.name])} onChange={(v) => setDef({ mascotChar: v })} />
                                                        </div>
                                                        <div className="flex items-center gap-3">
                                                            <Toggle on={!!defaults.mascotTalk} onChange={(v) => setDef({ mascotTalk: v })} label="Mascot chat default" />
                                                            <span className="text-xs text-slate-400">{defaults.mascotTalk ? 'Speech bubbles on' : 'Quiet (no speech bubbles)'}</span>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        )}
                                    </Row>
                                ))}
                                <div className="py-4 space-y-2">
                                    <label htmlFor="brandName" className="text-sm font-semibold text-white block">Name on the download page</label>
                                    <p className="ms-muted text-xs">Shown next to the animated 3D logo. Only you can change it.</p>
                                    <input
                                        id="brandName"
                                        className="ms-input max-w-xs"
                                        value={defaults.brandName}
                                        maxLength={24}
                                        onChange={(e) => setDef({ brandName: e.target.value })}
                                        placeholder="MultiServer"
                                    />
                                </div>
                            </section>

                            <section className="ms-card p-4 sm:p-5">
                                <h2 className="ms-h2 mb-1">Behaviour</h2>
                                {SETTING_ROWS.behave.map((r) => (
                                    <Row key={r.key} title={r.label} desc={r.desc} locked={!!locked[r.key]} onLock={(v) => setLock(r.key, v)}>
                                        {behaveToggle(r)}
                                        {r.key === 'autoSwitch' && defaults.autoSwitch && (
                                            <div className="space-y-1.5">
                                                <p className="ms-muted text-xs">Wait before switching</p>
                                                <Seg value={defaults.autoSec} options={WAITS} onChange={(v) => setDef({ autoSec: v })} />
                                            </div>
                                        )}
                                    </Row>
                                ))}
                            </section>

                            <section className="ms-card p-4 sm:p-5">
                                <h2 className="ms-h2 mb-1">Extra buttons</h2>
                                <p className="ms-muted text-xs mb-2">Switch these on or off for everyone who opens your links.</p>
                                <div className="ps-btnrow">
                                    <div className="min-w-0">
                                        <b>Open in VLC · player menu</b>
                                        <span>Adds an &quot;Open in VLC&quot; item to the Direct player settings menu. VLC shows every audio track and subtitle of the file.</span>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        <Toggle on={btns.vlcPlayer} onChange={(v) => { setMsg(null); setBtns((b) => ({ ...b, vlcPlayer: v })); }} label="Open in VLC in the player menu" />
                                        <span className="text-xs text-slate-400 w-6">{btns.vlcPlayer ? 'On' : 'Off'}</span>
                                    </div>
                                </div>
                                <div className="ps-btnrow">
                                    <div className="min-w-0">
                                        <b>Play in VLC · download page</b>
                                        <span>Shows a small &quot;Play in VLC&quot; button under the fast download on the file page.</span>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        <Toggle on={btns.vlcPage} onChange={(v) => { setMsg(null); setBtns((b) => ({ ...b, vlcPage: v })); }} label="Play in VLC on the download page" />
                                        <span className="text-xs text-slate-400 w-6">{btns.vlcPage ? 'On' : 'Off'}</span>
                                    </div>
                                </div>
                                <style>{`.ps-btnrow { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 0; border-top: 1px solid rgba(255,255,255,.07); } .ps-btnrow:first-of-type { border-top: 0; } .ps-btnrow b { display: block; font-size: 13px; color: #fff; } .ps-btnrow span { display: block; font-size: 12px; color: #8e9bb0; margin-top: 2px; line-height: 1.45; } @media (max-width: 520px) { .ps-btnrow { align-items: flex-start; flex-direction: column; } }`}</style>
                            </section>

                            <section className="ms-card p-4 sm:p-5">
                                <h2 className="ms-h2 mb-1">Source</h2>
                                <p className="ms-muted text-xs mb-3">
                                    The <b>Source</b> button on the download page (next to Metadata) takes a visitor back to the page where they found the video.
                                    Write <b>your own sites</b> here, one per line. If the player was opened on one of them, Source goes to that exact page.
                                    If somebody else put your embed on their site, Source goes to the <b>first line</b> instead, so their page gets no visitors from your button.
                                    The video itself still plays everywhere. Leave empty to hide the Source button.
                                </p>
                                <textarea
                                    className="ms-input ps-src"
                                    rows={3}
                                    value={srcText}
                                    onChange={(e) => { setMsg(null); setSrcText(e.target.value.slice(0, 1200)); }}
                                    placeholder={'https://yoursite.com\nhttps://blog.yoursite.com'}
                                    spellCheck={false}
                                    autoCapitalize="off"
                                    aria-label="Your Source sites, one per line"
                                />
                                {(() => {
                                    const list = cleanSourceList(srcText);
                                    return (
                                        <p className="ms-muted text-xs mt-2">
                                            {list.length ? <>Home page for other sites&apos; embeds: <b>{list[0]}</b>{list.length > 1 ? ` · +${list.length - 1} more of yours` : ''}</> : 'No Source site yet: the button is hidden.'}
                                        </p>
                                    );
                                })()}
                                <div className="mt-4 rounded-xl border border-white/10 bg-black/25 p-3.5">
                                    <h3 className="text-sm font-bold text-white">Make Source open the exact page</h3>
                                    <p className="ms-muted text-xs mt-1">
                                        A browser tells an embedded player only the <b>site</b> it sits on, never the exact page, so Source would open your home page.
                                        Paste this small snippet <b>once</b> into the head (or footer) of your site. After that every embed asks its page for the address, and Source opens that page,
                                        for example <span className="ms-code">https://yoursite.com/episode/signal/1-1</span>. If your site shows the player inside its own embed page (for example /embed/123) that sits in the episode page, the snippet gives the address of the <b>episode page</b> (the top page of your own site). It only answers your own player address and only tells the page address.
                                        An embed on somebody else&apos;s site still goes to the first line above. Embed codes made here already carry the setting that lets the browser share the page address too.
                                    </p>
                                    <p className="ms-muted text-xs mt-2">
                                        <b>Shared download links:</b> when a download link is opened on its own (copied from the address bar, shared in a chat, or opened from another site) there is no page to go back to.
                                        The player remembers the last page of <b>your own sites</b> where each video was shown, and Source on that link opens it. Only your own listed sites are ever remembered.
                                        This needs <code className="ms-code">sql/source-pages.sql</code> to be run once in Supabase; without it Source simply goes to the first line above.
                                    </p>
                                    {srcMem === true && <p className="text-xs mt-2 font-semibold" style={{ color: '#4ade80' }}>✔ Download-link memory is installed. A video&apos;s page is remembered the next time its player is opened on your site.</p>}
                                    {srcMem === false && <p className="text-xs mt-2 font-semibold" style={{ color: '#fbbf24' }}>✖ Not installed yet: run <span className="ms-code">sql/source-pages.sql</span> once in Supabase (SQL Editor), then reload this page.</p>}
                                    <pre className="ps-snip" tabIndex={0}>{snippet}</pre>
                                    <button type="button" onClick={copySnippet} className="ms-btn ms-btn-sm ms-btn-ghost mt-2">{snipCopied ? 'Copied' : 'Copy snippet'}</button>
                                </div>
                                <style>{`.ps-snip { margin-top: 10px; padding: 10px 12px; border-radius: 10px; border: 1px solid rgba(255,255,255,.08); background: rgba(0,0,0,.35); color: #cbd5e1; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; line-height: 1.55; overflow-x: auto; white-space: pre; } .ps-src { width: 100%; resize: vertical; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; line-height: 1.5; }`}</style>
                            </section>
                        </div>

                        <aside className="space-y-3 lg:sticky lg:top-20">
                            <h2 className="ms-h2">Preview</h2>
                            <p className="ms-muted text-xs">Download page</p>
                            <PagePreview prefs={preview} />
                            <p className="ms-muted text-xs">Player</p>
                            <Preview prefs={preview} />
                            <p className="ms-muted text-xs">The download page uses the same theme colour. Needs the SQL file <code className="ms-code">sql/4-player-config.sql</code> to be run once in Supabase.</p>
                        </aside>
                    </div>
                </main>
            </div>
        </div>
    );
}
