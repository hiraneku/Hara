/* Penyimpanan lokal modul Asisten Karakter Hara:
   - Multi-sesi riwayat percakapan (maks 40 sesi, 120 pesan/sesi) di localStorage.
   - Preferensi karakter dasar & privasi Living Context (siap diperluas di Fase 2–3). */

const KUNCI_SESI = 'hara.v1.asisten.sesi';
const KUNCI_AKTIF = 'hara.v1.asisten.aktif';
const KUNCI_PREF = 'hara.v1.asisten.pref';

export const MAKS_SESI = 40;
export const MAKS_PESAN_SESI = 120;

export const PREF_AWAL = Object.freeze({
  namaKarakter: 'Hara',
  panggilanUser: '',
  gaya: 'hangat',             /* hangat | santai | ringkas | profesional */
  izinKonteksHidup: true,
  izinMusik: true,
  izinKalender: true,
  izinMood: true,
  konfirmasiDestruktif: true,
});

function bacaJson(kunci, fallback) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(kunci);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function tulisJson(kunci, nilai) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(kunci, JSON.stringify(nilai));
    return true;
  } catch {
    return false;
  }
}

function idUnik(awalan = 'as') {
  return `${awalan}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

let cacheSesi = null;
let cacheAktif = null;
let cachePref = null;

export function normalisasiPref(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const gayaSah = ['hangat', 'santai', 'ringkas', 'profesional'].includes(r.gaya) ? r.gaya : PREF_AWAL.gaya;
  const nama = String(r.namaKarakter || PREF_AWAL.namaKarakter).trim().slice(0, 32) || PREF_AWAL.namaKarakter;
  const panggilan = String(r.panggilanUser || '').trim().slice(0, 32);
  return {
    namaKarakter: nama,
    panggilanUser: panggilan,
    gaya: gayaSah,
    izinKonteksHidup: typeof r.izinKonteksHidup === 'boolean' ? r.izinKonteksHidup : true,
    izinMusik: typeof r.izinMusik === 'boolean' ? r.izinMusik : true,
    izinKalender: typeof r.izinKalender === 'boolean' ? r.izinKalender : true,
    izinMood: typeof r.izinMood === 'boolean' ? r.izinMood : true,
    konfirmasiDestruktif: typeof r.konfirmasiDestruktif === 'boolean' ? r.konfirmasiDestruktif : true,
  };
}

export function ambilPrefAsisten() {
  if (!cachePref) cachePref = normalisasiPref(bacaJson(KUNCI_PREF, null));
  return { ...cachePref };
}

export function ubahPrefAsisten(patch = {}) {
  cachePref = normalisasiPref({ ...ambilPrefAsisten(), ...patch });
  tulisJson(KUNCI_PREF, cachePref);
  return { ...cachePref };
}

function normalisasiAksi(aksi) {
  if (!Array.isArray(aksi)) return [];
  return aksi
    .filter(x => x && typeof x.label === 'string' && typeof x.jenis === 'string')
    .slice(0, 8)
    .map(x => ({
      jenis: String(x.jenis),
      label: String(x.label).slice(0, 80),
      target: x.target !== undefined ? String(x.target) : '',
      sub: x.sub ? String(x.sub).slice(0, 100) : '',
    }));
}

function normalisasiKonfirmasi(k) {
  if (!k || typeof k !== 'object' || !k.tool) return null;
  const st = ['menunggu', 'disetujui', 'dibatalkan'].includes(k.status) ? k.status : 'menunggu';
  return {
    id: String(k.id || idUnik('kf')),
    tool: String(k.tool),
    args: k.args && typeof k.args === 'object' ? { ...k.args } : {},
    ringkasan: String(k.ringkasan || '').slice(0, 200),
    status: st,
  };
}

function normalisasiPesan(m) {
  if (!m || typeof m !== 'object') return null;
  const peran = m.peran === 'user' ? 'user' : 'assistant';
  const teks = String(m.teks || '').slice(0, 12000);
  const out = {
    id: String(m.id || idUnik('msg')),
    peran,
    teks,
    waktu: Number(m.waktu) || Date.now(),
    sumber: typeof m.sumber === 'string' ? m.sumber : '',
    toolDipakai: typeof m.toolDipakai === 'string' ? m.toolDipakai : '',
    aksi: normalisasiAksi(m.aksi),
    konfirmasi: normalisasiKonfirmasi(m.konfirmasi),
  };
  if (typeof m.pemikiran === 'string' && m.pemikiran.trim()) {
    out.pemikiran = m.pemikiran.slice(0, 6000);
  }
  if (typeof m.umpanBalik === 'string' && m.umpanBalik) {
    out.umpanBalik = m.umpanBalik;
  }
  if (Number.isFinite(Number(m.tokensPerSec)) && Number(m.tokensPerSec) > 0) {
    out.tokensPerSec = Number(m.tokensPerSec);
  }
  if (Array.isArray(m.sumberWeb) && m.sumberWeb.length) {
    out.sumberWeb = m.sumberWeb
      .filter(s => s && typeof s.url === 'string' && /^https?:\/\//i.test(s.url) && typeof s.judul === 'string')
      .slice(0, 6)
      .map(s => ({
        judul: String(s.judul).slice(0, 140),
        url: String(s.url).slice(0, 500),
        domain: String(s.domain || '').slice(0, 90),
        cuplikan: String(s.cuplikan || '').slice(0, 260),
      }));
  }
  return out;
}

function normalisasiSesi(s) {
  if (!s || typeof s !== 'object' || !s.id) return null;
  const pesan = Array.isArray(s.pesan)
    ? s.pesan.map(normalisasiPesan).filter(Boolean).slice(-MAKS_PESAN_SESI)
    : [];
  return {
    id: String(s.id),
    judul: String(s.judul || '').trim().slice(0, 72) || 'Obrolan baru',
    dibuat: Number(s.dibuat) || Date.now(),
    diubah: Number(s.diubah) || Number(s.dibuat) || Date.now(),
    pesan,
  };
}

function muatSesi() {
  if (cacheSesi) return cacheSesi;
  const raw = bacaJson(KUNCI_SESI, []);
  cacheSesi = Array.isArray(raw)
    ? raw.map(normalisasiSesi).filter(Boolean).sort((a, b) => b.diubah - a.diubah).slice(0, MAKS_SESI)
    : [];
  cacheAktif = bacaJson(KUNCI_AKTIF, null);
  return cacheSesi;
}

function simpanSesi() {
  if (!cacheSesi) return;
  cacheSesi.sort((a, b) => b.diubah - a.diubah);
  if (cacheSesi.length > MAKS_SESI) cacheSesi = cacheSesi.slice(0, MAKS_SESI);
  tulisJson(KUNCI_SESI, cacheSesi);
  if (cacheAktif) tulisJson(KUNCI_AKTIF, cacheAktif);
}

export function resetCacheAsisten() {
  cacheSesi = null;
  cacheAktif = null;
  cachePref = null;
}

export function daftarSesi() {
  return muatSesi().map(s => ({ ...s, pesan: s.pesan.slice() }));
}

export function sesiById(id) {
  return muatSesi().find(s => s.id === id) || null;
}

export function buatSesiBaru(judul = '') {
  const arr = muatSesi();
  const kini = Date.now();
  const s = {
    id: idUnik('sesi'),
    judul: String(judul || '').trim().slice(0, 72) || 'Obrolan baru',
    dibuat: kini,
    diubah: kini,
    pesan: [],
  };
  arr.unshift(s);
  cacheAktif = s.id;
  simpanSesi();
  return s;
}

export function sesiAktif() {
  const arr = muatSesi();
  let s = cacheAktif ? arr.find(x => x.id === cacheAktif) : null;
  if (!s) s = arr[0] || buatSesiBaru();
  cacheAktif = s.id;
  tulisJson(KUNCI_AKTIF, cacheAktif);
  return s;
}

export function pilihSesi(id) {
  const s = sesiById(id);
  if (!s) return sesiAktif();
  cacheAktif = s.id;
  tulisJson(KUNCI_AKTIF, cacheAktif);
  return s;
}

export function hapusSesi(id) {
  const arr = muatSesi();
  const i = arr.findIndex(s => s.id === id);
  if (i < 0) return false;
  arr.splice(i, 1);
  if (cacheAktif === id) cacheAktif = arr[0]?.id || null;
  simpanSesi();
  return true;
}

export function ubahJudulSesi(id, judul) {
  const s = sesiById(id);
  if (!s) return false;
  const bersih = String(judul || '').replace(/\s+/g, ' ').trim().slice(0, 72);
  if (!bersih) return false;
  s.judul = bersih;
  s.diubah = Date.now();
  simpanSesi();
  return true;
}

export function tambahPesan(sesiId, data) {
  const s = sesiById(sesiId) || sesiAktif();
  const msg = normalisasiPesan({ ...data, waktu: data?.waktu || Date.now() });
  if (!msg) return null;
  /* Judul otomatis dari pesan pertama pengguna bila sesi masih bernama bawaan. */
  if (msg.peran === 'user' && s.pesan.filter(x => x.peran === 'user').length === 0 && (s.judul === 'Obrolan baru' || !s.judul)) {
    const potong = msg.teks.replace(/\s+/g, ' ').trim().slice(0, 52);
    if (potong) s.judul = potong.length >= 52 ? `${potong}…` : potong;
  }
  s.pesan.push(msg);
  if (s.pesan.length > MAKS_PESAN_SESI) s.pesan = s.pesan.slice(-MAKS_PESAN_SESI);
  s.diubah = msg.waktu;
  simpanSesi();
  return msg;
}

export function perbaruiPesan(sesiId, msgId, patch = {}) {
  const s = sesiById(sesiId);
  if (!s) return null;
  const m = s.pesan.find(x => x.id === msgId);
  if (!m) return null;
  if (typeof patch.teks === 'string') m.teks = patch.teks.slice(0, 12000);
  if (patch.aksi !== undefined) m.aksi = normalisasiAksi(patch.aksi);
  if (patch.konfirmasi !== undefined) m.konfirmasi = normalisasiKonfirmasi(patch.konfirmasi);
  if (typeof patch.sumber === 'string') m.sumber = patch.sumber;
  if (typeof patch.umpanBalik === 'string') m.umpanBalik = patch.umpanBalik;
  s.diubah = Date.now();
  simpanSesi();
  return m;
}

export function cariRiwayatSesi(kueri) {
  const q = String(kueri || '').trim().toLowerCase();
  const arr = daftarSesi();
  if (!q) return arr;
  return arr.filter(s => {
    if (s.judul.toLowerCase().includes(q)) return true;
    return s.pesan.some(p => p.teks.toLowerCase().includes(q));
  });
}
