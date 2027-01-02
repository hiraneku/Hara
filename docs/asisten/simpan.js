import { normalisasiBukti } from './bukti.js?v=20261216024527';
import { mengandungRahasiaMemori } from './memori-idb.js?v=20261216024527';
import { normalisasiJejakSumber } from './konteks-pencarian.js?v=20261216024527';
/* Penyimpanan lokal modul Asisten Karakter Hara:
   - Multi-sesi riwayat percakapan (maks 40 sesi, 120 pesan/sesi) di localStorage.
   - Preferensi karakter dasar & privasi Living Context (siap diperluas di Fase 2–3). */

const KUNCI_SESI = 'hara.v1.asisten.sesi';
const KUNCI_AKTIF = 'hara.v1.asisten.aktif';
const KUNCI_PREF = 'hara.v1.asisten.pref';

export const MAKS_SESI = 40;
export const MAKS_PESAN_SESI = 120;

export const PREF_AWAL = Object.freeze({
  namaKarakter: 'Maou Sylvaine',
  panggilanUser: '',
  gaya: 'hangat',             /* hangat | santai | ringkas | profesional */
  izinKonteksHidup: true,
  izinMusik: true,
  izinKalender: true,
  izinMood: true,
  konfirmasiDestruktif: true,
  memoriAktif: true,          /* izinkan pakai & simpan memori jangka panjang */
  semantikLokalAktif: true,   /* peringkat semantik lokal 19K.14 (bisa dimatikan) */
  animasiTeks: 'halus',       /* halus | cepat | instan */
});

function normKompartemen(komp) {
  return komp === 'owner' ? 'owner' : 'ordinary';
}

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
    memoriAktif: typeof r.memoriAktif === 'boolean' ? r.memoriAktif : true,
    semantikLokalAktif: typeof r.semantikLokalAktif === 'boolean' ? r.semantikLokalAktif : true,
    animasiTeks: ['halus', 'cepat', 'instan'].includes(r.animasiTeks) ? r.animasiTeks : PREF_AWAL.animasiTeks,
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
  const st = ['menunggu', 'disetujui', 'dibatalkan', 'gagal'].includes(k.status) ? k.status : 'menunggu';
  return {
    id: String(k.id || idUnik('kf')),
    tool: String(k.tool),
    args: k.args && typeof k.args === 'object' ? { ...k.args } : {},
    ringkasan: String(k.ringkasan || '').slice(0, 200),
    status: st,
  };
}

function normalisasiSumberWeb(sumberWeb) {
  if (!Array.isArray(sumberWeb) || !sumberWeb.length) return [];
  return sumberWeb
    .filter(s => s && typeof s.url === 'string' && /^https?:\/\//i.test(s.url) && typeof s.judul === 'string')
    .slice(0, 6)
    .map(s => ({
      judul: String(s.judul).slice(0, 140),
      url: String(s.url).slice(0, 500),
      domain: String(s.domain || '').slice(0, 90),
      cuplikan: String(s.cuplikan || '').slice(0, 260),
    }));
}

/* 20.4 — Normalisasi jejak langkah agen bersama (pesan & varian): selain
   alat/ok, galat ringkas dan hasil verifikasi baca-ulang (20.2) ikut
   tersimpan — hanya nilai aman — agar status langkah tetap tampil persis
   setelah sesi dimuat ulang. */
function normalisasiJejakLangkah(list) {
  if (!Array.isArray(list) || !list.length) return undefined;
  const out = list
    .filter(j => j && typeof j.tool === 'string')
    .slice(0, 8)
    .map(j => ({
      langkah: Number(j.langkah) || 1,
      tool: String(j.tool).slice(0, 64),
      ok: !!j.ok,
      ...(typeof j.galat === 'string' && j.galat.trim() ? { galat: String(j.galat).slice(0, 64) } : {}),
      ...(j.verifikasi === 'ok' || j.verifikasi === 'gagal' ? { verifikasi: j.verifikasi } : {}),
    }));
  return out.length ? out : undefined;
}

/* 20.4 — Medan kejujuran agen (20.1–20.3) ikut tersimpan pada pesan/varian;
   nilai di luar enum dibuang. */
function terapkanMedanKejujuranAgen(out, m) {
  if (['loop', 'langkah-habis', 'terpotong'].includes(m?.alasanBerhenti)) out.alasanBerhenti = m.alasanBerhenti;
  if (m?.hasilParsial === true) out.hasilParsial = true;
  if (['tidak-ada-eksekusi', 'verifikasi-gagal'].includes(m?.klaimTanpaBukti)) out.klaimTanpaBukti = m.klaimTanpaBukti;
  return out;
}

function normalisasiVarian(v) {
  if (!v || typeof v !== 'object') return null;
  const jejak = normalisasiJejakSumber(v.konteksSumber);
  const jejakRusak = v.konteksSumber != null && !jejak;
  const out = {
    teks: String(v.teks || '').slice(0, 12000),
    waktu: Number(v.waktu) || Date.now(),
    sumber: typeof v.sumber === 'string' ? v.sumber : '',
    toolDipakai: typeof v.toolDipakai === 'string' ? v.toolDipakai : '',
    bukti: jejakRusak ? null : normalisasiBukti(v.bukti),
    aksi: normalisasiAksi(v.aksi),
    konfirmasi: normalisasiKonfirmasi(v.konfirmasi),
    ok: typeof v.ok === 'boolean' ? v.ok : undefined,
    konteksSumber: jejak || undefined,
  };
  if (jejakRusak) delete out.ok;
  if (out.ok === undefined) delete out.ok;
  if (out.konteksSumber === undefined) delete out.konteksSumber;
  if (typeof v.pemikiran === 'string' && v.pemikiran.trim()) {
    out.pemikiran = v.pemikiran.slice(0, 6000);
  }
  if (Number.isFinite(Number(v.tokensPerSec)) && Number(v.tokensPerSec) > 0) {
    out.tokensPerSec = Number(v.tokensPerSec);
  }
  if (typeof v.aura === 'string' && /^(?:mint|blush|slate|moon)$/.test(v.aura)) {
    out.aura = v.aura;
  }
  const jejakVarian = normalisasiJejakLangkah(v.jejakLangkah);
  if (jejakVarian) out.jejakLangkah = jejakVarian;
  terapkanMedanKejujuranAgen(out, v);
  const sw = normalisasiSumberWeb(v.sumberWeb);
  if (sw.length) out.sumberWeb = sw;
  return out;
}

function normalisasiPesan(m) {
  if (!m || typeof m !== 'object') return null;
  const peran = m.peran === 'user' ? 'user' : 'assistant';
  const teks = String(m.teks || '').slice(0, 12000);
  const jejak = peran==='assistant' ? normalisasiJejakSumber(m.konteksSumber) : null;
  const jejakRusak = peran==='assistant' && m.konteksSumber != null && !jejak;
  const out = {
    id: String(m.id || idUnik('msg')),
    peran,
    teks,
    waktu: Number(m.waktu) || Date.now(),
    sumber: typeof m.sumber === 'string' ? m.sumber : '',
    toolDipakai: typeof m.toolDipakai === 'string' ? m.toolDipakai : '',
    bukti: peran==='assistant' && !jejakRusak ? normalisasiBukti(m.bukti) : null,
    aksi: normalisasiAksi(m.aksi),
    konfirmasi: normalisasiKonfirmasi(m.konfirmasi),
    ok: peran==='assistant' && !jejakRusak && typeof m.ok === 'boolean' ? m.ok : undefined,
    konteksSumber: peran==='assistant' && !jejakRusak ? jejak || undefined : undefined,
  };
  if (out.ok === undefined) delete out.ok;
  if (out.konteksSumber === undefined) delete out.konteksSumber;
  if (typeof m.pemikiran === 'string' && m.pemikiran.trim()) {
    out.pemikiran = m.pemikiran.slice(0, 6000);
  }
  if (typeof m.umpanBalik === 'string' && m.umpanBalik) {
    out.umpanBalik = m.umpanBalik;
  }
  if (typeof m.aura === 'string' && /^(?:mint|blush|slate|moon)$/.test(m.aura)) {
    out.aura = m.aura;
  }
  if (Number.isFinite(Number(m.tokensPerSec)) && Number(m.tokensPerSec) > 0) {
    out.tokensPerSec = Number(m.tokensPerSec);
  }
  if (typeof m.karakterId === 'string' && m.karakterId.trim()) out.karakterId = m.karakterId.trim().slice(0, 80);
  if (typeof m.karakterNama === 'string' && m.karakterNama.trim()) out.karakterNama = m.karakterNama.trim().slice(0, 48);
  if (typeof m.menanggapiId === 'string' && m.menanggapiId.trim()) out.menanggapiId = m.menanggapiId.trim().slice(0, 80);
  if (typeof m.menanggapiNama === 'string' && m.menanggapiNama.trim()) out.menanggapiNama = m.menanggapiNama.trim().slice(0, 48);
  if (typeof m.modeGrup === 'string' && m.modeGrup.trim()) out.modeGrup = m.modeGrup.trim().slice(0, 24);
  const sw = normalisasiSumberWeb(m.sumberWeb);
  if (sw.length) out.sumberWeb = sw;
  const jejakPesan = normalisasiJejakLangkah(m.jejakLangkah);
  if (jejakPesan) out.jejakLangkah = jejakPesan;
  /* 23.2 (S5): cuplikan ingatan transparan — maks 2, terpotong, dan
     cuplikan berper pola rahasia dibuang di gerbang persistensi ini. */
  if (peran === 'assistant' && Array.isArray(m.recall)) {
    const rec = m.recall
      .map(x => String(x || '').trim().slice(0, 90))
      .filter(x => x && !mengandungRahasiaMemori(x))
      .slice(0, 2);
    if (rec.length) out.recall = rec;
  }
  terapkanMedanKejujuranAgen(out, m);
  if (Array.isArray(m.varians) && m.varians.length) {
    const vars = m.varians.map(normalisasiVarian).filter(Boolean).slice(0, 10);
    if (vars.length) {
      out.varians = vars;
      const idx = Math.max(0, Math.min(vars.length - 1, Math.round(Number(m.varianAktif) || 0)));
      out.varianAktif = idx;
    }
  }
  return out;
}

function normalisasiAuthorsNoteSesi(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const teks = String(raw.teks || '').trim().slice(0, 500);
  const ked = Number(raw.kedalaman);
  return {
    aktif: typeof raw.aktif === 'boolean' ? raw.aktif : !!teks,
    teks,
    kedalaman: Number.isFinite(ked) ? Math.max(1, Math.min(6, Math.round(ked))) : 2,
  };
}

function normalisasiGrupSesi(g) {
  if (!g || typeof g !== 'object' || !g.id) return null;
  const peserta = Array.isArray(g.peserta)
    ? [...new Set(g.peserta.map(String).map(x => x.trim()).filter(Boolean))].slice(0, 3)
    : [];
  if (peserta.length < 2) return null;
  return {
    id: String(g.id).trim().slice(0, 180),
    nama: String(g.nama || 'Grup').trim().slice(0, 90) || 'Grup',
    peserta,
    mode: String(g.mode || 'ngobrol').trim().slice(0, 24) || 'ngobrol',
  };
}

function normalisasiSesi(s) {
  if (!s || typeof s !== 'object' || !s.id) return null;
  const pesan = Array.isArray(s.pesan)
    ? s.pesan.map(normalisasiPesan).filter(Boolean).slice(-MAKS_PESAN_SESI)
    : [];
  const out = {
    id: String(s.id),
    karakterId: String(s.karakterId || 'maou-sylvaine').trim() || 'maou-sylvaine',
    kompartemen: normKompartemen(s.kompartemen),
    judul: String(s.judul || '').trim().slice(0, 72) || 'Obrolan baru',
    dibuat: Number(s.dibuat) || Date.now(),
    diubah: Number(s.diubah) || Number(s.dibuat) || Date.now(),
    pesan,
  };
  const grup = normalisasiGrupSesi(s.grup);
  if (grup) out.grup = grup;
  const anSesi = normalisasiAuthorsNoteSesi(s.authorsNoteSesi);
  if (anSesi) out.authorsNoteSesi = anSesi;
  if (typeof s.moodSesi === 'string' && s.moodSesi.trim()) {
    out.moodSesi = s.moodSesi.trim().slice(0, 60);
  }
  return out;
}

export function ubahPengaturanSesi(idSesi, patch = {}) {
  const s = sesiById(idSesi);
  if (!s) return null;
  if (patch.authorsNoteSesi !== undefined) {
    if (patch.authorsNoteSesi === null) {
      delete s.authorsNoteSesi;
    } else {
      const norm = normalisasiAuthorsNoteSesi(patch.authorsNoteSesi);
      if (norm) s.authorsNoteSesi = norm;
      else delete s.authorsNoteSesi;
    }
  }
  if (patch.moodSesi !== undefined) {
    const m = String(patch.moodSesi || '').trim().slice(0, 60);
    if (m) s.moodSesi = m;
    else delete s.moodSesi;
  }
  s.diubah = Date.now();
  simpanSesi();
  return s;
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
  const ord = cacheSesi.filter(s => normKompartemen(s.kompartemen) === 'ordinary').slice(0, MAKS_SESI);
  const own = cacheSesi.filter(s => normKompartemen(s.kompartemen) === 'owner').slice(0, MAKS_SESI);
  cacheSesi = [...own, ...ord].sort((a, b) => b.diubah - a.diubah);
  tulisJson(KUNCI_SESI, cacheSesi);
  if (cacheAktif) tulisJson(KUNCI_AKTIF, cacheAktif);
}

export function resetCacheAsisten() {
  cacheSesi = null;
  cacheAktif = null;
  cachePref = null;
}

export function daftarSesi(karakterId = '', { kompartemen = null } = {}) {
  const kid = String(karakterId || '').trim();
  const saringKomp = kompartemen !== null && kompartemen !== undefined;
  const k = saringKomp ? normKompartemen(kompartemen) : '';
  return muatSesi()
    .filter(s => {
      if (kid) {
        if (s.grup || s.karakterId !== kid) return false;
      }
      if (saringKomp && normKompartemen(s.kompartemen) !== k) return false;
      return true;
    })
    .map(s => ({ ...s, kompartemen: normKompartemen(s.kompartemen), pesan: s.pesan.slice() }));
}

export function sesiById(id) {
  return muatSesi().find(s => s.id === id) || null;
}

export function buatSesiBaru(judulAtauOpsi = '', karakterIdParam = '') {
  const arr = muatSesi();
  const kini = Date.now();
  const isObj = judulAtauOpsi && typeof judulAtauOpsi === 'object';
  const judul = isObj ? judulAtauOpsi.judul : judulAtauOpsi;
  const karakterId = String((isObj ? judulAtauOpsi.karakterId : karakterIdParam) || 'maou-sylvaine').trim() || 'maou-sylvaine';
  const kompartemen = normKompartemen(isObj ? judulAtauOpsi.kompartemen : 'ordinary');
  const s = {
    id: idUnik('sesi'),
    karakterId,
    kompartemen,
    judul: String(judul || '').trim().slice(0, 72) || 'Obrolan baru',
    dibuat: kini,
    diubah: kini,
    pesan: [],
  };
  const grup = normalisasiGrupSesi(isObj ? judulAtauOpsi.grup : null);
  if (grup) s.grup = grup;
  arr.unshift(s);
  cacheAktif = s.id;
  simpanSesi();
  return s;
}

export function pilihSesiUntukKarakter(karakterId = 'maou-sylvaine', { kompartemen = 'ordinary' } = {}) {
  const kid = String(karakterId || 'maou-sylvaine').trim() || 'maou-sylvaine';
  const k = normKompartemen(kompartemen);
  const arr = muatSesi();
  const cocok = arr.find(s => !s.grup && s.karakterId === kid && normKompartemen(s.kompartemen) === k);
  if (cocok) {
    cacheAktif = cocok.id;
    tulisJson(KUNCI_AKTIF, cacheAktif);
    return cocok;
  }
  return buatSesiBaru({ karakterId: kid, kompartemen: k });
}

/**
 * Satu sesi bersama untuk satu komposisi grup + kompartemen.
 * Tidak pernah mencampur transkrip grup dengan obrolan pribadi karakter.
 */
export function pastikanSesiGrup({
  grupId = '',
  nama = 'Grup',
  peserta = [],
  karakterId = '',
  kompartemen = 'ordinary',
  mode = 'ngobrol',
  judul = '',
  sesiId = '',
  baru = false,
} = {}) {
  const arr = muatSesi();
  const k = normKompartemen(kompartemen);
  const ids = [...new Set((peserta || []).map(String).filter(Boolean))].slice(0, 3);
  const gid = String(grupId || `grup-${k}-${[...ids].sort().join('--')}`).slice(0, 180);
  const namaGrup = String(nama || 'Grup').trim().slice(0, 90) || 'Grup';
  const modeGrup = String(mode || 'ngobrol').trim().slice(0, 24) || 'ngobrol';

  let s = null;
  if (!baru && sesiId) {
    s = arr.find(x => x.id === sesiId && x.grup?.id === gid && normKompartemen(x.kompartemen) === k) || null;
  }
  if (!s && !baru) {
    s = arr.find(x => x.grup?.id === gid && normKompartemen(x.kompartemen) === k) || null;
  }
  if (!s) {
    s = buatSesiBaru({
      karakterId: String(karakterId || ids[0] || 'maou-sylvaine'),
      kompartemen: k,
      judul: String(judul || 'Obrolan grup baru'),
      grup: { id: gid, nama: namaGrup, peserta: ids, mode: modeGrup },
    });
  } else {
    const grupBaru = { id: gid, nama: namaGrup, peserta: ids, mode: modeGrup };
    if (JSON.stringify(s.grup) !== JSON.stringify(grupBaru)) {
      s.grup = grupBaru;
      s.diubah = s.diubah || Date.now();
      simpanSesi();
    }
  }
  cacheAktif = s.id;
  tulisJson(KUNCI_AKTIF, cacheAktif);
  return s;
}

export function sesiAktif(opsi = null) {
  const arr = muatSesi();
  if (opsi && typeof opsi === 'object' && opsi.kompartemen) {
    const k = normKompartemen(opsi.kompartemen);
    const kid = String(opsi.karakterId || '').trim();
    const kandidat = arr.filter(x => !x.grup);
    let s = cacheAktif ? kandidat.find(x => x.id === cacheAktif && normKompartemen(x.kompartemen) === k && (!kid || x.karakterId === kid)) : null;
    if (!s) s = kandidat.find(x => normKompartemen(x.kompartemen) === k && (!kid || x.karakterId === kid)) || buatSesiBaru({ karakterId: kid || 'maou-sylvaine', kompartemen: k });
    cacheAktif = s.id;
    tulisJson(KUNCI_AKTIF, cacheAktif);
    return s;
  }
  let s = cacheAktif ? arr.find(x => x.id === cacheAktif) : null;
  if (!s) s = arr[0] || buatSesiBaru();
  cacheAktif = s.id;
  tulisJson(KUNCI_AKTIF, cacheAktif);
  return s;
}

export function pilihSesi(id, { kompartemen = null } = {}) {
  const s = sesiById(id);
  if (!s) return sesiAktif();
  if (kompartemen !== null && normKompartemen(s.kompartemen) !== normKompartemen(kompartemen)) {
    return sesiAktif({ karakterId: s.karakterId, kompartemen });
  }
  cacheAktif = s.id;
  tulisJson(KUNCI_AKTIF, cacheAktif);
  return s;
}

// Satu ID per kompartemen, tanpa judul, isi pesan atau identitas karakter.
const kunciPintasan = komp => `hara.v1.asisten.pintasan.${normKompartemen(komp)}`;
export function pintasanSesi(komp) {
  try {
    const id = localStorage.getItem(kunciPintasan(komp));
    const sesi = id && sesiById(id);
    return sesi?.kompartemen === komp ? sesi : null;
  } catch { return null; }
}

export function aturPintasanSesi(komp, id) {
  if (id && sesiById(id)?.kompartemen !== komp) return false;
  try {
    if (id) localStorage.setItem(kunciPintasan(komp), id);
    else localStorage.removeItem(kunciPintasan(komp));
    return true;
  } catch { return false; }
}

export function hapusSesi(id) {
  const arr = muatSesi();
  const i = arr.findIndex(s => s.id === id);
  if (i < 0) return false;
  const komp = arr[i].kompartemen;
  if (pintasanSesi(komp)?.id === id) aturPintasanSesi(komp, null);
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
  const judulBawaan = !s.judul || s.judul === 'Obrolan baru' || s.judul === 'Obrolan grup baru';
  if (msg.peran === 'user' && s.pesan.filter(x => x.peran === 'user').length === 0 && judulBawaan) {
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
  if (typeof patch.teks === 'string') {
    m.bukti=null;
    m.konteksSumber=null;
    delete m.ok;
    m.teks = patch.teks.slice(0, 12000);
  }
  if (patch.aksi !== undefined) {
    m.aksi = normalisasiAksi(patch.aksi);
    m.bukti=null;
    m.konteksSumber=null;
    delete m.ok;
  }
  if (patch.konfirmasi !== undefined) m.konfirmasi = normalisasiKonfirmasi(patch.konfirmasi);
  if (typeof patch.sumber === 'string') m.sumber = patch.sumber;
  if (typeof patch.umpanBalik === 'string') m.umpanBalik = patch.umpanBalik;
  if (typeof patch.aura === 'string' && /^(?:mint|blush|slate|moon)$/.test(patch.aura)) m.aura = patch.aura;
  s.diubah = Date.now();
  simpanSesi();
  return m;
}

/* Fase 6.2 — Kontrol Percakapan: Multi-Varian (Swipe), Continue, Edit & Cabang Ulang, & Hapus */
function salinVarianDariPesan(m) {
  return normalisasiVarian({
    teks: m.teks,
    pemikiran: m.pemikiran || '',
    sumber: m.sumber || '',
    toolDipakai: m.toolDipakai || '',
    aura: m.aura || '',
    jejakLangkah: m.jejakLangkah || [],
    bukti: m.bukti,
    aksi: m.aksi || [],
    konfirmasi: m.konfirmasi || null,
    ok: m.ok,
    konteksSumber: m.konteksSumber || null,
    sumberWeb: m.sumberWeb || [],
    tokensPerSec: m.tokensPerSec || 0,
    waktu: m.waktu || Date.now(),
  });
}

function terapkanVarianKePesan(m, v) {
  const bersih = normalisasiVarian(v);
  if (!bersih) return;
  m.bukti = bersih.bukti;
  m.teks = bersih.teks;
  m.sumber = bersih.sumber;
  m.toolDipakai = bersih.toolDipakai;
  m.aksi = bersih.aksi;
  m.konfirmasi = bersih.konfirmasi;
  if (bersih.ok === undefined) delete m.ok;
  else m.ok = bersih.ok;
  m.konteksSumber = bersih.konteksSumber || null;
  m.waktu = bersih.waktu;
  if (bersih.pemikiran) m.pemikiran = bersih.pemikiran;
  else delete m.pemikiran;
  if (bersih.aura) m.aura = bersih.aura;
  else delete m.aura;
  if (bersih.jejakLangkah?.length) m.jejakLangkah = bersih.jejakLangkah;
  else delete m.jejakLangkah;
  if (bersih.tokensPerSec) m.tokensPerSec = bersih.tokensPerSec;
  else delete m.tokensPerSec;
  if (bersih.sumberWeb?.length) m.sumberWeb = bersih.sumberWeb;
  else delete m.sumberWeb;
}

export function tambahVarianPesan(sesiId, msgId, varianBaru = {}) {
  const s = sesiById(sesiId);
  if (!s) return null;
  const m = s.pesan.find(x => x.id === msgId);
  if (!m) return null;
  if (!Array.isArray(m.varians) || !m.varians.length) {
    m.varians = [salinVarianDariPesan(m)];
  }
  const baru = normalisasiVarian({ ...varianBaru, waktu: varianBaru.waktu || Date.now() });
  if (!baru) return null;
  m.varians.push(baru);
  if (m.varians.length > 10) m.varians = m.varians.slice(-10);
  m.varianAktif = m.varians.length - 1;
  terapkanVarianKePesan(m, baru);
  s.diubah = Date.now();
  simpanSesi();
  return m;
}

export function pilihVarianPesan(sesiId, msgId, indeks) {
  const s = sesiById(sesiId);
  if (!s) return null;
  const m = s.pesan.find(x => x.id === msgId);
  if (!m || !Array.isArray(m.varians) || !m.varians.length) return m || null;
  const len = m.varians.length;
  const idx = ((Math.round(Number(indeks) || 0) % len) + len) % len;
  m.varianAktif = idx;
  terapkanVarianKePesan(m, m.varians[idx]);
  s.diubah = Date.now();
  simpanSesi();
  return m;
}

export function lanjutkanIsiPesan(sesiId, msgId, tambahanTeks = '', meta = {}) {
  const s = sesiById(sesiId);
  if (!s) return null;
  const m = s.pesan.find(x => x.id === msgId);
  if (!m) return null;
  const tambah = String(tambahanTeks || '').trim();
  if (!tambah) return m;
  const sep = m.teks && !/[\s\n]$/.test(m.teks) ? '\n\n' : '';
  m.bukti=null;
  m.konteksSumber=null;
  delete m.ok;
  m.teks = `${m.teks}${sep}${tambah}`.slice(0, 12000);
  if (meta.tokensPerSec) m.tokensPerSec = Number(meta.tokensPerSec);
  if (Array.isArray(m.varians) && m.varians.length) {
    const idx = Math.max(0, Math.min(m.varians.length - 1, Number(m.varianAktif) || 0));
    m.varians[idx] = salinVarianDariPesan(m);
  }
  s.diubah = Date.now();
  simpanSesi();
  return m;
}

export function editPesanDanPotongSetelah(sesiId, msgId, teksBaru = '') {
  const s = sesiById(sesiId);
  if (!s) return null;
  const idx = s.pesan.findIndex(x => x.id === msgId);
  if (idx < 0) return null;
  const bersih = String(teksBaru || '').trim().slice(0, 12000);
  if (!bersih) return null;
  s.pesan[idx].bukti=null;
  s.pesan[idx].konteksSumber=null;
  delete s.pesan[idx].ok;
  s.pesan[idx].teks = bersih;
  s.pesan[idx].waktu = Date.now();
  s.pesan = s.pesan.slice(0, idx + 1);
  s.diubah = Date.now();
  simpanSesi();
  return s.pesan[idx];
}

export function hapusPesan(sesiId, msgId) {
  const s = sesiById(sesiId);
  if (!s) return false;
  const idx = s.pesan.findIndex(x => x.id === msgId);
  if (idx < 0) return false;
  s.pesan.splice(idx, 1);
  s.diubah = Date.now();
  simpanSesi();
  return true;
}

export function cariRiwayatSesi(kueri, karakterId = '', { kompartemen = null } = {}) {
  const q = String(kueri || '').trim().toLowerCase();
  const arr = daftarSesi(karakterId, { kompartemen });
  if (!q) return arr;
  return arr.filter(s => {
    if (s.judul.toLowerCase().includes(q)) return true;
    return s.pesan.some(p => p.teks.toLowerCase().includes(q));
  });
}
