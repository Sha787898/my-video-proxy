'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '../components/Sidebar';
import ProfilesEditor from '../components/ProfilesEditor';
import { sortByOrder } from '../utils/mirrors';
import { extrasOf } from '../utils/playerConfig';
import { IconGear, IconUpload, IconKey, IconGlobe, IconMail, IconLink, IconCheckCircle, IconX, IconEye, IconEyeOff, IconServer, IconPlus, IconPencil } from '../components/Icons';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Display-only grouping used for the type badge on each card
const NODE_TYPE = {
    vidmoly: 'stream', abyss: 'stream', voe: 'stream', streamhg: 'stream', earnvids: 'stream', turboviplay: 'stream',
    dropload: 'stream', ruby: 'stream', byse: 'stream', vidara: 'stream', vidshared: 'stream', streamp2p: 'stream', player4me: 'stream',
    upnshare: 'stream', rpmshare: 'stream', streamtape: 'stream', filesunny: 'stream', todayfiles: 'stream',
    gcloud: 'download', pixeldrain: 'download', vikingfile: 'download', gofile: 'download', sendnow: 'download',
    mixdrop: 'download', buzzheavier: 'download', mega: 'download', filepress: 'download', pdlink: 'download',
};

const CONFIG_KEY = 'player_config'; // the same JSON the player pages read (it also holds the server order, default player and Direct switch)

const DEFAULT_NODES = [
    { id: 'vidmoly', name: 'Vidmoly.me', limit: 'Unlimited', status: 'ONLINE', active: true, key: '', customDomain: '' },
    { id: 'abyss', name: 'Abyss.to / LoadMyFile', limit: 'Unlimited', status: 'ONLINE', active: true, key: '', customDomain: '', dlLink: true, dlDomain: '', dlDefault: 'https://download.openx.xyz' },
    { id: 'gcloud', name: 'Google Cloud Drive', limit: '15 GB', status: 'ONLINE', active: true, key: '', customDomain: '' },
    { id: 'pixeldrain', name: 'Pixeldrain', limit: '10 GB', status: 'ONLINE', active: true, key: '', customDomain: '', pdlink: true, optionalKey: true, keyOnly: true, keyLabel: 'API key', keyHelp: 'Pixeldrain > User > API keys' },
    { id: 'vikingfile', name: 'VikingFile', limit: '100 GB', status: 'ONLINE', active: false, key: '', customDomain: '', pdlink: true, optionalKey: true, keyLabel: 'User hash', keyHelp: 'VikingFile > Account' },
    { id: 'gofile', name: 'GoFile', limit: '500 GB', status: 'ONLINE', active: false, key: '', customDomain: '', pdlink: true, optionalKey: true, keyOnly: true, keyLabel: 'API key', keyHelp: 'GoFile > My Profile > API token' },
    { id: 'voe', name: 'VOE.sx', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'sendnow', name: 'Send.now', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'streamhg', name: 'StreamHG', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'earnvids', name: 'EarnVids', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'turboviplay', name: 'TurboViPlay', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'dropload', name: 'DropLoad', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'ruby', name: 'Ruby.video', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'byse', name: 'Byse', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'mixdrop', name: 'MixDrop', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '', email: '', extraField: 'email', extraLabel: 'Email' },
    { id: 'buzzheavier', name: 'BuzzHeavier', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '', pdlink: true },
    { id: 'mega', name: 'Cloud', limit: 'via PDLink', status: 'ONLINE', active: false, key: '', customDomain: '', pdlink: true },
    // PDLink share page (one link for GoFile / Pixeldrain / VikingFile / BuzzHeavier / Cloud): its domain can be changed here, every old file follows
    { id: 'pdlink', name: 'PDLink', limit: 'Unlimited', status: 'ONLINE', active: true, key: '', customDomain: '', pdlink: true, pdlinkBox: true },
    { id: 'vidara', name: 'Vidara', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'vidshared', name: 'VidShared', limit: 'Unlimited', status: 'ONLINE', active: true, key: '', customDomain: '', playerLink: true, dlDomain: '' },
    { id: 'filepress', name: 'Filepress', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'streamp2p', name: 'StreamP2P', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'player4me', name: 'Player4Me', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'upnshare', name: 'UpnShare', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'rpmshare', name: 'RPMShare', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'streamtape', name: 'Streamtape', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '', email: '', extraField: 'login', extraLabel: 'Login' },
    { id: 'filesunny', name: 'FileSunny', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' },
    { id: 'todayfiles', name: 'TodayFiles', limit: 'Unlimited', status: 'ONLINE', active: false, key: '', customDomain: '' }
];

export default function ManageSitesPage() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [loadingAuth, setLoadingAuth] = useState(true);

    const [nodes, setNodes] = useState(DEFAULT_NODES);
    const [activeModal, setActiveModal] = useState(null);
    const [inputValue, setInputValue] = useState('');
    const [saveStatus, setSaveStatus] = useState('');
    const [showSecret, setShowSecret] = useState(false);
    const [hideSel, setHideSel] = useState(''); // server picked in the "Show / hide on pages" list
    const [extras, setExtras] = useState({ order: [], defaultPlayer: '', direct: true, hiddenServers: [] });

    useEffect(() => {
        async function checkAuthAndFetch() {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                router.push('/login');
                return;
            }
            const currentUser = session.user;
            setUser(currentUser);
            setLoadingAuth(false);

            // Supabase settings table theke user-er save kora key ebong domain fetch kora
            const { data: settingsData, error } = await supabase
                .from('settings')
                .select('key, value')
                .eq('user_id', currentUser.id);

            if (!error && settingsData) {
                const cfgRow = settingsData.find(s => s.key === CONFIG_KEY);
                const ex = extrasOf(cfgRow && cfgRow.value);
                setExtras(ex);
                setNodes(prevNodes => sortByOrder(prevNodes, ex.order).map(node => {
                    const foundKey = settingsData.find(s => s.key === `${node.id}_api_key`);
                    const foundDomain = settingsData.find(s => s.key === `${node.id}_domain`);
                    const foundActive = settingsData.find(s => s.key === `${node.id}_active`);
                    const foundDl = settingsData.find(s => s.key === `${node.id}_dl_domain`);
                    const foundEmail = settingsData.find(s => s.key === `${node.id}_${node.extraField || 'email'}`);
                    return {
                        ...node,
                        key: foundKey ? foundKey.value : node.key,
                        customDomain: foundDomain ? foundDomain.value : node.customDomain,
                        dlDomain: foundDl ? foundDl.value : node.dlDomain,
                        // সেভ করা থাকলে সেটাই, না থাকলে ডিফল্ট
                        active: foundActive ? foundActive.value === 'true' : node.active,
                        email: foundEmail ? foundEmail.value : node.email
                    };
                }));
            }
        }
        checkAuthAndFetch();
    }, [router]);

    if (loadingAuth) {
        return (
            <div className="ms-app flex items-center justify-center">
                <p className="text-sm ms-muted flex items-center gap-2"><IconServer className="ms-spin" /> Checking authorization...</p>
            </div>
        );
    }

    const toggleNodeActive = async (id) => {
        if (!user) return;
        const current = nodes.find(n => n.id === id);
        const nextActive = !current.active;

        // সাথে সাথে UI আপডেট
        setNodes(prev => prev.map(node => node.id === id ? { ...node, active: nextActive } : node));

        // ডাটাবেজে সেভ (এটাই আপলোডের সময় ব্যবহার হয়)
        const { error } = await supabase
            .from('settings')
            .upsert({
                user_id: user.id,
                key: `${id}_active`,
                value: String(nextActive)
            }, { onConflict: 'user_id,key' });

        if (error) {
            // সেভ না হলে আগের অবস্থায় ফেরত
            setNodes(prev => prev.map(node => node.id === id ? { ...node, active: !nextActive } : node));
            alert('Failed to save: ' + error.message);
        }
    };

    // server order / default player / Direct switch: saved inside the player_config JSON (read first, so the player look settings are never overwritten)
    const saveExtras = async (patch, nextNodes) => {
        if (!user) return;
        const next = { ...extras, ...patch };
        setExtras(next);
        if (nextNodes) next.order = nextNodes.map(n => n.id);
        try {
            const { data: cur } = await supabase.from('settings').select('value').eq('user_id', user.id).eq('key', CONFIG_KEY).maybeSingle();
            let o = {};
            try { o = JSON.parse((cur && cur.value) || '{}') || {}; } catch (e) { o = {}; }
            const payload = JSON.stringify({ ...o, order: next.order, defaultPlayer: next.defaultPlayer, direct: next.direct, hiddenServers: next.hiddenServers || [] });
            const { error } = await supabase.from('settings').upsert({ user_id: user.id, key: CONFIG_KEY, value: payload }, { onConflict: 'user_id,key' });
            if (error) throw error;
            setSaveStatus('Saved. Player and download pages use it right away.');
            setTimeout(() => setSaveStatus(''), 2500);
        } catch (e) {
            alert('Failed to save: ' + (e.message || 'try again'));
        }
    };

    // "Show on pages": off = this server's links (old ones too) are hidden from the download page and the player. Nothing is deleted.
    const toggleShown = (id) => {
        const hidden = new Set(extras.hiddenServers || []);
        if (hidden.has(id)) hidden.delete(id); else hidden.add(id);
        const patch = { hiddenServers: [...hidden] };
        if (hidden.has(extras.defaultPlayer)) patch.defaultPlayer = ''; // a hidden server can no longer be the default player
        saveExtras(patch);
    };

    const moveNode = (id, dir) => {
        const i = nodes.findIndex(n => n.id === id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= nodes.length) return;
        const next = [...nodes];
        [next[i], next[j]] = [next[j], next[i]];
        setNodes(next);
        saveExtras({}, next);
    };

    const handleOpenModal = (node, type) => {
        setActiveModal({ type, node });
        setShowSecret(false);
        setInputValue(type === 'key' ? node.key || '' : type === 'email' ? node.email || '' : type === 'dldomain' ? node.dlDomain || '' : node.customDomain || '');
    };

    const handleSaveModal = async () => {
        if (!activeModal || !user) return;
        const { node, type } = activeModal;

        const targetSettingKey = type === 'key' ? `${node.id}_api_key` : type === 'email' ? `${node.id}_${node.extraField || 'email'}` : type === 'dldomain' ? `${node.id}_dl_domain` : `${node.id}_domain`;

        // Supabase-e upsert (Insert or Update) korar logic
        const { error } = await supabase
            .from('settings')
            .upsert({
                user_id: user.id,
                key: targetSettingKey,
                value: inputValue
            }, { onConflict: 'user_id,key' });

        if (error) {
            alert('Failed to save: ' + error.message);
            return;
        }

        const updatedNodes = nodes.map(n => {
            if (n.id === node.id) {
                if (type === 'key') return { ...n, key: inputValue };
                if (type === 'email') return { ...n, email: inputValue };
                if (type === 'dldomain') return { ...n, dlDomain: inputValue };
                return { ...n, customDomain: inputValue };
            }
            return n;
        });

        setNodes(updatedNodes);
        setSaveStatus(`Successfully updated ${type === 'key' ? 'API Key' : type === 'email' ? node.extraLabel : type === 'dldomain' ? 'Download link' : node.playerLink ? 'Player link' : 'Custom Domain'} for ${node.name}`);
        setTimeout(() => setSaveStatus(''), 3000);
        setActiveModal(null);
    };

    return (
        <div className="ms-app flex">
            <Sidebar />

            <div className="flex-1 flex flex-col min-w-0">
                <header className="ms-topbar">
                    <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center shrink-0"><IconGear size={18} /></span>
                        <h1 className="ms-h1 truncate">Storage &amp; Stream Nodes</h1>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs ms-muted hidden sm:inline truncate max-w-[200px]">{user?.email}</span>
                        <a href="/gdrive-upload" className="ms-btn ms-btn-primary ms-btn-sm">
                            <IconUpload size={15} /> <span className="hidden xs:inline sm:inline">Upload</span><span className="hidden md:inline">&nbsp;new file</span>
                        </a>
                    </div>
                </header>

                <main className="ms-main w-full max-w-7xl mx-auto space-y-5">
                    {saveStatus && (
                        <div className="ms-alert ms-alert-green ms-fade-up" role="status">
                            <IconCheckCircle size={18} className="shrink-0 mt-0.5" />
                            <span className="min-w-0 break-words">{saveStatus}</span>
                        </div>
                    )}

                    <section className="ms-card p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                            <h2 className="ms-h2 flex items-center gap-2"><IconServer size={14} /> Node &amp; storage management</h2>
                            <p className="text-sm ms-muted mt-1.5">
                                Turn servers on or off, attach your own API keys and custom domains. Changes to the switches are saved instantly.
                            </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <span className="ms-badge ms-badge-green"><span className="ms-pulse-dot" /> {nodes.filter(n => n.active && !n.pdlinkBox).length} active</span>
                            <span className="ms-badge">{nodes.length} total</span>
                        </div>
                    </section>

                    <section className="ms-card p-4 sm:p-6 flex flex-col gap-4">
                        <div className="min-w-0">
                            <h2 className="ms-h2">Player &amp; server order</h2>
                            <p className="text-sm ms-muted mt-1.5">
                                The number on each server card (01, 02 ...) is its place in your list. Use the arrows on a card to move it. The embed player, the download page and the profiles all follow this order, and it is saved for you.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="flex flex-col gap-1.5 text-xs ms-muted">
                                Default player (opens first)
                                <select
                                    className="ms-input"
                                    value={extras.defaultPlayer}
                                    onChange={(e) => saveExtras({ defaultPlayer: e.target.value })}
                                >
                                    <option value="">Automatic (first server in your order)</option>
                                    {extras.direct && <option value="direct">Direct (Fast)</option>}
                                    {nodes.filter(n => (NODE_TYPE[n.id] || 'stream') === 'stream').map(n => (
                                        <option key={n.id} value={n.id}>{n.name}</option>
                                    ))}
                                </select>
                            </label>
                            <div className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-black/30 px-3 py-2.5">
                                <span className="min-w-0 text-xs">
                                    <b className="block text-sm text-white">Direct (Fast) player</b>
                                    <span className="ms-muted">Our own server player (also HLS when it exists). It hides itself when the Google Drive file is deleted.</span>
                                </span>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={extras.direct}
                                    aria-label="Direct (Fast) player on or off"
                                    onClick={() => saveExtras({ direct: !extras.direct, ...(extras.direct && (extras.defaultPlayer === 'direct' || extras.defaultPlayer === 'hls') ? { defaultPlayer: '' } : {}) })}
                                    className={`relative shrink-0 w-12 h-7 rounded-full border transition-colors cursor-pointer ${extras.direct ? 'bg-emerald-500 border-emerald-400' : 'bg-slate-800 border-slate-700'}`}
                                >
                                    <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${extras.direct ? 'translate-x-5' : 'translate-x-0'}`} />
                                </button>
                            </div>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-black/25 p-3.5 sm:p-4 flex flex-col gap-3">
                            <div className="min-w-0">
                                <h3 className="text-sm font-bold text-white flex items-center gap-2"><IconEyeOff size={15} className="text-amber-400" /> Hide a server on the pages</h3>
                                <p className="text-xs ms-muted mt-1">
                                    Pick a server from the list and press Hide. Its links, the old ones too, disappear from the download page and the player. Nothing is deleted: press Show and they come back. (The switch on each card below only decides where new uploads go.)
                                </p>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2">
                                <select className="ms-input flex-1 min-w-0" aria-label="Server to hide or show" value={hideSel} onChange={(e) => setHideSel(e.target.value)}>
                                    <option value="">Choose a server...</option>
                                    {nodes.map(n => (
                                        <option key={n.id} value={n.id}>{n.name}{(extras.hiddenServers || []).includes(n.id) ? '  (hidden)' : ''}</option>
                                    ))}
                                </select>
                                {(() => {
                                    const isHidden = !!hideSel && (extras.hiddenServers || []).includes(hideSel);
                                    return (
                                        <button
                                            type="button"
                                            disabled={!hideSel}
                                            onClick={() => { toggleShown(hideSel); }}
                                            className={`ms-btn sm:w-40 justify-center ${isHidden ? 'ms-btn-soft' : 'ms-btn-ghost'} disabled:opacity-40`}
                                        >
                                            {isHidden ? <><IconEye size={15} /> Show again</> : <><IconEyeOff size={15} /> Hide on pages</>}
                                        </button>
                                    );
                                })()}
                            </div>
                            {(extras.hiddenServers || []).length > 0 ? (
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs ms-muted">Hidden now:</span>
                                    {(extras.hiddenServers || []).map(id => {
                                        const n = nodes.find(x => x.id === id);
                                        return (
                                            <button key={id} type="button" onClick={() => toggleShown(id)} title="Show again" aria-label={`Show ${n ? n.name : id} again`} className="inline-flex items-center gap-1.5 h-7 pl-2.5 pr-2 rounded-full border border-amber-500/35 bg-amber-500/10 text-amber-300 text-xs font-semibold cursor-pointer hover:bg-amber-500/20">
                                                {n ? n.name : id} <IconX size={12} />
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-xs ms-muted">No server is hidden. Every server with a link is shown.</p>
                            )}
                        </div>
                    </section>

                    <ProfilesEditor supabase={supabase} userId={user?.id} nodes={nodes} />

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {nodes.map((node, index) => {
                            const type = NODE_TYPE[node.id] || 'stream';
                            return (
                                <div
                                    key={node.id}
                                    className={`ms-card p-4 flex flex-col gap-4 min-w-0 transition-colors ${(extras.hiddenServers || []).includes(node.id) ? 'border-amber-500/30' : node.active ? 'border-emerald-500/30' : 'opacity-80'}`}
                                >
                                    <div className="flex items-start gap-3">
                                        <div className="flex flex-col items-center gap-1 shrink-0">
                                            <button type="button" onClick={() => moveNode(node.id, -1)} disabled={index === 0} aria-label={`Move ${node.name} up`} className="w-6 h-5 text-[10px] leading-none rounded border border-slate-800 bg-slate-950 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer">▲</button>
                                            <span className="ms-code text-[11px] text-slate-300 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1">
                                                {String(index + 1).padStart(2, '0')}
                                            </span>
                                            <button type="button" onClick={() => moveNode(node.id, 1)} disabled={index === nodes.length - 1} aria-label={`Move ${node.name} down`} className="w-6 h-5 text-[10px] leading-none rounded border border-slate-800 bg-slate-950 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer">▼</button>
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <h3 className="text-sm font-bold text-white truncate" title={node.name}>{node.name}</h3>
                                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                                <span className={`ms-badge ${type === 'download' ? 'ms-badge-amber' : 'ms-badge-blue'}`}>{type}</span>
                                                <span className="ms-badge">Limit {node.limit}</span>
                                                <span className={`ms-badge ${node.active ? 'ms-badge-green' : ''}`}>{node.pdlinkBox ? (node.active ? 'Temporary links' : 'Off') : node.active ? 'Active' : 'Off'}</span>
                                                {(extras.hiddenServers || []).includes(node.id) && <span className="ms-badge ms-badge-amber">Hidden on pages</span>}
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={node.active}
                                            aria-label={`${node.active ? 'Disable' : 'Enable'} ${node.name}`}
                                            onClick={() => toggleNodeActive(node.id)}
                                            className={`relative shrink-0 w-12 h-7 rounded-full border transition-colors cursor-pointer ${
                                                node.active ? 'bg-emerald-500 border-emerald-400' : 'bg-slate-800 border-slate-700'
                                            }`}
                                        >
                                            <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                                                node.active ? 'translate-x-5' : 'translate-x-0'
                                            }`} />
                                        </button>
                                    </div>

                                    {node.customDomain && (
                                        <p className="text-xs text-blue-400 flex items-center gap-1.5 min-w-0">
                                            <IconGlobe size={13} className="shrink-0" />
                                            <span className="truncate ms-code">{node.customDomain}</span>
                                        </p>
                                    )}

                                    <div className="flex flex-col gap-2 mt-auto">
                                        {node.pdlink && !(node.optionalKey && node.key && !node.keyOnly) ? (
                                            <div className="ms-alert ms-alert-blue !py-2.5 !text-xs items-center">
                                                <IconLink size={15} className="shrink-0" />
                                                <span>{node.pdlinkBox ? 'One box for GoFile, Pixeldrain, VikingFile, BuzzHeavier and Cloud (switch each in its own card). PDLink has no permanent page: the site makes a fresh 1-hour link at every download, so leave the domain empty. Master switch OFF = nothing is uploaded to PDLink' : node.keyOnly ? 'via PDLink (no key needed). You can also save your own key below; it is kept for the direct upload step and is not used yet' : node.optionalKey ? 'via PDLink (add your own key below to upload directly)' : 'via PDLink (no key needed)'}</span>
                                            </div>
                                        ) : null}
                                        {node.pdlink && !node.optionalKey ? null : (
                                            <button
                                                type="button"
                                                onClick={() => handleOpenModal(node, 'key')}
                                                className={`ms-btn ms-btn-sm ms-btn-block justify-between ${node.key ? 'ms-btn-ghost' : 'ms-btn-soft'}`}
                                            >
                                                <span className="flex items-center gap-2"><IconKey size={15} /> {node.key ? (node.keyOnly ? `${node.keyLabel} saved` : node.keyLabel ? `${node.keyLabel} set (direct upload)` : 'API key set') : (node.keyLabel ? `Add ${node.keyLabel} (optional)` : 'Add API key')}</span>
                                                {node.key ? <IconPencil size={14} /> : <IconPlus size={14} />}
                                            </button>
                                        )}

                                        {node.extraField && (
                                            <button
                                                type="button"
                                                onClick={() => handleOpenModal(node, 'email')}
                                                className={`ms-btn ms-btn-sm ms-btn-block justify-between ${node.email ? 'ms-btn-ghost' : 'ms-btn-soft'}`}
                                            >
                                                <span className="flex items-center gap-2 min-w-0"><IconMail size={15} className="shrink-0" /> <span className="truncate">{node.email ? `${node.extraLabel}: ${node.email}` : `Add ${node.extraLabel}`}</span></span>
                                                {node.email ? <IconPencil size={14} className="shrink-0" /> : <IconPlus size={14} className="shrink-0" />}
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() => handleOpenModal(node, 'domain')}
                                            className="ms-btn ms-btn-sm ms-btn-ghost ms-btn-block justify-between"
                                        >
                                            <span className="flex items-center gap-2"><IconGlobe size={15} /> {node.playerLink ? (node.customDomain ? 'Edit player link' : 'Set player link') : (node.customDomain ? 'Edit custom domain' : 'Set custom domain')}</span>
                                            <IconPencil size={14} />
                                        </button>

                                        {(node.playerLink || node.dlLink) && (
                                            <button
                                                type="button"
                                                onClick={() => handleOpenModal(node, 'dldomain')}
                                                className="ms-btn ms-btn-sm ms-btn-ghost ms-btn-block justify-between"
                                            >
                                                <span className="flex items-center gap-2 min-w-0"><IconLink size={15} className="shrink-0" /> <span className="truncate">{node.dlDomain ? 'Edit download link' : node.dlLink ? 'Set download link' : 'Set download link (multi-quality)'}</span></span>
                                                <IconPencil size={14} className="shrink-0" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </main>
            </div>

            {activeModal && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true">
                    <div className="ms-card w-full max-w-md p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto ms-fade-up">
                        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                            <div className="min-w-0">
                                <h3 className="text-sm font-bold text-white">
                                    {activeModal.type === 'key' ? (activeModal.node.keyLabel ? `Set ${activeModal.node.keyLabel}` : 'Set API key') : activeModal.type === 'email' ? `Set ${activeModal.node.extraLabel}` : activeModal.type === 'dldomain' ? 'Set download link' : activeModal.node.playerLink ? 'Set player link' : 'Set custom domain'}
                                </h3>
                                <p className="text-xs text-blue-400 mt-0.5 truncate">{activeModal.node.name}</p>
                            </div>
                            <button type="button" aria-label="Close" onClick={() => setActiveModal(null)} className="ms-btn ms-btn-ghost ms-btn-sm ms-btn-icon shrink-0">
                                <IconX size={16} />
                            </button>
                        </div>

                        <div>
                            <label className="ms-label" htmlFor="node-input">
                                {activeModal.type === 'key' ? (activeModal.node.keyLabel ? `${activeModal.node.keyLabel} (${activeModal.node.keyHelp || 'your account'}; empty = keep using PDLink)` : 'API key / token') : activeModal.type === 'email' ? activeModal.node.extraLabel : activeModal.type === 'dldomain' ? (activeModal.node.dlLink ? `Download link: use {code} where the file code goes, e.g. https://download.example.xyz/?v={code} (empty = ${activeModal.node.dlDefault || "the host's own /download/code page"}/?v=code)` : 'Download page link (base, or with {code} where the Play ID goes)') : activeModal.node.playerLink ? 'Player link (base, or with {code} where the Play ID goes)' : activeModal.node.pdlinkBox ? 'Only if PDLink gives you a permanent page: write {code} where the share ID goes, e.g. https://example.com/s/{code}. Empty = the site makes a fresh temporary link at every download (recommended)' : 'Custom proxy / mirror domain'}
                            </label>
                            <div className="relative">
                                <input
                                    id="node-input"
                                    type={activeModal.type === 'key' && !showSecret ? 'password' : 'text'}
                                    autoComplete="off"
                                    placeholder={activeModal.type === 'key' ? 'Paste API key here...' : activeModal.type === 'email' ? (activeModal.node.extraField === 'login' ? 'Account login / username' : 'you@example.com') : activeModal.type === 'dldomain' ? (activeModal.node.dlLink ? 'https://download.example.xyz/?v={code}' : 'https://your-site.com/d   (or with {code})') : activeModal.node.playerLink ? 'https://your-player.com/e   (or with {code})' : activeModal.node.pdlinkBox ? 'https://example.com/s/{code}' : 'https://cdn.yourdomain.com'}
                                    value={inputValue}
                                    onChange={(e) => setInputValue(e.target.value)}
                                    className={`ms-input ${activeModal.type === 'key' ? 'pr-12' : ''}`}
                                />
                                {activeModal.type === 'key' && (
                                    <button
                                        type="button"
                                        aria-label={showSecret ? 'Hide key' : 'Show key'}
                                        onClick={() => setShowSecret(v => !v)}
                                        className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                                    >
                                        {showSecret ? <IconEyeOff size={17} /> : <IconEye size={17} />}
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-3 pt-1">
                            <button type="button" onClick={() => setActiveModal(null)} className="ms-btn ms-btn-ghost flex-1">Cancel</button>
                            <button type="button" onClick={handleSaveModal} className="ms-btn ms-btn-primary flex-1">Save changes</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
