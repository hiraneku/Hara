/* Studio Zine & Komik — Logika Murni Batch 2 (0 DOM, 100% offline):
   - #6 Speedlines, Focus Burst, Grain Kertas & Risograph Dual-Tone
   - #7 Filter tambahan (Halftone CMYK, Posterize Manga, Duo-Tone)
   - #8 Stiker Vektor Komik & normalizer Sketsa/Tinta Bebas
   - #9 Peta Imposition Lipat Mini-Zine 8-Halaman (1 Lembar A4 Landscape)
   - #10 Template Narasi & Preset Edisi Siap Pakai */

export const FILTER_EKSTRA_B2 = Object.freeze([
  { id: 'cmyk',      label: 'CMYK Dot' },
  { id: 'posterize', label: 'Posterize' },
  { id: 'duotone',   label: 'Duo-Tone' },
]);

export const PRESET_SPEEDLINE = Object.freeze([
  { id: 'tidak',      label: 'Tidak ada' },
  { id: 'radial',     label: 'Focus Burst' },
  { id: 'horizontal', label: 'Garis Gerak' },
]);

export const PRESET_RISO = Object.freeze([
  { id: 'tidak',        label: 'Asli',         c1: '',        c2: '' },
  { id: 'biru-koral',   label: 'Biru–Koral',   c1: '#1E4E8C', c2: '#E85D4A' },
  { id: 'hitam-merah',  label: 'Hitam–Merah',  c1: '#181816', c2: '#D62828' },
  { id: 'hijau-kuning', label: 'Hijau–Kuning', c1: '#1B6B4E', c2: '#E9C46A' },
  { id: 'ungu-emas',    label: 'Ungu–Emas',    c1: '#4A2C7A', c2: '#E79F3D' },
]);

export const STIKER_KOMIK = Object.freeze([
  { id: 'burst',   label: 'Burst',      warna: '#F4A261' },
  { id: 'hati',    label: 'Hati',       warna: '#E63946' },
  { id: 'seru',    label: 'Tanda !',    warna: '#D62828' },
  { id: 'tanya',   label: 'Tanda ?',    warna: '#264653' },
  { id: 'emosi',   label: 'Urat Emosi', warna: '#D62828' },
  { id: 'selotip', label: 'Washi Tape', warna: '#E9D8A6' },
]);

/* Imposition klasik 1 lembar A4 landscape (8 halaman lipat saku):
   Baris atas terbalik 180°: Hal 5 | 4 | 3 | 2
   Baris bawah tegak 0°:    Hal 6 | 7 | 8 (Belakang) | 1 (Sampul) */
export const PETA_LIPAT_MINIZINE = Object.freeze([
  { col: 0, row: 0, pageIdx: 4, rotasi: 180 },
  { col: 1, row: 0, pageIdx: 3, rotasi: 180 },
  { col: 2, row: 0, pageIdx: 2, rotasi: 180 },
  { col: 3, row: 0, pageIdx: 1, rotasi: 180 },
  { col: 0, row: 1, pageIdx: 5, rotasi: 0 },
  { col: 1, row: 1, pageIdx: 6, rotasi: 0 },
  { col: 2, row: 1, pageIdx: 7, rotasi: 0 },
  { col: 3, row: 1, pageIdx: 0, rotasi: 0 },
]);

export const TEMPLATE_ZINE = Object.freeze([
  {
    id: 'diary',
    nama: 'Daily Diary Zine',
    deskripsi: '4 halaman catatan harian bergambar + sampul hangat.',
    rasio: '4:5',
    kertas: 'hangat',
    gayaBingkai: 'sketsa',
    halaman: [
      { layoutId: 'penuh', jenis: 'sampul', judulCover: 'Catatan Hari Ini', subjudulCover: 'Edisi kecil yang ingin diingat' },
      { layoutId: 'duav', jenis: 'isi', balon: [{ jenis: 'narasi', teks: 'Pagi dimulai perlahan dengan cahaya jendela.', x: 0.5, y: 0.12 }] },
      { layoutId: 'tiga', jenis: 'isi', balon: [{ jenis: 'dialog', teks: 'Momen paling sederhana justru paling hangat.', x: 0.45, y: 0.25 }] },
      { layoutId: 'penuh', jenis: 'penutup', balon: [{ jenis: 'narasi', teks: 'Sampai jumpa di edisi esok.', x: 0.5, y: 0.85 }] },
    ],
  },
  {
    id: 'trip',
    nama: 'Trip Photo Zine',
    deskripsi: 'Zine perjalanan 4 halaman bergaya majalah cetak.',
    rasio: 'a4',
    kertas: 'putih',
    gayaBingkai: 'solid',
    halaman: [
      { layoutId: 'penuh', jenis: 'sampul', judulCover: 'Jalan Singkat', subjudulCover: 'Rangkuman foto & sudut kota' },
      { layoutId: 'empat', jenis: 'isi', balon: [{ jenis: 'narasi', teks: 'Perhentian pertama.', x: 0.35, y: 0.08 }] },
      { layoutId: 'splash', jenis: 'isi', balon: [{ jenis: 'narasi', teks: 'Sudut favorit sepanjang perjalanan.', x: 0.45, y: 0.12 }] },
      { layoutId: 'duah', jenis: 'penutup', balon: [{ jenis: 'sfx', teks: 'SNIP!', x: 0.72, y: 0.22 }] },
    ],
  },
  {
    id: 'yonkoma',
    nama: 'Komik 4-Koma',
    deskripsi: 'Strip vertikal 4 panel klasik (Ki–Sho–Ten–Ketsu).',
    rasio: '9:16',
    kertas: 'putih',
    gayaBingkai: 'solid',
    halaman: [
      {
        layoutId: 'yonkoma',
        jenis: 'isi',
        balon: [
          { jenis: 'narasi', teks: 'Awal mula...', x: 0.32, y: 0.07 },
          { jenis: 'dialog', teks: 'Harusnya aman sih!', x: 0.65, y: 0.34 },
          { jenis: 'teriak', teks: 'OH TIDAK!', x: 0.5, y: 0.59 },
          { jenis: 'sfx', teks: 'PLOP!', x: 0.62, y: 0.86 },
        ],
      },
    ],
  },
  {
    id: 'review',
    nama: 'Review Kafe / Buku',
    deskripsi: 'Ulasan mini 2 halaman untuk tempat atau bacaan favorit.',
    rasio: '4:5',
    kertas: 'newsprint',
    gayaBingkai: 'ganda',
    halaman: [
      { layoutId: 'penuh', jenis: 'sampul', judulCover: 'Catatan Rasa', subjudulCover: 'Ulasan singkat 5/5' },
      { layoutId: 'tiga', jenis: 'isi', balon: [{ jenis: 'narasi', teks: 'Kesan utama & rekomendasi.', x: 0.5, y: 0.12 }] },
    ],
  },
  {
    id: 'manifesto',
    nama: 'Manifesto Mini',
    deskripsi: 'Zine noir tegas 2 halaman penuh untuk kutipan & ide.',
    rasio: '4:5',
    kertas: 'gelap',
    gayaBingkai: 'bleed',
    halaman: [
      { layoutId: 'penuh', jenis: 'sampul', judulCover: 'IDE KECIL', subjudulCover: 'Tetap berkarya pelan-pelan' },
      { layoutId: 'diagonal', jenis: 'penutup', balon: [{ jenis: 'narasi', teks: 'Cukup mulai satu panel hari ini.', x: 0.5, y: 0.5 }] },
    ],
  },
]);

export function buatStikerKomik(stikerId = 'burst', buatId) {
  const def = STIKER_KOMIK.find(s => s.id === stikerId) || STIKER_KOMIK[0];
  return {
    id: buatId ? buatId('st') : `st-${Date.now().toString(36)}`,
    jenis: def.id,
    x: 0.5,
    y: 0.5,
    ukuran: 0.14,
    rotasi: 0,
    warna: def.warna,
  };
}

export function normalisasiStiker(arr) {
  if (!Array.isArray(arr)) return [];
  const valid = new Set(STIKER_KOMIK.map(s => s.id));
  return arr.slice(0, 24).map(s => {
    if (!s || typeof s !== 'object' || !valid.has(s.jenis)) return null;
    return {
      id: String(s.id || `st-${Date.now().toString(36)}`).slice(0, 48),
      jenis: s.jenis,
      x: Math.min(0.95, Math.max(0.05, Number(s.x ?? 0.5))),
      y: Math.min(0.95, Math.max(0.05, Number(s.y ?? 0.5))),
      ukuran: Math.min(0.4, Math.max(0.06, Number(s.ukuran ?? 0.14))),
      rotasi: Math.min(180, Math.max(-180, Number(s.rotasi ?? 0))),
      warna: typeof s.warna === 'string' && /^#[0-9a-fA-F]{6}$/.test(s.warna) ? s.warna : '#E63946',
    };
  }).filter(Boolean);
}

export function normalisasiSketsaPanel(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, 80).map(gores => {
    if (!gores || !Array.isArray(gores.pts) || gores.pts.length < 2) return null;
    return {
      warna: typeof gores.warna === 'string' && /^#[0-9a-fA-F]{6}$/.test(gores.warna) ? gores.warna : '#181816',
      tebal: Math.min(20, Math.max(1, Number(gores.tebal) || 3)),
      pts: gores.pts.slice(0, 120).map(pt => [
        Math.min(1, Math.max(0, Number(pt[0]) || 0)),
        Math.min(1, Math.max(0, Number(pt[1]) || 0)),
      ]),
    };
  }).filter(Boolean);
}

export function hitungSlotMiniZineA4(W = 1684, H = 1190, margin = 36) {
  const cw = (W - margin * 2) / 4;
  const ch = (H - margin * 2) / 2;
  return PETA_LIPAT_MINIZINE.map(s => ({
    ...s,
    x: margin + s.col * cw,
    y: margin + s.row * ch,
    w: cw,
    h: ch,
  }));
}
