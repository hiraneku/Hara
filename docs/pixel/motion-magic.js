/* Studio Piksel Hara — Fase 11: Motion & Magic
   - P11.1 Generator VFX Partikel Prosedural berbasis Seed (api, asap, ledakan, slash, hujan, salju, petir, sparkle)
   - P11.2 Palette Cycling Animasi 16-bit (Live Preview + Bake ke Frame Timeline)
   - P11.3 Time-Lapse Speedpaint Recorder (sparse diff + persistensi localStorage + ekspor GIF) */

import { tambahLayer, kunciCel, komposisiFrame, resolveKunciCel } from './mesin.js?v=20261215134451';
import { tambahFrame, lepasTautanCel } from './animasi.js?v=20261215134451';
import { encodeGifAnimasi } from './ekspor-industri.js?v=20261215134451';
import { terdekatDiPalet } from './finishing.js?v=20261215134451';
import { hexKeU32, u32KeHex } from './warna.js?v=20261215134451';

const KEY_TL_PREFIX = 'hara.pixel.timelapse.v1.';

const getR = u => u & 255;
const getG = u => (u >>> 8) & 255;
const getB = u => (u >>> 16) & 255;
const getA = u => (u >>> 24) & 255;
const rgba = (r, g, b, a = 255) => (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;

/** PRNG deterministik Mulberry32 agar hasil VFX selalu dapat direproduksi dari seed. */
export function buatRngVfx(seed = 42) {
  let a = (Math.floor(Number(seed)) || 1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function taruhPiksel(buf, w, h, x, y, warna, glow = false) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  if (ix < 0 || iy < 0 || ix >= w || iy >= h) return;
  const i = iy * w + ix;
  if (getA(warna) >= 255 || getA(buf[i]) === 0) {
    buf[i] = warna;
  } else {
    const sa = getA(warna) / 255;
    const da = getA(buf[i]) / 255;
    const oa = sa + da * (1 - sa);
    if (oa > 0) {
      const r = Math.round((getR(warna) * sa + getR(buf[i]) * da * (1 - sa)) / oa);
      const g = Math.round((getG(warna) * sa + getG(buf[i]) * da * (1 - sa)) / oa);
      const b = Math.round((getB(warna) * sa + getB(buf[i]) * da * (1 - sa)) / oa);
      buf[i] = rgba(r, g, b, Math.round(oa * 255));
    }
  }
  if (glow) {
    const ga = Math.max(40, Math.round(getA(warna) * 0.35));
    const gCol = rgba(getR(warna), getG(warna), getB(warna), ga);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dy] of dirs) {
      const gx = ix + dx, gy = iy + dy;
      if (gx >= 0 && gy >= 0 && gx < w && gy < h && getA(buf[gy * w + gx]) === 0) {
        buf[gy * w + gx] = gCol;
      }
    }
  }
}

function taruhKotak(buf, w, h, cx, cy, size, warna, glow = false) {
  const s = Math.max(1, Math.round(size));
  if (s === 1) { taruhPiksel(buf, w, h, cx, cy, warna, glow); return; }
  const half = Math.floor(s / 2);
  for (let dy = 0; dy < s; dy++) {
    for (let dx = 0; dx < s; dx++) {
      taruhPiksel(buf, w, h, cx - half + dx, cy - half + dy, warna, false);
    }
  }
  if (glow) taruhPiksel(buf, w, h, cx, cy, warna, true);
}

function taruhGaris(buf, w, h, x0, y0, x1, y1, warna, glow = false) {
  let ix0 = Math.round(x0), iy0 = Math.round(y0);
  const ix1 = Math.round(x1), iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0), sx = ix0 < ix1 ? 1 : -1;
  const dy = -Math.abs(iy1 - iy0), sy = iy0 < iy1 ? 1 : -1;
  let err = dx + dy;
  for (let guard = 0; guard < 1024; guard++) {
    taruhPiksel(buf, w, h, ix0, iy0, warna, glow);
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; ix0 += sx; }
    if (e2 <= dx) { err += dx; iy0 += sy; }
  }
}

function kuantisasiJikaPerlu(warnaU32, paletU32) {
  if (!paletU32 || !paletU32.length) return warnaU32;
  const a = getA(warnaU32);
  if (a === 0) return 0;
  const k = terdekatDiPalet(getR(warnaU32), getG(warnaU32), getB(warnaU32), a, paletU32);
  return rgba(getR(k), getG(k), getB(k), a);
}

/* ══════════════ P11.1: GENERATOR VFX PARTIKEL PROSEDURAL ══════════════ */

export const JENIS_VFX = Object.freeze([
  {
    id: 'api',
    nama: 'Api',
    loop: true,
    palet: ['#fff6d6', '#fde047', '#f97316', '#dc2626', '#7f1d1d'],
  },
  {
    id: 'asap',
    nama: 'Asap',
    loop: true,
    palet: ['#e2e8f0', '#94a3b8', '#64748b', '#334155'],
  },
  {
    id: 'ledakan',
    nama: 'Ledakan',
    loop: false,
    palet: ['#ffffff', '#fef08a', '#fb923c', '#dc2626', '#52525b'],
  },
  {
    id: 'slash',
    nama: 'Tebasan',
    loop: false,
    palet: ['#ffffff', '#bae6fd', '#38bdf8', '#2563eb'],
  },
  {
    id: 'hujan',
    nama: 'Hujan',
    loop: true,
    palet: ['#e0f2fe', '#7dd3fc', '#38bdf8', '#0284c7'],
  },
  {
    id: 'salju',
    nama: 'Salju',
    loop: true,
    palet: ['#ffffff', '#e0f2fe', '#bae6fd'],
  },
  {
    id: 'petir',
    nama: 'Petir',
    loop: false,
    palet: ['#ffffff', '#fef9c3', '#7dd3fc', '#6366f1'],
  },
  {
    id: 'sparkle',
    nama: 'Sparkle',
    loop: true,
    palet: ['#ffffff', '#fef08a', '#f9a8d4', '#a5f3fc'],
  },
]);

function buatDaftarPartikel(jenis, kepadatan, rng) {
  const n = Math.max(4, Math.min(80, Math.round(kepadatan) || 18));
  const list = [];
  for (let i = 0; i < n; i++) {
    list.push({
      id: i,
      u: rng(),
      v: rng(),
      phase: rng(),
      speed: 0.7 + rng() * 0.6,
      angle: rng() * Math.PI * 2,
      spread: (rng() - 0.5) * 2,
      sizeMul: rng() > 0.65 ? 2 : 1,
    });
  }
  return list;
}

/** Render 1 frame VFX partikel prosedural ke buffer Uint32Array baru (tanpa mengubah proyek). */
export function renderPratinjauVfxFrame(w, h, {
  jenis = 'api',
  frameIdx = 0,
  jumlahFrame = 6,
  kepadatan = 20,
  ukuran = 1,
  seed = 42,
  kunciPalet = false,
  paletHex = null,
  glow = false,
} = {}) {
  const W = Math.max(4, Math.round(w) || 32);
  const H = Math.max(4, Math.round(h) || 32);
  const nf = Math.max(2, Math.min(24, Math.round(jumlahFrame) || 6));
  const fi = ((Math.round(frameIdx) % nf) + nf) % nf;
  const t = fi / nf;
  const tEnd = nf > 1 ? fi / (nf - 1) : 0;

  const meta = JENIS_VFX.find(j => j.id === jenis) || JENIS_VFX[0];
  const rampU32 = meta.palet.map(hx => hexKeU32(hx, 255));
  const paletLock = kunciPalet && Array.isArray(paletHex) && paletHex.length
    ? paletHex.map(hx => (typeof hx === 'number' ? hx : hexKeU32(hx, 255)))
    : null;
  const pick = (u) => kuantisasiJikaPerlu(u, paletLock);

  const buf = new Uint32Array(W * H);
  const rng = buatRngVfx(seed);
  const partikel = buatDaftarPartikel(meta.id, kepadatan, rng);
  const cx = (W - 1) * 0.5;
  const cy = (H - 1) * 0.5;
  const sc = Math.max(1, Math.min(3, Math.round(ukuran) || 1));

  if (meta.id === 'api') {
    const baseY = H - Math.max(2, Math.round(H * 0.14));
    for (const p of partikel) {
      const life = (t + p.phase) % 1;
      const lebarBasis = W * (0.28 * (1 - life * 0.65));
      const x = cx + p.spread * lebarBasis + Math.sin((life + p.u) * Math.PI * 2) * (W * 0.08);
      const y = baseY - life * H * 0.72;
      const ci = Math.min(rampU32.length - 1, Math.floor(life * rampU32.length));
      const sz = Math.max(1, Math.round((sc * p.sizeMul) * (1 - life * 0.55)));
      const alpha = life > 0.85 ? Math.round((1 - (life - 0.85) / 0.15) * 200) : 255;
      const baseC = rampU32[ci];
      taruhKotak(buf, W, H, x, y, sz, pick(rgba(getR(baseC), getG(baseC), getB(baseC), alpha)), glow && ci <= 1);
    }
    // Inti lidah api agar siluet selalu kuat
    for (let i = 0; i < Math.max(3, Math.round(W * 0.2)); i++) {
      const ang = (t * Math.PI * 2) + i * 1.4;
      const ix = cx + Math.sin(ang) * Math.max(1, W * 0.08);
      const iy = baseY - 1 - (i % 3);
      taruhKotak(buf, W, H, ix, iy, sc, pick(rampU32[0]), glow);
    }
  } else if (meta.id === 'asap') {
    const baseY = H - Math.max(2, Math.round(H * 0.15));
    for (const p of partikel) {
      const life = (t + p.phase) % 1;
      const drift = Math.sin(life * Math.PI * 2 + p.u * 6) * (W * 0.14);
      const x = cx + p.spread * W * (0.12 + life * 0.28) + drift;
      const y = baseY - life * H * 0.78;
      const ci = Math.min(rampU32.length - 1, Math.floor(life * rampU32.length));
      const sz = Math.max(1, Math.round(sc * (1 + life * 1.6)));
      const alpha = Math.max(55, Math.round((1 - life * 0.78) * 225));
      const baseC = rampU32[ci];
      const rad = Math.max(1, sz);
      for (let dy = -rad + 1; dy < rad; dy++) {
        for (let dx = -rad + 1; dx < rad; dx++) {
          if (dx * dx + dy * dy <= rad * rad) {
            taruhPiksel(buf, W, H, x + dx, y + dy, pick(rgba(getR(baseC), getG(baseC), getB(baseC), alpha)), false);
          }
        }
      }
    }
  } else if (meta.id === 'ledakan') {
    const rMax = Math.min(W, H) * 0.48;
    const rRing = rMax * Math.pow(tEnd, 0.72);
    // Cincin gelombang kejut
    const steps = Math.max(16, Math.round(rRing * 8));
    const ringCi = Math.min(rampU32.length - 1, Math.floor(tEnd * rampU32.length));
    const ringC = rampU32[ringCi];
    const ringA = Math.max(40, Math.round((1 - tEnd * 0.85) * 255));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      taruhPiksel(buf, W, H, cx + Math.cos(a) * rRing, cy + Math.sin(a) * rRing, pick(rgba(getR(ringC), getG(ringC), getB(ringC), ringA)), glow && tEnd < 0.5);
    }
    // Pecahan/bara terbang radial
    for (const p of partikel) {
      const dist = rMax * p.speed * tEnd;
      const x = cx + Math.cos(p.angle) * dist;
      const y = cy + Math.sin(p.angle) * dist + (tEnd * tEnd * H * 0.12);
      const ci = Math.min(rampU32.length - 1, Math.floor((tEnd * 0.9 + p.u * 0.2) * rampU32.length));
      const c = rampU32[ci];
      const a = Math.max(0, Math.round((1 - tEnd * 0.9) * 255));
      if (a > 24) taruhKotak(buf, W, H, x, y, Math.max(1, Math.round(sc * p.sizeMul * (1 - tEnd * 0.5))), pick(rgba(getR(c), getG(c), getB(c), a)), glow && ci <= 1);
    }
    // Flash inti pada frame awal
    if (tEnd < 0.4) {
      const rf = Math.max(1, Math.round(rMax * 0.45 * (1 - tEnd / 0.4)));
      for (let dy = -rf; dy <= rf; dy++) {
        for (let dx = -rf; dx <= rf; dx++) {
          if (dx * dx + dy * dy <= rf * rf) {
            taruhPiksel(buf, W, H, cx + dx, cy + dy, pick(rampU32[0]), glow);
          }
        }
      }
    }
  } else if (meta.id === 'slash') {
    const r = Math.min(W, H) * 0.4;
    const startA = -Math.PI * 0.78 + tEnd * Math.PI * 0.9;
    const spanA = Math.PI * 0.85 * (1 - Math.abs(tEnd - 0.5) * 0.8);
    const tebal = Math.max(1, Math.round(sc * 2.2 * (1 - tEnd * 0.45)));
    const seg = Math.max(24, Math.round(r * 6));
    for (let i = 0; i <= seg; i++) {
      const f = i / seg;
      const ang = startA + f * spanA;
      const ci = f > 0.72 ? 0 : f > 0.45 ? 1 : f > 0.2 ? 2 : 3;
      const c = rampU32[Math.min(rampU32.length - 1, ci)];
      const alpha = Math.max(40, Math.round(f * (1 - tEnd * 0.45) * 255));
      const col = pick(rgba(getR(c), getG(c), getB(c), alpha));
      const wThick = Math.max(1, Math.round(tebal * Math.sin(f * Math.PI)));
      for (let o = 0; o < wThick; o++) {
        const rr = r - o;
        taruhPiksel(buf, W, H, cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, col, glow && ci === 0);
      }
    }
  } else if (meta.id === 'hujan') {
    const len = Math.max(2, Math.round(H * 0.14 * sc));
    for (const p of partikel) {
      const y = ((p.v + t) % 1) * H;
      const x = ((p.u + t * 0.25) % 1) * W;
      const c = rampU32[Math.min(rampU32.length - 1, Math.floor(p.phase * rampU32.length))];
      taruhGaris(buf, W, H, x, y, x - Math.max(1, len * 0.25), y + len, pick(c), glow);
      // Bungkus seam atas-bawah agar seamless loop sempurna
      if (y + len >= H) {
        taruhGaris(buf, W, H, x, y - H, x - Math.max(1, len * 0.25), y - H + len, pick(c), glow);
      }
      if (p.phase > 0.7 && Math.abs(((t + p.u) % 1) - 0.5) < 0.18) {
        taruhPiksel(buf, W, H, x, H - 1, pick(rampU32[0]), false);
        taruhPiksel(buf, W, H, x - 1, H - 2, pick(rampU32[1]), false);
        taruhPiksel(buf, W, H, x + 1, H - 2, pick(rampU32[1]), false);
      }
    }
  } else if (meta.id === 'salju') {
    for (const p of partikel) {
      const y = ((p.v + t) % 1) * H;
      const x = ((p.u + Math.sin((t + p.phase) * Math.PI * 2) * 0.08) + 1) % 1 * W;
      const c = pick(rampU32[p.id % rampU32.length]);
      if (p.sizeMul > 1 && sc >= 1 && Math.min(W, H) >= 16) {
        taruhPiksel(buf, W, H, x, y, c, glow);
        taruhPiksel(buf, W, H, x - 1, y, c, false);
        taruhPiksel(buf, W, H, x + 1, y, c, false);
        taruhPiksel(buf, W, H, x, y - 1, c, false);
        taruhPiksel(buf, W, H, x, y + 1, c, false);
      } else {
        taruhKotak(buf, W, H, x, y, sc, c, glow);
      }
    }
  } else if (meta.id === 'petir') {
    const fRng = buatRngVfx(seed * 97 + fi * 131 + 7);
    const seg = Math.max(5, Math.round(H / 5));
    let px = cx + (fRng() - 0.5) * W * 0.28;
    let py = 0;
    const pts = [[px, py]];
    for (let i = 1; i <= seg; i++) {
      const ny = (i / seg) * (H - 1);
      const nx = Math.max(1, Math.min(W - 2, cx + (fRng() - 0.5) * W * 0.42));
      pts.push([nx, ny]);
      px = nx; py = ny;
    }
    const core = pick(rampU32[0]);
    const halo = pick(rampU32[2]);
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      taruhGaris(buf, W, H, x0 - 1, y0, x1 - 1, y1, halo, false);
      taruhGaris(buf, W, H, x0 + 1, y0, x1 + 1, y1, halo, false);
      taruhGaris(buf, W, H, x0, y0, x1, y1, core, glow);
      if (i > 0 && i < pts.length - 2 && fRng() > 0.55) {
        const bx = x1 + (fRng() > 0.5 ? 1 : -1) * Math.max(3, W * 0.18);
        const by = Math.min(H - 1, y1 + Math.max(3, H * 0.18));
        taruhGaris(buf, W, H, x1, y1, bx, by, pick(rampU32[1]), glow);
      }
    }
  } else {
    // sparkle (bintang berkelip loop seamless)
    for (const p of partikel) {
      const phase = Math.sin(((t + p.phase) % 1) * Math.PI);
      if (phase < 0.15) continue;
      const x = Math.round(p.u * (W - 2) + 1);
      const y = Math.round(p.v * (H - 2) + 1);
      const arm = phase > 0.8 ? Math.max(2, sc + 1) : phase > 0.45 ? Math.max(1, sc) : 0;
      const c = pick(rampU32[p.id % rampU32.length]);
      taruhPiksel(buf, W, H, x, y, pick(rampU32[0]), glow);
      for (let k = 1; k <= arm; k++) {
        taruhPiksel(buf, W, H, x + k, y, c, false);
        taruhPiksel(buf, W, H, x - k, y, c, false);
        taruhPiksel(buf, W, H, x, y + k, c, false);
        taruhPiksel(buf, W, H, x, y - k, c, false);
      }
    }
  }

  if (paletLock) {
    for (let i = 0; i < buf.length; i++) {
      const p = buf[i];
      const a = getA(p);
      if (a > 0) buf[i] = kuantisasiJikaPerlu(p, paletLock);
    }
  }

  return buf;
}

/** Generate VFX partikel prosedural langsung ke layer FX baru pada proyek (bisa di-Undo). */
export function hasilkanVfxPartikel(proyek, opts = {}) {
  if (!proyek) return null;
  const nf = Math.max(2, Math.min(24, Math.round(opts.jumlahFrame) || 6));
  const durasi = Math.max(30, Math.min(1000, Math.round(opts.durasi) || 85));
  const meta = JENIS_VFX.find(j => j.id === opts.jenis) || JENIS_VFX[0];

  while (proyek.frame.length < nf) {
    tambahFrame(proyek, { durasi, salin: true });
  }
  const startIdx = Math.max(0, Math.min(proyek.frame.length - 1, proyek.frameAktif || 0));
  const frameTargets = [];
  for (let i = 0; i < nf; i++) {
    const fIdx = (startIdx + i) % proyek.frame.length;
    frameTargets.push({ fIdx, frame: proyek.frame[fIdx] });
  }

  const namaLayer = `FX ${meta.nama}`;
  const layer = tambahLayer(proyek, namaLayer);
  if (!layer) return null;
  layer.blend = meta.id === 'asap' || meta.id === 'hujan' ? 'normal' : 'add';
  const frameIds = [];
  for (let i = 0; i < frameTargets.length; i++) {
    const { frame } = frameTargets[i];
    const buf = renderPratinjauVfxFrame(proyek.lebar, proyek.tinggi, {
      ...opts,
      jenis: meta.id,
      frameIdx: i,
      jumlahFrame: nf,
    });
    proyek.cels[kunciCel(layer.id, frame.id)] = buf;
    frame.durasi = durasi;
    frameIds.push(frame.id);
  }
  return { layerId: layer.id, namaLayer: layer.nama, frameIds, jumlahFrame: nf, jenis: meta.id };
}

/* ══════════════ P11.2: PALETTE CYCLING ANIMASI 16-BIT ══════════════ */

export const PRESET_CYCLE = Object.freeze([
  { id: 'air', nama: 'Air / Laut', warna: ['#173f5f', '#20639b', '#38a3d1', '#7ad7f0', '#d6f5ff'] },
  { id: 'lava', nama: 'Lava / Magma', warna: ['#5c1216', '#9b1c1c', '#dc2626', '#f97316', '#fde047'] },
  { id: 'neon', nama: 'Cyber Neon', warna: ['#3b0764', '#9333ea', '#ec4899', '#22d3ee', '#a5f3fc'] },
  { id: 'racun', nama: 'Racun / Sihir', warna: ['#14532d', '#16a34a', '#84cc16', '#d9f99d'] },
  { id: 'emas', nama: 'Kilau Emas', warna: ['#78350f', '#d97706', '#facc15', '#fef9c3'] },
]);

/** Ambil warna RGB unik dari buffer yang ada untuk pilihan cepat custom cycle. */
export function ekstrakWarnaAktifUntukCycle(buf, maks = 12) {
  const freq = new Map();
  for (let i = 0; i < buf.length; i++) {
    const p = buf[i];
    if (getA(p) === 0) continue;
    const rgb = p & 0x00ffffff;
    freq.set(rgb, (freq.get(rgb) || 0) + 1);
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, Math.max(2, Math.min(32, maks)))
    .map(([rgb]) => u32KeHex((0xff000000 | rgb) >>> 0, false));
}

export function hitungTotalLangkahCycle(panjang, mode = 'forward') {
  const n = Math.max(0, Math.floor(panjang) || 0);
  if (n < 2) return 1;
  return mode === 'pingpong' && n > 2 ? (n - 1) * 2 : n;
}

function geserIndeksCycle(step, n, mode = 'forward') {
  if (n < 2) return 0;
  if (mode === 'reverse') return ((n - (step % n)) + n) % n;
  if (mode === 'pingpong' && n > 2) {
    const period = (n - 1) * 2;
    const m = ((step % period) + period) % period;
    return m < n ? m : period - m;
  }
  return ((step % n) + n) % n;
}

/** Rotasi rentang warna (exact RGB match, preserving pixel alpha) pada buffer. */
export function terapkanCycleKeBuffer(buf, warnaList, step = 0, { mode = 'forward', inplace = false } = {}) {
  const listU32 = (Array.isArray(warnaList) ? warnaList : [])
    .map(c => (typeof c === 'number' ? (c & 0x00ffffff) : (hexKeU32(c, 255) & 0x00ffffff)));
  const unik = [];
  for (const rgb of listU32) if (!unik.includes(rgb)) unik.push(rgb);
  const out = inplace ? buf : buf.slice();
  if (unik.length < 2) return out;
  const shift = geserIndeksCycle(step, unik.length, mode);
  if (shift === 0) return out;
  const remap = new Map();
  for (let i = 0; i < unik.length; i++) {
    remap.set(unik[i], unik[(i + shift) % unik.length]);
  }
  for (let i = 0; i < out.length; i++) {
    const p = out[i];
    const a = getA(p);
    if (a === 0) continue;
    const pengganti = remap.get(p & 0x00ffffff);
    if (pengganti !== undefined) {
      out[i] = ((a << 24) | pengganti) >>> 0;
    }
  }
  return out;
}

/** Bake Palette Cycling menjadi deretan frame timeline nyata (siap ekspor GIF/APNG/Spritesheet). */
export function bakePaletteCycle(proyek, warnaList, { mode = 'forward', durasi = 110 } = {}) {
  if (!proyek) return [];
  const bersih = (Array.isArray(warnaList) ? warnaList : []).filter(Boolean);
  const total = hitungTotalLangkahCycle(bersih.length, mode);
  if (total < 2) return [];
  const dur = Math.max(30, Math.min(1000, Math.round(durasi) || 110));
  const asalIdx = Math.max(0, Math.min(proyek.frame.length - 1, proyek.frameAktif || 0));
  const asalFrame = proyek.frame[asalIdx];
  asalFrame.durasi = dur;

  const salinanLayerAsal = new Map();
  for (const l of proyek.layer) {
    if (l.jenis !== 'pixel') continue;
    const src = proyek.cels[resolveKunciCel(proyek, l.id, asalFrame.id)];
    if (src) salinanLayerAsal.set(l.id, src.slice());
  }

  const hasilIdx = [asalIdx];
  for (let step = 1; step < total; step++) {
    tambahFrame(proyek, { durasi: dur, salin: false });
    const baruIdx = proyek.frameAktif;
    const frameBaru = proyek.frame[baruIdx];
    for (let li = 0; li < proyek.layer.length; li++) {
      const l = proyek.layer[li];
      if (l.jenis !== 'pixel') continue;
      lepasTautanCel(proyek, li, baruIdx);
      const src = salinanLayerAsal.get(l.id);
      if (!src) continue;
      proyek.cels[kunciCel(l.id, frameBaru.id)] = terapkanCycleKeBuffer(src, bersih, step, { mode, inplace: false });
    }
    hasilIdx.push(baruIdx);
  }
  proyek.frameAktif = asalIdx;
  return hasilIdx;
}

/* ══════════════ P11.3: TIME-LAPSE SPEEDPAINT RECORDER ══════════════ */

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
    const b = Buffer.from(b64, 'base64');
    bytes = new Uint8Array(b.buffer, b.byteOffset, b.byteLength).slice();
  }
  if (bytes.byteLength % 4 !== 0) return null;
  return new Uint32Array(bytes.buffer.slice(0));
}

function bacaLokal(key, fallback) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}

function tulisLokal(key, val) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, JSON.stringify(val));
    return true;
  } catch { return false; }
}

/** Perekam Time-Lapse berbasis sparse pixel diff (hemat RAM & dapat dipersist ke localStorage). */
export function buatTimelapseRecorder({ proyekId = '', maksLangkah = 120, persisten = true } = {}) {
  let w = 0;
  let h = 0;
  let base = null;      // Uint32Array keadaan awal (step 0)
  let last = null;      // Uint32Array keadaan terakhir (agar diff O(N) & cek perubahan cepat)
  let deltas = [];      // Array<{ ts, pairs: number[] }> -> pairs = [idx, u32, idx, u32, ...]
  let idAktif = proyekId;
  const maxSteps = Math.max(8, Math.min(400, Math.round(maksLangkah) || 120));

  function serialisasi() {
    if (!base || !w || !h) return null;
    return {
      v: 1,
      w,
      h,
      baseB64: u32KeB64(base),
      deltas: deltas.map(d => ({ ts: d.ts, p: d.pairs })),
    };
  }

  function simpan() {
    if (!persisten || !idAktif) return false;
    const obj = serialisasi();
    if (!obj) {
      try { if (typeof localStorage !== 'undefined') localStorage.removeItem(KEY_TL_PREFIX + idAktif); } catch {}
      return true;
    }
    return tulisLokal(KEY_TL_PREFIX + idAktif, obj);
  }

  function muat(proyekIdBaru) {
    idAktif = proyekIdBaru || '';
    w = 0; h = 0; base = null; last = null; deltas = [];
    if (!persisten || !idAktif) return false;
    const raw = bacaLokal(KEY_TL_PREFIX + idAktif, null);
    if (!raw || !raw.baseB64 || !raw.w || !raw.h) return false;
    const arr = b64KeU32(raw.baseB64);
    if (!arr || arr.length !== raw.w * raw.h) return false;
    w = raw.w; h = raw.h;
    base = arr;
    deltas = Array.isArray(raw.deltas)
      ? raw.deltas.filter(d => d && Array.isArray(d.p)).map(d => ({ ts: Number(d.ts) || 0, pairs: d.p }))
      : [];
    last = bangunFrame(deltas.length);
    return true;
  }

  function bangunFrame(stepIdx = 0) {
    if (!base) return null;
    const out = base.slice();
    const lim = Math.max(0, Math.min(deltas.length, Math.floor(stepIdx) || 0));
    for (let s = 0; s < lim; s++) {
      const p = deltas[s].pairs;
      for (let i = 0; i < p.length; i += 2) {
        const idx = p[i];
        if (idx >= 0 && idx < out.length) out[idx] = p[i + 1] >>> 0;
      }
    }
    return out;
  }

  function rekam(buf, lebar, tinggi) {
    if (!(buf instanceof Uint32Array) || !lebar || !tinggi) return false;
    if (!base || w !== lebar || h !== tinggi) {
      w = lebar;
      h = tinggi;
      base = buf.slice();
      last = buf.slice();
      deltas = [];
      simpan();
      return true;
    }
    const pairs = [];
    for (let i = 0; i < buf.length; i++) {
      if (buf[i] !== last[i]) pairs.push(i, buf[i] >>> 0);
    }
    if (!pairs.length) return false;
    // Batasi ukuran 1 delta agar localStorage tetap ramping pada proyek 512x512
    deltas.push({ ts: Date.now(), pairs });
    for (let i = 0; i < pairs.length; i += 2) last[pairs[i]] = pairs[i + 1];
    while (deltas.length > maxSteps) {
      const oldest = deltas.shift();
      for (let i = 0; i < oldest.pairs.length; i += 2) {
        const idx = oldest.pairs[i];
        if (idx >= 0 && idx < base.length) base[idx] = oldest.pairs[i + 1] >>> 0;
      }
    }
    simpan();
    return true;
  }

  function hapus() {
    w = 0; h = 0; base = null; last = null; deltas = [];
    simpan();
  }

  if (proyekId && persisten) muat(proyekId);

  return {
    getInfo: () => ({
      proyekId: idAktif,
      w,
      h,
      jumlahLangkah: base ? deltas.length + 1 : 0,
      jumlahDelta: deltas.length,
      estimasiByte: base
        ? base.byteLength + deltas.reduce((s, d) => s + d.pairs.length * 4, 0)
        : 0,
    }),
    muat,
    rekam,
    rekamProyek: proyek => (proyek ? rekam(komposisiFrame(proyek, proyek.frameAktif || 0), proyek.lebar, proyek.tinggi) : false),
    bangunFrame,
    hapus,
    eksporJson: () => JSON.stringify(serialisasi()),
    semuaFrame: (maksFrame = 60) => {
      if (!base) return { w: 0, h: 0, frames: [] };
      const total = deltas.length + 1;
      const indices = [];
      if (total <= maksFrame) {
        for (let i = 0; i < total; i++) indices.push(i);
      } else {
        for (let i = 0; i < maksFrame; i++) {
          indices.push(Math.round((i / (maksFrame - 1)) * (total - 1)));
        }
      }
      return { w, h, frames: indices.map(idx => bangunFrame(idx)) };
    },
  };
}

/** Ekspor rekaman Time-Lapse menjadi Animated GIF89a (100% offline, memakai encodeGifAnimasi). */
export function encodeTimelapseGif(recorder, {
  skala = 2,
  durasiMs = 110,
  jedaAkhirMs = 850,
  latarHex = '#0f172a',
  maksFrame = 60,
} = {}) {
  if (!recorder) return null;
  const { w, h, frames } = recorder.semuaFrame(maksFrame);
  if (!w || !h || !frames.length) return null;
  const layerId = 'L_TL';
  const frameDefs = frames.map((_, i) => ({
    id: `F${i}`,
    durasi: i === frames.length - 1 ? jedaAkhirMs : durasiMs,
  }));
  const cels = {};
  for (let i = 0; i < frames.length; i++) {
    cels[kunciCel(layerId, frameDefs[i].id)] = frames[i];
  }
  const pseudoProyek = {
    lebar: w,
    tinggi: h,
    layer: [{ id: layerId, nama: 'Time-Lapse', tampil: true, opasitas: 1, blend: 'normal', jenis: 'pixel' }],
    frame: frameDefs,
    tags: [],
    celLinks: {},
    cels,
  };
  return encodeGifAnimasi(pseudoProyek, { skala, latarHex });
}
