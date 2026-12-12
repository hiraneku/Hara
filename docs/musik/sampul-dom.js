/* Menampilkan sampul lagu di DOM serta mengekstrak rona atmosfer lembut (B4)
   untuk latar belakang pemutar yang aman di Light maupun Dark mode. */

import * as S from './simpan.js?v=20261212052314';
import { hueDariId } from './logika.js?v=20261212052314';
import { ikon } from './ikon.js?v=20261212052314';

const warnaAtmosferCache = new Map();

function isi(el, id, url) {
  const hue = hueDariId(id);
  el.style.setProperty('--hue', String(hue));
  if (url) {
    el.classList.add('ada-sampul');
    el.innerHTML = `<img src="${url}" alt="" decoding="async" draggable="false">`;
  } else {
    el.classList.remove('ada-sampul');
    el.innerHTML = ikon('nota', 'sampul-ikon');
  }
}

/* Konversi RGB ke hue (0..359) dan saturasi agar atmosfer selalu harmonis & aman kontras. */
export function rgbKeHue(r, g, b) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const d = max - min;
  if (d < 0.04) return null;
  let h = 0;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return Math.round(((h * 60) + 360) % 360);
}

/* Ekstrak rona dominan sampul (cache per id) dengan fallback deterministik hueDariId(id). */
export async function warnaAtmosferSampul(id) {
  if (!id) return null;
  if (warnaAtmosferCache.has(id)) return warnaAtmosferCache.get(id);
  const fallback = { hue: hueDariId(id), dariSampul: false };
  const x = S.laguById(id);
  if (!x || !x.sampulAda || typeof Image === 'undefined' || typeof document === 'undefined') {
    warnaAtmosferCache.set(id, fallback);
    return fallback;
  }
  try {
    const url = await S.urlSampul(id);
    if (!url) { warnaAtmosferCache.set(id, fallback); return fallback; }
    const hue = await new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const cv = document.createElement('canvas');
          cv.width = 16; cv.height = 16;
          const ctx = cv.getContext?.('2d');
          if (!ctx) { resolve(null); return; }
          ctx.drawImage(img, 0, 0, 16, 16);
          const data = ctx.getImageData(0, 0, 16, 16).data;
          let r = 0, g = 0, b = 0, n = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] < 128) continue;
            r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
          }
          resolve(n ? rgbKeHue(r / n, g / n, b / n) : null);
        } catch { resolve(null); }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
    const hasil = hue !== null ? { hue, dariSampul: true } : fallback;
    warnaAtmosferCache.set(id, hasil);
    return hasil;
  } catch {
    warnaAtmosferCache.set(id, fallback);
    return fallback;
  }
}

export function lupakanWarnaAtmosfer(id) {
  warnaAtmosferCache.delete(id);
}

/* Terapkan variabel CSS --mus-ambient-hue pada kontainer pemutar .mus-pemutar. */
export async function terapkanAtmosfer(el, id) {
  if (!el || !id) return;
  el.style.setProperty('--mus-ambient-hue', String(hueDariId(id)));
  el.classList.add('mus-ambient-aktif');
  const info = await warnaAtmosferSampul(id);
  if (info && el.isConnected && el.dataset.ambientId === id) {
    el.style.setProperty('--mus-ambient-hue', String(info.hue));
  }
}

/* Isi satu elemen. Aman dipanggil berulang: hasil yang sudah usang dibuang. */
export async function pasangSampul(el, id) {
  el.dataset.sampulId = id;
  const x = S.laguById(id);
  let url = null;
  if (x && x.sampulAda) {
    try { url = await S.urlSampul(id); } catch (e) { url = null; }
  }
  if (el.dataset.sampulId !== id) return;   /* sudah dipakai untuk lagu lain */
  isi(el, id, url);
}

/* Isi semua elemen `[data-sampul-id]` di dalam root. */
export function segarSampul(root = document) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('[data-sampul-id]').forEach(el => {
    pasangSampul(el, el.dataset.sampulId);
  });
}
