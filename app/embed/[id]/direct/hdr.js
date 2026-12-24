// What the picture is: HDR10 / HDR10+ / HLG / Dolby Vision. The file's own facts (read by our worker) decide;
// the file name only fills in what the header cannot say. Used by both players, so they always agree.
export const hdrFromName = (n) => {
    n = String(n || '');
    if (/(^|[^a-z0-9])(dv|dovi|dolby[ ._-]?vision)([^a-z0-9]|$)/i.test(n)) return /hdr10\+|hdr10plus|hdr10|(^|[^a-z0-9])hdr([^a-z0-9]|$)/i.test(n) ? 'DV HDR10' : 'Dolby Vision';
    if (/hdr10\+|hdr10plus/i.test(n)) return 'HDR10+';
    if (/hdr10/i.test(n)) return 'HDR10';
    if (/(^|[^a-z0-9])hlg([^a-z0-9]|$)/i.test(n)) return 'HLG';
    if (/(^|[^a-z0-9])hdr([^a-z0-9]|$)/i.test(n)) return 'HDR';
    return '';
};
export const hdrOf = (info, name) => {
    const a = (info && info.hdr) || ''; const b = hdrFromName(name);
    if (/^(DV|Dolby)/i.test(b) && !/^(DV|Dolby)/i.test(a)) return a && a !== 'HDR' ? `DV ${a}` : b;
    if (b === 'HDR10+' && (!a || a === 'HDR10' || a === 'HDR')) return b;
    return a || b;
};

// language code -> name ("hin" -> "Hindi"), used by both players for the title card and the audio / subtitle names
const LANG = { hin: 'Hindi', eng: 'English', ben: 'Bangla', tam: 'Tamil', tel: 'Telugu', mal: 'Malayalam', kan: 'Kannada', mar: 'Marathi', guj: 'Gujarati', pan: 'Punjabi', urd: 'Urdu', nep: 'Nepali', ara: 'Arabic', jpn: 'Japanese', kor: 'Korean', chi: 'Chinese', zho: 'Chinese', fre: 'French', fra: 'French', ger: 'German', deu: 'German', spa: 'Spanish', por: 'Portuguese', ita: 'Italian', rus: 'Russian', tur: 'Turkish', tha: 'Thai', ind: 'Indonesian', vie: 'Vietnamese', dut: 'Dutch', nld: 'Dutch', swe: 'Swedish', pol: 'Polish', ukr: 'Ukrainian', per: 'Persian', fas: 'Persian', heb: 'Hebrew', gre: 'Greek', ell: 'Greek', cze: 'Czech', ces: 'Czech', dan: 'Danish', fin: 'Finnish', nor: 'Norwegian', hun: 'Hungarian', rum: 'Romanian', ron: 'Romanian' };
let DN = null; try { DN = new Intl.DisplayNames(['en'], { type: 'language' }); } catch (e) { /* old browser */ }
export const langName = (c) => {
    c = String(c || '').toLowerCase();
    if (!c || c === 'und' || c === 'zxx' || c === 'mul') return '';
    if (LANG[c]) return LANG[c];
    try { const n = DN && DN.of(c); if (n && n.toLowerCase() !== c) return n; } catch (e) { /* ignore */ }
    return c.length <= 3 ? c.toUpperCase() : '';
};

// "2160p" -> "4K" (what people call it)
export const qBadge = (q) => { const h = parseInt(q, 10) || 0; return h >= 4000 ? '8K' : h >= 2000 ? '4K' : h >= 1400 ? '2K' : ''; };
