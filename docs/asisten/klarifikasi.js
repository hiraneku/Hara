/* 19K.17 — Klarifikasi satu pertanyaan untuk kueri ambigu.
   Modul ini menyimpan SATU pertanyaan klarifikasi tertunda di RAM (pola yang
   sama dengan draf blok di tools.js: token + kedaluwarsa), dan mengurai
   jawaban pendek pengguna atas pertanyaan itu. Ia tidak membaca catatan,
   tidak menyimpulkan identitas, dan tidak pernah menebak di antara pilihan:
   jawaban yang cocok dengan banyak pilihan dianggap tidak menjawab.

   Payload tertunda membawa pesan asli dan konteks sumbernya agar kueri asli
   dapat dijalankan ulang dengan catatan terpilih (terusan), termasuk
   pertanyaan kedua bila ujung lain juga ambigu. */

export const MAKS_PILIHAN_KLARIFIKASI = 50;
export const MAKS_TAMPIL_KLARIFIKASI = 4;
const UMUR_KLARIFIKASI_MS = 300000;

let tertunda = null;

export function simpanKlarifikasi(data) {
  const token = crypto.randomUUID();
  tertunda = { ...data, token, akhir: Date.now() + UMUR_KLARIFIKASI_MS };
  setTimeout(() => { if (tertunda?.token === token) tertunda = null; }, UMUR_KLARIFIKASI_MS).unref?.();
  return tertunda;
}

export function ambilKlarifikasiAktif(sekarang = Date.now()) {
  if (!tertunda) return null;
  if (sekarang > tertunda.akhir) { tertunda = null; return null; }
  return tertunda;
}

export function bersihkanKlarifikasi(token = null) {
  if (!tertunda) return;
  if (token === null || tertunda.token === token) tertunda = null;
}

/* 20.2 — Slot klarifikasi agen: SATU argumen alat yang hilang ditanyakan
   sekali (pola token + kedaluwarsa yang sama). Payload membawa alat,
   argumen parsial, dan argumen yang ditanyakan, agar setelah jawaban
   pengguna alat dapat dijalankan ulang secara deterministik. Slot ini
   terpisah dari slot .17 agar jawaban pendek atas pertanyaan pilihan tidak
   tertukar dengan pertanyaan isian argumen. */
let tertundaAgen = null;

export function simpanKlarifikasiAgen(data) {
  const token = crypto.randomUUID();
  tertundaAgen = { ...data, token, akhir: Date.now() + UMUR_KLARIFIKASI_MS };
  setTimeout(() => { if (tertundaAgen?.token === token) tertundaAgen = null; }, UMUR_KLARIFIKASI_MS).unref?.();
  return tertundaAgen;
}

export function ambilKlarifikasiAgenAktif(sekarang = Date.now()) {
  if (!tertundaAgen) return null;
  if (sekarang > tertundaAgen.akhir) { tertundaAgen = null; return null; }
  return tertundaAgen;
}

export function bersihkanKlarifikasiAgen(token = null) {
  if (!tertundaAgen) return;
  if (token === null || tertundaAgen.token === token) tertundaAgen = null;
}

/* 19K.19 — Penguncian catatan membuang pertanyaan tertunda: label pilihan
   memuat cuplikan isi catatan yang terbaca saat pertanyaan dibuat, dan
   snapshot itu tidak boleh bertahan di RAM setelah akses dicabut. */
if (typeof document !== 'undefined') {
  document.addEventListener('hara-kunci-catatan', () => { tertunda = null; tertundaAgen = null; });
}

const normJawab = s => String(s ?? '').normalize('NFC').trim().toLowerCase().replace(/[?!.]+$/u, '').trim();

/* Jawaban sah: nomor pilihan, pertama/terakhir, label persis, atau teks yang
   memuat kunci jawaban SATU pilihan (mis. “yang di Satu”). Perintah baru yang
   panjang tidak pernah ditelan sebagai jawaban. */
export function uraiJawabanKlarifikasi(teks, klarifikasi) {
  if (!klarifikasi?.pilihan?.length) return null;
  const masukan = normJawab(teks);
  if (!masukan || masukan.length > 80) return null;
  const pilihan = klarifikasi.pilihan;
  if (/^[1-9]\d*$/.test(masukan)) {
    const i = Number(masukan) - 1;
    return i < pilihan.length ? pilihan[i] : null;
  }
  if (/^(?:yang\s+)?(pertama|terakhir)$/.test(masukan)) {
    return masukan.endsWith('terakhir') ? pilihan[pilihan.length - 1] : pilihan[0];
  }
  if (/^(?:cari|carikan|temukan|tampilkan|tunjukkan|buat|buatkan|tambahkan|hapus|ubah|ganti|hubungkan|tautkan|jalur|telusuri|baca|apa|adakah|apakah)\b/i.test(masukan)) return null;
  if (/\brelasi\b/i.test(masukan)) return null;
  const persis = pilihan.filter(p => (p.kunciJawaban || []).includes(masukan));
  if (persis.length === 1) return persis[0];
  if (persis.length > 1) return null;
  const sebagian = pilihan.filter(p => (p.kunciJawaban || []).some(k => k && k.length >= 2 && masukan.includes(k)));
  return sebagian.length === 1 ? sebagian[0] : null;
}

/* Terusan terakumulasi per slot (`perUntuk`): pertanyaan kedua pada ujung
   lain tidak boleh menghapus resolusi ujung pertama. */
export function bangunTerusan(klarifikasi, pilihan) {
  if (!klarifikasi || !pilihan?.id) return null;
  const perUntuk = { ...(klarifikasi.terusanLalu?.perUntuk || {}) };
  if (klarifikasi.untuk) perUntuk[klarifikasi.untuk] = pilihan.id;
  return { perUntuk, sumber: klarifikasi.sumber || null };
}
