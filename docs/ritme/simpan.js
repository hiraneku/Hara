/* Ritme Harian — Penyimpanan Lokal + Brankas AES-GCM 256-bit + Multi Undo/Redo + Sinkron Beranda Bento.
   - Kunci utama: 'hara.v1.ritme' (plaintext) atau 'hara.v1.ritme.enc' (AES-GCM 256-bit saat dikunci).
   - Saat tidak dienkripsi, sinkron dua arah dengan Beranda Bento:
       • 'hara.beranda.bento.mood.v1'
       • 'hara.beranda.habit.v1'
       • membaca 'hara.beranda.bento.fokus.v1'
   - Saat dienkripsi, data mentah TIDAK disalin ke kunci plaintext Beranda. */

import {
  dataRitmeAwal, normalisasiRitmeData, normalisasiEntriMood, normalisasiHabit,
  tanggalHariIniISO, idAcakRitme, deteksiSlotSekarang, TAG_AKTIVITAS,
  habitDijadwalkanPada, ringkasRitmeUntukBeranda,
} from './logika.js?v=20261216024527';

const KUNCI_RITME = 'hara.v1.ritme';
const KUNCI_ENC = 'hara.v1.ritme.enc';
const KUNCI_BENTO_MOOD = 'hara.beranda.bento.mood.v1';
const KUNCI_BENTO_HABIT = 'hara.beranda.habit.v1';
const KUNCI_BENTO_FOKUS = 'hara.beranda.bento.fokus.v1';
const MAKS_UNDO = 20;

let cacheRitme = null;
let cacheFrasaAktif = '';
let undoStack = [];
let redoStack = [];
let antrianEnkripsiRitme = Promise.resolve();
let enkripsiEpochRitme = 0;
let timerAutoLock = 0;

function bacaLS(k) {
  try { return localStorage.getItem(k); } catch { return null; }
}
function tulisLS(k, v) {
  try { localStorage.setItem(k, v); return true; } catch { return false; }
}
function hapusLS(k) {
  try { localStorage.removeItem(k); return true; } catch { return false; }
}
function bacaJson(k, fallback = null) {
  const raw = bacaLS(k);
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}
function tulisJson(k, val) {
  return tulisLS(k, JSON.stringify(val));
}

export function apakahRitmeTerenkripsi() {
  return !!bacaLS(KUNCI_ENC);
}
export function apakahRitmeTerkunci() {
  return apakahRitmeTerenkripsi() && !cacheRitme;
}

export function bacaFokusHariIni() {
  const f = bacaJson(KUNCI_BENTO_FOKUS, null);
  if (!f || f.hari !== tanggalHariIniISO()) return 0;
  return Math.max(0, Math.round(Number(f.menitHari) || 0));
}

function gabungDariBeranda(data) {
  if (apakahRitmeTerenkripsi()) return;
  const moodBento = bacaJson(KUNCI_BENTO_MOOD, null);
  if (moodBento && typeof moodBento === 'object') {
    for (const [tgl, moodId] of Object.entries(moodBento)) {
      if (!data.jurnalMood[tgl]) {
        const ok = normalisasiEntriMood(moodId, tgl);
        if (ok) data.jurnalMood[tgl] = ok;
      }
    }
  }
  const habitBento = bacaJson(KUNCI_BENTO_HABIT, null);
  if (Array.isArray(habitBento) && habitBento.length) {
    const peta = new Map(data.habits.map(h => [h.id, h]));
    habitBento.forEach((hb, i) => {
      if (!hb?.id) return;
      const lokal = peta.get(hb.id);
      if (lokal) {
        const gabung = new Set([...lokal.riwayat, ...(Array.isArray(hb.riwayat) ? hb.riwayat : [])]);
        lokal.riwayat = [...gabung].sort().slice(-500);
      } else {
        const baru = normalisasiHabit(hb, i);
        if (baru) { data.habits.push(baru); peta.set(baru.id, baru); }
      }
    });
  }
  const ini = tanggalHariIniISO();
  const menit = bacaFokusHariIni();
  if (menit > 0 && data.jurnalMood[ini]) {
    data.jurnalMood[ini].fokusMenit = Math.max(data.jurnalMood[ini].fokusMenit || 0, menit);
  }
}

function cerminkanKeBeranda(data) {
  if (apakahRitmeTerenkripsi()) return;
  const petaMood = {};
  for (const k of Object.keys(data.jurnalMood).sort().slice(-45)) {
    petaMood[k] = data.jurnalMood[k].mood;
  }
  tulisJson(KUNCI_BENTO_MOOD, petaMood);
  const habitDots = data.habits.filter(h => !h.arsip).slice(0, 6).map(h => ({
    id: h.id,
    nama: h.nama,
    riwayat: h.riwayat.slice(-90),
  }));
  tulisJson(KUNCI_BENTO_HABIT, habitDots);
}

export function muatRitme() {
  if (!cacheRitme) {
    if (apakahRitmeTerenkripsi()) return null;
    const mentah = bacaJson(KUNCI_RITME, null);
    cacheRitme = mentah ? normalisasiRitmeData(mentah) : dataRitmeAwal();
  }
  gabungDariBeranda(cacheRitme);
  return cacheRitme;
}

export function simpanRitme(dataBaru = cacheRitme) {
  const bersih = normalisasiRitmeData(dataBaru);
  cacheRitme = bersih;
  if (apakahRitmeTerenkripsi() && cacheFrasaAktif) {
    // Antrikan enkripsi secara berurutan agar edit cepat tidak saling menimpa
    const snapshot = JSON.stringify(bersih);
    const frasa = cacheFrasaAktif;
    const epochSaatIni = enkripsiEpochRitme;
    antrianEnkripsiRitme = antrianEnkripsiRitme.then(async () => {
      if (epochSaatIni !== enkripsiEpochRitme || !cacheFrasaAktif) return;
      const { enkripsiTeks } = await import('../core/enkripsi.js?v=20261216024527');
      const paket = await enkripsiTeks(snapshot, frasa);
      if (epochSaatIni !== enkripsiEpochRitme || !cacheFrasaAktif) return;
      tulisLS(KUNCI_ENC, JSON.stringify(paket));
      hapusLS(KUNCI_RITME);
    }).catch(() => {});
    return bersih;
  }
  tulisJson(KUNCI_RITME, bersih);
  cerminkanKeBeranda(bersih);
  return bersih;
}

export function hentikanAutoLockRitme() {
  if (timerAutoLock) { clearTimeout(timerAutoLock); timerAutoLock = 0; }
}
export function segarkanTimerAutoLockRitme(onKunci) {
  hentikanAutoLockRitme();
  if (!apakahRitmeTerenkripsi() || !cacheRitme) return;
  const menit = Number(cacheRitme.autoLockMenit) || 0;
  if (menit <= 0) return;
  timerAutoLock = setTimeout(() => {
    timerAutoLock = 0;
    if (kunciUlangRitme() && typeof onKunci === 'function') onKunci();
  }, menit * 60000);
  if (typeof timerAutoLock.unref === 'function') timerAutoLock.unref();
}

function kabariKunci() {
  if (typeof window !== 'undefined' && window.Event) window.document.dispatchEvent(new window.Event('bh-ritme-kunci'));
}

export async function aktifkanKunciRitme(frasa) {
  const { MIN_FRASA, enkripsiTeks } = await import('../core/enkripsi.js?v=20261216024527');
  if (typeof frasa !== 'string' || frasa.length < MIN_FRASA) throw new Error(`Frasa sandi minimal ${MIN_FRASA} karakter`);
  const aktif = muatRitme() || dataRitmeAwal();
  const paket = await enkripsiTeks(JSON.stringify(aktif), frasa);
  if (!tulisLS(KUNCI_ENC, JSON.stringify(paket))) throw new Error('Penyimpanan penuh');
  hapusLS(KUNCI_RITME);
  cacheFrasaAktif = frasa;
  cacheRitme = aktif;
  // Hapus cermin lama hanya sesudah data berhasil masuk brankas.
  hapusLS(KUNCI_BENTO_MOOD);
  hapusLS(KUNCI_BENTO_HABIT);
  kabariKunci();
  return true;
}

export async function bukaKunciRitme(frasa) {
  const raw = bacaLS(KUNCI_ENC);
  if (!raw) return muatRitme();
  const { dekripsiTeks } = await import('../core/enkripsi.js?v=20261216024527');
  const plain = await dekripsiTeks(JSON.parse(raw), frasa);
  cacheRitme = normalisasiRitmeData(JSON.parse(plain));
  cacheFrasaAktif = frasa;
  return cacheRitme;
}

export async function gantiFrasaKunciRitme(frasaLama, frasaBaru) {
  const { MIN_FRASA, enkripsiTeks } = await import('../core/enkripsi.js?v=20261216024527');
  if (typeof frasaBaru !== 'string' || frasaBaru.length < MIN_FRASA) throw new Error(`Frasa sandi minimal ${MIN_FRASA} karakter`);
  const data = await bukaKunciRitme(frasaLama);
  const paket = await enkripsiTeks(JSON.stringify(data), frasaBaru);
  if (!tulisLS(KUNCI_ENC, JSON.stringify(paket))) throw new Error('Penyimpanan penuh');
  hapusLS(KUNCI_RITME);
  cacheFrasaAktif = frasaBaru;
  cacheRitme = data;
  return true;
}

export function kunciUlangRitme() {
  hentikanAutoLockRitme();
  if (!apakahRitmeTerenkripsi()) return false;
  enkripsiEpochRitme++;
  cacheRitme = null;
  cacheFrasaAktif = '';
  kabariKunci();
  undoStack = [];
  redoStack = [];
  return true;
}

export async function nonaktifkanKunciRitme(frasa) {
  const data = await bukaKunciRitme(frasa);
  hentikanAutoLockRitme();
  tulisJson(KUNCI_RITME, data);
  hapusLS(KUNCI_ENC);
  cacheFrasaAktif = '';
  cacheRitme = data;
  cerminkanKeBeranda(data);
  return data;
}

export async function eksporCadanganRitmeTerenkripsi(frasa) {
  const d = siapkan();
  const { buatCadanganTerenkripsi } = await import('../core/enkripsi.js?v=20261216024527');
  return await buatCadanganTerenkripsi(JSON.stringify(d), frasa);
}

export async function pulihkanCadanganRitme(teks, frasa = '') {
  const { adalahCadanganTerenkripsi, bukaCadanganTerenkripsi } = await import('../core/enkripsi.js?v=20261216024527');
  let raw = teks;
  if (adalahCadanganTerenkripsi(teks)) {
    if (!frasa) throw new Error('BUTUH_FRASA');
    raw = await bukaCadanganTerenkripsi(teks, frasa);
  }
  const bersih = normalisasiRitmeData(JSON.parse(raw));
  simpanRitme(bersih);
  return bersih;
}

export async function cekCadanganRitmeTerenkripsi(teks) {
  const { adalahCadanganTerenkripsi } = await import('../core/enkripsi.js?v=20261216024527');
  return adalahCadanganTerenkripsi(teks);
}

/* ── Undo / Redo 20 langkah ── */
function siapkan() {
  const d = muatRitme();
  if (!d) throw new Error('Ritme terkunci');
  return d;
}
function catatUndo(label, dataSebelum) {
  undoStack.push({ label, snapshot: JSON.stringify(dataSebelum) });
  if (undoStack.length > MAKS_UNDO) undoStack.shift();
  redoStack = [];
}
export const adaUndoRitme = () => undoStack.length > 0;
export const adaRedoRitme = () => redoStack.length > 0;

export function urungkanAksiRitme() {
  if (!undoStack.length || apakahRitmeTerkunci()) return null;
  const d = muatRitme();
  const e = undoStack.pop();
  redoStack.push({ label: e.label, snapshot: JSON.stringify(d) });
  simpanRitme(normalisasiRitmeData(JSON.parse(e.snapshot)));
  return e.label;
}

export function ulangiAksiRitme() {
  if (!redoStack.length || apakahRitmeTerkunci()) return null;
  const d = muatRitme();
  const e = redoStack.pop();
  undoStack.push({ label: e.label, snapshot: JSON.stringify(d) });
  simpanRitme(normalisasiRitmeData(JSON.parse(e.snapshot)));
  return e.label;
}

export function simpanCheckInMood(input) {
  const d = siapkan();
  const tgl = input?.tanggal || tanggalHariIniISO();
  const slot = input?.slot || deteksiSlotSekarang();
  const lama = d.jurnalMood[tgl];
  catatUndo('Check-in', d);
  const checkinsLama = Array.isArray(lama?.checkins) ? [...lama.checkins] : [];
  const ciBaru = {
    id: `ci-${slot}`,
    slot,
    mood: input?.mood || 'biasa',
    energi: Math.min(5, Math.max(1, Math.round(Number(input?.energi) || 3))),
    catatan: String(input?.catatan || '').trim().slice(0, 280),
    tags: [...new Set((Array.isArray(input?.tags) ? input.tags : []).map(x => String(x || '').trim()).filter(Boolean))].slice(0, 8),
    waktu: Date.now(),
  };
  const idx = checkinsLama.findIndex(c => c.slot === slot);
  if (idx >= 0) checkinsLama[idx] = ciBaru;
  else checkinsLama.push(ciBaru);

  // Gabungkan semua tag unik hari ini untuk Pattern Finder
  const tagsGabung = [...new Set([...(checkinsLama.flatMap(c => c.tags || []))])] .slice(0, 8);
  const syukurBaru = Array.isArray(input?.syukur) ? input.syukur : lama?.syukur;
  const menitFokus = tgl === tanggalHariIniISO() ? bacaFokusHariIni() : (input?.fokusMenit || 0);
  const ok = normalisasiEntriMood({
    ...lama,
    tanggal: tgl,
    mood: ciBaru.mood,
    energi: ciBaru.energi,
    catatan: ciBaru.catatan || lama?.catatan || '',
    syukur: syukurBaru,
    tags: tagsGabung,
    checkins: checkinsLama,
    fokusMenit: Math.max(menitFokus, Number(lama?.fokusMenit) || 0),
    waktu: ciBaru.waktu,
  }, tgl);
  if (!ok) return null;
  d.jurnalMood[tgl] = ok;
  simpanRitme(d);
  return ok;
}

export function toggleHabitTanggal(habitId, tanggalISO = tanggalHariIniISO()) {
  const d = siapkan();
  const h = d.habits.find(x => x.id === habitId);
  if (!h) return null;
  catatUndo(`Toggle ${h.nama}`, d);
  const i = h.riwayat.indexOf(tanggalISO);
  if (i >= 0) {
    h.riwayat.splice(i, 1);
    if (h.tipe === 'ukur') delete h.progres[tanggalISO];
  } else {
    h.riwayat.push(tanggalISO);
    h.riwayat.sort();
    if (h.tipe === 'ukur') h.progres[tanggalISO] = Math.max(h.progres[tanggalISO] || 0, h.targetUkur || 1);
  }
  simpanRitme(d);
  return h;
}

export function ubahProgresHabit(habitId, delta = 1, tanggalISO = tanggalHariIniISO()) {
  const d = siapkan();
  const h = d.habits.find(x => x.id === habitId);
  if (!h) return null;
  catatUndo(`Progres ${h.nama}`, d);
  if (!h.progres) h.progres = {};
  const baru = Math.max(0, Math.round(((h.progres[tanggalISO] || 0) + Number(delta)) * 100) / 100);
  if (baru <= 0) delete h.progres[tanggalISO];
  else h.progres[tanggalISO] = baru;
  const idx = h.riwayat.indexOf(tanggalISO);
  if (baru >= (h.targetUkur || 1)) {
    if (idx < 0) { h.riwayat.push(tanggalISO); h.riwayat.sort(); }
  } else if (idx >= 0) {
    h.riwayat.splice(idx, 1);
  }
  simpanRitme(d);
  return h;
}

export function toggleHariIstirahat(tanggalISO = tanggalHariIniISO()) {
  const d = siapkan();
  catatUndo('Hari istirahat', d);
  const i = d.hariIstirahat.indexOf(tanggalISO);
  if (i >= 0) d.hariIstirahat.splice(i, 1);
  else { d.hariIstirahat.push(tanggalISO); d.hariIstirahat.sort(); }
  simpanRitme(d);
  return d.hariIstirahat.includes(tanggalISO);
}

export function tambahHabit(input) {
  const d = siapkan();
  const h = normalisasiHabit({ id: idAcakRitme('h'), ...input, riwayat: [] }, d.habits.length);
  if (!h) return null;
  catatUndo(`Tambah ${h.nama}`, d);
  d.habits.push(h);
  simpanRitme(d);
  return h;
}

export function ubahHabit(id, patch) {
  const d = siapkan();
  const i = d.habits.findIndex(x => x.id === id);
  if (i < 0) return null;
  const ok = normalisasiHabit({ ...d.habits[i], ...patch, id }, i);
  if (!ok) return null;
  catatUndo(`Ubah ${ok.nama}`, d);
  d.habits[i] = ok;
  simpanRitme(d);
  return ok;
}

export function arsipHabit(id, status = true) {
  return ubahHabit(id, { arsip: !!status });
}

export function hapusHabit(id) {
  const d = siapkan();
  const i = d.habits.findIndex(x => x.id === id);
  if (i < 0) return false;
  catatUndo(`Hapus ${d.habits[i].nama}`, d);
  d.habits.splice(i, 1);
  simpanRitme(d);
  return true;
}

export function tambahTagKustom(label) {
  const d = siapkan();
  const bersih = String(label || '').trim().slice(0, 24);
  if (!bersih) return false;
  const ada = [...TAG_AKTIVITAS, ...(d.tagKustom || [])].some(t => t.toLowerCase() === bersih.toLowerCase());
  if (ada) return false;
  catatUndo(`Tag ${bersih}`, d);
  d.tagKustom = [...(d.tagKustom || []), bersih].slice(0, 24);
  simpanRitme(d);
  return true;
}

export function hapusTagKustom(label) {
  const d = siapkan();
  const i = (d.tagKustom || []).indexOf(label);
  if (i < 0) return false;
  catatUndo(`Hapus tag ${label}`, d);
  d.tagKustom.splice(i, 1);
  simpanRitme(d);
  return true;
}

export function ringkasRitmeUntukBerandaBento() {
  if (apakahRitmeTerkunci()) {
    return ringkasRitmeUntukBeranda(null, true, tanggalHariIniISO(), habitDijadwalkanPada);
  }
  const ada = !!localStorage.getItem(KUNCI_RITME);
  if (!ada && !cacheRitme) return { ada: false, terkunci: false };
  return ringkasRitmeUntukBeranda(muatRitme(), false, tanggalHariIniISO(), habitDijadwalkanPada);
}

export function imporEntriMoodBatch(entriList = []) {
  const d = siapkan();
  if (!Array.isArray(entriList) || !entriList.length) return 0;
  catatUndo('Impor CSV', d);
  let jml = 0;
  for (const e of entriList) {
    const ok = normalisasiEntriMood(e, e.tanggal);
    if (!ok) continue;
    d.jurnalMood[ok.tanggal] = ok;
    jml++;
  }
  if (jml > 0) simpanRitme(d);
  return jml;
}

export function resetCacheRitmeUntukUji() {
  hentikanAutoLockRitme();
  cacheRitme = null;
  cacheFrasaAktif = '';
  undoStack = [];
  redoStack = [];
}
