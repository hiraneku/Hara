/* Logika murni Studio Foto (Fase 1 + Fase 2, tanpa DOM wajib).
   Mencakup:
   - Model resep non-destruktif (geometri, cahaya, warna, detail, preset,
     Tone Curve RGB/R/G/B, HSL 8-saluran, Split Toning/Color Grading,
     lapisan Teks tipografi, Goresan/Bentuk/Sensor Privasi, & Bingkai estetik)
   - Spline Monotone Cubic Hermite (Fritsch-Carlson) untuk Tone Curve LUT 256
   - Konversi RGB↔HSL & Color Mixer 8 saluran + Split Toning
   - Tata letak Kolase multi-foto (2–6 foto)
   - Histogram RGB + Auto Cahaya + Riwayat Undo/Redo 60 langkah */

export const KUNCI_ATUR = [
  'exposure', 'brightness', 'contrast', 'highlights', 'shadows', 'whites', 'blacks',
  'temperature', 'tint', 'vibrance', 'saturation',
  'clarity', 'sharpen', 'sharpenRadius', 'sharpenMask', 'dehaze', 'denoise',
  'vignette', 'grain', 'fade',
];

export const BATAS_ATUR = Object.freeze({
  exposure:      [-100, 100],
  brightness:    [-100, 100],
  contrast:      [-100, 100],
  highlights:    [-100, 100],
  shadows:       [-100, 100],
  whites:        [-100, 100],
  blacks:        [-100, 100],
  temperature:   [-100, 100],
  tint:          [-100, 100],
  vibrance:      [-100, 100],
  saturation:    [-100, 100],
  clarity:       [-100, 100],
  sharpen:       [0, 100],
  sharpenRadius: [5, 30],
  sharpenMask:   [0, 100],
  dehaze:        [-100, 100],
  denoise:       [0, 100],
  vignette:      [-100, 100],
  grain:         [0, 100],
  fade:          [0, 100],
});

/* F6.1: Preset cepat Color Calibration (RGB Primaries + Shadow Tint) */
export const KALIBRASI_PRESET = Object.freeze([
  { id: 'netral', label: 'Netral', nilai: { shadowTint: 0, rHue: 0, rSat: 0, gHue: 0, gSat: 0, bHue: 0, bSat: 0 } },
  { id: 'teal-orange', label: 'Teal & Orange', nilai: { shadowTint: -8, rHue: 18, rSat: 14, gHue: 22, gSat: -10, bHue: -46, bSat: 24 } },
  { id: 'moody-film', label: 'Moody Film', nilai: { shadowTint: -14, rHue: 10, rSat: -8, gHue: 36, gSat: -24, bHue: -28, bSat: -12 } },
  { id: 'kulit-hangat', label: 'Kulit Hangat', nilai: { shadowTint: 6, rHue: 24, rSat: 18, gHue: 12, gSat: 6, bHue: -14, bSat: -6 } },
]);

/* F6.3: Opsi Toning Film untuk mode B&W Channel Mixer Pro */
export const BW_TONING_OPSI = Object.freeze([
  { id: 'netral',   label: 'Netral' },
  { id: 'sepia',    label: 'Sepia' },
  { id: 'selenium', label: 'Selenium' },
  { id: 'platinum', label: 'Platinum' },
  { id: 'split',    label: 'Split B&W' },
]);

export const RASIO_CROP = Object.freeze([
  { id: 'bebas', label: 'Bebas', nilai: null },
  { id: 'asli',  label: 'Asli',  nilai: 0 },
  { id: '1:1',   label: '1:1',   nilai: 1 },
  { id: '4:5',   label: '4:5',   nilai: 4 / 5 },
  { id: '3:4',   label: '3:4',   nilai: 3 / 4 },
  { id: '16:9',  label: '16:9',  nilai: 16 / 9 },
  { id: '9:16',  label: '9:16',  nilai: 9 / 16 },
  { id: '3:2',   label: '3:2',   nilai: 3 / 2 },
  { id: '2:3',   label: '2:3',   nilai: 2 / 3 },
]);

/* 8 saluran warna standar HSL / Color Mixer */
export const HSL_SALURAN = Object.freeze([
  { id: 'merah',   label: 'Merah',   sudut: 0,   hex: '#ef4444' },
  { id: 'oranye',  label: 'Oranye',  sudut: 30,  hex: '#f97316' },
  { id: 'kuning',  label: 'Kuning',  sudut: 60,  hex: '#eab308' },
  { id: 'hijau',   label: 'Hijau',   sudut: 120, hex: '#22c55e' },
  { id: 'aqua',    label: 'Aqua',    sudut: 180, hex: '#06b6d4' },
  { id: 'biru',    label: 'Biru',    sudut: 225, hex: '#3b82f6' },
  { id: 'ungu',    label: 'Ungu',    sudut: 275, hex: '#a855f7' },
  { id: 'magenta', label: 'Magenta', sudut: 320, hex: '#ec4899' },
]);

export const FONT_TEKS = Object.freeze([
  { id: 'sans',    label: 'Sans',    css: 'Inter, system-ui, sans-serif' },
  { id: 'serif',   label: 'Serif',   css: '"Instrument Serif", Georgia, serif' },
  { id: 'mono',    label: 'Mono',    css: '"JetBrains Mono", ui-monospace, monospace' },
  { id: 'display', label: 'Tegas',   css: 'Impact, "Arial Black", sans-serif' },
  { id: 'skrip',   label: 'Tulisan', css: 'Georgia, "Times New Roman", cursive, serif' },
]);

export const BINGKAI_JENIS = Object.freeze([
  { id: 'tanpa',       label: 'Tanpa' },
  { id: 'polos',       label: 'Polos' },
  { id: 'polaroid',    label: 'Polaroid' },
  { id: 'exif-kamera', label: 'Kamera EXIF' },
  { id: 'film-35mm',   label: 'Film 35mm' },
  { id: 'instax-mini', label: 'Instax Mini' },
  { id: 'galeri',      label: 'Galeri' },
  { id: 'majalah',     label: 'Majalah' },
  { id: 'palet-warna', label: 'Palet Warna' },
  { id: 'washi',       label: 'Washi Tape' },
  { id: 'rasio-1:1',      label: 'Feed 1:1',      rasio: 1 },
  { id: 'rasio-4:5',      label: 'Feed 4:5',      rasio: 4 / 5 },
  { id: 'rasio-16:9',     label: 'Layar 16:9',    rasio: 16 / 9 },
  { id: 'rasio-9:16',     label: 'Story 9:16',    rasio: 9 / 16 },
  { id: 'mockup-browser', label: 'Browser macOS', mockup: true },
  { id: 'mockup-ponsel',  label: 'Ponsel',        mockup: true },
  { id: 'mockup-kartu3d', label: 'Kartu 3D',      mockup: true },
]);

export const GRADIEN_BINGKAI = Object.freeze([
  { id: 'senja',    label: 'Senja',    dari: '#ff9a76', ke: '#6a4c93', sudut: 135 },
  { id: 'samudra',  label: 'Samudra',  dari: '#2b5876', ke: '#4e4376', sudut: 135 },
  { id: 'krem',     label: 'Krem',     dari: '#fbf6ee', ke: '#e7d9c4', sudut: 160 },
  { id: 'lavendel', label: 'Lavendel', dari: '#d9c5f4', ke: '#f7d6e0', sudut: 135 },
  { id: 'hutan',    label: 'Hutan',    dari: '#134e5e', ke: '#71b280', sudut: 135 },
  { id: 'arang',    label: 'Arang',    dari: '#232526', ke: '#414345', sudut: 145 },
  { id: 'mawar',    label: 'Mawar',    dari: '#f6d5f7', ke: '#fbe9d7', sudut: 135 },
  { id: 'fajar',    label: 'Fajar',    dari: '#1d2b64', ke: '#f8cdda', sudut: 135 },
]);

export const KURVA_PRESET = Object.freeze([
  { id: 'linear',  label: 'Linear',   titik: [[0, 0], [1, 1]] },
  { id: 's-halus', label: 'S-Halus',  titik: [[0, 0], [0.25, 0.2], [0.75, 0.8], [1, 1]] },
  { id: 'kontras', label: 'Kontras',  titik: [[0, 0], [0.22, 0.13], [0.5, 0.5], [0.78, 0.87], [1, 1]] },
  { id: 'matte',   label: 'Matte',    titik: [[0, 0.12], [0.25, 0.28], [0.75, 0.78], [1, 0.94]] },
  { id: 'terang',  label: 'Terang',   titik: [[0, 0], [0.45, 0.58], [1, 1]] },
]);

export const CROP_AWAL = Object.freeze({ x: 0, y: 0, w: 1, h: 1, rasio: 'bebas' });
export const MAKS_TEKS = 20;
export const MAKS_GORESAN = 120;
export const MAKS_LAPISAN = 12;
export const MAKS_MASKER = 10;
export const MAKS_RETOUCH = 120;
export const MAKS_LIQUIFY = 48;

export const RETOUCH_JENIS = Object.freeze(['heal', 'clone', 'dodge', 'burn', 'skin', 'detail', 'redeye', 'magic']);
export const LIQUIFY_MODE = Object.freeze([
  { id: 'push',        label: 'Dorong' },
  { id: 'bloat',       label: 'Kembung' },
  { id: 'pinch',       label: 'Kecilkan' },
  { id: 'reconstruct', label: 'Pulihkan' },
]);

export const BLEND_MODES = Object.freeze([
  { id: 'source-over', label: 'Normal' },
  { id: 'multiply',    label: 'Multiply' },
  { id: 'screen',      label: 'Screen' },
  { id: 'overlay',     label: 'Overlay' },
  { id: 'soft-light',  label: 'Soft Light' },
  { id: 'darken',      label: 'Darken' },
  { id: 'lighten',     label: 'Lighten' },
  { id: 'color',       label: 'Color' },
]);

export const MASKER_PARAM = Object.freeze([
  { id: 'exposure',    label: 'Eksposur' },
  { id: 'contrast',    label: 'Kontras' },
  { id: 'highlights',  label: 'Sorotan' },
  { id: 'shadows',     label: 'Bayangan' },
  { id: 'temperature', label: 'Suhu' },
  { id: 'saturation',  label: 'Saturasi' },
  { id: 'clarity',     label: 'Kejelasan' },
]);

export const jepit = (v, min, max) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return n < min ? min : (n > max ? max : n);
};

export function kurvaAwal() {
  return {
    rgb: [[0, 0], [1, 1]],
    r:   [[0, 0], [1, 1]],
    g:   [[0, 0], [1, 1]],
    b:   [[0, 0], [1, 1]],
  };
}

export function hslAwal() {
  const o = {};
  for (const s of HSL_SALURAN) o[s.id] = { h: 0, s: 0, l: 0 };
  return o;
}

export function gradingAwal() {
  return {
    bayangan: { h: 215, s: 0 },
    tengah:   { h: 35,  s: 0 },
    sorot:    { h: 40,  s: 0 },
    imbang:   0,
  };
}

export function bingkaiAwal() {
  return {
    jenis: 'tanpa',
    tebal: 18,
    warna: '#ffffff',
    gradien: '',
    mesh: '',
    noise: 0,
    isianPerluas: 'standar',
    latarBuram: false,
    sudut: 0,
    bayangan: 0,
    garisDalam: false,
    teksBawah: '',
    teksJudul: '',
    teksSub: '',
  };
}

/* F4.5 + F5.5: Efek Optik, Analog, Distorsi, & Artistik */
export const LEAK_PRESET = [
  { id: 'tanpa',   label: 'Tanpa' },
  { id: 'hangat',  label: 'Hangat' },
  { id: 'senja',   label: 'Senja' },
  { id: 'pelangi', label: 'Pelangi' },
  { id: 'film',    label: 'Film Klasik' },
];

export const FLARE_PRESET = Object.freeze([
  { id: 'tanpa',    label: 'Tanpa' },
  { id: 'pelangi',  label: 'Pelangi' },
  { id: 'matahari', label: 'Sinar Surya' },
  { id: 'prisma',   label: 'Prisma' },
]);

export const CERMIN_MODE = Object.freeze([
  { id: 'tanpa',       label: 'Tanpa' },
  { id: 'kiri',        label: 'Cermin Kiri' },
  { id: 'kanan',       label: 'Cermin Kanan' },
  { id: 'atas',        label: 'Refleksi Air' },
  { id: 'kaleidoskop', label: 'Kaleidoskop' },
]);

export const GAYA_ARTISTIK = Object.freeze([
  { id: 'tanpa',    label: 'Tanpa' },
  { id: 'pixel',    label: 'Pixel Art' },
  { id: 'halftone', label: 'Halftone' },
  { id: 'sketsa',   label: 'Sketsa Pensil' },
  { id: 'lukisan',  label: 'Lukisan Cat' },
]);

/* F5.8: Pemandu Komposisi Pro & Mode Pindai Dokumen */
export const PANDUAN_KOMPOSISI = Object.freeze([
  { id: '3x3',      label: '3×3' },
  { id: '4x4',      label: '4×4' },
  { id: 'golden',   label: 'Golden Ratio' },
  { id: 'spiral',   label: 'Spiral' },
  { id: 'diagonal', label: 'Diagonal' },
  { id: 'safe',     label: 'Safe Zone' },
]);

export const SCAN_DOKUMEN_MODE = Object.freeze([
  { id: 'tanpa',       label: 'Normal' },
  { id: 'bersih',      label: 'Kertas Bersih' },
  { id: 'hitam-putih', label: 'Dokumen H&P' },
  { id: 'papan-tulis', label: 'Papan Tulis' },
]);

/* F5.9: Tata Letak Freestyle Scrapbook (posisi, skala, rotasi miring deterministik) */
export function daftarSlotScrapbook(jumlah = 4, seed = 1) {
  const n = jepit(Math.round(jumlah), 2, 6);
  const preset = {
    2: [[0.30, 0.42, 0.50, -7], [0.70, 0.58, 0.50, 6]],
    3: [[0.28, 0.30, 0.44, -8], [0.72, 0.34, 0.44, 7], [0.50, 0.72, 0.48, -3]],
    4: [[0.28, 0.28, 0.42, -6], [0.72, 0.28, 0.42, 7], [0.30, 0.72, 0.42, 5], [0.72, 0.72, 0.42, -5]],
    5: [[0.26, 0.25, 0.38, -7], [0.74, 0.25, 0.38, 6], [0.24, 0.74, 0.38, 5], [0.76, 0.74, 0.38, -6], [0.50, 0.50, 0.40, 2]],
    6: [[0.24, 0.25, 0.34, -6], [0.52, 0.24, 0.34, 4], [0.78, 0.27, 0.34, -5], [0.25, 0.74, 0.34, 6], [0.52, 0.75, 0.34, -4], [0.78, 0.73, 0.34, 5]],
  }[n];
  let s = (Math.abs(Math.round(seed)) * 9301 + 49297) % 233280;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  return preset.map(([x, y, w, rot]) => {
    const jitter = seed > 1 ? 1 : 0;
    return {
      x: jepit(x + (rnd() - 0.5) * 0.1 * jitter, 0.18, 0.82),
      y: jepit(y + (rnd() - 0.5) * 0.1 * jitter, 0.18, 0.82),
      w,
      rot: Math.round(rot + (rnd() - 0.5) * 14 * jitter),
    };
  });
}

export const WARNA_COLOR_POP = Object.freeze([
  { id: 'merah',  label: 'Merah',  hue: 0,   hex: '#ef4444' },
  { id: 'oranye', label: 'Oranye', hue: 28,  hex: '#f97316' },
  { id: 'kuning', label: 'Kuning', hue: 54,  hex: '#eab308' },
  { id: 'hijau',  label: 'Hijau',  hue: 128, hex: '#22c55e' },
  { id: 'biru',   label: 'Biru',   hue: 214, hex: '#3b82f6' },
  { id: 'ungu',   label: 'Ungu',   hue: 285, hex: '#a855f7' },
]);

/* F5.7: Gradien Teks & 10 Templat Tipografi 1-Ketuk */
export const GRADIEN_TEKS = Object.freeze([
  { id: 'senja',   label: 'Senja',   warna: ['#f97316', '#ec4899'], css: 'linear-gradient(90deg,#f97316,#ec4899)' },
  { id: 'emas',    label: 'Emas',    warna: ['#fef08a', '#d97706'], css: 'linear-gradient(90deg,#fef08a,#d97706)' },
  { id: 'neon',    label: 'Neon',    warna: ['#22d3ee', '#c084fc'], css: 'linear-gradient(90deg,#22d3ee,#c084fc)' },
  { id: 'samudra', label: 'Samudra', warna: ['#38bdf8', '#2563eb'], css: 'linear-gradient(90deg,#38bdf8,#2563eb)' },
  { id: 'mawar',   label: 'Mawar',   warna: ['#fda4af', '#e11d48'], css: 'linear-gradient(90deg,#fda4af,#e11d48)' },
  { id: 'pelangi', label: 'Pelangi', warna: ['#f87171', '#facc15', '#34d399', '#60a5fa'], css: 'linear-gradient(90deg,#f87171,#facc15,#34d399,#60a5fa)' },
]);

export const TEMPLAT_TEKS = Object.freeze([
  {
    id: 'majalah', label: 'Majalah', contoh: 'HARA ISSUE',
    gaya: { font: 'serif', tebal: false, miring: false, ukuran: 9.5, warna: '#ffffff', gradien: '', latar: 'none', gayaLatar: 'solid', outline: 0, bayangan: true, neon: false, spasi: 8, lengkung: 0 },
  },
  {
    id: 'kutipan', label: 'Kutipan', contoh: '“Momen kecil, kenangan besar.”',
    gaya: { font: 'serif', tebal: false, miring: true, ukuran: 5.5, warna: '#ffffff', gradien: '', latar: '#0f1115', gayaLatar: 'glass', latarAlpha: 44, outline: 0, bayangan: false, neon: false, spasi: 1, lengkung: 0 },
  },
  {
    id: 'lokasi', label: 'Tag Lokasi', contoh: '📍 JAKARTA · ID',
    gaya: { font: 'sans', tebal: true, miring: false, ukuran: 4.4, warna: '#ffffff', gradien: '', latar: '#0f1115', gayaLatar: 'glass', latarAlpha: 52, outline: 0, bayangan: false, neon: false, spasi: 3, lengkung: 0 },
  },
  {
    id: 'neon', label: 'Neon Glow', contoh: 'MIDNIGHT',
    gaya: { font: 'tebal', tebal: true, miring: false, ukuran: 8.5, warna: '#67e8f9', gradien: 'neon', latar: 'none', gayaLatar: 'solid', outline: 0, bayangan: false, neon: true, spasi: 4, lengkung: 0 },
  },
  {
    id: 'lengkung', label: 'Lengkung', contoh: 'GOLDEN HOUR',
    gaya: { font: 'tebal', tebal: true, miring: false, ukuran: 6.5, warna: '#fde047', gradien: 'emas', latar: 'none', gayaLatar: 'solid', outline: 2, outlineWarna: '#111214', bayangan: true, neon: false, spasi: 4, lengkung: 45 },
  },
  {
    id: 'senja', label: 'Gradien Senja', contoh: 'SUNSET VIBES',
    gaya: { font: 'tebal', tebal: true, miring: false, ukuran: 8, warna: '#f97316', gradien: 'senja', latar: 'none', gayaLatar: 'solid', outline: 0, bayangan: true, neon: false, spasi: 2, lengkung: 0 },
  },
  {
    id: 'stempel', label: 'Stempel Film', contoh: 'ARCHIVE · 35MM',
    gaya: { font: 'mono', tebal: true, miring: false, ukuran: 4.5, warna: '#facc15', gradien: '', latar: '#facc15', gayaLatar: 'garis', latarAlpha: 85, outline: 0, bayangan: false, neon: false, spasi: 5, lengkung: 0 },
  },
  {
    id: 'minimal', label: 'Minimal', contoh: 'SIMPLE STORY',
    gaya: { font: 'sans', tebal: false, miring: false, ukuran: 4.8, warna: '#ffffff', gradien: '', latar: '#0f1115', gayaLatar: 'solid', latarAlpha: 72, outline: 0, bayangan: false, neon: false, spasi: 7, lengkung: 0 },
  },
  {
    id: 'komik', label: 'Sorot Komik', contoh: 'BOOM!',
    gaya: { font: 'tebal', tebal: true, miring: true, ukuran: 9, warna: '#facc15', gradien: '', latar: 'none', gayaLatar: 'solid', outline: 7, outlineWarna: '#0f1115', bayangan: true, neon: false, spasi: 1, lengkung: -20 },
  },
  {
    id: 'tangan', label: 'Catatan', contoh: 'hari yang tenang',
    gaya: { font: 'tangan', tebal: false, miring: true, ukuran: 7.5, warna: '#fef3c7', gradien: '', latar: 'none', gayaLatar: 'solid', outline: 0, bayangan: true, neon: false, spasi: 0, lengkung: 0 },
  },
]);

export function efekAwal() {
  return {
    bokehJenis: 'tanpa',   /* 'tanpa' | 'radial' | 'linear' */
    bokehKuat: 45,         /* 0..100 */
    bokehCx: 0.5,
    bokehCy: 0.5,
    bokehUkuran: 32,       /* 10..80 */
    bokehSudut: 0,         /* -90..90 */
    leakJenis: 'tanpa',    /* 'tanpa' | 'hangat' | 'senja' | 'pelangi' | 'film' */
    leakKuat: 55,          /* 0..100 */
    tanggalAktif: false,
    tanggalTeks: '',
    tanggalPosisi: 'br',   /* 'br' | 'bl' | 'tr' */
    tanggalWarna: '#ff7b29',
    /* F5.5: Efek Lanjutan & Artistik */
    bloomKuat: 0,          /* 0..100 CineBloom / Halation Glow */
    debuKuat: 0,           /* 0..100 Debu & Goresan Film 35mm */
    flareJenis: 'tanpa',   /* 'tanpa' | 'pelangi' | 'matahari' | 'prisma' */
    flareKuat: 55,         /* 0..100 */
    flareX: 0.28,          /* 0..1 */
    flareY: 0.24,          /* 0..1 */
    rgbSplit: 0,           /* 0..100 Chromatic Aberration / RGB Split */
    cermin: 'tanpa',       /* 'tanpa' | 'kiri' | 'kanan' | 'atas' | 'kaleidoskop' */
    colorPopAktif: false,  /* 1-Ketuk Color Pop (1 warna hidup, sisanya B&W) */
    colorPopHue: 0,        /* 0..360 derajat warna */
    colorPopRentang: 34,   /* 12..90 toleransi hue */
    gayaJenis: 'tanpa',    /* 'tanpa' | 'pixel' | 'halftone' | 'sketsa' | 'lukisan' */
    gayaKuat: 55,          /* 10..100 */
    /* F5.8 & F5.10: Pindai Dokumen, Match Color (Reinhard), & Chroma Key */
    scanDokumen: 'tanpa',  /* 'tanpa' | 'bersih' | 'hitam-putih' | 'papan-tulis' */
    matchStat: null,       /* { mL, mA, mB, sL, sA, sB } dari foto referensi */
    matchKuat: 80,         /* 0..100 */
    chromaAktif: false,
    chromaTarget: '#ffffff',
    chromaToleransi: 34,   /* 5..95 */
    chromaGanti: 'transparan', /* 'transparan' | '#hex' */
    /* F6.20: AI Segmentasi Subjek On-Demand */
    aiSubjekMask: '',       /* Format kompak hm1:<w>x<h>:<base64> */
    aiSubjekMesin: '',      /* 'onnx-rmbg' | 'lokal-saliency' */
    aiSubjekMode: 'asli',   /* 'asli' | 'hapus' | 'warna' | 'gradien' | 'bokeh' */
    aiSubjekWarna: '#ffffff',
    aiSubjekGradien: 'senja',
    aiSubjekBokeh: 55,      /* 5..100 */
    aiSubjekFeather: 2,     /* 0..20 */
    aiSubjekKoreksi: 0,     /* -6..+6 */
    /* AI Batch 2: Potret Multi-Bagian & Wajah */
    aiKulitMask: '',
    aiWajahMask: '',
    aiRambutMask: '',
    aiSoftSkin: 0,          /* 0..100 */
    aiTerangWajah: 0,       /* -50..100 */
    aiRambutWarna: '#7c3aed',
    aiRambutKuat: 0,        /* 0..100 */
    /* AI Batch 3: Foto Malam (Zero-DCE) & Restorasi Wajah */
    aiMalamKuat: 0,         /* 0..100 */
    aiRestorasiWajah: 0,    /* 0..100 */
    /* AI Batch 4: Depth 3D, Select Sky, Pewarna B&W, & Gaya Ilustrasi */
    aiDepthMask: '',
    aiDepthBlur: 0,         /* 0..100 */
    aiDepthFokus: 75,       /* 0..100 (100=depan/dekat, 0=belakang/jauh) */
    aiDepthKabut: 0,        /* 0..100 */
    aiLangitMask: '',
    aiLangitPreset: 'asli', /* 'asli' | 'biru' | 'senja' | 'dramatis' | 'malam' */
    aiLangitKuat: 85,       /* 10..100 */
    aiWarnaBwKuat: 0,       /* 0..100 */
    aiIlustrasiJenis: 'tanpa', /* 'tanpa' | 'anime' | 'ghibli' | 'sketsa' | 'minyak' */
    aiIlustrasiKuat: 75,    /* 10..100 */
    /* Fase 7A: Point Color Pro (Lightroom), True Halation, Organic Film Grain, & Frequency Separation */
    pointColor: [],         /* maks 6: { id, target, rentang, hue, sat, lum, aktif } */
    halasiKuat: 0,          /* 0..100 */
    halasiAmbang: 205,      /* 150..250 */
    halasiRadius: 10,       /* 2..24 */
    grainFilmKuat: 0,       /* 0..100 */
    grainFilmUkuran: 2,     /* 1..4 */
    grainFilmWarna: 35,     /* 0..100 */
    fsRatakan: 0,           /* 0..100 (Low Frequency skin smoothing) */
    fsTekstur: 0,           /* -50..100 (High Frequency pore detail) */
    fsSeluruh: false,       /* false = area kulit, true = seluruh foto */
    /* Fase 7B: AI Realistic Contact & Cast Shadow (F7.8) */
    aiBayanganKuat: 0,      /* 0..100 */
    aiBayanganSudut: 25,    /* -80..80 derajat */
    aiBayanganPanjang: 45,  /* 10..100 */
    aiBayanganLembut: 14,   /* 2..40 */
    /* Fase 7C: AI 3D Relight, Motion Deblur, & Reflection/Glare/Moiré Remover (F7.11–F7.13) */
    aiRelightKuat: 0,       /* 0..100 */
    aiRelightX: 0.25,       /* 0..1 */
    aiRelightY: 0.22,       /* 0..1 */
    aiRelightZ: 0.55,       /* 0.15..1.5 */
    aiRelightAmbient: 40,   /* 0..100 */
    aiRelightWarna: '#fff4e6',
    aiDeblurKuat: 0,        /* 0..100 */
    aiDeblurPanjang: 7,     /* 3..19 */
    aiDeblurSudut: -1,      /* -1 = auto, 0..180 derajat */
    aiGlareKuat: 0,         /* 0..100 */
    aiMoireKuat: 0,         /* 0..100 */
    /* Fase 9: Optik Bioskop & Artistik (F9.1–F9.7) */
    airKuat: 0,             /* 0..100 Water Reflection Ripple */
    airHorizon: 58,         /* 25..85 % tinggi kanvas */
    tinyPlanetKuat: 0,      /* 0..100 Proyeksi Polar Stereografis */
    tinyPlanetPutar: 0,     /* -180..180 derajat */
    vhsKuat: 0,             /* 0..100 VHS Camcorder */
    glitchKuat: 0,          /* 0..100 Glitch Art slice */
    mangaMode: 'tanpa',     /* 'tanpa' | 'screentone' | 'speedlines' | 'komik' */
    mangaKuat: 75,          /* 10..100 */
    anamorfKuat: 0,         /* 0..100 Anamorphic Streak Flare */
    anamorfWarna: 'biru',   /* 'biru' | 'emas' | 'ungu' | 'putih' */
    ortonKuat: 0,           /* 0..100 Orton Glow */
    visiMode: 'tanpa',      /* 'tanpa' | 'thermal' | 'blueprint' */
    visiKuat: 85,           /* 10..100 */
  };
}

export const MAKS_POINT_COLOR = 6;

export function buatPointColor(target = '#ef4444', patch = {}) {
  const hex = /^#[0-9a-f]{6}$/i.test(String(target || '')) ? String(target) : '#ef4444';
  return {
    id: `pc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    target: hex,
    rentang: Math.round(jepit(patch.rentang ?? 42, 10, 100)),
    hue: Math.round(jepit(patch.hue ?? 0, -180, 180)),
    sat: Math.round(jepit(patch.sat ?? 0, -100, 100)),
    lum: Math.round(jepit(patch.lum ?? 0, -100, 100)),
    aktif: patch.aktif !== false,
  };
}

/* F4.7: Watermark Preset Sekali Simpan */
export function watermarkAwal() {
  return {
    aktif: false,
    teks: '',
    posisi: 'br',          /* 'br' | 'bl' | 'tr' | 'tl' | 'tengah' | 'pola' */
    warna: '#ffffff',
    ukuran: 3.6,           /* 1.5..10 */
    opasitas: 55,          /* 10..100 */
  };
}

export function keystoneAwal() {
  return {
    aktif: false,
    tl: [0, 0],
    tr: [1, 0],
    br: [1, 1],
    bl: [0, 1],
  };
}

export function normalisasiKeystone(k) {
  const d = keystoneAwal();
  if (!k || typeof k !== 'object') return d;
  const pt = (v, fb) => (Array.isArray(v) && v.length >= 2
    ? [Math.round(jepit(Number(v[0]) || 0, 0, 1) * 1000) / 1000, Math.round(jepit(Number(v[1]) || 0, 0, 1) * 1000) / 1000]
    : fb);
  return {
    aktif: !!k.aktif,
    tl: pt(k.tl, d.tl),
    tr: pt(k.tr, d.tr),
    br: pt(k.br, d.br),
    bl: pt(k.bl, d.bl),
  };
}

export function adaKeystoneAktif(k) {
  if (!k || !k.aktif) return false;
  const d = keystoneAwal();
  return ['tl', 'tr', 'br', 'bl'].some(s => (
    Math.abs((k[s]?.[0] ?? d[s][0]) - d[s][0]) > 0.004 ||
    Math.abs((k[s]?.[1] ?? d[s][1]) - d[s][1]) > 0.004
  ));
}

export function kalibrasiAwal() {
  return { shadowTint: 0, rHue: 0, rSat: 0, gHue: 0, gSat: 0, bHue: 0, bSat: 0 };
}

export function normalisasiKalibrasi(k) {
  const d = kalibrasiAwal();
  if (!k || typeof k !== 'object') return d;
  for (const key in d) d[key] = Math.round(jepit(Number(k[key]) || 0, -100, 100));
  return d;
}

export function adaKalibrasiAktif(k) {
  if (!k) return false;
  return ['shadowTint', 'rHue', 'rSat', 'gHue', 'gSat', 'bHue', 'bSat'].some(x => (k[x] || 0) !== 0);
}

export function bwAwal() {
  return {
    aktif: false,
    merah: 0, oranye: 0, kuning: 0, hijau: 0, aqua: 0, biru: 0, ungu: 0, magenta: 0,
    toning: 'netral',
    toningKuat: 45,
  };
}

export function normalisasiBw(b) {
  const d = bwAwal();
  if (!b || typeof b !== 'object') return d;
  d.aktif = !!b.aktif;
  for (const ch of HSL_SALURAN) d[ch.id] = Math.round(jepit(Number(b[ch.id]) || 0, -100, 100));
  d.toning = BW_TONING_OPSI.some(x => x.id === b.toning) ? b.toning : 'netral';
  d.toningKuat = Math.round(jepit(b.toningKuat ?? 45, 0, 100));
  return d;
}

export function adaBwAktif(b) {
  return !!(b && b.aktif);
}

export function lensaAwal() {
  return { distorsi: 0, defringe: 0 };
}

export function normalisasiLensa(l) {
  const d = lensaAwal();
  if (!l || typeof l !== 'object') return d;
  d.distorsi = Math.round(jepit(Number(l.distorsi) || 0, -50, 50));
  d.defringe = Math.round(jepit(Number(l.defringe) || 0, 0, 100));
  return d;
}

export function adaLensaAktif(l) {
  return !!(l && ((l.distorsi || 0) !== 0 || (l.defringe || 0) > 0));
}

export function resepAwal() {
  return {
    rotasi: 0,
    lurus: 0,
    balikH: false,
    balikV: false,
    perspektifH: 0,
    perspektifV: 0,
    keystone: keystoneAwal(),
    lensa: lensaAwal(),
    crop: { x: 0, y: 0, w: 1, h: 1, rasio: 'bebas' },
    exposure: 0,
    brightness: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    whites: 0,
    blacks: 0,
    temperature: 0,
    tint: 0,
    vibrance: 0,
    saturation: 0,
    clarity: 0,
    sharpen: 0,
    sharpenRadius: 10,
    sharpenMask: 0,
    dehaze: 0,
    denoise: 0,
    vignette: 0,
    grain: 0,
    fade: 0,
    presetId: 'asli',
    presetIntensitas: 100,
    lutId: '',
    lutIntensitas: 100,
    /* Fase 2 */
    kurva: kurvaAwal(),
    hsl: hslAwal(),
    grading: gradingAwal(),
    /* Fase 6 Gelombang 1: Darkroom Pro */
    kalibrasi: kalibrasiAwal(),
    bw: bwAwal(),
    teks: [],
    goresan: [],
    bingkai: bingkaiAwal(),
    /* Fase 3 */
    lapisan: [],
    masker: [],
    retouch: [],
    /* Fase 6 Gelombang 2: Liquify / Warp Mesh */
    liquify: [],
    /* Fase 4 Bagian 2 */
    efek: efekAwal(),
    watermark: watermarkAwal(),
  };
}

export function normalisasiRotasi(r) {
  const n = Math.round(Number(r) || 0);
  const mod = ((n % 360) + 360) % 360;
  return Math.round(mod / 90) * 90 % 360;
}

export function jepitCrop(crop) {
  const c = crop && typeof crop === 'object' ? crop : {};
  let x = jepit(c.x ?? 0, 0, 0.95);
  let y = jepit(c.y ?? 0, 0, 0.95);
  let w = jepit(c.w ?? 1, 0.05, 1);
  let h = jepit(c.h ?? 1, 0.05, 1);
  if (x + w > 1) {
    if (w > 1 - x) x = Math.max(0, 1 - w);
    w = Math.min(w, 1 - x);
  }
  if (y + h > 1) {
    if (h > 1 - y) y = Math.max(0, 1 - h);
    h = Math.min(h, 1 - y);
  }
  const rasioSah = RASIO_CROP.some(item => item.id === c.rasio) ? c.rasio : 'bebas';
  return {
    x: Math.round(x * 10000) / 10000,
    y: Math.round(y * 10000) / 10000,
    w: Math.round(w * 10000) / 10000,
    h: Math.round(h * 10000) / 10000,
    rasio: rasioSah,
  };
}

export function normalisasiTitikKurva(titik) {
  if (!Array.isArray(titik) || titik.length < 2) return [[0, 0], [1, 1]];
  const bersih = titik
    .filter(p => Array.isArray(p) && p.length >= 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])))
    .map(p => [Math.round(jepit(p[0], 0, 1) * 1000) / 1000, Math.round(jepit(p[1], 0, 1) * 1000) / 1000])
    .sort((a, b) => a[0] - b[0]);
  if (bersih.length < 2) return [[0, 0], [1, 1]];
  /* Pastikan titik paling kiri di x=0 dan paling kanan di x=1 */
  bersih[0][0] = 0;
  bersih[bersih.length - 1][0] = 1;
  /* Buang duplikat x yang terlalu rapat */
  const hasil = [bersih[0]];
  for (let i = 1; i < bersih.length - 1 && hasil.length < 7; i++) {
    if (bersih[i][0] - hasil[hasil.length - 1][0] >= 0.03 && 1 - bersih[i][0] >= 0.03) {
      hasil.push(bersih[i]);
    }
  }
  hasil.push(bersih[bersih.length - 1]);
  return hasil;
}

export function normalisasiKurva(k) {
  const o = k && typeof k === 'object' ? k : {};
  return {
    rgb: normalisasiTitikKurva(o.rgb),
    r:   normalisasiTitikKurva(o.r),
    g:   normalisasiTitikKurva(o.g),
    b:   normalisasiTitikKurva(o.b),
  };
}

export function kurvaAdalahIdentitas(titik) {
  const t = normalisasiTitikKurva(titik);
  return t.every(p => Math.abs(p[0] - p[1]) < 0.004);
}

export function adaKurvaAktif(kurva) {
  const k = normalisasiKurva(kurva);
  return !kurvaAdalahIdentitas(k.rgb) || !kurvaAdalahIdentitas(k.r)
    || !kurvaAdalahIdentitas(k.g) || !kurvaAdalahIdentitas(k.b);
}

export function normalisasiHsl(h) {
  const out = hslAwal();
  if (!h || typeof h !== 'object') return out;
  for (const s of HSL_SALURAN) {
    const v = h[s.id];
    if (v && typeof v === 'object') {
      out[s.id] = {
        h: Math.round(jepit(v.h ?? 0, -100, 100)),
        s: Math.round(jepit(v.s ?? 0, -100, 100)),
        l: Math.round(jepit(v.l ?? 0, -100, 100)),
      };
    }
  }
  return out;
}

export function adaHslAktif(hsl) {
  const h = normalisasiHsl(hsl);
  return HSL_SALURAN.some(s => h[s.id].h !== 0 || h[s.id].s !== 0 || h[s.id].l !== 0);
}

export function normalisasiGrading(g) {
  const d = gradingAwal();
  if (!g || typeof g !== 'object') return d;
  for (const z of ['bayangan', 'tengah', 'sorot']) {
    if (g[z] && typeof g[z] === 'object') {
      d[z] = {
        h: Math.round(((Number(g[z].h) || d[z].h) % 360 + 360) % 360),
        s: Math.round(jepit(g[z].s ?? 0, 0, 100)),
      };
    }
  }
  d.imbang = Math.round(jepit(g.imbang ?? 0, -100, 100));
  return d;
}

export function adaGradingAktif(g) {
  const n = normalisasiGrading(g);
  return n.bayangan.s > 0 || n.tengah.s > 0 || n.sorot.s > 0;
}

export function normalisasiSatuTeks(t, idx = 0) {
  const o = t && typeof t === 'object' ? t : {};
  const fontSah = (FONT_TEKS.some(f => f.id === o.font) || (typeof o.font === 'string' && o.font.startsWith('custom:')))
    ? o.font : 'sans';
  const rataSah = ['left', 'center', 'right'].includes(o.rata) ? o.rata : 'center';
  const gradSah = typeof o.gradien === 'string' && GRADIEN_TEKS.some(g => g.id === o.gradien) ? o.gradien : '';
  const gayaLatarSah = ['solid', 'glass', 'garis'].includes(o.gayaLatar) ? o.gayaLatar : 'solid';
  return {
    id: typeof o.id === 'string' && o.id ? o.id : `tx_${Date.now().toString(36)}_${idx}`,
    isi: String(o.isi ?? 'Teks Baru').slice(0, 240),
    x: Math.round(jepit(o.x ?? 0.5, 0.02, 0.98) * 10000) / 10000,
    y: Math.round(jepit(o.y ?? 0.5, 0.02, 0.98) * 10000) / 10000,
    ukuran: Math.round(jepit(o.ukuran ?? 7, 2, 24) * 10) / 10, /* % terhadap tinggi kanvas */
    rotasi: Math.round(jepit(o.rotasi ?? 0, -180, 180)),
    font: fontSah,
    tebal: o.tebal !== undefined ? !!o.tebal : true,
    miring: !!o.miring,
    rata: rataSah,
    warna: typeof o.warna === 'string' && /^#[0-9a-f]{3,8}$/i.test(o.warna) ? o.warna : '#ffffff',
    gradien: gradSah,
    latar: typeof o.latar === 'string' && (/^#[0-9a-f]{3,8}$/i.test(o.latar) || o.latar === 'none') ? o.latar : 'none',
    gayaLatar: gayaLatarSah,
    latarAlpha: Math.round(jepit(o.latarAlpha ?? 72, 0, 100)),
    outline: Math.round(jepit(o.outline ?? 0, 0, 12)),
    outlineWarna: typeof o.outlineWarna === 'string' && /^#[0-9a-f]{3,8}$/i.test(o.outlineWarna) ? o.outlineWarna : '#000000',
    bayangan: o.bayangan !== undefined ? !!o.bayangan : true,
    neon: !!o.neon,
    lengkung: Math.round(jepit(o.lengkung ?? 0, -100, 100)),
    spasi: Math.round(jepit(o.spasi ?? 0, -4, 24)),
    opasitas: Math.round(jepit(o.opasitas ?? 100, 10, 100)),
    belakangSubjek: !!o.belakangSubjek, /* F6.20: Depth Text di belakang subjek AI */
  };
}

export function normalisasiTeks(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, MAKS_TEKS).map((t, i) => normalisasiSatuTeks(t, i));
}

export function buatLapisanTeks(opsi = {}) {
  const id = opsi.id || ('tx_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));
  return normalisasiSatuTeks({ ...opsi, id });
}

export function buatTeksDariTemplat(templatId, isiOpsional = '') {
  const tpl = TEMPLAT_TEKS.find(x => x.id === templatId) || TEMPLAT_TEKS[0];
  return buatLapisanTeks({ ...tpl.gaya, isi: (isiOpsional || tpl.contoh).slice(0, 240) });
}

export function terapkanTemplatKeTeks(item, templatId) {
  const tpl = TEMPLAT_TEKS.find(x => x.id === templatId);
  if (!tpl || !item) return item;
  return normalisasiSatuTeks({ ...item, ...tpl.gaya, id: item.id, isi: item.isi, x: item.x, y: item.y, rotasi: item.rotasi });
}

const JENIS_GORESAN = new Set([
  'kuas', 'panah', 'kotak', 'lingkaran', 'sensor-mosaic', 'sensor-blur',
  'loupe', 'spotlight', 'langkah',
]);

export function normalisasiGoresan(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (const g of arr.slice(0, MAKS_GORESAN)) {
    if (!g || typeof g !== 'object' || !JENIS_GORESAN.has(g.jenis)) continue;
    const item = {
      id: typeof g.id === 'string' && g.id ? g.id : `gr_${out.length}`,
      jenis: g.jenis,
      warna: typeof g.warna === 'string' && /^#[0-9a-f]{3,8}$/i.test(g.warna) ? g.warna : '#ef4444',
      tebal: Math.round(jepit(g.tebal ?? 12, 2, 80)),
      opasitas: Math.round(jepit(g.opasitas ?? 100, 10, 100)),
      kuat: Math.round(jepit(g.kuat ?? 55, 10, 100)),
      mode: g.mode === 'kuas' ? 'kuas' : 'kotak',
      isi: !!g.isi,
    };
    if (g.jenis === 'langkah') {
      item.nomor = Math.max(1, Math.round(jepit(g.nomor ?? 1, 1, 99)));
    }
    if (g.jenis === 'kuas' || ((g.jenis === 'sensor-mosaic' || g.jenis === 'sensor-blur') && item.mode === 'kuas')) {
      const pts = Array.isArray(g.titik)
        ? g.titik
          .filter(p => Array.isArray(p) && p.length >= 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])))
          .map(p => [Math.round(jepit(p[0], 0, 1) * 10000) / 10000, Math.round(jepit(p[1], 0, 1) * 10000) / 10000])
        : [];
      if (pts.length < 1) continue;
      item.titik = pts;
    } else {
      item.x1 = Math.round(jepit(g.x1 ?? 0, 0, 1) * 10000) / 10000;
      item.y1 = Math.round(jepit(g.y1 ?? 0, 0, 1) * 10000) / 10000;
      item.x2 = Math.round(jepit(g.x2 ?? 0, 0, 1) * 10000) / 10000;
      item.y2 = Math.round(jepit(g.y2 ?? 0, 0, 1) * 10000) / 10000;
    }
    out.push(item);
  }
  return out;
}

export function normalisasiBingkai(b) {
  const d = bingkaiAwal();
  if (!b || typeof b !== 'object') return d;
  d.jenis = BINGKAI_JENIS.some(x => x.id === b.jenis) ? b.jenis : 'tanpa';
  d.tebal = Math.round(jepit(b.tebal ?? 18, 0, 100));
  d.warna = typeof b.warna === 'string' && /^#[0-9a-f]{3,8}$/i.test(b.warna) ? b.warna : '#ffffff';
  d.gradien = typeof b.gradien === 'string' && GRADIEN_BINGKAI.some(x => x.id === b.gradien) ? b.gradien : '';
  const meshValid = ['aurora', 'sunset', 'oceanic', 'velvet', 'mint', 'obsidian'];
  d.mesh = typeof b.mesh === 'string' && meshValid.includes(b.mesh) ? b.mesh : '';
  d.noise = Math.round(jepit(b.noise ?? 0, 0, 100));
  const outpaintValid = ['standar', 'cermin', 'tepi', 'blur'];
  d.isianPerluas = typeof b.isianPerluas === 'string' && outpaintValid.includes(b.isianPerluas) ? b.isianPerluas : 'standar';
  d.latarBuram = !!b.latarBuram;
  d.sudut = Math.round(jepit(b.sudut ?? 0, 0, 40));
  d.bayangan = Math.round(jepit(b.bayangan ?? 0, 0, 100));
  d.garisDalam = !!b.garisDalam;
  d.teksBawah = String(b.teksBawah || '').slice(0, 64);
  d.teksJudul = String(b.teksJudul || '').slice(0, 48);
  d.teksSub = String(b.teksSub || '').slice(0, 64);
  return d;
}

/* ── Fase 3 + F6.10: Multi-Layer, Layer Masking, Selective Masking, & Retouch Lokal ── */

export function normalisasiSatuLapisan(l, idx = 0) {
  const o = l && typeof l === 'object' ? l : {};
  const tipe = o.tipe === 'penyesuaian' ? 'penyesuaian' : 'gambar';
  const blendValid = BLEND_MODES.some(b => b.id === o.blend) ? o.blend : 'source-over';
  const maskValid = ['tanpa', 'gradien-atas', 'gradien-bawah', 'gradien-kiri', 'gradien-kanan', 'radial', 'kuas'];
  const maskerJenis = maskValid.includes(o.maskerJenis) ? o.maskerJenis : 'tanpa';
  const maskerTitik = Array.isArray(o.maskerTitik)
    ? o.maskerTitik
        .filter(p => Array.isArray(p) && p.length >= 2)
        .slice(0, 240)
        .map(p => [jepit(p[0], 0, 1), jepit(p[1], 0, 1), p[2] === 1 ? 1 : 0])
    : [];
  const hex = (v, fb) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v) : fb);
  const g = o.gaya && typeof o.gaya === 'object' ? o.gaya : {};
  const gaya = {
    strokeLebar: Math.round(jepit(g.strokeLebar ?? 0, 0, 40)),
    strokeWarna: hex(g.strokeWarna, '#ffffff'),
    shadowKuat: Math.round(jepit(g.shadowKuat ?? 0, 0, 100)),
    shadowBlur: Math.round(jepit(g.shadowBlur ?? 14, 0, 60)),
    shadowX: Math.round(jepit(g.shadowX ?? 6, -60, 60)),
    shadowY: Math.round(jepit(g.shadowY ?? 10, -60, 60)),
    shadowWarna: hex(g.shadowWarna, '#000000'),
    glowKuat: Math.round(jepit(g.glowKuat ?? 0, 0, 100)),
    glowRadius: Math.round(jepit(g.glowRadius ?? 16, 2, 50)),
    glowWarna: hex(g.glowWarna, '#38bdf8'),
  };
  const warpMode = ['tanpa', 'perspektif', 'lengkung'].includes(o.warpMode) ? o.warpMode : 'tanpa';
  const sudutDef = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
  const warpSudut = Array.isArray(o.warpSudut) && o.warpSudut.length === 4
    ? o.warpSudut.map((p, i) => ({ x: jepit(p?.x ?? sudutDef[i].x, -0.35, 1.35), y: jepit(p?.y ?? sudutDef[i].y, -0.35, 1.35) }))
    : sudutDef;
  const a = o.adj && typeof o.adj === 'object' ? o.adj : {};
  const adjJenisValid = ['warna', 'bw', 'duotone', 'kurva-s', 'hangat-film', 'teal-orange', 'invert'];
  const adj = {
    jenis: adjJenisValid.includes(a.jenis) ? a.jenis : 'warna',
    exposure: Math.round(jepit(a.exposure ?? 0, -100, 100)),
    contrast: Math.round(jepit(a.contrast ?? 0, -100, 100)),
    saturation: Math.round(jepit(a.saturation ?? 0, -100, 100)),
    temperature: Math.round(jepit(a.temperature ?? 0, -100, 100)),
    warnaA: hex(a.warnaA, '#1e1b4b'),
    warnaB: hex(a.warnaB, '#fb7185'),
  };
  return {
    id: typeof o.id === 'string' && o.id.trim() ? o.id.trim() : `lay_${idx}_${Date.now().toString(36)}`,
    tipe,
    nama: String(o.nama || (tipe === 'penyesuaian' ? `Penyesuaian ${idx + 1}` : `Lapisan ${idx + 1}`)).slice(0, 60),
    dataUrl: typeof o.dataUrl === 'string' && o.dataUrl.startsWith('data:image/') ? o.dataUrl : '',
    x: jepit(o.x ?? 0.5, -0.5, 1.5),
    y: jepit(o.y ?? 0.5, -0.5, 1.5),
    skala: Math.round(jepit(o.skala ?? 0.45, 0.05, 3) * 100) / 100,
    rotasi: Math.round(jepit(o.rotasi ?? 0, -180, 180)),
    opasitas: Math.round(jepit(o.opasitas ?? 100, 0, 100)),
    blend: blendValid,
    tampil: o.tampil !== false,
    kunci: !!o.kunci,
    rasio: jepit(o.rasio ?? 1, 0.05, 20),
    maskerJenis,
    maskerBalik: !!o.maskerBalik,
    maskerHalus: Math.round(jepit(o.maskerHalus ?? 55, 5, 100)),
    maskerUkuran: Math.round(jepit(o.maskerUkuran ?? 16, 4, 40)),
    maskerTitik,
    gaya,
    warpMode,
    warpSudut,
    warpLengkung: Math.round(jepit(o.warpLengkung ?? 0, -100, 100)),
    warpArah: o.warpArah === 'vertikal' ? 'vertikal' : 'horizontal',
    adj,
  };
}

export function normalisasiLapisan(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .slice(0, MAKS_LAPISAN)
    .map((l, i) => normalisasiSatuLapisan(l, i))
    .filter(l => l.dataUrl || l.tipe === 'penyesuaian');
}

export function buatLapisanOverlay(opsi = {}) {
  const id = opsi.id || ('lay_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));
  return normalisasiSatuLapisan({ ...opsi, id });
}

export function buatAdjustmentLayer(jenis = 'warna', opsi = {}) {
  const namaMap = {
    warna: 'Adj: Warna',
    bw: 'Adj: Hitam-Putih',
    duotone: 'Adj: Duotone',
    'kurva-s': 'Adj: Kontras S',
    'hangat-film': 'Adj: Hangat Film',
    'teal-orange': 'Adj: Teal & Orange',
    invert: 'Adj: Negatif',
  };
  const id = opsi.id || ('adj_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));
  return normalisasiSatuLapisan({
    id,
    tipe: 'penyesuaian',
    nama: opsi.nama || namaMap[jenis] || 'Penyesuaian',
    opasitas: opsi.opasitas ?? 100,
    adj: { jenis, ...(opsi.adj || {}) },
    ...opsi,
  });
}

export function adaLapisanAktif(arr) {
  return Array.isArray(arr) && arr.some(l => l && l.tampil && (l.dataUrl || l.tipe === 'penyesuaian') && l.opasitas > 0);
}

export function normalisasiSatuMasker(m, idx = 0) {
  const o = m && typeof m === 'object' ? m : {};
  const jenisValid = ['linear', 'radial', 'kuas', 'luminance', 'color', 'subjek', 'latar', 'langit'];
  const jenis = jenisValid.includes(o.jenis) ? o.jenis : 'radial';
  const titik = Array.isArray(o.titik)
    ? o.titik
        .filter(p => Array.isArray(p) && p.length >= 2)
        .slice(0, 260)
        .map(p => [jepit(p[0], 0, 1), jepit(p[1], 0, 1)])
    : [];
  const lMin = Math.round(jepit(o.lMin ?? 60, 0, 100));
  const lMax = Math.round(jepit(o.lMax ?? 100, lMin, 100));
  return {
    id: typeof o.id === 'string' && o.id.trim() ? o.id.trim() : `msk_${idx}_${Date.now().toString(36)}`,
    nama: String(o.nama || `Masker ${idx + 1}`).slice(0, 48),
    jenis,
    tampil: o.tampil !== false,
    balik: !!o.balik,
    /* Geometri gradien linear */
    x1: jepit(o.x1 ?? 0.5, 0, 1),
    y1: jepit(o.y1 ?? 0.12, 0, 1),
    x2: jepit(o.x2 ?? 0.5, 0, 1),
    y2: jepit(o.y2 ?? 0.62, 0, 1),
    /* Geometri gradien radial */
    cx: jepit(o.cx ?? 0.5, 0, 1),
    cy: jepit(o.cy ?? 0.5, 0, 1),
    rx: jepit(o.rx ?? 0.34, 0.04, 1.2),
    ry: jepit(o.ry ?? 0.34, 0.04, 1.2),
    /* Geometri kuas masker */
    titik,
    ukuran: Math.round(jepit(o.ukuran ?? 14, 2, 40)),
    feather: Math.round(jepit(o.feather ?? 55, 0, 100)),
    /* F6.7: Rentang Kecerahan (Luminance Range Mask) */
    lMin,
    lMax,
    lHalus: Math.round(jepit(o.lHalus ?? 16, 0, 50)),
    /* F6.7: Rentang Warna (Color Range Mask) */
    cTarget: typeof o.cTarget === 'string' && /^#[0-9a-f]{6}$/i.test(o.cTarget.trim()) ? o.cTarget.trim().toLowerCase() : '#3b82f6',
    cRentang: Math.round(jepit(o.cRentang ?? 34, 5, 100)),
    cHalus: Math.round(jepit(o.cHalus ?? 18, 5, 60)),
    /* Penyesuaian lokal */
    exposure: Math.round(jepit(o.exposure ?? 0, -100, 100)),
    contrast: Math.round(jepit(o.contrast ?? 0, -100, 100)),
    highlights: Math.round(jepit(o.highlights ?? 0, -100, 100)),
    shadows: Math.round(jepit(o.shadows ?? 0, -100, 100)),
    temperature: Math.round(jepit(o.temperature ?? 0, -100, 100)),
    saturation: Math.round(jepit(o.saturation ?? 0, -100, 100)),
    clarity: Math.round(jepit(o.clarity ?? 0, -100, 100)),
  };
}

export function normalisasiMasker(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, MAKS_MASKER).map((m, i) => normalisasiSatuMasker(m, i));
}

export function buatMasker(jenis = 'radial', opsi = {}) {
  const id = opsi.id || ('msk_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));
  const petaNama = {
    linear: 'Gradien Linear',
    radial: 'Gradien Radial',
    kuas: 'Kuas Masker',
    luminance: 'Masker Kecerahan',
    color: 'Masker Warna',
    subjek: 'Subjek AI',
    latar: 'Latar AI',
    langit: 'Langit AI',
  };
  return normalisasiSatuMasker({ nama: petaNama[jenis] || 'Gradien Radial', ...opsi, id, jenis });
}

export function maskerPunyaEdit(m) {
  if (!m) return false;
  return !!(m.exposure || m.contrast || m.highlights || m.shadows || m.temperature || m.saturation || m.clarity);
}

export function adaMaskerAktif(arr) {
  return Array.isArray(arr) && arr.some(m => m && m.tampil && maskerPunyaEdit(m));
}

export function pilihOffsetHealOtomatis(dx, dy, ukuranPct = 8) {
  /* Ambil sampel di sebelah area noda berjarak ~1.6× diameter tanpa keluar dari kanvas */
  const geser = jepit((ukuranPct / 100) * 1.75, 0.04, 0.22);
  const sx = dx + geser <= 0.94 ? dx + geser : Math.max(0.06, dx - geser);
  const sy = dy - geser * 0.45 >= 0.06 ? dy - geser * 0.45 : Math.min(0.94, dy + geser * 0.45);
  return { sx: jepit(sx, 0.02, 0.98), sy: jepit(sy, 0.02, 0.98) };
}

export function normalisasiRetouch(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (const r of arr.slice(0, MAKS_RETOUCH)) {
    if (!r || typeof r !== 'object') continue;
    const jenis = RETOUCH_JENIS.includes(r.jenis) ? r.jenis : 'heal';
    const titik = Array.isArray(r.titik)
      ? r.titik
          .filter(p => Array.isArray(p) && p.length >= 2)
          .slice(0, 120)
          .map(p => [jepit(p[0], 0, 1), jepit(p[1], 0, 1)])
      : [];
    const dx = jepit(r.dx ?? (titik[0]?.[0] ?? 0.5), 0, 1);
    const dy = jepit(r.dy ?? (titik[0]?.[1] ?? 0.5), 0, 1);
    const autoSrc = pilihOffsetHealOtomatis(dx, dy, r.ukuran ?? 8);
    out.push({
      id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `rt_${out.length}_${Date.now().toString(36)}`,
      jenis,
      ukuran: Math.round(jepit(r.ukuran ?? 7, 1, 25)),
      lembut: Math.round(jepit(r.lembut ?? 65, 0, 100)),
      opasitas: Math.round(jepit(r.opasitas ?? 100, 10, 100)),
      sx: jepit(r.sx ?? autoSrc.sx, 0, 1),
      sy: jepit(r.sy ?? autoSrc.sy, 0, 1),
      dx,
      dy,
      titik: titik.length ? titik : [[dx, dy]],
    });
  }
  return out;
}

export function buatGoresanRetouch(opsi = {}) {
  const id = opsi.id || ('rt_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));
  return normalisasiRetouch([{ ...opsi, id }])[0];
}

export function adaRetouchAktif(arr) {
  return Array.isArray(arr) && arr.length > 0;
}

/* F6.9: Liquify / Warp Mesh stroke non-destruktif */
export function normalisasiLiquify(arr) {
  if (!Array.isArray(arr)) return [];
  const validMode = ['push', 'bloat', 'pinch', 'reconstruct'];
  const out = [];
  for (const l of arr.slice(0, MAKS_LIQUIFY)) {
    if (!l || typeof l !== 'object') continue;
    const mode = validMode.includes(l.mode) ? l.mode : 'push';
    const titik = Array.isArray(l.titik)
      ? l.titik
          .filter(p => Array.isArray(p) && p.length >= 2)
          .slice(0, 140)
          .map(p => [jepit(p[0], 0, 1), jepit(p[1], 0, 1)])
      : [];
    if (!titik.length) continue;
    out.push({
      id: typeof l.id === 'string' && l.id.trim() ? l.id.trim() : `lq_${out.length}_${Date.now().toString(36)}`,
      mode,
      ukuran: Math.round(jepit(l.ukuran ?? 16, 3, 45)),
      kuat: Math.round(jepit(l.kuat ?? 55, 10, 100)),
      titik,
    });
  }
  return out;
}

export function buatGoresanLiquify(opsi = {}) {
  const id = opsi.id || ('lq_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));
  const titik = Array.isArray(opsi.titik) && opsi.titik.length ? opsi.titik : [[0.5, 0.5]];
  return normalisasiLiquify([{ ...opsi, id, titik }])[0];
}

export function normalisasiEfek(e) {
  const d = efekAwal();
  if (!e || typeof e !== 'object') return d;
  d.bokehJenis = ['tanpa', 'radial', 'linear'].includes(e.bokehJenis) ? e.bokehJenis : 'tanpa';
  d.bokehKuat = Math.round(jepit(e.bokehKuat ?? 45, 0, 100));
  d.bokehCx = Math.round(jepit(e.bokehCx ?? 0.5, 0.02, 0.98) * 1000) / 1000;
  d.bokehCy = Math.round(jepit(e.bokehCy ?? 0.5, 0.02, 0.98) * 1000) / 1000;
  d.bokehUkuran = Math.round(jepit(e.bokehUkuran ?? 32, 10, 80));
  d.bokehSudut = Math.round(jepit(e.bokehSudut ?? 0, -90, 90));
  d.leakJenis = LEAK_PRESET.some(x => x.id === e.leakJenis) ? e.leakJenis : 'tanpa';
  d.leakKuat = Math.round(jepit(e.leakKuat ?? 55, 0, 100));
  d.tanggalAktif = !!e.tanggalAktif;
  d.tanggalTeks = String(e.tanggalTeks || '').slice(0, 24);
  d.tanggalPosisi = ['br', 'bl', 'tr'].includes(e.tanggalPosisi) ? e.tanggalPosisi : 'br';
  d.tanggalWarna = typeof e.tanggalWarna === 'string' && e.tanggalWarna.trim() ? e.tanggalWarna.trim() : '#ff7b29';
  /* F5.5 */
  d.bloomKuat = Math.round(jepit(e.bloomKuat ?? 0, 0, 100));
  d.debuKuat = Math.round(jepit(e.debuKuat ?? 0, 0, 100));
  d.flareJenis = FLARE_PRESET.some(x => x.id === e.flareJenis) ? e.flareJenis : 'tanpa';
  d.flareKuat = Math.round(jepit(e.flareKuat ?? 55, 0, 100));
  d.flareX = Math.round(jepit(e.flareX ?? 0.28, 0.02, 0.98) * 1000) / 1000;
  d.flareY = Math.round(jepit(e.flareY ?? 0.24, 0.02, 0.98) * 1000) / 1000;
  d.rgbSplit = Math.round(jepit(e.rgbSplit ?? 0, 0, 100));
  d.cermin = CERMIN_MODE.some(x => x.id === e.cermin) ? e.cermin : 'tanpa';
  d.colorPopAktif = !!e.colorPopAktif;
  d.colorPopHue = Math.round(((Number(e.colorPopHue) || 0) % 360 + 360) % 360);
  d.colorPopRentang = Math.round(jepit(e.colorPopRentang ?? 34, 12, 90));
  d.gayaJenis = GAYA_ARTISTIK.some(x => x.id === e.gayaJenis) ? e.gayaJenis : 'tanpa';
  d.gayaKuat = Math.round(jepit(e.gayaKuat ?? 55, 10, 100));
  /* F5.8 & F5.10 */
  d.scanDokumen = SCAN_DOKUMEN_MODE.some(x => x.id === e.scanDokumen) ? e.scanDokumen : 'tanpa';
  if (e.matchStat && typeof e.matchStat === 'object' && Number.isFinite(Number(e.matchStat.mL))) {
    d.matchStat = {
      mL: jepit(e.matchStat.mL, 0, 100),
      mA: jepit(e.matchStat.mA, -128, 128),
      mB: jepit(e.matchStat.mB, -128, 128),
      sL: jepit(e.matchStat.sL ?? 20, 2, 100),
      sA: jepit(e.matchStat.sA ?? 10, 1, 100),
      sB: jepit(e.matchStat.sB ?? 10, 1, 100),
    };
  } else {
    d.matchStat = null;
  }
  d.matchKuat = Math.round(jepit(e.matchKuat ?? 80, 0, 100));
  d.chromaAktif = !!e.chromaAktif;
  d.chromaTarget = typeof e.chromaTarget === 'string' && /^#[0-9a-f]{3,6}$/i.test(e.chromaTarget) ? e.chromaTarget : '#ffffff';
  d.chromaToleransi = Math.round(jepit(e.chromaToleransi ?? 34, 5, 95));
  d.chromaGanti = (e.chromaGanti === 'transparan' || (typeof e.chromaGanti === 'string' && /^#[0-9a-f]{3,6}$/i.test(e.chromaGanti)))
    ? e.chromaGanti : 'transparan';
  /* F6.20: AI Segmentasi Subjek On-Demand */
  d.aiSubjekMask = typeof e.aiSubjekMask === 'string' && e.aiSubjekMask.startsWith('hm1:') ? e.aiSubjekMask : '';
  d.aiSubjekMesin = ['onnx-rmbg', 'lokal-saliency'].includes(e.aiSubjekMesin) ? e.aiSubjekMesin : '';
  d.aiSubjekMode = ['asli', 'hapus', 'warna', 'gradien', 'bokeh'].includes(e.aiSubjekMode) ? e.aiSubjekMode : 'asli';
  d.aiSubjekWarna = typeof e.aiSubjekWarna === 'string' && /^#[0-9a-f]{3,6}$/i.test(e.aiSubjekWarna) ? e.aiSubjekWarna : '#ffffff';
  d.aiSubjekGradien = GRADIEN_BINGKAI.some(g => g.id === e.aiSubjekGradien) ? e.aiSubjekGradien : 'senja';
  d.aiSubjekBokeh = Math.round(jepit(e.aiSubjekBokeh ?? 55, 5, 100));
  d.aiSubjekFeather = Math.round(jepit(e.aiSubjekFeather ?? 2, 0, 20));
  d.aiSubjekKoreksi = Math.round(jepit(e.aiSubjekKoreksi ?? 0, -6, 6));
  /* AI Batch 2: Potret Multi-Bagian & Wajah */
  d.aiKulitMask = typeof e.aiKulitMask === 'string' && e.aiKulitMask.startsWith('hm1:') ? e.aiKulitMask : '';
  d.aiWajahMask = typeof e.aiWajahMask === 'string' && e.aiWajahMask.startsWith('hm1:') ? e.aiWajahMask : '';
  d.aiRambutMask = typeof e.aiRambutMask === 'string' && e.aiRambutMask.startsWith('hm1:') ? e.aiRambutMask : '';
  d.aiSoftSkin = Math.round(jepit(e.aiSoftSkin ?? 0, 0, 100));
  d.aiTerangWajah = Math.round(jepit(e.aiTerangWajah ?? 0, -50, 100));
  d.aiRambutWarna = typeof e.aiRambutWarna === 'string' && /^#[0-9a-f]{3,6}$/i.test(e.aiRambutWarna) ? e.aiRambutWarna : '#7c3aed';
  d.aiRambutKuat = Math.round(jepit(e.aiRambutKuat ?? 0, 0, 100));
  /* AI Batch 3 */
  d.aiMalamKuat = Math.round(jepit(e.aiMalamKuat ?? 0, 0, 100));
  d.aiRestorasiWajah = Math.round(jepit(e.aiRestorasiWajah ?? 0, 0, 100));
  /* AI Batch 4 */
  d.aiDepthMask = typeof e.aiDepthMask === 'string' && e.aiDepthMask.startsWith('hm1:') ? e.aiDepthMask : '';
  d.aiDepthBlur = Math.round(jepit(e.aiDepthBlur ?? 0, 0, 100));
  d.aiDepthFokus = Math.round(jepit(e.aiDepthFokus ?? 75, 0, 100));
  d.aiDepthKabut = Math.round(jepit(e.aiDepthKabut ?? 0, 0, 100));
  d.aiLangitMask = typeof e.aiLangitMask === 'string' && e.aiLangitMask.startsWith('hm1:') ? e.aiLangitMask : '';
  d.aiLangitPreset = ['asli', 'biru', 'senja', 'dramatis', 'malam'].includes(e.aiLangitPreset) ? e.aiLangitPreset : 'asli';
  d.aiLangitKuat = Math.round(jepit(e.aiLangitKuat ?? 85, 10, 100));
  d.aiWarnaBwKuat = Math.round(jepit(e.aiWarnaBwKuat ?? 0, 0, 100));
  d.aiIlustrasiJenis = ['tanpa', 'anime', 'ghibli', 'sketsa', 'minyak'].includes(e.aiIlustrasiJenis) ? e.aiIlustrasiJenis : 'tanpa';
  d.aiIlustrasiKuat = Math.round(jepit(e.aiIlustrasiKuat ?? 75, 10, 100));
  /* Fase 7A */
  d.pointColor = Array.isArray(e.pointColor)
    ? e.pointColor.slice(0, MAKS_POINT_COLOR).filter(x => x && typeof x === 'object').map((x, idx) => ({
      id: typeof x.id === 'string' && x.id ? x.id : `pc_${idx + 1}`,
      target: /^#[0-9a-f]{6}$/i.test(String(x.target || '')) ? String(x.target) : '#ef4444',
      rentang: Math.round(jepit(x.rentang ?? 42, 10, 100)),
      hue: Math.round(jepit(x.hue ?? 0, -180, 180)),
      sat: Math.round(jepit(x.sat ?? 0, -100, 100)),
      lum: Math.round(jepit(x.lum ?? 0, -100, 100)),
      aktif: x.aktif !== false,
    }))
    : [];
  d.halasiKuat = Math.round(jepit(e.halasiKuat ?? 0, 0, 100));
  d.halasiAmbang = Math.round(jepit(e.halasiAmbang ?? 205, 150, 250));
  d.halasiRadius = Math.round(jepit(e.halasiRadius ?? 10, 2, 24));
  d.grainFilmKuat = Math.round(jepit(e.grainFilmKuat ?? 0, 0, 100));
  d.grainFilmUkuran = Math.round(jepit(e.grainFilmUkuran ?? 2, 1, 4));
  d.grainFilmWarna = Math.round(jepit(e.grainFilmWarna ?? 35, 0, 100));
  d.fsRatakan = Math.round(jepit(e.fsRatakan ?? 0, 0, 100));
  d.fsTekstur = Math.round(jepit(e.fsTekstur ?? 0, -50, 100));
  d.fsSeluruh = !!e.fsSeluruh;
  d.aiBayanganKuat = Math.round(jepit(e.aiBayanganKuat ?? 0, 0, 100));
  d.aiBayanganSudut = Math.round(jepit(e.aiBayanganSudut ?? 25, -80, 80));
  d.aiBayanganPanjang = Math.round(jepit(e.aiBayanganPanjang ?? 45, 10, 100));
  d.aiBayanganLembut = Math.round(jepit(e.aiBayanganLembut ?? 14, 2, 40));
  d.aiRelightKuat = Math.round(jepit(e.aiRelightKuat ?? 0, 0, 100));
  d.aiRelightX = Math.round(jepit(e.aiRelightX ?? 0.25, 0, 1) * 100) / 100;
  d.aiRelightY = Math.round(jepit(e.aiRelightY ?? 0.22, 0, 1) * 100) / 100;
  d.aiRelightZ = Math.round(jepit(e.aiRelightZ ?? 0.55, 0.15, 1.5) * 100) / 100;
  d.aiRelightAmbient = Math.round(jepit(e.aiRelightAmbient ?? 40, 0, 100));
  d.aiRelightWarna = /^#[0-9a-f]{6}$/i.test(String(e.aiRelightWarna || '')) ? String(e.aiRelightWarna) : '#fff4e6';
  d.aiDeblurKuat = Math.round(jepit(e.aiDeblurKuat ?? 0, 0, 100));
  d.aiDeblurPanjang = Math.round(jepit(e.aiDeblurPanjang ?? 7, 3, 19));
  d.aiDeblurSudut = e.aiDeblurSudut == null || Number(e.aiDeblurSudut) < 0 ? -1 : Math.round(jepit(e.aiDeblurSudut, 0, 180));
  d.aiGlareKuat = Math.round(jepit(e.aiGlareKuat ?? 0, 0, 100));
  d.aiMoireKuat = Math.round(jepit(e.aiMoireKuat ?? 0, 0, 100));
  /* Fase 9: Optik Bioskop & Artistik */
  d.airKuat = Math.round(jepit(e.airKuat ?? 0, 0, 100));
  d.airHorizon = Math.round(jepit(e.airHorizon ?? 58, 25, 85));
  d.tinyPlanetKuat = Math.round(jepit(e.tinyPlanetKuat ?? 0, 0, 100));
  d.tinyPlanetPutar = Math.round(jepit(e.tinyPlanetPutar ?? 0, -180, 180));
  d.vhsKuat = Math.round(jepit(e.vhsKuat ?? 0, 0, 100));
  d.glitchKuat = Math.round(jepit(e.glitchKuat ?? 0, 0, 100));
  d.mangaMode = ['tanpa', 'screentone', 'speedlines', 'komik'].includes(e.mangaMode) ? e.mangaMode : 'tanpa';
  d.mangaKuat = Math.round(jepit(e.mangaKuat ?? 75, 10, 100));
  d.anamorfKuat = Math.round(jepit(e.anamorfKuat ?? 0, 0, 100));
  d.anamorfWarna = ['biru', 'emas', 'ungu', 'putih'].includes(e.anamorfWarna) ? e.anamorfWarna : 'biru';
  d.ortonKuat = Math.round(jepit(e.ortonKuat ?? 0, 0, 100));
  d.visiMode = ['tanpa', 'thermal', 'blueprint'].includes(e.visiMode) ? e.visiMode : 'tanpa';
  d.visiKuat = Math.round(jepit(e.visiKuat ?? 85, 10, 100));
  return d;
}

export function adaEfekAktif(e) {
  const n = normalisasiEfek(e);
  return (n.bokehJenis !== 'tanpa' && n.bokehKuat > 0) ||
    (n.leakJenis !== 'tanpa' && n.leakKuat > 0) ||
    n.tanggalAktif ||
    n.bloomKuat > 0 ||
    n.debuKuat > 0 ||
    (n.flareJenis !== 'tanpa' && n.flareKuat > 0) ||
    n.rgbSplit > 0 ||
    n.cermin !== 'tanpa' ||
    n.colorPopAktif ||
    n.gayaJenis !== 'tanpa' ||
    n.scanDokumen !== 'tanpa' ||
    (!!n.matchStat && n.matchKuat > 0) ||
    n.chromaAktif ||
    (!!n.aiSubjekMask && n.aiSubjekMode !== 'asli') ||
    (!!n.aiKulitMask && n.aiSoftSkin > 0) ||
    (!!n.aiWajahMask && (n.aiTerangWajah !== 0 || n.aiRestorasiWajah > 0)) ||
    (!!n.aiRambutMask && n.aiRambutKuat > 0) ||
    n.aiMalamKuat > 0 ||
    (!!n.aiDepthMask && (n.aiDepthBlur > 0 || n.aiDepthKabut > 0)) ||
    (!!n.aiLangitMask && n.aiLangitPreset !== 'asli') ||
    n.aiWarnaBwKuat > 0 ||
    n.aiIlustrasiJenis !== 'tanpa' ||
    n.pointColor.some(p => p.aktif && (p.hue !== 0 || p.sat !== 0 || p.lum !== 0)) ||
    n.halasiKuat > 0 ||
    n.grainFilmKuat > 0 ||
    n.fsRatakan > 0 ||
    n.fsTekstur !== 0 ||
    n.aiRelightKuat > 0 ||
    n.aiDeblurKuat > 0 ||
    n.aiGlareKuat > 0 ||
    n.aiMoireKuat > 0 ||
    n.airKuat > 0 ||
    n.tinyPlanetKuat > 0 ||
    n.vhsKuat > 0 ||
    n.glitchKuat > 0 ||
    (n.mangaMode !== 'tanpa' && n.mangaKuat > 0) ||
    n.anamorfKuat > 0 ||
    n.ortonKuat > 0 ||
    (n.visiMode !== 'tanpa' && n.visiKuat > 0);
}

export function normalisasiWatermark(w) {
  const d = watermarkAwal();
  if (!w || typeof w !== 'object') return d;
  d.aktif = !!w.aktif;
  d.teks = String(w.teks || '').slice(0, 64);
  d.posisi = ['br', 'bl', 'tr', 'tl', 'tengah', 'pola'].includes(w.posisi) ? w.posisi : 'br';
  d.warna = typeof w.warna === 'string' && w.warna.trim() ? w.warna.trim() : '#ffffff';
  d.ukuran = Math.round(jepit(w.ukuran ?? 3.6, 1.5, 10) * 10) / 10;
  d.opasitas = Math.round(jepit(w.opasitas ?? 55, 10, 100));
  return d;
}

export function adaWatermarkAktif(w) {
  const n = normalisasiWatermark(w);
  return n.aktif && n.teks.trim().length > 0;
}

/* F4.6: Pipet White Balance — hitung koreksi Suhu & Tint agar piksel (r,g,b) menjadi netral.
   Dikalibrasi terhadap rumus warna: r' = r + 0.16*t + 0.08*ti, g' = g - 0.10*ti, b' = b - 0.16*t + 0.08*ti. */
export function hitungWhiteBalanceDariRgb(r255, g255, b255) {
  const r = jepit(Number(r255) || 0, 0, 255) / 255;
  const g = jepit(Number(g255) || 0, 0, 255) / 255;
  const b = jepit(Number(b255) || 0, 0, 255) / 255;
  /* r' = b' => (b - r) / 0.32 = t */
  const tNorm = (b - r) / 0.32;
  /* g' = (r' + b')/2 => g - (r+b)/2 = 0.18 * ti */
  const tiNorm = (g - (r + b) / 2) / 0.18;
  return {
    temperature: Math.round(jepit(tNorm * 100, -100, 100)),
    tint: Math.round(jepit(tiNorm * 100, -100, 100)),
  };
}

export function ringkasResep(r) {
  const n = normalisasiResep(r);
  let warna = 0;
  for (const k of KUNCI_ATUR) if (n[k] !== 0) warna++;
  if (n.presetId !== 'asli' && n.presetIntensitas > 0) warna++;
  if (n.lutId && n.lutIntensitas > 0) warna++;
  if (adaKurvaAktif(n.kurva)) warna++;
  if (adaHslAktif(n.hsl)) warna++;
  if (adaGradingAktif(n.grading)) warna++;
  const efekAktif = adaEfekAktif(n.efek) ? 1 : 0;
  const wmAktif = adaWatermarkAktif(n.watermark) ? 1 : 0;
  return {
    warna,
    lapisan: n.lapisan.length + wmAktif,
    masker: n.masker.length,
    retouch: n.retouch.length,
    teks: n.teks.length,
    coret: n.goresan.length,
    bingkai: n.bingkai.jenis !== 'tanpa',
    efek: !!efekAktif,
    total: warna + n.lapisan.length + wmAktif + n.masker.length + n.retouch.length + n.teks.length + n.goresan.length + efekAktif + (n.bingkai.jenis !== 'tanpa' ? 1 : 0),
  };
}

export function normalisasiResep(masuk) {
  const dasar = resepAwal();
  if (!masuk || typeof masuk !== 'object') return dasar;
  dasar.rotasi = normalisasiRotasi(masuk.rotasi);
  dasar.lurus = Math.round(jepit(masuk.lurus ?? 0, -45, 45) * 10) / 10;
  dasar.balikH = !!masuk.balikH;
  dasar.balikV = !!masuk.balikV;
  dasar.perspektifH = Math.round(jepit(masuk.perspektifH ?? 0, -30, 30));
  dasar.perspektifV = Math.round(jepit(masuk.perspektifV ?? 0, -30, 30));
  dasar.keystone = normalisasiKeystone(masuk.keystone);
  dasar.lensa = normalisasiLensa(masuk.lensa);
  dasar.crop = jepitCrop(masuk.crop);
  for (const k of KUNCI_ATUR) {
    const [min, max] = BATAS_ATUR[k];
    const fb = k === 'sharpenRadius' ? 10 : 0;
    dasar[k] = Math.round(jepit(masuk[k] ?? fb, min, max));
  }
  dasar.presetId = typeof masuk.presetId === 'string' && masuk.presetId.trim()
    ? masuk.presetId.trim()
    : 'asli';
  dasar.presetIntensitas = Math.round(jepit(masuk.presetIntensitas ?? 100, 0, 100));
  dasar.lutId = typeof masuk.lutId === 'string' ? masuk.lutId.trim().slice(0, 64) : '';
  dasar.lutIntensitas = Math.round(jepit(masuk.lutIntensitas ?? 100, 0, 100));
  /* Fase 2 */
  dasar.kurva = normalisasiKurva(masuk.kurva);
  dasar.hsl = normalisasiHsl(masuk.hsl);
  dasar.grading = normalisasiGrading(masuk.grading);
  dasar.kalibrasi = normalisasiKalibrasi(masuk.kalibrasi);
  dasar.bw = normalisasiBw(masuk.bw);
  dasar.teks = normalisasiTeks(masuk.teks);
  dasar.goresan = normalisasiGoresan(masuk.goresan);
  dasar.bingkai = normalisasiBingkai(masuk.bingkai);
  /* Fase 3 */
  dasar.lapisan = normalisasiLapisan(masuk.lapisan);
  dasar.masker = normalisasiMasker(masuk.masker);
  dasar.retouch = normalisasiRetouch(masuk.retouch);
  dasar.liquify = normalisasiLiquify(masuk.liquify);
  /* Fase 4 Bagian 2 */
  dasar.efek = normalisasiEfek(masuk.efek);
  dasar.watermark = normalisasiWatermark(masuk.watermark);
  return dasar;
}

export function klonResep(r) {
  return JSON.parse(JSON.stringify(normalisasiResep(r)));
}

export function adaPerubahanResep(r) {
  const peta = tabAktifBerisiEdit(r);
  for (const k in peta) if (peta[k]) return true;
  return false;
}

/* F4.3: Peta boolean 13 tab mana saja yang sedang memiliki perubahan dari bawaan. */
const KUNCI_CAHAYA = ['exposure', 'brightness', 'contrast', 'highlights', 'shadows', 'whites', 'blacks'];
const KUNCI_WARNA = ['temperature', 'tint', 'vibrance', 'saturation'];
const KUNCI_DETAIL = ['clarity', 'sharpen', 'dehaze', 'denoise', 'vignette', 'grain', 'fade'];

export function tabAktifBerisiEdit(r) {
  const n = normalisasiResep(r);
  return {
    crop: n.rotasi !== 0 || n.lurus !== 0 || n.balikH || n.balikV ||
      n.perspektifH !== 0 || n.perspektifV !== 0 || adaKeystoneAktif(n.keystone) ||
      adaLensaAktif(n.lensa) ||
      n.crop.x > 0.001 || n.crop.y > 0.001 || n.crop.w < 0.999 || n.crop.h < 0.999,
    preset: (n.presetId !== 'asli' && n.presetIntensitas > 0) || !!(n.lutId && n.lutIntensitas > 0),
    cahaya: KUNCI_CAHAYA.some(k => n[k] !== 0),
    warna: KUNCI_WARNA.some(k => n[k] !== 0),
    hsl: adaHslAktif(n.hsl) || adaGradingAktif(n.grading) || adaKalibrasiAktif(n.kalibrasi) || adaBwAktif(n.bw) || (n.efek?.pointColor || []).some(p => p.aktif && (p.hue !== 0 || p.sat !== 0 || p.lum !== 0)),
    kurva: adaKurvaAktif(n.kurva),
    detail: KUNCI_DETAIL.some(k => n[k] !== 0) || n.sharpenMask !== 0 || (n.sharpen > 0 && n.sharpenRadius !== 10),
    efek: adaEfekAktif(n.efek),
    masker: n.masker.length > 0,
    retouch: n.retouch.length > 0 || n.liquify.length > 0,
    lapisan: n.lapisan.length > 0 || adaWatermarkAktif(n.watermark),
    teks: n.teks.length > 0,
    coret: n.goresan.length > 0,
    bingkai: n.bingkai.jenis !== 'tanpa',
  };
}

/* F4.4: Reset hanya satu kategori tab tanpa memengaruhi editan di tab lainnya. */
export function resetBagianResep(r, tab) {
  const n = klonResep(r);
  const awal = resepAwal();
  if (tab === 'crop') {
    n.rotasi = awal.rotasi;
    n.lurus = awal.lurus;
    n.balikH = awal.balikH;
    n.balikV = awal.balikV;
    n.perspektifH = awal.perspektifH;
    n.perspektifV = awal.perspektifV;
    n.keystone = keystoneAwal();
    n.lensa = lensaAwal();
    n.crop = { ...awal.crop };
  } else if (tab === 'preset') {
    n.presetId = awal.presetId;
    n.presetIntensitas = awal.presetIntensitas;
    n.lutId = awal.lutId;
    n.lutIntensitas = awal.lutIntensitas;
  } else if (tab === 'cahaya') {
    for (const k of KUNCI_CAHAYA) n[k] = 0;
  } else if (tab === 'warna') {
    for (const k of KUNCI_WARNA) n[k] = 0;
  } else if (tab === 'hsl') {
    n.hsl = awal.hsl;
    n.grading = awal.grading;
    n.kalibrasi = awal.kalibrasi;
    n.bw = awal.bw;
    n.efek.pointColor = [];
  } else if (tab === 'kurva') {
    n.kurva = awal.kurva;
  } else if (tab === 'detail') {
    for (const k of KUNCI_DETAIL) n[k] = 0;
    n.sharpenRadius = 10;
    n.sharpenMask = 0;
  } else if (tab === 'efek') {
    n.efek = awal.efek;
  } else if (tab === 'masker') {
    n.masker = [];
  } else if (tab === 'retouch') {
    n.retouch = [];
    n.liquify = [];
  } else if (tab === 'lapisan') {
    n.lapisan = [];
    n.watermark = awal.watermark;
  } else if (tab === 'teks') {
    n.teks = [];
  } else if (tab === 'coret') {
    n.goresan = [];
  } else if (tab === 'bingkai') {
    n.bingkai = awal.bingkai;
  }
  return normalisasiResep(n);
}

/* ── Geometri & Output ── */

export function dimensiSetelahRotasi(w, h, rotasi) {
  const r = normalisasiRotasi(rotasi);
  const sw = Math.max(1, Math.round(Number(w) || 1));
  const sh = Math.max(1, Math.round(Number(h) || 1));
  return (r === 90 || r === 270) ? { w: sh, h: sw } : { w: sw, h: sh };
}

export function skalaAutoLurus(w, h, sudutDeg) {
  const rad = Math.abs(jepit(sudutDeg, -45, 45)) * Math.PI / 180;
  if (rad < 1e-5) return 1;
  const sw = Math.max(1, Number(w) || 1);
  const sh = Math.max(1, Number(h) || 1);
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return Math.max(1, c + s * (sh / sw), c + s * (sw / sh));
}

export function hitungKotakCropRasio(imgW, imgH, rasioId, rotasi = 0) {
  const { w, h } = dimensiSetelahRotasi(imgW, imgH, rotasi);
  const rasioGambar = w / h;
  const def = RASIO_CROP.find(x => x.id === rasioId);
  if (!def || def.nilai === null) return { x: 0, y: 0, w: 1, h: 1, rasio: 'bebas' };
  const target = def.nilai === 0 ? rasioGambar : def.nilai;
  let cw = 1, ch = 1;
  if (target > rasioGambar) ch = rasioGambar / target;
  else if (target < rasioGambar) cw = target / rasioGambar;
  return jepitCrop({ x: (1 - cw) / 2, y: (1 - ch) / 2, w: cw, h: ch, rasio: def.id });
}

/* Hitung dimensi dengan bingkai estetik bila aktif. */
export function hitungGeometriBingkai(fotoW, fotoH, bingkai) {
  const b = normalisasiBingkai(bingkai);
  const fw = Math.max(1, Math.round(fotoW));
  const fh = Math.max(1, Math.round(fotoH));
  if (b.jenis === 'tanpa') return { outW: fw, outH: fh, fx: 0, fy: 0, fw, fh };

  const sisiMin = Math.min(fw, fh);
  const pad = Math.round(sisiMin * (b.tebal / 100) * 0.16);

  if (b.jenis === 'polos') {
    return { outW: fw + pad * 2, outH: fh + pad * 2, fx: pad, fy: pad, fw, fh };
  }
  if (b.jenis === 'polaroid') {
    const pSamping = Math.max(12, Math.round(sisiMin * (0.04 + (b.tebal / 100) * 0.08)));
    const pBawah = Math.round(pSamping * 3.1);
    return {
      outW: fw + pSamping * 2,
      outH: fh + pSamping + pBawah,
      fx: pSamping,
      fy: pSamping,
      fw,
      fh,
      ruangBawah: pBawah,
    };
  }
  if (b.jenis === 'instax-mini') {
    const pSamping = Math.max(14, Math.round(sisiMin * (0.055 + (b.tebal / 100) * 0.075)));
    const pAtas = Math.round(pSamping * 1.15);
    const pBawah = Math.round(pSamping * 3.6);
    return {
      outW: fw + pSamping * 2,
      outH: fh + pAtas + pBawah,
      fx: pSamping,
      fy: pAtas,
      fw,
      fh,
      ruangBawah: pBawah,
    };
  }
  if (b.jenis === 'exif-kamera') {
    const pSamping = Math.max(8, Math.round(sisiMin * (0.02 + (b.tebal / 100) * 0.06)));
    const pBawah = Math.max(44, Math.round(sisiMin * (0.14 + (b.tebal / 100) * 0.05)));
    return {
      outW: fw + pSamping * 2,
      outH: fh + pSamping + pBawah,
      fx: pSamping,
      fy: pSamping,
      fw,
      fh,
      ruangBawah: pBawah,
    };
  }
  if (b.jenis === 'film-35mm') {
    const pTepi = Math.max(22, Math.round(sisiMin * (0.075 + (b.tebal / 100) * 0.06)));
    const pSamping = Math.max(10, Math.round(pTepi * 0.48));
    return {
      outW: fw + pSamping * 2,
      outH: fh + pTepi * 2,
      fx: pSamping,
      fy: pTepi,
      fw,
      fh,
      ruangAtas: pTepi,
      ruangBawah: pTepi,
    };
  }
  if (b.jenis === 'galeri') {
    const p = Math.max(20, Math.round(sisiMin * (0.09 + (b.tebal / 100) * 0.14)));
    return { outW: fw + p * 2, outH: fh + p * 2, fx: p, fy: p, fw, fh, ruangBawah: p };
  }
  if (b.jenis === 'majalah') {
    const pSamping = Math.max(16, Math.round(sisiMin * (0.05 + (b.tebal / 100) * 0.08)));
    const pBawah = Math.max(58, Math.round(sisiMin * (0.18 + (b.tebal / 100) * 0.06)));
    return {
      outW: fw + pSamping * 2,
      outH: fh + pSamping + pBawah,
      fx: pSamping,
      fy: pSamping,
      fw,
      fh,
      ruangBawah: pBawah,
    };
  }
  if (b.jenis === 'palet-warna') {
    const pSamping = Math.max(12, Math.round(sisiMin * (0.035 + (b.tebal / 100) * 0.06)));
    const pBawah = Math.max(56, Math.round(sisiMin * (0.18 + (b.tebal / 100) * 0.05)));
    return {
      outW: fw + pSamping * 2,
      outH: fh + pSamping + pBawah,
      fx: pSamping,
      fy: pSamping,
      fw,
      fh,
      ruangBawah: pBawah,
    };
  }
  if (b.jenis === 'washi') {
    const p = Math.max(18, Math.round(sisiMin * (0.07 + (b.tebal / 100) * 0.1)));
    const pBawah = Math.round(p * 1.45);
    return { outW: fw + p * 2, outH: fh + p + pBawah, fx: p, fy: p, fw, fh, ruangBawah: pBawah };
  }
  if (b.jenis === 'mockup-browser') {
    const p = Math.max(24, Math.round(sisiMin * (0.08 + (b.tebal / 100) * 0.14)));
    const headerH = Math.max(24, Math.round(fw * 0.055));
    return {
      outW: fw + p * 2,
      outH: fh + headerH + p * 2,
      fx: p,
      fy: p + headerH,
      fw,
      fh,
      headerH,
    };
  }
  if (b.jenis === 'mockup-ponsel') {
    const p = Math.max(28, Math.round(sisiMin * (0.1 + (b.tebal / 100) * 0.14)));
    return { outW: fw + p * 2, outH: fh + p * 2, fx: p, fy: p, fw, fh };
  }
  if (b.jenis === 'mockup-kartu3d') {
    const p = Math.max(28, Math.round(sisiMin * (0.1 + (b.tebal / 100) * 0.14)));
    return { outW: fw + p * 2, outH: fh + p * 2, fx: p, fy: p, fw, fh };
  }
  const def = BINGKAI_JENIS.find(x => x.id === b.jenis);
  const rasio = def?.rasio || 1;
  const padEfektif = b.isianPerluas && b.isianPerluas !== 'standar' ? 0 : pad;
  let outW = fw + padEfektif * 2;
  let outH = fh + padEfektif * 2;
  if (outW / outH < rasio) outW = Math.round(outH * rasio);
  else outH = Math.round(outW / rasio);
  return {
    outW,
    outH,
    fx: Math.round((outW - fw) / 2),
    fy: Math.round((outH - fh) / 2),
    fw,
    fh,
  };
}

export function dimensiOutput(imgW, imgH, resep, maksSisi = 0) {
  const r = normalisasiResep(resep);
  const rot = dimensiSetelahRotasi(imgW, imgH, r.rotasi);
  let outW = Math.max(1, Math.round(rot.w * r.crop.w));
  let outH = Math.max(1, Math.round(rot.h * r.crop.h));
  if (r.bingkai.jenis !== 'tanpa') {
    const g = hitungGeometriBingkai(outW, outH, r.bingkai);
    outW = g.outW;
    outH = g.outH;
  }
  const batas = Math.round(Number(maksSisi) || 0);
  if (batas > 0 && Math.max(outW, outH) > batas) {
    const skala = batas / Math.max(outW, outH);
    outW = Math.max(1, Math.round(outW * skala));
    outH = Math.max(1, Math.round(outH * skala));
  }
  return { w: outW, h: outH };
}

/* ── F2.1: Tone Curve — Monotone Cubic Hermite Spline (Fritsch-Carlson) ── */
export function bangunLutKurva(titik) {
  const pts = normalisasiTitikKurva(titik);
  const n = pts.length;
  const lut = new Uint8Array(256);

  if (n === 2) {
    const [x0, y0] = pts[0];
    const [x1, y1] = pts[1];
    const dx = Math.max(1e-5, x1 - x0);
    for (let i = 0; i < 256; i++) {
      const x = i / 255;
      const t = jepit((x - x0) / dx, 0, 1);
      lut[i] = Math.round(jepit(y0 + (y1 - y0) * t, 0, 1) * 255);
    }
    return lut;
  }

  /* Hitung kemiringan secant d[k] & tangent m[k] bebas overshoot */
  const d = new Array(n - 1);
  const h = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = Math.max(1e-5, pts[i + 1][0] - pts[i][0]);
    d[i] = (pts[i + 1][1] - pts[i][1]) / h[i];
  }
  const m = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else m[i] = (d[i - 1] + d[i]) * 0.5;
  }
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(d[i]) < 1e-6) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / d[i];
      const b = m[i + 1] / d[i];
      const s = a * a + b * b;
      if (s > 9) {
        const tau = 3 / Math.sqrt(s);
        m[i] = tau * a * d[i];
        m[i + 1] = tau * b * d[i];
      }
    }
  }

  let seg = 0;
  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    while (seg < n - 2 && x > pts[seg + 1][0]) seg++;
    const x0 = pts[seg][0];
    const y0 = pts[seg][1];
    const y1 = pts[seg + 1][1];
    const dx = h[seg];
    const t = jepit((x - x0) / dx, 0, 1);
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    const y = h00 * y0 + h10 * dx * m[seg] + h01 * y1 + h11 * dx * m[seg + 1];
    lut[i] = Math.round(jepit(y, 0, 1) * 255);
  }
  return lut;
}

/* Gabungkan kurva master RGB dengan saluran R, G, B menjadi 1 RGBA LUT 256×4 (untuk WebGL & 2D). */
export function bangunLutGabunganKurva(kurva) {
  const k = normalisasiKurva(kurva);
  const lutRgb = bangunLutKurva(k.rgb);
  const lutR = bangunLutKurva(k.r);
  const lutG = bangunLutKurva(k.g);
  const lutB = bangunLutKurva(k.b);
  const rgba = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const master = lutRgb[i];
    rgba[i * 4]     = lutR[master];
    rgba[i * 4 + 1] = lutG[master];
    rgba[i * 4 + 2] = lutB[master];
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}

/* ── F2.2 & F2.3: RGB ↔ HSL & Color Grading ── */
export function rgbKeHsl(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return [h, s, l];
}

export function hslKeRgb(hDeg, s, l) {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  if (s <= 1e-5) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = t => {
    let u = t;
    if (u < 0) u += 1;
    if (u > 1) u -= 1;
    if (u < 1 / 6) return p + (q - p) * 6 * u;
    if (u < 1 / 2) return q;
    if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
    return p;
  };
  return [hue2rgb(h + 1 / 3), hue2rgb(h), hue2rgb(h - 1 / 3)];
}

export function warnaDariHue(hDeg, s = 0.85, l = 0.55) {
  const [r, g, b] = hslKeRgb(hDeg, s, l);
  const hex = x => Math.round(jepit(x, 0, 1) * 255).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/* Terapkan penyesuaian HSL 8-saluran dengan bobot sudut halus agar bebas banding. */
export function terapkanHslPiksel(r, g, b, hsl) {
  let [h, s, l] = rgbKeHsl(r, g, b);
  if (s < 0.015) return [r, g, b];
  let dh = 0, ds = 0, dl = 0;
  for (const sal of HSL_SALURAN) {
    const adj = hsl[sal.id];
    if (!adj || (!adj.h && !adj.s && !adj.l)) continue;
    let diff = Math.abs(h - sal.sudut);
    if (diff > 180) diff = 360 - diff;
    const lebar = (sal.id === 'oranye' || sal.id === 'kuning') ? 34 : 46;
    if (diff >= lebar) continue;
    const t = 1 - diff / lebar;
    const w = t * t * (3 - 2 * t);
    dh += (adj.h / 100) * 32 * w;
    ds += (adj.s / 100) * w;
    dl += (adj.l / 100) * 0.35 * w;
  }
  if (!dh && !ds && !dl) return [r, g, b];
  h = (h + dh + 360) % 360;
  s = jepit(s * (1 + ds), 0, 1);
  l = jepit(l + dl * Math.min(1, s * 2.2), 0, 1);
  return hslKeRgb(h, s, l);
}

/* Terapkan Split Toning / Color Grading 3 zona (Shadows, Midtones, Highlights) + Balance. */
export function terapkanGradingPiksel(r, g, b, grading) {
  const luma = jepit(0.2126 * r + 0.7152 * g + 0.0722 * b, 0, 1);
  const pivot = jepit(0.5 - (grading.imbang / 100) * 0.25, 0.2, 0.8);
  const wBay = Math.pow(jepit(1 - luma / Math.max(0.05, pivot), 0, 1), 1.5);
  const wSor = Math.pow(jepit((luma - pivot) / Math.max(0.05, 1 - pivot), 0, 1), 1.5);
  const wTeng = jepit(1 - wBay - wSor, 0, 1);

  let cr = r, cg = g, cb = b;
  const tambahZona = (zona, bobot) => {
    if (!zona || zona.s <= 0 || bobot <= 0.001) return;
    const [tr, tg, tb] = hslKeRgb(zona.h, 1, 0.5);
    const amp = (zona.s / 100) * 0.26 * bobot;
    cr += (tr - 0.5) * amp;
    cg += (tg - 0.5) * amp;
    cb += (tb - 0.5) * amp;
  };
  tambahZona(grading.bayangan, wBay);
  tambahZona(grading.tengah, wTeng);
  tambahZona(grading.sorot, wSor);
  return [jepit(cr, 0, 1), jepit(cg, 0, 1), jepit(cb, 0, 1)];
}

/* F6.1: Color Calibration (RGB Primaries Hue/Sat + Shadow Tint) — menjaga netral abu-abu tetap stabil */
export function bangunMatriksKalibrasi(k) {
  const geser = (baseDeg, deltaHue) => {
    const rad = ((baseDeg + (deltaHue / 100) * 42) * Math.PI) / 180;
    /* Proyeksi basis primer ke ruang RGB seimbang */
    const r = Math.max(0, Math.cos(rad) * 0.667 + 0.333);
    const g = Math.max(0, Math.cos(rad - (2 * Math.PI) / 3) * 0.667 + 0.333);
    const b = Math.max(0, Math.cos(rad + (2 * Math.PI) / 3) * 0.667 + 0.333);
    const s = r + g + b || 1;
    return [r / s, g / s, b / s];
  };
  /* Campur identitas [1,0,0] dengan vektor tergeser agar pada delta=0 matriks tepat identitas */
  const cR = geser(0, k.rHue || 0);
  const cG = geser(120, k.gHue || 0);
  const cB = geser(240, k.bHue || 0);
  const mix = (id, v, t) => [
    id[0] + (v[0] - id[0]) * t,
    id[1] + (v[1] - id[1]) * t,
    id[2] + (v[2] - id[2]) * t,
  ];
  const mR = mix([1, 0, 0], cR, Math.abs(k.rHue || 0) / 100);
  const mG = mix([0, 1, 0], cG, Math.abs(k.gHue || 0) / 100);
  const mB = mix([0, 0, 1], cB, Math.abs(k.bHue || 0) / 100);
  /* Normalisasi per baris (R, G, B output) agar abu-abu [x,x,x] tetap [x,x,x] */
  const normBaris = (a, b, c) => {
    const s = a + b + c || 1;
    return [a / s, b / s, c / s];
  };
  const row0 = normBaris(mR[0], mG[0], mB[0]);
  const row1 = normBaris(mR[1], mG[1], mB[1]);
  const row2 = normBaris(mR[2], mG[2], mB[2]);
  return [row0[0], row0[1], row0[2], row1[0], row1[1], row1[2], row2[0], row2[1], row2[2]];
}

export function terapkanKalibrasiPiksel(r, g, b, k, matriks = null) {
  const m = matriks || bangunMatriksKalibrasi(k);
  let cr = r * m[0] + g * m[1] + b * m[2];
  let cg = r * m[3] + g * m[4] + b * m[5];
  let cb = r * m[6] + g * m[7] + b * m[8];

  /* Saturasi per primer berdasarkan dominansi kanal primer pada piksel */
  if (k.rSat || k.gSat || k.bSat) {
    const l = jepit(0.2126 * cr + 0.7152 * cg + 0.0722 * cb, 0, 1);
    const tot = cr + cg + cb + 0.0001;
    const wR = cr / tot, wG = cg / tot, wB = cb / tot;
    const dSat = ((k.rSat || 0) * wR + (k.gSat || 0) * wG + (k.bSat || 0) * wB) / 100;
    const f = 1 + dSat * 0.95;
    cr = l + (cr - l) * f;
    cg = l + (cg - l) * f;
    cb = l + (cb - l) * f;
  }

  /* Shadow Tint: hijau (<0) <-> magenta (>0) di area bayangan */
  if (k.shadowTint) {
    const l = jepit(0.2126 * cr + 0.7152 * cg + 0.0722 * cb, 0, 1);
    const w = (1 - l) * (1 - l);
    const st = (k.shadowTint / 100) * 0.16 * w;
    cr += st * 0.65;
    cg -= st;
    cb += st * 0.65;
  }
  return [jepit(cr, 0, 1), jepit(cg, 0, 1), jepit(cb, 0, 1)];
}

/* F6.3: B&W Channel Mixer Pro (8 saluran warna) + 5 Toning Film klasik */
const BW_TONING_PALET = Object.freeze({
  sepia:    { gelap: [0.16, 0.11, 0.06], terang: [1.0, 0.94, 0.82] },
  selenium: { gelap: [0.10, 0.08, 0.14], terang: [0.97, 0.96, 0.94] },
  platinum: { gelap: [0.09, 0.10, 0.11], terang: [0.98, 0.96, 0.91] },
  split:    { gelap: [0.07, 0.12, 0.19], terang: [1.0, 0.95, 0.85] },
});

export function terapkanBwProPiksel(r, g, b, bw) {
  const [deg, s] = rgbKeHsl(jepit(r, 0, 1), jepit(g, 0, 1), jepit(b, 0, 1));
  let delta = 0;
  if (s > 0.02) {
    for (let i = 0; i < HSL_SALURAN.length; i++) {
      const ch = HSL_SALURAN[i];
      const val = bw[ch.id] || 0;
      if (!val) continue;
      let d = Math.abs(deg - ch.sudut);
      if (d > 180) d = 360 - d;
      if (d < 45) {
        const w = 0.5 * (1 + Math.cos((d / 45) * Math.PI));
        delta += w * (val / 100);
      }
    }
  }
  const baseL = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const y = jepit(baseL + delta * (0.2 + 0.8 * s) * 0.55, 0, 1);

  const pal = BW_TONING_PALET[bw.toning];
  const tk = pal ? jepit((bw.toningKuat ?? 45) / 100, 0, 1) : 0;
  if (!pal || tk <= 0) return [y, y, y];

  const tr = pal.gelap[0] + (pal.terang[0] - pal.gelap[0]) * y;
  const tg = pal.gelap[1] + (pal.terang[1] - pal.gelap[1]) * y;
  const tb = pal.gelap[2] + (pal.terang[2] - pal.gelap[2]) * y;
  return [
    jepit(y + (tr - y) * tk, 0, 1),
    jepit(y + (tg - y) * tk, 0, 1),
    jepit(y + (tb - y) * tk, 0, 1),
  ];
}

export function gabungParameterEfektif(resep, daftarPreset = []) {
  const n = normalisasiResep(resep);
  const preset = n.presetId !== 'asli'
    ? daftarPreset.find(p => p && p.id === n.presetId)
    : null;
  const intensitas = preset ? n.presetIntensitas / 100 : 0;
  const hasil = {};
  for (const k of KUNCI_ATUR) {
    const [min, max] = BATAS_ATUR[k];
    const dariPreset = preset && preset.nilai && Number.isFinite(preset.nilai[k])
      ? preset.nilai[k] * intensitas
      : 0;
    hasil[k] = jepit(n[k] + dariPreset, min, max);
  }
  hasil.tintBayangan = preset?.tintBayangan
    ? preset.tintBayangan.map(v => v * intensitas)
    : [0, 0, 0];
  hasil.tintSorot = preset?.tintSorot
    ? preset.tintSorot.map(v => v * intensitas)
    : [0, 0, 0];
  /* Fase 2 */
  hasil.kurva = n.kurva;
  hasil.kurvaAktif = adaKurvaAktif(n.kurva);
  hasil.hsl = n.hsl;
  hasil.hslAktif = adaHslAktif(n.hsl);
  hasil.grading = n.grading;
  hasil.gradingAktif = adaGradingAktif(n.grading);
  /* Fase 5A: Duotone & Channel Mix (Infrared/Artistik) dari preset */
  hasil.duotone = preset?.duotone && intensitas > 0
    ? { gelap: preset.duotone.gelap, terang: preset.duotone.terang, kuat: intensitas }
    : null;
  hasil.channelMix = preset?.channelMix && intensitas > 0
    ? { matriks: preset.channelMix, kuat: intensitas }
    : null;
  /* Fase 6 Gelombang 1: Color Calibration & B&W Pro */
  hasil.kalibrasi = n.kalibrasi;
  hasil.kalibrasiAktif = adaKalibrasiAktif(n.kalibrasi);
  hasil.kalibrasiMatriks = hasil.kalibrasiAktif ? bangunMatriksKalibrasi(n.kalibrasi) : null;
  hasil.bw = n.bw;
  hasil.bwAktif = adaBwAktif(n.bw);
  return hasil;
}

/* Color-science per piksel (0..1) — Fase 1 + Fase 2, setara secara matematis dengan shader WebGL. */
export function terapkanWarnaPiksel(r0, g0, b0, p, uvX = 0.5, uvY = 0.5, benih = 0, lutKurva = null) {
  let r = r0, g = g0, b = b0;

  if (p.exposure) {
    const ev = Math.pow(2, (p.exposure / 100) * 1.6);
    r *= ev; g *= ev; b *= ev;
  }
  if (p.brightness) {
    const br = (p.brightness / 100) * 0.28;
    r += br; g += br; b += br;
  }
  if (p.temperature || p.tint) {
    const t = (p.temperature || 0) / 100;
    const ti = (p.tint || 0) / 100;
    r += t * 0.16 + ti * 0.08;
    g += -ti * 0.10;
    b += -t * 0.16 + ti * 0.08;
  }

  const luma = jepit(0.2126 * r + 0.7152 * g + 0.0722 * b, 0, 1);
  if (p.shadows) {
    const d = (p.shadows / 100) * 0.42 * (1 - luma) * (1 - luma);
    r += d; g += d; b += d;
  }
  if (p.highlights) {
    const d = (p.highlights / 100) * 0.42 * luma * luma;
    r += d; g += d; b += d;
  }
  if (p.blacks) {
    const inv = 1 - luma;
    const d = (p.blacks / 100) * 0.25 * inv * inv * inv;
    r += d; g += d; b += d;
  }
  if (p.whites) {
    const d = (p.whites / 100) * 0.25 * luma * luma * luma;
    r += d; g += d; b += d;
  }

  if (p.contrast) {
    const k = p.contrast / 100;
    const faktor = k >= 0 ? 1 + k * 0.85 : 1 + k * 0.65;
    r = (r - 0.5) * faktor + 0.5;
    g = (g - 0.5) * faktor + 0.5;
    b = (b - 0.5) * faktor + 0.5;
  }

  if (p.clarity) {
    const l2 = jepit(0.2126 * r + 0.7152 * g + 0.0722 * b, 0, 1);
    const ck = (p.clarity / 100) * 0.28 * 4 * l2 * (1 - l2);
    r += (r - 0.5) * ck; g += (g - 0.5) * ck; b += (b - 0.5) * ck;
  }

  if (p.tintBayangan && (p.tintBayangan[0] || p.tintBayangan[1] || p.tintBayangan[2])) {
    const m = Math.pow(Math.max(0.0001, 1 - luma), 1.8);
    r += p.tintBayangan[0] * m; g += p.tintBayangan[1] * m; b += p.tintBayangan[2] * m;
  }
  if (p.tintSorot && (p.tintSorot[0] || p.tintSorot[1] || p.tintSorot[2])) {
    const m = Math.pow(Math.max(0.0001, luma), 1.8);
    r += p.tintSorot[0] * m; g += p.tintSorot[1] * m; b += p.tintSorot[2] * m;
  }

  /* Fase 6.1: Color Calibration (RGB Primaries + Shadow Tint) sebelum HSL & Grading */
  if (p.kalibrasiAktif) {
    [r, g, b] = terapkanKalibrasiPiksel(jepit(r, 0, 1), jepit(g, 0, 1), jepit(b, 0, 1), p.kalibrasi, p.kalibrasiMatriks);
  }

  /* Fase 2: HSL 8-Saluran */
  if (p.hslAktif) {
    [r, g, b] = terapkanHslPiksel(jepit(r, 0, 1), jepit(g, 0, 1), jepit(b, 0, 1), p.hsl);
  }

  /* Fase 2: Split Toning / Color Grading */
  if (p.gradingAktif) {
    [r, g, b] = terapkanGradingPiksel(jepit(r, 0, 1), jepit(g, 0, 1), jepit(b, 0, 1), p.grading);
  }

  if (p.vibrance) {
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const avg = (r + g + b) / 3;
    const bobot = (p.vibrance / 100) * (1 - Math.min(1, mx - mn)) * 0.9;
    r += (r - avg) * bobot; g += (g - avg) * bobot; b += (b - avg) * bobot;
  }

  if (p.saturation) {
    const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const s = 1 + (p.saturation / 100);
    r = gray + (r - gray) * s; g = gray + (g - gray) * s; b = gray + (b - gray) * s;
  }

  /* Fase 2: Tone Curve LUT 256 */
  if (p.kurvaAktif && lutKurva) {
    const ir = Math.round(jepit(r, 0, 1) * 255);
    const ig = Math.round(jepit(g, 0, 1) * 255);
    const ib = Math.round(jepit(b, 0, 1) * 255);
    r = lutKurva[ir * 4] / 255;
    g = lutKurva[ig * 4 + 1] / 255;
    b = lutKurva[ib * 4 + 2] / 255;
  }

  if (p.fade) {
    const lift = (p.fade / 100) * 0.18;
    const skala = 1 - lift * 0.65;
    r = r * skala + lift; g = g * skala + lift; b = b * skala + lift;
  }

  if (p.vignette) {
    const dx = uvX - 0.5;
    const dy = uvY - 0.5;
    const mask = jepit((Math.sqrt(dx * dx + dy * dy) * 1.4142 - 0.35) / 0.75, 0, 1);
    const vig = (p.vignette / 100) * mask * mask * 0.85;
    r += vig; g += vig; b += vig;
  }

  if (p.grain) {
    const s = Math.sin((uvX * 1298.98 + uvY * 7823.3 + benih) * 12.9898) * 43758.5453;
    const n = (s - Math.floor(s)) - 0.5;
    const gAmp = (p.grain / 100) * 0.16;
    r += n * gAmp; g += n * gAmp; b += n * gAmp;
  }

  /* Fase 5A: Channel Mix (Infrared Pink / Aerochrome) */
  if (p.channelMix && p.channelMix.kuat > 0) {
    const m = p.channelMix.matriks;
    const k = p.channelMix.kuat;
    const mr = r * m[0] + g * m[1] + b * m[2];
    const mg = r * m[3] + g * m[4] + b * m[5];
    const mb = r * m[6] + g * m[7] + b * m[8];
    r = r + (mr - r) * k;
    g = g + (mg - g) * k;
    b = b + (mb - b) * k;
  }

  /* Fase 5A: Duotone Artistik (Cyanotype, Duotone Senja, Duotone Mint, Sepia Kuno) */
  if (p.duotone && p.duotone.kuat > 0) {
    const l = jepit(0.2126 * r + 0.7152 * g + 0.0722 * b, 0, 1);
    const gl = p.duotone.gelap;
    const tr = p.duotone.terang;
    const k = p.duotone.kuat;
    const dr = gl[0] + (tr[0] - gl[0]) * l;
    const dg = gl[1] + (tr[1] - gl[1]) * l;
    const db = gl[2] + (tr[2] - gl[2]) * l;
    r = r + (dr - r) * k;
    g = g + (dg - g) * k;
    b = b + (db - b) * k;
  }

  /* Fase 6.3: B&W Channel Mixer Pro + Toning Film */
  if (p.bwAktif) {
    [r, g, b] = terapkanBwProPiksel(jepit(r, 0, 1), jepit(g, 0, 1), jepit(b, 0, 1), p.bw);
  }

  return [jepit(r, 0, 1), jepit(g, 0, 1), jepit(b, 0, 1)];
}

/* F5.4: Ekstrak 5 warna dominan & beragam dari piksel foto (untuk Bingkai Kartu Palet Warna). */
export function ekstrakPaletWarna(rgba, jumlah = 5) {
  const n = Math.max(2, Math.min(8, Math.round(Number(jumlah) || 5)));
  const fallback = ['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'].slice(0, n);
  if (!rgba || rgba.length < 4) return fallback;

  /* Kuantisasi 4-bit per saluran (16×16×16 = 4096 ember) dengan sampling cepat */
  const ember = new Map();
  const totalPx = rgba.length >> 2;
  const langkah = Math.max(1, Math.floor(totalPx / 2400)) * 4;

  for (let i = 0; i < rgba.length; i += langkah) {
    if (rgba[i + 3] < 128) continue;
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const kunci = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    let e = ember.get(kunci);
    if (!e) { e = { r: 0, g: 0, b: 0, c: 0 }; ember.set(kunci, e); }
    e.r += r; e.g += g; e.b += b; e.c++;
  }
  if (!ember.size) return fallback;

  /* Urutkan berdasarkan bobot frekuensi × sedikit preferensi saturasi agar warna estetik naik */
  const kandidat = [];
  for (const e of ember.values()) {
    const r = Math.round(e.r / e.c);
    const g = Math.round(e.g / e.c);
    const b = Math.round(e.b / e.c);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const sat = mx > 0 ? (mx - mn) / mx : 0;
    const skor = e.c * (1 + sat * 0.65);
    kandidat.push({ r, g, b, skor });
  }
  kandidat.sort((a, b) => b.skor - a.skor);

  const terpilih = [];
  const jarak = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);

  /* Pilih warna yang saling berbeda (jarak RGB >= 42, lalu longgarkan bila perlu) */
  for (const ambang of [48, 28, 12, 0]) {
    for (const k of kandidat) {
      if (terpilih.length >= n) break;
      if (terpilih.every(t => jarak(t, k) >= ambang)) terpilih.push(k);
    }
    if (terpilih.length >= n) break;
  }

  /* Urutkan dari gelap ke terang supaya tampilan palet rapi & harmonis */
  terpilih.sort((a, b) => (a.r * 0.299 + a.g * 0.587 + a.b * 0.114) - (b.r * 0.299 + b.g * 0.587 + b.b * 0.114));
  const keHex = c => '#' + [c.r, c.g, c.b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  const out = terpilih.map(keHex);
  while (out.length < n) out.push(fallback[out.length % fallback.length]);
  return out;
}

/* ── F2.6: Tata Letak Kolase Multi-Foto (2–6 foto, koordinat ternormalisasi 0..1) ── */
export function daftarTataLetakKolase(jumlah) {
  const n = Math.max(2, Math.min(6, Math.round(Number(jumlah) || 2)));
  const peta = {
    2: [
      { id: '2-kolom', label: '2 Kolom', sel: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]] },
      { id: '2-baris', label: '2 Baris', sel: [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]] },
      { id: '2-fokus', label: 'Fokus 2:1', sel: [[0, 0, 0.65, 1], [0.65, 0, 0.35, 1]] },
    ],
    3: [
      { id: '3-kiri',  label: '1 Kiri + 2', sel: [[0, 0, 0.55, 1], [0.55, 0, 0.45, 0.5], [0.55, 0.5, 0.45, 0.5]] },
      { id: '3-atas',  label: '1 Atas + 2', sel: [[0, 0, 1, 0.55], [0, 0.55, 0.5, 0.45], [0.5, 0.55, 0.5, 0.45]] },
      { id: '3-kolom', label: '3 Kolom',    sel: [[0, 0, 1 / 3, 1], [1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 1 / 3, 1]] },
    ],
    4: [
      { id: '4-grid',  label: 'Grid 2×2',   sel: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]] },
      { id: '4-atas',  label: '1 Atas + 3', sel: [[0, 0, 1, 0.55], [0, 0.55, 1 / 3, 0.45], [1 / 3, 0.55, 1 / 3, 0.45], [2 / 3, 0.55, 1 / 3, 0.45]] },
      { id: '4-kolom', label: '4 Kolom',    sel: [[0, 0, 0.25, 1], [0.25, 0, 0.25, 1], [0.5, 0, 0.25, 1], [0.75, 0, 0.25, 1]] },
    ],
    5: [
      { id: '5-atas', label: '2 Atas + 3', sel: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 1 / 3, 0.5], [1 / 3, 0.5, 1 / 3, 0.5], [2 / 3, 0.5, 1 / 3, 0.5]] },
      { id: '5-kiri', label: '1 Kiri + 4', sel: [[0, 0, 0.5, 1], [0.5, 0, 0.25, 0.5], [0.75, 0, 0.25, 0.5], [0.5, 0.5, 0.25, 0.5], [0.75, 0.5, 0.25, 0.5]] },
    ],
    6: [
      { id: '6-2x3', label: 'Grid 2×3', sel: [[0, 0, 0.5, 1 / 3], [0.5, 0, 0.5, 1 / 3], [0, 1 / 3, 0.5, 1 / 3], [0.5, 1 / 3, 0.5, 1 / 3], [0, 2 / 3, 0.5, 1 / 3], [0.5, 2 / 3, 0.5, 1 / 3]] },
      { id: '6-3x2', label: 'Grid 3×2', sel: [[0, 0, 1 / 3, 0.5], [1 / 3, 0, 1 / 3, 0.5], [2 / 3, 0, 1 / 3, 0.5], [0, 0.5, 1 / 3, 0.5], [1 / 3, 0.5, 1 / 3, 0.5], [2 / 3, 0.5, 1 / 3, 0.5]] },
    ],
  };
  return peta[n] || peta[2];
}

/* ── Histogram RGB + Auto Cahaya + Riwayat ── */
export function hitungHistogram(rgba, jumlahBin = 64) {
  const bins = Math.max(16, Math.min(256, Math.round(jumlahBin) || 64));
  const r = new Float32Array(bins);
  const g = new Float32Array(bins);
  const b = new Float32Array(bins);
  const luma = new Float32Array(bins);
  if (!rgba || !rgba.length) return { bins, r, g, b, luma, rataLuma: 0.5, persentil05: 0, persentil95: 1 };

  const totalPiksel = Math.floor(rgba.length / 4);
  const langkah = totalPiksel > 40000 ? Math.ceil(totalPiksel / 40000) : 1;
  const skala = (bins - 1) / 255;
  let jumlahLuma = 0;
  let terhitung = 0;

  for (let i = 0; i < totalPiksel; i += langkah) {
    const o = i * 4;
    if (rgba[o + 3] === 0) continue;
    const rv = rgba[o], gv = rgba[o + 1], bv = rgba[o + 2];
    const lv = 0.2126 * rv + 0.7152 * gv + 0.0722 * bv;
    r[Math.round(rv * skala)]++;
    g[Math.round(gv * skala)]++;
    b[Math.round(bv * skala)]++;
    luma[Math.round(lv * skala)]++;
    jumlahLuma += lv / 255;
    terhitung++;
  }

  let kum = 0, p05 = 0, p95 = 1, temu05 = false, temu95 = false;
  if (terhitung > 0) {
    for (let i = 0; i < bins; i++) {
      kum += luma[i];
      const frac = kum / terhitung;
      if (!temu05 && frac >= 0.05) { p05 = i / (bins - 1); temu05 = true; }
      if (!temu95 && frac >= 0.95) { p95 = i / (bins - 1); temu95 = true; break; }
    }
  }

  let maks = 1;
  for (let i = 0; i < bins; i++) {
    if (r[i] > maks) maks = r[i];
    if (g[i] > maks) maks = g[i];
    if (b[i] > maks) maks = b[i];
    if (luma[i] > maks) maks = luma[i];
  }
  for (let i = 0; i < bins; i++) {
    r[i] /= maks; g[i] /= maks; b[i] /= maks; luma[i] /= maks;
  }
  return { bins, r, g, b, luma, rataLuma: terhitung > 0 ? jumlahLuma / terhitung : 0.5, persentil05: p05, persentil95: p95 };
}

export function hitungAutoCahaya(hist) {
  if (!hist) return { exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0 };
  const exposure = Math.round(jepit((0.48 - (hist.rataLuma ?? 0.48)) * 95, -35, 35));
  const rentang = Math.max(0.05, (hist.persentil95 ?? 0.95) - (hist.persentil05 ?? 0.05));
  const contrast = Math.round(jepit((0.78 - rentang) * 65, -18, 28));
  const shadows = hist.persentil05 < 0.08 ? Math.round(jepit((0.08 - hist.persentil05) * 260, 0, 26)) : 0;
  const highlights = hist.persentil95 > 0.92 ? -Math.round(jepit((hist.persentil95 - 0.92) * 280, 0, 28)) : 0;
  const blacks = hist.persentil05 > 0.14 ? -Math.round(jepit((hist.persentil05 - 0.14) * 140, 0, 22)) : 0;
  const whites = hist.persentil95 < 0.84 ? Math.round(jepit((0.84 - hist.persentil95) * 140, 0, 22)) : 0;
  return { exposure, contrast, highlights, shadows, whites, blacks };
}

export function buatRiwayat(awal = resepAwal(), maks = 60) {
  const batas = Math.max(5, Math.round(maks) || 60);
  let tumpukan = [{ resep: klonResep(awal), label: 'Awal', waktu: Date.now() }];
  let indeks = 0;
  return {
    sekarang: () => klonResep(tumpukan[indeks].resep),
    bisaUndo: () => indeks > 0,
    bisaRedo: () => indeks < tumpukan.length - 1,
    jumlah: () => tumpukan.length,
    indeks: () => indeks,
    daftar: () => tumpukan.map((e, i) => ({ indeks: i, label: e.label, waktu: e.waktu })),
    dorong(resepBaru, label = 'Edit') {
      const bersih = klonResep(resepBaru);
      if (JSON.stringify(bersih) === JSON.stringify(tumpukan[indeks].resep)) return false;
      tumpukan = tumpukan.slice(0, indeks + 1);
      tumpukan.push({ resep: bersih, label: String(label || 'Edit').slice(0, 36), waktu: Date.now() });
      if (tumpukan.length > batas) tumpukan.shift();
      indeks = tumpukan.length - 1;
      return true;
    },
    lompatKe(targetIdx) {
      const i = Math.round(Number(targetIdx));
      if (!Number.isFinite(i) || i < 0 || i >= tumpukan.length) return null;
      indeks = i;
      return klonResep(tumpukan[indeks].resep);
    },
    undo() {
      if (indeks <= 0) return null;
      indeks--;
      return klonResep(tumpukan[indeks].resep);
    },
    redo() {
      if (indeks >= tumpukan.length - 1) return null;
      indeks++;
      return klonResep(tumpukan[indeks].resep);
    },
    reset(resepBaru = resepAwal(), label = 'Awal') {
      tumpukan = [{ resep: klonResep(resepBaru), label, waktu: Date.now() }];
      indeks = 0;
    },
  };
}

export function namaBerkasEkspor(namaAsal, format = 'image/jpeg') {
  const ext = format === 'image/png' ? 'png' : (format === 'image/webp' ? 'webp' : 'jpg');
  const dasar = String(namaAsal || 'hara-foto')
    .replace(/\.[^.]+$/, '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .trim() || 'hara-foto';
  return `${dasar}-edit.${ext}`;
}
