/* Jembatan ringan suara latar belajar (Gelombang 2: lazy-load ambience.js).
   Menjaga chip Pomodoro Beranda, Standby, dan tool Asisten tetap sinkron 0-cost
   saat cold start; mesin audio & UI penuh dimuat on-demand lewat lazy-loader.js. */

import { muatAmbience } from './lazy-loader.js?v=20261215164910';

const KUNCI = 'hara.ambience.v1';
const JENIS_VALID = ['putih', 'merah-muda', 'cokelat'];
const HENTI_VALID = [0, 15, 30, 60];

let _mod = null;
let _muatP = null;
const _pendengar = new Set();

function bacaPrefAwal() {
  try {
    const d = JSON.parse(localStorage.getItem(KUNCI) || 'null');
    return {
      suara: d && JENIS_VALID.includes(d.suara) ? d.suara : 'merah-muda',
      volume: d && Number.isFinite(d.volume) ? Math.max(0, Math.min(1, d.volume)) : 0.35,
      henti: d && HENTI_VALID.includes(d.henti) ? d.henti : 0,
    };
  } catch {
    return { suara: 'merah-muda', volume: 0.35, henti: 0 };
  }
}

function pastikanMod() {
  if (_mod) return Promise.resolve(_mod);
  if (!_muatP) {
    _muatP = muatAmbience().then(m => {
      _mod = m;
      if (typeof m.onAmbienceUbah === 'function') {
        m.onAmbienceUbah(st => {
          for (const fn of _pendengar) {
            try { fn(st); } catch {}
          }
        });
      }
      return m;
    }).catch(err => {
      _muatP = null;
      throw err;
    });
  }
  return _muatP;
}

export function ambienceKeadaan() {
  if (_mod && typeof _mod.ambienceKeadaan === 'function') return _mod.ambienceKeadaan();
  const p = bacaPrefAwal();
  return { status: 'henti', suara: p.suara, volume: p.volume, henti: p.henti, sisaMs: null, ctxState: null };
}

export function onAmbienceUbah(fn) {
  if (typeof fn !== 'function') return () => {};
  _pendengar.add(fn);
  return () => _pendengar.delete(fn);
}

export async function toggleAmbienceJenis(jenis) {
  const m = await pastikanMod();
  return m.toggleAmbienceJenis(jenis);
}

export function bukaAmbience() {
  return pastikanMod().then(m => m.bukaAmbience()).catch(() => {});
}
