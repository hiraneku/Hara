/* Sub-modul Waveform & Seek Bar layar Musik (C13).
   Menangani warna adaptif Light/Dark, markup seek bar + pin markah (B11),
   rendering kanvas ber-cache (A1.3 & C4), dan interaksi geser/pointer (A1.4). */

import { cur } from '../core/router.js?v=20261212033629';
import { esc } from '../core/dom.js?v=20261212033629';
import { t as tr } from '../core/i18n.js?v=20261212033629';
import * as M from './mesin.js?v=20261212033629';
import * as S from './simpan.js?v=20261212033629';
import * as L from './logika.js?v=20261212033629';

const JUMLAH_BAR = 160;
const WARNA_MAIN_CADANGAN = '#4D775C';
const WARNA_REDUP_TERANG = 'rgba(24, 24, 21, .22)';
const WARNA_REDUP_GELAP = 'rgba(243, 242, 236, .22)';

let gelUkuran = { w: 0, h: 0 };
let gelRenderKunci = '';
let ro = null;
let seretGel = false;
let seretTerakhir = 0;
let seretPosisi = null;

export function warnaGelombang(root = document.documentElement) {
  const tema = root?.getAttribute?.('data-theme') === 'dark' ? 'dark' : 'light';
  let main = tema === 'dark' ? '#A9CFA6' : WARNA_MAIN_CADANGAN;
  let redup = tema === 'dark' ? WARNA_REDUP_GELAP : WARNA_REDUP_TERANG;
  if (typeof getComputedStyle === 'function' && root) {
    try {
      const cs = getComputedStyle(root);
      const a = cs.getPropertyValue('--mus-aksen').trim();
      const r = cs.getPropertyValue('--mus-gel-redup').trim();
      if (a) main = a;
      if (r) redup = r;
    } catch {}
  }
  return { tema, main, redup };
}

export function sedangSeretGel() {
  return seretGel;
}

export function posisiSeretGel() {
  return seretPosisi;
}

/* Seek bar: waveform di atas dan bar garis dengan knob di bawahnya. */
export function gelHtml(v) {
  return `<div class="mus-gel" data-mus-gel role="slider" tabindex="0" aria-keyshortcuts="ArrowLeft ArrowRight" aria-label="${tr('Posisi lagu')}"
      aria-valuemin="0" aria-valuemax="${Math.round(v.durasi)}" aria-valuenow="${Math.round(v.posisi)}"
      aria-valuetext="${L.formatWaktu(v.posisi)}">
      <canvas aria-hidden="true"></canvas>
      <span class="mus-band" data-mus-band hidden></span>
      <span class="mus-knob" data-mus-knob aria-hidden="true"></span>
      <span class="mus-tanda" data-mus-tanda="a" hidden><b>A</b></span>
      <span class="mus-tanda" data-mus-tanda="b" hidden><b>B</b></span>
      ${(v.durasi > 0 && Array.isArray(v.sel?.penandaPosisi) ? v.sel.penandaPosisi : []).map((p, i) => {
        const pct = Math.max(0, Math.min(100, (Number(p.detik) / v.durasi) * 100));
        return `<button type="button" class="mus-pin-markah" data-mus="penanda-main" data-waktu="${Number(p.detik)}" style="left:${pct.toFixed(3)}%" title="${esc(p.nama || tr('Penanda'))} · ${L.formatWaktu(p.detik)}" aria-label="${tr('Lompat ke penanda')} ${i + 1}: ${esc(p.nama || tr('Penanda'))} (${L.formatWaktu(p.detik)})"></button>`;
      }).join('')}
      <span class="mus-jalur" aria-hidden="true"><span class="mus-isi" data-mus-isi></span></span>
      <span class="mus-knob-bulat" data-mus-knob2 aria-hidden="true"></span>
    </div>`;
}

export function ukurKanvasGel(cv) {
  const r = cv.getBoundingClientRect();
  gelUkuran = { w: Math.max(1, Math.floor(r.width)), h: Math.max(1, Math.floor(r.height)) };
  gelRenderKunci = '';
}

function gambarWaveform(cv, v, kemajuan) {
  if (!gelUkuran.w || !gelUkuran.h) ukurKanvasGel(cv);
  const w = gelUkuran.w || 1;
  const h = gelUkuran.h || 1;
  const dpr = self.devicePixelRatio || 1;
  const puncak = (v.terpasang ? M.puncakAktif(JUMLAH_BAR) : null) || (v.sel ? S.ambilGelombang(v.sel.id) : null);
  const barAktif = Math.floor(kemajuan * JUMLAH_BAR);
  const warna = warnaGelombang();
  const kunciBaru = `${v.sel?.id || ''}|${warna.tema}|${w}x${h}@${dpr}|${puncak ? 1 : 0}|${barAktif}`;
  if (kunciBaru === gelRenderKunci) return;
  gelRenderKunci = kunciBaru;

  if (cv.width !== Math.floor(w * dpr) || cv.height !== Math.floor(h * dpr)) {
    cv.width = Math.floor(w * dpr);
    cv.height = Math.floor(h * dpr);
  }
  const c = cv.getContext('2d');
  if (!c) return;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const bw = w / JUMLAH_BAR;
  for (let i = 0; i < JUMLAH_BAR; i++) {
    const nilai = puncak ? puncak[i] : 0.18;
    const tinggi = Math.max(2, nilai * h * 0.9);
    c.fillStyle = (i + 0.5) / JUMLAH_BAR <= kemajuan ? warna.main : warna.redup;
    c.fillRect(i * bw + bw * 0.22, (h - tinggi) / 2, Math.max(1, bw * 0.56), tinggi);
  }
}

export function gambarGel(v) {
  const g = document.querySelector('[data-mus-gel]');
  if (!g) return;
  const d = v.durasi > 0 ? v.durasi : 0;
  const kemajuan = d > 0 ? Math.min(1, v.posisi / d) : 0;
  const pct = x => `${(x * 100).toFixed(3)}%`;

  const knob = g.querySelector('[data-mus-knob]');
  if (knob) knob.style.left = pct(kemajuan);
  const knob2 = g.querySelector('[data-mus-knob2]');
  if (knob2) knob2.style.left = pct(kemajuan);
  const isi = g.querySelector('[data-mus-isi]');
  if (isi) isi.style.width = pct(kemajuan);

  const adaLoop = v.loop && v.loop.a !== null && v.loop.b !== null && d > 0;
  const band = g.querySelector('[data-mus-band]');
  if (band) {
    band.hidden = !adaLoop;
    if (adaLoop) {
      band.style.left = pct(v.loop.a / d);
      band.style.width = pct((v.loop.b - v.loop.a) / d);
    }
  }
  const tA = g.querySelector('[data-mus-tanda="a"]');
  const tB = g.querySelector('[data-mus-tanda="b"]');
  const adaA = v.loop && v.loop.a !== null && d > 0;
  const adaB = v.loop && v.loop.b !== null && d > 0;
  if (tA) { tA.hidden = !adaA; if (adaA) tA.style.left = pct(v.loop.a / d); }
  if (tB) { tB.hidden = !adaB; if (adaB) tB.style.left = pct(v.loop.b / d); }

  const cv = g.querySelector('canvas');
  if (cv) gambarWaveform(cv, v, kemajuan);

  g.setAttribute('aria-valuenow', String(Math.round(v.posisi)));
  g.setAttribute('aria-valuetext', L.formatWaktu(v.posisi));
}

export function pasangObserverGel(ambilTampilan) {
  const g = document.querySelector('[data-mus-gel]');
  const cv = g && g.querySelector('canvas');
  if (ro) ro.disconnect();
  gelUkuran = { w: 0, h: 0 };
  gelRenderKunci = '';
  if (cv) ukurKanvasGel(cv);
  if (g && typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => {
      const c = g.querySelector('canvas');
      if (c) ukurKanvasGel(c);
      gambarGel(ambilTampilan());
    });
    ro.observe(g);
  }
}

export function pasangInteraksiGel({ ambilTampilan, seekDenganMuat, setTeks }) {
  function posisiDariKlik(clientX, g) {
    const r = g.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (clientX - r.left) / Math.max(1, r.width)));
    return x * ambilTampilan().durasi;
  }

  function pratinjauPosisiSeek(pos) {
    const v = ambilTampilan();
    if (!v.sel || !(v.durasi > 0)) return;
    const p = L.klampPosisi(pos, v.durasi);
    setTeks('[data-mus-out="posisi"]', L.formatWaktu(p));
    setTeks('[data-mus-out="sisa"]', `−${L.formatWaktu(Math.max(0, v.durasi - p))}`);
    gambarGel({ ...v, posisi: p });
  }

  document.addEventListener('pointerdown', e => {
    if (cur !== 'musik') return;
    if (e.target.closest && e.target.closest('.mus-pin-markah')) return;
    const g = e.target.closest && e.target.closest('[data-mus-gel]');
    if (!g) return;
    seretGel = true;
    try { g.setPointerCapture(e.pointerId); } catch {}
    const pos = posisiDariKlik(e.clientX, g);
    seretPosisi = pos;
    pratinjauPosisiSeek(pos);
    seekDenganMuat(pos);
    seretTerakhir = Date.now();
  });

  document.addEventListener('pointermove', e => {
    if (!seretGel) return;
    const g = document.querySelector('[data-mus-gel]');
    if (!g) return;
    const pos = posisiDariKlik(e.clientX, g);
    seretPosisi = pos;
    pratinjauPosisiSeek(pos);
    const kini = Date.now();
    if (kini - seretTerakhir < 60) return;
    seretTerakhir = kini;
    if (M.keadaan().durasi) M.seek(pos);
  });

  const onGelUp = e => {
    if (!seretGel) return;
    seretGel = false;
    const g = document.querySelector('[data-mus-gel]');
    const target = g && typeof e.clientX === 'number' && Number.isFinite(e.clientX) && e.clientX > 0
      ? posisiDariKlik(e.clientX, g)
      : seretPosisi;
    seretPosisi = null;
    if (target !== null && target !== undefined) {
      if (M.keadaan().durasi) M.seek(target);
      else seekDenganMuat(target);
    }
  };
  document.addEventListener('pointerup', onGelUp);
  document.addEventListener('pointercancel', onGelUp);
}
