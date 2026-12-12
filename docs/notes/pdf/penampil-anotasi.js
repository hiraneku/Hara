/* Mesin lapisan anotasi SVG & ekspor PDF hasil anotasi (diekstrak dari pdf/penampil.js — Gelombang 7). */

import { t as tr } from '../../core/i18n.js?v=20261212050212';
import { inputSheet, infoSheet } from '../sheet.js?v=20261212050212';
import {
  WARNA_ANOT, MAKS_TEKS_KOMENTAR, buatAnotasi, tambahAnotasi,
  anotasiHalaman, batalTerakhirHalaman, titikTernormal,
} from './anotasi.js?v=20261212050212';
import { simpanAnotasi } from './anotasi-simpan.js?v=20261212050212';
import { tulisPdfGambar, gambarAnotasiKanvas } from './ekspor-pdf.js?v=20261212050212';
import { srcDi, srcTerdekat } from './susunan.js?v=20261212050212';

const NS_SVG = 'http://www.w3.org/2000/svg';

function srcSekarang(s) { return srcDi(s.urut, s.halaman); }
function jumlahHal(s) { return s.urut ? s.urut.length : s.total; }

export function elSvg(nama, attr) {
  const e = document.createElementNS(NS_SVG, nama);
  for (const k of Object.keys(attr)) e.setAttribute(k, String(attr[k]));
  return e;
}

export function bentukAnot(a, w, h) {
  const X = x => x * w, Y = y => y * h;
  if (a.jenis === 'coret') {
    return elSvg('polyline', {
      points: a.pts.map(p => `${X(p.x)},${Y(p.y)}`).join(' '),
      fill: 'none', stroke: a.warna, 'stroke-width': 3,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    });
  }
  if (a.jenis === 'sorot') {
    return elSvg('rect', {
      x: X(Math.min(a.x1, a.x2)), y: Y(Math.min(a.y1, a.y2)),
      width: X(Math.abs(a.x2 - a.x1)), height: Y(Math.abs(a.y2 - a.y1)),
      fill: a.warna, 'fill-opacity': 0.35,
    });
  }
  if (a.jenis === 'garis') {
    return elSvg('line', {
      x1: X(a.x1), y1: Y(a.y1), x2: X(a.x2), y2: Y(a.y2),
      stroke: a.warna, 'stroke-width': 3, 'stroke-linecap': 'round',
    });
  }
  return elSvg('circle', {
    cx: X(a.x), cy: Y(a.y), r: 10, fill: a.warna,
    class: 'komen', 'data-teks': a.teks,
  });
}

function previewDari(g) {
  const warna = WARNA_ANOT[g.jenis];
  if (g.jenis === 'coret') return { jenis: 'coret', warna, pts: g.pts };
  return { jenis: g.jenis, warna, x1: g.p0.x, y1: g.p0.y, x2: g.p1.x, y2: g.p1.y };
}

export function gambarAnot(s) {
  const svg = s.lapisan;
  const src = srcSekarang(s);
  if (!svg || !s.ukuran || !src) return;
  const { w, h } = s.ukuran;
  svg.replaceChildren();
  for (const a of anotasiHalaman(s.anot, src)) svg.appendChild(bentukAnot(a, w, h));
  if (s.sementara) svg.appendChild(bentukAnot(s.sementara, w, h));
}

export function buatLapisanAnot(s, w, h) {
  const svg = elSvg('svg', { class: 'pdfv-anot', viewBox: `0 0 ${w} ${h}`, width: w, height: h });
  s.lapisan = svg;
  s.ukuran = { w, h };
  gambarAnot(s);
  pasangPenunjukAnot(s, svg);
  return svg;
}

export function setStatusAnot(s, pesan) {
  const el = s.overlay.querySelector('[data-anot-status]');
  if (el) el.textContent = pesan;
}

export function segarkanAlatAnot(s) {
  s.overlay.querySelectorAll('[data-anot]').forEach(b =>
    b.classList.toggle('on', b.dataset.anot === s.alat));
  if (s.lapisan) s.lapisan.classList.toggle('aktif', !!s.alat);
  if (s.lapisan) s.lapisan.style.cursor = s.alat ? 'crosshair' : '';
}

export async function simpanAnotUi(s) {
  try {
    await simpanAnotasi(s.blobId, s.anot);
    setStatusAnot(s, tr('Anotasi tersimpan'));
  } catch {
    setStatusAnot(s, tr('Anotasi belum tersimpan. Coba lagi.'));
  }
}

export function tambahAnotDanSimpan(s, a) {
  s.anot = tambahAnotasi(s.anot, a);
  gambarAnot(s);
  return simpanAnotUi(s);
}

export async function eksporAnot(s, nama) {
  if (s.mengekspor || !s.doc) return;
  s.mengekspor = true;
  try {
    const halaman = [];
    const n = jumlahHal(s);
    for (let p = 1; p <= n; p++) {
      const src = srcDi(s.urut, p);
      setStatusAnot(s, `${tr('Mengekspor halaman')} ${p} / ${n}`);
      const page = await s.doc.getPage(src || srcTerdekat(s.urut, p) || 1);
      const v1 = page.getViewport({ scale: 1 });
      const skala = Math.min(2, 2200 / Math.max(v1.width, v1.height));
      const vp = page.getViewport({ scale: skala });
      const kanvas = document.createElement('canvas');
      kanvas.width = Math.round(vp.width);
      kanvas.height = Math.round(vp.height);
      const ctx = kanvas.getContext('2d');
      if (!ctx) throw new Error('kanvas tidak tersedia');
      if (src) {
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, kanvas.width, kanvas.height);
      }
      const daftar = src ? anotasiHalaman(s.anot, src) : [];
      if (daftar.length) gambarAnotasiKanvas(ctx, kanvas.width, kanvas.height, daftar);
      const blob = await new Promise((res, rej) =>
        kanvas.toBlob(b => (b ? res(b) : rej(new Error('jpeg'))), 'image/jpeg', 0.9));
      const jpeg = new Uint8Array(await blob.arrayBuffer());
      halaman.push({
        w: v1.width, h: v1.height, pxW: kanvas.width, pxH: kanvas.height, jpeg,
        komentar: daftar.filter(a => a.jenis === 'komentar').map(a => ({ x: a.x, y: a.y, teks: a.teks })),
      });
      kanvas.width = 0;
      kanvas.height = 0;
    }
    const pdf = tulisPdfGambar(halaman);
    unduhBerkas(new Blob([pdf], { type: 'application/pdf' }), namaEkspor(nama));
    setStatusAnot(s, tr('PDF hasil anotasi sudah dibuat'));
  } catch {
    setStatusAnot(s, tr('Ekspor gagal. Coba lagi.'));
  } finally {
    s.mengekspor = false;
  }
}

export function namaEkspor(nama) {
  const dasar = String(nama || 'PDF').replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'PDF';
  return dasar + '-anotasi.pdf';
}

function unduhBerkas(blob, nama) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function batalAnotHalaman(s) {
  const src = srcSekarang(s);
  if (!src) { setStatusAnot(s, tr('Halaman kosong tidak punya anotasi')); return; }
  const baru = batalTerakhirHalaman(s.anot, src);
  if (baru.length === s.anot.length) {
    setStatusAnot(s, tr('Tidak ada anotasi di halaman ini'));
    return;
  }
  s.anot = baru;
  gambarAnot(s);
  simpanAnotUi(s);
}

export function pasangPenunjukAnot(s, svg) {
  let g = null;
  const titik = e => titikTernormal(e.clientX, e.clientY, svg.getBoundingClientRect());

  svg.addEventListener('pointerdown', e => {
    const src = srcSekarang(s);
    if (!s.alat || !s.blobId || !src) return;
    const p = titik(e);
    if (!p) return;
    e.preventDefault();
    if (s.alat === 'komentar') {
      void inputSheet({
        ikon: 'i-pen',
        judul: tr('Tulis komentar'),
        placeholder: tr('Catatan singkat untuk titik ini…'),
        maxlength: MAKS_TEKS_KOMENTAR,
        teksOk: tr('Tambahkan'),
      }).then(hasil => {
        const teks = String(hasil || '').trim().slice(0, MAKS_TEKS_KOMENTAR);
        if (!teks) return;
        tambahAnotDanSimpan(s, buatAnotasi('komentar', src, { x: p.x, y: p.y, teks }));
      });
      return;
    }
    g = { jenis: s.alat, p0: p, p1: p, pts: [p], halaman: src };
    try { svg.setPointerCapture(e.pointerId); } catch {}
    s.sementara = previewDari(g);
    gambarAnot(s);
  });

  svg.addEventListener('pointermove', e => {
    if (!g) return;
    const p = titik(e);
    if (!p) return;
    g.p1 = p;
    if (g.jenis === 'coret') g.pts.push(p);
    s.sementara = previewDari(g);
    gambarAnot(s);
  });

  const akhiri = e => {
    if (!g) return;
    const cur = g;
    g = null;
    s.sementara = null;
    const p = titik(e) || cur.p1;
    if (cur.jenis === 'coret') {
      const pts = [...cur.pts, p];
      if (pts.length >= 2) tambahAnotDanSimpan(s, buatAnotasi('coret', cur.halaman, { pts }));
      else gambarAnot(s);
      return;
    }
    const x1 = cur.p0.x, y1 = cur.p0.y, x2 = p.x, y2 = p.y;
    if (Math.abs(x2 - x1) < 0.004 && Math.abs(y2 - y1) < 0.004) { gambarAnot(s); return; }
    tambahAnotDanSimpan(s, buatAnotasi(cur.jenis, cur.halaman, { x1, y1, x2, y2 }));
  };
  svg.addEventListener('pointerup', akhiri);
  svg.addEventListener('pointercancel', () => { g = null; s.sementara = null; gambarAnot(s); });

  svg.addEventListener('click', e => {
    if (s.alat) return;
    const t = e.target.closest ? e.target.closest('.komen') : null;
    if (t) {
      void infoSheet({
        ikon: 'i-info',
        judul: tr('Komentar halaman'),
        pesan: t.getAttribute('data-teks') || '',
      });
    }
  });
}
