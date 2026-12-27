/* Pencocokan Jepang yang eksplisit untuk topik lokal (19K.11).
   Bukan segmentasi morfologis atau terjemahan: token utuh tetap dipertahankan,
   sedangkan alias kamus hanya ditambahkan bila dibatasi partikel/akhiran yang
   jelas. Dengan begitu "音楽を聴く" dapat dicari lewat "音楽", tetapi
   "音楽家" dan "イラストレーション" tidak otomatis cocok. */

import { KELOMPOK_TOPIK, KELOMPOK_SINONIM, normalisasiKata } from './kamus-topik.js?v=20261216024527';

const SCRIPT_JA = String.raw`\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}\u30fc\u3005`;
const RUN_JA = new RegExp(`[${SCRIPT_JA}]+`, 'gu');
const TOKEN_UMUM = /[\p{L}\p{N}\p{M}\u30fc\u3005]+/gu;
const JA_SATU = new RegExp(`[${SCRIPT_JA}]`, 'u');

/* Partikel boleh diikuti kata lain. Akhiran hanya diterima pada akhir run
   Jepang (atau sebelum partikel berikutnya), bukan sebagai substring bebas. */
const PARTIKEL = Object.freeze([
  'について', 'にとって', 'として', 'を通して', 'を通じて', 'から', 'まで', 'など', 'だけ', 'でも', 'では', 'にて',
  'を', 'に', 'は', 'が', 'で', 'と', 'の', 'も', 'や', 'へ', 'か', 'ね', 'よ',
]);
const AKHIRAN = Object.freeze([
  'しました', 'します', 'です', 'ます', 'する', 'した', 'だ', 'た', 'な', 'い', 'く', 'て', 'る',
]);

const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const aliasesJepang = kelompok => [...new Set(kelompok.flat().filter(k => JA_SATU.test(k)))].sort((a, b) => b.length - a.length || (a < b ? -1 : a > b ? 1 : 0));
const buatPola = kelompok => {
  const alias = aliasesJepang(kelompok);
  return alias.length ? new RegExp(alias.map(escapeRegex).join('|'), 'gu') : null;
};

const POLA_TOPIK = buatPola(KELOMPOK_TOPIK);
const POLA_SINONIM = buatPola(KELOMPOK_SINONIM);
const POLA_SEMUA = buatPola([...KELOMPOK_TOPIK, ...KELOMPOK_SINONIM]);
const KUNCI_ALIAS_JA = new Set([...aliasesJepang(KELOMPOK_TOPIK), ...aliasesJepang(KELOMPOK_SINONIM)]);

function batasSebelum(teks) {
  return !teks || PARTIKEL.some(p => teks.endsWith(p));
}

function batasSesudah(teks) {
  if (!teks) return true;
  // Periksa akhiran lebih dulu agar "です" tidak diperlakukan sebagai "で".
  for (const akhiran of AKHIRAN) {
    if (!teks.startsWith(akhiran)) continue;
    const sisa = teks.slice(akhiran.length);
    return !sisa || PARTIKEL.some(p => sisa.startsWith(p));
  }
  return PARTIKEL.some(p => teks.startsWith(p));
}

function aliasDiRun(run, pola) {
  if (!pola) return [];
  const hasil = [];
  pola.lastIndex = 0;
  for (const m of run.matchAll(pola)) {
    const sebelum = run.slice(0, m.index);
    const sesudah = run.slice(m.index + m[0].length);
    if (batasSebelum(sebelum) && batasSesudah(sesudah)) hasil.push(m[0]);
  }
  return hasil;
}

function aliasDiTeks(teks, pola) {
  const normal = normalisasiKata(teks);
  const hasil = new Set();
  RUN_JA.lastIndex = 0;
  for (const m of normal.matchAll(RUN_JA)) {
    for (const alias of aliasDiRun(m[0], pola)) hasil.add(alias);
  }
  return [...hasil];
}

export function tokenJepangTopik(teks) {
  return aliasDiTeks(teks, POLA_TOPIK);
}

export function tokenJepangSinonim(teks) {
  return aliasDiTeks(teks, POLA_SINONIM);
}

export function tokenJepang(teks) {
  return aliasDiTeks(teks, POLA_SEMUA);
}

export function aliasJepangDikenal(k) {
  const token = normalisasiKata(k);
  return JA_SATU.test(token) && KUNCI_ALIAS_JA.has(token);
}

/* null berarti bukan alias Jepang yang dikendalikan; boolean berarti hasil
   pencocokan dengan batas yang sama seperti saat indeks dibangun. */
export function cocokAliasJepang(teks, k) {
  const token = normalisasiKata(k);
  if (!aliasJepangDikenal(token)) return null;
  const pola = new RegExp(escapeRegex(token), 'gu');
  return aliasDiTeks(teks, pola).includes(token);
}

export function hitungAliasJepang(teks, k) {
  const token = normalisasiKata(k);
  if (!aliasJepangDikenal(token)) return null;
  const pola = new RegExp(escapeRegex(token), 'gu');
  let jumlah = 0;
  const normal = normalisasiKata(teks);
  RUN_JA.lastIndex = 0;
  for (const m of normal.matchAll(RUN_JA)) jumlah += aliasDiRun(m[0], pola).length;
  return jumlah;
}

/* Token indeks/kueri topik: token generik utuh plus alias Jepang yang valid.
   Deduplikasi hanya mencegah alias yang sama tercetak dua kali. */
export function* tokenKataTopik(teks) {
  const normal = normalisasiKata(teks);
  const terlihat = new Set();
  TOKEN_UMUM.lastIndex = 0;
  for (const m of normal.matchAll(TOKEN_UMUM)) {
    if (terlihat.has(m[0])) continue;
    terlihat.add(m[0]);
    yield m[0];
  }
  for (const token of tokenJepangTopik(normal)) {
    if (terlihat.has(token)) continue;
    terlihat.add(token);
    yield token;
  }
}
