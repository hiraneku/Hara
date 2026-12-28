/* Konteks Kerja Sesi (Tahap 21.3): rujukan percakapan & memori kerja.
   - Stack RAM berisi entitas terakhir yang berhasil dibahas di sesi aktif
     (catatan dari hasil aksi/pencarian, fakta yang baru diingat, topik
     eksplisit) — terikat id sesi + kompartemen seperti memori sementara
     21.2: sesi lain menyembunyikan (tidak menghapus), restart menghapus.
   - Deteksi anaphora konservatif: hanya pesan elips yang tidak membawa
     kata konten sendiri ("yang tadi itu apa?", "buka yang itu",
     "ringkas yang tadi") yang boleh dirujukkan ke entitas terakhir.
     Pesan bertopik eksplisit tidak pernah diubah.
   - Tidak ada yang ditulis ke storage/IndexedDB — murni memori modul. */

import { sesiAktif } from './simpan.js?v=20261216024527';
import { adalahPesanTerpotong, normalisasiTeksCari } from './bahasa-cermin.js?v=20261216024527';

export const MAKS_RUJUKAN_SESI = 12;
export const MAKS_RUJUKAN_GLOBAL = 60;

const JENIS_RUJUKAN = ['catatan', 'fakta', 'topik'];

/* Seluruh stack hidup hanya di RAM proses ini. */
let daftarRam = [];

function normalisasiKomp(komp) {
  return komp === 'owner' ? 'owner' : 'ordinary';
}

function sesiIdAktif() {
  try {
    return sesiAktif()?.id || '';
  } catch {
    return '';
  }
}

/* Catat satu rujukan baru di puncak stack sesi aktif. Duplikat berurutan
   (jenis+label sama) digeser ke puncak, bukan diduplikasi. */
export function catatRujukan(
  { jenis = 'topik', label = '', id = null, sementara = false } = {},
  { kompartemen = 'ordinary' } = {},
) {
  const lab = String(label || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (!lab) return null;
  const rec = {
    sesiId: sesiIdAktif(),
    kompartemen: normalisasiKomp(kompartemen),
    jenis: JENIS_RUJUKAN.includes(jenis) ? jenis : 'topik',
    label: lab,
    id: id ? String(id) : null,
    sementara: !!sementara,
    waktu: Date.now(),
  };
  const sama = x => x.sesiId === rec.sesiId && x.kompartemen === rec.kompartemen
    && x.jenis === rec.jenis && x.label.toLowerCase() === rec.label.toLowerCase();
  daftarRam = daftarRam.filter(x => !sama(x));
  daftarRam.push(rec);
  /* Plafon per sesi+kompartemen: buang yang tertua di sesi itu. */
  const seSesi = daftarRam.filter(x => x.sesiId === rec.sesiId && x.kompartemen === rec.kompartemen);
  if (seSesi.length > MAKS_RUJUKAN_SESI) {
    const buang = new Set(seSesi.slice(0, seSesi.length - MAKS_RUJUKAN_SESI));
    daftarRam = daftarRam.filter(x => !buang.has(x));
  }
  /* Plafon global RAM: sesi lama yang ditinggalkan kehilangan yang tertua. */
  while (daftarRam.length > MAKS_RUJUKAN_GLOBAL) daftarRam.shift();
  return { ...rec };
}

/* Daftar rujukan sesi aktif, terbaru lebih dulu. `kompartemen: null`
   (bawaan) berarti semua kompartemen dalam sesi aktif yang sama. */
export function daftarRujukan({ kompartemen = null } = {}) {
  const sid = sesiIdAktif();
  const k = kompartemen === null ? null : normalisasiKomp(kompartemen);
  return daftarRam
    .filter(x => x.sesiId === sid && (k === null || x.kompartemen === k))
    .slice()
    .reverse()
    .map(x => ({ ...x }));
}

export function rujukanTerakhir(opsi = {}) {
  return daftarRujukan(opsi)[0] || null;
}

/* Id fakta profil yang sedang berada di memori kerja — dipakai
   cariProfilRelevan untuk menaikkan fakta yang baru saja dibahas. */
export function idFaktaKonteksKerja({ kompartemen = null } = {}) {
  return new Set(daftarRujukan({ kompartemen }).filter(x => x.jenis === 'fakta' && x.id).map(x => x.id));
}

export function kosongkanKonteksKerja() {
  daftarRam = [];
}

/* ── Deteksi anaphora ──────────────────────────────────────────────────── */

const KATA_ANAPHORA = new Set([
  'yang', 'tadi', 'itu', 'ini', 'terakhir', 'sebelumnya', 'barusan', 'kemarin',
  'tersebut', 'hal', 'topik', 'masalah', 'dia', 'nya', 'begitu', 'gitu',
  'that', 'this', 'those', 'these', 'one', 'last', 'previous', 'it',
]);

const KATA_TANPA_KONTEN = new Set([
  /* kata tanya & penghubung */
  'apa', 'bagaimana', 'gimana', 'kenapa', 'mengapa', 'siapa', 'kapan', 'berapa', 'mana',
  'isinya', 'isi', 'tentang', 'soal', 'mengenai', 'dong', 'sih', 'ya', 'nih', 'saja',
  'coba', 'tolong', 'lagi', 'sekali',
  'what', 'how', 'why', 'who', 'when', 'where', 'about', 'of', 'the', 'again', 'please', 'more',
  /* verba perintah yang tak membawa objek sendiri */
  'cari', 'carikan', 'temukan', 'buka', 'bukakan', 'tampilkan', 'lihat', 'lihatkan',
  'bacakan', 'jelaskan', 'ceritakan', 'sebutkan', 'ulangi', 'ringkas', 'rangkum',
  'lanjutkan', 'teruskan', 'lanjut', 'terus',
  'search', 'find', 'open', 'show', 'summarize', 'repeat', 'tell',
  /* kata benda generik yang menunjuk kembali */
  'catatan', 'note', 'notes', 'halnya',
]);

const POLA_FRASA_ANAPHORA = /\b(?:yang\s+(?:tadi|itu|terakhir|sebelumnya|kemarin|barusan)|itu\s+tadi|hal\s+(?:itu|tadi)|topik\s+(?:tadi|terakhir|itu)|masalah\s+itu)\b/i;
const POLA_FRASA_ANAPHORA_EN = /\b(?:that\s+one|the\s+last\s+one|the\s+previous\s+one|that\s+topic|the\s+one\s+before)\b/i;

/* Pesan dianggap elips/anaphora hanya bila TIDAK ada kata konten tersisa
   setelah kata tanya, verba perintah, partikel, dan penunjuk anaphora
   dibuang — atau pesan adalah fragmen pendek yang memang terpotong. */
export function deteksiRujukanPercakapan(teks = '') {
  const s = String(teks || '').trim();
  if (!s) return false;
  const norm = normalisasiTeksCari(s);
  const kata = norm.split(' ').filter(Boolean);
  if (!kata.length || kata.length > 8) return false;
  const sisaKonten = kata.filter(w => !KATA_ANAPHORA.has(w) && !KATA_TANPA_KONTEN.has(w));
  if (sisaKonten.length === 0) return true;
  /* Frasa anaphora eksplisit tetap dirujukkan walau ada verba tanya lain,
     selama tidak ada kata konten selain verba/kata tanya generik. */
  if (POLA_FRASA_ANAPHORA.test(s) || POLA_FRASA_ANAPHORA_EN.test(s)) {
    const kataIsi = kata.filter(w => !KATA_ANAPHORA.has(w) && !KATA_TANPA_KONTEN.has(w) && w !== 'adalah');
    if (kataIsi.length === 0) return true;
  }
  return adalahPesanTerpotong(s) && sisaKonten.length <= 1;
}

/* Maksud pesan anaphora: membuka, meringkas, atau sekadar menanyakan. */
export function maksudRujukan(teks = '') {
  const s = String(teks || '');
  if (/^\s*(?:buka|bukakan|tampilkan|lihatkan|bacakan|open|show)\b/i.test(s)) return 'buka';
  if (/\b(?:ringkas|rangkum|summarize)\b/i.test(s)) return 'ringkas';
  return 'tanya';
}

/* Argumen tool yang seluruhnya berupa penunjuk rujukan
   ("yang tadi", "catatan itu", "that one") — partikel penutup dibuang. */
export function argumenBerupaRujukan(arg = '') {
  const a = String(arg || '').replace(/\s+/g, ' ').trim()
    .replace(/\s+(?:dong|sih|ya|nih)\s*[.!?]*$/i, '')
    .replace(/[.!?]+$/, '')
    .trim();
  if (!a) return false;
  return /^(?:catatan\s+|note\s+)?(?:yang\s+)?(?:tadi\s+itu|tadi|itu|terakhir|sebelumnya|barusan|tersebut)$/i.test(a)
    || /^(?:that\s+one|the\s+last\s+one|the\s+previous\s+one)$/i.test(a);
}

/* Resolusi anaphora ke entitas terakhir sesi aktif; null bila pesan bukan
   anaphora atau sesi belum punya rujukan apa pun. */
export function selesaikanRujukan(teks = '', { kompartemen = null } = {}) {
  if (!deteksiRujukanPercakapan(teks)) return null;
  return rujukanTerakhir({ kompartemen });
}
