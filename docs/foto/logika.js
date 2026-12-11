/* Logika murni Studio Foto (tanpa DOM / browser API wajib).
   Seluruh model resep non-destruktif, geometri crop/rotasi/luruskan,
   color-science per-piksel, histogram RGB, auto-cahaya, dan riwayat Undo/Redo
   berada di sini agar deterministik dan mudah diuji. */

export const KUNCI_ATUR = [
  'exposure', 'brightness', 'contrast', 'highlights', 'shadows', 'whites', 'blacks',
  'temperature', 'tint', 'vibrance', 'saturation',
  'clarity', 'sharpen', 'vignette', 'grain', 'fade',
];

export const BATAS_ATUR = Object.freeze({
  exposure:    [-100, 100],
  brightness:  [-100, 100],
  contrast:    [-100, 100],
  highlights:  [-100, 100],
  shadows:     [-100, 100],
  whites:      [-100, 100],
  blacks:      [-100, 100],
  temperature: [-100, 100],
  tint:        [-100, 100],
  vibrance:    [-100, 100],
  saturation:  [-100, 100],
  clarity:     [-100, 100],
  sharpen:     [0, 100],
  vignette:    [-100, 100],
  grain:       [0, 100],
  fade:        [0, 100],
});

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

export const CROP_AWAL = Object.freeze({ x: 0, y: 0, w: 1, h: 1, rasio: 'bebas' });

export function resepAwal() {
  return {
    rotasi: 0,
    lurus: 0,
    balikH: false,
    balikV: false,
    perspektifH: 0,
    perspektifV: 0,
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
    vignette: 0,
    grain: 0,
    fade: 0,
    presetId: 'asli',
    presetIntensitas: 100,
  };
}

export const jepit = (v, min, max) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return n < min ? min : (n > max ? max : n);
};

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

export function normalisasiResep(masuk) {
  const dasar = resepAwal();
  if (!masuk || typeof masuk !== 'object') return dasar;
  dasar.rotasi = normalisasiRotasi(masuk.rotasi);
  dasar.lurus = Math.round(jepit(masuk.lurus ?? 0, -45, 45) * 10) / 10;
  dasar.balikH = !!masuk.balikH;
  dasar.balikV = !!masuk.balikV;
  dasar.perspektifH = Math.round(jepit(masuk.perspektifH ?? 0, -30, 30));
  dasar.perspektifV = Math.round(jepit(masuk.perspektifV ?? 0, -30, 30));
  dasar.crop = jepitCrop(masuk.crop);
  for (const k of KUNCI_ATUR) {
    const [min, max] = BATAS_ATUR[k];
    dasar[k] = Math.round(jepit(masuk[k] ?? 0, min, max));
  }
  dasar.presetId = typeof masuk.presetId === 'string' && masuk.presetId.trim()
    ? masuk.presetId.trim()
    : 'asli';
  dasar.presetIntensitas = Math.round(jepit(masuk.presetIntensitas ?? 100, 0, 100));
  return dasar;
}

export function klonResep(r) {
  const n = normalisasiResep(r);
  return { ...n, crop: { ...n.crop } };
}

export function adaPerubahanResep(r) {
  const n = normalisasiResep(r);
  if (n.rotasi !== 0 || n.lurus !== 0 || n.balikH || n.balikV) return true;
  if (n.perspektifH !== 0 || n.perspektifV !== 0) return true;
  if (n.crop.x > 0.001 || n.crop.y > 0.001 || n.crop.w < 0.999 || n.crop.h < 0.999) return true;
  if (n.presetId !== 'asli' && n.presetIntensitas > 0) return true;
  for (const k of KUNCI_ATUR) if (n[k] !== 0) return true;
  return false;
}

/* Dimensi setelah rotasi 90/270 (sebelum crop). */
export function dimensiSetelahRotasi(w, h, rotasi) {
  const r = normalisasiRotasi(rotasi);
  const sw = Math.max(1, Math.round(Number(w) || 1));
  const sh = Math.max(1, Math.round(Number(h) || 1));
  return (r === 90 || r === 270) ? { w: sh, h: sw } : { w: sw, h: sh };
}

/* Faktor skala otomatis saat meluruskan foto sebesar `sudutDeg` derajat agar
   tidak meninggalkan sudut kosong hitam pada bingkai persegi panjang. */
export function skalaAutoLurus(w, h, sudutDeg) {
  const rad = Math.abs(jepit(sudutDeg, -45, 45)) * Math.PI / 180;
  if (rad < 1e-5) return 1;
  const sw = Math.max(1, Number(w) || 1);
  const sh = Math.max(1, Number(h) || 1);
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const skalaW = c + s * (sh / sw);
  const skalaH = c + s * (sw / sh);
  return Math.max(1, skalaW, skalaH);
}

/* Hitung kotak crop terpusat yang memenuhi rasio target. */
export function hitungKotakCropRasio(imgW, imgH, rasioId, rotasi = 0) {
  const { w, h } = dimensiSetelahRotasi(imgW, imgH, rotasi);
  const rasioGambar = w / h;
  const def = RASIO_CROP.find(x => x.id === rasioId);
  if (!def || def.nilai === null) {
    return { x: 0, y: 0, w: 1, h: 1, rasio: 'bebas' };
  }
  const target = def.nilai === 0 ? rasioGambar : def.nilai;
  let cw = 1;
  let ch = 1;
  if (target > rasioGambar) {
    ch = rasioGambar / target;
  } else if (target < rasioGambar) {
    cw = target / rasioGambar;
  }
  const cx = (1 - cw) / 2;
  const cy = (1 - ch) / 2;
  return jepitCrop({ x: cx, y: cy, w: cw, h: ch, rasio: def.id });
}

/* Hitung dimensi output akhir setelah rotasi, crop, dan batas sisi maksimum ekspor. */
export function dimensiOutput(imgW, imgH, resep, maksSisi = 0) {
  const r = normalisasiResep(resep);
  const rot = dimensiSetelahRotasi(imgW, imgH, r.rotasi);
  let outW = Math.max(1, Math.round(rot.w * r.crop.w));
  let outH = Math.max(1, Math.round(rot.h * r.crop.h));
  const batas = Math.round(Number(maksSisi) || 0);
  if (batas > 0 && Math.max(outW, outH) > batas) {
    const skala = batas / Math.max(outW, outH);
    outW = Math.max(1, Math.round(outW * skala));
    outH = Math.max(1, Math.round(outH * skala));
  }
  return { w: outW, h: outH };
}

/* Gabungkan nilai preset (tertimbang intensitas 0..100) dengan penyesuaian manual user.
   Menghasilkan 1 set parameter efektif tunggal untuk GPU shader maupun CPU fallback. */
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
  /* Opsi pewarnaan split/tint halus yang opsional dari preset (mis. teal-orange). */
  hasil.tintBayangan = preset?.tintBayangan
    ? preset.tintBayangan.map(v => v * intensitas)
    : [0, 0, 0];
  hasil.tintSorot = preset?.tintSorot
    ? preset.tintSorot.map(v => v * intensitas)
    : [0, 0, 0];
  return hasil;
}

/* Color-science per piksel (0..1) — setara secara matematis dengan fragment shader WebGL.
   Dipakai langsung pada jalur Canvas 2D fallback dan pengujian unit. */
export function terapkanWarnaPiksel(r0, g0, b0, p, uvX = 0.5, uvY = 0.5, benih = 0) {
  let r = r0;
  let g = g0;
  let b = b0;

  /* 1. Exposure (skala EV fotografis ±1.6 stop) */
  if (p.exposure) {
    const ev = Math.pow(2, (p.exposure / 100) * 1.6);
    r *= ev; g *= ev; b *= ev;
  }

  /* 2. Brightness (geser halus berbasis gamma-lift) */
  if (p.brightness) {
    const br = (p.brightness / 100) * 0.28;
    r += br; g += br; b += br;
  }

  /* 3. Temperature & Tint (keseimbangan putih RGB) */
  if (p.temperature || p.tint) {
    const t = (p.temperature || 0) / 100;
    const ti = (p.tint || 0) / 100;
    r += t * 0.16 + ti * 0.08;
    g += -ti * 0.10;
    b += -t * 0.16 + ti * 0.08;
  }

  /* 4. Highlights, Shadows, Whites, Blacks (berbasis luminansi Rec.709) */
  const luma = Math.max(0, Math.min(1, 0.2126 * r + 0.7152 * g + 0.0722 * b));
  if (p.shadows) {
    const shMask = (1 - luma) * (1 - luma);
    const d = (p.shadows / 100) * 0.42 * shMask;
    r += d; g += d; b += d;
  }
  if (p.highlights) {
    const hiMask = luma * luma;
    const d = (p.highlights / 100) * 0.42 * hiMask;
    r += d; g += d; b += d;
  }
  if (p.blacks) {
    const blMask = Math.pow(1 - luma, 3);
    const d = (p.blacks / 100) * 0.25 * blMask;
    r += d; g += d; b += d;
  }
  if (p.whites) {
    const whMask = Math.pow(luma, 3);
    const d = (p.whites / 100) * 0.25 * whMask;
    r += d; g += d; b += d;
  }

  /* 5. Contrast (pivot di midtone 0.5) */
  if (p.contrast) {
    const k = p.contrast / 100;
    const faktor = k >= 0 ? 1 + k * 0.85 : 1 + k * 0.65;
    r = (r - 0.5) * faktor + 0.5;
    g = (g - 0.5) * faktor + 0.5;
    b = (b - 0.5) * faktor + 0.5;
  }

  /* 6. Clarity (kontras midtone halus di level piksel bila tak pakai pass spasial) */
  if (p.clarity) {
    const l2 = Math.max(0, Math.min(1, 0.2126 * r + 0.7152 * g + 0.0722 * b));
    const midMask = 4 * l2 * (1 - l2);
    const ck = (p.clarity / 100) * 0.28 * midMask;
    r += (r - 0.5) * ck;
    g += (g - 0.5) * ck;
    b += (b - 0.5) * ck;
  }

  /* 7. Tint Bayangan & Sorot dari Preset (sinematik teal-orange, fuji, film) */
  if (p.tintBayangan && (p.tintBayangan[0] || p.tintBayangan[1] || p.tintBayangan[2])) {
    const m = Math.pow(1 - luma, 1.8);
    r += p.tintBayangan[0] * m;
    g += p.tintBayangan[1] * m;
    b += p.tintBayangan[2] * m;
  }
  if (p.tintSorot && (p.tintSorot[0] || p.tintSorot[1] || p.tintSorot[2])) {
    const m = Math.pow(luma, 1.8);
    r += p.tintSorot[0] * m;
    g += p.tintSorot[1] * m;
    b += p.tintSorot[2] * m;
  }

  /* 8. Vibrance (naikkan saturasi warna lembut tanpa membakar warna yang sudah jenuh) */
  if (p.vibrance) {
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const sat = mx - mn;
    const avg = (r + g + b) / 3;
    const bobot = (p.vibrance / 100) * (1 - Math.min(1, sat)) * 0.9;
    r += (r - avg) * bobot;
    g += (g - avg) * bobot;
    b += (b - avg) * bobot;
  }

  /* 9. Saturation (menggunakan Rec.709 luma) */
  if (p.saturation) {
    const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const s = 1 + (p.saturation / 100);
    r = gray + (r - gray) * s;
    g = gray + (g - gray) * s;
    b = gray + (b - gray) * s;
  }

  /* 10. Fade (angkat titik hitam matte ala film analog) */
  if (p.fade) {
    const lift = (p.fade / 100) * 0.18;
    const skala = 1 - lift * 0.65;
    r = r * skala + lift;
    g = g * skala + lift;
    b = b * skala + lift;
  }

  /* 11. Vignette (negatif: gelapkan tepi; positif: terangkan tepi) */
  if (p.vignette) {
    const dx = uvX - 0.5;
    const dy = uvY - 0.5;
    const dist = Math.sqrt(dx * dx + dy * dy) * 1.4142;
    const mask = Math.max(0, Math.min(1, (dist - 0.35) / 0.75));
    const vig = (p.vignette / 100) * mask * mask * 0.85;
    r += vig; g += vig; b += vig;
  }

  /* 12. Grain analog halus (deterministik berbasis koordinat) */
  if (p.grain) {
    const s = Math.sin((uvX * 1298.98 + uvY * 7823.3 + benih) * 12.9898) * 43758.5453;
    const n = (s - Math.floor(s)) - 0.5;
    const gAmp = (p.grain / 100) * 0.16;
    r += n * gAmp; g += n * gAmp; b += n * gAmp;
  }

  return [
    r < 0 ? 0 : (r > 1 ? 1 : r),
    g < 0 ? 0 : (g > 1 ? 1 : g),
    b < 0 ? 0 : (b > 1 ? 1 : b),
  ];
}

/* Histogram RGB + Luma (64 bin ternormalisasi 0..1). */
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
    const rv = rgba[o];
    const gv = rgba[o + 1];
    const bv = rgba[o + 2];
    const lv = 0.2126 * rv + 0.7152 * gv + 0.0722 * bv;
    r[Math.round(rv * skala)]++;
    g[Math.round(gv * skala)]++;
    b[Math.round(bv * skala)]++;
    luma[Math.round(lv * skala)]++;
    jumlahLuma += lv / 255;
    terhitung++;
  }

  /* Hitung persentil 5% dan 95% luminansi untuk Auto Cahaya. */
  let kum = 0;
  let p05 = 0;
  let p95 = 1;
  let temu05 = false;
  let temu95 = false;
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
    r[i] /= maks;
    g[i] /= maks;
    b[i] /= maks;
    luma[i] /= maks;
  }
  return {
    bins, r, g, b, luma,
    rataLuma: terhitung > 0 ? jumlahLuma / terhitung : 0.5,
    persentil05: p05,
    persentil95: p95,
  };
}

/* Hitung saran Auto Cahaya yang halus & alami berdasarkan analisis histogram foto asli. */
export function hitungAutoCahaya(hist) {
  if (!hist) return { exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0 };
  const targetMid = 0.48;
  const selisih = targetMid - (hist.rataLuma ?? 0.48);
  const exposure = Math.round(jepit(selisih * 95, -35, 35));
  const rentang = Math.max(0.05, (hist.persentil95 ?? 0.95) - (hist.persentil05 ?? 0.05));
  const contrast = Math.round(jepit((0.78 - rentang) * 65, -18, 28));
  const shadows = hist.persentil05 < 0.08 ? Math.round(jepit((0.08 - hist.persentil05) * 260, 0, 26)) : 0;
  const highlights = hist.persentil95 > 0.92 ? -Math.round(jepit((hist.persentil95 - 0.92) * 280, 0, 28)) : 0;
  const blacks = hist.persentil05 > 0.14 ? -Math.round(jepit((hist.persentil05 - 0.14) * 140, 0, 22)) : 0;
  const whites = hist.persentil95 < 0.84 ? Math.round(jepit((0.84 - hist.persentil95) * 140, 0, 22)) : 0;
  return { exposure, contrast, highlights, shadows, whites, blacks };
}

/* Riwayat Undo/Redo non-destruktif berbasis snapshot resep (maks 60 langkah). */
export function buatRiwayat(awal = resepAwal(), maks = 60) {
  const batas = Math.max(5, Math.round(maks) || 60);
  let tumpukan = [klonResep(awal)];
  let indeks = 0;

  return {
    sekarang: () => klonResep(tumpukan[indeks]),
    bisaUndo: () => indeks > 0,
    bisaRedo: () => indeks < tumpukan.length - 1,
    jumlah: () => tumpukan.length,
    indeks: () => indeks,
    dorong(resepBaru) {
      const bersih = klonResep(resepBaru);
      if (JSON.stringify(bersih) === JSON.stringify(tumpukan[indeks])) return false;
      tumpukan = tumpukan.slice(0, indeks + 1);
      tumpukan.push(bersih);
      if (tumpukan.length > batas) {
        tumpukan.shift();
      } else {
        indeks++;
      }
      indeks = tumpukan.length - 1;
      return true;
    },
    undo() {
      if (indeks <= 0) return null;
      indeks--;
      return klonResep(tumpukan[indeks]);
    },
    redo() {
      if (indeks >= tumpukan.length - 1) return null;
      indeks++;
      return klonResep(tumpukan[indeks]);
    },
    reset(resepBaru = resepAwal()) {
      tumpukan = [klonResep(resepBaru)];
      indeks = 0;
    },
  };
}

/* Nama berkas aman untuk ekspor foto. */
export function namaBerkasEkspor(namaAsal, format = 'image/jpeg') {
  const ext = format === 'image/png' ? 'png' : (format === 'image/webp' ? 'webp' : 'jpg');
  const dasar = String(namaAsal || 'hara-foto')
    .replace(/\.[^.]+$/, '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .trim() || 'hara-foto';
  return `${dasar}-edit.${ext}`;
}
