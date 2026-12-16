/* Studio Zine & Komik — Logika Murni & Generator PDF Multi-Halaman (0 DOM, 100% offline).
   - 6 tata letak panel komik/zine, 4 rasio halaman, 4 nada kertas, 5 filter komik
   - 5 jenis balon & teks: dialog, teriak, pikiran, narasi, SFX
   - Generator PDF-1.4 murni dari daftar JPEG (valid xref & byte offset, 0 library luar) */

import {
  TATA_LETAK_B1, GAYA_BINGKAI, FONT_BALON, JENIS_HALAMAN_ZINE, ARAH_BACA_ZINE,
  infoFontBalon, fontCanvasBalon, tukarPanelHalaman, geserUrutanHalaman,
  duplikatBalonHalaman, geserLayerBalon, hitungBoxBalonNorm, buatPoolUndoZine,
} from './fitur-b1.js?v=20261216011832';
import {
  FILTER_EKSTRA_B2, PRESET_SPEEDLINE, PRESET_RISO, STIKER_KOMIK,
  PETA_LIPAT_MINIZINE, TEMPLATE_ZINE,
  buatStikerKomik, normalisasiStiker, normalisasiSketsaPanel, hitungSlotMiniZineA4,
} from './fitur-b2.js?v=20261216011832';
import {
  hitungCrc32, bangunZipStored, bangunStoryboardDariTeks, jawabTanyaZine,
} from './fitur-b3.js?v=20261216011832';

export {
  GAYA_BINGKAI, FONT_BALON, JENIS_HALAMAN_ZINE, ARAH_BACA_ZINE,
  infoFontBalon, fontCanvasBalon, tukarPanelHalaman, geserUrutanHalaman,
  duplikatBalonHalaman, geserLayerBalon, hitungBoxBalonNorm, buatPoolUndoZine,
  FILTER_EKSTRA_B2, PRESET_SPEEDLINE, PRESET_RISO, STIKER_KOMIK,
  PETA_LIPAT_MINIZINE, TEMPLATE_ZINE,
  buatStikerKomik, normalisasiStiker, normalisasiSketsaPanel, hitungSlotMiniZineA4,
  hitungCrc32, bangunZipStored, bangunStoryboardDariTeks, jawabTanyaZine,
};

export const VERSI_SKEMA_ZINE = 4;

export const RASIO_ZINE = Object.freeze([
  { id: '4:5',  label: 'Zine 4:5',     w: 800,  h: 1000 },
  { id: '9:16', label: 'Webtoon 9:16', w: 720,  h: 1280 },
  { id: '1:1',  label: 'Persegi 1:1',  w: 900,  h: 900 },
  { id: 'a4',   label: 'A4 Cetak',     w: 840,  h: 1188 },
]);

export const KERTAS_ZINE = Object.freeze([
  { id: 'putih',     label: 'Putih',     bg: '#FFFFFF', tinta: '#181816' },
  { id: 'hangat',    label: 'Hangat',    bg: '#F8F2E4', tinta: '#24201A' },
  { id: 'newsprint', label: 'Koran',     bg: '#EAE4D5', tinta: '#1E1D1B' },
  { id: 'gelap',     label: 'Noir',      bg: '#16161A', tinta: '#F2F0EC' },
]);

export const FILTER_PANEL = Object.freeze([
  { id: 'asli',     label: 'Asli' },
  { id: 'bw',       label: 'Hitam-Putih' },
  { id: 'halftone', label: 'Halftone' },
  { id: 'sepia',    label: 'Sepia' },
  { id: 'tinta',    label: 'Tinta' },
  ...FILTER_EKSTRA_B2,
]);

export const JENIS_BALON = Object.freeze([
  { id: 'dialog',  label: 'Dialog' },
  { id: 'teriak',  label: 'Teriak' },
  { id: 'pikiran', label: 'Pikiran' },
  { id: 'narasi',  label: 'Narasi' },
  { id: 'sfx',     label: 'SFX' },
]);

/* Setiap slot didefinisikan sebagai fraksi ternormalisasi [x, y, w, h] pada area isi halaman. */
export const TATA_LETAK_ZINE = Object.freeze([
  { id: 'penuh', label: '1 Penuh', slots: [
    [0, 0, 1, 1],
  ] },
  { id: 'duav', label: '2 Atas-Bawah', slots: [
    [0, 0, 1, 0.5],
    [0, 0.5, 1, 0.5],
  ] },
  { id: 'duah', label: '2 Kiri-Kanan', slots: [
    [0, 0, 0.5, 1],
    [0.5, 0, 0.5, 1],
  ] },
  { id: 'tiga', label: '3 Strip', slots: [
    [0, 0, 1, 0.44],
    [0, 0.44, 0.5, 0.56],
    [0.5, 0.44, 0.5, 0.56],
  ] },
  { id: 'empat', label: '4 Grid', slots: [
    [0, 0, 0.5, 0.5],
    [0.5, 0, 0.5, 0.5],
    [0, 0.5, 0.5, 0.5],
    [0.5, 0.5, 0.5, 0.5],
  ] },
  { id: 'enam', label: '6 Manga', slots: [
    [0, 0, 0.58, 0.34],
    [0.58, 0, 0.42, 0.34],
    [0, 0.34, 1, 0.30],
    [0, 0.64, 0.34, 0.36],
    [0.34, 0.64, 0.33, 0.36],
    [0.67, 0.64, 0.33, 0.36],
  ] },
  ...TATA_LETAK_B1,
]);

const PETA_RASIO = new Map(RASIO_ZINE.map(r => [r.id, r]));
const PETA_KERTAS = new Map(KERTAS_ZINE.map(k => [k.id, k]));
const PETA_LAYOUT = new Map(TATA_LETAK_ZINE.map(l => [l.id, l]));
const SET_FILTER = new Set(FILTER_PANEL.map(f => f.id));
const SET_BALON = new Set(JENIS_BALON.map(b => b.id));
const SET_EKOR = new Set(['kiri', 'kanan', 'tengah', 'tanpa']);

export const infoRasio = id => PETA_RASIO.get(id) || RASIO_ZINE[0];
export const infoKertas = id => PETA_KERTAS.get(id) || KERTAS_ZINE[1];
export const infoLayout = id => PETA_LAYOUT.get(id) || TATA_LETAK_ZINE[3];

export function idAcakZine(prefiks = 'z') {
  const r = globalThis.crypto?.randomUUID?.()?.slice(0, 10)
    || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return `${prefiks}-${r}`;
}

export function buatPanelKosong() {
  return {
    src: '',
    sumber: 'upload', // 'upload' | 'foto' | 'pixel'
    label: '',
    zoom: 1,
    panX: 0,
    panY: 0,
    rotasi: 0,
    flipX: false,
    flipY: false,
    fitMode: 'cover', // 'cover' | 'contain'
    filter: 'asli',
    intensitasFilter: 1,
    speedline: 'tidak',
    sketsa: [],
  };
}

export function buatBalon(jenis = 'dialog', patch = {}) {
  const j = SET_BALON.has(jenis) ? jenis : 'dialog';
  const defaultTeks = j === 'sfx' ? 'POW!' : (j === 'narasi' ? 'Suatu sore…' : (j === 'teriak' ? 'HEY!' : 'Halo!'));
  const defaultFont = j === 'sfx' ? 'tegas' : (j === 'narasi' ? 'tangan' : 'komik');
  const setFont = new Set(FONT_BALON.map(f => f.id));
  return {
    id: idAcakZine('b'),
    jenis: j,
    teks: String(patch.teks ?? defaultTeks).slice(0, 160),
    font: setFont.has(patch.font) ? patch.font : defaultFont,
    x: Math.min(0.95, Math.max(0.05, Number(patch.x ?? 0.5))),
    y: Math.min(0.95, Math.max(0.05, Number(patch.y ?? (j === 'narasi' ? 0.14 : 0.3)))),
    lebar: Math.min(0.86, Math.max(0.16, Number(patch.lebar ?? (j === 'narasi' ? 0.52 : (j === 'sfx' ? 0.34 : 0.38))))),
    ukuranFont: Math.min(64, Math.max(14, Number(patch.ukuranFont ?? (j === 'sfx' ? 42 : 24)))),
    ekor: SET_EKOR.has(patch.ekor) ? patch.ekor : (j === 'narasi' || j === 'sfx' ? 'tanpa' : 'kiri'),
    ekorX: Number.isFinite(patch.ekorX) ? Math.min(260, Math.max(-260, Number(patch.ekorX))) : null,
    ekorY: Number.isFinite(patch.ekorY) ? Math.min(260, Math.max(-260, Number(patch.ekorY))) : null,
    rotasi: Math.min(45, Math.max(-45, Number(patch.rotasi ?? (j === 'sfx' ? -10 : 0)))),
    bayangan: typeof patch.bayangan === 'boolean' ? patch.bayangan : (j === 'narasi' || j === 'sfx'),
    tebalGaris: Math.min(8, Math.max(0, Number(patch.tebalGaris ?? 3.2))),
    warnaBg: typeof patch.warnaBg === 'string' && /^#[0-9a-fA-F]{6}$/.test(patch.warnaBg) ? patch.warnaBg : (j === 'narasi' ? '#FFF6D6' : '#FFFFFF'),
    warnaTeks: typeof patch.warnaTeks === 'string' && /^#[0-9a-fA-F]{6}$/.test(patch.warnaTeks) ? patch.warnaTeks : (j === 'sfx' ? '#E63946' : '#181816'),
  };
}

export function buatHalamanZine(layoutId = 'tiga', jenis = 'isi') {
  const lay = infoLayout(layoutId);
  return {
    id: idAcakZine('p'),
    layoutId: lay.id,
    jenis: JENIS_HALAMAN_ZINE.some(x => x.id === jenis) ? jenis : 'isi',
    judulCover: '',
    subjudulCover: '',
    panel: lay.slots.map(() => buatPanelKosong()),
    balon: [],
    stiker: [],
  };
}

export function normalisasiPanel(p) {
  if (!p || typeof p !== 'object') return buatPanelKosong();
  const src = typeof p.src === 'string' && /^(data:image\/|blob:|https?:)/.test(p.src) ? p.src : '';
  return {
    src,
    sumber: p.sumber === 'pixel' || p.sumber === 'foto' ? p.sumber : 'upload',
    label: String(p.label || '').slice(0, 60),
    zoom: Math.min(4, Math.max(1, Number(p.zoom) || 1)),
    panX: Math.min(1, Math.max(-1, Number(p.panX) || 0)),
    panY: Math.min(1, Math.max(-1, Number(p.panY) || 0)),
    rotasi: Math.min(180, Math.max(-180, Number(p.rotasi) || 0)),
    flipX: !!p.flipX,
    flipY: !!p.flipY,
    fitMode: p.fitMode === 'contain' ? 'contain' : 'cover',
    filter: SET_FILTER.has(p.filter) ? p.filter : 'asli',
    intensitasFilter: Math.min(1.8, Math.max(0.2, Number(p.intensitasFilter ?? 1))),
    speedline: PRESET_SPEEDLINE.some(s => s.id === p.speedline) ? p.speedline : 'tidak',
    sketsa: normalisasiSketsaPanel(p.sketsa),
  };
}

export function normalisasiBalon(b) {
  if (!b || typeof b !== 'object') return null;
  const base = buatBalon(b.jenis, b);
  return { ...base, id: String(b.id || base.id).slice(0, 64) };
}

export function normalisasiHalamanZine(h) {
  if (!h || typeof h !== 'object') return buatHalamanZine('tiga');
  const lay = infoLayout(h.layoutId);
  const srcPanel = Array.isArray(h.panel) ? h.panel : [];
  const panel = lay.slots.map((_, i) => normalisasiPanel(srcPanel[i]));
  const balon = (Array.isArray(h.balon) ? h.balon : []).map(normalisasiBalon).filter(Boolean).slice(0, 40);
  const stiker = normalisasiStiker(h.stiker);
  return {
    id: String(h.id || idAcakZine('p')).slice(0, 64),
    layoutId: lay.id,
    jenis: JENIS_HALAMAN_ZINE.some(x => x.id === h.jenis) ? h.jenis : 'isi',
    judulCover: String(h.judulCover || '').slice(0, 80),
    subjudulCover: String(h.subjudulCover || '').slice(0, 100),
    panel,
    balon,
    stiker,
  };
}

export function proyekZineBaru(judul = 'Zine Tanpa Judul') {
  return {
    v: VERSI_SKEMA_ZINE,
    id: idAcakZine('zn'),
    judul: String(judul).trim().slice(0, 80) || 'Zine Tanpa Judul',
    penulis: '',
    edisi: 'Vol. 1',
    rasio: '4:5',
    kertas: 'hangat',
    arahBaca: 'ltr',
    gayaBingkai: 'solid',
    presetRiso: 'tidak',
    grainKertas: 0,
    tampilNoHal: true,
    gutter: 16,
    border: 4,
    radius: 8,
    halaman: [buatHalamanZine('tiga', 'isi')],
    diubah: Date.now(),
  };
}

export function buatProyekDariTemplate(tplId) {
  const tpl = TEMPLATE_ZINE.find(x => x.id === tplId) || TEMPLATE_ZINE[0];
  const p = proyekZineBaru(tpl.nama);
  p.rasio = tpl.rasio;
  p.kertas = tpl.kertas;
  p.gayaBingkai = tpl.gayaBingkai;
  p.halaman = tpl.halaman.map(hp => {
    const h = buatHalamanZine(hp.layoutId, hp.jenis || 'isi');
    h.judulCover = hp.judulCover || '';
    h.subjudulCover = hp.subjudulCover || '';
    h.balon = (hp.balon || []).map(b => buatBalon(b.jenis, b));
    return h;
  });
  return normalisasiProyekZine(p);
}

export function normalisasiProyekZine(raw) {
  if (!raw || typeof raw !== 'object') return proyekZineBaru();
  const rasio = infoRasio(raw.rasio).id;
  const kertas = infoKertas(raw.kertas).id;
  const arahBaca = ARAH_BACA_ZINE.some(a => a.id === raw.arahBaca) ? raw.arahBaca : 'ltr';
  const gayaBingkai = GAYA_BINGKAI.some(g => g.id === raw.gayaBingkai) ? raw.gayaBingkai : 'solid';
  const presetRiso = PRESET_RISO.some(r => r.id === raw.presetRiso) ? raw.presetRiso : 'tidak';
  const halaman = (Array.isArray(raw.halaman) ? raw.halaman : []).slice(0, 32).map(normalisasiHalamanZine);
  return {
    v: VERSI_SKEMA_ZINE,
    id: String(raw.id || idAcakZine('zn')).slice(0, 64),
    judul: String(raw.judul || 'Zine Tanpa Judul').trim().slice(0, 80) || 'Zine Tanpa Judul',
    penulis: String(raw.penulis || '').slice(0, 60),
    edisi: String(raw.edisi || '').slice(0, 24),
    rasio,
    kertas,
    arahBaca,
    gayaBingkai,
    presetRiso,
    grainKertas: Math.min(100, Math.max(0, Math.round(Number(raw.grainKertas) || 0))),
    tampilNoHal: raw.tampilNoHal !== false,
    gutter: Math.min(48, Math.max(0, Math.round(Number(raw.gutter ?? 16)))),
    border: Math.min(14, Math.max(0, Math.round(Number(raw.border ?? 4)))),
    radius: Math.min(28, Math.max(0, Math.round(Number(raw.radius ?? 8)))),
    halaman: halaman.length ? halaman : [buatHalamanZine('tiga')],
    diubah: Number.isFinite(raw.diubah) ? raw.diubah : Date.now(),
  };
}

/** Hitung persegi piksel setiap panel pada kanvas berukuran (W × H). */
export function hitungRectPanel(layoutId, W, H, gutter = 16, pad = 28) {
  const lay = infoLayout(layoutId);
  const availW = Math.max(40, W - pad * 2);
  const availH = Math.max(40, H - pad * 2);
  const halfG = gutter / 2;
  return lay.slots.map(([fx, fy, fw, fh]) => {
    const leftInset = fx > 0.001 ? halfG : 0;
    const rightInset = fx + fw < 0.999 ? halfG : 0;
    const topInset = fy > 0.001 ? halfG : 0;
    const bottomInset = fy + fh < 0.999 ? halfG : 0;
    return {
      x: Math.round(pad + fx * availW + leftInset),
      y: Math.round(pad + fy * availH + topInset),
      w: Math.max(10, Math.round(fw * availW - leftInset - rightInset)),
      h: Math.max(10, Math.round(fh * availH - topInset - bottomInset)),
    };
  });
}

/** Ubah tata letak halaman sambil mempertahankan gambar yang sudah dipasang! */
export function gantiLayoutHalaman(halaman, layoutBaruId) {
  const lay = infoLayout(layoutBaruId);
  const lama = Array.isArray(halaman?.panel) ? halaman.panel : [];
  return {
    ...halaman,
    layoutId: lay.id,
    panel: lay.slots.map((_, i) => (lama[i] ? { ...lama[i] } : buatPanelKosong())),
  };
}

/**
 * Generator PDF-1.4 murni dari array halaman `{ jpegBytes: Uint8Array, width: number, height: number }`.
 * Menghasilkan Uint8Array PDF multi-halaman valid tanpa pustaka eksternal.
 */
export function bangunPdfDariJpegPages(pages) {
  const valid = (Array.isArray(pages) ? pages : []).filter(p => p?.jpegBytes instanceof Uint8Array && p.jpegBytes.length > 0 && p.width > 0 && p.height > 0);
  if (!valid.length) throw new Error('Tidak ada halaman PDF');

  const enc = new TextEncoder();
  const chunks = [];
  let panjang = 0;
  const tulisStr = s => { const b = enc.encode(s); chunks.push(b); panjang += b.length; };
  const tulisBytes = b => { chunks.push(b); panjang += b.length; };

  tulisStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  const offsets = [0]; // indeks 0 = dummy
  const mulaiObj = () => { offsets.push(panjang); tulisStr(`${offsets.length - 1} 0 obj\n`); return offsets.length - 1; };
  const akhirObj = () => tulisStr('\nendobj\n');

  // Alokasi ID deterministik:
  // 1 = Catalog, 2 = Pages, lalu per halaman: imgObj, contentObj, pageObj
  offsets.push(0, 0); // placeholder 1 & 2
  const idHalaman = [];

  for (let i = 0; i < valid.length; i++) {
    const p = valid[i];
    const wPx = Math.round(p.width);
    const hPx = Math.round(p.height);
    // Ukuran PDF dalam poin (1/72 inci): lebar standar ~595 pt (A4)
    const ptW = 595;
    const ptH = Math.round((ptW * hPx) / wPx);

    const imgId = offsets.length;
    offsets.push(panjang);
    tulisStr(`${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${wPx} /Height ${hPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`);
    tulisBytes(p.jpegBytes);
    tulisStr('\nendstream\nendobj\n');

    const isi = `q ${ptW} 0 0 ${ptH} 0 0 cm /Im${i} Do Q`;
    const cId = offsets.length;
    offsets.push(panjang);
    tulisStr(`${cId} 0 obj\n<< /Length ${isi.length} >>\nstream\n${isi}\nendstream\nendobj\n`);

    const pgId = offsets.length;
    offsets.push(panjang);
    tulisStr(`${pgId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im${i} ${imgId} 0 R >> >> /Contents ${cId} 0 R >>\nendobj\n`);
    idHalaman.push(pgId);
  }

  // Isi objek 1 (Catalog) dan 2 (Pages) di akhir tetapi catat byte offset akuratnya
  offsets[1] = panjang;
  tulisStr(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  offsets[2] = panjang;
  tulisStr(`2 0 obj\n<< /Type /Pages /Kids [${idHalaman.map(id => `${id} 0 R`).join(' ')}] /Count ${idHalaman.length} >>\nendobj\n`);

  const xrefPos = panjang;
  tulisStr(`xref\n0 ${offsets.length}\n`);
  tulisStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i++) {
    tulisStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  tulisStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const hasil = new Uint8Array(panjang);
  let pos = 0;
  for (const c of chunks) { hasil.set(c, pos); pos += c.length; }
  return hasil;
}
