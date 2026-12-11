/* Layar Visualizer (B6 — view 'musik-visual'): Spektrum Bar, Osiloskop Wave,
   dan Cincin Radial secara real-time via AnalyserNode on-demand.
   0% beban CPU saat layar ini ditutup atau tab aplikasi disembunyikan. */

import { cur, go, onAfterRender } from '../core/router.js?v=20261211234926';
import { t as tr } from '../core/i18n.js?v=20261211234926';
import * as M from './mesin.js?v=20261211234926';
import { ikon } from './ikon.js?v=20261211234926';

export const VISUAL_MODE = Object.freeze([
  { id: 'bars', nama: 'Spektrum Bar' },
  { id: 'wave', nama: 'Gelombang' },
  { id: 'radial', nama: 'Cincin Radial' },
]);

let mode = 'bars';
let sensitivitas = 1.2;
let jedaVisual = false;
let rafId = 0;
let freqBuf = null;
let timeBuf = null;
let terpasang = false;

export function visualModeAktif() { return mode; }

export function visualView() {
  const k = M.keadaan();
  const modeBtns = VISUAL_MODE.map(m => {
    const on = mode === m.id;
    return `<button type="button" class="mus-pg-opsi${on ? ' on' : ''}" data-vis="mode" data-nilai="${m.id}" aria-pressed="${on}">${tr(m.nama)}</button>`;
  }).join('');
  return `<div class="mus mus-set" data-mus-root data-vis-root>
    <header class="mus-set-kepala">
      <span class="mus-set-ikon">${ikon('visual')}</span>
      <div><h2 class="mus-set-h">${tr('Visualizer')}</h2>
      <p class="mus-catatan">${tr('Tampilan visual yang mengikuti musik secara real-time. Berhenti otomatis saat layar ditutup.')}</p></div>
    </header>
    <section class="mus-kartu mus-set-kartu mus-vis-kartu">
      <div class="mus-vis-kanvas-wrap">
        <canvas class="mus-vis-kanvas" data-vis-kanvas width="640" height="320" aria-label="${tr('Kanvas visualizer audio')}"></canvas>
      </div>
      <p class="mus-catatan mus-vis-info">${k.id ? `${k.judul || tr('Musik')} · ${k.status === 'putar' ? tr('Sedang diputar') : tr('Dijeda')}` : tr('Putar lagu untuk melihat pergerakan audio.')}</p>
      <div class="mus-pg-seg" role="group" aria-label="${tr('Mode visualizer')}">${modeBtns}</div>
      <div class="mus-pg-baris"><span class="mus-pg-label">${tr('Sensitivitas')}</span><output class="mus-pg-nilai" data-vis-out="sens">${Math.round(sensitivitas * 100)}%</output></div>
      <input type="range" class="mus-range" min="60" max="220" step="10" value="${Math.round(sensitivitas * 100)}" data-vis-input="sens" aria-label="${tr('Sensitivitas')}">
      <div class="mus-aksi-baris">
        <button type="button" class="mus-chip${jedaVisual ? ' on' : ''}" data-vis="jeda" aria-pressed="${jedaVisual}">${ikon(jedaVisual ? 'play' : 'pause')}<span>${tr(jedaVisual ? 'Lanjutkan visual' : 'Jeda visual')}</span></button>
      </div>
    </section>
  </div>`;
}

function hentikanLoop() {
  if (rafId && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(rafId);
  }
  rafId = 0;
}

function warnaVisual() {
  let aksen = '#4D775C', redup = 'rgba(24,24,21,.15)';
  if (typeof getComputedStyle === 'function' && document.documentElement) {
    try {
      const cs = getComputedStyle(document.documentElement);
      const a = cs.getPropertyValue('--mus-aksen').trim();
      const r = cs.getPropertyValue('--mus-gel-redup').trim();
      if (a) aksen = a;
      if (r) redup = r;
    } catch {}
  }
  return { aksen, redup };
}

function gambarFrame() {
  rafId = 0;
  if (cur !== 'musik-visual' || jedaVisual || document.visibilityState === 'hidden') return;
  const cv = document.querySelector('[data-vis-kanvas]');
  if (!cv) return;
  const c = cv.getContext?.('2d');
  if (!c) return;

  const r = cv.getBoundingClientRect?.();
  const dpr = self.devicePixelRatio || 1;
  const w = Math.max(160, Math.floor(r?.width || 320));
  const h = Math.max(120, Math.floor(r?.height || 200));
  if (cv.width !== Math.floor(w * dpr) || cv.height !== Math.floor(h * dpr)) {
    cv.width = Math.floor(w * dpr);
    cv.height = Math.floor(h * dpr);
  }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);

  const an = M.ambilAnalyser();
  const { aksen, redup } = warnaVisual();
  const n = an ? an.frequencyBinCount : 64;
  if (!freqBuf || freqBuf.length !== n) freqBuf = new Uint8Array(n);
  if (!timeBuf || timeBuf.length !== n) timeBuf = new Uint8Array(n);

  if (an && M.keadaan().status === 'putar') {
    an.getByteFrequencyData(freqBuf);
    an.getByteTimeDomainData(timeBuf);
  } else {
    freqBuf.fill(6);
    timeBuf.fill(128);
  }

  if (mode === 'bars') {
    const jumlah = Math.min(48, n);
    const step = Math.max(1, Math.floor(n / jumlah));
    const bw = w / jumlah;
    for (let i = 0; i < jumlah; i++) {
      const val = Math.min(1, (freqBuf[i * step] / 255) * sensitivitas);
      const bh = Math.max(4, val * (h - 24));
      c.fillStyle = val > 0.08 ? aksen : redup;
      c.fillRect(i * bw + bw * 0.18, h - bh - 8, Math.max(2, bw * 0.64), bh);
    }
  } else if (mode === 'wave') {
    c.beginPath();
    c.strokeStyle = aksen;
    c.lineWidth = 2.5;
    for (let i = 0; i < n; i++) {
      const x = (i / Math.max(1, n - 1)) * w;
      const v = ((timeBuf[i] - 128) / 128) * sensitivitas;
      const y = h / 2 + v * (h * 0.42);
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  } else {
    const cx = w / 2, cy = h / 2;
    const rDasar = Math.min(w, h) * 0.24;
    const jumlah = Math.min(48, n);
    const step = Math.max(1, Math.floor(n / jumlah));
    c.strokeStyle = redup;
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(cx, cy, rDasar, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = aksen;
    c.lineWidth = 2.5;
    for (let i = 0; i < jumlah; i++) {
      const ang = (i / jumlah) * Math.PI * 2 - Math.PI / 2;
      const val = Math.min(1, (freqBuf[i * step] / 255) * sensitivitas);
      const rLuar = rDasar + Math.max(4, val * rDasar * 0.95);
      c.beginPath();
      c.moveTo(cx + Math.cos(ang) * rDasar, cy + Math.sin(ang) * rDasar);
      c.lineTo(cx + Math.cos(ang) * rLuar, cy + Math.sin(ang) * rLuar);
      c.stroke();
    }
  }

  if (typeof requestAnimationFrame === 'function') {
    rafId = requestAnimationFrame(gambarFrame);
  }
}

function mulaiLoopJikaPerlu() {
  hentikanLoop();
  if (cur !== 'musik-visual' || jedaVisual || document.visibilityState === 'hidden') return;
  gambarFrame();
}

function onClick(e) {
  if (cur !== 'musik-visual') return;
  const b = e.target.closest?.('[data-vis]');
  if (!b) return;
  if (b.dataset.vis === 'mode' && VISUAL_MODE.some(m => m.id === b.dataset.nilai)) {
    mode = b.dataset.nilai;
    go('musik-visual', { segar: true });
    return;
  }
  if (b.dataset.vis === 'jeda') {
    jedaVisual = !jedaVisual;
    go('musik-visual', { segar: true });
  }
}

function onInput(e) {
  if (cur !== 'musik-visual') return;
  const t = e.target;
  if (!t?.matches?.('[data-vis-input="sens"]')) return;
  sensitivitas = Math.max(0.6, Math.min(2.2, Number(t.value) / 100));
  const out = document.querySelector('[data-vis-out="sens"]');
  if (out) out.textContent = `${Math.round(sensitivitas * 100)}%`;
}

export function pasangVisual() {
  if (terpasang) return;
  terpasang = true;
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hentikanLoop();
    else mulaiLoopJikaPerlu();
  });
  onAfterRender(layar => {
    if (layar === 'musik-visual') mulaiLoopJikaPerlu();
    else hentikanLoop();
  });
}
