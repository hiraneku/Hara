/* Tema & Media Beranda Kustom (100% Offline):
   - Menyimpan gambar/GIF slot Atas (Hero) dan Bawah di IndexedDB sebagai Blob asli
     sehingga animasi GIF tetap berjalan mulus tanpa membebani localStorage.
   - Mengelola preferensi posisi, zoom, kegelapan/scrim, ukuran, gaya (Kartu Estetik /
     Menyatu Full-Bleed), mode tajam Pixel Art, caption opsional, & warna aksen serasi. */

const DB_NAMA = 'hara.beranda.media.v1';
const DB_VERSI = 1;
const STORE_MEDIA = 'media';
const KUNCI_TEMA = 'hara.beranda.tema.v1';
export const BATAS_UKURAN_MEDIA = 25 * 1024 * 1024; // 25 MB batas lembut untuk GIF besar

export const PALET_AKSEN_BERANDA = [
  { id: 'sage',     nama: 'Sage',     hex: '#A9CFA6' },
  { id: 'senja',    nama: 'Senja',    hex: '#F0B68A' },
  { id: 'langit',   nama: 'Langit',   hex: '#8CC8F0' },
  { id: 'sakura',   nama: 'Sakura',   hex: '#EFA9C2' },
  { id: 'lavender', nama: 'Lavender', hex: '#BEB0F2' },
  { id: 'emas',     nama: 'Emas',     hex: '#E8D08B' },
];

export const TEMA_AWAL = Object.freeze({
  atas: {
    adaMedia: false,
    posX: 50,
    posY: 42,
    zoom: 100,
    gelap: 26,
    tinggi: 'normal', // 'ringkas' | 'normal' | 'tinggi'
    pixelArt: false,
  },
  bawah: {
    tampil: true,
    adaMedia: false,
    gaya: 'kartu',     // 'kartu' | 'menyatu'
    ukuran: 'sedang',  // 'kecil' | 'sedang' | 'besar'
    posX: 50,
    posY: 50,
    zoom: 100,
    gelap: 12,
    pixelArt: false,
    caption: '',
  },
  aksen: {
    mode: 'bawaan',    // 'bawaan' | 'auto' | 'kustom'
    warna: '#A9CFA6',
    autoWarna: '#A9CFA6',
  },
});

const klamp = (v, min, max, def) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : def;
};

const cekHex = (v, def = '#A9CFA6') => {
  const s = String(v || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : def;
};

export function normalisasiTemaBeranda(raw = {}) {
  const a = raw?.atas || {};
  const b = raw?.bawah || {};
  const k = raw?.aksen || {};
  const tinggiValid = ['ringkas', 'normal', 'tinggi'];
  const gayaValid = ['kartu', 'menyatu'];
  const ukuranValid = ['kecil', 'sedang', 'besar'];
  const modeAksenValid = ['bawaan', 'auto', 'kustom'];

  return {
    atas: {
      adaMedia: !!a.adaMedia,
      posX: klamp(a.posX, 0, 100, TEMA_AWAL.atas.posX),
      posY: klamp(a.posY, 0, 100, TEMA_AWAL.atas.posY),
      zoom: klamp(a.zoom, 100, 180, TEMA_AWAL.atas.zoom),
      gelap: klamp(a.gelap, 0, 75, TEMA_AWAL.atas.gelap),
      tinggi: tinggiValid.includes(a.tinggi) ? a.tinggi : TEMA_AWAL.atas.tinggi,
      pixelArt: !!a.pixelArt,
    },
    bawah: {
      tampil: b.tampil !== false,
      adaMedia: !!b.adaMedia,
      gaya: gayaValid.includes(b.gaya) ? b.gaya : TEMA_AWAL.bawah.gaya,
      ukuran: ukuranValid.includes(b.ukuran) ? b.ukuran : TEMA_AWAL.bawah.ukuran,
      posX: klamp(b.posX, 0, 100, TEMA_AWAL.bawah.posX),
      posY: klamp(b.posY, 0, 100, TEMA_AWAL.bawah.posY),
      zoom: klamp(b.zoom, 100, 180, TEMA_AWAL.bawah.zoom),
      gelap: klamp(b.gelap, 0, 65, TEMA_AWAL.bawah.gelap),
      pixelArt: !!b.pixelArt,
      caption: String(b.caption || '').trim().slice(0, 48),
    },
    aksen: {
      mode: modeAksenValid.includes(k.mode) ? k.mode : TEMA_AWAL.aksen.mode,
      warna: cekHex(k.warna, TEMA_AWAL.aksen.warna),
      autoWarna: cekHex(k.autoWarna, TEMA_AWAL.aksen.autoWarna),
    },
  };
}

export function warnaAksenAktif(tema = ambilTemaBeranda()) {
  if (tema.aksen.mode === 'auto') return cekHex(tema.aksen.autoWarna, '#A9CFA6');
  if (tema.aksen.mode === 'kustom') return cekHex(tema.aksen.warna, '#A9CFA6');
  return '#A9CFA6';
}

export function hexKeRgbTriplet(hex) {
  const h = cekHex(hex, '#A9CFA6').slice(1);
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

/* ── Pengelolaan state & listener (in-memory + CustomEvent lintas modul/dynamic import) ── */
const pendengar = new Set();
const EVENT_TEMA = 'hara:beranda-tema';
let eventTerpasang = false;

function pastikanEventGlobal() {
  if (eventTerpasang || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  eventTerpasang = true;
  window.addEventListener(EVENT_TEMA, e => {
    const tema = e?.detail || ambilTemaBeranda();
    for (const fn of pendengar) {
      try { fn(tema); } catch {}
    }
  });
}

export function onTemaBerandaUbah(fn) {
  pastikanEventGlobal();
  pendengar.add(fn);
  return () => pendengar.delete(fn);
}

function kabari(tema) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    pastikanEventGlobal();
    window.dispatchEvent(new CustomEvent(EVENT_TEMA, { detail: tema }));
    return;
  }
  for (const fn of pendengar) {
    try { fn(tema); } catch {}
  }
}

export function ambilTemaBeranda() {
  try {
    const raw = JSON.parse(localStorage.getItem(KUNCI_TEMA) || 'null');
    return normalisasiTemaBeranda(raw || {});
  } catch {
    return normalisasiTemaBeranda({});
  }
}

export function simpanTemaBeranda(tema) {
  const rapi = normalisasiTemaBeranda(tema);
  try { localStorage.setItem(KUNCI_TEMA, JSON.stringify(rapi)); } catch {}
  kabari(rapi);
  return rapi;
}

export function ubahTemaBeranda(mutator) {
  const cur = ambilTemaBeranda();
  const next = typeof mutator === 'function' ? (mutator(cur) || cur) : { ...cur, ...mutator };
  return simpanTemaBeranda(next);
}

/* ── IndexedDB untuk Blob Gambar / GIF (fallback memori di non-IDB) ── */
let dbPromise = null;
const memBlob = new Map();
const cacheUrl = new Map(); // slot -> { url, versi }
let versiCounter = 1;

function bukaDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise(res => {
    try {
      const req = indexedDB.open(DB_NAMA, DB_VERSI);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_MEDIA)) {
          db.createObjectStore(STORE_MEDIA);
        }
      };
      req.onsuccess = () => res(req.result);
      req.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
  return dbPromise;
}

function validSlot(slot) {
  return slot === 'atas' || slot === 'bawah' ? slot : 'atas';
}

function buangUrlSlot(slot) {
  const lama = cacheUrl.get(slot);
  if (lama?.url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    try { URL.revokeObjectURL(lama.url); } catch {}
  }
  cacheUrl.delete(slot);
}

export function lepaskanUrlMediaBeranda() {
  buangUrlSlot('atas');
  buangUrlSlot('bawah');
}

export async function simpanMediaBeranda(slot, blob) {
  const s = validSlot(slot);
  if (!blob) throw new Error('Media kosong');
  if (typeof blob.size === 'number' && blob.size > BATAS_UKURAN_MEDIA) {
    throw new Error('Ukuran berkas melebihi 25 MB');
  }
  buangUrlSlot(s);
  memBlob.set(s, blob);
  const db = await bukaDb();
  if (!db) return true;
  return new Promise(res => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      tx.objectStore(STORE_MEDIA).put(blob, s);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    } catch {
      res(false);
    }
  });
}

export async function ambilMediaBeranda(slot) {
  const s = validSlot(slot);
  if (memBlob.has(s)) return memBlob.get(s);
  const db = await bukaDb();
  if (!db) return null;
  return new Promise(res => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readonly');
      const req = tx.objectStore(STORE_MEDIA).get(s);
      req.onsuccess = () => {
        const b = req.result || null;
        if (b) memBlob.set(s, b);
        res(b);
      };
      req.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
}

export async function hapusMediaBeranda(slot) {
  const s = validSlot(slot);
  buangUrlSlot(s);
  memBlob.delete(s);
  const db = await bukaDb();
  if (!db) return true;
  return new Promise(res => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      tx.objectStore(STORE_MEDIA).delete(s);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    } catch {
      res(false);
    }
  });
}

export async function muatUrlMediaBeranda(slot) {
  const s = validSlot(slot);
  const ada = cacheUrl.get(s);
  if (ada?.url) return ada.url;
  const blob = await ambilMediaBeranda(s);
  if (!blob) return '';
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const url = URL.createObjectURL(blob);
    cacheUrl.set(s, { url, versi: ++versiCounter });
    return url;
  }
  return '';
}

/* ── Ekstraksi warna aksen yang nyaman dibaca pada latar gelap ── */
function rgbKeHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return [h, s, l];
}

function hslKeHex(h, s, l) {
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  let r, g, b;
  if (s === 0) { r = g = b = l; }
  else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  const toHex = x => Math.round(Math.min(255, Math.max(0, x * 255))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function ekstrakWarnaAksenDariRgba(rgba) {
  if (!rgba || rgba.length < 4) return '#A9CFA6';
  /* Bagi spektrum hue ke 12 kantong, pilih kantong paling hidup tapi lembut */
  const bobot = new Float64Array(12);
  const sumR = new Float64Array(12);
  const sumG = new Float64Array(12);
  const sumB = new Float64Array(12);
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a < 128) continue;
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const [h, s, l] = rgbKeHsl(r, g, b);
    if (l < 0.08 || l > 0.94 || s < 0.12) continue;
    const bin = Math.min(11, Math.floor(h * 12));
    const w = s * (1 - Math.abs(l - 0.52));
    bobot[bin] += w;
    sumR[bin] += r * w;
    sumG[bin] += g * w;
    sumB[bin] += b * w;
  }
  let best = -1, bestW = 0;
  for (let i = 0; i < 12; i++) {
    if (bobot[i] > bestW) { bestW = bobot[i]; best = i; }
  }
  if (best < 0 || bestW <= 0) return '#A9CFA6';
  const [h, s] = rgbKeHsl(sumR[best] / bestW, sumG[best] / bestW, sumB[best] / bestW);
  /* Pastikan pastel-terang nyaman dibaca di atas kartu gelap */
  const sAkhir = Math.max(0.32, Math.min(0.62, s));
  const lAkhir = 0.74;
  return hslKeHex(h, sAkhir, lAkhir);
}

export async function ekstrakWarnaAksenDariBlob(blob) {
  if (!blob || typeof document === 'undefined' || typeof Image === 'undefined' || typeof URL?.createObjectURL !== 'function') {
    return '#A9CFA6';
  }
  return new Promise(res => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const cv = document.createElement('canvas');
        cv.width = 24;
        cv.height = 24;
        const ctx = cv.getContext('2d');
        if (!ctx) { URL.revokeObjectURL(url); res('#A9CFA6'); return; }
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(0, 0, 24, 24).data;
        URL.revokeObjectURL(url);
        res(ekstrakWarnaAksenDariRgba(data));
      } catch {
        URL.revokeObjectURL(url);
        res('#A9CFA6');
      }
    };
    img.onerror = () => { URL.revokeObjectURL(url); res('#A9CFA6'); };
    img.src = url;
  });
}

/* ── API universal: pasang gambar/GIF dari Sheet Atur, Studio Piksel, atau Studio Foto ── */
export async function pasangMediaKeBeranda(slot, blob, opsi = {}) {
  const s = validSlot(slot);
  await simpanMediaBeranda(s, blob);
  let autoWarna = null;
  if (s === 'atas') {
    autoWarna = await ekstrakWarnaAksenDariBlob(blob);
  }
  return ubahTemaBeranda(t => {
    if (s === 'atas') {
      t.atas.adaMedia = true;
      t.atas.posX = 50;
      t.atas.posY = 50;
      t.atas.zoom = 100;
      if (typeof opsi.pixelArt === 'boolean') t.atas.pixelArt = opsi.pixelArt;
      if (autoWarna) {
        t.aksen.autoWarna = autoWarna;
        if (opsi.otomatisAksen) t.aksen.mode = 'auto';
      }
    } else {
      t.bawah.tampil = true;
      t.bawah.adaMedia = true;
      t.bawah.posX = 50;
      t.bawah.posY = 50;
      t.bawah.zoom = 100;
      if (typeof opsi.pixelArt === 'boolean') t.bawah.pixelArt = opsi.pixelArt;
    }
    return t;
  });
}

export async function resetSlotBeranda(slot) {
  const s = validSlot(slot);
  await hapusMediaBeranda(s);
  return ubahTemaBeranda(t => {
    if (s === 'atas') {
      t.atas = { ...TEMA_AWAL.atas };
      t.aksen.autoWarna = '#A9CFA6';
    } else {
      t.bawah = { ...TEMA_AWAL.bawah, tampil: t.bawah.tampil, gaya: t.bawah.gaya, ukuran: t.bawah.ukuran };
    }
    return t;
  });
}
