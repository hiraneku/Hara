/* Studio Zine & Komik — Mesin Render Canvas 2D Resolusi Tinggi.
   - Mendukung gambar tajam pixel-art (`imageSmoothingEnabled = false`)
   - Filter komik nyata: Hitam-Putih, Halftone dot screentone, Sepia, Tinta kontras tinggi
   - 5 jenis balon komik vektor (Dialog, Teriak, Pikiran, Narasi, SFX) + word-wrap otomatis
   - Ekspor PNG halaman tunggal, PNG Webtoon vertikal tersambung, & PDF multi-halaman */

import {
  infoRasio, infoKertas, hitungRectPanel, bangunPdfDariJpegPages,
} from './logika.js?v=20261215140844';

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
    // Screentone titik halftone klasik pada kanvas putih hangat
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

function pecahBarisTeks(ctx, teks, maksLebar) {
  const kata = String(teks || '').split(/\s+/).filter(Boolean);
  if (!kata.length) return [''];
  const baris = [];
  let cur = kata[0];
  for (let i = 1; i < kata.length; i++) {
    const tes = `${cur} ${kata[i]}`;
    if (ctx.measureText(tes).width <= maksLebar) cur = tes;
    else { baris.push(cur); cur = kata[i]; }
  }
  baris.push(cur);
  return baris;
}

function gambarBalon(ctx, b, W, H, terpilih = false) {
  const cx = b.x * W;
  const cy = b.y * H;
  const maxW = b.lebar * W;
  const fs = b.ukuranFont;

  ctx.save();
  ctx.translate(cx, cy);
  if (b.rotasi) ctx.rotate((b.rotasi * Math.PI) / 180);

  if (b.jenis === 'sfx') {
    ctx.font = `900 italic ${fs}px var(--sans, system-ui, sans-serif)`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(5, fs * 0.16);
    ctx.strokeStyle = '#181816';
    ctx.fillStyle = b.warnaTeks || '#E63946';
    // Bayangan offset komik
    ctx.fillStyle = '#181816';
    ctx.fillText(b.teks, 4, 4);
    ctx.strokeText(b.teks, 0, 0);
    ctx.fillStyle = b.warnaTeks || '#E63946';
    ctx.fillText(b.teks, 0, 0);
    if (terpilih) {
      ctx.strokeStyle = '#3F6F5B';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      const tw = ctx.measureText(b.teks).width + 20;
      ctx.strokeRect(-tw / 2, -fs * 0.72, tw, fs * 1.44);
    }
    ctx.restore();
    return;
  }

  ctx.font = `700 ${fs}px ${b.jenis === 'narasi' ? 'Georgia, serif' : 'system-ui, sans-serif'}`;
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
  ctx.lineWidth = 3.2;

  if (b.jenis === 'narasi') {
    ctx.fillStyle = '#181816';
    ctx.fillRect(-bw / 2 + 4, -bh / 2 + 4, bw, bh);
    ctx.fillStyle = b.warnaBg || '#FFF6D6';
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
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
    ctx.stroke();
  } else {
    // Dialog & Pikiran (oval/awan)
    ctx.beginPath();
    ctx.ellipse(0, 0, bw * 0.56, bh * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (b.jenis === 'dialog' && b.ekor !== 'tanpa') {
      const dx = b.ekor === 'kiri' ? -bw * 0.22 : (b.ekor === 'kanan' ? bw * 0.22 : 0);
      const tx = b.ekor === 'kiri' ? -bw * 0.34 : (b.ekor === 'kanan' ? bw * 0.34 : 0);
      ctx.beginPath();
      ctx.moveTo(dx - 11, bh * 0.44);
      ctx.lineTo(tx, bh * 0.82);
      ctx.lineTo(dx + 11, bh * 0.44);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(dx - 11, bh * 0.47);
      ctx.lineTo(tx, bh * 0.82);
      ctx.lineTo(dx + 11, bh * 0.47);
      ctx.stroke();
    } else if (b.jenis === 'pikiran' && b.ekor !== 'tanpa') {
      const sgn = b.ekor === 'kanan' ? 1 : (b.ekor === 'kiri' ? -1 : 0);
      for (const [ox, oy, rr] of [[sgn * 14, bh * 0.72, 7], [sgn * 22, bh * 0.90, 4.5]]) {
        ctx.beginPath();
        ctx.arc(ox, oy, rr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  ctx.fillStyle = b.warnaTeks || '#181816';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const y0 = -((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => ctx.fillText(l, 0, y0 + i * lh));

  if (terpilih) {
    ctx.strokeStyle = '#3F6F5B';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(-bw * 0.6, -bh * 0.64, bw * 1.2, bh * 1.28);
  }
  ctx.restore();
}

export async function renderHalamanZineKeKanvas(canvas, proyek, halamanIdx = 0, opsi = {}) {
  const rasio = infoRasio(proyek.rasio);
  const kertas = infoKertas(proyek.kertas);
  const W = opsi.lebar || rasio.w;
  const H = Math.round((W * rasio.h) / rasio.w);
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { W, H, rects: [] };

  const hal = proyek.halaman[halamanIdx] || proyek.halaman[0];
  ctx.fillStyle = kertas.bg;
  ctx.fillRect(0, 0, W, H);

  const skala = W / rasio.w;
  const gutter = Math.round(proyek.gutter * skala);
  const pad = Math.round(28 * skala);
  const border = Math.round(proyek.border * skala);
  const radius = Math.round(proyek.radius * skala);
  const rects = hitungRectPanel(hal.layoutId, W, H, gutter, pad);

  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    const p = hal.panel[i] || {};
    ctx.save();
    pathRoundedRect(ctx, r.x, r.y, r.w, r.h, radius);
    ctx.clip();

    ctx.fillStyle = proyek.kertas === 'gelap' ? '#24242A' : '#EFECE6';
    ctx.fillRect(r.x, r.y, r.w, r.h);

    if (p.src) {
      const img = await muatGambarZine(p.src);
      if (img && img.width > 0 && img.height > 0) {
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        const baseScale = Math.max(r.w / iw, r.h / ih) * (p.zoom || 1);
        const dw = iw * baseScale;
        const dh = ih * baseScale;
        const ox = r.x + (r.w - dw) / 2 + (p.panX || 0) * Math.max(0, (dw - r.w) / 2 + r.w * 0.2);
        const oy = r.y + (r.h - dh) / 2 + (p.panY || 0) * Math.max(0, (dh - r.h) / 2 + r.h * 0.2);
        ctx.imageSmoothingEnabled = p.sumber !== 'pixel';
        ctx.drawImage(img, ox, oy, dw, dh);
        ctx.imageSmoothingEnabled = true;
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

    if (border > 0) {
      ctx.save();
      pathRoundedRect(ctx, r.x, r.y, r.w, r.h, radius);
      ctx.lineWidth = border;
      ctx.strokeStyle = opsi.panelAktif === i && !opsi.untukEkspor ? '#3F6F5B' : kertas.tinta;
      ctx.stroke();
      ctx.restore();
    } else if (opsi.panelAktif === i && !opsi.untukEkspor) {
      ctx.save();
      pathRoundedRect(ctx, r.x, r.y, r.w, r.h, radius);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#3F6F5B';
      ctx.stroke();
      ctx.restore();
    }
  }

  for (const b of hal.balon || []) {
    gambarBalon(ctx, b, W, H, !opsi.untukEkspor && b.id === opsi.balonAktifId);
  }
  return { W, H, rects };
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

export async function eksporZinePdf(proyek) {
  const temp = document.createElement('canvas');
  const pages = [];
  for (let i = 0; i < proyek.halaman.length; i++) {
    const { W, H } = await renderHalamanZineKeKanvas(temp, proyek, i, { untukEkspor: true });
    const dataUrl = temp.toDataURL('image/jpeg', 0.9);
    const bin = atob(dataUrl.split(',')[1]);
    const bytes = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
    pages.push({ jpegBytes: bytes, width: W, height: H });
  }
  return bangunPdfDariJpegPages(pages);
}
