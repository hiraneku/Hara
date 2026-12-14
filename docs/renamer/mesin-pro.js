/**
 * Mesin Transformasi Generasi Baru — Renamer V2 (Fase 2)
 *
 * 100% murni (zero-DOM), ringan, dan deterministik:
 *  - Penomoran Pro: Arab berpadding, Alfabet (A..Z, AA..), Angka Romawi (I..MMM)
 *  - Ekstraktor Tanggal Cerdas (Smart Date) + Format Pola + Offset Jam/Zona Waktu
 *  - Split & Reorder Fragmen ({1}, {2}, {-1}, ...)
 *  - Impor Daftar Nama (per baris & CSV map lama,baru)
 *  - Transliterasi Romaji (Hiragana/Katakana) + Diakritik + Slugify Web/SEO + Lookup Table
 *  - Hash Pendek Deterministik ({hash6}/{sha6}) & Kode Acak Stabil ({rand4})
 */

/* ── 1. Penomoran Pro (Arab · Alfabet · Romawi) ── */

export function angkaKeAlfabet(n, upper = true) {
  let num = Math.max(1, Math.floor(Number(n) || 1));
  let out = '';
  while (num > 0) {
    num--;
    out = String.fromCharCode((upper ? 65 : 97) + (num % 26)) + out;
    num = Math.floor(num / 26);
  }
  return out;
}

const ROMAN_MAP = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
  [100, 'C'],  [90, 'XC'],  [50, 'L'],  [40, 'XL'],
  [10, 'X'],   [9, 'IX'],   [5, 'V'],   [4, 'IV'],
  [1, 'I'],
];

export function angkaKeRomawi(n, upper = true) {
  let num = Math.max(1, Math.min(3999, Math.floor(Number(n) || 1)));
  let out = '';
  for (const [val, sym] of ROMAN_MAP) {
    while (num >= val) {
      out += sym;
      num -= val;
    }
  }
  return upper ? out : out.toLowerCase();
}

export function formatAngkaPro(value, { style = 'arabic', digits = 2 } = {}) {
  const num = Math.max(0, Math.floor(Number(value) || 0));
  switch (style) {
    case 'alpha-upper': return angkaKeAlfabet(num || 1, true);
    case 'alpha-lower': return angkaKeAlfabet(num || 1, false);
    case 'roman-upper': return angkaKeRomawi(num || 1, true);
    case 'roman-lower': return angkaKeRomawi(num || 1, false);
    default:            return String(num).padStart(Math.max(1, Number(digits) || 1), '0');
  }
}

/* ── 2. Hash Pendek Deterministik & Kode Acak Stabil ── */

export function hashPendek(seed = '', len = 6, radix = 16) {
  const str = String(seed || '');
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (c + i);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  const combined = h1.toString(radix).padStart(8, '0') + h2.toString(radix).padStart(8, '0');
  return combined.slice(0, Math.max(1, len));
}

/* ── 3. Ekstraktor Tanggal Cerdas (Smart Date) & Format Pola ── */

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function validTanggal(y, m, d, hh = 0, mm = 0, ss = 0) {
  if (y < 1970 || y > 2099 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) return null;
  const dt = new Date(y, m - 1, d, hh, mm, ss);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

/**
 * Mendeteksi tanggal (dan jam opsional) di dalam nama berkas.
 * Mengembalikan `{ date: Date, matched: string }` atau `null`.
 */
export function ekstrakTanggalDariNama(baseName = '') {
  const s = String(baseName || '');

  // Pola 1: YYYY[-_./]MM[-_./]DD dengan jam opsional (mis. 2026-04-12_15-30-45 atau IMG_2026_09_29)
  let m = s.match(/(?<!\d)((?:19|20)\d{2})[-_./](\d{2})[-_./](\d{2})(?:[T _-](\d{2})[-_.:]?(\d{2})(?:[-_.:]?(\d{2}))?)?(?!\d)/);
  if (m) {
    const dt = validTanggal(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    if (dt) return { date: dt, matched: m[0] };
  }

  // Pola 2: Kompak 8 digit YYYYMMDD + jam opsional 6/4 digit (mis. IMG_20260412_153045, WA-20260412, Screenshot_20260412-083012)
  m = s.match(/(?<!\d)((?:19|20)\d{2})(\d{2})(\d{2})(?:[T _-](\d{2})(\d{2})(\d{2})?)?(?!\d)/);
  if (m) {
    const dt = validTanggal(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    if (dt) return { date: dt, matched: m[0] };
  }

  // Pola 3: DD[-_./]MM[-_./]YYYY (mis. 12-04-2026 atau 29.09.2026)
  m = s.match(/(?<!\d)(\d{2})[-_./](\d{2})[-_./]((?:19|20)\d{2})(?!\d)/);
  if (m) {
    const dt = validTanggal(+m[3], +m[2], +m[1]);
    if (dt) return { date: dt, matched: m[0] };
  }

  return null;
}

/**
 * Memformat objek Date sesuai pola (`YYYY`, `YY`, `MMM`, `MM`, `DD`, `HH`, `mm`, `ss`)
 * dengan dukungan geser jam/zona waktu (`offsetHours`).
 */
export function formatTanggalPola(date, pola = 'YYYY-MM-DD', offsetHours = 0) {
  const base = date instanceof Date && !isNaN(date.getTime()) ? date : new Date();
  const shiftMs = (Number(offsetHours) || 0) * 3600000;
  const d = shiftMs ? new Date(base.getTime() + shiftMs) : base;

  const YYYY = String(d.getFullYear());
  const YY = YYYY.slice(-2);
  const MM = String(d.getMonth() + 1).padStart(2, '0');
  const MMM = BULAN_PENDEK[d.getMonth()] || MM;
  const DD = String(d.getDate()).padStart(2, '0');
  const HH = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');

  return String(pola || 'YYYY-MM-DD')
    .replace(/YYYY/g, YYYY)
    .replace(/YY/g, YY)
    .replace(/MMM/g, MMM)
    .replace(/MM/g, MM)
    .replace(/DD/g, DD)
    .replace(/HH/g, HH)
    .replace(/mm/g, mm)
    .replace(/ss/g, ss);
}

/* ── 4. Split & Reorder Fragmen ── */

export function pecahDanSusun(baseName = '', { delimiter = '_', template = '{1}_{2}', trimParts = true } = {}) {
  const str = String(baseName || '');
  if (!str || !template) return str;
  const delim = delimiter === '' ? '_' : String(delimiter);
  const parts = str.split(delim).map(s => (trimParts ? s.trim() : s));
  if (parts.length <= 1) return str;

  const hasil = String(template).replace(/\{(-?\d+)\}/g, (_, rawIdx) => {
    const k = parseInt(rawIdx, 10);
    if (k > 0) return parts[k - 1] ?? '';
    if (k < 0) return parts[parts.length + k] ?? '';
    return '';
  });

  // Rapikan pemisah ganda di ujung jika sebagian slot kosong
  const escD = delim.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return hasil
    .replace(new RegExp(`(?:${escD}){2,}`, 'g'), delim)
    .replace(new RegExp(`^${escD}+|${escD}+$`, 'g'), '')
    .trim() || str;
}

/* ── 5. Impor Daftar Nama (Per Baris / CSV Map) ── */

export function uraiDaftarNama(listText = '', mode = 'replace') {
  const lines = String(listText || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  if (mode === 'csv-map') {
    const map = new Map();
    for (const line of lines) {
      // Pisahkan dengan koma atau tab atau "=>" atau "="
      const sepMatch = line.match(/^([^,;\t=>]+?)(?:\s*=>\s*|\s*[,;\t]\s*)(.+)$/);
      if (sepMatch) {
        const key = sepMatch[1].trim().replace(/^"|"$/g, '').toLowerCase();
        const val = sepMatch[2].trim().replace(/^"|"$/g, '');
        if (key && val) map.set(key, val);
      }
    }
    return { lines, map };
  }

  return { lines, map: null };
}

/* ── 6. Transliterasi (Romaji + Diakritik), Slugify Pro & Lookup Table ── */

const KANA_2 = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo', しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho', にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo', みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo', ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja',  じゅ: 'ju',  じょ: 'jo',  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
};

const KANA_1 = {
  あ: 'a',  い: 'i',  う: 'u',  え: 'e',  お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'wo', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ぁ: 'a',  ぃ: 'i',  ぅ: 'u',  ぇ: 'e',  ぉ: 'o',
  ー: '-',
};

function katakanaKeHiragana(s) {
  return s.replace(/[\u30A1-\u30F6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

export function transliterasiRomaji(teks = '') {
  const hira = katakanaKeHiragana(String(teks || ''));
  let out = '';
  for (let i = 0; i < hira.length; i++) {
    const ch = hira[i];
    // Sokuon (っ) menggandakan konsonan berikutnya
    if (ch === 'っ' && i + 1 < hira.length) {
      const next2 = KANA_2[hira.slice(i + 1, i + 3)];
      const next1 = KANA_1[hira[i + 1]];
      const rom = next2 || next1 || '';
      if (rom && /^[a-z]/.test(rom)) out += rom[0];
      continue;
    }
    const pair = hira.slice(i, i + 2);
    if (KANA_2[pair]) {
      out += KANA_2[pair];
      i++;
      continue;
    }
    if (KANA_1[ch]) {
      out += KANA_1[ch];
      continue;
    }
    out += ch;
  }
  return out;
}

const EXTRA_LATIN = {
  ß: 'ss', æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE', ø: 'o', Ø: 'O',
  đ: 'd', Đ: 'D', ł: 'l', Ł: 'L', þ: 'th', Þ: 'TH',
};

export function keAsciiBersih(teks = '') {
  let s = transliterasiRomaji(teks);
  s = s.replace(/[ßæÆœŒøØđĐłŁþÞ]/g, ch => EXTRA_LATIN[ch] || ch);
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
}

export function buatSlugPro(teks = '', separator = '-') {
  const sep = separator === '_' ? '_' : '-';
  const escSep = sep === '-' ? '\\-' : '_';
  return keAsciiBersih(teks)
    .toLowerCase()
    .replace(/['"`]/g, '')
    .replace(/[^a-z0-9]+/g, sep)
    .replace(new RegExp(`${escSep}{2,}`, 'g'), sep)
    .replace(new RegExp(`^${escSep}|${escSep}$`, 'g'), '');
}

export function terapkanPetaGanti(teks = '', tableText = '', matchCase = false) {
  let hasil = String(teks || '');
  const lines = String(tableText || '').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(.+?)\s*(?:=>|=)\s*(.*)$/);
    if (!m) continue;
    const cari = m[1].trim();
    const ganti = m[2].trim();
    if (!cari) continue;
    const escaped = cari.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    hasil = hasil.replace(new RegExp(escaped, matchCase ? 'g' : 'gi'), () => ganti);
  }
  return hasil;
}

/* ── 7. Format Durasi Audio/Video & Segmen Folder Induk ── */

export function formatDurasiSingkat(detik) {
  const s = Math.floor(Number(detik) || 0);
  if (s <= 0) return 'unknown';
  const m = Math.floor(s / 60);
  const sisa = s % 60;
  return m > 0 ? `${m}m${String(sisa).padStart(2, '0')}s` : `${sisa}s`;
}

export function segmenFolder(path = '', level = 1) {
  const parts = String(path || '')
    .replace(/\\/g, '/')
    .split('/')
    .map(x => x.trim())
    .filter(Boolean);
  if (!parts.length) return '';
  const idx = parts.length - level;
  return idx >= 0 ? parts[idx] : '';
}
