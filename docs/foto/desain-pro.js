/* ════════════════════════════════════════════════════════════════
   Studio Foto Fase 6 — Gelombang 3: Komposit, Desain Grafis, & Konten Modern
   - F6.10: Layer Masking (Gradien 5-arah & Kuas Hapus/Pulihkan) & Double Exposure
   - F6.11: Screenshot Beautifier & Smart Mockup (Browser macOS, Ponsel, Kartu 3D + Mesh Gradient & Noise)
   - F6.12: Canvas Extend / Outpaint Fill (Cermin Halus, Warna Tepi, & Latar Blur Menyatu)
   - F6.13: 8 Bentuk Vektor Kustom SVG & Generator QR Code ISO/IEC 18004 100% Offline
   - F6.14: Manajemen Font Lokal (FontFace API), Perataan 6-Arah, & Smart Snap Guide
   100% Offline — Tanpa dependensi eksternal.
   ════════════════════════════════════════════════════════════════ */

import { jepit } from './logika.js?v=20261215081345';

/* ── Konstanta Gelombang 3 ── */
export const LAYER_MASK_JENIS = Object.freeze([
  { id: 'tanpa',         label: 'Tanpa' },
  { id: 'gradien-atas',  label: 'Atas' },
  { id: 'gradien-bawah', label: 'Bawah' },
  { id: 'gradien-kiri',  label: 'Kiri' },
  { id: 'gradien-kanan', label: 'Kanan' },
  { id: 'radial',        label: 'Radial' },
  { id: 'kuas',          label: 'Kuas Hapus' },
]);

export const MESH_BINGKAI = Object.freeze([
  { id: 'aurora',   label: 'Aurora',   dasar: '#0f172a', c1: '#38bdf8', c2: '#a855f7', c3: '#ec4899', c4: '#22d3ee' },
  { id: 'sunset',   label: 'Senja',    dasar: '#1e1b4b', c1: '#fb7185', c2: '#f97316', c3: '#facc15', c4: '#c084fc' },
  { id: 'oceanic',  label: 'Samudra',  dasar: '#042f2e', c1: '#14b8a6', c2: '#0284c7', c3: '#38bdf8', c4: '#6366f1' },
  { id: 'velvet',   label: 'Velvet',   dasar: '#18181b', c1: '#f43f5e', c2: '#8b5cf6', c3: '#3b82f6', c4: '#f59e0b' },
  { id: 'mint',     label: 'Pastel',   dasar: '#f8fafc', c1: '#a7f3d0', c2: '#bfdbfe', c3: '#fbcfe8', c4: '#fde68a' },
  { id: 'obsidian', label: 'Obsidian', dasar: '#09090b', c1: '#3f3f46', c2: '#2563eb', c3: '#7c3aed', c4: '#18181b' },
]);

export const OUTPAINT_MODE = Object.freeze([
  { id: 'standar', label: 'Standar' },
  { id: 'cermin',  label: 'Cermin Halus' },
  { id: 'tepi',    label: 'Warna Tepi' },
  { id: 'blur',    label: 'Blur Menyatu' },
]);

export const BENTUK_VEKTOR = Object.freeze([
  { id: 'badge',     label: 'Lencana' },
  { id: 'bintang',   label: 'Bintang' },
  { id: 'pil',       label: 'Pil' },
  { id: 'panah',     label: 'Panah' },
  { id: 'garis',     label: 'Garis' },
  { id: 'heksagon',  label: 'Segi Enam' },
  { id: 'lingkaran', label: 'Lingkaran' },
  { id: 'kotak',     label: 'Kotak' },
]);

function smoothstep01(t) {
  const u = jepit(t, 0, 1);
  return u * u * (3 - 2 * u);
}

/* ════════════════════════════════════════════════════════════════
   F6.10: LAYER MASKING & DOUBLE EXPOSURE
   ════════════════════════════════════════════════════════════════ */

export function adaMaskerLapisan(l) {
  if (!l || !l.maskerJenis || l.maskerJenis === 'tanpa') return false;
  if (l.maskerJenis === 'kuas') return (Array.isArray(l.maskerTitik) && l.maskerTitik.length > 0) || !!l.maskerBalik;
  return true;
}

/**
 * Merender gambar lapisan dengan alpha masker (Gradien 5 arah / Radial / Kuas hapus-pulihkan)
 * ke sebuah kanvas sementara berukuran (tw × th) siap digambar ke kanvas utama.
 */
export function buatKanvasLapisanBermasker(img, drawW, drawH, l) {
  const tw = Math.max(2, Math.min(1600, Math.round(drawW)));
  const th = Math.max(2, Math.min(1600, Math.round(drawH)));
  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, tw, th);

  if (!adaMaskerLapisan(l)) return c;

  let imgData;
  try { imgData = ctx.getImageData(0, 0, tw, th); } catch { return c; }
  const d = imgData.data;
  const jenis = l.maskerJenis;
  const balik = !!l.maskerBalik;
  const halus = jepit((l.maskerHalus ?? 55) / 100, 0.06, 1);

  if (jenis === 'kuas') {
    const titik = Array.isArray(l.maskerTitik) ? l.maskerTitik : [];
    const minSisi = Math.min(tw, th);
    const rad = Math.max(2, Math.round(((l.maskerUkuran ?? 16) / 100) * minSisi * 0.55));
    const inti = rad * (1 - halus * 0.85);
    const bentang = Math.max(1, rad - inti);
    const peta = new Float32Array(tw * th);
    peta.fill(1);

    for (const pt of titik) {
      const cx = Math.round(jepit(pt[0], 0, 1) * tw);
      const cy = Math.round(jepit(pt[1], 0, 1) * th);
      const pulih = pt[2] === 1;
      const x0 = Math.max(0, cx - rad), x1 = Math.min(tw - 1, cx + rad);
      const y0 = Math.max(0, cy - rad), y1 = Math.min(th - 1, cy + rad);
      for (let py = y0; py <= y1; py++) {
        const dy = py - cy;
        const row = py * tw;
        for (let px = x0; px <= x1; px++) {
          const dist = Math.hypot(px - cx, dy);
          if (dist > rad) continue;
          let s = 1;
          if (dist > inti) {
            const t = (dist - inti) / bentang;
            s = 0.5 * (1 + Math.cos(Math.PI * jepit(t, 0, 1)));
          }
          const idx = row + px;
          peta[idx] = pulih
            ? Math.min(1, peta[idx] + s)
            : Math.max(0, peta[idx] * (1 - s));
        }
      }
    }

    for (let i = 0, p = 0; p < peta.length; p++, i += 4) {
      const w = balik ? (1 - peta[p]) : peta[p];
      d[i + 3] = Math.round(d[i + 3] * w);
    }
  } else {
    /* Gradien 4 arah & Radial (ideal untuk Double Exposure) */
    const transStart = Math.max(0, 0.5 - halus * 0.5);
    const transSpan = Math.max(0.05, halus);
    for (let y = 0; y < th; y++) {
      const ny = th > 1 ? y / (th - 1) : 0.5;
      for (let x = 0; x < tw; x++) {
        const nx = tw > 1 ? x / (tw - 1) : 0.5;
        let w = 1;
        if (jenis === 'gradien-atas') {
          w = smoothstep01((ny - transStart) / transSpan);
        } else if (jenis === 'gradien-bawah') {
          w = smoothstep01(((1 - ny) - transStart) / transSpan);
        } else if (jenis === 'gradien-kiri') {
          w = smoothstep01((nx - transStart) / transSpan);
        } else if (jenis === 'gradien-kanan') {
          w = smoothstep01(((1 - nx) - transStart) / transSpan);
        } else if (jenis === 'radial') {
          const dist = Math.hypot((nx - 0.5) * 2, (ny - 0.5) * 2);
          const rDalam = Math.max(0.05, 1 - halus * 0.95);
          w = dist <= rDalam ? 1 : 1 - smoothstep01((dist - rDalam) / Math.max(0.05, 1.02 - rDalam));
        }
        if (balik) w = 1 - w;
        const idx = (y * tw + x) * 4;
        d[idx + 3] = Math.round(d[idx + 3] * w);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return c;
}

/**
 * Konversi koordinat kanvas ternormalisasi (nx, ny) ke koordinat lokal lapisan (lx, ly)
 * dengan memperhitungkan posisi, rotasi, dan ukuran lapisan.
 */
export function kanvasKeLokalLapisan(nx, ny, l, w, h) {
  const basis = Math.min(w, h);
  const drawW = Math.max(1, basis * (l.skala || 0.45));
  const drawH = Math.max(1, drawW / Math.max(0.05, l.rasio || 1));
  const px = nx * w - l.x * w;
  const py = ny * h - l.y * h;
  const rad = -((l.rotasi || 0) * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const rx = px * cos - py * sin;
  const ry = px * sin + py * cos;
  return {
    lx: (rx / drawW) + 0.5,
    ly: (ry / drawH) + 0.5,
  };
}

/* ════════════════════════════════════════════════════════════════
   F6.11: SCREENSHOT BEAUTIFIER & SMART MOCKUP (MESH + NOISE + 3D)
   ════════════════════════════════════════════════════════════════ */

function gambarRectBulatLokal(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function hexKeRgba(hex, alpha) {
  const s = String(hex || '#38bdf8').replace('#', '');
  const r = parseInt(s.slice(0, 2), 16) || 0;
  const g = parseInt(s.slice(2, 4), 16) || 0;
  const b = parseInt(s.slice(4, 6), 16) || 0;
  return `rgba(${r},${g},${b},${alpha})`;
}

export function gambarLatarMeshNoise(ctx, w, h, meshId = 'aurora', noisePct = 0) {
  const m = MESH_BINGKAI.find(x => x.id === meshId) || MESH_BINGKAI[0];
  ctx.fillStyle = m.dasar;
  ctx.fillRect(0, 0, w, h);

  const rMax = Math.hypot(w, h) * 0.65;
  const titik = [
    { x: w * 0.14, y: h * 0.18, c: m.c1, a: 0.85 },
    { x: w * 0.86, y: h * 0.22, c: m.c2, a: 0.82 },
    { x: w * 0.78, y: h * 0.84, c: m.c3, a: 0.78 },
    { x: w * 0.18, y: h * 0.82, c: m.c4, a: 0.75 },
  ];
  for (const t of titik) {
    if (typeof ctx.createRadialGradient === 'function') {
      const rg = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, rMax);
      rg.addColorStop(0, hexKeRgba(t.c, t.a));
      rg.addColorStop(0.55, hexKeRgba(t.c, t.a * 0.35));
      rg.addColorStop(1, hexKeRgba(t.c, 0));
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    }
  }

  /* Film noise deterministik ringan agar Mesh Gradient terlihat taktil & anti-banding */
  const nKuat = jepit(noisePct ?? 0, 0, 100);
  if (nKuat > 0) {
    let img;
    try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
    const d = img.data;
    const amp = (nKuat / 100) * 32;
    let seed = 133791;
    for (let i = 0; i < d.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = (((seed >>> 16) & 255) / 127.5 - 1) * amp;
      d[i]     = jepit(Math.round(d[i] + v), 0, 255);
      d[i + 1] = jepit(Math.round(d[i + 1] + v), 0, 255);
      d[i + 2] = jepit(Math.round(d[i + 2] + v), 0, 255);
    }
    ctx.putImageData(img, 0, 0);
  }
}

export function adalahJenisMockup(jenis) {
  return jenis === 'mockup-browser' || jenis === 'mockup-ponsel' || jenis === 'mockup-kartu3d';
}

/**
 * Menggambar jendela Browser macOS, Ponsel Minimalis, atau Kartu Perspektif 3D
 * di atas kanvas latar (yang sudah diisi Mesh Gradient + Noise).
 */
export function gambarMockupBingkai(ctx, kanvasFoto, g, bingkai) {
  const jenis = bingkai.jenis;
  const sisi = Math.min(g.outW, g.outH);
  const kuatBay = bingkai.bayangan > 0 ? bingkai.bayangan : 65;

  if (jenis === 'mockup-browser') {
    const barH = g.headerH || Math.max(24, Math.round(g.fw * 0.055));
    const winX = g.fx;
    const winY = g.fy - barH;
    const winW = g.fw;
    const winH = g.fh + barH;
    const rad = Math.max(8, Math.round((bingkai.sudut || 12) / 100 * Math.min(winW, winH) * 0.35));

    /* Bayangan melayang macOS */
    ctx.save();
    ctx.shadowColor = `rgba(0,0,0,${(0.22 + (kuatBay / 100) * 0.38).toFixed(3)})`;
    ctx.shadowBlur = Math.max(14, Math.round(sisi * 0.055));
    ctx.shadowOffsetY = Math.max(6, Math.round(sisi * 0.022));
    ctx.fillStyle = '#1e2028';
    gambarRectBulatLokal(ctx, winX, winY, winW, winH, rad);
    ctx.fill();
    ctx.restore();

    /* Clip keseluruhan jendela */
    ctx.save();
    gambarRectBulatLokal(ctx, winX, winY, winW, winH, rad);
    ctx.clip();

    /* Header bilah macOS */
    ctx.fillStyle = '#20232b';
    ctx.fillRect(winX, winY, winW, barH);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(winX, winY + barH - 1, winW, 1);

    /* 3 Lampu lalu lintas macOS */
    const dotR = Math.max(3, Math.round(barH * 0.19));
    const dotY = winY + barH * 0.5;
    const dotStart = winX + Math.max(12, Math.round(barH * 0.52));
    const warnaDot = ['#ff5f56', '#ffbd2e', '#27c93f'];
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.fillStyle = warnaDot[k];
      if (typeof ctx.arc === 'function') ctx.arc(dotStart + k * dotR * 3.1, dotY, dotR, 0, Math.PI * 2);
      ctx.fill();
    }

    /* Kapsul bilah alamat URL */
    const urlW = Math.min(winW * 0.48, Math.max(90, winW * 0.36));
    const urlH = Math.max(14, Math.round(barH * 0.56));
    const urlX = winX + (winW - urlW) / 2;
    const urlY = winY + (barH - urlH) / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    gambarRectBulatLokal(ctx, urlX, urlY, urlW, urlH, urlH / 2);
    ctx.fill();

    const urlTeks = (bingkai.teksJudul || '').trim() || 'hara.app';
    ctx.fillStyle = 'rgba(241,245,249,0.78)';
    ctx.font = `500 ${Math.max(9, Math.round(urlH * 0.58))}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (typeof ctx.fillText === 'function') ctx.fillText(urlTeks, winX + winW / 2, dotY);

    /* Isi foto/screenshot */
    ctx.drawImage(kanvasFoto, g.fx, g.fy, g.fw, g.fh);
    ctx.restore();

    /* Outline kaca tipis jendela */
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(1, Math.round(sisi * 0.002));
    gambarRectBulatLokal(ctx, winX, winY, winW, winH, rad);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (jenis === 'mockup-ponsel') {
    const bezel = Math.max(8, Math.round(Math.min(g.fw, g.fh) * 0.042));
    const bodyX = g.fx - bezel;
    const bodyY = g.fy - bezel;
    const bodyW = g.fw + bezel * 2;
    const bodyH = g.fh + bezel * 2;
    const radLuar = Math.max(16, Math.round(Math.min(bodyW, bodyH) * 0.11));
    const radDalam = Math.max(10, radLuar - bezel * 0.65);

    /* Bayangan bodi ponsel */
    ctx.save();
    ctx.shadowColor = `rgba(0,0,0,${(0.28 + (kuatBay / 100) * 0.4).toFixed(3)})`;
    ctx.shadowBlur = Math.max(18, Math.round(sisi * 0.065));
    ctx.shadowOffsetY = Math.max(8, Math.round(sisi * 0.028));
    ctx.fillStyle = '#0f1014';
    gambarRectBulatLokal(ctx, bodyX, bodyY, bodyW, bodyH, radLuar);
    ctx.fill();
    ctx.restore();

    /* Bingkai titanium luar */
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(1.5, Math.round(bezel * 0.16));
    gambarRectBulatLokal(ctx, bodyX, bodyY, bodyW, bodyH, radLuar);
    ctx.stroke();
    ctx.restore();

    /* Layar foto terpotong sudut membulat */
    ctx.save();
    gambarRectBulatLokal(ctx, g.fx, g.fy, g.fw, g.fh, radDalam);
    ctx.clip();
    ctx.drawImage(kanvasFoto, g.fx, g.fy, g.fw, g.fh);

    /* Dynamic Island pill di puncak layar */
    const pillW = Math.max(28, Math.round(g.fw * 0.28));
    const pillH = Math.max(8, Math.round(g.fw * 0.072));
    const pillX = g.fx + (g.fw - pillW) / 2;
    const pillY = g.fy + Math.max(6, Math.round(g.fw * 0.028));
    ctx.fillStyle = '#09090b';
    gambarRectBulatLokal(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  /* 'mockup-kartu3d': Kartu Perspektif 3D dengan proyeksi strip vertikal + specular highlight */
  const rad = Math.max(10, Math.round((bingkai.sudut || 14) / 100 * Math.min(g.fw, g.fh) * 0.35));
  const kartu = document.createElement('canvas');
  kartu.width = Math.max(2, g.fw);
  kartu.height = Math.max(2, g.fh);
  const kctx = kartu.getContext('2d');
  if (kctx) {
    kctx.save();
    gambarRectBulatLokal(kctx, 0, 0, kartu.width, kartu.height, rad);
    kctx.clip();
    kctx.drawImage(kanvasFoto, 0, 0, kartu.width, kartu.height);
    /* Kilau kaca halus diagonal di kartu 3D */
    if (typeof kctx.createLinearGradient === 'function') {
      const sheen = kctx.createLinearGradient(0, 0, kartu.width, kartu.height);
      sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
      sheen.addColorStop(0.35, 'rgba(255,255,255,0.04)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.14)');
      kctx.fillStyle = sheen;
      kctx.fillRect(0, 0, kartu.width, kartu.height);
    }
    kctx.restore();
  }

  /* Bayangan lembut di belakang kartu miring */
  const tiltY = Math.round(g.fh * 0.09);
  const skalaSisiKanan = 0.84;
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${(0.24 + (kuatBay / 100) * 0.25).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(g.fx + 10, g.fy + 16);
  ctx.lineTo(g.fx + g.fw + 6, g.fy + tiltY + 14);
  ctx.lineTo(g.fx + g.fw + 6, g.fy + tiltY + g.fh * skalaSisiKanan + 14);
  ctx.lineTo(g.fx + 10, g.fy + g.fh + 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  /* Render proyeksi perspektif 3D dengan irisan vertikal tipis (presisi & kompatibel penuh) */
  const slices = Math.min(180, Math.max(24, Math.round(g.fw / 3)));
  const srcStep = kartu.width / slices;
  const dstStep = g.fw / slices;
  for (let s = 0; s < slices; s++) {
    const t = s / slices;
    const hSlice = g.fh * (1 - (1 - skalaSisiKanan) * t);
    const ySlice = g.fy + (g.fh - hSlice) * 0.5 + (t - 0.5) * tiltY * 0.45;
    const xDst = g.fx + s * dstStep;
    ctx.drawImage(
      kartu,
      s * srcStep, 0, Math.max(1, srcStep + 0.5), kartu.height,
      xDst, ySlice, dstStep + 0.8, hSlice
    );
  }
}

/* ════════════════════════════════════════════════════════════════
   F6.12: CANVAS EXTEND / OUTPAINT FILL (CERMIN HALUS, WARNA TEPI, BLUR)
   ════════════════════════════════════════════════════════════════ */

function rataRataTepiFoto(kanvasFoto) {
  const ctx = kanvasFoto.getContext('2d', { willReadFrequently: true });
  const fallback = { atas: '#1f2937', bawah: '#111827', kiri: '#1f2937', kanan: '#111827' };
  if (!ctx) return fallback;
  const w = kanvasFoto.width, h = kanvasFoto.height;
  let d;
  try { d = ctx.getImageData(0, 0, w, h).data; } catch { return fallback; }

  const avgRect = (x0, y0, x1, y1) => {
    let r = 0, g = 0, b = 0, c = 0;
    const stepX = Math.max(1, Math.floor((x1 - x0) / 32));
    const stepY = Math.max(1, Math.floor((y1 - y0) / 32));
    for (let y = y0; y <= y1; y += stepY) {
      for (let x = x0; x <= x1; x += stepX) {
        const i = (y * w + x) * 4;
        r += d[i]; g += d[i + 1]; b += d[i + 2]; c++;
      }
    }
    if (!c) return '#1f2937';
    return `rgb(${Math.round(r / c)},${Math.round(g / c)},${Math.round(b / c)})`;
  };

  const tH = Math.max(1, Math.min(8, Math.floor(h * 0.04)));
  const tW = Math.max(1, Math.min(8, Math.floor(w * 0.04)));
  return {
    atas:  avgRect(0, 0, w - 1, tH),
    bawah: avgRect(0, h - 1 - tH, w - 1, h - 1),
    kiri:  avgRect(0, 0, tW, h - 1),
    kanan: avgRect(w - 1 - tW, 0, w - 1, h - 1),
  };
}

/**
 * Mengisi area perluasan kanvas di luar (g.fx, g.fy, g.fw, g.fh) secara mulus
 * menggunakan mode: 'cermin' (mirror reflection), 'tepi' (edge color gradient), atau 'blur' (blur blend).
 */
export function gambarOutpaintFill(ctx, kanvasFoto, g, mode, buatBuramFn) {
  const { outW, outH, fx, fy, fw, fh } = g;

  if (mode === 'tepi') {
    const warna = rataRataTepiFoto(kanvasFoto);
    const perluasVertikal = outH - fh >= outW - fw;
    if (typeof ctx.createLinearGradient === 'function') {
      if (perluasVertikal) {
        const gv = ctx.createLinearGradient(0, 0, 0, outH);
        gv.addColorStop(0, warna.atas);
        gv.addColorStop(1, warna.bawah);
        ctx.fillStyle = gv;
        ctx.fillRect(0, 0, outW, outH);
      } else {
        const gh = ctx.createLinearGradient(0, 0, outW, 0);
        gh.addColorStop(0, warna.kiri);
        gh.addColorStop(1, warna.kanan);
        ctx.fillStyle = gh;
        ctx.fillRect(0, 0, outW, outH);
      }
    } else {
      ctx.fillStyle = perluasVertikal ? warna.atas : warna.kiri;
      ctx.fillRect(0, 0, outW, outH);
    }
    return;
  }

  if (mode === 'cermin') {
    /* Isi 3×3 ubin cermin simetris mengelilingi foto sehingga tepi selalu menyambung kontinu! */
    const sumber = typeof buatBuramFn === 'function' ? buatBuramFn(kanvasFoto, 'sensor-blur', 38) : kanvasFoto;
    const posisiX = [-1, 0, 1];
    const posisiY = [-1, 0, 1];
    for (const ty of posisiY) {
      for (const tx of posisiX) {
        if (tx === 0 && ty === 0) continue;
        ctx.save();
        const cx = fx + tx * fw + fw / 2;
        const cy = fy + ty * fh + fh / 2;
        ctx.translate(cx, cy);
        ctx.scale(tx !== 0 ? -1 : 1, ty !== 0 ? -1 : 1);
        ctx.drawImage(sumber, -fw / 2, -fh / 2, fw, fh);
        ctx.restore();
      }
    }
    /* Vinyet lembut sangat halus agar fokus tetap di foto utama */
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.fillRect(0, 0, outW, outH);
    return;
  }

  /* 'blur': Latar Blur Menyatu penuh */
  const buram = typeof buatBuramFn === 'function' ? buatBuramFn(kanvasFoto, 'sensor-blur', 88) : kanvasFoto;
  const scale = Math.max(outW / Math.max(1, buram.width), outH / Math.max(1, buram.height));
  const dw = buram.width * scale;
  const dh = buram.height * scale;
  ctx.drawImage(buram, (outW - dw) / 2, (outH - dh) / 2, dw, dh);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.fillRect(0, 0, outW, outH);
}

/* ════════════════════════════════════════════════════════════════
   F6.13: BENTUK VEKTOR KUSTOM SVG & GENERATOR QR CODE OFFLINE NYATA
   ════════════════════════════════════════════════════════════════ */

function svgKeDataUrl(svg) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export function buatDataUrlBentukVektor(opsi = {}) {
  const jenis = opsi.jenis || 'bintang';
  const isi = opsi.warnaIsi || '#3b82f6';
  const garis = opsi.warnaGaris || '#ffffff';
  const tebal = jepit(opsi.tebalGaris ?? 4, 0, 16);
  const strokeAttr = tebal > 0 ? `stroke="${garis}" stroke-width="${tebal}" stroke-linejoin="round" stroke-linecap="round"` : 'stroke="none"';

  let w = 240, h = 240, body = '';
  if (jenis === 'badge') {
    /* Lencana bergerigi 12 sudut */
    const pts = [];
    for (let i = 0; i < 24; i++) {
      const r = i % 2 === 0 ? 104 : 88;
      const a = (i * Math.PI) / 12 - Math.PI / 2;
      pts.push(`${(120 + Math.cos(a) * r).toFixed(1)},${(120 + Math.sin(a) * r).toFixed(1)}`);
    }
    body = `<polygon points="${pts.join(' ')}" fill="${isi}" ${strokeAttr}/>`;
  } else if (jenis === 'bintang') {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 106 : 44;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      pts.push(`${(120 + Math.cos(a) * r).toFixed(1)},${(120 + Math.sin(a) * r).toFixed(1)}`);
    }
    body = `<polygon points="${pts.join(' ')}" fill="${isi}" ${strokeAttr}/>`;
  } else if (jenis === 'pil') {
    w = 320; h = 120;
    body = `<rect x="12" y="16" width="296" height="88" rx="44" fill="${isi}" ${strokeAttr}/>`;
  } else if (jenis === 'garis') {
    w = 320; h = 64;
    const sw = Math.max(6, tebal * 2 || 10);
    body = `<line x1="18" y1="32" x2="302" y2="32" stroke="${isi}" stroke-width="${sw}" stroke-linecap="round"/>`;
  } else if (jenis === 'panah') {
    w = 320; h = 140;
    body = `<path d="M20 82 Q130 22 268 62" fill="none" stroke="${isi}" stroke-width="${Math.max(8, tebal * 2 || 12)}" stroke-linecap="round"/>`
      + `<path d="M236 30 L282 64 L232 94" fill="none" stroke="${isi}" stroke-width="${Math.max(8, tebal * 2 || 12)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else if (jenis === 'heksagon') {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      pts.push(`${(120 + Math.cos(a) * 102).toFixed(1)},${(120 + Math.sin(a) * 102).toFixed(1)}`);
    }
    body = `<polygon points="${pts.join(' ')}" fill="${isi}" ${strokeAttr}/>`;
  } else if (jenis === 'lingkaran') {
    body = `<circle cx="120" cy="120" r="100" fill="${isi}" ${strokeAttr}/>`;
  } else {
    body = `<rect x="20" y="20" width="200" height="200" rx="26" fill="${isi}" ${strokeAttr}/>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`;
  return { dataUrl: svgKeDataUrl(svg), rasio: w / h };
}

/* ── Encoder QR Code ISO/IEC 18004 Offline Murni (Versi 1–6, Byte Mode, ECC Level M) ── */
const QR_VER_M = [
  null,
  { size: 21, dataCw: 16,  ecCw: 10, blocks: 1, align: [] },
  { size: 25, dataCw: 28,  ecCw: 16, blocks: 1, align: [6, 18] },
  { size: 29, dataCw: 44,  ecCw: 26, blocks: 1, align: [6, 22] },
  { size: 33, dataCw: 64,  ecCw: 18, blocks: 2, align: [6, 26] },
  { size: 37, dataCw: 86,  ecCw: 24, blocks: 2, align: [6, 30] },
  { size: 41, dataCw: 108, ecCw: 16, blocks: 4, align: [6, 34] },
];

/* GF(256) dengan polinomial primitif x^8 + x^4 + x^3 + x^2 + 1 (0x11d) */
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  return (a === 0 || b === 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGenerator(deg) {
  let poly = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecLen) {
  const gen = rsGenerator(ecLen);
  const rem = new Uint8Array(ecLen);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    for (let j = 0; j < ecLen - 1; j++) rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
    rem[ecLen - 1] = gfMul(gen[ecLen], factor);
  }
  return Array.from(rem);
}

function qrFormatBits(maskId) {
  /* Level M = 00 (2 bit), maskId = 0..7 (3 bit) -> BCH(15,5) + XOR 0x5412 */
  const data = (0 << 3) | (maskId & 7);
  let d = data << 10;
  for (let i = 4; i >= 0; i--) {
    if (d & (1 << (i + 10))) d ^= 0x537 << i;
  }
  return ((data << 10) | d) ^ 0x5412;
}

function encodeUtf8Bytes(str) {
  if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(str));
  const out = [];
  for (let i = 0; i < str.length; i++) out.push(str.charCodeAt(i) & 0xff);
  return out;
}

/**
 * Menghasilkan matriks QR Code standar ISO/IEC 18004 (boolean[][]) ukuran N×N (21..41).
 * Dapat langsung dipindai kamera ponsel / pemindai QR sungguhan.
 */
export function buatMatriksQr(teks) {
  const str = String(teks || 'https://hara.app').slice(0, 100);
  const bytes = encodeUtf8Bytes(str);
  let ver = 1;
  while (ver < 6 && bytes.length + 2 > QR_VER_M[ver].dataCw) ver++;
  const spec = QR_VER_M[ver];
  const maxBytes = spec.dataCw - 2;
  const payload = bytes.slice(0, maxBytes);

  /* 1. Aliran bit: Mode Byte (0100) + panjang (8 bit) + byte UTF-8 + terminator + padding */
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(payload.length, 8);
  for (const b of payload) pushBits(b, 8);
  const totalDataBits = spec.dataCw * 8;
  for (let i = 0; i < 4 && bits.length < totalDataBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCw = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let k = 0; k < 8; k++) byte = (byte << 1) | bits[i + k];
    dataCw.push(byte);
  }
  let padIdx = 0;
  while (dataCw.length < spec.dataCw) {
    dataCw.push(padIdx++ % 2 === 0 ? 0xec : 0x11);
  }

  /* 2. Bagi ke blok RS & interleave sesuai standar */
  const blkSize = spec.dataCw / spec.blocks;
  const dataBlocks = [];
  const ecBlocks = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = dataCw.slice(b * blkSize, (b + 1) * blkSize);
    dataBlocks.push(slice);
    ecBlocks.push(rsEncode(slice, spec.ecCw));
  }
  const codewords = [];
  for (let i = 0; i < blkSize; i++) {
    for (let b = 0; b < spec.blocks; b++) codewords.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.ecCw; i++) {
    for (let b = 0; b < spec.blocks; b++) codewords.push(ecBlocks[b][i]);
  }

  /* 3. Susun pola fungsi (Finder, Separator, Timing, Alignment, Dark Module, Format reserve) */
  const N = spec.size;
  const mod = Array.from({ length: N }, () => new Int8Array(N)); /* 0=kosong, 1=hitam, -1=putih */
  const isFunc = Array.from({ length: N }, () => new Uint8Array(N));
  const setFunc = (r, c, hitam) => {
    if (r < 0 || r >= N || c < 0 || c >= N) return;
    mod[r][c] = hitam ? 1 : -1;
    isFunc[r][c] = 1;
  };

  const gambarFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || r >= N || c < 0 || c >= N) continue;
        const dalam = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const hitam = dalam && (
          dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
          (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
        );
        setFunc(r, c, hitam);
      }
    }
  };
  gambarFinder(0, 0);
  gambarFinder(0, N - 7);
  gambarFinder(N - 7, 0);

  /* Alignment pattern (V2–V6) */
  for (const ar of spec.align) {
    for (const ac of spec.align) {
      if (isFunc[ar][ac]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const hitam = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(ar + dr, ac + dc, hitam);
        }
      }
    }
  }

  /* Timing pattern */
  for (let i = 8; i < N - 8; i++) {
    if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0);
    if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0);
  }

  /* Cadangkan area Format Info & pasang Dark Module */
  for (let i = 0; i <= 8; i++) {
    if (!isFunc[8][i]) isFunc[8][i] = 1;
    if (!isFunc[i][8]) isFunc[i][8] = 1;
  }
  for (let i = N - 8; i < N; i++) {
    isFunc[8][i] = 1;
    isFunc[i][8] = 1;
  }
  setFunc(N - 8, 8, true);

  /* 4. Isi bit data zig-zag dari kanan-bawah ke kiri */
  const allBits = [];
  for (const cw of codewords) {
    for (let k = 7; k >= 0; k--) allBits.push((cw >>> k) & 1);
  }
  let bitIdx = 0;
  let naik = true;
  for (let col = N - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < N; step++) {
      const r = naik ? (N - 1 - step) : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (isFunc[r][c]) continue;
        const b = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
        mod[r][c] = b ? 1 : -1;
      }
    }
    naik = !naik;
  }

  /* 5. Evaluasi 8 mask & pilih penalti terendah */
  const maskFn = [
    (r, c) => (r + c) % 2 === 0,
    (r)    => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2 + (r * c) % 3) === 0,
    (r, c) => (((r * c) % 2 + (r * c) % 3) % 2) === 0,
    (r, c) => (((r + c) % 2 + (r * c) % 3) % 2) === 0,
  ];

  const terapkanMask = (mId) => {
    const g = Array.from({ length: N }, (_, r) => {
      const row = new Uint8Array(N);
      for (let c = 0; c < N; c++) {
        let dark = mod[r][c] === 1;
        if (!isFunc[r][c] && maskFn[mId](r, c)) dark = !dark;
        row[c] = dark ? 1 : 0;
      }
      return row;
    });
    const fmt = qrFormatBits(mId);
    const fmtCoords1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    const fmtCoords2 = [
      [N - 1, 8], [N - 2, 8], [N - 3, 8], [N - 4, 8], [N - 5, 8], [N - 6, 8], [N - 7, 8],
      [8, N - 8], [8, N - 7], [8, N - 6], [8, N - 5], [8, N - 4], [8, N - 3], [8, N - 2], [8, N - 1],
    ];
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >>> (14 - i)) & 1;
      g[fmtCoords1[i][0]][fmtCoords1[i][1]] = bit;
      g[fmtCoords2[i][0]][fmtCoords2[i][1]] = bit;
    }
    return g;
  };

  let terbaik = null, skorMin = Infinity;
  for (let m = 0; m < 8; m++) {
    const g = terapkanMask(m);
    let skor = 0, gelap = 0;
    for (let r = 0; r < N; r++) {
      let run = 1;
      for (let c = 0; c < N; c++) {
        gelap += g[r][c];
        if (c > 0 && g[r][c] === g[r][c - 1]) {
          if (++run === 5) skor += 3;
          else if (run > 5) skor += 1;
        } else run = 1;
        if (r > 0 && c > 0 && g[r][c] === g[r - 1][c] && g[r][c] === g[r][c - 1] && g[r][c] === g[r - 1][c - 1]) {
          skor += 3;
        }
      }
    }
    const pct = Math.abs((gelap * 100) / (N * N) - 50);
    skor += Math.floor(pct / 5) * 10;
    if (skor < skorMin) { skorMin = skor; terbaik = g; }
  }

  return terbaik.map(row => Array.from(row, v => v === 1));
}

export function buatDataUrlQrCode(teks, opsi = {}) {
  const mat = buatMatriksQr(teks);
  const N = mat.length;
  const margin = jepit(opsi.margin ?? 3, 1, 6);
  const warnaDepan = opsi.warnaDepan || '#111827';
  const warnaLatar = opsi.warnaLatar || '#ffffff';
  const bulat = !!opsi.bulat;
  const total = N + margin * 2;
  const sel = 10;
  const ukuran = total * sel;

  const bentuk = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (!mat[r][c]) continue;
      const x = (c + margin) * sel;
      const y = (r + margin) * sel;
      if (bulat) {
        bentuk.push(`<rect x="${x + 0.6}" y="${y + 0.6}" width="${sel - 1.2}" height="${sel - 1.2}" rx="3.2" fill="${warnaDepan}"/>`);
      } else {
        bentuk.push(`<rect x="${x}" y="${y}" width="${sel}" height="${sel}" fill="${warnaDepan}"/>`);
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ukuran} ${ukuran}" width="${ukuran}" height="${ukuran}">`
    + `<rect width="${ukuran}" height="${ukuran}" rx="${Math.round(sel * 1.4)}" fill="${warnaLatar}"/>`
    + bentuk.join('')
    + `</svg>`;
  return { dataUrl: svgKeDataUrl(svg), ukuranModul: N };
}

/* ════════════════════════════════════════════════════════════════
   F6.14: IMPOR FONT LOKAL (FontFace API), PERATAAN 6-ARAH, & SNAP GUIDE
   ════════════════════════════════════════════════════════════════ */

const KUNCI_FONT_KUSTOM = 'hara_foto_font_v1';
const MAKS_FONT_KUSTOM = 6;
const fontTerdaftar = new Set();

export function muatDaftarFontKustom() {
  try {
    const raw = localStorage.getItem(KUNCI_FONT_KUSTOM);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter(f => f && f.id && f.nama && f.dataUrl) : [];
  } catch {
    return [];
  }
}

export async function daftarkanFontKeDokumen(entri) {
  if (!entri || !entri.family || !entri.dataUrl) return false;
  if (fontTerdaftar.has(entri.family)) return true;
  if (typeof FontFace === 'undefined' || !document.fonts) {
    fontTerdaftar.add(entri.family);
    return true;
  }
  try {
    const ff = new FontFace(entri.family, `url(${entri.dataUrl})`);
    await ff.load();
    document.fonts.add(ff);
    fontTerdaftar.add(entri.family);
    return true;
  } catch {
    return false;
  }
}

export function inisialisasiFontKustom() {
  const daftar = muatDaftarFontKustom();
  for (const f of daftar) daftarkanFontKeDokumen(f);
  return daftar;
}

export async function simpanFontKustom(namaBerkas, dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
    throw new Error('Format font tidak valid');
  }
  if (dataUrl.length > 900_000) {
    throw new Error('Ukuran font terlalu besar (maks 650 KB)');
  }
  const namaBersih = String(namaBerkas || 'Font Kustom')
    .replace(/\.(ttf|otf|woff2|woff)$/i, '')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .trim()
    .slice(0, 24) || 'Font Kustom';

  const id = 'cf_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
  const family = `HaraCustom_${id}`;
  const entri = { id: `custom:${id}`, nama: namaBersih, family, dataUrl };
  await daftarkanFontKeDokumen(entri);

  const daftar = muatDaftarFontKustom().filter(x => x.nama.toLowerCase() !== namaBersih.toLowerCase());
  daftar.unshift(entri);
  localStorage.setItem(KUNCI_FONT_KUSTOM, JSON.stringify(daftar.slice(0, MAKS_FONT_KUSTOM)));
  return entri;
}

export function hapusFontKustom(id) {
  const baru = muatDaftarFontKustom().filter(f => f.id !== id);
  try { localStorage.setItem(KUNCI_FONT_KUSTOM, JSON.stringify(baru)); } catch {}
  return baru;
}

export function cariFontKustom(fontId) {
  if (typeof fontId !== 'string' || !fontId.startsWith('custom:')) return null;
  return muatDaftarFontKustom().find(f => f.id === fontId) || null;
}

/**
 * F6.14b: Perataan 6-Arah (Kiri, Tengah-H, Kanan, Atas, Tengah-V, Bawah)
 * Menggunakan dimensi kotak ternormalisasi { w, h } agar tepi item rata rapi tanpa terpotong.
 */
export function ratakanItem6Arah(item, arah, kotak = null) {
  if (!item) return { x: 0.5, y: 0.5 };
  const margin = 0.04;
  const halfW = kotak && Number.isFinite(kotak.w) ? Math.min(0.45, kotak.w * 0.5) : 0.1;
  const halfH = kotak && Number.isFinite(kotak.h) ? Math.min(0.45, kotak.h * 0.5) : 0.06;
  let x = item.x ?? 0.5;
  let y = item.y ?? 0.5;

  if (arah === 'kiri')     x = jepit(margin + halfW, 0.04, 0.5);
  if (arah === 'tengah-h') x = 0.5;
  if (arah === 'kanan')    x = jepit(1 - margin - halfW, 0.5, 0.96);
  if (arah === 'atas')     y = jepit(margin + halfH, 0.04, 0.5);
  if (arah === 'tengah-v') y = 0.5;
  if (arah === 'bawah')    y = jepit(1 - margin - halfH, 0.5, 0.96);

  return {
    x: Math.round(x * 10000) / 10000,
    y: Math.round(y * 10000) / 10000,
  };
}

/**
 * F6.14c: Smart Snap Guide Antar-Lapisan & Kanvas (Tengah 0.5, Sepertiga 1/3 & 2/3, dan x/y lapisan lain).
 */
export function hitungSnapPosisi(x, y, itemId, semuaItem = [], ambang = 0.018) {
  const targetX = [0.5, 1 / 3, 2 / 3];
  const targetY = [0.5, 1 / 3, 2 / 3];
  for (const it of semuaItem) {
    if (!it || it.id === itemId || it.tampil === false) continue;
    if (Number.isFinite(it.x)) targetX.push(it.x);
    if (Number.isFinite(it.y)) targetY.push(it.y);
  }

  let outX = x, outY = y;
  let snapX = null, snapY = null;
  let bestDx = ambang, bestDy = ambang;

  for (const tx of targetX) {
    const d = Math.abs(x - tx);
    if (d < bestDx) { bestDx = d; outX = tx; snapX = tx; }
  }
  for (const ty of targetY) {
    const d = Math.abs(y - ty);
    if (d < bestDy) { bestDy = d; outY = ty; snapY = ty; }
  }

  return { x: outX, y: outY, snapX, snapY };
}
