/* Studio Zine & Komik — Mesin Render Canvas 2D Resolusi Tinggi (Batch 1 Upgraded).
   - Fix font Canvas 2D nyata (FONT_BALON, tanpa var(--sans)!)
   - Poligon diagonal panel, gaya bingkai (solid, ganda, sketsa, bleed), Flip H/V, Rotasi, Cover/Contain
   - Sampul (Cover Zine typography) & nomor halaman otomatis
   - Tarik ujung ekor balon (ekorX/ekorY), bayangan, tebal garis & box hit-test akurat */

import {
  infoRasio, infoKertas, infoLayout, hitungRectPanel, fontCanvasBalon,
  bangunPdfDariJpegPages,
} from './logika.js?v=20261215142158';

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

function terapkanFilterPanel(ctx, x, y, w, h, filter) {
  if (!filter || filter === 'asli') return;
  let idata;
  try { idata = ctx.getImageData(x, y, w, h); } catch { return; }
  const d = idata.data;
  if (filter === 'bw' || filter === 'tinta') {
    for (let i = 0; i < d.length; i += 4) {
      let g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (filter === 'tinta') g = g > 132 ? 250 : (g > 96 ? 130 : 18);
      else g = Math.min(255, Math.max(0, (g - 128) * 1.18 + 128));
      d[i] = d[i + 1] = d[i + 2] = g;
    }
    ctx.putImageData(idata, x, y);
    return;
  }
  if (filter === 'sepia') {
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      d[i] = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189);
      d[i + 1] = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168);
      d[i + 2] = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131);
    }
    ctx.putImageData(idata, x, y);
    return;
  }
  if (filter === 'halftone') {
    const step = Math.max(6, Math.round(Math.min(w, h) / 62));
    ctx.fillStyle = '#FAF5EA';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#1B1A18';
    for (let py = 0; py < h; py += step) {
      for (let px = 0; px < w; px += step) {
        const sx = Math.min(w - 1, px + (step >> 1));
        const sy = Math.min(h - 1, py + (step >> 1));
        const idx = (sy * w + sx) * 4;
        const luma = (0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2]) / 255;
        const rad = (1 - luma) * step * 0.56;
        if (rad < 0.7) continue;
        ctx.beginPath();
        ctx.arc(x + px + step * 0.5, y + py + step * 0.5, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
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

function gambarBalon(ctx, b, W, H, terpilih = false) {
  const cx = b.x * W;
  const cy = b.y * H;
  const maxW = b.lebar * W;
  const fs = b.ukuranFont;
  const lw = Number.isFinite(b.tebalGaris) ? b.tebalGaris : 3.2;

  ctx.save();
  ctx.translate(cx, cy);
  if (b.rotasi) ctx.rotate((b.rotasi * Math.PI) / 180);
  ctx.font = fontCanvasBalon(b);

  if (b.jenis === 'sfx') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, lw * 2 || fs * 0.16);
    ctx.strokeStyle = '#181816';
    const tw = ctx.measureText(b.teks).width;
    if (b.bayangan !== false) {
      ctx.fillStyle = '#181816';
      ctx.fillText(b.teks, 4, 4);
    }
    if (lw > 0) ctx.strokeText(b.teks, 0, 0);
    ctx.fillStyle = b.warnaTeks || '#E63946';
    ctx.fillText(b.teks, 0, 0);
    const halfW = tw / 2 + 14;
    const halfH = fs * 0.76;
    if (terpilih) {
      ctx.strokeStyle = '#3F6F5B';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(-halfW, -halfH, halfW * 2, halfH * 2);
    }
    ctx.restore();
    return { id: b.id, cx, cy, halfW, halfH, tailTip: null };
  }

  const padX = b.jenis === 'narasi' ? 18 : 24;
  const padY = b.jenis === 'narasi' ? 12 : 16;
  const lines = pecahBarisTeks(ctx, b.teks, Math.max(60, maxW - padX * 2));
  const lh = fs * 1.24;
  let textW = 60;
  for (const l of lines) textW = Math.max(textW, ctx.measureText(l).width);
  const bw = textW + padX * 2;
  const bh = lines.length * lh + padY * 2;

  ctx.fillStyle = b.warnaBg || '#FFFFFF';
  ctx.strokeStyle = '#181816';
  ctx.lineWidth = lw;

  let tailTip = null;
  if (b.jenis === 'narasi') {
    if (b.bayangan !== false) {
      ctx.fillStyle = '#181816';
      ctx.fillRect(-bw / 2 + 4, -bh / 2 + 4, bw, bh);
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
      const tx = Number.isFinite(b.ekorX) ? b.ekorX : defTx;
      const ty = Number.isFinite(b.ekorY) ? b.ekorY : bh * 0.82;
      tailTip = { x: cx + tx, y: cy + ty };
      if (b.jenis === 'dialog') {
        ctx.beginPath();
        ctx.moveTo(defDx - 11, bh * 0.44);
        ctx.lineTo(tx, ty);
        ctx.lineTo(defDx + 11, bh * 0.44);
        ctx.closePath();
        ctx.fill();
        if (lw > 0) {
          ctx.beginPath();
          ctx.moveTo(defDx - 11, bh * 0.47);
          ctx.lineTo(tx, ty);
          ctx.lineTo(defDx + 11, bh * 0.47);
          ctx.stroke();
        }
      } else {
        for (const [frac, rr] of [[0.65, 7], [0.95, 4.5]]) {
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
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(-halfW, -halfH, halfW * 2, halfH * 2);
    if (tailTip) {
      ctx.setLineDash([]);
      ctx.fillStyle = '#3F6F5B';
      ctx.beginPath();
      ctx.arc(tailTip.x - cx, tailTip.y - cy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();
  return { id: b.id, cx, cy, halfW, halfH, tailTip };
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
          terapkanFilterPanel(ctx, r.x, r.y, r.w, r.h, p.filter);
        }
      }
    } else if (!opsi.untukEkspor) {
      ctx.fillStyle = proyek.kertas === 'gelap' ? 'rgba(255,255,255,0.32)' : 'rgba(24,24,22,0.32)';
      ctx.font = `600 ${Math.max(13, Math.round(18 * skala))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+ Panel ${i + 1}`, r.x + r.w / 2, r.y + r.h / 2);
    }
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

  const balonBoxes = [];
  for (const b of hal.balon || []) {
    balonBoxes.push(gambarBalon(ctx, b, W, H, !opsi.untukEkspor && b.id === opsi.balonAktifId));
  }
  return { W, H, rects, balonBoxes };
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

export async function eksporZinePdf(proyek, kualitasJpeg = 0.9) {
  const temp = document.createElement('canvas');
  const pages = [];
  for (let i = 0; i < proyek.halaman.length; i++) {
    const { W, H } = await renderHalamanZineKeKanvas(temp, proyek, i, { untukEkspor: true });
    const dataUrl = temp.toDataURL('image/jpeg', Math.min(0.98, Math.max(0.5, kualitasJpeg)));
    const bin = atob(dataUrl.split(',')[1]);
    const bytes = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
    pages.push({ jpegBytes: bytes, width: W, height: H });
  }
  return bangunPdfDariJpegPages(pages);
}
