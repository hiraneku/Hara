/* Tag lintas modul catatan.

   DUA sumber tag yang sah pada sebuah catatan:
   1. ISI: elemen <span class="tg">#nama</span> yang ada di blok catatan —
      sumber utama. Tag di sini muncul otomatis saat Anda mengetik #nama
      lalu spasi/Enter, atau lewat menu tag / bar mekanik.
   2. MANUAL: array `tagsManual` (opsional) — tag yang sengaja disimpan
      tanpa span di isi, misalnya tag frontmatter saat mengimpor Markdown.

   Field `tags` hanyalah cache gabungan kedua sumber itu, dihitung ulang
   setiap kali catatan disimpan. Konsekuensi penting: tag yang SATU-SATUNYA
   ada di isi akan HILANG dari cache begitu span-nya dihapus dari isi —
   tidak ada tag "hantu" yang menetap. Tag manual hanya bisa hilang bila
   field `tagsManual`-nya diubah (tidak ada UI-nya; ia milik impor). */

import { state, save } from '../core/store.js?v=20261212075124';
import { terlihat } from './kunci.js?v=20261212075124';

/* Ambil nama tag dari satu string isi blok (HTML ringan).
   Hanya <span class="tg">#nama</span> yang dihitung — teks "#tag" yang
   diketik polos tidak otomatis jadi tag. */
export function tagDariHtml(html) {
  const nama = [];
  const re = /<span\s+class="tg"[^>]*>#([^<]+)<\/span>/g;
  let m;
  while ((m = re.exec(String(html || '')))) {
    const t = m[1].trim();
    if (t && /^[A-Za-z0-9][A-Za-z0-9_\/.-]*$/.test(t)) nama.push(t);
  }
  return nama;
}

/* Tag yang terkandung dalam satu catatan. */
export function tagDariIsi(n) {
  if (!n || !Array.isArray(n.blocks)) return [];
  const hasil = [];
  const lihat = s => { if (!hasil.includes(s)) hasil.push(s); };
  n.blocks.forEach(b => {
    if (!b || b.type === 'code' || b.type === 'divider') return;
    tagDariHtml(b.content).forEach(lihat);
  });
  return hasil;
}

/* Gabungkan tanpa duplikat. */
function unik(daftar) {
  const hasil = [];
  const lihat = s => { if (!hasil.includes(s)) hasil.push(s); };
  (daftar || []).forEach(lihat);
  return hasil;
}

/* Tag manual catatan: field opsional `tagsManual`, dibaca apa adanya. */
export function tagManualCatatan(n) {
  return Array.isArray(n && n.tagsManual) ? n.tagsManual.slice() : [];
}

/* Tag untuk keperluan TAMPILAN (chip baris, filter, halaman Tag, panel,
   pencarian "#…"): cache bila sudah terisi — kalau cache kosong (catatan
   yang tag-nya baru ditulis dan belum sempat disimpan, data lama, atau
   cache basi), hitung langsung dari isi. Dengan ini tag di isi TIDAK
   PERNAH "tidak tampil" atau "tidak bisa dicari" seperti halnya tag di
   catatan sambutan. Sumber kebenaran tetap isi; cache cuma percepatan. */
export function tagUntukTampil(n) {
  if (!n) return [];
  const c = Array.isArray(n.tags) ? n.tags : [];
  if (c.length) return c;
  return tagDariIsi(n);
}

/* Perbarui cache tag catatan dari isi + tag manualnya. Dipanggil saat
   menyimpan / memuat. Mengembalikan true bila cache berubah (dipakai
   pemanggil untuk memutuskan perlu menulis ulang penyimpanan). */
export function sinkronTag(n) {
  if (!n) return false;
  const baru = unik([...tagDariIsi(n), ...tagManualCatatan(n)]);
  const lama = Array.isArray(n.tags) ? n.tags : [];
  if (baru.length === lama.length && baru.every((t, i) => t === lama[i]))
    return false;
  n.tags = baru;
  return true;
}

/* Catatan yang ikut dihitung tag/filter: belum dihapus, belum diarsip,
   dan (D19) kuncinya tidak sedang aktif — tag catatan terkunci yang
   belum dibuka tidak ikut agregasi publik. */
const aktif = () => state.notes.filter(n => !n.deletedAt && !n.archived && terlihat(n));

/* Agregat semua tag: [{ nama, jumlah }], diurutkan jumlah menurun.
   Jumlah dihitung dari tag yang TAMPIL per catatan (cache, atau isi
   bila cache kosong) — tag di isi tidak pernah absen dari halaman Tag
   hanya karena cache belum disinkronkan. */
export function semuaTag() {
  const hitung = new Map();
  aktif().forEach(n => {
    tagUntukTampil(n).forEach(t => hitung.set(t, (hitung.get(t) || 0) + 1));
  });
  return [...hitung.entries()]
    .map(([nama, jumlah]) => ({ nama, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama));
}

/* ════════ GELOMBANG 4: TAG BERSARANG (#induk/anak) & KELOLA TAG MASSAL ════════ */

/** Bersihkan & validasi nama tag (termasuk jalur bersarang seperti `kuliah/biologi`). */
export function normalisasiNamaTag(raw) {
  const t = String(raw || '').trim().replace(/^#+/, '').replace(/^\/+|\/+$/g, '').replace(/\/{2,}/g, '/');
  if (!t || t.length > 64) return '';
  if (!/^[A-Za-z0-9][A-Za-z0-9_\/.-]*$/.test(t)) return '';
  return t;
}

/** Cek apakah `tagCatatan` cocok dengan `filterTag` secara eksak atau sebagai sub-tag `#filterTag/...`. */
export function cocokTagHierarki(tagCatatan, filterTag) {
  const a = String(tagCatatan || '').toLowerCase();
  const b = String(filterTag || '').toLowerCase();
  if (!a || !b) return false;
  return a === b || a.startsWith(b + '/');
}

/** Susun daftar tag datar menjadi urutan pohon hierarkis (`induk` sebelum `induk/anak`). */
export function pohonTag(daftar = semuaTag()) {
  const map = new Map();
  for (const it of (daftar || [])) {
    if (!it || !it.nama) continue;
    map.set(it.nama, { nama: it.nama, jumlah: Number(it.jumlah) || 0 });
  }
  const terurut = [...map.values()].sort((a, b) => a.nama.localeCompare(b.nama));
  return terurut.map(it => {
    const bagian = it.nama.split('/');
    return {
      nama: it.nama,
      segmen: bagian[bagian.length - 1],
      induk: bagian.length > 1 ? bagian.slice(0, -1).join('/') : '',
      kedalaman: bagian.length - 1,
      jumlah: it.jumlah,
    };
  });
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Ubah nama tag massal lintas seluruh catatan terbuka (mendukung cabang `#lama/...` → `#baru/...`).
    Mengembalikan jumlah catatan yang diperbarui. */
export function gantiNamaTagMassal(lamaRaw, baruRaw) {
  const lama = normalisasiNamaTag(lamaRaw);
  const baru = normalisasiNamaTag(baruRaw);
  if (!lama || !baru || lama === baru) return 0;

  const lamaLow = lama.toLowerCase();
  const ubahSatu = t => {
    const low = String(t || '').toLowerCase();
    if (low === lamaLow) return baru;
    if (low.startsWith(lamaLow + '/')) return baru + t.slice(lama.length);
    return t;
  };
  const reSpan = new RegExp(
    `(<span\\s+class="tg"[^>]*>)#(${escapeRegExp(lama)}(?:\\/[A-Za-z0-9_\\/.-]*)?)(<\\/span>)`,
    'gi',
  );

  let kena = 0;
  for (const n of state.notes || []) {
    if (!n || n.deletedAt || !terlihat(n)) continue;
    let ubah = false;
    if (Array.isArray(n.blocks)) {
      for (const b of n.blocks) {
        if (!b || b.type === 'code' || b.type === 'divider' || !b.content) continue;
        const baruHtml = String(b.content).replace(reSpan, (full, pre, nm, post) => {
          const nmBaru = ubahSatu(nm);
          if (nmBaru !== nm) ubah = true;
          return `${pre}#${nmBaru}${post}`;
        });
        if (baruHtml !== b.content) { b.content = baruHtml; ubah = true; }
      }
    }
    if (Array.isArray(n.tagsManual) && n.tagsManual.length) {
      const manBaru = unik(n.tagsManual.map(ubahSatu));
      if (manBaru.length !== n.tagsManual.length || manBaru.some((x, i) => x !== n.tagsManual[i])) {
        n.tagsManual = manBaru;
        ubah = true;
      }
    }
    if (sinkronTag(n)) ubah = true;
    if (ubah) { n.updatedAt = Date.now(); kena++; }
  }
  if (kena > 0) save();
  return kena;
}

/** Gabungkan semua pemakaian tag `sumber` ke tag `tujuan` lintas seluruh catatan terbuka. */
export function gabungTagMassal(sumberRaw, tujuanRaw) {
  return gantiNamaTagMassal(sumberRaw, tujuanRaw);
}

/** Hapus tag (beserta sub-tag opsional) dari seluruh catatan terbuka. */
export function hapusTagMassal(namaRaw, termasukSub = false) {
  const target = normalisasiNamaTag(namaRaw);
  if (!target) return 0;
  const targetLow = target.toLowerCase();
  const cocok = t => {
    const low = String(t || '').toLowerCase();
    return low === targetLow || (termasukSub && low.startsWith(targetLow + '/'));
  };
  const polaTag = termasukSub
    ? `${escapeRegExp(target)}(?:\\/[A-Za-z0-9_\\/.-]*)?`
    : escapeRegExp(target);
  const reSpan = new RegExp(`\\s*<span\\s+class="tg"[^>]*>#${polaTag}<\\/span>`, 'gi');

  let kena = 0;
  for (const n of state.notes || []) {
    if (!n || n.deletedAt || !terlihat(n)) continue;
    let ubah = false;
    if (Array.isArray(n.blocks)) {
      for (const b of n.blocks) {
        if (!b || b.type === 'code' || b.type === 'divider' || !b.content) continue;
        const baruHtml = String(b.content).replace(reSpan, '');
        if (baruHtml !== b.content) { b.content = baruHtml; ubah = true; }
      }
    }
    if (Array.isArray(n.tagsManual) && n.tagsManual.some(cocok)) {
      n.tagsManual = n.tagsManual.filter(t => !cocok(t));
      ubah = true;
    }
    if (sinkronTag(n)) ubah = true;
    if (ubah) { n.updatedAt = Date.now(); kena++; }
  }
  if (kena > 0) save();
  return kena;
}

