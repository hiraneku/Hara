/* Studio Piksel Hara — Fase 9 (P9.4 & P9.5):
   Simulator Buta Warna (Protanopia/Deuteranopia/Tritanopia),
   Color Usage Audit & Heatmap, Macro Recorder, Version Snapshots,
   Command Palette Registry (Ctrl+K), Custom Bitmap Font Designer (BMFont JSON),
   & Pemetaan 8-State Sprite Pack Asisten Hara. */

import { buatSnapshotStruktur } from './mesin.js?v=20261215162703';
import { u32KeHex } from './warna.js?v=20261215162703';

const getR = u => u & 255;
const getG = u => (u >>> 8) & 255;
const getB = u => (u >>> 16) & 255;
const getA = u => (u >>> 24) & 255;
const rgba = (r, g, b, a) => (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;

/* ── P9.4a: Colorblindness Simulator (Protanopia / Deuteranopia / Tritanopia) ── */
const MATRIKS_CB = Object.freeze({
  protanopia:   [0.567, 0.433, 0.000,  0.558, 0.442, 0.000,  0.000, 0.242, 0.758],
  deuteranopia: [0.625, 0.375, 0.000,  0.700, 0.300, 0.000,  0.000, 0.300, 0.700],
  tritanopia:   [0.950, 0.050, 0.000,  0.000, 0.433, 0.567,  0.000, 0.475, 0.525],
});

export function simulasiButaWarna(buf, tipe = 'deuteranopia') {
  const m = MATRIKS_CB[tipe];
  if (!m) return buf;
  for (let i = 0; i < buf.length; i++) {
    const p = buf[i];
    const a = getA(p);
    if (a === 0) continue;
    const r = getR(p), g = getG(p), b = getB(p);
    const nr = Math.max(0, Math.min(255, Math.round(r * m[0] + g * m[1] + b * m[2])));
    const ng = Math.max(0, Math.min(255, Math.round(r * m[3] + g * m[4] + b * m[5])));
    const nb = Math.max(0, Math.min(255, Math.round(r * m[6] + g * m[7] + b * m[8])));
    buf[i] = rgba(nr, ng, nb, a);
  }
  return buf;
}

/* ── P9.4b: Color Usage Audit & Heatmap ── */
export function auditFrekuensiWarna(buf, w, h) {
  const map = new Map();
  let totalOpaque = 0;
  for (let i = 0; i < buf.length; i++) {
    const p = buf[i];
    if (getA(p) === 0) continue;
    totalOpaque++;
    map.set(p, (map.get(p) || 0) + 1);
  }
  const daftar = [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([u32, jumlah]) => ({
      u32,
      hex: u32KeHex(u32, false),
      jumlah,
      persen: totalOpaque ? Math.round((jumlah / totalOpaque) * 1000) / 10 : 0,
    }));
  return { totalOpaque, totalUnik: daftar.length, ukuran: `${w}×${h}`, daftar };
}

export function buatHeatmapWarna(buf, w, h) {
  const audit = auditFrekuensiWarna(buf, w, h);
  const maks = audit.daftar[0]?.jumlah || 1;
  const freq = new Map(audit.daftar.map(d => [d.u32, d.jumlah]));
  const out = new Uint32Array(w * h);
  for (let i = 0; i < buf.length; i++) {
    const p = buf[i];
    if (getA(p) === 0) continue;
    const t = Math.min(1, (freq.get(p) || 1) / maks);
    // Biru (langka) -> Hijau -> Kuning -> Merah (paling sering)
    const r = t < 0.5 ? Math.round(t * 2 * 255) : 255;
    const g = t < 0.5 ? 200 : Math.round((1 - (t - 0.5) * 2) * 200);
    const b = Math.round((1 - t) * 220);
    out[i] = rgba(r, g, b, 255);
  }
  return out;
}

/* ── P9.4c: Macro Recorder & Replay (+ Persistensi localStorage Fase 10) ── */
const KEY_MACROS = 'hara.pixel.macros.v1';
const KEY_FONTS = 'hara.pixel.fonts.v1';
const KEY_SNAP_PREFIX = 'hara.pixel.snaps.v1.';

function bacaJsonLokal(key, fallback) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}

function tulisJsonLokal(key, val) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, JSON.stringify(val));
    return true;
  } catch { return false; }
}

function u32KeB64(u32) {
  const bytes = new Uint8Array(u32.buffer, u32.byteOffset, u32.byteLength);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
}

function b64KeU32(b64) {
  if (typeof b64 !== 'string') return null;
  let bytes;
  if (typeof atob === 'function') {
    const bin = atob(b64);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } else {
    const buf = Buffer.from(b64, 'base64');
    bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength).slice();
  }
  if (bytes.byteLength % 4 !== 0) return null;
  return new Uint32Array(bytes.buffer.slice(0));
}

export function buatMacroRecorder({ persisten = true } = {}) {
  let merekam = false;
  let langkah = [];
  const tersimpan = persisten
    ? (Array.isArray(bacaJsonLokal(KEY_MACROS, [])) ? bacaJsonLokal(KEY_MACROS, []) : [])
    : [];
  const simpanLokal = () => { if (persisten) tulisJsonLokal(KEY_MACROS, tersimpan.slice(0, 30)); };
  return {
    status: () => ({ merekam, jumlahLangkah: langkah.length, jumlahMacro: tersimpan.length }),
    mulai() { merekam = true; langkah = []; },
    henti(nama = '') {
      merekam = false;
      if (langkah.length) {
        tersimpan.push({
          id: `MAC${Date.now().toString(36)}`,
          nama: nama || `Macro ${tersimpan.length + 1}`,
          langkah: langkah.map(l => ({ ...l })),
        });
        simpanLokal();
      }
      return tersimpan[tersimpan.length - 1] || null;
    },
    catat(aksi, opsi = null) {
      if (!merekam) return;
      langkah.push({ aksi: String(aksi), opsi: opsi ? JSON.parse(JSON.stringify(opsi)) : null });
    },
    daftar: () => tersimpan.map(m => ({ ...m, langkah: m.langkah.map(l => ({ ...l })) })),
    hapus(id) {
      const i = tersimpan.findIndex(m => m.id === id);
      if (i >= 0) { tersimpan.splice(i, 1); simpanLokal(); }
    },
    eksporJson: () => JSON.stringify(tersimpan, null, 2),
    imporJson(teks) {
      const arr = typeof teks === 'string' ? JSON.parse(teks) : teks;
      if (!Array.isArray(arr)) return 0;
      let n = 0;
      for (const m of arr) {
        if (m && Array.isArray(m.langkah)) {
          tersimpan.push({ id: m.id || `MAC${Date.now().toString(36)}${n}`, nama: String(m.nama || 'Macro Impor'), langkah: m.langkah });
          n++;
        }
      }
      if (n > 0) simpanLokal();
      return n;
    },
  };
}

/* ── P9.4d: Version Snapshots (Deep-Clone + Persistensi Lintas Sesi Fase 10) ── */
export function simpanSnapshotsKeLokal(proyekId, list = []) {
  if (!proyekId) return false;
  const serialized = list.slice(0, 6).map(rec => {
    const celsB64 = {};
    for (const [k, v] of Object.entries(rec.cels || {})) {
      if (v instanceof Uint32Array) celsB64[k] = u32KeB64(v);
    }
    return { id: rec.id, label: rec.label, dibuat: rec.dibuat, snap: rec.snap, celsB64 };
  });
  return tulisJsonLokal(KEY_SNAP_PREFIX + proyekId, serialized);
}

export function muatSnapshotsDariLokal(proyekId) {
  if (!proyekId) return [];
  const raw = bacaJsonLokal(KEY_SNAP_PREFIX + proyekId, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter(r => r && r.snap).map(r => {
    const cels = {};
    for (const [k, b64] of Object.entries(r.celsB64 || {})) {
      const arr = b64KeU32(b64);
      if (arr) cels[k] = arr;
    }
    return { id: r.id, label: r.label, dibuat: r.dibuat, snap: r.snap, cels };
  });
}
export function buatSnapshotProyek(proyek, label = '') {
  const snap = buatSnapshotStruktur(proyek);
  const cels = {};
  for (const [k, v] of Object.entries(proyek.cels || {})) {
    if (v instanceof Uint32Array) cels[k] = v.slice();
  }
  return {
    id: `SNAP${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    label: label || `Snapshot ${new Date().toLocaleTimeString?.('id-ID', { hour: '2-digit', minute: '2-digit' }) || ''}`.trim(),
    dibuat: Date.now(),
    snap,
    cels,
  };
}

export function pulihkanSnapshotProyek(proyek, record) {
  if (!record?.snap) return false;
  proyek.lebar = record.snap.lebar;
  proyek.tinggi = record.snap.tinggi;
  proyek.layer = JSON.parse(JSON.stringify(record.snap.layer));
  proyek.frame = JSON.parse(JSON.stringify(record.snap.frame));
  proyek.tags = JSON.parse(JSON.stringify(record.snap.tags || []));
  proyek.celLinks = { ...(record.snap.celLinks || {}) };
  proyek.layerAktif = Math.max(0, Math.min(proyek.layer.length - 1, record.snap.layerAktif || 0));
  proyek.frameAktif = Math.max(0, Math.min(proyek.frame.length - 1, record.snap.frameAktif || 0));
  proyek.cels = {};
  for (const [k, v] of Object.entries(record.cels || {})) {
    if (v instanceof Uint32Array) proyek.cels[k] = v.slice();
  }
  proyek.diubah = Date.now();
  return true;
}

/* ── P9.4e: Command Palette Registry (Ctrl+K) ── */
export const DAFTAR_PERINTAH_PX = Object.freeze([
  { id: 'alat:pensil', label: 'Alat: Pensil (B)', kat: 'Alat' },
  { id: 'alat:hapus', label: 'Alat: Penghapus (E)', kat: 'Alat' },
  { id: 'alat:bezier', label: 'Alat: Kurva Bézier (Y)', kat: 'Alat' },
  { id: 'alat:spray', label: 'Alat: Airbrush / Spray (A)', kat: 'Alat' },
  { id: 'alat:smudge', label: 'Alat: Smudge Mix (N)', kat: 'Alat' },
  { id: 'alat:bentuk-iso', label: 'Alat: Bentuk Isometrik (Z)', kat: 'Alat' },
  { id: 'alat:normal-kuas', label: 'Alat: Kuas Normal 8-Arah (F)', kat: 'Alat' },
  { id: 'alat:ember', label: 'Alat: Smart Bucket (G)', kat: 'Alat' },
  { id: 'alat:teks', label: 'Alat: Teks Piksel (T)', kat: 'Alat' },
  { id: 'alat:tilemap', label: 'Alat: Stempel Tile (V)', kat: 'Alat' },
  { id: 'modal:finishing', label: 'Buka: Finishing & Color Mastering (Fase 7)', kat: 'Panel' },
  { id: 'modal:gamedev', label: 'Buka: Game-Dev & Relighting / PBR (Fase 8)', kat: 'Panel' },
  { id: 'modal:pro', label: 'Buka: Pro Pipeline, APNG & Ekosistem (Fase 9)', kat: 'Panel' },
  { id: 'modal:f11', label: 'Buka: Motion & Magic — VFX, Cycle & Time-Lapse (Fase 11)', kat: 'Panel' },
  { id: 'modal:f12', label: 'Buka: Pro Rig & Live Engine (Fase 12)', kat: 'Panel' },
  { id: 'f12:rig-walk', label: 'Rig: Bake Walk Cycle (RotSprite FK)', kat: 'Animasi' },
  { id: 'f12:playtest', label: 'Stage: Buka Live Parallax Playtest', kat: 'Pipeline' },
  { id: 'f12:indeks-on', label: 'Indexed Live: Aktifkan Binding Slot Palet', kat: 'Pipeline' },
  { id: 'modal:f13', label: 'Buka: Texture, World & AI Studio (Fase 13)', kat: 'Panel' },
  { id: 'f13:iso-block', label: 'World: Buat Blok Isometrik 2:1', kat: 'Panel' },
  { id: 'toggle:inspector', label: 'Toggle: Floating Split-View 1:1 & Ref Inspector', kat: 'Tampilan' },
  { id: 'f13:ai-critique', label: 'AI Studio: Buka Kritik Siluet & Kontras', kat: 'Pipeline' },
  { id: 'f11:vfx-api', label: 'VFX: Bake Partikel Api ke Layer Baru', kat: 'Animasi' },
  { id: 'f11:cycle-toggle', label: 'Palette Cycling: Mulai/Henti Pratinjau Live', kat: 'Animasi' },
  { id: 'f11:tl-gif', label: 'Time-Lapse: Ekspor Speedpaint GIF', kat: 'Pipeline' },
  { id: 'modal:ekspor', label: 'Buka: Ekspor GIF / Sheet / ZIP', kat: 'Panel' },
  { id: 'modal:efek', label: 'Buka: Efek 1-Ketuk', kat: 'Panel' },
  { id: 'modal:remap', label: 'Buka: Palette Remap & Kuantisasi', kat: 'Panel' },
  { id: 'modal:tween', label: 'Buka: Tween & Motion Trail', kat: 'Panel' },
  { id: 'f9:secondary', label: 'Animasi: Secondary Motion Loop (Rambut/Jubah)', kat: 'Animasi' },
  { id: 'f9:idle', label: 'Animasi: Idle Bounce + Kedip Mata', kat: 'Animasi' },
  { id: 'f9:squash', label: 'Animasi: Squash & Stretch', kat: 'Animasi' },
  { id: 'f9:smear', label: 'Animasi: Tambah Smear Frame', kat: 'Animasi' },
  { id: 'f9:flash', label: 'Animasi: Sisipkan Impact Flash Frame', kat: 'Animasi' },
  { id: 'f9:snap', label: 'Pipeline: Buat Version Snapshot', kat: 'Pipeline' },
  { id: 'toggle:liveLight', label: 'Toggle: Live Light Preview', kat: 'Tampilan' },
  { id: 'toggle:grayscale', label: 'Toggle: Cek Grayscale (Rec.709)', kat: 'Tampilan' },
  { id: 'toggle:siluet', label: 'Toggle: Cek Siluet', kat: 'Tampilan' },
  { id: 'cb:off', label: 'Buta Warna: Normal', kat: 'Aksesibilitas' },
  { id: 'cb:protanopia', label: 'Buta Warna: Protanopia', kat: 'Aksesibilitas' },
  { id: 'cb:deuteranopia', label: 'Buta Warna: Deuteranopia', kat: 'Aksesibilitas' },
  { id: 'cb:tritanopia', label: 'Buta Warna: Tritanopia', kat: 'Aksesibilitas' },
]);

export function cariPerintah(query = '') {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return DAFTAR_PERINTAH_PX.slice(0, 14);
  return DAFTAR_PERINTAH_PX.filter(it =>
    it.label.toLowerCase().includes(q) || it.kat.toLowerCase().includes(q) || it.id.toLowerCase().includes(q)
  ).slice(0, 14);
}

/* ── P9.5a: Custom Bitmap Font Designer & BMFont JSON (+ Persistensi Fase 10) ── */
const FONT_KUSTOM_MAP = new Map();

function muatFontKustomLokal() {
  const arr = bacaJsonLokal(KEY_FONTS, []);
  if (!Array.isArray(arr)) return;
  for (const f of arr) {
    if (f?.id) FONT_KUSTOM_MAP.set(f.id, f);
  }
}
function simpanFontKustomLokal() {
  tulisJsonLokal(KEY_FONTS, [...FONT_KUSTOM_MAP.values()]);
}
muatFontKustomLokal();

export function buatTemplateFontKustom(nama = 'Pixel Kustom', gw = 5, gh = 7) {
  return {
    id: `kustom_${Date.now().toString(36)}`,
    nama: String(nama || 'Pixel Kustom').slice(0, 24),
    gw: Math.max(3, Math.min(8, Math.round(gw) || 5)),
    gh: Math.max(5, Math.min(8, Math.round(gh) || 7)),
    glifs: {
      A: [0b01110, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
    },
  };
}

export function simpanFontKustom(fontObj) {
  if (!fontObj?.id) return false;
  FONT_KUSTOM_MAP.set(fontObj.id, {
    id: fontObj.id,
    nama: String(fontObj.nama || 'Kustom').slice(0, 24),
    gw: Math.max(3, Math.min(8, Math.round(fontObj.gw) || 5)),
    gh: Math.max(5, Math.min(8, Math.round(fontObj.gh) || 7)),
    glifs: { ...(fontObj.glifs || {}) },
  });
  simpanFontKustomLokal();
  return true;
}

export function ambilFontKustom(id) {
  return FONT_KUSTOM_MAP.get(id) || null;
}

export function daftarFontKustom() {
  return [...FONT_KUSTOM_MAP.values()];
}

export function hapusFontKustom(id) {
  const ok = FONT_KUSTOM_MAP.delete(id);
  if (ok) simpanFontKustomLokal();
  return ok;
}

export function eksporBmFontJson(fontObj) {
  const chars = Object.entries(fontObj.glifs || {}).map(([ch, rows], i) => ({
    id: ch.charCodeAt(0),
    char: ch,
    x: (i % 16) * (fontObj.gw + 1),
    y: Math.floor(i / 16) * (fontObj.gh + 1),
    width: fontObj.gw,
    height: fontObj.gh,
    xadvance: fontObj.gw + 1,
    rows,
  }));
  return {
    info: { face: fontObj.nama, size: fontObj.gh, charset: 'custom' },
    common: { lineHeight: fontObj.gh + 1, cellWidth: fontObj.gw, cellHeight: fontObj.gh },
    chars,
  };
}

/* ── P9.5b: Daftar Slot 8-State Emosi Asisten Hara (selaras dengan EMOSI_8_META) ── */
export const SLOT_EKSPRESI_8 = Object.freeze([
  { id: 'bahagia',       label: 'Bahagia' },
  { id: 'malu',          label: 'Malu' },
  { id: 'sedih',         label: 'Sedih' },
  { id: 'marah_tenang',  label: 'Marah Tenang' },
  { id: 'gugup',         label: 'Gugup' },
  { id: 'penasaran',     label: 'Penasaran' },
  { id: 'nyaman',        label: 'Nyaman' },
  { id: 'sangat_nyaman', label: 'Sangat Nyaman' },
]);
