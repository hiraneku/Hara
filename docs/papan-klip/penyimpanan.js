/* ══════════════════════════════════════════════════════════════════════════
   Papan Klip Hara — penyimpanan lokal, privasi, dan siklus hidup item.

   Data utama disimpan di IndexedDB (bukan localStorage agar teks besar muat).
   Dua lapis perlindungan tersedia:
     1. Enkripsi seluruh basis data dengan frasa sandi (opsional).
     2. Koleksi terproteksi PIN/biometrik: isi, judul, dan versi item disimpan
        sebagai ciphertext di dalam koleksi; metadata non-sensitif tetap bisa
        ditampilkan sebagai kartu terkunci.

   Tidak ada pemantauan clipboard latar belakang. Pengambilan clipboard hanya
   terjadi melalui aksi eksplisit pengguna atau share ke Hara.
   ══════════════════════════════════════════════════════════════════════════ */

import {
  BATAS_KONTEN,
  VERSI_PAPAN,
  bersihkanKonten,
  bolehRekamTipe,
  buatJudulOtomatis,
  buatRingkasan,
  deteksiSensitif,
  deteksiTipe,
  domainDariTeks,
  gabungkanKlip,
  kedaluwarsaDariRetensi,
  normalisasiItem,
  normalisasiState,
  potongAman,
  TIPE_KLIP,
} from './murni.js?v=20261216024527';
import { MIN_FRASA } from '../core/aturan-frasa.js?v=20261216024527';

const muatEnkripsi = () => import('../core/enkripsi.js?v=20261216024527');
import {
  bukaCatatanTerenkripsi,
  bungkusCatatanTerenkripsi,
  kunciDariBytes,
  perbaruiCipherCatatan,
  segelCatatan,
  bukaCatatanSegel,
  catatGagalPin,
  cekTerkunciSementara,
  resetGagalPin,
} from '../core/kunci-data.js?v=20261216024527';
import {
  bukaPembungkus,
  daftarPembungkusDenganKunci,
} from '../core/kunci-perangkat.js?v=20261216024527';

const DB = 'hara-papan-klip-v1';
const TOKO = 'kv';
const KUNCI_ROOT = 'root';
const KUNCI_LS = 'hara.v1.papan-klip';
const FORMAT_LOKAL = 'hara-papan-klip-lokal';
const FORMAT_CADANGAN = 'hara-papan-klip-cadangan';
const FORMAT_CADANGAN_TERKUNCI = 'hara-papan-klip-cadangan-terenkripsi';

let dbp = null;
let cache = null;
let muatPromise = null;
let frasaSesi = '';
let antreanTulis = Promise.resolve();
const pinKoleksiSesi = new Map();
const isiKoleksiTerbuka = new Map();

const uid = (p = 'klip') => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
const sekarang = () => Date.now();
const salah = (kode, pesan) => Object.assign(new Error(pesan), { kode });
const clone = o => (typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o)));

function adaIdb() {
  try { return typeof indexedDB !== 'undefined' && !!indexedDB; } catch { return false; }
}

function bukaDb() {
  if (!adaIdb()) return Promise.resolve(null);
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    let req;
    try { req = indexedDB.open(DB, 1); } catch (e) { dbp = null; reject(e); return; }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(TOKO)) db.createObjectStore(TOKO);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbp = null; reject(req.error || new Error('Gagal membuka penyimpanan Papan Klip')); };
    req.onblocked = () => { dbp = null; reject(new Error('Penyimpanan Papan Klip diblokir')); };
  });
  return dbp;
}

async function bacaMentah() {
  const db = await bukaDb();
  if (!db) {
    /* Jangan menelan galat baca/JSON rusak: membaca sebagai "kosong" lalu
       menyimpan lagi bisa menimpa data yang sebenarnya masih ada. */
    const s = localStorage.getItem(KUNCI_LS);
    return s ? JSON.parse(s) : null;
  }
  return new Promise((res, rej) => {
    let tx;
    try { tx = db.transaction(TOKO, 'readonly'); }
    catch (e) { rej(e); return; }
    const req = tx.objectStore(TOKO).get(KUNCI_ROOT);
    req.onsuccess = () => res(req.result ?? null);
    req.onerror = () => rej(req.error || new Error('Gagal membaca Papan Klip'));
    tx.onabort = () => rej(tx.error || new Error('Transaksi baca Papan Klip dibatalkan'));
  });
}

async function tulisMentah(nilai) {
  const db = await bukaDb();
  if (!db) {
    try { localStorage.setItem(KUNCI_LS, JSON.stringify(nilai)); return true; } catch { return false; }
  }
  return new Promise((res, rej) => {
    const tx = db.transaction(TOKO, 'readwrite');
    tx.objectStore(TOKO).put(nilai, KUNCI_ROOT);
    tx.oncomplete = () => res(true);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error || new Error('Transaksi Papan Klip dibatalkan'));
  });
}

function stateKosong() {
  return normalisasiState({ versi: VERSI_PAPAN, items: [], koleksi: [], antrean: [] });
}

function adalahAmplopLokal(obj) {
  return !!(obj && obj.format === FORMAT_LOKAL && obj.paket);
}

function adalahTerkunciLokal(obj) {
  return adalahAmplopLokal(obj);
}

async function bukaAmplop(amplop, frasa) {
  if (!frasa) throw salah('PERLU_FRASE', 'Papan Klip terkunci — masukkan frasa sandi.');
  let teks;
  try { teks = await (await muatEnkripsi()).dekripsiTeks(amplop.paket, frasa); }
  catch { throw salah('FRASE_SALAH', 'Frasa sandi salah atau data Papan Klip rusak.'); }
  try { return normalisasiState(JSON.parse(teks)); }
  catch { throw salah('DATA_RUSAK', 'Data Papan Klip tidak dapat dibaca.'); }
}

async function bungkusState(state, frasa) {
  const paket = await (await muatEnkripsi()).enkripsiTeks(JSON.stringify(state), frasa);
  return { format: FORMAT_LOKAL, versi: 1, dibuat: new Date().toISOString(), paket };
}

function pastikanTidakTerkunci() {
  if (!cache) throw salah('BELUM_DIMUAT', 'Papan Klip belum dimuat.');
}

function tulisCache() {
  if (!cache) return Promise.resolve(false);
  /* Serialkan snapshot + enkripsi + tulis. Enkripsi PBKDF2 bersifat async, jadi
     menjalankannya di luar antrean dapat membuat ciphertext lama selesai
     terakhir dan menimpa keadaan yang lebih baru. */
  const operasi = async () => {
    if (!cache) return false;
    if (cache.pref.enkripsiLokal && !frasaSesi) {
      throw salah('PERLU_FRASE', 'Frasa sandi sesi tidak tersedia.');
    }
    cache.diubah = sekarang();
    const snapshot = clone(cache);
    const raw = snapshot.pref.enkripsiLokal
      ? await bungkusState(snapshot, frasaSesi)
      : snapshot;
    const ok = await tulisMentah(raw);
    if (ok === false) throw salah('TULIS_GAGAL', 'Penyimpanan Papan Klip tidak dapat ditulis. Perubahan hanya ada di memori.');
    return true;
  };
  const hasil = antreanTulis.catch(() => {}).then(operasi);
  antreanTulis = hasil.catch(() => {});
  return hasil;
}

/** Muat keadaan papan. Melempar {kode:'PERLU_FRASE'|'FRASE_SALAH'} bila terenkripsi. */
export async function muatPapanKlip({ frasa = '' } = {}) {
  if (cache) return cache;
  if (muatPromise) return muatPromise;
  muatPromise = (async () => {
    let raw;
    try { raw = await bacaMentah(); }
    catch (e) {
      throw salah('BACA_GAGAL', 'Penyimpanan Papan Klip tidak dapat dibaca. Data tidak diubah.');
    }
    if (!raw) {
      cache = stateKosong();
      return cache;
    }
    if (adalahTerkunciLokal(raw)) {
      const pakai = frasa || frasaSesi;
      cache = await bukaAmplop(raw, pakai);
      frasaSesi = pakai;
      cache.pref.enkripsiLokal = true;
      return cache;
    }
    cache = normalisasiState(raw);
    cache.pref.enkripsiLokal = false;
    return cache;
  })();
  try { return await muatPromise; }
  finally { muatPromise = null; }
}

export async function statusPenyimpananPapan() {
  if (cache) {
    return {
      ada: true,
      terkunci: false,
      enkripsiLokal: !!cache.pref.enkripsiLokal,
      jumlah: cache.items.length,
      koleksiTerkunci: cache.koleksi.filter(k => k.terkunci && !isiKoleksiTerbuka.has(k.id)).length,
    };
  }
  let raw = null;
  try { raw = await bacaMentah(); } catch { raw = null; }
  return {
    ada: !!raw,
    terkunci: adalahTerkunciLokal(raw),
    enkripsiLokal: adalahTerkunciLokal(raw),
    jumlah: raw && Array.isArray(raw.items) ? raw.items.length : 0,
    koleksiTerkunci: 0,
  };
}

export function ambilStatePapan() {
  pastikanTidakTerkunci();
  return cache;
}

/** Ringkasan ringan untuk widget/Beranda tanpa memuat isi terproteksi. */
export function ringkasanPapan() {
  if (!cache) return { jumlah: 0, pin: 0, templat: 0, sensitif: 0 };
  return {
    jumlah: cache.items.length,
    pin: cache.items.filter(i => i.disematkan).length,
    templat: cache.items.filter(i => i.adalahTemplat).length,
    sensitif: cache.items.filter(i => (i.sensitif || []).length).length,
  };
}

export async function bersihkanKedaluwarsa(waktu = sekarang()) {
  pastikanTidakTerkunci();
  const sebelum = cache.items.length;
  /* Klip yang disematkan tidak pernah dihapus otomatis (sesuai label setelan). */
  const terhapus = cache.items.filter(i => !i.disematkan && i.kedaluwarsa && i.kedaluwarsa <= waktu);
  if (!terhapus.length) return 0;
  const ids = new Set(terhapus.map(i => i.id));
  cache.items = cache.items.filter(i => !ids.has(i.id));
  cache.antrean = cache.antrean.filter(id => !ids.has(id));
  for (const k of cache.koleksi) {
    if (!k.terkunci || !isiKoleksiTerbuka.has(k.id)) continue;
    const peta = isiKoleksiTerbuka.get(k.id);
    ids.forEach(id => delete peta[id]);
  }
  await simpanSemuaKoleksiTerbuka();
  await tulisCache();
  return sebelum - cache.items.length;
}

/* ── Proyeksi item (gabungkan ciphertext koleksi yang sedang terbuka) ─────── */

function idKoleksiTerlindungi(item) {
  return (item.koleksi || []).filter(id => {
    const k = cache.koleksi.find(x => x.id === id);
    return k && k.terkunci;
  });
}

function payloadUntukItem(id) {
  for (const [kid, peta] of isiKoleksiTerbuka) {
    if (peta && peta[id]) return { kid, data: peta[id] };
  }
  return null;
}

/** Kembalikan item dengan plaintext bila tersedia; `terkunci:true` bila tidak. */
export function proyeksiItem(item) {
  if (!item) return null;
  const kids = idKoleksiTerlindungi(item);
  if (!kids.length) return { ...item, terkunci: false };
  const payload = payloadUntukItem(item.id);
  if (!payload) return { ...item, konten: '', versi: [], ringkasan: '', terkunci: true };
  return {
    ...item,
    judul: payload.data.judul || item.judul,
    konten: payload.data.konten || '',
    versi: Array.isArray(payload.data.versi) ? payload.data.versi : [],
    ringkasan: payload.data.ringkasan || '',
    sensitif: Array.isArray(payload.data.sensitif) ? payload.data.sensitif : [],
    terkunci: false,
  };
}

export function daftarItemTerbuka() {
  pastikanTidakTerkunci();
  return cache.items.map(proyeksiItem);
}

export function ambilItemTerbuka(id) {
  pastikanTidakTerkunci();
  return proyeksiItem(cache.items.find(i => i.id === id));
}

function pastikanBisaTulisKonten(item) {
  const kidTerkunci = idKoleksiTerlindungi(item);
  for (const kid of kidTerkunci) {
    if (!isiKoleksiTerbuka.has(kid)) throw salah('KOLEKSI_TERKUNCI', 'Buka kunci koleksi terproteksi terlebih dahulu.');
  }
}

function simpanKePetaTerbuka(item, { konten, judul, versi, ringkasan, sensitif }) {
  const kids = idKoleksiTerlindungi(item);
  for (const kid of kids) {
    if (!isiKoleksiTerbuka.has(kid)) continue;
    const peta = isiKoleksiTerbuka.get(kid);
    peta[item.id] = {
      judul: judul !== undefined ? judul : item.judul,
      konten: konten !== undefined ? konten : (peta[item.id]?.konten || ''),
      versi: versi !== undefined ? versi : (peta[item.id]?.versi || []),
      ringkasan: ringkasan !== undefined ? ringkasan : (peta[item.id]?.ringkasan || ''),
      sensitif: sensitif !== undefined ? sensitif : (peta[item.id]?.sensitif || []),
    };
  }
}

function paksaKosongkanAtRest(item) {
  item.konten = '';
  item.versi = [];
  item.ringkasan = '';
  item.sensitif = [];
  if (idKoleksiTerlindungi(item).length) item.judul = 'Item terlindungi';
  item.terkunci = idKoleksiTerlindungi(item).length > 0;
}

function paketKoleksi(peta) {
  return {
    title: 'Papan Klip Hara',
    blocks: [{ id: 'papan-klip-payload', type: 'code', content: JSON.stringify(peta || {}), meta: {} }],
    props: [], tags: [], tagsManual: [], stickers: [], cover: null,
  };
}

function bukaPaketKoleksi(obj) {
  const isi = obj && Array.isArray(obj.blocks) && obj.blocks[0] ? obj.blocks[0].content : '';
  try {
    const peta = JSON.parse(isi || '{}');
    return peta && typeof peta === 'object' && !Array.isArray(peta) ? peta : {};
  } catch { return {}; }
}

async function simpanSemuaKoleksiTerbuka() {
  for (const k of cache.koleksi) {
    if (!k.terkunci || !k.brankas || !isiKoleksiTerbuka.has(k.id)) continue;
    const pin = pinKoleksiSesi.get(k.id);
    if (!pin) continue;
    const peta = {};
    for (const item of cache.items) {
      if (!(item.koleksi || []).includes(k.id)) continue;
      const data = isiKoleksiTerbuka.get(k.id)[item.id];
      if (data) peta[item.id] = data;
    }
    k.brankas = await perbaruiCipherCatatan(k.brankas, paketKoleksi(peta), pin);
    isiKoleksiTerbuka.set(k.id, peta);
    k.diubah = sekarang();
  }
}

/* ── CRUD item ───────────────────────────────────────────────────────────── */

function terapkanRetensi(state) {
  const maks = state.pref.maksItem;
  const pin = [];
  const biasa = [];
  for (const i of state.items) (i.disematkan ? pin : biasa).push(i);
  biasa.sort((a, b) => b.dibuat - a.dibuat);
  const sisa = Math.max(0, maks - pin.length);
  state.items = [...pin, ...biasa.slice(0, sisa)];
  if (state.pref.retensiHari > 0) {
    const batas = sekarang() - state.pref.retensiHari * 86400000;
    state.items = state.items.filter(i => i.disematkan || i.dibuat >= batas);
  }
  const ids = new Set(state.items.map(i => i.id));
  state.antrean = [...new Set(state.antrean.filter(id => ids.has(id)))];
  /* Klip terproteksi yang tersaring retensi tidak boleh meninggalkan
     plaintext lama di peta sesi/brankas koleksi terbuka. */
  for (const peta of isiKoleksiTerbuka.values()) {
    for (const id of Object.keys(peta)) if (!ids.has(id)) delete peta[id];
  }
}

export async function tambahKlip(teks, opsi = {}) {
  pastikanTidakTerkunci();
  let konten = bersihkanKonten(teks);
  if (!konten && !opsi.izinkanKosong) throw salah('KOSONG', 'Tidak ada teks untuk disimpan.');
  if (konten.length > BATAS_KONTEN) konten = konten.slice(0, BATAS_KONTEN);
  const tipe = deteksiTipe(konten);
  /* Ambil manual dari clipboard tetap boleh saat jeda (aksi eksplisit), tetapi
     pengecualian tipe pengguna tetap dihormati. Penulisan/transformasi manual
     memakai `paksa` karena bukan perekaman otomatis. */
  const prefCek = opsi.manualClipboard ? { ...cache.pref, jedaRekam: false } : cache.pref;
  if (!bolehRekamTipe(tipe, prefCek) && !opsi.paksa) {
    return { disimpan: false, alasan: prefCek.jedaRekam ? 'jeda' : 'dikecualikan', item: null };
  }
  const targetKoleksi = [...new Set((Array.isArray(opsi.koleksi) ? opsi.koleksi : []).map(String))];
  for (const kid of targetKoleksi) {
    const k = cache.koleksi.find(x => x.id === kid);
    if (k?.terkunci && !isiKoleksiTerbuka.has(kid)) throw salah('KOLEKSI_TERKUNCI', 'Buka kunci koleksi tujuan terlebih dahulu.');
  }
  /* Deduplikasi tepat. Hanya konten yang sedang dapat dibaca yang dibandingkan. */
  if (!opsi.tanpaDedup) {
    const semua = cache.items.map(proyeksiItem);
    const sama = semua.find(i => !i.terkunci && i.konten === konten);
    if (sama) {
      const asli = cache.items.find(i => i.id === sama.id);
      if (!opsi.tanpaPemakaian) {
        asli.jumlahSalin += 1;
        asli.terakhirDipakai = sekarang();
      }
      if (targetKoleksi.length) {
        for (const kid of targetKoleksi) if (!asli.koleksi.includes(kid)) asli.koleksi.push(kid);
        if (idKoleksiTerlindungi(asli).length) {
          pastikanBisaTulisKonten(asli);
          simpanKePetaTerbuka(asli, { konten: sama.konten, judul: sama.judul, versi: sama.versi, ringkasan: sama.ringkasan, sensitif: sama.sensitif });
          paksaKosongkanAtRest(asli);
        }
      }
      await simpanSemuaKoleksiTerbuka();
      await tulisCache();
      return { disimpan: true, duplikat: true, item: proyeksiItem(asli) };
    }
  }
  const judul = potongAman(opsi.judul || (cache.pref.judulOtomatis ? buatJudulOtomatis(konten, tipe) : '') || 'Tanpa judul');
  const sensitif = cache.pref.peringatanSensitif ? deteksiSensitif(konten) : [];
  const item = normalisasiItem({
    id: opsi.id || uid(),
    judul,
    konten,
    tipe,
    tag: opsi.tag || [],
    koleksi: targetKoleksi,
    disematkan: !!opsi.disematkan,
    adalahTemplat: !!opsi.adalahTemplat,
    dibuat: opsi.dibuat || sekarang(),
    diubah: sekarang(),
    jumlahSalin: Math.max(0, Number(opsi.jumlahSalin) || 0),
    terakhirDipakai: Number(opsi.terakhirDipakai) || 0,
    sumber: opsi.sumber || { jenis: 'manual' },
    sensitif,
    kedaluwarsa: opsi.kedaluwarsa || kedaluwarsaDariRetensi(cache.pref.retensiHari, opsi.dibuat || sekarang()),
    ringkasan: cache.pref.ringkasanOtomatis ? buatRingkasan(konten) : '',
  });
  if (targetKoleksi.length && idKoleksiTerlindungi(item).length) {
    simpanKePetaTerbuka(item, { konten: item.konten, judul: item.judul, versi: [], ringkasan: item.ringkasan, sensitif: item.sensitif });
    paksaKosongkanAtRest(item);
  }
  cache.items.unshift(item);
  terapkanRetensi(cache);
  await simpanSemuaKoleksiTerbuka();
  await tulisCache();
  return { disimpan: true, duplikat: false, item: proyeksiItem(item), sensitif };
}

export async function perbaruiKlip(id, patch = {}) {
  pastikanTidakTerkunci();
  const item = cache.items.find(i => i.id === id);
  if (!item) return null;
  const ubahKonten = patch.konten !== undefined || patch.judul !== undefined
    || patch.ringkasan !== undefined || patch.versi !== undefined;
  if (ubahKonten) pastikanBisaTulisKonten(item);

  /* Ambil satu snapshot plaintext sebelum menyentuh apa pun. Semua hasil
     akhir dihitung dari snapshot ini agar pembaruan judul+isi sekaligus tidak
     menimpa isi baru dengan salinan lama (terutama untuk koleksi terproteksi). */
  const terbuka = proyeksiItem(item);
  const kontenLama = terbuka.konten || '';
  const judulLama = terbuka.judul || item.judul || 'Tanpa judul';
  const versiLama = Array.isArray(terbuka.versi) ? terbuka.versi : [];
  const kontenBaru = patch.konten !== undefined ? bersihkanKonten(patch.konten) : kontenLama;
  const kontenBerubah = patch.konten !== undefined && kontenBaru !== kontenLama;
  const tipeBaru = patch.tipe && TIPE_KLIP.includes(patch.tipe)
    ? patch.tipe
    : (kontenBerubah ? deteksiTipe(kontenBaru) : item.tipe);

  let judulBaru = patch.judul !== undefined ? potongAman(patch.judul, 180) : judulLama;
  if (kontenBerubah && cache.pref.judulOtomatis && patch.judul === undefined) {
    judulBaru = buatJudulOtomatis(kontenBaru, tipeBaru) || judulLama;
  }
  if (!judulBaru) judulBaru = buatJudulOtomatis(kontenBaru, tipeBaru) || 'Tanpa judul';

  let versiBaru = versiLama.slice();
  if (kontenBerubah) {
    versiBaru.push({ konten: kontenLama, judul: judulLama, diubah: sekarang() });
    versiBaru = versiBaru.slice(-30);
  } else if (Array.isArray(patch.versi)) {
    versiBaru = patch.versi.filter(v => v && typeof v.konten === 'string').slice(-30)
      .map(v => ({ konten: bersihkanKonten(v.konten), judul: String(v.judul || '').slice(0, 180), diubah: Number(v.diubah) || sekarang() }));
  }

  let sensitifBaru = Array.isArray(terbuka.sensitif) ? terbuka.sensitif : (item.sensitif || []);
  if (kontenBerubah) sensitifBaru = cache.pref.peringatanSensitif ? deteksiSensitif(kontenBaru) : [];
  let ringkasanBaru = terbuka.ringkasan || '';
  if (patch.ringkasan !== undefined) ringkasanBaru = String(patch.ringkasan ?? '').slice(0, 400);
  else if (kontenBerubah && cache.pref.ringkasanOtomatis) ringkasanBaru = buatRingkasan(kontenBaru);

  if (patch.tag !== undefined) {
    const tagMentah = Array.isArray(patch.tag) ? patch.tag : [];
    item.tag = [...new Set(tagMentah.map(t => String(t).trim()).filter(Boolean))].slice(0, 20);
  }
  if (patch.disematkan !== undefined) item.disematkan = !!patch.disematkan;
  if (patch.adalahTemplat !== undefined) item.adalahTemplat = !!patch.adalahTemplat;
  if (patch.kedaluwarsa !== undefined) item.kedaluwarsa = Number(patch.kedaluwarsa) || 0;

  if (idKoleksiTerlindungi(item).length) {
    simpanKePetaTerbuka(item, {
      konten: kontenBaru,
      judul: judulBaru,
      versi: versiBaru,
      ringkasan: ringkasanBaru,
      sensitif: sensitifBaru,
    });
    item.tipe = tipeBaru;
    paksaKosongkanAtRest(item);
  } else {
    item.judul = judulBaru;
    item.konten = kontenBaru;
    item.tipe = tipeBaru;
    item.versi = versiBaru;
    item.ringkasan = ringkasanBaru;
    item.sensitif = sensitifBaru;
    item.terkunci = false;
  }
  item.diubah = sekarang();
  await simpanSemuaKoleksiTerbuka();
  await tulisCache();
  return proyeksiItem(item);
}

export async function hapusKlip(id) {
  pastikanTidakTerkunci();
  const idx = cache.items.findIndex(i => i.id === id);
  if (idx < 0) return false;
  const item = cache.items[idx];
  cache.items.splice(idx, 1);
  cache.antrean = cache.antrean.filter(x => x !== id);
  for (const peta of isiKoleksiTerbuka.values()) delete peta[id];
  await simpanSemuaKoleksiTerbuka();
  await tulisCache();
  return true;
}

export async function pulihkanVersiKlip(id, indeks) {
  const item = ambilItemTerbuka(id);
  if (!item || item.terkunci) return null;
  const v = (item.versi || [])[Number(indeks)];
  if (!v) return null;
  return perbaruiKlip(id, { konten: v.konten, judul: v.judul || item.judul });
}

export async function catatPemakaianKlip(id) {
  const item = cache.items.find(i => i.id === id);
  if (!item) return null;
  item.jumlahSalin += 1;
  item.terakhirDipakai = sekarang();
  item.diubah = sekarang();
  await tulisCache();
  return proyeksiItem(item);
}

export async function togglePinKlip(id) {
  const item = cache.items.find(i => i.id === id);
  if (!item) return null;
  item.disematkan = !item.disematkan;
  /* Sematan menang atas retensi. Saat dilepas, retensi berlaku lagi dari
     tanggal klip dibuat sehingga item lama tidak "kebal" selamanya. */
  item.kedaluwarsa = item.disematkan
    ? 0
    : kedaluwarsaDariRetensi(cache.pref.retensiHari, item.dibuat);
  item.diubah = sekarang();
  await tulisCache();
  return proyeksiItem(item);
}

export async function salinKlip(id) {
  const item = ambilItemTerbuka(id);
  if (!item || item.terkunci) return null;
  await catatPemakaianKlip(id);
  return item.konten;
}

export async function duplikatKlip(id) {
  const item = ambilItemTerbuka(id);
  if (!item || item.terkunci) return null;
  const r = await tambahKlip(item.konten, {
    judul: `${item.judul} (salinan)`,
    koleksi: item.koleksi.filter(kid => {
      const k = cache.koleksi.find(x => x.id === kid);
      return k && !k.terkunci;
    }),
    tag: item.tag,
    sumber: { jenis: 'duplikat', judul: item.judul },
    tanpaDedup: true,
    paksa: true,
  });
  return r.item;
}

/* ── Koleksi ─────────────────────────────────────────────────────────────── */

export async function buatKoleksi(nama, { pin = '', biometrik = false } = {}) {
  pastikanTidakTerkunci();
  const bersih = String(nama || '').trim().slice(0, 80);
  if (!bersih) throw salah('NAMA_KOSONG', 'Nama koleksi tidak boleh kosong.');
  const id = `kol_${sekarang().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const k = { id, nama: bersih, dibuat: sekarang(), diubah: sekarang(), terkunci: false, brankas: null, biometrik: null };
  if (pin) {
    if (String(pin).length < 4) throw salah('PIN_PENDEK', 'PIN minimal 4 karakter.');
    k.terkunci = true;
    k.brankas = await bungkusCatatanTerenkripsi(paketKoleksi({}), String(pin));
    pinKoleksiSesi.set(id, String(pin));
    isiKoleksiTerbuka.set(id, {});
    if (biometrik) await siapkanBiometrikInternal(k, String(pin));
  }
  cache.koleksi.push(k);
  await tulisCache();
  return { ...k };
}

export async function gantiNamaKoleksi(id, nama) {
  const k = cache.koleksi.find(x => x.id === id);
  if (!k) return null;
  k.nama = String(nama || '').trim().slice(0, 80) || k.nama;
  k.diubah = sekarang();
  await tulisCache();
  return { ...k };
}

export async function lindungiKoleksi(id, pin) {
  pastikanTidakTerkunci();
  const k = cache.koleksi.find(x => x.id === id);
  if (!k) throw salah('TIDAK_ADA', 'Koleksi tidak ditemukan.');
  if (k.terkunci) throw salah('SUDAH_TERKUNCI', 'Koleksi sudah terproteksi.');
  const pinStr = String(pin || '');
  if (pinStr.length < 4) throw salah('PIN_PENDEK', 'PIN minimal 4 karakter.');
  const peta = {};
  for (const item of cache.items) {
    if (!(item.koleksi || []).includes(id)) continue;
    pastikanBisaTulisKonten(item);
    const p = proyeksiItem(item);
    if (p.terkunci) throw salah('KOLEKSI_TERKUNCI', 'Buka koleksi terproteksi lain yang memuat item ini.');
    peta[item.id] = {
      judul: p.judul, konten: p.konten, versi: p.versi || [],
      ringkasan: p.ringkasan || '', sensitif: p.sensitif || [],
    };
  }
  k.terkunci = true;
  k.brankas = await bungkusCatatanTerenkripsi(paketKoleksi(peta), pinStr);
  k.diubah = sekarang();
  pinKoleksiSesi.set(id, pinStr);
  isiKoleksiTerbuka.set(id, peta);
  for (const item of cache.items) {
    if ((item.koleksi || []).includes(id)) paksaKosongkanAtRest(item);
  }
  await tulisCache();
  return { ...k };
}

export async function bukaKoleksi(id, pin) {
  pastikanTidakTerkunci();
  const k = cache.koleksi.find(x => x.id === id);
  if (!k || !k.terkunci) throw salah('TIDAK_ADA', 'Koleksi terproteksi tidak ditemukan.');
  if (isiKoleksiTerbuka.has(id)) return true;
  const rlId = 'papan-klip-' + id;
  const kunciTunggu = cekTerkunciSementara(rlId);
  if (kunciTunggu.terkunci) {
    throw salah('PIN_TERKUNCI', `Terlalu banyak percobaan PIN. Coba lagi dalam ${Math.ceil(kunciTunggu.sisaMs / 1000)} detik.`);
  }
  let obj;
  try { obj = await bukaCatatanTerenkripsi(k.brankas, String(pin || '')); }
  catch {
    catatGagalPin(rlId);
    throw salah('PIN_SALAH', 'PIN salah atau data koleksi rusak.');
  }
  resetGagalPin(rlId);
  const peta = bukaPaketKoleksi(obj);
  pinKoleksiSesi.set(id, String(pin));
  isiKoleksiTerbuka.set(id, peta);
  /* Bersihkan ciphertext basi untuk klip yang sudah kena retensi saat koleksi
     terkunci. PIN baru tersedia sekarang, jadi brankas bisa ditulis ulang. */
  await simpanSemuaKoleksiTerbuka();
  await tulisCache();
  return true;
}

export function kunciKoleksi(id) {
  pinKoleksiSesi.delete(id);
  isiKoleksiTerbuka.delete(id);
  return true;
}

export function kunciSemuaKoleksi() {
  pinKoleksiSesi.clear();
  isiKoleksiTerbuka.clear();
}

export function statusKoleksi(id) {
  const k = cache?.koleksi.find(x => x.id === id);
  if (!k) return null;
  return {
    terkunci: !!k.terkunci,
    terbuka: !k.terkunci || isiKoleksiTerbuka.has(id),
    biometrik: !!k.biometrik,
  };
}

export async function hapusKoleksi(id) {
  pastikanTidakTerkunci();
  const k = cache.koleksi.find(x => x.id === id);
  if (!k) return false;
  const terkait = cache.items.filter(i => (i.koleksi || []).includes(id));
  if (k.terkunci && !isiKoleksiTerbuka.has(id)) throw salah('KOLEKSI_TERKUNCI', 'Buka kunci koleksi sebelum menghapus.');
  for (const item of terkait) {
    const prot = idKoleksiTerlindungi(item).filter(x => x !== id);
    const p = proyeksiItem(item);
    if (prot.length) {
      for (const kid of prot) if (!isiKoleksiTerbuka.has(kid)) throw salah('KOLEKSI_TERKUNCI', 'Buka koleksi terproteksi lain terlebih dahulu.');
    } else {
      /* Keluar dari perlindungan terakhir → kembalikan plaintext. */
      item.konten = p.konten || '';
      item.judul = p.judul || item.judul;
      item.versi = p.versi || [];
      item.ringkasan = p.ringkasan || '';
      item.sensitif = p.sensitif || [];
    }
    item.koleksi = (item.koleksi || []).filter(x => x !== id);
    item.terkunci = prot.length > 0;
    if (prot.length) paksaKosongkanAtRest(item);
  }
  cache.koleksi = cache.koleksi.filter(x => x.id !== id);
  pinKoleksiSesi.delete(id);
  isiKoleksiTerbuka.delete(id);
  await simpanSemuaKoleksiTerbuka();
  await tulisCache();
  return true;
}

export async function aturKeanggotaanKoleksi(itemId, koleksiId, masuk) {
  pastikanTidakTerkunci();
  const item = cache.items.find(i => i.id === itemId);
  const k = cache.koleksi.find(x => x.id === koleksiId);
  if (!item || !k) return false;
  const sudah = (item.koleksi || []).includes(koleksiId);
  if (masuk && sudah) return true;
  if (!masuk && !sudah) return true;
  const terbuka = proyeksiItem(item);
  if (terbuka.terkunci) throw salah('KOLEKSI_TERKUNCI', 'Buka kunci koleksi yang memuat item ini.');
  if (masuk) {
    if (k.terkunci && !isiKoleksiTerbuka.has(koleksiId)) throw salah('KOLEKSI_TERKUNCI', 'Buka kunci koleksi tujuan.');
    item.koleksi = [...(item.koleksi || []), koleksiId];
    if (k.terkunci) {
      simpanKePetaTerbuka(item, {
        konten: terbuka.konten, judul: terbuka.judul, versi: terbuka.versi,
        ringkasan: terbuka.ringkasan, sensitif: terbuka.sensitif,
      });
      paksaKosongkanAtRest(item);
    }
  } else {
    const protSebelum = idKoleksiTerlindungi(item);
    item.koleksi = (item.koleksi || []).filter(x => x !== koleksiId);
    const protSesudah = idKoleksiTerlindungi(item);
    if (protSebelum.includes(koleksiId) && !protSesudah.length) {
      item.konten = terbuka.konten;
      item.judul = terbuka.judul;
      item.versi = terbuka.versi;
      item.ringkasan = terbuka.ringkasan;
      item.sensitif = terbuka.sensitif;
      item.terkunci = false;
    } else if (protSesudah.length) {
      paksaKosongkanAtRest(item);
    }
    if (isiKoleksiTerbuka.has(koleksiId)) delete isiKoleksiTerbuka.get(koleksiId)[itemId];
  }
  item.diubah = sekarang();
  await simpanSemuaKoleksiTerbuka();
  await tulisCache();
  return true;
}

/* ── Biometrik (WebAuthn PRF) untuk koleksi terproteksi ───────────────────── */

async function siapkanBiometrikInternal(k, pin) {
  const detail = await daftarPembungkusDenganKunci('papan-klip-' + k.id);
  if (!detail || !detail.meta) return false;
  let kunciPrf = detail.kunciPrf;
  /* Banyak autentikator platform baru menerbitkan PRF pada operasi get(),
     bukan saat create(). Lakukan get() eksplisit bila perlu — jangan pernah
     jatuh diam-diam ke PIN yang lebih lemah untuk pembungkus biometrik. */
  if (!kunciPrf) {
    try { kunciPrf = await bukaPembungkus(detail.meta); }
    catch { return false; }
  }
  if (!kunciPrf) return false;
  const segel = await segelCatatan({ pin }, kunciPrf);
  k.biometrik = { credId: detail.meta.credId, salt: detail.meta.salt, segel };
  return true;
}

export async function siapkanBiometrikKoleksi(id) {
  pastikanTidakTerkunci();
  const k = cache.koleksi.find(x => x.id === id);
  if (!k || !k.terkunci) throw salah('TIDAK_ADA', 'Koleksi terproteksi tidak ditemukan.');
  const pin = pinKoleksiSesi.get(id);
  if (!pin) throw salah('KOLEKSI_TERKUNCI', 'Buka koleksi dengan PIN sebelum mengaktifkan biometrik.');
  const ok = await siapkanBiometrikInternal(k, pin);
  if (!ok) throw salah('BIOMETRIK_TIDAK_ADA', 'Perangkat/browser ini belum mendukung biometrik PRF.');
  await tulisCache();
  return true;
}

export async function bukaKoleksiBiometrik(id) {
  pastikanTidakTerkunci();
  const k = cache.koleksi.find(x => x.id === id);
  if (!k || !k.terkunci || !k.biometrik) throw salah('TIDAK_ADA', 'Biometrik belum disiapkan untuk koleksi ini.');
  const kunci = await bukaPembungkus(k.biometrik);
  let obj;
  try { obj = await bukaCatatanSegel(k.biometrik.segel, kunci); }
  catch { throw salah('BIOMETRIK_GAGAL', 'Verifikasi biometrik gagal.'); }
  return bukaKoleksi(id, obj.pin);
}

/* ── Antrean tempel & gabung ─────────────────────────────────────────────── */

export async function tambahAntrean(ids) {
  pastikanTidakTerkunci();
  const daftar = Array.isArray(ids) ? ids : [ids];
  for (const id of daftar) {
    if (!cache.antrean.includes(id) && cache.items.some(i => i.id === id)) cache.antrean.push(id);
  }
  await tulisCache();
  return [...cache.antrean];
}

export async function hapusAntrean(id) {
  cache.antrean = cache.antrean.filter(x => x !== id);
  await tulisCache();
  return [...cache.antrean];
}

export async function geserAntrean(id, arah) {
  const i = cache.antrean.indexOf(id);
  const j = i + (arah < 0 ? -1 : 1);
  if (i < 0 || j < 0 || j >= cache.antrean.length) return [...cache.antrean];
  const [x] = cache.antrean.splice(i, 1);
  cache.antrean.splice(j, 0, x);
  await tulisCache();
  return [...cache.antrean];
}

export async function kosongkanAntrean() {
  cache.antrean = [];
  await tulisCache();
}

export async function ambilBerikutnyaAntrean() {
  pastikanTidakTerkunci();
  while (cache.antrean.length) {
    const id = cache.antrean[0];
    const item = ambilItemTerbuka(id);
    if (!item || item.terkunci) { cache.antrean.shift(); continue; }
    cache.antrean.shift();
    await catatPemakaianKlip(id);
    await tulisCache();
    return item;
  }
  return null;
}

export async function gabungKlip(ids, opsi = {}) {
  pastikanTidakTerkunci();
  const items = [];
  for (const id of ids) {
    const p = ambilItemTerbuka(id);
    if (!p || p.terkunci) throw salah('KOLEKSI_TERKUNCI', 'Buka semua item terproteksi sebelum menggabungkan.');
    items.push(p);
  }
  const pemisah = opsi.pemisah !== undefined ? String(opsi.pemisah) : '\n';
  const konten = gabungkanKlip(items, pemisah);
  const r = await tambahKlip(konten, {
    judul: opsi.judul || '',
    sumber: { jenis: 'gabung', judul: `${items.length} item` },
    tanpaDedup: true,
    paksa: true,
  });
  return { ...r, konten };
}

/* ── Preferensi & enkripsi lokal ─────────────────────────────────────────── */

export async function simpanPrefPapan(patch = {}) {
  pastikanTidakTerkunci();
  const lama = cache.pref;
  cache.pref = normalisasiState({ items: cache.items, koleksi: cache.koleksi, antrean: cache.antrean, pref: { ...lama, ...patch } }).pref;
  if (patch.retensiHari !== undefined || patch.maksItem !== undefined) {
    if (patch.retensiHari !== undefined) {
      for (const item of cache.items) {
        if (item.disematkan) continue;
        item.kedaluwarsa = kedaluwarsaDariRetensi(cache.pref.retensiHari, item.dibuat);
      }
    }
    terapkanRetensi(cache);
    await simpanSemuaKoleksiTerbuka();
  }
  await tulisCache();
  return { ...cache.pref };
}

export async function pasangEnkripsiLokal(frasa) {
  pastikanTidakTerkunci();
  if (cache.pref.enkripsiLokal) return true;
  if (String(frasa || '').length < MIN_FRASA) throw salah('FRASE_PENDEK', `Frasa sandi minimal ${MIN_FRASA} karakter.`);
  frasaSesi = String(frasa);
  cache.pref.enkripsiLokal = true;
  await tulisCache();
  return true;
}

export async function gantiFrasaLokal(frasaLama, frasaBaru) {
  pastikanTidakTerkunci();
  if (!cache.pref.enkripsiLokal) throw salah('TIDAK_AKTIF', 'Enkripsi lokal belum aktif.');
  if (String(frasaBaru || '').length < MIN_FRASA) throw salah('FRASE_PENDEK', `Frasa sandi minimal ${MIN_FRASA} karakter.`);
  if (frasaLama !== frasaSesi) {
    /* Verifikasi terhadap ciphertext saat ini. */
    const raw = await bacaMentah();
    await bukaAmplop(raw, frasaLama);
  }
  frasaSesi = String(frasaBaru);
  await tulisCache();
  return true;
}

export async function matikanEnkripsiLokal(frasa) {
  pastikanTidakTerkunci();
  if (!cache.pref.enkripsiLokal) return true;
  if (frasa !== frasaSesi) {
    const raw = await bacaMentah();
    await bukaAmplop(raw, frasa);
  }
  cache.pref.enkripsiLokal = false;
  frasaSesi = '';
  await tulisCache();
  return true;
}

export function kunciSesiPapan() {
  cache = null;
  frasaSesi = '';
  kunciSemuaKoleksi();
}

/* ── Cadangan ────────────────────────────────────────────────────────────── */

function pastikanBisaCadangan() {
  for (const k of cache.koleksi) {
    if (k.terkunci && !isiKoleksiTerbuka.has(k.id)) throw salah('KOLEKSI_TERKUNCI', 'Buka semua koleksi terproteksi sebelum mencadangkan.');
  }
}

function stateUntukCadangan() {
  pastikanBisaCadangan();
  const salin = clone(cache);
  salin.items = salin.items.map(item => {
    const p = proyeksiItem(item);
    const bersih = { ...p };
    delete bersih.terkunci;
    return bersih;
  });
  salin.koleksi = salin.koleksi.map(k => ({ ...k, brankas: null, biometrik: null, terkunci: false }));
  salin.pref = { ...salin.pref, enkripsiLokal: false };
  return salin;
}

export async function eksporPapanKlip({ terenkripsi = false, frasa = '' } = {}) {
  pastikanTidakTerkunci();
  /* Koleksi PIN/biometrik tidak boleh diam-diam turun menjadi plaintext hanya
     karena pengguna lupa mencentang enkripsi cadangan. */
  if (cache.koleksi.some(k => k.terkunci) && !terenkripsi) {
    throw salah('PERLU_ENKRIPSI', 'Koleksi terproteksi mewajibkan cadangan terenkripsi dengan frasa sandi.');
  }
  const data = stateUntukCadangan();
  const isi = JSON.stringify({ format: FORMAT_CADANGAN, versi: VERSI_PAPAN, dibuat: new Date().toISOString(), data });
  if (!terenkripsi) return isi;
  if (String(frasa || '').length < MIN_FRASA) throw salah('FRASE_PENDEK', `Frasa sandi minimal ${MIN_FRASA} karakter.`);
  const paket = await (await muatEnkripsi()).enkripsiTeks(isi, String(frasa));
  return JSON.stringify({ format: FORMAT_CADANGAN_TERKUNCI, versi: 1, dibuat: new Date().toISOString(), paket }, null, 2);
}

export async function imporPapanKlip(teks, { frasa = '', mode = 'gabung' } = {}) {
  pastikanTidakTerkunci();
  let obj;
  try { obj = JSON.parse(String(teks)); } catch { throw salah('FORMAT', 'Berkas bukan cadangan Papan Klip Hara.'); }
  if (obj.format === FORMAT_CADANGAN_TERKUNCI) {
    if (!frasa) throw salah('PERLU_FRASE', 'Cadangan ini terenkripsi — masukkan frasa sandi.');
    let isi;
    try { isi = await (await muatEnkripsi()).dekripsiTeks(obj.paket, frasa); }
    catch { throw salah('FRASE_SALAH', 'Frasa sandi salah atau cadangan rusak.'); }
    try { obj = JSON.parse(isi); } catch { throw salah('DATA_RUSAK', 'Isi cadangan tidak dapat dibaca.'); }
  }
  if (obj.format !== FORMAT_CADANGAN || !obj.data) throw salah('FORMAT', 'Berkas bukan cadangan Papan Klip Hara.');
  const masuk = normalisasiState(obj.data);
  if (mode === 'ganti') {
    cache = normalisasiState({ ...masuk, pref: { ...masuk.pref, enkripsiLokal: cache.pref.enkripsiLokal } });
    kunciSemuaKoleksi();
  } else {
    const idAda = new Set(cache.items.map(i => i.id));
    const kontenAda = new Set(cache.items.map(proyeksiItem).filter(i => !i.terkunci).map(i => i.konten));
    for (const item of masuk.items) {
      if (idAda.has(item.id) || kontenAda.has(item.konten)) continue;
      cache.items.push(item);
      kontenAda.add(item.konten);
    }
    const kidAda = new Set(cache.koleksi.map(k => k.id));
    for (const k of masuk.koleksi) if (!kidAda.has(k.id)) cache.koleksi.push(k);
  }
  terapkanRetensi(cache);
  await simpanSemuaKoleksiTerbuka();
  await tulisCache();
  return { jumlah: masuk.items.length, total: cache.items.length };
}

export async function hapusSemuaPapan() {
  pastikanTidakTerkunci();
  /* Menghapus isi tidak boleh diam-diam mematikan perlindungan yang sudah
     dipilih pengguna. Pertahankan prefensi enkripsi dan frasa sesi. */
  const pref = { ...cache.pref };
  cache = normalisasiState({ pref });
  kunciSemuaKoleksi();
  await tulisCache();
  return true;
}

/* ── Utilitas untuk UI / integrasi ───────────────────────────────────────── */

export function koleksiOtomatis() {
  pastikanTidakTerkunci();
  const hitung = new Map();
  for (const item of cache.items) {
    hitung.set(item.tipe, (hitung.get(item.tipe) || 0) + 1);
    if (item.tipe === 'url') {
      const d = domainDariTeks(proyeksiItem(item).konten || '');
      if (d) hitung.set('domain:' + d, (hitung.get('domain:' + d) || 0) + 1);
    }
  }
  const tipe = [...hitung.entries()].filter(([k]) => !k.startsWith('domain:')).map(([id, n]) => ({ id, nama: id, jumlah: n, jenis: 'tipe' }));
  const domain = [...hitung.entries()].filter(([k]) => k.startsWith('domain:')).sort((a, b) => b[1] - a[1]).slice(0, 12)
    .map(([k, n]) => ({ id: k, nama: k.slice(7), jumlah: n, jenis: 'domain' }));
  return { tipe, domain, sering: cache.items.filter(i => i.jumlahSalin >= 3).length };
}

export function formatSumber(sumber) {
  if (!sumber || typeof sumber !== 'object') return '';
  return [sumber.aplikasi, sumber.judul, sumber.url].filter(Boolean).join(' · ');
}

/* Khusus pengujian: reset modul dan isi awal. Tidak dipakai UI produksi. */
export function __resetPapanKlipUntukUji(stateAwal = null) {
  cache = stateAwal ? normalisasiState(stateAwal) : stateKosong();
  frasaSesi = '';
  pinKoleksiSesi.clear();
  isiKoleksiTerbuka.clear();
  return cache;
}
export function __snapshotPapanKlipUntukUji() {
  return cache ? clone(cache) : null;
}
export function __statusKoleksiUntukUji() {
  return { pin: [...pinKoleksiSesi.keys()], terbuka: [...isiKoleksiTerbuka.keys()] };
}
export { uid as buatIdPapan, KUNCI_LS as KUNCI_PENYIMPANAN_LS, FORMAT_CADANGAN as FORMAT_CADANGAN_PAPAN, MIN_FRASA as MIN_FRASA_PAPAN };

/* Gunakan impor kunciDariBytes/bukaPembungkus agar modul ini juga memuat
   jalur biometrik secara statis (menjaga analisis dependensi tetap jelas). */
export const _biometrikTersedia = () => typeof kunciDariBytes === 'function' && typeof bukaPembungkus === 'function';