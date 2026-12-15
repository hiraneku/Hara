/* Studio Piksel Hara — Fase 13: Texture & World + AI
   - P13.1 Generator Tekstur Prosedural Seamless (fBM, Voronoi, Kayu, Air, Awan, Bata)
           & Pemeta Kubus Isometrik 2:1 bershading
   - P13.3 Asisten Studio Piksel (Palet Mood, Prompt Latihan Harian, Auto-Nama Layer/Tag,
           Kritik Siluet & Kontras + Integrasi opsional router-otak.js) */

import { tambahLayer, kunciCel, komposisiFrame } from './mesin.js?v=20261215141012';
import { nilaiPolaDither } from './artistik.js?v=20261215141012';
import { deteksiCleanUp, luminansiRec709 } from './finishing.js?v=20261215141012';
import { hexKeU32, u32KeHex, hsvKeRgb } from './warna.js?v=20261215141012';

const getR = u => u & 255;
const getG = u => (u >>> 8) & 255;
const getB = u => (u >>> 16) & 255;
const getA = u => (u >>> 24) & 255;
const rgba = (r, g, b, a = 255) => (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;

/* ══════════════ P13.1: PROCEDURAL SEAMLESS TEXTURE & ISOMETRIC 2:1 MAPPER ══════════════ */

export const JENIS_TEKSTUR = Object.freeze([
  { id: 'fbm', nama: 'Batu / fBM' },
  { id: 'voronoi', nama: 'Voronoi / Retak' },
  { id: 'kayu', nama: 'Serat Kayu' },
  { id: 'air', nama: 'Riak Air' },
  { id: 'awan', nama: 'Awan' },
  { id: 'bata', nama: 'Tembok Bata' },
]);

export const BIOME_PALET = Object.freeze([
  { id: 'batu', nama: 'Batu', warna: ['#1e293b', '#334155', '#64748b', '#94a3b8', '#cbd5e1'] },
  { id: 'rumput', nama: 'Rumput', warna: ['#14532d', '#166534', '#22c55e', '#86efac', '#dcfce7'] },
  { id: 'kayu', nama: 'Kayu', warna: ['#3b1f0e', '#5c3118', '#854d27', '#b0713c', '#d9a066'] },
  { id: 'air', nama: 'Air', warna: ['#0f2e4a', '#1d4f7a', '#0284c7', '#38bdf8', '#bae6fd'] },
  { id: 'awan', nama: 'Awan', warna: ['#64748b', '#94a3b8', '#cbd5e1', '#e2e8f0', '#ffffff'] },
  { id: 'bata', nama: 'Bata', warna: ['#3f1d1d', '#7f1d1d', '#b91c1c', '#dc2626', '#fca5a5'] },
]);

function hash2Periodic(ix, iy, px, py, seed) {
  const x = ((ix % px) + px) % px;
  const y = ((iy % py) + py) % py;
  let h = (x * 374761393 + y * 668265263 + (seed | 0) * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function smooth(t) { return t * t * (3 - 2 * t); }

function valueNoisePeriodic(x, y, freqX, freqY, seed) {
  const gx = x * freqX;
  const gy = y * freqY;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = smooth(gx - x0);
  const fy = smooth(gy - y0);
  const v00 = hash2Periodic(x0, y0, freqX, freqY, seed);
  const v10 = hash2Periodic(x0 + 1, y0, freqX, freqY, seed);
  const v01 = hash2Periodic(x0, y0 + 1, freqX, freqY, seed);
  const v11 = hash2Periodic(x0 + 1, y0 + 1, freqX, freqY, seed);
  const a = v00 + (v10 - v00) * fx;
  const b = v01 + (v11 - v01) * fx;
  return a + (b - a) * fy;
}

function fbmPeriodic(u, v, baseFreq, octaves, seed) {
  let sum = 0, amp = 0.5, norm = 0, freq = Math.max(2, Math.round(baseFreq));
  for (let o = 0; o < octaves; o++) {
    sum += valueNoisePeriodic(u, v, freq, freq, seed + o * 73) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return norm > 0 ? sum / norm : 0;
}

function voronoiPeriodic(u, v, cells, seed) {
  const n = Math.max(2, Math.min(12, Math.round(cells)));
  const gx = u * n;
  const gy = v * n;
  const cx = Math.floor(gx);
  const cy = Math.floor(gy);
  let min1 = 9, min2 = 9;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const ix = cx + ox;
      const iy = cy + oy;
      const px = ix + hash2Periodic(ix, iy, n, n, seed) * 0.8 + 0.1;
      const py = iy + hash2Periodic(ix, iy, n, n, seed + 199) * 0.8 + 0.1;
      const d = Math.hypot(px - gx, py - gy);
      if (d < min1) { min2 = min1; min1 = d; }
      else if (d < min2) min2 = d;
    }
  }
  return Math.max(0, Math.min(1, 1 - (min2 - min1) * 1.4));
}

function nilaiTekstur(jenis, u, v, skala = 4, seed = 42) {
  const f = Math.max(2, Math.min(12, Math.round(skala) || 4));
  if (jenis === 'voronoi') return voronoiPeriodic(u, v, f, seed);
  if (jenis === 'kayu') {
    const warp = fbmPeriodic(u, v, 2, 2, seed) * 0.55;
    const rings = Math.sin((u * f + warp * 3) * Math.PI * 2) * 0.5 + 0.5;
    const grain = valueNoisePeriodic(u, v, f * 2, 2, seed + 31) * 0.25;
    return Math.max(0, Math.min(1, rings * 0.78 + grain));
  }
  if (jenis === 'air') {
    const w1 = Math.sin((u * f + Math.cos(v * Math.PI * 2) * 0.28) * Math.PI * 2);
    const w2 = Math.cos((v * f + Math.sin(u * Math.PI * 2) * 0.28) * Math.PI * 2);
    const n = fbmPeriodic(u, v, Math.max(2, Math.round(f * 0.75)), 2, seed) * 0.4;
    return Math.max(0, Math.min(1, (w1 * w2 * 0.5 + 0.5) * 0.65 + n));
  }
  if (jenis === 'awan') {
    const n = fbmPeriodic(u, v, f, 3, seed);
    return Math.max(0, Math.min(1, (n - 0.22) / 0.62));
  }
  if (jenis === 'bata') {
    const rows = Math.max(2, f);
    const cols = Math.max(2, Math.round(f * 0.75));
    const ry = v * rows;
    const rIdx = Math.floor(ry);
    const fy = ry - rIdx;
    const offset = (rIdx % 2) * 0.5;
    const rx = (u * cols + offset);
    const cIdx = Math.floor(rx);
    const fx = rx - cIdx;
    if (fy < 0.14 || fx < 0.08) return 0.06; // mortar
    const tone = 0.45 + hash2Periodic(cIdx, rIdx, cols, rows, seed) * 0.42;
    const bevel = (fy < 0.24 || fx < 0.16) ? 0.12 : (fy > 0.9 || fx > 0.92) ? -0.14 : 0;
    return Math.max(0, Math.min(1, tone + bevel));
  }
  return fbmPeriodic(u, v, f, 3, seed);
}

/** Hasilkan buffer tekstur piksel seamless 100% tileable & terkuantisasi palet. */
export function hasilkanTeksturProsedural(w, h, {
  jenis = 'fbm',
  biome = 'batu',
  paletHex = null,
  skala = 4,
  seed = 42,
  dither = true,
} = {}) {
  const W = Math.max(4, Math.round(w) || 32);
  const H = Math.max(4, Math.round(h) || 32);
  const defaultRamp = (BIOME_PALET.find(b => b.id === biome) || BIOME_PALET[0]).warna;
  const rampHex = Array.isArray(paletHex) && paletHex.length >= 2 ? paletHex : defaultRamp;
  const rampU32 = rampHex.map(hx => hexKeU32(hx, 255));
  const out = new Uint32Array(W * H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      let val = nilaiTekstur(jenis, u, v, skala, seed);
      if (dither) {
        const b = nilaiPolaDither(x, y, 'bayer4') - 0.5;
        val = Math.max(0, Math.min(0.9999, val + b * (0.9 / rampU32.length)));
      }
      const idx = Math.min(rampU32.length - 1, Math.max(0, Math.floor(val * rampU32.length)));
      out[y * W + x] = rampU32[idx];
    }
  }
  return out;
}

function geserTerang(u, faktor = 1) {
  const a = getA(u);
  if (a === 0) return 0;
  const r = Math.max(0, Math.min(255, Math.round(getR(u) * faktor)));
  const g = Math.max(0, Math.min(255, Math.round(getG(u) * faktor)));
  const b = Math.max(0, Math.min(255, Math.round(getB(u) * faktor)));
  return rgba(r, g, b, a);
}

/** Petakan tekstur atas/kiri/kanan menjadi blok kubus Isometrik 2:1 bershading presisi. */
export function petaKubusIsometrik(topBuf, sideLBuf, sideRBuf, tw, th, {
  outW = tw,
  outH = th,
  shading = true,
} = {}) {
  const W = Math.max(8, Math.round(outW) || tw);
  const H = Math.max(8, Math.round(outH) || th);
  const out = new Uint32Array(W * H);
  const lSrc = sideLBuf || topBuf;
  const rSrc = sideRBuf || topBuf;

  const halfW = Math.max(4, Math.floor(W * 0.44));
  const halfH = Math.max(2, Math.floor(halfW * 0.5)); // rasio tepat 2:1
  const wallH = Math.max(4, Math.min(Math.floor(H * 0.52), halfW));
  const totalH = halfH * 2 + wallH;
  const cx = Math.floor(W * 0.5);
  const topY = Math.max(0, Math.floor((H - totalH) * 0.5));
  const midY = topY + halfH;
  const botTipY = midY + halfH;

  const sampel = (buf, u, v) => {
    const sx = Math.max(0, Math.min(tw - 1, Math.floor((((u % 1) + 1) % 1) * tw)));
    const sy = Math.max(0, Math.min(th - 1, Math.floor((((v % 1) + 1) % 1) * th)));
    return buf[sy * tw + sx];
  };

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x - cx;
      const dyTop = y - midY;
      // Sisi Atas (belah ketupat 2:1)
      const nu = (dyTop / halfH + dx / halfW) * 0.5;
      const nv = (dyTop / halfH - dx / halfW) * 0.5;
      if (nu >= 0 && nu < 1 && nv >= 0 && nv < 1 && y < botTipY) {
        const c = sampel(topBuf, nu, nv);
        out[y * W + x] = shading ? geserTerang(c, 1.12) : c;
        continue;
      }
      // Sisi Kiri (jajaran genjang)
      if (dx >= -halfW && dx < 0) {
        const u = (dx + halfW) / halfW;
        const yMulai = midY + u * halfH;
        const v = (y - yMulai) / wallH;
        if (v >= 0 && v < 1) {
          const c = sampel(lSrc, u, v);
          out[y * W + x] = shading ? geserTerang(c, 0.84) : c;
          continue;
        }
      }
      // Sisi Kanan (jajaran genjang)
      if (dx >= 0 && dx < halfW) {
        const u = dx / halfW;
        const yMulai = botTipY - u * halfH;
        const v = (y - yMulai) / wallH;
        if (v >= 0 && v < 1) {
          const c = sampel(rSrc, u, v);
          out[y * W + x] = shading ? geserTerang(c, 0.64) : c;
        }
      }
    }
  }
  return out;
}

export function terapkanTeksturKeLayer(proyek, opts = {}) {
  if (!proyek) return null;
  const meta = JENIS_TEKSTUR.find(j => j.id === opts.jenis) || JENIS_TEKSTUR[0];
  const layer = tambahLayer(proyek, `Tex ${meta.nama}`);
  if (!layer) return null;
  const f = proyek.frame[proyek.frameAktif || 0] || proyek.frame[0];
  proyek.cels[kunciCel(layer.id, f.id)] = hasilkanTeksturProsedural(proyek.lebar, proyek.tinggi, opts);
  return layer;
}

export function terapkanKubusIsoKeLayer(proyek, opts = {}) {
  if (!proyek) return null;
  const tex = hasilkanTeksturProsedural(proyek.lebar, proyek.tinggi, opts);
  const sideOpts = opts.jenisSide ? { ...opts, jenis: opts.jenisSide, biome: opts.biomeSide || opts.biome } : opts;
  const side = hasilkanTeksturProsedural(proyek.lebar, proyek.tinggi, sideOpts);
  const iso = petaKubusIsometrik(tex, side, side, proyek.lebar, proyek.tinggi, {
    outW: proyek.lebar,
    outH: proyek.tinggi,
    shading: opts.shading !== false,
  });
  const layer = tambahLayer(proyek, 'Blok Iso 2:1');
  if (!layer) return null;
  const f = proyek.frame[proyek.frameAktif || 0] || proyek.frame[0];
  proyek.cels[kunciCel(layer.id, f.id)] = iso;
  return layer;
}

/* ══════════════ P13.3: ASISTEN STUDIO PIKSEL (AI HARA + OFFLINE FALLBACK) ══════════════ */

const MOOD_PRESET = [
  { kata: ['kristal', 'crystal', 'gua', 'cave', 'es', 'ice', '水晶', '洞窟'], nama: 'Gua Kristal', warna: ['#0b1026', '#1b2b52', '#314f8f', '#38bdf8', '#a5f3fc', '#f0f9ff'] },
  { kata: ['senja', 'sunset', 'dusk', 'hangat', 'warm', '夕暮れ', '夕焼け'], nama: 'Senja Hangat', warna: ['#1e1026', '#581c4f', '#9d174d', '#ea580c', '#fbbf24', '#fef3c7'] },
  { kata: ['neon', 'cyber', 'kota', 'night', 'malam', 'サイバー', 'ネオン'], nama: 'Cyber Neon', warna: ['#09061a', '#241046', '#6d28d9', '#ec4899', '#22d3ee', '#e0f2fe'] },
  { kata: ['hutan', 'forest', 'alam', 'moss', 'rumput', '森', '自然'], nama: 'Hutan Lumut', warna: ['#0c1c14', '#163826', '#1f5e3b', '#4d9b52', '#a3d977', '#ecfccb'] },
  { kata: ['lava', 'api', 'fire', 'magma', 'neraka', '炎', '溶岩'], nama: 'Magma Vulkanik', warna: ['#1a0808', '#450a0a', '#991b1b', '#dc2626', '#f97316', '#fde047'] },
  { kata: ['sakura', 'bunga', 'pastel', 'pink', 'lucu', '桜', 'ピンク'], nama: 'Sakura Pastel', warna: ['#2e1928', '#5e2f4b', '#9d4f72', '#ec87b1', '#fbcfe8', '#fff5f7'] },
  { kata: ['laut', 'ocean', 'sea', 'air', 'water', '海', '水'], nama: 'Samudra Dalam', warna: ['#081c2e', '#0f3c5c', '#0e6b8a', '#1fb5c7', '#7ce7ea', '#e0fbfc'] },
  { kata: ['retro', 'gameboy', 'dmg', 'klasik', 'レトロ', 'ゲーム'], nama: 'Retro Handheld', warna: ['#0f380f', '#24521e', '#306230', '#5b8a42', '#8bac0f', '#b7d458'] },
  { kata: ['emas', 'gold', 'gurun', 'desert', 'pasir', '金', '砂漠'], nama: 'Reruntuhan Emas', warna: ['#241307', '#522c0d', '#8c5319', '#c98a2c', '#f2c14e', '#fef6c9'] },
];

/** Hasilkan palet 6 warna harmonis dari deskripsi mood (offline, instan, deterministik). */
export function hasilkanPaletMood(moodTeks = '') {
  const q = String(moodTeks || '').trim().toLowerCase();
  for (const m of MOOD_PRESET) {
    if (m.kata.some(k => q.includes(k))) {
      return { nama: m.nama, warna: m.warna.slice(), sumber: 'offline-kurasi' };
    }
  }
  // Fallback generatif hue-shift ramp berbasis hash teks mood
  let h = 2166136261;
  for (let i = 0; i < q.length; i++) h = Math.imul(h ^ q.charCodeAt(i), 16777619);
  const baseHue = Math.abs(h) % 360;
  const warna = [];
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const hue = (baseHue + (t - 0.5) * 42 + 360) % 360;
    const sat = 0.72 - t * 0.34;
    const val = 0.14 + t * 0.84;
    const { r, g, b } = hsvKeRgb(hue, sat, val);
    warna.push(u32KeHex(rgba(r, g, b, 255), false));
  }
  return { nama: moodTeks ? String(moodTeks).slice(0, 22) : 'Harmonisasi Kustom', warna, sumber: 'offline-generatif' };
}

const BANK_PROMPT_LATIHAN = Object.freeze([
  'Pedang kristal kuno dalam kanvas 32×32 dengan 5 warna.',
  'Ramuan sihir bercahaya di botol kaca dengan animasi 4 frame.',
  'Lentera jalanan hujan malam pakai dither Bayer 4×4.',
  'Slime es transparan dengan highlight rim-light tajam.',
  'Kucing penjaga perpustakaan sedang tidur (idle 4 frame).',
  'Koin emas berputar mulus 6 frame (loop seamless).',
  'Pohon bonsai musim gugur bergaya isometrik 2:1.',
  'Peti harta karun terbuka dengan efek sparkle.',
  'Api unggun hangat 5 frame memakai palet terbatas 4 warna.',
  'Helm ksatria retro 16×16 yang tetap terbaca dalam siluet.',
  'Pulau melayang mini dengan air terjun palette cycling.',
  'Jam pasir sihir mini 24×24 untuk ikon inventori RPG.',
  'Jubah penyihir berkibar dengan secondary motion 6 frame.',
  'Batu rune menyala di tengah hutan lumut gelap.',
  'Robot pengantar pesan mungil dengan animasi jalan 4 frame.',
  'Cangkir kopi panas dengan kepulan asap pixel-art loop.',
]);

export function ambilPromptLatihanHarian(seedOffset = 0, tanggal = new Date()) {
  const key = `${tanggal.getFullYear()}-${tanggal.getMonth() + 1}-${tanggal.getDate()}`;
  let h = seedOffset | 0;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 31);
  const idx = ((h % BANK_PROMPT_LATIHAN.length) + BANK_PROMPT_LATIHAN.length) % BANK_PROMPT_LATIHAN.length;
  return { tanggal: key, prompt: BANK_PROMPT_LATIHAN[idx], indeks: idx + 1, total: BANK_PROMPT_LATIHAN.length };
}

/** Usulkan nama semantik layer & frame tag berdasarkan statistik piksel nyata. */
export function saranNamaLayerDanTag(proyek) {
  if (!proyek) return { layer: [], tags: [] };
  const w = proyek.lebar, h = proyek.tinggi, total = w * h;
  const f0 = proyek.frame[0];
  const saranLayer = proyek.layer.map((l, idx) => {
    if (l.jenis === 'group') return { idx, lama: l.nama, baru: l.nama || `Grup ${idx + 1}` };
    if (l.jenis === 'adjust') return { idx, lama: l.nama, baru: `Adjust ${l.adjust?.jenis || 'Warna'}` };
    const buf = proyek.cels[kunciCel(l.id, f0.id)];
    if (!buf) return { idx, lama: l.nama, baru: idx === 0 ? 'Latar' : `Layer ${idx + 1}` };
    let terisi = 0;
    let sumLum = 0;
    for (let i = 0; i < buf.length; i++) {
      if (getA(buf[i]) > 0) {
        terisi++;
        sumLum += luminansiRec709(getR(buf[i]), getG(buf[i]), getB(buf[i]));
      }
    }
    const rasio = terisi / Math.max(1, total);
    const avgLum = terisi ? sumLum / terisi : 0;
    let baru = l.nama;
    if (rasio === 0) baru = `Kosong ${idx + 1}`;
    else if (rasio > 0.65) baru = 'Latar';
    else if (l.blend === 'add' || (avgLum > 205 && rasio < 0.25)) baru = 'FX Cahaya';
    else if (rasio < 0.08 && avgLum < 80) baru = 'Bayangan';
    else if (/fx|api|asap|sparkle/i.test(l.nama)) baru = l.nama;
    else baru = idx === 0 ? 'Karakter Utama' : `Detail ${idx + 1}`;
    return { idx, lama: l.nama, baru };
  });

  const saranTag = [];
  if (proyek.frame.length >= 6) saranTag.push({ nama: 'walk', dari: 0, ke: Math.min(3, proyek.frame.length - 1) });
  else if (proyek.frame.length >= 2) saranTag.push({ nama: 'idle', dari: 0, ke: proyek.frame.length - 1 });
  return { layer: saranLayer, tags: saranTag };
}

export function terapkanSaranNama(proyek, saran) {
  if (!proyek || !saran) return 0;
  let berubah = 0;
  for (const it of saran.layer || []) {
    const l = proyek.layer[it.idx];
    if (l && it.baru && l.nama !== it.baru) {
      l.nama = String(it.baru).slice(0, 32);
      berubah++;
    }
  }
  return berubah;
}

/** Hitung kritik teknis nyata: rasio kontras luminansi, sebaran value, kepadatan siluet & pixel hygiene. */
export function analisisKritikKarya(proyek) {
  if (!proyek) return { skor: 0, rasioIsi: 0, kontras: 0, warnaUnik: 0, orphan: 0, doubles: 0, saran: [] };
  const komp = komposisiFrame(proyek, proyek.frameAktif || 0);
  const total = komp.length;
  let terisi = 0, minLum = 255, maxLum = 0;
  const warnaSet = new Set();
  for (let i = 0; i < total; i++) {
    const p = komp[i];
    if (getA(p) === 0) continue;
    terisi++;
    warnaSet.add(p & 0x00ffffff);
    const l = luminansiRec709(getR(p), getG(p), getB(p));
    if (l < minLum) minLum = l;
    if (l > maxLum) maxLum = l;
  }
  const rasioIsi = Math.round((terisi / Math.max(1, total)) * 100);
  const kontras = terisi ? Math.round(((maxLum - minLum) / 255) * 100) : 0;
  const cu = deteksiCleanUp(komp, proyek.lebar, proyek.tinggi);
  const orphan = cu.orphans?.length || 0;
  const doubles = cu.doubles?.length || 0;

  const saran = [];
  if (terisi === 0) {
    saran.push('Kanvas masih kosong — mulai dari blok siluet gelap dulu.');
  } else {
    if (kontras < 35) saran.push('Kontras value rendah — pertegas perbedaan bayangan gelap dan highlight terang.');
    else if (kontras >= 65) saran.push('Kontras value kuat dan mudah dibaca di ukuran kecil 1:1.');
    if (rasioIsi < 12) saran.push('Siluet cukup kecil — pertimbangkan memperbesar komposisi atau auto-trim.');
    if (warnaSet.size > 24) saran.push('Jumlah warna cukup banyak — rapikan dengan Palette-Lock atau Quantize 8–16 warna.');
    if (orphan > 3) saran.push(`Ditemukan ${orphan} piksel yatim (orphan) — jalankan Clean-Up di Finishing.`);
    if (doubles > 6) saran.push(`Ditemukan ${doubles} L-corner/doubles — aktifkan Pixel-Perfect untuk garis lebih rapi.`);
    if (!saran.length) saran.push('Komposisi, kontras, dan kebersihan piksel sudah sangat seimbang!');
  }

  let skor = terisi ? 72 : 0;
  if (terisi) {
    skor += kontras >= 55 ? 12 : kontras >= 35 ? 6 : -10;
    skor += warnaSet.size <= 20 ? 8 : -5;
    skor += orphan <= 2 ? 4 : -6;
    skor += doubles <= 4 ? 4 : -4;
    skor = Math.max(15, Math.min(100, skor));
  }
  return { skor, rasioIsi, kontras, warnaUnik: warnaSet.size, orphan, doubles, saran };
}

/** Panggil AI Hara (router-otak.js) bila tersedia; fallback aman ke kritik & saran offline. */
export async function tanyaAiStudio(proyek, pertanyaan = '') {
  const kritik = analisisKritikKarya(proyek);
  const ringkas = `Proyek pixel art "${proyek?.nama || 'Karya'}" (${proyek?.lebar || 0}×${proyek?.tinggi || 0}, ${kritik.warnaUnik} warna, kontras ${kritik.kontras}%, skor ${kritik.skor}/100, ${kritik.orphan} orphan, ${kritik.doubles} doubles).`;
  const promptFinal = pertanyaan ? `${ringkas} Pertanyaan: ${pertanyaan}` : `${ringkas} Berikan 2 saran singkat untuk meningkatkan kualitas pixel art ini.`;
  try {
    const router = await import('../asisten/router-otak.js?v=20261215141012');
    if (typeof router.prosesPesanHybrid === 'function') {
      const hasil = await router.prosesPesanHybrid(promptFinal, { riwayatPesan: [] });
      const teks = hasil?.teks || hasil?.jawaban || hasil?.content || (typeof hasil === 'string' ? hasil : '');
      if (teks && String(teks).trim()) {
        return { teks: String(teks).trim(), sumber: 'ai-hara', kritik };
      }
    }
  } catch {}
  return {
    teks: `${ringkas}\n• ${kritik.saran.join('\n• ')}`,
    sumber: 'offline',
    kritik,
  };
}
