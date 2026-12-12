/* Pengaturan efek pemutar: disimpan di localStorage (global, satu set untuk semua lagu)
   dan diterapkan ke mesin lewat aturEfek(). Mendukung preset, reset per-efek, & master bypass (B9). */

import { normalisasiEfek, ubahEfekPure, resetSatuEfekPure, terapkanPresetEfekPure } from './efek-data.js?v=20261212035819';
import { aturEfek } from './mesin.js?v=20261212035819';

const KUNCI = 'hara.v2.musik.efek';
const KUNCI_BYPASS = 'hara.v2.musik.efek.bypass';
let cache = null;
let bypassCache = null;

function bacaJson(k) {
  try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; }
}

export function ambilEfek() {
  if (!cache) cache = normalisasiEfek(bacaJson(KUNCI));
  return cache;
}

export function ambilBypassEfek() {
  if (bypassCache === null) bypassCache = bacaJson(KUNCI_BYPASS) === true;
  return bypassCache;
}

function simpan() {
  try { localStorage.setItem(KUNCI, JSON.stringify(cache)); } catch (e) { /* abaikan: tetap di memori */ }
}

function kirimKeMesin() {
  aturEfek({ ...ambilEfek(), bypass: ambilBypassEfek() });
}

/* patch: { aktif?: boolean, p?: { idParam: nilai } } */
export function ubahEfek(id, patch) {
  cache = ubahEfekPure(ambilEfek(), id, patch);
  simpan();
  kirimKeMesin();
  return cache;
}

export function resetSatuEfek(id) {
  cache = resetSatuEfekPure(ambilEfek(), id);
  simpan();
  kirimKeMesin();
  return cache;
}

export function terapkanPresetEfek(presetId) {
  cache = terapkanPresetEfekPure(presetId);
  bypassCache = false;
  simpan();
  try { localStorage.setItem(KUNCI_BYPASS, 'false'); } catch {}
  kirimKeMesin();
  return cache;
}

export function aturBypassEfek(aktif) {
  bypassCache = !!aktif;
  try { localStorage.setItem(KUNCI_BYPASS, JSON.stringify(bypassCache)); } catch {}
  kirimKeMesin();
  return bypassCache;
}

/* C10: Pulihkan seluruh pengaturan efek + status bypass dari cadangan JSON. */
export function pulihkanEfek(data, bypass = false) {
  cache = normalisasiEfek(data);
  bypassCache = !!bypass;
  simpan();
  try { localStorage.setItem(KUNCI_BYPASS, JSON.stringify(bypassCache)); } catch {}
  kirimKeMesin();
  return cache;
}

/* Dipanggil sekali saat aplikasi dibuka. */
export function terapkanEfekTersimpan() {
  kirimKeMesin();
}
