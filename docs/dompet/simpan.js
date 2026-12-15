/* Dompet Pribadi — Penyimpanan Lokal + Brankas AES-GCM 256-bit (opsional).
   - Data biasa disimpan di localStorage ('hara.v1.dompet') untuk akses offline instan.
   - Saat dikunci dengan frasa sandi, payload dienkripsi dengan docs/core/enkripsi.js
     (PBKDF2-SHA256 310.000 iterasi + AES-GCM 256-bit) ke 'hara.v1.dompet.enc'
     dan data teks biasa DIHAPUS dari localStorage.
   - Sinkronisasi langganan ke Kalender Hara selalu eksplisit, deterministik (`dompet-sub-{id}`),
     dan tidak pernah menimpa/menghapus acara pengguna lain. */

import { state, save } from '../core/store.js?v=20261215134451';
import { normalisasiAcara } from '../notes/kalender-acara-murni.js?v=20261215134451';
import {
  dataDompetAwal, normalisasiDompetData, normalisasiTransaksi, normalisasiLangganan,
  tambahSiklusTanggal, bangunAcaraLangganan, tanggalHariIniISO,
} from './logika.js?v=20261215134451';

const KUNCI_DATA = 'hara.v1.dompet';
const KUNCI_ENC = 'hara.v1.dompet.enc';

let cacheData = null;
let cacheFrasaAktif = '';
let riwayatUndo = null;

function bacaLS(k) {
  try { return localStorage.getItem(k); } catch { return null; }
}
function tulisLS(k, v) {
  try { localStorage.setItem(k, v); return true; } catch { return false; }
}
function hapusLS(k) {
  try { localStorage.removeItem(k); return true; } catch { return false; }
}

export function apakahDompetTerenkripsi() {
  return !!bacaLS(KUNCI_ENC);
}

export function apakahDompetTerkunci() {
  return apakahDompetTerenkripsi() && !cacheData;
}

export function muatDompet() {
  if (cacheData) return cacheData;
  if (apakahDompetTerenkripsi()) return null;
  const raw = bacaLS(KUNCI_DATA);
  if (!raw) {
    cacheData = dataDompetAwal();
    return cacheData;
  }
  try {
    cacheData = normalisasiDompetData(JSON.parse(raw));
  } catch {
    cacheData = dataDompetAwal();
  }
  return cacheData;
}

export async function simpanDompet(dataBaru = cacheData) {
  const bersih = normalisasiDompetData(dataBaru);
  cacheData = bersih;
  const json = JSON.stringify(bersih);
  if (apakahDompetTerenkripsi() && cacheFrasaAktif) {
    const { enkripsiTeks } = await import('../core/enkripsi.js?v=20261215134451');
    const paket = await enkripsiTeks(json, cacheFrasaAktif);
    tulisLS(KUNCI_ENC, JSON.stringify(paket));
    hapusLS(KUNCI_DATA);
    return bersih;
  }
  tulisLS(KUNCI_DATA, json);
  return bersih;
}

export async function aktifkanKunciDompet(frasa) {
  const { MIN_FRASA, enkripsiTeks } = await import('../core/enkripsi.js?v=20261215134451');
  if (typeof frasa !== 'string' || frasa.length < MIN_FRASA) {
    throw new Error(`Frasa sandi minimal ${MIN_FRASA} karakter`);
  }
  const aktif = muatDompet() || dataDompetAwal();
  const paket = await enkripsiTeks(JSON.stringify(aktif), frasa);
  if (!tulisLS(KUNCI_ENC, JSON.stringify(paket))) throw new Error('Penyimpanan penuh');
  hapusLS(KUNCI_DATA);
  cacheFrasaAktif = frasa;
  cacheData = aktif;
  return true;
}

export async function bukaKunciDompet(frasa) {
  const raw = bacaLS(KUNCI_ENC);
  if (!raw) return muatDompet();
  const { dekripsiTeks } = await import('../core/enkripsi.js?v=20261215134451');
  const paket = JSON.parse(raw);
  const plain = await dekripsiTeks(paket, frasa);
  cacheData = normalisasiDompetData(JSON.parse(plain));
  cacheFrasaAktif = frasa;
  return cacheData;
}

export function kunciUlangDompet() {
  if (!apakahDompetTerenkripsi()) return false;
  cacheData = null;
  cacheFrasaAktif = '';
  riwayatUndo = null;
  return true;
}

export async function nonaktifkanKunciDompet(frasa) {
  const data = await bukaKunciDompet(frasa);
  tulisLS(KUNCI_DATA, JSON.stringify(data));
  hapusLS(KUNCI_ENC);
  cacheFrasaAktif = '';
  cacheData = data;
  return data;
}

/* ── Aksi Transaksi & Langganan (dengan undo 1 langkah) ── */
function siapkanAktif() {
  const d = muatDompet();
  if (!d) throw new Error('Dompet terkunci');
  return d;
}

function catatUndo(label, dataSebelumnya) {
  riwayatUndo = { label, snapshot: JSON.stringify(dataSebelumnya) };
}

export function adaUndoDompet() {
  return !!riwayatUndo;
}

export async function urungkanAksiDompet() {
  if (!riwayatUndo || apakahDompetTerkunci()) return null;
  const label = riwayatUndo.label;
  const pulih = normalisasiDompetData(JSON.parse(riwayatUndo.snapshot));
  riwayatUndo = null;
  await simpanDompet(pulih);
  return label;
}

export async function tambahTransaksi(input) {
  const d = siapkanAktif();
  const tx = normalisasiTransaksi(input);
  if (!tx) return null;
  catatUndo(`Tambah ${tx.judul}`, d);
  d.transaksi.unshift(tx);
  await simpanDompet(d);
  return tx;
}

export async function ubahTransaksi(id, patch) {
  const d = siapkanAktif();
  const i = d.transaksi.findIndex(x => x.id === id);
  if (i < 0) return null;
  const hasil = normalisasiTransaksi({ ...d.transaksi[i], ...patch, id, diubah: Date.now() });
  if (!hasil) return null;
  catatUndo(`Ubah ${hasil.judul}`, d);
  d.transaksi[i] = hasil;
  await simpanDompet(d);
  return hasil;
}

export async function hapusTransaksi(id) {
  const d = siapkanAktif();
  const i = d.transaksi.findIndex(x => x.id === id);
  if (i < 0) return null;
  const terhapus = d.transaksi[i];
  catatUndo(`Hapus ${terhapus.judul}`, d);
  d.transaksi.splice(i, 1);
  await simpanDompet(d);
  return terhapus;
}

export async function tambahLangganan(input) {
  const d = siapkanAktif();
  const s = normalisasiLangganan(input);
  if (!s) return null;
  catatUndo(`Tambah langganan ${s.nama}`, d);
  d.langganan.push(s);
  await simpanDompet(d);
  return s;
}

export async function ubahLangganan(id, patch) {
  const d = siapkanAktif();
  const i = d.langganan.findIndex(x => x.id === id);
  if (i < 0) return null;
  const hasil = normalisasiLangganan({ ...d.langganan[i], ...patch, id, diubah: Date.now() });
  if (!hasil) return null;
  catatUndo(`Ubah langganan ${hasil.nama}`, d);
  d.langganan[i] = hasil;
  await simpanDompet(d);
  return hasil;
}

export async function hapusLangganan(id) {
  const d = siapkanAktif();
  const i = d.langganan.findIndex(x => x.id === id);
  if (i < 0) return null;
  const terhapus = d.langganan[i];
  catatUndo(`Hapus langganan ${terhapus.nama}`, d);
  d.langganan.splice(i, 1);
  await simpanDompet(d);
  return terhapus;
}

/** Catat pembayaran langganan sebagai transaksi keluar & majukan jatuh tempo berikutnya. */
export async function bayarLangganan(id, tanggalBayar = tanggalHariIniISO()) {
  const d = siapkanAktif();
  const s = d.langganan.find(x => x.id === id);
  if (!s) return null;
  catatUndo(`Bayar ${s.nama}`, d);
  const tx = normalisasiTransaksi({
    tipe: 'keluar',
    nominal: s.nominal,
    kategori: s.kategori,
    judul: s.nama,
    tanggal: tanggalBayar,
    catatan: `Langganan (${s.siklus})`,
    sumberLanggananId: s.id,
  });
  if (tx) d.transaksi.unshift(tx);
  s.jatuhTempo = tambahSiklusTanggal(s.jatuhTempo, s.siklus);
  s.diubah = Date.now();
  await simpanDompet(d);
  return { transaksi: tx, langganan: s };
}

export async function sinkronLanggananKeKalender() {
  const d = siapkanAktif();
  const zona = (() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
  })();
  const daftarSekarang = Array.isArray(state.acaraKalender) ? state.acaraKalender : [];
  // Pertahankan seluruh acara pengguna selain prefiks dompet-sub-
  const lainnya = daftarSekarang.filter(a => !String(a?.id || '').startsWith('dompet-sub-'));
  const baru = [];
  for (const s of d.langganan) {
    if (!s.aktif) continue;
    const mentah = bangunAcaraLangganan(s, d.mataUang, zona);
    const sah = normalisasiAcara(mentah);
    if (sah) baru.push(sah);
  }
  state.acaraKalender = [...lainnya, ...baru];
  save();
  return baru.length;
}

export function resetCacheDompetUntukUji() {
  cacheData = null;
  cacheFrasaAktif = '';
  riwayatUndo = null;
}
