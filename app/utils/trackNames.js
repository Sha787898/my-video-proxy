// Reads the language, the kind (Forced / SDH ...) and the track number out of the file NAME of an audio / subtitle file, so nothing has to be typed.
//   English_sub_1.eng.srt          -> English
//   Hindi_sub_3-Forced.hin.srt     -> Hindi (Forced)
//   Cze_sub_4.cze.srt              -> Czech
//   Movie.audio2.hin.m4a           -> Hindi          (the pattern made by ms-track-tool)
// The movie title is never used as a name.
const ROWS = `eng|en|English;hin|hi|Hindi;ben|bn|Bangla|bengali;urd|ur|Urdu;tam|ta|Tamil;tel|te|Telugu;mal|ml|Malayalam;kan|kn|Kannada;mar|mr|Marathi;guj|gu|Gujarati;pan|pa|Punjabi;nep|ne|Nepali;sin|si|Sinhala;ara|ar|Arabic;fas|fa|Persian|per,farsi;tur|tr|Turkish;heb|he|Hebrew;jpn|ja|Japanese;kor|ko|Korean;zho|zh|Chinese|chi;tha|th|Thai;vie|vi|Vietnamese;ind|id|Indonesian;msa|ms|Malay|may;fil|tl|Filipino|tgl,tagalog;fra|fr|French|fre;deu|de|German|ger;spa|es|Spanish;por|pt|Portuguese;ita|it|Italian;rus|ru|Russian;ukr|uk|Ukrainian;pol|pl|Polish;nld|nl|Dutch|dut;swe|sv|Swedish;nor|no|Norwegian|nob,nno;dan|da|Danish;fin|fi|Finnish;ell|el|Greek|gre;hun|hu|Hungarian;ces|cs|Czech|cze;slk|sk|Slovak|slo;ron|ro|Romanian|rum;bul|bg|Bulgarian;hrv|hr|Croatian;srp|sr|Serbian;slv|sl|Slovenian;lit|lt|Lithuanian;lav|lv|Latvian;est|et|Estonian;isl|is|Icelandic|ice;cat|ca|Catalan;eus|eu|Basque|baq;glg|gl|Galician;sqi|sq|Albanian|alb;mkd|mk|Macedonian|mac;bos|bs|Bosnian;kat|ka|Georgian|geo;hye|hy|Armenian|arm;aze|az|Azerbaijani;kaz|kk|Kazakh;uzb|uz|Uzbek;mon|mn|Mongolian;khm|km|Khmer;mya|my|Burmese|bur;lao|lo|Lao;swa|sw|Swahili;afr|af|Afrikaans;amh|am|Amharic;lat|la|Latin;und||`;
const BY = {};
let ORDER = 0;
ROWS.split(';').forEach((r) => {
  const [c3, c2, name, alts] = r.split('|');
  if (!name) return;
  [c3, c2, name.toLowerCase(), ...String(alts || '').split(',')].filter(Boolean).forEach((k) => { BY[k.toLowerCase()] = { code: c3, name }; });
  ORDER++;
});
// "hin" / "hi" / "Hindi" -> { code: 'hin', name: 'Hindi' }  (empty when unknown)
export function langOf(x) { return BY[String(x || '').toLowerCase().trim()] || null; }
export const langName = (x) => (langOf(x) ? langOf(x).name : '');

const TAGS = [['forced', 'Forced'], ['sdh', 'SDH'], ['hearing impaired', 'SDH'], ['cc', 'CC'], ['commentary', 'Commentary'], ['signs', 'Signs'], ['songs', 'Songs'], ['traditional', 'Traditional'], ['simplified', 'Simplified'], ['brazilian', 'Brazilian'], ['latin american', 'Latin America']];
const EXT = /\.(srt|vtt|ass|ssa|sub|m4a|mp3|aac|ogg|opus|flac|mka|ac3|eac3|dts|mp4|m4v|mkv|webm|mov)$/i;

export function parseTrackName(name) {
  const base = String(name || '').replace(/^.*[\\/]/, '');
  const stemAll = base.replace(/\.[a-z0-9]{1,5}$/i, '');
  const m = /^(.*?)\.([a-z]{2,3})(?:-[A-Za-z]{2,4})?\.[a-z0-9]{2,5}$/i.exec(base);
  let code = ''; let stem = stemAll;
  if (m && langOf(m[2])) { code = langOf(m[2]).code; stem = m[1]; }
  const nm = /(?:^|[^A-Za-z])(?:subtitles?|subs?|audio|aud|track)[ _.\-]?(\d{1,3})(?![0-9])/i.exec(stem);
  const n = nm ? +nm[1] : 0;
  const low = ` ${stem.toLowerCase().replace(/[_.\-]+/g, ' ')} `;
  let tag = '';
  for (const [k, v] of TAGS) if (low.includes(` ${k} `)) { tag = v; break; }
  let lang = code;
  if (!lang) {
    // no code in the name: a full language word (Hindi, English ...) anywhere, or a short code next to "sub" / "audio"
    for (const w of stem.split(/[^A-Za-z]+/)) { const o = w.length > 3 ? langOf(w) : (nm ? langOf(w) : null); if (o && o.code !== 'und') { lang = o.code; break; } }
  }
  const nameOf = lang ? langOf(lang).name : '';
  return { lang, langName: nameOf, tag, n, label: nameOf ? nameOf + (tag ? ` (${tag})` : '') : '' };
}
export const labelFromName = (name) => parseTrackName(name).label;

// what kind of file is this, going by its extension ('' = not a track file)
export function kindOfName(name) {
  const e = (/\.([a-z0-9]{1,5})$/i.exec(String(name || '')) || [])[1];
  if (!e) return '';
  const x = e.toLowerCase();
  if (/^(srt|vtt|ass|ssa)$/.test(x)) return 'subs';
  if (/^(m4a|mp3|aac|ogg|opus|flac|mka|ac3|eac3)$/.test(x)) return 'audio';
  if (/^(mp4|m4v|mkv|webm|mov)$/.test(x)) return 'video';
  return '';
}
export const stripExt = (n) => String(n || '').replace(EXT, '');
export const isFolderLink = (s) => /drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\//i.test(String(s || '')) || /drive\.google\.com\/drive\/(?:u\/\d+\/)?folders/i.test(String(s || ''));
