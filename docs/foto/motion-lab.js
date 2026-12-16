/* Studio Foto Hara — Fase 8: Motion & 3D Depth Lab (100% Offline JS).
   - F8.1: 3D Depth Parallax Photo (orbit, ayun, napas, dolly vertigo, focus-rack)
   - F8.2: Cinemagraph & Atmosfer Hidup (hujan, salju, kunang, bokeh, asap — loop seamless + masking belakang subjek)
   - F8.3: Ken Burns Slideshow Maker (2–8 foto, transisi crossfade/geser/zoom)
   - Ekspor GIF89a Foto (Median-Cut 256 warna + Bayer 4x4 dithering + LZW + NETSCAPE2.0 loop)
   - Ekspor WebM Video (MediaRecorder canvas.captureStream bila didukung peramban) */

import { deteksiDepthLokal } from './ai-kreatif.js?v=20261216013918';
import {
  dekodeMaskerKompak, skalaMaskerBilinear, ambilBobotMaskerSubjek,
} from './ai-subjek.js?v=20261216013918';

const TAU = Math.PI * 2;
const jepit = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));

/* ════════════════════════════════════════════════════════════════
   KONSTANTA MODE & PRESET
   ════════════════════════════════════════════════════════════════ */

export const MODE_PARALLAX = Object.freeze([
  { id: 'orbit',      label: 'Orbit 3D' },
  { id: 'ayun',       label: 'Ayun Kiri-Kanan' },
  { id: 'napas',      label: 'Napas Vertikal' },
  { id: 'dolly',      label: 'Dolly Zoom' },
  { id: 'focus-rack', label: 'Focus Rack' },
]);

export const ATMOSFER_PRESET = Object.freeze([
  { id: 'tanpa',  label: 'Tanpa' },
  { id: 'hujan',  label: 'Hujan' },
  { id: 'salju',  label: 'Salju' },
  { id: 'kunang', label: 'Kunang-Kunang' },
  { id: 'bokeh',  label: 'Bokeh Cahaya' },
  { id: 'asap',   label: 'Kabut & Asap' },
]);

export const TRANSISI_SLIDE = Object.freeze([
  { id: 'crossfade', label: 'Crossfade' },
  { id: 'geser',     label: 'Geser' },
  { id: 'zoom',      label: 'Zoom Halus' },
]);

export const BAYER4 = Object.freeze([
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
]);

function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function posMod1(v) {
  const m = v % 1;
  return m < 0 ? m + 1 : m;
}

/* ════════════════════════════════════════════════════════════════
   F8.1: 3D DEPTH PARALLAX ENGINE
   ════════════════════════════════════════════════════════════════ */

/**
 * Ambil Float32Array depth ternormalisasi (0 = jauh, 1 = dekat) ukuran w × h.
 * Memakai `aiDepthMask` yang sudah tersimpan bila ada, atau otomatis membuat peta depth lokal 0 MB.
 */
export function siapkanPetaDepth01(sumber, w, h, aiDepthMask = '', aiSubjekMask = '') {
  const rw = Math.max(1, Math.round(w) || 1);
  const rh = Math.max(1, Math.round(h) || 1);
  let maskStr = aiDepthMask || '';
  if (!maskStr && sumber) {
    try {
      const lokal = deteksiDepthLokal(sumber, aiSubjekMask || '');
      maskStr = lokal?.maskKompak || '';
    } catch { maskStr = ''; }
  }
  const out = new Float32Array(rw * rh);
  const m = maskStr ? dekodeMaskerKompak(maskStr) : null;
  if (m && m.data && m.w > 0 && m.h > 0) {
    const scaled = skalaMaskerBilinear(m.data, m.w, m.h, rw, rh);
    for (let i = 0; i < rw * rh; i++) out[i] = scaled[i] / 255;
    return out;
  }
  /* Fallback perspektif vertikal halus jika tidak ada kanvas sumber */
  for (let y = 0; y < rh; y++) {
    const ny = y / Math.max(1, rh - 1);
    const val = jepit(0.12 + ny * 0.78, 0, 1);
    const row = y * rw;
    for (let x = 0; x < rw; x++) out[row + x] = val;
  }
  return out;
}

/**
 * Hitung parameter vektor kamera 3D periodik untuk fase01 ∈ [0, 1).
 * Nilai pada fase01 = 0 dan fase01 = 1 identik secara eksak (seamless loop).
 */
export function hitungKameraParallax(mode, fase01, kuat = 55) {
  const t = posMod1(fase01) * TAU;
  const k = jepit(kuat, 0, 100) / 100;
  let ox = 0, oy = 0, dolly = 0, focusPlane = 0.72;
  if (mode === 'ayun') {
    ox = Math.sin(t) * k;
    oy = Math.sin(t * 2) * k * 0.08;
  } else if (mode === 'napas') {
    ox = Math.sin(t) * k * 0.16;
    oy = Math.sin(t) * k * 0.88;
  } else if (mode === 'dolly') {
    dolly = Math.sin(t) * k * 0.11;
    ox = Math.sin(t) * k * 0.14;
  } else if (mode === 'focus-rack') {
    ox = Math.sin(t) * k * 0.55;
    oy = (Math.cos(t) - 1) * k * 0.12;
    focusPlane = 0.5 + 0.38 * Math.sin(t);
  } else {
    /* default: orbit */
    ox = Math.sin(t) * k * 0.92;
    oy = Math.cos(t) * k * 0.42;
    dolly = Math.sin(t) * k * 0.025;
  }
  return { ox, oy, dolly, focusPlane, zoomMargin: 0.025 + k * 0.095 };
}

/**
 * Sampel piksel bilinear dari buffer RGBA sumber (clamped edge).
 */
function sampelBilinear(src, w, h, fx, fy, outIdx, dst) {
  const x = jepit(fx, 0, w - 1);
  const y = jepit(fy, 0, h - 1);
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const tx = x - x0;
  const ty = y - y0;
  const w00 = (1 - tx) * (1 - ty);
  const w10 = tx * (1 - ty);
  const w01 = (1 - tx) * ty;
  const w11 = tx * ty;
  const i00 = (y0 * w + x0) * 4;
  const i10 = (y0 * w + x1) * 4;
  const i01 = (y1 * w + x0) * 4;
  const i11 = (y1 * w + x1) * 4;
  dst[outIdx]     = Math.round(src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11);
  dst[outIdx + 1] = Math.round(src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11);
  dst[outIdx + 2] = Math.round(src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11);
  dst[outIdx + 3] = Math.round(src[i00 + 3] * w00 + src[i10 + 3] * w10 + src[i01 + 3] * w01 + src[i11 + 3] * w11);
}

/**
 * Render satu frame 3D Depth Parallax secara murni dari buffer RGBA sumber + peta depth.
 * Menggunakan 2-step iterative inverse depth warp agar tepi subjek depan tidak sobek.
 */
export function prosesParallax3dRgba(srcRgba, depth01, w, h, opsi = {}) {
  const {
    mode = 'orbit',
    fase01 = 0,
    kuat = 55,
    kabutKuat = 0,
    rackBlur = false,
  } = opsi;
  const out = new Uint8ClampedArray(w * h * 4);
  if (!w || !h) return out;

  const cam = hitungKameraParallax(mode, fase01, kuat);
  const invScaleBase = 1 / (1 + cam.zoomMargin);
  const dispPxX = cam.ox * w * 0.048;
  const dispPxY = cam.oy * h * 0.042;
  const cx = (w - 1) * 0.5;
  const cy = (h - 1) * 0.5;
  const kabut = jepit(kabutKuat, 0, 100) / 100;
  const pakaiRack = Boolean(rackBlur || mode === 'focus-rack');

  const ambilDepth = (px, py) => {
    const ix = Math.round(jepit(px, 0, w - 1));
    const iy = Math.round(jepit(py, 0, h - 1));
    return depth01 ? depth01[iy * w + ix] : 0.5;
  };

  for (let y = 0; y < h; y++) {
    const ry = (y - cy) * invScaleBase;
    for (let x = 0; x < w; x++) {
      const rx = (x - cx) * invScaleBase;
      const p = y * w + x;
      let d = depth01 ? depth01[p] : 0.5;

      /* Iterative refinement 2-langkah untuk parallax halus tanpa tearing */
      let sx = cx + rx;
      let sy = cy + ry;
      for (let it = 0; it < 2; it++) {
        const relD = d - 0.5;
        const zoomFaktor = 1 - cam.dolly * relD * 1.65;
        sx = cx + rx * zoomFaktor - dispPxX * relD;
        sy = cy + ry * zoomFaktor - dispPxY * relD;
        if (it === 0 && depth01) d = (d + ambilDepth(sx, sy)) * 0.5;
      }

      const o = p * 4;
      sampelBilinear(srcRgba, w, h, sx, sy, o, out);

      /* Fokus Rack halus (5-tap cross blur berbasis jarak bidang fokus) */
      if (pakaiRack) {
        const df = Math.abs(d - cam.focusPlane);
        if (df > 0.18) {
          const rad = Math.min(3.5, (df - 0.18) * 5.2);
          const tmp = [0, 0, 0, 0];
          const taps = [[-rad, 0], [rad, 0], [0, -rad], [0, rad]];
          let sr = out[o], sg = out[o + 1], sb = out[o + 2];
          for (const [tx, ty] of taps) {
            sampelBilinear(srcRgba, w, h, sx + tx, sy + ty, 0, tmp);
            sr += tmp[0]; sg += tmp[1]; sb += tmp[2];
          }
          out[o]     = Math.round(sr / 5);
          out[o + 1] = Math.round(sg / 5);
          out[o + 2] = Math.round(sb / 5);
        }
      }

      /* Atmosfer kabut halus pada area latar jauh */
      if (kabut > 0 && d < 0.58) {
        const f = Math.pow((0.58 - d) / 0.58, 1.35) * kabut * 0.42;
        out[o]     = Math.round(out[o]     + (218 - out[o]) * f);
        out[o + 1] = Math.round(out[o + 1] + (228 - out[o + 1]) * f);
        out[o + 2] = Math.round(out[o + 2] + (246 - out[o + 2]) * f);
      }
    }
  }
  return out;
}

/* ════════════════════════════════════════════════════════════════
   F8.2: CINEMAGRAPH & ATMOSFER HIDUP (SEEDED SEAMLESS LOOP)
   ════════════════════════════════════════════════════════════════ */

/**
 * Bangun daftar partikel deterministik agar loop t=0 dan t=1 selalu menyambung eksak.
 */
export function buatPartikelAtmosfer(preset = 'tanpa', { jumlah = 48, seed = 2026 } = {}) {
  if (!preset || preset === 'tanpa') return [];
  const n = Math.max(1, Math.min(220, Math.round(jumlah) || 48));
  const rnd = mulberry32(seed + preset.charCodeAt(0) * 97);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push({
      x0: rnd(),
      y0: rnd(),
      ukuran: 0.45 + rnd() * 1.15,
      alpha: 0.25 + rnd() * 0.72,
      fasa: rnd(),
      putaran: preset === 'hujan' ? (2 + Math.floor(rnd() * 3)) : (1 + Math.floor(rnd() * 2)),
      harmonik: 1 + Math.floor(rnd() * 2),
      sudut: (rnd() - 0.5) * 0.35,
      warnaShift: rnd(),
    });
  }
  return out;
}

function campurAddAtauNormal(rgba, w, h, x, y, r, g, b, alpha, additive, alphaSubjek) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= w || iy < 0 || iy >= h) return;
  const p = iy * w + ix;
  const maskF = alphaSubjek ? (1 - jepit(alphaSubjek[p], 0, 1)) : 1;
  const a = jepit(alpha * maskF, 0, 1);
  if (a <= 0.004) return;
  const o = p * 4;
  if (additive) {
    rgba[o]     = Math.min(255, Math.round(rgba[o]     + r * a));
    rgba[o + 1] = Math.min(255, Math.round(rgba[o + 1] + g * a));
    rgba[o + 2] = Math.min(255, Math.round(rgba[o + 2] + b * a));
  } else {
    rgba[o]     = Math.round(rgba[o]     * (1 - a) + r * a);
    rgba[o + 1] = Math.round(rgba[o + 1] * (1 - a) + g * a);
    rgba[o + 2] = Math.round(rgba[o + 2] * (1 - a) + b * a);
  }
}

function gambarLingkaranLembut(rgba, w, h, cx, cy, radius, r, g, b, alpha, additive, alphaSubjek, ring = false) {
  const rad = Math.max(0.8, radius);
  const x0 = Math.max(0, Math.floor(cx - rad - 1));
  const x1 = Math.min(w - 1, Math.ceil(cx + rad + 1));
  const y0 = Math.max(0, Math.floor(cy - rad - 1));
  const y1 = Math.min(h - 1, Math.ceil(cy + rad + 1));
  const invR = 1 / rad;
  for (let y = y0; y <= y1; y++) {
    const dy = y - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dist = Math.sqrt(dx * dx + dy * dy) * invR;
      if (dist > 1) continue;
      let falloff = ring
        ? (dist > 0.72 ? (1 - (dist - 0.72) / 0.28) * 0.95 : 0.35 + dist * 0.2)
        : (1 - dist) * (1 - dist);
      campurAddAtauNormal(rgba, w, h, x, y, r, g, b, alpha * falloff, additive, alphaSubjek);
    }
  }
}

function gambarGarisLembut(rgba, w, h, x0, y0, x1, y1, r, g, b, alpha, additive, alphaSubjek) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const langkah = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  for (let i = 0; i <= langkah; i++) {
    const t = i / langkah;
    const fx = x0 + dx * t;
    const fy = y0 + dy * t;
    const taper = 1 - Math.abs(t - 0.5) * 1.45;
    campurAddAtauNormal(rgba, w, h, fx, fy, r, g, b, alpha * Math.max(0.25, taper), additive, alphaSubjek);
  }
}

/**
 * Terapkan partikel atmosfer seamless loop ke buffer RGBA (in-place clone aman).
 * `alphaSubjek` adalah Float32Array (0..1) bila ingin partikel melintas di belakang subjek AI.
 */
export function terapkanAtmosferRgba(srcRgba, w, h, opsi = {}, alphaSubjek = null) {
  const {
    preset = 'tanpa',
    fase01 = 0,
    intensitas = 65,
    kepadatan = 55,
    seed = 2026,
    partikel: partikelKustom = null,
    diBelakangSubjek = false,
  } = opsi;
  const out = new Uint8ClampedArray(srcRgba);
  if (!preset || preset === 'tanpa' || intensitas <= 0 || !w || !h) return out;

  const t = posMod1(fase01);
  const kuat = jepit(intensitas, 0, 100) / 100;
  const baseJumlah = preset === 'asap' ? 14 : (preset === 'bokeh' ? 22 : (preset === 'kunang' ? 28 : 68));
  const jumlah = Math.max(6, Math.round(baseJumlah * (0.45 + (jepit(kepadatan, 0, 100) / 100) * 1.35)));
  const daftar = Array.isArray(partikelKustom) && partikelKustom.length
    ? partikelKustom
    : buatPartikelAtmosfer(preset, { jumlah, seed });
  const maskAktif = diBelakangSubjek && alphaSubjek && alphaSubjek.length === w * h ? alphaSubjek : null;
  const skMin = Math.min(w, h);

  for (const p of daftar) {
    if (preset === 'hujan') {
      const py = posMod1(p.y0 + t * p.putaran) * (h + 24) - 12;
      const px = posMod1(p.x0 + t + p.fasa) * (w + 18) - 9;
      const len = skMin * (0.045 + p.ukuran * 0.04);
      const slant = len * 0.22;
      gambarGarisLembut(out, w, h, px, py, px + slant, py + len, 214, 232, 255, p.alpha * kuat * 0.62, true, maskAktif);
    } else if (preset === 'salju') {
      const py = posMod1(p.y0 + t * p.putaran) * (h + 12) - 6;
      const px = posMod1(p.x0 + Math.sin((t * p.harmonik + p.fasa) * TAU) * 0.045) * w;
      const rad = Math.max(1.2, skMin * 0.0045 * (0.7 + p.ukuran * 0.9));
      gambarLingkaranLembut(out, w, h, px, py, rad, 244, 249, 255, p.alpha * kuat * 0.85, false, maskAktif, false);
    } else if (preset === 'kunang') {
      const px = posMod1(p.x0 + Math.sin((t * p.harmonik + p.fasa) * TAU) * 0.065) * w;
      const py = posMod1(p.y0 + Math.cos((t * p.harmonik + p.fasa * 1.7) * TAU) * 0.055) * h;
      const pulse = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin((t * p.putaran + p.fasa) * TAU), 2);
      const rad = Math.max(2, skMin * (0.008 + p.ukuran * 0.011));
      const r = 255, g = Math.round(200 + p.warnaShift * 42), b = Math.round(92 + p.warnaShift * 48);
      gambarLingkaranLembut(out, w, h, px, py, rad * 1.8, r, g, b, p.alpha * kuat * pulse * 0.48, true, maskAktif, false);
      gambarLingkaranLembut(out, w, h, px, py, rad * 0.65, 255, 250, 214, p.alpha * kuat * pulse * 0.95, true, maskAktif, false);
    } else if (preset === 'bokeh') {
      const px = posMod1(p.x0 + Math.sin((t + p.fasa) * TAU) * 0.04) * w;
      const py = posMod1(p.y0 + Math.cos((t + p.fasa) * TAU) * 0.03) * h;
      const pulse = 0.55 + 0.45 * Math.sin((t * p.putaran + p.fasa) * TAU);
      const rad = Math.max(6, skMin * (0.035 + p.ukuran * 0.055));
      const pal = p.warnaShift < 0.34 ? [255, 218, 152] : (p.warnaShift < 0.68 ? [168, 216, 255] : [255, 186, 224]);
      gambarLingkaranLembut(out, w, h, px, py, rad, pal[0], pal[1], pal[2], p.alpha * kuat * pulse * 0.28, true, maskAktif, true);
    } else if (preset === 'asap') {
      const px = posMod1(p.x0 + t * 1) * (w + 80) - 40;
      const py = h * (0.58 + p.y0 * 0.40) + Math.sin((t + p.fasa) * TAU) * h * 0.025;
      const rad = Math.max(18, skMin * (0.14 + p.ukuran * 0.14));
      gambarLingkaranLembut(out, w, h, px, py, rad, 224, 232, 244, p.alpha * kuat * 0.22, false, maskAktif, false);
    }
  }
  return out;
}

/**
 * Ambil Float32Array bobot subjek (1 = subjek, 0 = latar) bila `aiSubjekMask` tersedia.
 */
export function siapkanMaskSubjek01(w, h, aiSubjekMask = '') {
  if (!aiSubjekMask) return null;
  try {
    return ambilBobotMaskerSubjek(w, h, aiSubjekMask, false, false);
  } catch { return null; }
}

/* ════════════════════════════════════════════════════════════════
   F8.3: KEN BURNS SLIDESHOW MAKER
   ════════════════════════════════════════════════════════════════ */

/**
 * Hitung transformasi kamera Ken Burns halus per slide untuk localT ∈ [0, 1].
 */
export function hitungTransformKenBurns(idxSlide, localT01, aktif = true) {
  if (!aktif) return { skala: 1, tx: 0, ty: 0 };
  const t = jepit(localT01, 0, 1);
  /* Smooth ease-in-out */
  const e = t * t * (3 - 2 * t);
  const pola = Math.abs(Math.round(idxSlide)) % 5;
  if (pola === 0) return { skala: 1.04 + e * 0.12, tx: -0.02 + e * 0.04, ty: 0 };
  if (pola === 1) return { skala: 1.16 - e * 0.12, tx: 0.02 - e * 0.04, ty: -0.01 };
  if (pola === 2) return { skala: 1.10, tx: -0.045 + e * 0.09, ty: 0 };
  if (pola === 3) return { skala: 1.10, tx: 0.045 - e * 0.09, ty: 0.01 };
  return { skala: 1.06 + e * 0.10, tx: 0, ty: 0.03 - e * 0.06 };
}

function gambarCoverKenBurns(ctx, img, w, h, tf, alpha = 1, ekstraGeserX = 0) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const rasio = Math.max(w / iw, h / ih);
  const dw = iw * rasio * tf.skala;
  const dh = ih * rasio * tf.skala;
  const dx = (w - dw) * 0.5 + tf.tx * w + ekstraGeserX;
  const dy = (h - dh) * 0.5 + tf.ty * h;
  ctx.save();
  ctx.globalAlpha = jepit(alpha, 0, 1);
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

/**
 * Render satu frame slideshow Ken Burns ke Canvas 2D.
 * `slides`: array `{ img, judul? }`.
 */
export function renderFrameSlideshow(ctx, slides, w, h, globalT01, opsi = {}) {
  const {
    transisi = 'crossfade',
    kenBurns = true,
    rasioTransisi = 0.22,
  } = opsi;
  if (!ctx || !Array.isArray(slides) || !slides.length) return;
  const n = slides.length;
  ctx.fillStyle = '#07090f';
  ctx.fillRect(0, 0, w, h);

  if (n === 1) {
    const tf = hitungTransformKenBurns(0, posMod1(globalT01), kenBurns);
    gambarCoverKenBurns(ctx, slides[0].img, w, h, tf, 1, 0);
    return;
  }

  const pos = posMod1(globalT01) * n;
  const idx = Math.floor(pos) % n;
  const nextIdx = (idx + 1) % n;
  const localT = pos - Math.floor(pos);
  const batasTrans = 1 - jepit(rasioTransisi, 0.08, 0.45);
  const tfA = hitungTransformKenBurns(idx, localT, kenBurns);

  if (localT >= batasTrans) {
    const trP = (localT - batasTrans) / Math.max(0.001, 1 - batasTrans);
    const e = trP * trP * (3 - 2 * trP);
    const tfB = hitungTransformKenBurns(nextIdx, e * 0.15, kenBurns);
    if (transisi === 'geser') {
      gambarCoverKenBurns(ctx, slides[idx].img, w, h, tfA, 1, -e * w);
      gambarCoverKenBurns(ctx, slides[nextIdx].img, w, h, tfB, 1, (1 - e) * w);
    } else if (transisi === 'zoom') {
      gambarCoverKenBurns(ctx, slides[idx].img, w, h, { ...tfA, skala: tfA.skala * (1 + e * 0.25) }, 1 - e, 0);
      gambarCoverKenBurns(ctx, slides[nextIdx].img, w, h, { ...tfB, skala: tfB.skala * (0.88 + e * 0.12) }, e, 0);
    } else {
      gambarCoverKenBurns(ctx, slides[idx].img, w, h, tfA, 1 - e * 0.35, 0);
      gambarCoverKenBurns(ctx, slides[nextIdx].img, w, h, tfB, e, 0);
    }
  } else {
    gambarCoverKenBurns(ctx, slides[idx].img, w, h, tfA, 1, 0);
  }

  /* Caption pil halus opsional */
  const aktifSlide = localT >= 0.9 ? slides[nextIdx] : slides[idx];
  const teks = String(aktifSlide?.judul || '').trim();
  if (teks && typeof ctx.fillText === 'function') {
    const fs = Math.max(11, Math.round(Math.min(w, h) * 0.048));
    ctx.save();
    ctx.font = `600 ${fs}px system-ui, -apple-system, sans-serif`;
    const mw = ctx.measureText ? ctx.measureText(teks).width : teks.length * fs * 0.56;
    const pw = Math.min(w - 24, mw + fs * 1.4);
    const ph = fs * 1.75;
    const px = (w - pw) * 0.5;
    const py = h - ph - Math.max(10, h * 0.045);
    ctx.fillStyle = 'rgba(7, 10, 18, 0.58)';
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, ph * 0.5);
      ctx.fill();
    } else {
      ctx.fillRect(px, py, pw, ph);
    }
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(teks.slice(0, 40), w * 0.5, py + ph * 0.5);
    ctx.restore();
  }
}

/* ════════════════════════════════════════════════════════════════
   ENCODER GIF89A FOTO (MEDIAN-CUT 256 WARNA + BAYER 4×4 + LZW)
   ════════════════════════════════════════════════════════════════ */

/**
 * Bangun palet adaptif hingga 256 warna via Median-Cut dari sampel seluruh frame RGBA.
 */
export function bangunPaletMedianCut(framesRgba, maksWarna = 256) {
  const target = Math.max(4, Math.min(256, Math.round(maksWarna) || 256));
  const sampel = [];
  let totalPix = 0;
  for (const fr of framesRgba) totalPix += Math.floor(fr.length / 4);
  const stride = Math.max(1, Math.floor(totalPix / 9000));

  for (const fr of framesRgba) {
    const np = Math.floor(fr.length / 4);
    for (let i = 0; i < np; i += stride) {
      const o = i * 4;
      sampel.push([fr[o], fr[o + 1], fr[o + 2]]);
    }
  }
  if (!sampel.length) sampel.push([0, 0, 0], [255, 255, 255]);

  const kotak = [sampel];
  while (kotak.length < target) {
    /* Cari kotak dengan rentang kanal RGB terbesar */
    let bestIdx = -1;
    let bestRange = 0;
    let bestCh = 0;
    for (let i = 0; i < kotak.length; i++) {
      const b = kotak[i];
      if (b.length < 2) continue;
      let rMin = 255, rMax = 0, gMin = 255, gMax = 0, bMin = 255, bMax = 0;
      for (const p of b) {
        if (p[0] < rMin) rMin = p[0]; if (p[0] > rMax) rMax = p[0];
        if (p[1] < gMin) gMin = p[1]; if (p[1] > gMax) gMax = p[1];
        if (p[2] < bMin) bMin = p[2]; if (p[2] > bMax) bMax = p[2];
      }
      const dr = rMax - rMin, dg = gMax - gMin, db = bMax - bMin;
      const mx = Math.max(dr, dg, db);
      if (mx > bestRange) {
        bestRange = mx;
        bestIdx = i;
        bestCh = dr === mx ? 0 : (dg === mx ? 1 : 2);
      }
    }
    if (bestIdx < 0 || bestRange <= 1) break;
    const pilih = kotak.splice(bestIdx, 1)[0];
    pilih.sort((a, b) => a[bestCh] - b[bestCh]);
    const mid = pilih.length >> 1;
    kotak.push(pilih.slice(0, mid), pilih.slice(mid));
  }

  /* Hitung rata-rata warna tiap kotak */
  const warna = kotak.map(b => {
    let sr = 0, sg = 0, sb = 0;
    for (const p of b) { sr += p[0]; sg += p[1]; sb += p[2]; }
    const n = Math.max(1, b.length);
    return [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)];
  });

  let bitSize = 2;
  while ((1 << bitSize) < warna.length && bitSize < 8) bitSize++;
  const ukuranTabel = 1 << bitSize;
  const palette = new Uint8Array(ukuranTabel * 3);
  for (let i = 0; i < warna.length; i++) {
    palette[i * 3]     = warna[i][0];
    palette[i * 3 + 1] = warna[i][1];
    palette[i * 3 + 2] = warna[i][2];
  }

  /* Lookup 5-5-5 RGB ter-cache untuk pemetaan ultra-cepat */
  const cache = new Int16Array(32768).fill(-1);
  const cariIndeks = (r, g, b) => {
    const cr = r < 0 ? 0 : (r > 255 ? 255 : r);
    const cg = g < 0 ? 0 : (g > 255 ? 255 : g);
    const cb = b < 0 ? 0 : (b > 255 ? 255 : b);
    const key = ((cr >> 3) << 10) | ((cg >> 3) << 5) | (cb >> 3);
    const hit = cache[key];
    if (hit >= 0) return hit;
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < warna.length; i++) {
      const dr = cr - warna[i][0];
      const dg = cg - warna[i][1];
      const db = cb - warna[i][2];
      const dist = dr * dr * 3 + dg * dg * 4 + db * db * 2;
      if (dist < bestD) { bestD = dist; best = i; if (dist === 0) break; }
    }
    cache[key] = best;
    return best;
  };

  return { palette, bitSize, cariIndeks, jumlahWarna: warna.length };
}

/**
 * Encoder LZW GIF89a (variable code size 3..12 bit, reset otomatis pada 4096).
 */
export function encodeLzwGifFoto(indeks, minCodeSize = 8) {
  const mcs = Math.max(2, Math.min(8, minCodeSize));
  const clearCode = 1 << mcs;
  const eoiCode = clearCode + 1;
  let codeSize = mcs + 1;
  let nextCode = eoiCode + 1;
  let dict = new Map();

  const bytes = [];
  let bitBuf = 0;
  let bitLen = 0;
  const pushCode = code => {
    bitBuf |= code << bitLen;
    bitLen += codeSize;
    while (bitLen >= 8) {
      bytes.push(bitBuf & 0xff);
      bitBuf >>>= 8;
      bitLen -= 8;
    }
  };
  const reset = () => {
    dict = new Map();
    codeSize = mcs + 1;
    nextCode = eoiCode + 1;
  };

  pushCode(clearCode);
  let prefix = indeks[0] ?? 0;
  for (let i = 1; i < indeks.length; i++) {
    const k = indeks[i];
    const key = (prefix << 8) | k;
    const ada = dict.get(key);
    if (ada !== undefined) {
      prefix = ada;
    } else {
      pushCode(prefix);
      if (nextCode < 4096) {
        dict.set(key, nextCode++);
        if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        pushCode(clearCode);
        reset();
      }
      prefix = k;
    }
  }
  pushCode(prefix);
  pushCode(eoiCode);
  if (bitLen > 0) bytes.push(bitBuf & 0xff);

  const out = [mcs];
  for (let i = 0; i < bytes.length; i += 255) {
    const chunk = bytes.slice(i, i + 255);
    out.push(chunk.length);
    for (const b of chunk) out.push(b);
  }
  out.push(0);
  return new Uint8Array(out);
}

/**
 * Encode kumpulan frame `{ w, h, data: Uint8ClampedArray, durasiMs? }` menjadi GIF89a.
 */
export function encodeGifDariFrames(frames, opsi = {}) {
  const { fps = 14, loop = 0, dither = true, maksWarna = 256 } = opsi;
  if (!Array.isArray(frames) || !frames.length) return new Uint8Array(0);
  const W = frames[0].w;
  const H = frames[0].h;
  const delayDefaultMs = Math.max(20, Math.round(1000 / Math.max(1, fps)));
  const { palette, bitSize, cariIndeks } = bangunPaletMedianCut(frames.map(f => f.data), maksWarna);
  const minCodeSize = Math.max(2, bitSize);

  const out = [];
  const pushStr = s => { for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); };
  const pushU16 = v => { out.push(v & 255, (v >>> 8) & 255); };

  pushStr('GIF89a');
  pushU16(W); pushU16(H);
  out.push(0x80 | ((bitSize - 1) << 4) | (bitSize - 1), 0, 0);
  for (let i = 0; i < palette.length; i++) out.push(palette[i]);

  if (frames.length > 1) {
    out.push(0x21, 0xff, 11);
    pushStr('NETSCAPE2.0');
    out.push(3, 1);
    pushU16(Math.max(0, loop));
    out.push(0);
  }

  for (const fr of frames) {
    const delayCs = Math.max(2, Math.round((fr.durasiMs || delayDefaultMs) / 10));
    out.push(0x21, 0xf9, 4, 0);
    pushU16(delayCs);
    out.push(0, 0);
    out.push(0x2c);
    pushU16(0); pushU16(0); pushU16(W); pushU16(H);
    out.push(0);

    const idxBuf = new Uint8Array(W * H);
    const d = fr.data;
    for (let y = 0; y < H; y++) {
      const bRow = (y & 3) * 4;
      const rowOff = y * W;
      for (let x = 0; x < W; x++) {
        const p = rowOff + x;
        const o = p * 4;
        if (dither) {
          const thr = (BAYER4[bRow + (x & 3)] / 16 - 0.5) * 14;
          idxBuf[p] = cariIndeks(d[o] + thr, d[o + 1] + thr, d[o + 2] + thr);
        } else {
          idxBuf[p] = cariIndeks(d[o], d[o + 1], d[o + 2]);
        }
      }
    }
    const lzw = encodeLzwGifFoto(idxBuf, minCodeSize);
    for (let i = 0; i < lzw.length; i++) out.push(lzw[i]);
  }
  out.push(0x3b);
  return new Uint8Array(out);
}

/* ════════════════════════════════════════════════════════════════
   EKSPOR VIDEO WEBM (MEDIA RECORDER BROWSER)
   ════════════════════════════════════════════════════════════════ */

export function dukungRekamWebm() {
  return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined'
    && typeof HTMLCanvasElement.prototype.captureStream === 'function';
}

export async function rekamWebmDariKanvas(kanvas, renderFrameFn, opsi = {}) {
  if (!dukungRekamWebm()) {
    throw new Error('Peramban tidak mendukung ekspor WebM langsung; gunakan GIF.');
  }
  const {
    jumlahFrame = 36,
    fps = 24,
    bitrate = 3_500_000,
    onProgres = null,
  } = opsi;
  const kandidat = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mimeType = kandidat.find(m => {
    try { return MediaRecorder.isTypeSupported(m); } catch { return false; }
  }) || 'video/webm';

  const stream = kanvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bitrate });
  const chunks = [];
  recorder.ondataavailable = ev => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };

  const selesai = new Promise((resolve, reject) => {
    recorder.onerror = () => reject(new Error('Gagal merekam video WebM'));
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType.split(';')[0] }));
  });

  recorder.start();
  const jedaMs = Math.max(10, Math.round(1000 / Math.max(1, fps)));
  for (let i = 0; i < jumlahFrame; i++) {
    renderFrameFn(i / Math.max(1, jumlahFrame));
    onProgres?.(Math.round(((i + 1) / jumlahFrame) * 100));
    await new Promise(r => setTimeout(r, jedaMs));
  }
  recorder.stop();
  const blob = await selesai;
  stream.getTracks?.().forEach(t => t.stop?.());
  return blob;
}
