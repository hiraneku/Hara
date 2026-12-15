/* Studio Foto Hara — Fase 9: Optik Bioskop & Artistik (100% Offline JS).
   - F9.1: Water Reflection Ripple (pantulan air beriak di bawah garis horizon)
   - F9.2: Tiny Planet (Proyeksi Polar Stereografis 360° + sudut putar)
   - F9.3: VHS Camcorder & Glitch Art (scanlines, chroma bleed, tracking jitter, block-slice glitch)
   - F9.4: Manga Screentone & Speed Lines (Ben-Day dots 45° + garis aksi radial + tepi tinta)
   - F9.5: Anamorphic Streak Flare (suar horizontal sinematik dari sumber cahaya terang)
   - F9.6: Orton Glow (pendar mimpi lanskap/potret dengan soft blur + screen blend)
   - F9.7: Thermal FLIR & Cyan Blueprint (ironbow heatmap & blue-print arsitektur ber-grid) */

const TAU = Math.PI * 2;
const jepit = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));

export const ANAMORF_WARNA = Object.freeze([
  { id: 'biru',  label: 'Biru Sci-Fi', rgb: [96, 198, 255] },
  { id: 'emas',  label: 'Emas Sinema', rgb: [255, 196, 98] },
  { id: 'ungu',  label: 'Ungu Neon',   rgb: [214, 128, 255] },
  { id: 'putih', label: 'Putih Bersih', rgb: [242, 246, 255] },
]);

export const MANGA_MODE = Object.freeze([
  { id: 'tanpa',      label: 'Tanpa' },
  { id: 'screentone', label: 'Screentone' },
  { id: 'speedlines', label: 'Speed Lines' },
  { id: 'komik',      label: 'Panel Komik' },
]);

export const VISI_MODE = Object.freeze([
  { id: 'tanpa',     label: 'Tanpa' },
  { id: 'thermal',   label: 'Thermal FLIR' },
  { id: 'blueprint', label: 'Blueprint' },
]);

function hashDet(n) {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function luma(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function sampelBilinear(src, w, h, fx, fy, dst, o) {
  const x = jepit(fx, 0, w - 1);
  const y = jepit(fy, 0, h - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
  const tx = x - x0, ty = y - y0;
  const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
  const i00 = (y0 * w + x0) * 4, i10 = (y0 * w + x1) * 4;
  const i01 = (y1 * w + x0) * 4, i11 = (y1 * w + x1) * 4;
  dst[o]     = Math.round(src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11);
  dst[o + 1] = Math.round(src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11);
  dst[o + 2] = Math.round(src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11);
  dst[o + 3] = src[o + 3];
}

function blurBoxCepat(src, w, h, radius) {
  const r = Math.min(18, Math.max(1, Math.round(radius)));
  const diam = r * 2 + 1;
  const tmp = new Float32Array(w * h * 3);
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sr = 0, sg = 0, sb = 0;
    for (let k = -r; k <= r; k++) {
      const i = (row + jepit(k, 0, w - 1)) * 4;
      sr += src[i]; sg += src[i + 1]; sb += src[i + 2];
    }
    for (let x = 0; x < w; x++) {
      const t = (row + x) * 3;
      tmp[t] = sr / diam; tmp[t + 1] = sg / diam; tmp[t + 2] = sb / diam;
      const ia = (row + Math.min(w - 1, x + r + 1)) * 4;
      const is = (row + Math.max(0, x - r)) * 4;
      sr += src[ia] - src[is]; sg += src[ia + 1] - src[is + 1]; sb += src[ia + 2] - src[is + 2];
    }
  }
  for (let x = 0; x < w; x++) {
    let sr = 0, sg = 0, sb = 0;
    for (let k = -r; k <= r; k++) {
      const t = (jepit(k, 0, h - 1) * w + x) * 3;
      sr += tmp[t]; sg += tmp[t + 1]; sb += tmp[t + 2];
    }
    for (let y = 0; y < h; y++) {
      const o = (y * w + x) * 4;
      out[o]     = Math.round(jepit(sr / diam, 0, 255));
      out[o + 1] = Math.round(jepit(sg / diam, 0, 255));
      out[o + 2] = Math.round(jepit(sb / diam, 0, 255));
      out[o + 3] = src[o + 3];
      const ia = (Math.min(h - 1, y + r + 1) * w + x) * 3;
      const is = (Math.max(0, y - r) * w + x) * 3;
      sr += tmp[ia] - tmp[is]; sg += tmp[ia + 1] - tmp[is + 1]; sb += tmp[ia + 2] - tmp[is + 2];
    }
  }
  return out;
}

/* ════════════════════════════════════════════════════════════════
   F9.1: WATER REFLECTION RIPPLE
   ════════════════════════════════════════════════════════════════ */

export function terapkanPantulanAirData(data, w, h, opsi = {}) {
  const kuat = jepit(opsi.kuat ?? 0, 0, 100) / 100;
  if (kuat <= 0 || !w || !h) return;
  const horizonPct = jepit(opsi.horizon ?? 58, 25, 85) / 100;
  const hy = Math.round(h * horizonPct);
  if (hy >= h - 1) return;

  const src = new Uint8ClampedArray(data);
  const tinggiAir = Math.max(1, h - hy);
  const ampMaks = Math.max(1.2, w * 0.018 * kuat);

  for (let y = hy; y < h; y++) {
    const tAir = (y - hy) / tinggiAir; /* 0 = garis air, 1 = bawah */
    const yCermin = hy - (y - hy) * (0.95 + tAir * 0.08);
    const waveA = Math.sin(tAir * 26 + tAir * tAir * 44);
    const waveB = Math.sin(tAir * 63 + 1.4) * 0.45;
    const wave = (waveA + waveB) * (0.28 + tAir * 0.92);
    const glint = Math.max(0, Math.sin(tAir * 52 + 0.5)) * 0.10 * kuat;
    const gelap = 1 - tAir * 0.28 * kuat;
    const tintB = 18 * tAir * kuat;
    const blend = Math.min(1, kuat * 0.92 + (tAir < 0.08 ? (tAir / 0.08) * 0.08 : 0.08));

    for (let x = 0; x < w; x++) {
      const rippleX = x + wave * ampMaks + Math.sin((x / w) * 18 + tAir * 20) * ampMaks * 0.35;
      const o = (y * w + x) * 4;
      const ref = [0, 0, 0, 255];
      sampelBilinear(src, w, h, rippleX, jepit(yCermin, 0, hy - 1), ref, 0);
      const rr = jepit(ref[0] * gelap * (1 - 0.10 * kuat) + glint * 210, 0, 255);
      const rg = jepit(ref[1] * gelap + tintB * 0.45 + glint * 230, 0, 255);
      const rb = jepit(ref[2] * gelap + tintB + glint * 255, 0, 255);
      /* Campur halus di dekat garis horizon agar transisi natural */
      const transH = tAir < 0.06 ? (tAir / 0.06) : 1;
      const b = blend * transH;
      data[o]     = Math.round(src[o]     * (1 - b) + rr * b);
      data[o + 1] = Math.round(src[o + 1] * (1 - b) + rg * b);
      data[o + 2] = Math.round(src[o + 2] * (1 - b) + rb * b);
    }
  }
}

/* ════════════════════════════════════════════════════════════════
   F9.2: TINY PLANET (PROYEKSI POLAR STEREOGRAFIS)
   ════════════════════════════════════════════════════════════════ */

export function terapkanTinyPlanetData(data, w, h, opsi = {}) {
  const kuat = jepit(opsi.kuat ?? 0, 0, 100) / 100;
  if (kuat <= 0 || !w || !h) return;
  const putarRad = (jepit(opsi.putar ?? 0, -180, 180) * Math.PI) / 180;
  const src = new Uint8ClampedArray(data);
  const cx = (w - 1) * 0.5;
  const cy = (h - 1) * 0.5;
  const maxR = Math.min(w, h) * 0.52;
  const outBuf = new Uint8ClampedArray(w * h * 4);

  for (let y = 0; y < h; y++) {
    const dy = y - cy;
    for (let x = 0; x < w; x++) {
      const dx = x - cx;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const ang = Math.atan2(dy, dx) + putarRad;
      /* Bungkus mulus sudut (-PI..PI) ke [0..1] dan lipat di tepi agar sambungan tidak kasar */
      let u = (ang / TAU + 0.5) % 1;
      if (u < 0) u += 1;
      const uSeam = 1 - Math.abs(u * 2 - 1);
      const uSrc = u * (1 - 0.14) + uSeam * 0.14;
      const vNorm = jepit(dist / maxR, 0, 1.35);
      /* Bagian bawah foto menjadi inti planet, langit membungkus keluar */
      const sy = jepit((1 - Math.min(1, vNorm)) * (h - 1), 0, h - 1);
      const sx = jepit(uSrc * (w - 1), 0, w - 1);
      const o = (y * w + x) * 4;
      sampelBilinear(src, w, h, sx, sy, outBuf, o);
    }
  }

  for (let i = 0; i < data.length; i += 4) {
    data[i]     = Math.round(src[i]     * (1 - kuat) + outBuf[i]     * kuat);
    data[i + 1] = Math.round(src[i + 1] * (1 - kuat) + outBuf[i + 1] * kuat);
    data[i + 2] = Math.round(src[i + 2] * (1 - kuat) + outBuf[i + 2] * kuat);
  }
}

/* ════════════════════════════════════════════════════════════════
   F9.3: VHS CAMCORDER & GLITCH ART
   ════════════════════════════════════════════════════════════════ */

export function terapkanVhsDanGlitchData(data, w, h, opsi = {}) {
  const vhs = jepit(opsi.vhsKuat ?? 0, 0, 100) / 100;
  const glitch = jepit(opsi.glitchKuat ?? 0, 0, 100) / 100;
  if ((vhs <= 0 && glitch <= 0) || !w || !h) return;

  const src = new Uint8ClampedArray(data);
  const tinggiBlok = Math.max(2, Math.round(h / 26));
  const maxGeserVhs = Math.round(w * 0.012 * vhs);
  const maxGeserGlitch = Math.round(w * 0.085 * glitch);
  const shiftChroma = Math.max(1, Math.round(w * (0.008 * vhs + 0.016 * glitch)));

  for (let y = 0; y < h; y++) {
    const blok = Math.floor(y / tinggiBlok);
    const rndB = hashDet(blok * 37 + 19);
    const aktifSlice = glitch > 0 && rndB > (1 - glitch * 0.42);
    const geserGl = aktifSlice ? Math.round((hashDet(blok * 91 + 7) - 0.5) * 2 * maxGeserGlitch) : 0;

    /* Tracking jitter pita kecil pada VHS */
    const pitaTrack = vhs > 0 && y > h * 0.78 && y < h * 0.88 ? Math.sin(y * 0.9) * maxGeserVhs * 2.2 : 0;
    const geserBaris = Math.round(geserGl + pitaTrack + (vhs > 0 ? (hashDet(y * 13) - 0.5) * maxGeserVhs * 0.45 : 0));

    /* Scanline gelap tiap baris ganjil */
    const scanMul = vhs > 0 ? (y % 2 === 1 ? 1 - vhs * 0.24 : 1 + vhs * 0.04) : 1;
    /* Pita tracking statis halus */
    const staticNoise = vhs > 0 ? ((hashDet(y * 131 + 5) - 0.5) * 22 * vhs) : 0;

    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const sxR = jepit(x + geserBaris + (aktifSlice || vhs > 0.15 ? shiftChroma : 0), 0, w - 1);
      const sxG = jepit(x + geserBaris, 0, w - 1);
      const sxB = jepit(x + geserBaris - (aktifSlice || vhs > 0.15 ? shiftChroma : 0), 0, w - 1);
      const iR = (y * w + sxR) * 4;
      const iG = (y * w + sxG) * 4;
      const iB = (y * w + sxB) * 4;

      let r = src[iR], g = src[iG + 1], b = src[iB + 2];
      if (vhs > 0) {
        /* Sedikit lifted shadow & hangat-pudarnya pita VHS */
        r = r * (0.94 + vhs * 0.04) + 12 * vhs;
        g = g * (0.93) + 10 * vhs;
        b = b * (0.90) + 16 * vhs;
        r = r * scanMul + staticNoise;
        g = g * scanMul + staticNoise;
        b = b * scanMul + staticNoise;
      }
      if (aktifSlice) {
        /* Sedikit tint magenta/cyan digital pada irisan glitch */
        const polar = rndB > 0.78 ? 1 : -1;
        r += polar * 28 * glitch;
        b -= polar * 28 * glitch;
      }
      data[o]     = Math.round(jepit(r, 0, 255));
      data[o + 1] = Math.round(jepit(g, 0, 255));
      data[o + 2] = Math.round(jepit(b, 0, 255));
    }
  }
}

/* ════════════════════════════════════════════════════════════════
   F9.4: MANGA SCREENTONE & SPEED LINES
   ════════════════════════════════════════════════════════════════ */

export function terapkanMangaData(data, w, h, opsi = {}) {
  const mode = opsi.mode || 'tanpa';
  const kuat = jepit(opsi.kuat ?? 0, 0, 100) / 100;
  if (mode === 'tanpa' || kuat <= 0 || !w || !h) return;

  const src = new Uint8ClampedArray(data);
  const cx = (w - 1) * 0.5;
  const cy = (h - 1) * 0.5;
  const maxR = Math.sqrt(cx * cx + cy * cy) || 1;
  const dotStep = Math.max(4, Math.round(Math.min(w, h) / 48));
  const cos45 = 0.70710678;

  const pakaiTone = mode === 'screentone' || mode === 'komik';
  const pakaiLines = mode === 'speedlines' || mode === 'komik';

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const r0 = src[o], g0 = src[o + 1], b0 = src[o + 2];
      let rr = r0, gg = g0, bb = b0;

      if (pakaiTone) {
        const lum = luma(r0, g0, b0) / 255;
        /* Deteksi tepi tinta Sobel sederhana */
        const il = (y * w + Math.max(0, x - 1)) * 4;
        const ir = (y * w + Math.min(w - 1, x + 1)) * 4;
        const iu = (Math.max(0, y - 1) * w + x) * 4;
        const id = (Math.min(h - 1, y + 1) * w + x) * 4;
        const gx = Math.abs(luma(src[ir], src[ir + 1], src[ir + 2]) - luma(src[il], src[il + 1], src[il + 2]));
        const gy = Math.abs(luma(src[id], src[id + 1], src[id + 2]) - luma(src[iu], src[iu + 1], src[iu + 2]));
        const edge = gx + gy;

        /* Grid dot berotasi 45 derajat (khas Screentone Jepang) */
        const rx = (x * cos45 - y * cos45) / dotStep;
        const ry = (x * cos45 + y * cos45) / dotStep;
        const fx = rx - Math.floor(rx) - 0.5;
        const fy = ry - Math.floor(ry) - 0.5;
        const distDot = Math.sqrt(fx * fx + fy * fy);

        let v = 248; /* kertas putih hangat */
        if (edge > 52 || lum < 0.22) {
          v = 18; /* tinta sumi */
        } else if (lum < 0.80) {
          const radDot = (1 - lum) * 0.62;
          v = distDot < radDot ? 24 : 244;
        }
        rr = v; gg = v - 2; bb = v - 6;
      }

      if (pakaiLines) {
        const dx = x - cx, dy = y - cy;
        const rNorm = Math.sqrt(dx * dx + dy * dy) / maxR;
        const ang = Math.atan2(dy, dx);
        const sektor = Math.floor(((ang + Math.PI) / TAU) * 140);
        const panjangSektor = 0.42 + hashDet(sektor * 29 + 3) * 0.34;
        if (rNorm > panjangSektor) {
          const lebar = hashDet(sektor * 53 + 11) > 0.42;
          if (lebar) {
            const porsi = jepit((rNorm - panjangSektor) / 0.25, 0, 1);
            const inkAlpha = porsi * (mode === 'komik' ? 0.92 : 0.78);
            rr = rr * (1 - inkAlpha) + 14 * inkAlpha;
            gg = gg * (1 - inkAlpha) + 14 * inkAlpha;
            bb = bb * (1 - inkAlpha) + 18 * inkAlpha;
          }
        }
      }

      data[o]     = Math.round(jepit(r0 * (1 - kuat) + rr * kuat, 0, 255));
      data[o + 1] = Math.round(jepit(g0 * (1 - kuat) + gg * kuat, 0, 255));
      data[o + 2] = Math.round(jepit(b0 * (1 - kuat) + bb * kuat, 0, 255));
    }
  }
}

/* ════════════════════════════════════════════════════════════════
   F9.5: ANAMORPHIC STREAK FLARE
   ════════════════════════════════════════════════════════════════ */

export function terapkanAnamorphicFlareData(data, w, h, opsi = {}) {
  const kuat = jepit(opsi.kuat ?? 0, 0, 100) / 100;
  if (kuat <= 0 || !w || !h) return;
  const pal = ANAMORF_WARNA.find(p => p.id === opsi.warna) || ANAMORF_WARNA[0];
  const ambang = 205;

  /* Ekstrak titik highlight terang per baris & lebarkan horizontal menjadi streak lensa */
  const energi = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    const lum = luma(data[o], data[o + 1], data[o + 2]);
    if (lum > ambang) energi[i] = (lum - ambang) / (255 - ambang);
  }

  const radX = Math.max(8, Math.round(w * 0.26));
  const tmp = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    /* Forward + backward exponential glow horizontal (super cepat O(w*h)!) */
    const decay = Math.exp(-2.6 / radX);
    let acc = 0;
    for (let x = 0; x < w; x++) {
      acc = Math.max(energi[row + x], acc * decay);
      tmp[row + x] = acc;
    }
    acc = 0;
    for (let x = w - 1; x >= 0; x--) {
      acc = Math.max(energi[row + x], acc * decay);
      tmp[row + x] = Math.max(tmp[row + x], acc);
    }
  }

  /* Sedikit lembutkan vertikal agar streak tampak optik */
  const [cr, cg, cb] = pal.rgb;
  for (let y = 0; y < h; y++) {
    const yu = Math.max(0, y - 1), yd = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const s = (tmp[yu * w + x] + tmp[y * w + x] * 2 + tmp[yd * w + x]) * 0.25;
      if (s <= 0.01) continue;
      const a = Math.min(0.88, s * kuat * 0.78);
      const o = (y * w + x) * 4;
      /* Screen-like additive streak */
      data[o]     = Math.min(255, Math.round(data[o]     + cr * a * (1 - data[o] / 380)));
      data[o + 1] = Math.min(255, Math.round(data[o + 1] + cg * a * (1 - data[o + 1] / 380)));
      data[o + 2] = Math.min(255, Math.round(data[o + 2] + cb * a * (1 - data[o + 2] / 380)));
    }
  }
}

/* ════════════════════════════════════════════════════════════════
   F9.6: ORTON GLOW
   ════════════════════════════════════════════════════════════════ */

export function terapkanOrtonGlowData(data, w, h, kuatPct = 0) {
  const kuat = jepit(kuatPct, 0, 100) / 100;
  if (kuat <= 0 || !w || !h) return;
  const r = Math.max(3, Math.round(Math.min(w, h) * 0.032));
  const blur = blurBoxCepat(data, w, h, r);
  const f = kuat * 0.72;
  for (let i = 0; i < data.length; i += 4) {
    /* Lift + Screen blend antara foto tajam asli dan versi blur cerah */
    const br = Math.min(255, blur[i] * 1.12);
    const bg = Math.min(255, blur[i + 1] * 1.12);
    const bb = Math.min(255, blur[i + 2] * 1.12);
    const sr = 255 - ((255 - data[i]) * (255 - br)) / 255;
    const sg = 255 - ((255 - data[i + 1]) * (255 - bg)) / 255;
    const sb = 255 - ((255 - data[i + 2]) * (255 - bb)) / 255;
    data[i]     = Math.round(jepit(data[i]     * (1 - f) + sr * f, 0, 255));
    data[i + 1] = Math.round(jepit(data[i + 1] * (1 - f) + sg * f, 0, 255));
    data[i + 2] = Math.round(jepit(data[i + 2] * (1 - f) + sb * f, 0, 255));
  }
}

/* ════════════════════════════════════════════════════════════════
   F9.7: THERMAL FLIR & CYAN BLUEPRINT
   ════════════════════════════════════════════════════════════════ */

function ironbow(t01) {
  const t = jepit(t01, 0, 1);
  if (t < 0.25) {
    const k = t / 0.25;
    return [Math.round(k * 78), 0, Math.round(20 + k * 130)];
  }
  if (t < 0.5) {
    const k = (t - 0.25) / 0.25;
    return [Math.round(78 + k * 140), Math.round(k * 26), Math.round(150 - k * 70)];
  }
  if (t < 0.78) {
    const k = (t - 0.5) / 0.28;
    return [Math.round(218 + k * 37), Math.round(26 + k * 168), Math.round(80 - k * 60)];
  }
  const k = (t - 0.78) / 0.22;
  return [255, Math.round(194 + k * 61), Math.round(20 + k * 235)];
}

export function terapkanModeVisiData(data, w, h, opsi = {}) {
  const mode = opsi.mode || 'tanpa';
  const kuat = jepit(opsi.kuat ?? 0, 0, 100) / 100;
  if (mode === 'tanpa' || kuat <= 0 || !w || !h) return;

  const src = new Uint8ClampedArray(data);
  const gridStep = Math.max(18, Math.round(Math.min(w, h) / 12));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const lum01 = luma(src[o], src[o + 1], src[o + 2]) / 255;
      let rr = src[o], gg = src[o + 1], bb = src[o + 2];

      if (mode === 'thermal') {
        [rr, gg, bb] = ironbow(lum01);
      } else if (mode === 'blueprint') {
        const il = (y * w + Math.max(0, x - 1)) * 4;
        const ir = (y * w + Math.min(w - 1, x + 1)) * 4;
        const iu = (Math.max(0, y - 1) * w + x) * 4;
        const id = (Math.min(h - 1, y + 1) * w + x) * 4;
        const gx = Math.abs(luma(src[ir], src[ir + 1], src[ir + 2]) - luma(src[il], src[il + 1], src[il + 2]));
        const gy = Math.abs(luma(src[id], src[id + 1], src[id + 2]) - luma(src[iu], src[iu + 1], src[iu + 2]));
        const edge = jepit((gx + gy) / 92, 0, 1);
        const onGrid = (x % gridStep === 0 || y % gridStep === 0) ? 0.14 : 0;
        const ink = jepit(edge * 0.95 + lum01 * 0.22 + onGrid, 0, 1);
        /* Prussian blueprint blue → crisp cyan-white lines */
        rr = Math.round(12 + ink * 218);
        gg = Math.round(52 + ink * 188);
        bb = Math.round(132 + ink * 120);
      }

      data[o]     = Math.round(jepit(src[o]     * (1 - kuat) + rr * kuat, 0, 255));
      data[o + 1] = Math.round(jepit(src[o + 1] * (1 - kuat) + gg * kuat, 0, 255));
      data[o + 2] = Math.round(jepit(src[o + 2] * (1 - kuat) + bb * kuat, 0, 255));
    }
  }
}

/* ── Wrapper Pipeline Kanvas Studio Foto ── */

export function adaOptikBioskopAktif(efek) {
  if (!efek) return false;
  return (efek.airKuat || 0) > 0
    || (efek.tinyPlanetKuat || 0) > 0
    || (efek.vhsKuat || 0) > 0
    || (efek.glitchKuat || 0) > 0
    || (efek.mangaMode && efek.mangaMode !== 'tanpa' && (efek.mangaKuat || 0) > 0)
    || (efek.anamorfKuat || 0) > 0
    || (efek.ortonKuat || 0) > 0
    || (efek.visiMode && efek.visiMode !== 'tanpa' && (efek.visiKuat || 0) > 0);
}

export function terapkanOptikBioskop(kanvas, efek) {
  if (!kanvas || !adaOptikBioskopAktif(efek)) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || !kanvas.width || !kanvas.height) return;
  let img;
  try { img = ctx.getImageData(0, 0, kanvas.width, kanvas.height); } catch { return; }
  const { data, width: w, height: h } = img;

  /* Urutan optik natural: Geometri -> Glow/Flare -> Artistik/Visi -> Analog VHS/Glitch */
  if ((efek.tinyPlanetKuat || 0) > 0) terapkanTinyPlanetData(data, w, h, { kuat: efek.tinyPlanetKuat, putar: efek.tinyPlanetPutar });
  if ((efek.airKuat || 0) > 0) terapkanPantulanAirData(data, w, h, { kuat: efek.airKuat, horizon: efek.airHorizon });
  if ((efek.ortonKuat || 0) > 0) terapkanOrtonGlowData(data, w, h, efek.ortonKuat);
  if ((efek.anamorfKuat || 0) > 0) terapkanAnamorphicFlareData(data, w, h, { kuat: efek.anamorfKuat, warna: efek.anamorfWarna });
  if (efek.mangaMode && efek.mangaMode !== 'tanpa' && (efek.mangaKuat || 0) > 0) terapkanMangaData(data, w, h, { mode: efek.mangaMode, kuat: efek.mangaKuat });
  if (efek.visiMode && efek.visiMode !== 'tanpa' && (efek.visiKuat || 0) > 0) terapkanModeVisiData(data, w, h, { mode: efek.visiMode, kuat: efek.visiKuat });
  if ((efek.vhsKuat || 0) > 0 || (efek.glitchKuat || 0) > 0) terapkanVhsDanGlitchData(data, w, h, { vhsKuat: efek.vhsKuat, glitchKuat: efek.glitchKuat });

  ctx.putImageData(img, 0, 0);
}
