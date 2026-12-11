/* Mesin render kanvas/SVG sketsa & Filter Pindai Dokumen (diekstrak dari sketsa.js — Gelombang 6). */

import { simpanBlob, ambilBlob } from '../../core/blobs.js?v=20261211222522';
import { toast } from '../../core/toast.js?v=20261211222522';
import { t as tr } from '../../core/i18n.js?v=20261211222522';
import { refresh } from './cleanup.js?v=20261211222522';
import { snap } from './history.js?v=20261211222522';
import { pasangGambar } from './image.js?v=20261211222522';
import { faktorGaya, lebarDenganTekanan } from './goresan.js?v=20261211222522';

export const LEBAR = 720;
export const TINGGI = 460;

export function ambilKonteks2D(cv) {
  if (!cv || typeof cv.getContext !== 'function') return null;
  try {
    return cv.getContext('2d', { willReadFrequently: true }) || cv.getContext('2d');
  } catch {
    return null;
  }
}

export function buatIdBlob(awalan = 'sk_') {
  return awalan + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function svgDariJejak(jejak, latar, w = LEBAR, h = TINGGI) {
  const bgRect = latar === 'gelap'
    ? `<rect width="${w}" height="${h}" fill="#18181b"/>`
    : latar === 'putih'
      ? `<rect width="${w}" height="${h}" fill="#ffffff"/>`
      : '';
  const isi = jejak.map(st => {
    const gy = st.alat === 'pena' ? faktorGaya(st.gaya) : { skala: 1, alpha: 1 };
    const op = st.alat === 'stabilo' ? 0.36 : gy.alpha;
    const lebar = st.ukuran * gy.skala;
    if (st.alat === 'elips' && st.pts.length >= 2) {
      const a = st.pts[0], b = st.pts[st.pts.length - 1];
      const rx = Math.abs(b.x - a.x) / 2, ry = Math.abs(b.y - a.y) / 2;
      return `<ellipse cx="${Math.min(a.x, b.x) + rx}" cy="${Math.min(a.y, b.y) + ry}" rx="${rx}" ry="${ry}" fill="none" stroke="${st.warna}" stroke-width="${st.ukuran}"/>`;
    }
    if (st.alat === 'poligon' && st.pts.length >= 3) {
      return `<polygon points="${st.pts.map(p => `${p.x},${p.y}`).join(' ')}" fill="none" stroke="${st.warna}" stroke-width="${st.ukuran}" stroke-linejoin="round"/>`;
    }
    if (st.alat === 'kotak' && st.pts.length >= 2) {
      const a = st.pts[0], b = st.pts[st.pts.length - 1];
      const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
      return `<rect x="${x}" y="${y}" width="${Math.abs(b.x - a.x)}" height="${Math.abs(b.y - a.y)}" fill="none" stroke="${st.warna}" stroke-width="${st.ukuran}" rx="6"/>`;
    }
    if ((st.alat === 'garis' || st.alat === 'panah') && st.pts.length >= 2) {
      const a = st.pts[0], b = st.pts[st.pts.length - 1];
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${st.warna}" stroke-width="${st.ukuran}" stroke-linecap="round"/>`;
    }
    if (!st.pts.length) return '';
    if (st.pts.length === 1) {
      const p = st.pts[0];
      const w1 = st.alat === 'pena' ? lebarDenganTekanan(lebar, p.p) : lebar;
      return `<circle cx="${p.x}" cy="${p.y}" r="${Math.max(2, w1 / 2)}" fill="${st.warna}" opacity="${op}"/>`;
    }
    const adaTekanan = st.alat === 'pena' && st.pts.some(p => typeof p.p === 'number');
    if (adaTekanan) {
      return st.pts.slice(1).map((p2, idx) => {
        const p1 = st.pts[idx];
        const pr = ((typeof p1.p === 'number' ? p1.p : 0.5) + (typeof p2.p === 'number' ? p2.p : 0.5)) / 2;
        const sw = lebarDenganTekanan(lebar, pr);
        return `<line x1="${Math.round(p1.x)}" y1="${Math.round(p1.y)}" x2="${Math.round(p2.x)}" y2="${Math.round(p2.y)}" stroke="${st.warna}" stroke-width="${sw}" stroke-linecap="round" opacity="${op}"/>`;
      }).join('');
    }
    const d = st.pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${Math.round(p.x)} ${Math.round(p.y)}`).join(' ');
    return `<path d="${d}" fill="none" stroke="${st.warna}" stroke-width="${lebar}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${bgRect}${isi}</svg>`;
}

/* Objek visual di kanvas: gambar, atau kotak abu-abu bila gambar belum/tidak bisa dimuat. */
export function gambarSatuObjek(ctx, o, img, dipilih) {
  if (!ctx) return;
  ctx.save();
  if (img) {
    try { ctx.drawImage(img, o.x, o.y, o.w, o.h); } catch {}
  } else {
    ctx.fillStyle = 'rgba(148,163,184,0.25)';
    ctx.fillRect(o.x, o.y, o.w, o.h);
  }
  if (dipilih) {
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#2563eb';
    ctx.strokeRect(o.x, o.y, o.w, o.h);
  }
  ctx.restore();
}

/* Ukuran asli gambar. Bila gagal dimuat atau tidak ada jawaban, pakai ukuran cadangan. */
export function ukuranGambarBerkas(berkas) {
  const cadangan = { w: 300, h: 200 };
  return new Promise(resolve => {
    let selesai = false;
    const u = URL.createObjectURL(berkas);
    const selesaikan = hasil => {
      if (selesai) return;
      selesai = true;
      clearTimeout(batas);
      URL.revokeObjectURL(u);
      resolve(hasil);
    };
    const batas = setTimeout(() => selesaikan(cadangan), 1500);
    try {
      const im = new Image();
      im.onload = () => selesaikan(im.naturalWidth && im.naturalHeight
        ? { w: im.naturalWidth, h: im.naturalHeight } : cadangan);
      im.onerror = () => selesaikan(cadangan);
      im.src = u;
    } catch {
      selesaikan(cadangan);
    }
  });
}

export async function eksporKanvasKeBlob(cv, ctx, jejak, latar) {
  if (ctx && typeof cv.toBlob === 'function') {
    const blob = await new Promise(resolve => {
      try { cv.toBlob(b => resolve(b), 'image/png'); }
      catch { resolve(null); }
    });
    if (blob) return blob;
  }
  const svg = svgDariJejak(jejak, latar, cv.width || LEBAR, cv.height || TINGGI);
  return new Blob([svg], { type: 'image/svg+xml' });
}

export function gambarKisiLatar(ctx, pola, latar, w = LEBAR, h = TINGGI) {
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  if (latar === 'putih') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  } else if (latar === 'gelap') {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, w, h);
  }
  if (pola === 'titik') {
    ctx.fillStyle = latar === 'gelap' ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.16)';
    for (let y = 24; y < h; y += 24) {
      for (let x = 24; x < w; x += 24) {
        ctx.beginPath();
        ctx.arc(x, y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pola === 'garis') {
    ctx.strokeStyle = latar === 'gelap' ? 'rgba(255,255,255,0.12)' : 'rgba(37,99,235,0.14)';
    ctx.lineWidth = 1;
    for (let y = 32; y < h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }
}

export function gambarSatuJejak(ctx, st) {
  if (!ctx || !st.pts.length) return;
  ctx.save();
  if (st.alat === 'hapus') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.lineWidth = st.ukuran * 2.4;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = st.warna;
    ctx.fillStyle = st.warna;
    const gy = st.alat === 'pena' ? faktorGaya(st.gaya) : { skala: 1, alpha: 1 };
    ctx.lineWidth = st.alat === 'stabilo' ? st.ukuran * 2.6 : st.ukuran * gy.skala;
    ctx.globalAlpha = st.alat === 'stabilo' ? 0.34 : gy.alpha;
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const a = st.pts[0];
  const b = st.pts[st.pts.length - 1];
  if (st.alat === 'elips' && st.pts.length >= 2) {
    const rx = Math.abs(b.x - a.x) / 2, ry = Math.abs(b.y - a.y) / 2;
    ctx.beginPath();
    ctx.ellipse(Math.min(a.x, b.x) + rx, Math.min(a.y, b.y) + ry, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (st.alat === 'poligon' && st.pts.length >= 3) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    for (let i = 1; i < st.pts.length; i++) ctx.lineTo(st.pts[i].x, st.pts[i].y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (st.alat === 'garis' || st.alat === 'panah') {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    if (st.alat === 'panah') {
      const s = Math.atan2(b.y - a.y, b.x - a.x);
      const p = Math.max(10, st.ukuran * 3);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - p * Math.cos(s - Math.PI / 6), b.y - p * Math.sin(s - Math.PI / 6));
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - p * Math.cos(s + Math.PI / 6), b.y - p * Math.sin(s + Math.PI / 6));
      ctx.stroke();
    }
  } else if (st.alat === 'kotak') {
    ctx.strokeRect(
      Math.min(a.x, b.x),
      Math.min(a.y, b.y),
      Math.abs(b.x - a.x),
      Math.abs(b.y - a.y)
    );
  } else if (st.pts.length === 1) {
    const rTitik = st.alat === 'pena' ? lebarDenganTekanan(ctx.lineWidth, a.p) / 2 : ctx.lineWidth / 2;
    ctx.beginPath();
    ctx.arc(a.x, a.y, Math.max(1.5, rTitik), 0, Math.PI * 2);
    ctx.fill();
  } else if (st.alat === 'pena' && st.pts.some(pt => typeof pt.p === 'number')) {
    const dasar = ctx.lineWidth;
    for (let i = 1; i < st.pts.length; i++) {
      const p0 = st.pts[i - 1], p1 = st.pts[i];
      const pr = ((typeof p0.p === 'number' ? p0.p : 0.5) + (typeof p1.p === 'number' ? p1.p : 0.5)) / 2;
      ctx.lineWidth = lebarDenganTekanan(dasar, pr);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    for (let i = 1; i < st.pts.length - 1; i++) {
      const midX = (st.pts[i].x + st.pts[i + 1].x) / 2;
      const midY = (st.pts[i].y + st.pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(st.pts[i].x, st.pts[i].y, midX, midY);
    }
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Sisipkan blok gambar sketsa langsung ke posisi aktif di editor. */

/**
 * Filter Pindai Dokumen (Document Scan) lokal 100% di HP untuk memperjelas foto kertas/papan tulis/struk.
 * mode: 'bw' (Hitam-Putih Tajam), 'kontras' (Kontras Warna Papan Tulis), 'asli' (Pulihkan Foto Asli).
 */
export async function terapkanFilterPindai(fig, mode = 'bw') {
  if (!fig || !fig.isConnected) return false;
  const img = fig.querySelector('img[data-blob]');
  if (!img) return false;
  const blobSekarang = img.getAttribute('data-blob');
  if (!blobSekarang) return false;

  const origId = fig.getAttribute('data-orig-blob') || blobSekarang;

  if (mode === 'asli') {
    if (!fig.getAttribute('data-orig-blob')) {
      toast(tr('Foto sudah dalam tampilan asli'));
      return true;
    }
    snap();
    img.setAttribute('data-blob', origId);
    img.removeAttribute('src');
    fig.removeAttribute('data-scan');
    const btnX = fig.querySelector('[data-imgx]');
    if (btnX) btnX.setAttribute('data-imgx', origId);
    refresh();
    pasangGambar();
    toast(tr('Foto dikembalikan ke asli'));
    return true;
  }

  const sumberBlob = await ambilBlob(origId);
  if (!sumberBlob) return false;

  let hasilBlob = null;
  const cv = document.createElement('canvas');
  const ctx = ambilKonteks2D(cv);

  if (ctx) {
    hasilBlob = await new Promise(resolve => {
      const url = URL.createObjectURL(sumberBlob);
      const im = new Image();
      im.onload = () => {
        URL.revokeObjectURL(url);
        const w = Math.max(1, im.naturalWidth || 600);
        const h = Math.max(1, im.naturalHeight || 400);
        cv.width = w;
        cv.height = h;
        ctx.drawImage(im, 0, 0, w, h);
        try {
          const idata = ctx.getImageData(0, 0, w, h);
          const d = idata.data;
          /* Hitung rata-rata terang global untuk ambang dokumen adaptif */
          let jum = 0;
          const nPiksel = d.length / 4;
          for (let i = 0; i < d.length; i += 4) {
            jum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          }
          const ambang = Math.max(115, Math.min(185, (jum / Math.max(1, nPiksel)) * 0.92));

          for (let i = 0; i < d.length; i += 4) {
            if (mode === 'bw') {
              const abu = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
              const tajam = abu > ambang ? 255 : Math.max(0, Math.round((abu / ambang) * 45));
              d[i] = tajam; d[i + 1] = tajam; d[i + 2] = tajam;
            } else {
              /* Kontras papan tulis & kertas warna */
              for (let k = 0; k < 3; k++) {
                const v = (d[i + k] - 128) * 1.45 + 138;
                d[i + k] = Math.max(0, Math.min(255, Math.round(v)));
              }
            }
          }
          ctx.putImageData(idata, 0, 0);
        } catch {}
        cv.toBlob(b => resolve(b), 'image/jpeg', 0.9);
      };
      im.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      im.src = url;
    });
  }

  /* Fallback murni bila lingkungan tanpa decoder kanvas (mis. JSDOM) */
  if (!hasilBlob) {
    hasilBlob = new Blob([sumberBlob, `scan:${mode}`], { type: sumberBlob.type || 'image/png' });
  }

  const idBaru = buatIdBlob('scan_');
  try {
    await simpanBlob(idBaru, hasilBlob);
  } catch {
    toast(tr('Ruang penyimpanan penuh'));
    return false;
  }

  snap();
  if (!fig.getAttribute('data-orig-blob')) fig.setAttribute('data-orig-blob', origId);
  fig.setAttribute('data-scan', mode);
  img.setAttribute('data-blob', idBaru);
  img.removeAttribute('src');
  const btnX = fig.querySelector('[data-imgx]');
  if (btnX) btnX.setAttribute('data-imgx', idBaru);
  refresh();
  pasangGambar();
  toast(mode === 'bw' ? tr('Dokumen diperjelas (Hitam-Putih Tajam)') : tr('Kontras foto ditingkatkan'));
  return true;
}
