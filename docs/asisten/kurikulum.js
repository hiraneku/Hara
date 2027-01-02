/* Kurikulum lintas-fitur (Tahap 24.1) — perencana murni, tanpa penulisan.

   Mengubah satu catatan referensi yang terlihat menjadi rencana sesi belajar:
   tiap heading (atau, tanpa heading, baris isi) menjadi satu topik/sesi,
   dijadwalkan berurutan mulai dari tanggal yang diminta pada hari aktif
   terpilih, dengan bentrok terhadap agenda yang sudah ada dinyatakan terus
   terang per sesi. Modul ini TIDAK membaca/menulis penyimpanan apa pun —
   pemanggil menyediakan catatan, tanggal, dan fungsi agenda; sidik rencana
   (hash ringan atas sumber + parameter) menjadi tanda tangan yang harus
   dicocokkan ulang sebelum penerapan menulis apa pun (anti basi). */

const MAKS_TOPIK = 12;
const MAKS_SESI_PER_HARI = 4;

function teksPolosBlok(b) {
  return String(b?.content ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&amp;|&lt;|&gt;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/* Topik kurikulum = heading catatan; tanpa heading, baris paragraf/to-do
   pertama yang bermakna. Judul catatan sendiri tidak dipakai sebagai topik. */
export function ekstraksiTopikKurikulum(note) {
  const blok = Array.isArray(note?.blocks) ? note.blocks : [];
  const heading = blok
    .filter(b => b?.type === 'heading')
    .map(teksPolosBlok)
    .filter(Boolean)
    .slice(0, MAKS_TOPIK);
  if (heading.length) return heading;
  return blok
    .filter(b => b?.type === 'paragraph' || b?.type === 'todo')
    .map(teksPolosBlok)
    .filter(t => t.length >= 3)
    .map(t => t.slice(0, 120))
    .slice(0, MAKS_TOPIK);
}

function hashRingan(teks) {
  let h = 5381;
  for (let i = 0; i < teks.length; i++) h = ((h << 5) + h + teks.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function isoValid(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return false;
  const [y, m, d] = String(iso).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function geserIso(iso, tambahHari) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + tambahHari));
  const p = n => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${p(dt.getUTCMonth() + 1)}-${p(dt.getUTCDate())}`;
}

function hariUtc(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/* Susun rencana. jadwalPadaTanggal(iso) -> daftar agenda hari itu
   (objek dengan judul), atau null bila tidak disediakan. */
export function susunRencanaKurikulum({ note = null, mulaiIso = '', sesiPerHari = 1, menitPerSesi = 45, hariAktif = [1, 2, 3, 4, 5], jadwalPadaTanggal = null } = {}) {
  const topik = ekstraksiTopikKurikulum(note);
  if (!note?.id) return { ok: false, galat: 'sumber-tidak-ada' };
  if (!topik.length) return { ok: false, galat: 'sumber-kosong' };
  if (!isoValid(mulaiIso)) return { ok: false, galat: 'tanggal-tidak-valid' };
  const perHari = Math.max(1, Math.min(MAKS_SESI_PER_HARI, Math.floor(Number(sesiPerHari)) || 1));
  const menit = Math.max(10, Math.min(480, Math.floor(Number(menitPerSesi)) || 45));
  const aktif = (Array.isArray(hariAktif) && hariAktif.length)
    ? hariAktif.filter(h => Number.isInteger(h) && h >= 0 && h <= 6)
    : [1, 2, 3, 4, 5];
  if (!aktif.length) return { ok: false, galat: 'parameter-tidak-valid' };

  const sesi = [];
  let kursor = mulaiIso;
  let terpakaiHariIni = 0;
  let berhenti = 0;
  while (sesi.length < topik.length && berhenti < 366) {
    berhenti += 1;
    if (!aktif.includes(hariUtc(kursor))) { kursor = geserIso(kursor, 1); terpakaiHariIni = 0; continue; }
    if (terpakaiHariIni >= perHari) { kursor = geserIso(kursor, 1); terpakaiHariIni = 0; continue; }
    const topikIni = topik[sesi.length];
    let bentrok = [];
    if (typeof jadwalPadaTanggal === 'function') {
      try {
        const hari = jadwalPadaTanggal(kursor) || [];
        bentrok = hari.map(a => String(a?.judul || '').trim()).filter(Boolean);
      } catch { bentrok = []; }
    }
    sesi.push({ ke: sesi.length + 1, topik: topikIni, tanggalIso: kursor, bentrok });
    terpakaiHariIni += 1;
    if (sesi.length < topik.length && terpakaiHariIni >= perHari) { kursor = geserIso(kursor, 1); terpakaiHariIni = 0; }
  }
  if (sesi.length < topik.length) return { ok: false, galat: 'parameter-tidak-valid' };

  const sidik = hashRingan([
    note.id, String(note.updated || ''), mulaiIso, String(perHari), String(menit),
    aktif.join(''), topik.join('|'),
  ].join('§'));

  return {
    ok: true,
    judulKurikulum: note.title || 'Tanpa judul',
    sumber: { noteId: note.id, judul: note.title || 'Tanpa judul', diubah: note.updated || null },
    sesiPerHari: perHari,
    menitPerSesi: menit,
    sesi,
    sidik,
  };
}
