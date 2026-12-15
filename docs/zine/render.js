/* Studio Zine & Komik — Mesin Render Canvas 2D Resolusi Tinggi (Batch 1 Upgraded).
   - Fix font Canvas 2D nyata (FONT_BALON, tanpa var(--sans)!)
   - Poligon diagonal panel, gaya bingkai (solid, ganda, sketsa, bleed), Flip H/V, Rotasi, Cover/Contain
   - Sampul (Cover Zine typography) & nomor halaman otomatis
   - Tarik ujung ekor balon (ekorX/ekorY), bayangan, tebal garis & box hit-test akurat */

import {
  infoRasio, infoKertas, infoLayout, hitungRectPanel, fontCanvasBalon,
  PRESET_RISO, hitungSlotMiniZineA4, bangunPdfDariJpegPages, bangunZipStored,
} from './logika.js?v=20261215154837';

const cacheImg = new Map();

export function muatGambarZine(src) {
  if (!src) return Promise.resolve(null);
  if (cacheImg.has(src)) return cacheImg.get(src);
  const p = new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  cacheImg.set(src, p);
  if (cacheImg.size > 48) {
    const first = cacheImg.keys().next().value;
    cacheImg.delete(first);
  }
  return p;
}

function terapkanFilterPanel(ctx, x, y, w, h, filter, intensitas = 1) {
  if (!filter || filter === 'asli') return;
  const rx = Math.round(x), ry = Math.round(y), rw = Math.max(1, Math.round(w)), rh = Math.max(1, Math.round(h));
  let idata;
  try { idata = ctx.getImageData(rx, ry, rw, rh); } catch { return; }
  const d = idata.data;
  const k = Math.min(1.8, Math.max(0.2, Number(intensitas) || 1));
  const tulisMelaluiClip = (imgData) => {
    // putImageData mengabaikan ctx.clip(); gambar melalui kanvas sementara agar panel diagonal tetap terpotong rapi.
    if (typeof document === 'undefined') { ctx.putImageData(imgData, rx, ry); return; }
    const tmp = document.createElement('canvas');
    tmp.width = rw; tmp.height = rh;
    const tctx = tmp.getContext('2d');
    if (!tctx) { ctx.putImageData(imgData, rx, ry); return; }
    tctx.putImageData(imgData, 0, 0);
    ctx.drawImage(tmp, rx, ry);
  };
  if (filter === 'bw' || filter === 'tinta' || filter === 'posterize') {
    for (let i = 0; i < d.length; i += 4) {
      let g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (filter === 'tinta') {
        const th = Math.round(132 / k);
        g = g > th ? 250 : (g > th * 0.72 ? 128 : 18);
      } else if (filter === 'posterize') {
        const lv = Math.max(2, Math.round(4 / k + 1));
        g = Math.round((g / 255) * lv) * (255 / lv);
      } else {
        g = Math.min(255, Math.max(0, (g - 128) * (1.18 * k) + 128));
      }
      d[i] = d[i + 1] = d[i + 2] = g;
    }
    tulisMelaluiClip(idata);
    return;
  }
  if (filter === 'duotone') {
    for (let i = 0; i < d.length; i += 4) {
      const l = Math.min(1, Math.max(0, ((0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255 - 0.5) * k + 0.5));
      d[i] = Math.round(30 + l * 214);
      d[i + 1] = Math.round(78 + l * 96);
      d[i + 2] = Math.round(140 - l * 60);
    }
    tulisMelaluiClip(idata);
    return;
  }
  if (filter === 'sepia') {
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      d[i] = Math.min(255, (r * 0.393 + g * 0.769 + b * 0.189) * k + r * (1 - k));
      d[i + 1] = Math.min(255, (r * 0.349 + g * 0.686 + b * 0.168) * k + g * (1 - k));
      d[i + 2] = Math.min(255, (r * 0.272 + g * 0.534 + b * 0.131) * k + b * (1 - k));
    }
    tulisMelaluiClip(idata);
    return;
  }
  if (filter === 'halftone' || filter === 'cmyk') {
    const step = Math.max(6, Math.round(Math.min(rw, rh) / 62));
    ctx.fillStyle = '#FAF5EA';
    ctx.fillRect(rx, ry, rw, rh);
    for (let py = 0; py < rh; py += step) {
      for (let px = 0; px < rw; px += step) {
        const sx = Math.min(rw - 1, px + (step >> 1));
        const sy = Math.min(rh - 1, py + (step >> 1));
        const idx = (sy * rw + sx) * 4;
        const r = d[idx] / 255, g = d[idx + 1] / 255, b = d[idx + 2] / 255;
        if (filter === 'halftone') {
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          const rad = (1 - luma) * step * 0.56 * k;
          if (rad < 0.7) continue;
          ctx.fillStyle = '#1B1A18';
          ctx.beginPath();
          ctx.arc(rx + px + step * 0.5, ry + py + step * 0.5, rad, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Simulasi halftone CMYK offset dot
          const dots = [
            [(1 - r) * step * 0.45 * k, 'rgba(0,164,228,0.68)', 0, 0],
            [(1 - g) * step * 0.45 * k, 'rgba(232,62,140,0.68)', step * 0.22, step * 0.12],
            [(1 - b) * step * 0.45 * k, 'rgba(244,200,32,0.72)', -step * 0.18, step * 0.2],
          ];
          for (const [rad, col, ox, oy] of dots) {
            if (rad < 0.7) continue;
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(rx + px + step * 0.5 + ox, ry + py + step * 0.5 + oy, rad, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  }
}

function gambarSpeedline(ctx, r, jenis) {
  if (!jenis || jenis === 'tidak') return;
  ctx.save();
  ctx.strokeStyle = 'rgba(24,24,22,0.42)';
  if (jenis === 'radial') {
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const maxR = Math.hypot(r.w, r.h) * 0.65;
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2;
      const inR = maxR * (0.34 + ((i * 37) % 10) * 0.02);
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inR, cy + Math.sin(a) * inR);
      ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 24; i++) {
      const py = r.y + (i / 24) * r.h;
      const len = r.w * (0.28 + ((i * 19) % 7) * 0.06);
      const sx = (i % 2 === 0) ? r.x : r.x + r.w - len;
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(sx, py);
      ctx.lineTo(sx + len, py);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function gambarSketsaPanel(ctx, r, sketsa) {
  if (!Array.isArray(sketsa) || !sketsa.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const g of sketsa) {
    if (!g?.pts || g.pts.length < 2) continue;
    ctx.strokeStyle = g.warna || '#181816';
    ctx.lineWidth = g.tebal || 3;
    ctx.beginPath();
    g.pts.forEach(([nx, ny], i) => {
      const px = r.x + nx * r.w;
      const py = r.y + ny * r.h;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  ctx.restore();
}

function gambarStiker(ctx, st, W, H) {
  const cx = st.x * W;
  const cy = st.y * H;
  const sz = st.ukuran * Math.min(W, H);
  ctx.save();
  ctx.translate(cx, cy);
  if (st.rotasi) ctx.rotate((st.rotasi * Math.PI) / 180);
  ctx.fillStyle = st.warna || '#F4A261';
  ctx.strokeStyle = '#181816';
  ctx.lineWidth = Math.max(2, sz * 0.06);
  if (st.jenis === 'burst') {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const rr = i % 2 === 0 ? sz * 0.58 : sz * 0.28;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (st.jenis === 'hati') {
    ctx.beginPath();
    ctx.moveTo(0, sz * 0.35);
    ctx.bezierCurveTo(-sz * 0.65, -sz * 0.1, -sz * 0.5, -sz * 0.62, 0, -sz * 0.22);
    ctx.bezierCurveTo(sz * 0.5, -sz * 0.62, sz * 0.65, -sz * 0.1, 0, sz * 0.35);
    ctx.fill(); ctx.stroke();
  } else if (st.jenis === 'selotip') {
    ctx.globalAlpha = 0.78;
    ctx.fillRect(-sz * 0.85, -sz * 0.22, sz * 1.7, sz * 0.44);
    ctx.strokeStyle = 'rgba(24,24,22,0.22)';
    ctx.strokeRect(-sz * 0.85, -sz * 0.22, sz * 1.7, sz * 0.44);
  } else if (st.jenis === 'emosi') {
    ctx.strokeStyle = st.warna || '#D62828';
    ctx.lineWidth = Math.max(3, sz * 0.11);
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(sx * sz * 0.14, sy * sz * 0.42);
      ctx.quadraticCurveTo(sx * sz * 0.14, sy * sz * 0.14, sx * sz * 0.42, sy * sz * 0.14);
      ctx.stroke();
    }
  } else {
    ctx.font = `900 ${Math.round(sz)}px Impact, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glyph = st.jenis === 'tanya' ? '?' : '!';
    ctx.strokeText(glyph, 0, 0);
    ctx.fillText(glyph, 0, 0);
  }
  ctx.restore();
}

function terapkanGrainKertas(ctx, W, H, level) {
  if (!level || level <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(0.28, (level / 100) * 0.25);
  ctx.fillStyle = '#1E1D1B';
  const count = Math.round((level / 100) * 900);
  let seed = 4219;
  for (let i = 0; i < count; i++) {
    seed = (seed * 16807) % 2147483647;
    const x = (seed % W);
    seed = (seed * 16807) % 2147483647;
    const y = (seed % H);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
}

function terapkanRiso(ctx, W, H, presetId) {
  const p = PRESET_RISO.find(x => x.id === presetId);
  if (!p || !p.c1) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = p.c1;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = p.c2;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function pathRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function pathPoly(ctx, pts, W, H, pad) {
  const aw = W - pad * 2;
  const ah = H - pad * 2;
  ctx.beginPath();
  pts.forEach(([fx, fy], i) => {
    const px = pad + fx * aw;
    const py = pad + fy * ah;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
}

function gambarBingkai(ctx, style, border, warna) {
  if (style === 'bleed' || border <= 0) return;
  ctx.strokeStyle = warna;
  ctx.lineWidth = border;
  ctx.stroke();
  if (style === 'ganda') {
    ctx.lineWidth = Math.max(1, border * 0.35);
    ctx.save();
    ctx.translate(3, 3);
    ctx.stroke();
    ctx.restore();
  } else if (style === 'sketsa') {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = Math.max(1, border * 0.65);
    ctx.translate(-1.5, 1.5);
    ctx.stroke();
    ctx.translate(3, -2.5);
    ctx.stroke();
    ctx.restore();
  }
}

function pecahBarisTeks(ctx, teks, maksLebar) {
  const paragraf = String(teks || '').split(/\n/);
  const baris = [];
  for (const pg of paragraf) {
    const kata = pg.split(/\s+/).filter(Boolean);
    if (!kata.length) { baris.push(''); continue; }
    let cur = kata[0];
    for (let i = 1; i < kata.length; i++) {
      const tes = `${cur} ${kata[i]}`;
      if (ctx.measureText(tes).width <= maksLebar) cur = tes;
      else { baris.push(cur); cur = kata[i]; }
    }
    baris.push(cur);
  }
  return baris.length ? baris : [''];
}

function gambarBalon(ctx, b, W, H, terpilih = false, skala = 1) {
  const cx = b.x * W;
  const cy = b.y * H;
  const maxW = b.lebar * W;
  const fs = b.ukuranFont * skala;
  const lw = (Number.isFinite(b.tebalGaris) ? b.tebalGaris : 3.2) * skala;
  const rotRad = ((b.rotasi || 0) * Math.PI) / 180;

  ctx.save();
  ctx.translate(cx, cy);
  if (rotRad) ctx.rotate(rotRad);
  ctx.font = fontCanvasBalon({ ...b, ukuranFont: Math.max(8, Math.round(fs)) });

  if (b.jenis === 'sfx') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2 * skala, lw * 2 || fs * 0.16);
    ctx.strokeStyle = '#181816';
    const tw = ctx.measureText(b.teks).width;
    if (b.bayangan !== false) {
      ctx.fillStyle = '#181816';
      ctx.fillText(b.teks, 4 * skala, 4 * skala);
    }
    if (lw > 0) ctx.strokeText(b.teks, 0, 0);
    ctx.fillStyle = b.warnaTeks || '#E63946';
    ctx.fillText(b.teks, 0, 0);
    const halfW = tw / 2 + 14 * skala;
    const halfH = fs * 0.76;
    if (terpilih) {
      ctx.strokeStyle = '#3F6F5B';
      ctx.lineWidth = Math.max(1.5, 2 * skala);
      ctx.setLineDash([6 * skala, 4 * skala]);
      ctx.strokeRect(-halfW, -halfH, halfW * 2, halfH * 2);
    }
    ctx.restore();
    return { id: b.id, cx, cy, halfW, halfH, tailTip: null, skala };
  }

  const padX = (b.jenis === 'narasi' ? 18 : 24) * skala;
  const padY = (b.jenis === 'narasi' ? 12 : 16) * skala;
  const lines = pecahBarisTeks(ctx, b.teks, Math.max(36 * skala, maxW - padX * 2));
  const lh = fs * 1.24;
  let textW = 60 * skala;
  for (const l of lines) textW = Math.max(textW, ctx.measureText(l).width);
  const bw = textW + padX * 2;
  const bh = lines.length * lh + padY * 2;

  ctx.fillStyle = b.warnaBg || '#FFFFFF';
  ctx.strokeStyle = '#181816';
  ctx.lineWidth = lw;

  let tailTip = null;
  let tailLocal = null;
  if (b.jenis === 'narasi') {
    if (b.bayangan !== false) {
      ctx.fillStyle = '#181816';
      ctx.fillRect(-bw / 2 + 4 * skala, -bh / 2 + 4 * skala, bw, bh);
    }
    ctx.fillStyle = b.warnaBg || '#FFF6D6';
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    if (lw > 0) ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
  } else if (b.jenis === 'teriak') {
    const spikes = 14;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (i * Math.PI) / spikes;
      const radMul = i % 2 === 0 ? 1.18 : 0.86;
      const px = Math.cos(ang) * (bw * 0.62) * radMul;
      const py = Math.sin(ang) * (bh * 0.68) * radMul;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    if (lw > 0) ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 0, bw * 0.56, bh * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    if (lw > 0) ctx.stroke();
    if (b.ekor !== 'tanpa') {
      const defDx = b.ekor === 'kiri' ? -bw * 0.22 : (b.ekor === 'kanan' ? bw * 0.22 : 0);
      const defTx = b.ekor === 'kiri' ? -bw * 0.34 : (b.ekor === 'kanan' ? bw * 0.34 : 0);
      const tx = Number.isFinite(b.ekorX) ? b.ekorX * skala : defTx;
      const ty = Number.isFinite(b.ekorY) ? b.ekorY * skala : bh * 0.82;
      tailLocal = { x: tx, y: ty };
      const cosR = Math.cos(rotRad), sinR = Math.sin(rotRad);
      tailTip = { x: cx + tx * cosR - ty * sinR, y: cy + tx * sinR + ty * cosR };
      if (b.jenis === 'dialog') {
        const twBase = 11 * skala;
        ctx.beginPath();
        ctx.moveTo(defDx - twBase, bh * 0.44);
        ctx.lineTo(tx, ty);
        ctx.lineTo(defDx + twBase, bh * 0.44);
        ctx.closePath();
        ctx.fill();
        if (lw > 0) {
          ctx.beginPath();
          ctx.moveTo(defDx - twBase, bh * 0.47);
          ctx.lineTo(tx, ty);
          ctx.lineTo(defDx + twBase, bh * 0.47);
          ctx.stroke();
        }
      } else {
        for (const [frac, rr] of [[0.65, 7 * skala], [0.95, 4.5 * skala]]) {
          ctx.beginPath();
          ctx.arc(defDx + (tx - defDx) * frac, bh * 0.46 + (ty - bh * 0.46) * frac, rr, 0, Math.PI * 2);
          ctx.fill();
          if (lw > 0) ctx.stroke();
        }
      }
    }
  }

  ctx.fillStyle = b.warnaTeks || '#181816';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const y0 = -((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => ctx.fillText(l, 0, y0 + i * lh));

  const halfW = bw * 0.6;
  const halfH = bh * 0.64;
  if (terpilih) {
    ctx.strokeStyle = '#3F6F5B';
    ctx.lineWidth = Math.max(1.5, 2 * skala);
    ctx.setLineDash([6 * skala, 4 * skala]);
    ctx.strokeRect(-halfW, -halfH, halfW * 2, halfH * 2);
    if (tailLocal) {
      ctx.setLineDash([]);
      ctx.fillStyle = '#3F6F5B';
      ctx.beginPath();
      ctx.arc(tailLocal.x, tailLocal.y, Math.max(6, 8 * skala), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.5, 2 * skala);
      ctx.stroke();
    }
  }
  ctx.restore();
  return { id: b.id, cx, cy, halfW, halfH, tailTip, skala };
}

export async function renderHalamanZineKeKanvas(canvas, proyek, halamanIdx = 0, opsi = {}) {
  const rasio = infoRasio(proyek.rasio);
  const kertas = infoKertas(proyek.kertas);
  const W = opsi.lebar || rasio.w;
  const H = Math.round((W * rasio.h) / rasio.w);
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { W, H, rects: [], balonBoxes: [] };

  const hal = proyek.halaman[halamanIdx] || proyek.halaman[0];
  const lay = infoLayout(hal.layoutId);
  ctx.fillStyle = kertas.bg;
  ctx.fillRect(0, 0, W, H);

  const skala = W / rasio.w;
  const bleed = proyek.gayaBingkai === 'bleed';
  const gutter = bleed ? 0 : Math.round(proyek.gutter * skala);
  const pad = bleed ? 0 : Math.round(28 * skala);
  const border = bleed ? 0 : Math.round(proyek.border * skala);
  const radius = bleed ? 0 : Math.round(proyek.radius * skala);
  const rects = hitungRectPanel(hal.layoutId, W, H, gutter, pad);

  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    const poly = Array.isArray(lay.polys) ? lay.polys[i] : null;
    const p = hal.panel[i] || {};
    ctx.save();
    if (poly) pathPoly(ctx, poly, W, H, pad);
    else pathRoundedRect(ctx, r.x, r.y, r.w, r.h, radius);
    ctx.clip();

    ctx.fillStyle = proyek.kertas === 'gelap' ? '#24242A' : '#EFECE6';
    ctx.fillRect(r.x, r.y, r.w, r.h);

    if (p.src) {
      const img = await muatGambarZine(p.src);
      if (img && img.width > 0 && img.height > 0) {
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        const fitFn = p.fitMode === 'contain' ? Math.min : Math.max;
        const baseScale = fitFn(r.w / iw, r.h / ih) * (p.zoom || 1);
        const dw = iw * baseScale;
        const dh = ih * baseScale;
        const cx = r.x + r.w / 2 + (p.panX || 0) * Math.max(0, (dw - r.w) / 2 + r.w * 0.2);
        const cy = r.y + r.h / 2 + (p.panY || 0) * Math.max(0, (dh - r.h) / 2 + r.h * 0.2);
        ctx.save();
        ctx.translate(cx, cy);
        if (p.rotasi) ctx.rotate((p.rotasi * Math.PI) / 180);
        ctx.scale(p.flipX ? -1 : 1, p.flipY ? -1 : 1);
        ctx.imageSmoothingEnabled = p.sumber !== 'pixel';
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        ctx.imageSmoothingEnabled = true;
        ctx.restore();
        if (p.filter && p.filter !== 'asli') {
          terapkanFilterPanel(ctx, r.x, r.y, r.w, r.h, p.filter, p.intensitasFilter ?? 1);
        }
      }
    } else if (!opsi.untukEkspor) {
      ctx.fillStyle = proyek.kertas === 'gelap' ? 'rgba(255,255,255,0.32)' : 'rgba(24,24,22,0.32)';
      ctx.font = `600 ${Math.max(13, Math.round(18 * skala))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+ Panel ${i + 1}`, r.x + r.w / 2, r.y + r.h / 2);
    }
    if (p.speedline && p.speedline !== 'tidak') gambarSpeedline(ctx, r, p.speedline);
    if (Array.isArray(p.sketsa) && p.sketsa.length) gambarSketsaPanel(ctx, r, p.sketsa);
    ctx.restore();

    ctx.save();
    if (poly) pathPoly(ctx, poly, W, H, pad);
    else pathRoundedRect(ctx, r.x, r.y, r.w, r.h, radius);
    const aktifPanel = opsi.panelAktif === i && !opsi.untukEkspor;
    if (aktifPanel) {
      ctx.lineWidth = Math.max(3, border);
      ctx.strokeStyle = '#3F6F5B';
      ctx.stroke();
    } else {
      gambarBingkai(ctx, proyek.gayaBingkai || 'solid', border, kertas.tinta);
    }
    ctx.restore();
  }

  /* Sampul (Cover Zine) overlay */
  if (hal.jenis === 'sampul' && (hal.judulCover || proyek.judul)) {
    const judulC = hal.judulCover || proyek.judul;
    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, 0, H * 0.34);
    grad.addColorStop(0, 'rgba(18,18,16,0.72)');
    grad.addColorStop(1, 'rgba(18,18,16,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H * 0.34);
    ctx.fillStyle = '#FAF7F0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    if (proyek.edisi) {
      ctx.font = `700 ${Math.round(15 * skala)}px ui-monospace, monospace`;
      ctx.fillText(proyek.edisi.toUpperCase(), Math.round(38 * skala), Math.round(34 * skala));
    }
    ctx.font = `900 ${Math.round(44 * skala)}px Georgia, serif`;
    ctx.fillText(judulC.slice(0, 28), Math.round(38 * skala), Math.round(58 * skala));
    if (hal.subjudulCover || proyek.penulis) {
      ctx.font = `600 ${Math.round(17 * skala)}px system-ui, sans-serif`;
      const meta = [hal.subjudulCover, proyek.penulis ? `oleh ${proyek.penulis}` : ''].filter(Boolean).join(' · ');
      ctx.fillText(meta, Math.round(38 * skala), Math.round(112 * skala));
    }
    ctx.restore();
  }

  /* Nomor halaman otomatis (dilewati di sampul) */
  if (proyek.tampilNoHal !== false && hal.jenis !== 'sampul') {
    ctx.save();
    ctx.fillStyle = kertas.tinta;
    ctx.globalAlpha = 0.55;
    ctx.font = `700 ${Math.round(14 * skala)}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${halamanIdx + 1}`, W / 2, H - Math.round(8 * skala));
    ctx.restore();
  }

  for (const st of hal.stiker || []) gambarStiker(ctx, st, W, H);
  const balonBoxes = [];
  for (const b of hal.balon || []) {
    balonBoxes.push(gambarBalon(ctx, b, W, H, !opsi.untukEkspor && b.id === opsi.balonAktifId, skala));
  }
  if (proyek.presetRiso && proyek.presetRiso !== 'tidak') terapkanRiso(ctx, W, H, proyek.presetRiso);
  if (proyek.grainKertas > 0) terapkanGrainKertas(ctx, W, H, proyek.grainKertas);
  return { W, H, rects, balonBoxes };
}

export async function renderMiniZineA4KeKanvas(canvas, proyek) {
  const W = 1684;
  const H = 1190;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  const slots = hitungSlotMiniZineA4(W, H, 32);
  const temp = document.createElement('canvas');
  for (const s of slots) {
    ctx.save();
    ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
    if (s.rotasi) ctx.rotate((s.rotasi * Math.PI) / 180);
    if (s.pageIdx < proyek.halaman.length) {
      await renderHalamanZineKeKanvas(temp, proyek, s.pageIdx, { untukEkspor: true, lebar: Math.round(s.w - 6) });
      ctx.drawImage(temp, -s.w / 2 + 3, -s.h / 2 + 3, s.w - 6, s.h - 6);
    } else {
      ctx.strokeStyle = '#CFCAC0';
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(-s.w / 2 + 4, -s.h / 2 + 4, s.w - 8, s.h - 8);
      ctx.fillStyle = '#999287';
      ctx.font = '700 22px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`Hal. ${s.pageIdx + 1}`, 0, 0);
    }
    ctx.restore();
  }

  // Garis lipat putus-putus & tanda gunting belahan tengah
  ctx.save();
  ctx.strokeStyle = 'rgba(24,24,22,0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  for (let c = 1; c < 4; c++) {
    const x = 32 + c * ((W - 64) / 4);
    ctx.beginPath(); ctx.moveTo(x, 12); ctx.lineTo(x, H - 12); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(12, H / 2); ctx.lineTo(W - 12, H / 2); ctx.stroke();
  // Belahan gunting tengah (antara kol 1 & 3 pada garis horizontal tengah)
  ctx.setLineDash([]);
  ctx.strokeStyle = '#D62828';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(32 + (W - 64) * 0.25, H / 2);
  ctx.lineTo(32 + (W - 64) * 0.75, H / 2);
  ctx.stroke();
  ctx.fillStyle = '#D62828';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✂ GUNTING TENGAH', W / 2, H / 2 - 12);
  ctx.restore();
}

export async function eksporMiniZineA4Png(proyek) {
  const cv = document.createElement('canvas');
  await renderMiniZineA4KeKanvas(cv, proyek);
  return await new Promise(res => cv.toBlob(res, 'image/png'));
}

export async function eksporHalamanPng(proyek, halamanIdx) {
  const cv = document.createElement('canvas');
  await renderHalamanZineKeKanvas(cv, proyek, halamanIdx, { untukEkspor: true });
  return await new Promise(res => cv.toBlob(res, 'image/png'));
}

export async function eksporWebtoonPng(proyek) {
  const rasio = infoRasio(proyek.rasio);
  const gapHalaman = 20;
  const W = rasio.w;
  const totalH = proyek.halaman.length * rasio.h + Math.max(0, proyek.halaman.length - 1) * gapHalaman;
  const gabung = document.createElement('canvas');
  gabung.width = W;
  gabung.height = totalH;
  const ctx = gabung.getContext('2d');
  ctx.fillStyle = infoKertas(proyek.kertas).bg;
  ctx.fillRect(0, 0, W, totalH);
  const temp = document.createElement('canvas');
  for (let i = 0; i < proyek.halaman.length; i++) {
    await renderHalamanZineKeKanvas(temp, proyek, i, { untukEkspor: true, lebar: W });
    ctx.drawImage(temp, 0, i * (rasio.h + gapHalaman));
  }
  return await new Promise(res => gabung.toBlob(res, 'image/png'));
}

function gambarCropMarks(ctx, W, H, len = 22) {
  ctx.save();
  ctx.strokeStyle = 'rgba(24,24,22,0.8)';
  ctx.lineWidth = 1.5;
  const off = 10;
  for (const [cx, cy, sx, sy] of [[off, off, 1, 1], [W - off, off, -1, 1], [off, H - off, 1, -1], [W - off, H - off, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + sx * len, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + sy * len); ctx.stroke();
  }
  ctx.restore();
}

function dataUrlKeJpegBytes(dataUrl) {
  const bagian = String(dataUrl || '').split(',')[1];
  if (!bagian) throw new Error('Kanvas gagal menghasilkan gambar JPEG');
  const bin = atob(bagian);
  const bytes = new Uint8Array(bin.length);
  for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
  return bytes;
}

export async function eksporZinePdf(proyek, kualitasJpeg = 0.9, opsi = {}) {
  const temp = document.createElement('canvas');
  const pages = [];
  for (let i = 0; i < proyek.halaman.length; i++) {
    const { W, H } = await renderHalamanZineKeKanvas(temp, proyek, i, { untukEkspor: true });
    if (opsi.cropMarks) {
      const ctx = temp.getContext('2d');
      if (ctx) gambarCropMarks(ctx, W, H);
    }
    const dataUrl = temp.toDataURL('image/jpeg', Math.min(0.98, Math.max(0.5, kualitasJpeg)));
    pages.push({ jpegBytes: dataUrlKeJpegBytes(dataUrl), width: W, height: H });
  }
  return bangunPdfDariJpegPages(pages);
}

export async function eksporZineCbz(proyek, kualitasJpeg = 0.9) {
  const temp = document.createElement('canvas');
  const files = [];
  for (let i = 0; i < proyek.halaman.length; i++) {
    await renderHalamanZineKeKanvas(temp, proyek, i, { untukEkspor: true });
    const dataUrl = temp.toDataURL('image/jpeg', Math.min(0.96, Math.max(0.6, kualitasJpeg)));
    files.push({ name: `${String(i + 1).padStart(3, '0')}.jpg`, bytes: dataUrlKeJpegBytes(dataUrl) });
  }
  return bangunZipStored(files);
}
