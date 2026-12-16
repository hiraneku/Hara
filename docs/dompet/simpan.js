/* Dompet Pribadi — Penyimpanan Lokal + Brankas AES-GCM 256-bit + Multi Undo/Redo + Auto-Lock.
   - Data biasa disimpan di localStorage ('hara.v1.dompet') untuk akses offline instan.
   - Saat dikunci dengan frasa sandi, payload dienkripsi dengan docs/core/enkripsi.js
     (PBKDF2-SHA256 310.000 iterasi + AES-GCM 256-bit) ke 'hara.v1.dompet.enc'
     dan data teks biasa DIHAPUS dari localStorage.
   - Mendukung cadangan JSON terenkripsi portabel, ganti frasa sandi langsung,
     auto-lock saat tidak aktif, serta Undo/Redo hingga 20 langkah.
   - Sinkronisasi langganan ke Kalender Hara selalu eksplisit, deterministik (`dompet-sub-{id}`),
     dan tidak pernah menimpa/menghapus acara pengguna lain. */

import { state, save } from '../core/store.js?v=20261216024527';
import { normalisasiAcara } from '../notes/kalender-acara-murni.js?v=20261216024527';
import {
  dataDompetAwal, normalisasiDompetData, normalisasiTransaksi, normalisasiLangganan,
  normalisasiAkun, normalisasiKategoriKustom, normalisasiTargetTabungan, normalisasiUtangPiutang,
  tambahSiklusTanggal, bangunAcaraLangganan, tanggalHariIniISO,
  kunciPeriodeDariTanggal, rentangPeriode, hitungRingkasanBulan, hitungSafeToSpend,
  daftarLanggananMendatang, formatNominal,
} from './logika.js?v=20261216024527';
import { hapusStrukTx } from './struk-db.js?v=20261216024527';

const KUNCI_DATA = 'hara.v1.dompet';
const KUNCI_ENC = 'hara.v1.dompet.enc';
const KUNCI_WIDGET = 'hara.v1.dompet.widget';
const MAKS_UNDO = 20;

export function ambilFrasaAktifUntukStruk() {
  return apakahDompetTerenkripsi() ? cacheFrasaAktif : '';
}

export function widgetDompetBerandaAktif() {
  return bacaLS(KUNCI_WIDGET) !== '0';
}

function kabariPrivasi() {
  if (typeof window !== 'undefined' && window.Event) window.document.dispatchEvent(new window.Event('bh-dompet-privasi'));
}

export function setWidgetBerandaDompet(aktif) {
  tulisLS(KUNCI_WIDGET, aktif ? '1' : '0');
  kabariPrivasi();
}

export function ringkasUntukBerandaBento(hariIniISO = tanggalHariIniISO()) {
  if (!widgetDompetBerandaAktif()) return null;
  if (apakahDompetTerkunci()) {
    return { ada: true, terkunci: true };
  }
  const hasAny = !!bacaLS(KUNCI_DATA) || !!cacheData;
  if (!hasAny) return null;
  const d = muatDompet();
  if (!d || (!d.transaksi.length && !d.langganan.length && !d.anggaranTotal)) return null;
  const bln = kunciPeriodeDariTanggal(hariIniISO, d.hariGajian);
  const per = rentangPeriode(bln, d.hariGajian);
  const ring = hitungRingkasanBulan(d, bln);
  const sts = hitungSafeToSpend(d, ring, per, hariIniISO);
  const mendesak = daftarLanggananMendatang(d.langganan, hariIniISO, 3).length;
  return {
    ada: true,
    terkunci: false,
    sembunyi: !!d.sembunyiNominal,
    saldoTeks: formatNominal(ring.saldo, d.mataUang, d.sembunyiNominal, { tampilkanPlus: ring.saldo > 0 }),
    stsTersedia: sts.tersedia,
    stsTeks: sts.tersedia ? formatNominal(Math.max(0, sts.perHari), d.mataUang, d.sembunyiNominal) : '',
    stsDefisit: sts.tersedia && sts.perHari < 0,
    sisaHari: sts.sisaHari,
    mendesak,
  };
}

let cacheData = null;
let cacheFrasaAktif = '';
let undoStack = [];
let redoStack = [];
let timerAutoLock = 0;
let antrianEnkripsi = Promise.resolve();
let enkripsiEpoch = 0;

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

export async function simpanDompet(dataBaru = cacheData, periksa = false) {
  const lama = cacheData;
  const bersih = normalisasiDompetData(dataBaru);
  cacheData = bersih;
  if (bersih.sembunyiNominal) kabariPrivasi();
  const json = JSON.stringify(bersih);
  if (apakahDompetTerenkripsi() && cacheFrasaAktif) {
    const frasa = cacheFrasaAktif;
    const epochSaatIni = enkripsiEpoch;
    const tugas = antrianEnkripsi.then(async () => {
      if (epochSaatIni !== enkripsiEpoch || !cacheFrasaAktif) return;
      const { enkripsiTeks } = await import('../core/enkripsi.js?v=20261216024527');
      const paket = await enkripsiTeks(json, frasa);
      if (epochSaatIni !== enkripsiEpoch || !cacheFrasaAktif) return;
      if (!tulisLS(KUNCI_ENC, JSON.stringify(paket))) return false;
      hapusLS(KUNCI_DATA);
      return true;
    });
    antrianEnkripsi = tugas.catch(() => {});
    try {
      const berhasil = await tugas;
      if (periksa && !berhasil) throw new Error('Dompet gagal disimpan');
    } catch (e) {
      if (periksa && cacheData === bersih && epochSaatIni === enkripsiEpoch) cacheData = lama;
      throw e;
    }
    return bersih;
  }
  if (!tulisLS(KUNCI_DATA, json) && periksa) {
    cacheData = lama;
    throw new Error('Dompet gagal disimpan');
  }
  return bersih;
}

export function hentikanAutoLock() {
  if (timerAutoLock) { clearTimeout(timerAutoLock); timerAutoLock = 0; }
}

export function segarkanTimerAutoLock(onKunci) {
  hentikanAutoLock();
  if (!apakahDompetTerenkripsi() || !cacheData) return;
  const menit = Number(cacheData.autoLockMenit) || 0;
  if (menit <= 0) return;
  timerAutoLock = setTimeout(() => {
    timerAutoLock = 0;
    if (kunciUlangDompet() && typeof onKunci === 'function') onKunci();
  }, menit * 60000);
  if (typeof timerAutoLock.unref === 'function') timerAutoLock.unref();
}

export async function aktifkanKunciDompet(frasa) {
  const { MIN_FRASA, enkripsiTeks } = await import('../core/enkripsi.js?v=20261216024527');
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
  const { dekripsiTeks } = await import('../core/enkripsi.js?v=20261216024527');
  const paket = JSON.parse(raw);
  const plain = await dekripsiTeks(paket, frasa);
  cacheData = normalisasiDompetData(JSON.parse(plain));
  cacheFrasaAktif = frasa;
  return cacheData;
}

export async function gantiFrasaKunciDompet(frasaLama, frasaBaru) {
  const { MIN_FRASA, enkripsiTeks } = await import('../core/enkripsi.js?v=20261216024527');
  if (typeof frasaBaru !== 'string' || frasaBaru.length < MIN_FRASA) {
    throw new Error(`Frasa sandi minimal ${MIN_FRASA} karakter`);
  }
  const data = await bukaKunciDompet(frasaLama);
  const paket = await enkripsiTeks(JSON.stringify(data), frasaBaru);
  if (!tulisLS(KUNCI_ENC, JSON.stringify(paket))) throw new Error('Penyimpanan penuh');
  hapusLS(KUNCI_DATA);
  cacheFrasaAktif = frasaBaru;
  cacheData = data;
  return true;
}

export function kunciUlangDompet() {
  hentikanAutoLock();
  if (!apakahDompetTerenkripsi()) return false;
  enkripsiEpoch++;
  cacheData = null;
  cacheFrasaAktif = '';
  kabariPrivasi();
  undoStack = [];
  redoStack = [];
  return true;
}

export async function nonaktifkanKunciDompet(frasa) {
  const data = await bukaKunciDompet(frasa);
  hentikanAutoLock();
  tulisLS(KUNCI_DATA, JSON.stringify(data));
  hapusLS(KUNCI_ENC);
  cacheFrasaAktif = '';
  cacheData = data;
  return data;
}

/* ── Cadangan JSON Terenkripsi Portabel (#12) ── */
export async function eksporCadanganTerenkripsi(frasa) {
  const d = siapkanAktif();
  const { buatCadanganTerenkripsi } = await import('../core/enkripsi.js?v=20261216024527');
  return await buatCadanganTerenkripsi(JSON.stringify(d), frasa);
}

export async function pulihkanCadanganJsonAtauTerenkripsi(teks, frasa = '') {
  const { adalahCadanganTerenkripsi, bukaCadanganTerenkripsi } = await import('../core/enkripsi.js?v=20261216024527');
  let rawJson = teks;
  if (adalahCadanganTerenkripsi(teks)) {
    if (!frasa) throw new Error('BUTUH_FRASA');
    rawJson = await bukaCadanganTerenkripsi(teks, frasa);
  }
  const bersih = normalisasiDompetData(JSON.parse(rawJson));
  await simpanDompet(bersih);
  return bersih;
}

export async function cekApakahCadanganTerenkripsi(teks) {
  const { adalahCadanganTerenkripsi } = await import('../core/enkripsi.js?v=20261216024527');
  return adalahCadanganTerenkripsi(teks);
}

/* ── Aksi Transaksi, Akun & Langganan (Undo/Redo multi-langkah hingga 20) ── */
function siapkanAktif() {
  const d = muatDompet();
  if (!d) throw new Error('Dompet terkunci');
  return d;
}

function catatUndo(label, dataSebelumnya) {
  undoStack.push({ label, snapshot: JSON.stringify(dataSebelumnya) });
  if (undoStack.length > MAKS_UNDO) undoStack.shift();
  redoStack = [];
}

export const adaUndoDompet = () => undoStack.length > 0;
export const adaRedoDompet = () => redoStack.length > 0;
export const jumlahUndoDompet = () => undoStack.length;

export async function urungkanAksiDompet() {
  if (!undoStack.length || apakahDompetTerkunci()) return null;
  const d = muatDompet();
  const entri = undoStack.pop();
  redoStack.push({ label: entri.label, snapshot: JSON.stringify(d) });
  const pulih = normalisasiDompetData(JSON.parse(entri.snapshot));
  await simpanDompet(pulih);
  return entri.label;
}

export async function ulangiAksiDompet() {
  if (!redoStack.length || apakahDompetTerkunci()) return null;
  const d = muatDompet();
  const entri = redoStack.pop();
  undoStack.push({ label: entri.label, snapshot: JSON.stringify(d) });
  const pulih = normalisasiDompetData(JSON.parse(entri.snapshot));
  await simpanDompet(pulih);
  return entri.label;
}

export async function tambahTransaksi(input) {
  const d = siapkanAktif();
  const tx = normalisasiTransaksi({
    ...input,
    akunId: input?.akunId || d.akun?.[0]?.id || 'akun-tunai',
  });
  if (!tx) return null;
  if (tx.tipe === 'transfer' && (!tx.akunTujuanId || tx.akunTujuanId === tx.akunId)) return null;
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
  if (hasil.tipe === 'transfer' && (!hasil.akunTujuanId || hasil.akunTujuanId === hasil.akunId)) return null;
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
  if (terhapus.adaStruk) hapusStrukTx(terhapus.id).catch(() => {});
  return terhapus;
}

/* ── CRUD Akun / Kantong (#1) ── */
export async function tambahAkun(input) {
  const d = siapkanAktif();
  const akun = normalisasiAkun(input, d.akun.length);
  if (!akun) return null;
  catatUndo(`Tambah kantong ${akun.nama}`, d);
  d.akun.push(akun);
  await simpanDompet(d);
  return akun;
}

export async function ubahAkun(id, patch) {
  const d = siapkanAktif();
  const i = d.akun.findIndex(x => x.id === id);
  if (i < 0) return null;
  const hasil = normalisasiAkun({ ...d.akun[i], ...patch, id }, i);
  if (!hasil) return null;
  catatUndo(`Ubah kantong ${hasil.nama}`, d);
  d.akun[i] = hasil;
  await simpanDompet(d);
  return hasil;
}

export async function hapusAkun(id) {
  const d = siapkanAktif();
  if (d.akun.length <= 1) return false;
  const i = d.akun.findIndex(x => x.id === id);
  if (i < 0) return false;
  catatUndo(`Hapus kantong ${d.akun[i].nama}`, d);
  d.akun.splice(i, 1);
  await simpanDompet(d);
  return true;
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
  const lama = d.langganan[i];
  const idsKat = new Set((d.kategoriKustom || []).map(k => k.id));
  const riwayat = Array.isArray(lama.riwayatHarga) ? [...lama.riwayatHarga] : [];
  const nomBaru = Number(patch?.nominal);
  if (Number.isFinite(nomBaru) && nomBaru > 0 && nomBaru !== lama.nominal) {
    const hariIni = tanggalHariIniISO();
    if (!riwayat.length) riwayat.push({ tanggal: hariIni, nominal: lama.nominal });
    riwayat.push({ tanggal: hariIni, nominal: Math.round(nomBaru * 100) / 100 });
  }
  const hasil = normalisasiLangganan({ ...lama, ...patch, id, riwayatHarga: riwayat, diubah: Date.now() }, Date.now(), idsKat);
  if (!hasil) return null;
  catatUndo(`Ubah langganan ${hasil.nama}`, d);
  d.langganan[i] = hasil;
  await simpanDompet(d);
  return hasil;
}

/* ── CRUD Kategori Kustom (#4) ── */
export async function tambahKategoriKustom(input) {
  const d = siapkanAktif();
  const kk = normalisasiKategoriKustom(input);
  if (!kk) return null;
  if (d.kategoriKustom.some(x => x.id === kk.id)) return null;
  catatUndo(`Tambah kategori ${kk.label}`, d);
  d.kategoriKustom.push(kk);
  await simpanDompet(d);
  return kk;
}

export async function hapusKategoriKustom(id) {
  const d = siapkanAktif();
  const i = d.kategoriKustom.findIndex(x => x.id === id);
  if (i < 0) return false;
  catatUndo(`Hapus kategori ${d.kategoriKustom[i].label}`, d);
  d.kategoriKustom.splice(i, 1);
  delete d.anggaranKategori[id];
  await simpanDompet(d);
  return true;
}

/* ── CRUD Target Tabungan / Sinking Funds (#10) ── */
export async function tambahTargetTabungan(input) {
  const d = siapkanAktif();
  const g = normalisasiTargetTabungan(input, d.targetTabungan.length);
  if (!g) return null;
  catatUndo(`Tambah target ${g.nama}`, d);
  d.targetTabungan.push(g);
  await simpanDompet(d);
  return g;
}

export async function ubahTargetTabungan(id, patch) {
  const d = siapkanAktif();
  const i = d.targetTabungan.findIndex(x => x.id === id);
  if (i < 0) return null;
  const hasil = normalisasiTargetTabungan({ ...d.targetTabungan[i], ...patch, id }, i);
  if (!hasil) return null;
  catatUndo(`Ubah target ${hasil.nama}`, d);
  d.targetTabungan[i] = hasil;
  await simpanDompet(d);
  return hasil;
}

export async function hapusTargetTabungan(id) {
  const d = siapkanAktif();
  const i = d.targetTabungan.findIndex(x => x.id === id);
  if (i < 0) return false;
  catatUndo(`Hapus target ${d.targetTabungan[i].nama}`, d);
  d.targetTabungan.splice(i, 1);
  await simpanDompet(d);
  return true;
}

export async function setorTargetTabungan(id, nominal, dariAkunId = '', tanggal = tanggalHariIniISO()) {
  const d = siapkanAktif();
  const g = d.targetTabungan.find(x => x.id === id);
  const nom = Number(nominal);
  if (!g || !Number.isFinite(nom) || nom <= 0) return null;
  catatUndo(`Setor ${g.nama}`, d);
  g.terkumpul = Math.round((g.terkumpul + nom) * 100) / 100;
  if (dariAkunId && g.akunId && dariAkunId !== g.akunId) {
    const trf = normalisasiTransaksi({
      tipe: 'transfer',
      nominal: nom,
      judul: `Setor: ${g.nama}`,
      tanggal,
      akunId: dariAkunId,
      akunTujuanId: g.akunId,
    });
    if (trf) d.transaksi.unshift(trf);
  }
  await simpanDompet(d);
  return g;
}

/* ── CRUD Cicilan / Utang / Piutang (#11) ── */
export async function tambahUtangPiutang(input) {
  const d = siapkanAktif();
  const u = normalisasiUtangPiutang(input);
  if (!u) return null;
  catatUndo(`Tambah ${u.nama}`, d);
  d.utangPiutang.push(u);
  await simpanDompet(d);
  return u;
}

export async function ubahUtangPiutang(id, patch) {
  const d = siapkanAktif();
  const i = d.utangPiutang.findIndex(x => x.id === id);
  if (i < 0) return null;
  const hasil = normalisasiUtangPiutang({ ...d.utangPiutang[i], ...patch, id });
  if (!hasil) return null;
  catatUndo(`Ubah ${hasil.nama}`, d);
  d.utangPiutang[i] = hasil;
  await simpanDompet(d);
  return hasil;
}

export async function hapusUtangPiutang(id) {
  const d = siapkanAktif();
  const i = d.utangPiutang.findIndex(x => x.id === id);
  if (i < 0) return false;
  catatUndo(`Hapus ${d.utangPiutang[i].nama}`, d);
  d.utangPiutang.splice(i, 1);
  await simpanDompet(d);
  return true;
}

export async function bayarUtangPiutang(id, nominal, akunId = '', tanggal = tanggalHariIniISO()) {
  const d = siapkanAktif();
  const u = d.utangPiutang.find(x => x.id === id);
  const nom = Number(nominal);
  if (!u || !Number.isFinite(nom) || nom <= 0) return null;
  catatUndo(`Bayar ${u.nama}`, d);
  const bayar = Math.min(Math.max(0, u.nominalTotal - u.sudahBayar), nom);
  u.sudahBayar = Math.round((u.sudahBayar + bayar) * 100) / 100;
  if (u.sudahBayar >= u.nominalTotal) u.lunas = true;
  const tx = normalisasiTransaksi({
    tipe: u.jenis === 'piutang' ? 'masuk' : 'keluar',
    nominal: bayar,
    kategori: u.jenis === 'piutang' ? 'lainnya_masuk' : 'tagihan',
    judul: `${u.jenis === 'piutang' ? 'Terima' : 'Bayar'}: ${u.nama}`,
    tanggal,
    akunId: akunId || d.akun?.[0]?.id || 'akun-tunai',
    catatan: u.pihak ? `Pihak: ${u.pihak}` : '',
  });
  if (tx) d.transaksi.unshift(tx);
  await simpanDompet(d);
  return { item: u, transaksi: tx };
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
    akunId: d.akun?.[0]?.id || 'akun-tunai',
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
  const lainnya = daftarSekarang.filter(a => !String(a?.id || '').startsWith('dompet-sub-'));
  const baru = [];
  for (const s of d.langganan) {
    if (!s.aktif) continue;
    const mentah = bangunAcaraLangganan(s, d.mataUang, zona);
    const sah = normalisasiAcara(mentah);
    if (sah) baru.push(sah);
  }
  const lainnyaUp = lainnya.filter(a => !String(a?.id || '').startsWith('dompet-up-'));
  for (const u of d.utangPiutang || []) {
    if (u.lunas || !u.jatuhTempo) continue;
    const sisa = Math.max(0, u.nominalTotal - u.sudahBayar);
    const sah = normalisasiAcara({
      id: `dompet-up-${u.id}`,
      judul: `${u.jenis === 'piutang' ? 'Piutang' : 'Cicilan'}: ${u.nama} (${sisa})`,
      sepanjangHari: true,
      tanggalMulai: u.jatuhTempo,
      tanggalAkhir: u.jatuhTempo,
      kategori: 'personal',
      penting: true,
      zonaWaktu: zona || 'UTC',
      tag: ['dompet', u.jenis],
      prioritas: 2,
      persiapanMenit: 15,
    });
    if (sah) baru.push(sah);
  }
  state.acaraKalender = [...lainnyaUp, ...baru];
  save();
  return baru.length;
}

export function resetCacheDompetUntukUji() {
  hentikanAutoLock();
  cacheData = null;
  cacheFrasaAktif = '';
  undoStack = [];
  redoStack = [];
}
