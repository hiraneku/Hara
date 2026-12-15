/* Training Lab Engine (Fase 3 — 100% Opsional per Karakter):
   1. Correct & Teach / Exemplar Bank (belajar dari koreksi & umpan balik langsung di chat).
   2. Lorebook / World Info Dinamis berbasis kata kunci pemicu & prioritas.
   3. Kurikulum & Bahan Belajar (Knowledge Binding ke Catatan/Tag Hara + Dokumen Materi).
   4. Skill Playbooks (resep prosedur/format keahlian bawaan & kustom). */

import { state } from '../core/store.js?v=20261215100515';
import {
  catatanTerlihat, teksCatatan, skorCocokTeks, cuplikanRelevan, tokenisasi,
} from './rag-lokal.js?v=20261215100515';
import {
  cocokKataKunciFuzzy,
} from './bahasa-cermin.js?v=20261215100515';
import {
  MAOU_LOREBOOK_KANON,
} from './maou-kanon.js?v=20261215100515';

const KUNCI_LATIHAN = 'hara.v3.asisten.latihan';

export const MAKS_EXEMPLAR = 80;
export const MAKS_LOREBOOK = 80;
export const MAKS_DOKUMEN = 25;
export const MAKS_PLAYBOOK_KUSTOM = 20;

export const KATEGORI_LORE = Object.freeze([
  { id: 'orang',   label: 'Orang' },
  { id: 'tempat',  label: 'Tempat' },
  { id: 'istilah', label: 'Istilah' },
  { id: 'aturan',  label: 'Aturan' },
  { id: 'proyek',  label: 'Proyek' },
]);

export const PLAYBOOK_BAWAAN = Object.freeze([
  {
    id: 'ringkas-cornell',
    bawaan: true,
    nama: 'Ringkas Cornell',
    deskripsi: 'Ubah materi jadi Poin Kunci, Ringkasan Inti, & 2 Pertanyaan Review.',
    pemicu: ['cornell', 'ringkas materi', 'rangkum belajar', 'study notes'],
    instruksi: 'Format jawaban menjadi 3 bagian: (1) Poin Kunci (bullet), (2) Ringkasan 2 kalimat, (3) 2 Pertanyaan Review singkat.',
  },
  {
    id: 'coach-jepang',
    bawaan: true,
    nama: 'Coach Bahasa Jepang',
    deskripsi: 'Sertakan Kanji, cara baca (Hiragana/Romaji), arti, & contoh kalimat.',
    pemicu: ['bahasa jepang', 'kanji', 'nihongo', 'japanese', 'terjemah jepang'],
    instruksi: 'Sertakan tulisan Jepang, cara baca (hiragana/romaji), arti alami, dan 1 contoh kalimat percakapan.',
  },
  {
    id: 'pecah-target',
    bawaan: true,
    nama: 'Pecah Target ke Kalender',
    deskripsi: 'Urai target besar jadi 3–5 langkah konkret berdurasi 20–45 menit.',
    pemicu: ['pecah target', 'rencana proyek', 'roadmap', 'langkah kerja', 'breakdown'],
    instruksi: 'Pecah tujuan menjadi 3–5 langkah kecil terurut beserta estimasi durasi dan saran jadwal di Kalender Hara.',
  },
  {
    id: 'review-tulisan',
    bawaan: true,
    nama: 'Editor & Review Tulisan',
    deskripsi: 'Beri masukan kejelasan, struktur, & versi perbaikan yang lebih mengalir.',
    pemicu: ['review tulisan', 'perbaiki kalimat', 'proofread', 'edit teks'],
    instruksi: 'Berikan: (1) 2 hal yang sudah kuat, (2) 2 saran perbaikan singkat, dan (3) versi revisi siap pakai.',
  },
  {
    id: 'brainstorm-3',
    bawaan: true,
    nama: 'Brainstorm 3 Sudut',
    deskripsi: 'Tawarkan 3 opsi ide: Praktis, Kreatif, dan Eksperimental.',
    pemicu: ['brainstorm', 'cari ide', 'konsep', 'inspirasi'],
    instruksi: 'Berikan tepat 3 variasi ide: (1) Opsi Praktis, (2) Opsi Kreatif, (3) Opsi Eksperimental yang segar.',
  },
]);

function idUnik(awalan = 'lt') {
  return `${awalan}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function bacaStore() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = JSON.parse(localStorage.getItem(KUNCI_LATIHAN) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

let cacheStore = null;

function muatStore() {
  if (!cacheStore) cacheStore = bacaStore();
  return cacheStore;
}

function simpanStore() {
  if (!cacheStore) return;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KUNCI_LATIHAN, JSON.stringify(cacheStore));
    }
  } catch { /* abaikan kuota */ }
}

export function resetCacheLatihan() {
  cacheStore = null;
}

function wadahKarakter(karakterId = 'hara') {
  const id = String(karakterId || 'hara');
  const st = muatStore();
  if (!st[id] || typeof st[id] !== 'object') {
    st[id] = {
      exemplar: [],
      lorebook: [],
      kurikulum: { tags: [], noteIds: [], dokumen: [] },
      playbookAktifIds: [],
      playbookKustom: [],
    };
  }
  const w = st[id];
  if (!Array.isArray(w.exemplar)) w.exemplar = [];
  if (!Array.isArray(w.lorebook)) w.lorebook = [];
  if (!w.kurikulum || typeof w.kurikulum !== 'object') w.kurikulum = { tags: [], noteIds: [], dokumen: [] };
  if (!Array.isArray(w.kurikulum.tags)) w.kurikulum.tags = [];
  if (!Array.isArray(w.kurikulum.noteIds)) w.kurikulum.noteIds = [];
  if (!Array.isArray(w.kurikulum.dokumen)) w.kurikulum.dokumen = [];
  if (!Array.isArray(w.playbookAktifIds)) w.playbookAktifIds = [];
  if (!Array.isArray(w.playbookKustom)) w.playbookKustom = [];
  return w;
}

/* ── 3.1 CORRECT & TEACH / EXEMPLAR BANK ────────────────────────────────── */

export function daftarExemplar(karakterId = 'hara') {
  return wadahKarakter(karakterId).exemplar.map(x => ({
    ...x,
    penilaian: x.umpanBalik === 'suka' ? 1 : -1,
  }));
}

export function simpanExemplar(karakterId = 'hara', {
  pertanyaan = '', jawabanIdeal = '', aturan = '', umpanBalik = 'koreksi', msgId = '',
} = {}) {
  const q = String(pertanyaan || '').trim().slice(0, 600);
  const a = String(jawabanIdeal || '').trim().slice(0, 1200);
  const r = String(aturan || '').trim().slice(0, 300);
  if (!q && !a && !r) return null;

  const w = wadahKarakter(karakterId);
  const item = {
    id: idUnik('exm'),
    msgId: String(msgId || ''),
    pertanyaan: q,
    jawabanIdeal: a,
    aturan: r,
    umpanBalik: ['suka', 'kurang', 'koreksi'].includes(umpanBalik) ? umpanBalik : 'koreksi',
    waktu: Date.now(),
  };
  /* Jika koreksi untuk msgId yang sama, perbarui daripada menduplikasi */
  const idx = item.msgId ? w.exemplar.findIndex(x => x.msgId === item.msgId) : -1;
  if (idx >= 0) w.exemplar[idx] = { ...w.exemplar[idx], ...item, id: w.exemplar[idx].id };
  else w.exemplar.unshift(item);

  if (w.exemplar.length > MAKS_EXEMPLAR) w.exemplar = w.exemplar.slice(0, MAKS_EXEMPLAR);
  simpanStore();
  return { ...item };
}

export function tambahExemplar(karakterId = 'hara', {
  msgId = '', pertanyaan = '', jawabanIdeal = '', aturan = '', penilaian = -1, umpanBalik = '',
} = {}) {
  const ub = umpanBalik || (penilaian > 0 ? 'suka' : 'koreksi');
  const item = simpanExemplar(karakterId, { msgId, pertanyaan, jawabanIdeal, aturan, umpanBalik: ub });
  return item ? { ...item, penilaian: ub === 'suka' ? 1 : -1 } : null;
}

export function hapusExemplar(karakterId = 'hara', id) {
  const w = wadahKarakter(karakterId);
  const i = w.exemplar.findIndex(x => x.id === id);
  if (i < 0) return false;
  w.exemplar.splice(i, 1);
  simpanStore();
  return true;
}

export function cariExemplarRelevan(karakterId = 'hara', kueri = '', batas = 3) {
  const q = String(kueri || '').trim();
  if (!q) return [];
  const w = wadahKarakter(karakterId);
  const hasil = [];
  for (const ex of w.exemplar) {
    if (ex.umpanBalik === 'kurang' && !ex.jawabanIdeal && !ex.aturan) continue;
    const skor = skorCocokTeks(q, {
      judul: ex.pertanyaan || '',
      tag: ex.aturan || '',
      isi: ex.jawabanIdeal || '',
    });
    if (skor > 0) {
      const bobot = ex.umpanBalik === 'koreksi' ? 1.25 : 1;
      hasil.push({ ...ex, skor: Math.round(skor * bobot) });
    }
  }
  hasil.sort((a, b) => b.skor - a.skor || b.waktu - a.waktu);
  return hasil.slice(0, batas);
}

/* ── 3.2 LOREBOOK / WORLD INFO DINAMIS (FASE 6.3 MULTI-TURN PINTAR) ────── */

function pecahKataKunci(raw) {
  return [...new Set(
    (Array.isArray(raw) ? raw : String(raw || '').split(/[,;\n]/))
      .map(x => String(x || '').trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 12),
  )];
}

function lorebookKanonUntukKarakter(karakterId = '') {
  return karakterId === 'maou-sylvaine' ? MAOU_LOREBOOK_KANON : [];
}

function adalahIdLoreKanon(id = '') {
  return String(id || '').startsWith('kanon-maou-');
}

function cocokSasaranKompartemen(sasaran = 'semua', kompartemen = null) {
  if (!kompartemen) return true;
  const s = ['semua', 'ordinary', 'owner'].includes(sasaran) ? sasaran : 'semua';
  if (s === 'owner') return kompartemen === 'owner';
  if (s === 'ordinary') return kompartemen !== 'owner';
  return true;
}

function normalisasiEntriLore(x = {}) {
  const kataKunci = pecahKataKunci(x.kataKunci);
  const kataKunciSekunder = pecahKataKunci(x.kataKunciSekunder);
  const modeSekunder = x.modeSekunder === 'not' ? 'not' : 'and';
  const prioritasRaw = Number(x.prioritas);
  const prioritas = Number.isFinite(prioritasRaw)
    ? Math.max(1, Math.min(100, Math.round(prioritasRaw)))
    : 50;
  const kedalamanRaw = Number(x.kedalamanPindai);
  const kedalamanPindai = Number.isFinite(kedalamanRaw)
    ? Math.max(1, Math.min(8, Math.round(kedalamanRaw)))
    : 4;
  const sasaran = ['semua', 'ordinary', 'owner'].includes(x.sasaran) ? x.sasaran : 'semua';
  return {
    id: String(x.id || idUnik('lore')),
    judul: String(x.judul || kataKunci[0] || '').trim().slice(0, 80),
    kategori: KATEGORI_LORE.some(k => k.id === x.kategori) ? x.kategori : 'istilah',
    kataKunci,
    kataKunciSekunder,
    modeSekunder,
    isi: String(x.isi || '').trim().slice(0, 1600),
    prioritas,
    kedalamanPindai,
    selaluAktif: Boolean(x.selaluAktif),
    aktif: x.aktif !== false,
    sasaran,
    kanon: Boolean(x.kanon) || adalahIdLoreKanon(x.id),
    diubah: Number(x.diubah) || Date.now(),
  };
}

export function daftarLorebook(karakterId = 'hara', { kompartemen = null } = {}) {
  const kanon = lorebookKanonUntukKarakter(karakterId).map(x => normalisasiEntriLore(x));
  const idKanon = new Set(kanon.map(x => x.id));
  const kustom = wadahKarakter(karakterId).lorebook
    .filter(x => !idKanon.has(x?.id) && !adalahIdLoreKanon(x?.id))
    .map(x => normalisasiEntriLore(x));
  return [...kustom, ...kanon].filter(x => cocokSasaranKompartemen(x.sasaran, kompartemen));
}

export function tambahLorebook(karakterId = 'hara', {
  judul = '', kategori = 'istilah', kataKunci = [], kataKunciSekunder = [],
  modeSekunder = 'and', isi = '', prioritas = 50, kedalamanPindai = 4,
  selaluAktif = false, aktif = true, sasaran = 'semua',
} = {}) {
  const j = String(judul || '').trim().slice(0, 80);
  const body = String(isi || '').trim().slice(0, 1600);
  const kunciArr = pecahKataKunci(kataKunci);
  const sekunderArr = pecahKataKunci(kataKunciSekunder);
  if (!j && !body) return null;
  if (!kunciArr.length && j && !selaluAktif) kunciArr.push(j.toLowerCase());

  const w = wadahKarakter(karakterId);
  if (w.lorebook.length >= MAKS_LOREBOOK) return null;

  const item = normalisasiEntriLore({
    id: idUnik('lore'),
    judul: j || kunciArr[0] || 'Lore',
    kategori,
    kataKunci: kunciArr,
    kataKunciSekunder: sekunderArr,
    modeSekunder,
    isi: body,
    prioritas,
    kedalamanPindai,
    selaluAktif,
    aktif,
    sasaran,
    kanon: false,
    diubah: Date.now(),
  });
  w.lorebook.unshift(item);
  simpanStore();
  return normalisasiEntriLore(item);
}

export function ubahLorebook(karakterId = 'hara', id, patch = {}) {
  if (adalahIdLoreKanon(id)) return null; /* Kartu Lorebook kanon bersifat read-only */
  const w = wadahKarakter(karakterId);
  const idx = w.lorebook.findIndex(x => x.id === id);
  if (idx < 0) return null;
  const lama = normalisasiEntriLore(w.lorebook[idx]);
  if (lama.kanon) return null;
  const kunciBaru = patch.kataKunci !== undefined ? pecahKataKunci(patch.kataKunci) : lama.kataKunci;
  const sekunderBaru = patch.kataKunciSekunder !== undefined ? pecahKataKunci(patch.kataKunciSekunder) : lama.kataKunciSekunder;
  const selaluBaru = typeof patch.selaluAktif === 'boolean' ? patch.selaluAktif : lama.selaluAktif;
  w.lorebook[idx] = normalisasiEntriLore({
    ...lama,
    judul: patch.judul !== undefined ? String(patch.judul).trim().slice(0, 80) || lama.judul : lama.judul,
    kategori: KATEGORI_LORE.some(k => k.id === patch.kategori) ? patch.kategori : lama.kategori,
    kataKunci: (kunciBaru.length || selaluBaru) ? kunciBaru : lama.kataKunci,
    kataKunciSekunder: sekunderBaru,
    modeSekunder: patch.modeSekunder === 'not' || patch.modeSekunder === 'and' ? patch.modeSekunder : lama.modeSekunder,
    isi: patch.isi !== undefined ? String(patch.isi).trim().slice(0, 1600) : lama.isi,
    prioritas: patch.prioritas !== undefined ? patch.prioritas : lama.prioritas,
    kedalamanPindai: patch.kedalamanPindai !== undefined ? patch.kedalamanPindai : lama.kedalamanPindai,
    selaluAktif: selaluBaru,
    aktif: typeof patch.aktif === 'boolean' ? patch.aktif : lama.aktif,
    sasaran: patch.sasaran !== undefined ? patch.sasaran : lama.sasaran,
    kanon: false,
    diubah: Date.now(),
  });
  simpanStore();
  return normalisasiEntriLore(w.lorebook[idx]);
}

export function hapusLorebook(karakterId = 'hara', id) {
  if (adalahIdLoreKanon(id)) return false; /* Kartu Lorebook kanon tidak dapat dihapus */
  const w = wadahKarakter(karakterId);
  const i = w.lorebook.findIndex(x => x.id === id);
  if (i < 0) return false;
  if (w.lorebook[i]?.kanon) return false;
  w.lorebook.splice(i, 1);
  simpanStore();
  return true;
}

/* Picu entri Lorebook aktif: mendukung Constant/Sticky, Scan Depth 1–8 pesan terakhir,
   Prioritas 1–100, Kata Kunci Sekunder (AND / NOT), serta partisi kompartemen (`sasaran`).
   Tetap 100% kompatibel dengan pemanggilan lama: picuLorebook(karId, teks, batas). */
export function picuLorebook(karakterId = 'hara', teks = '', batasAtauOpsi = 4) {
  const opsi = typeof batasAtauOpsi === 'object' && batasAtauOpsi !== null
    ? batasAtauOpsi
    : { batas: batasAtauOpsi };
  const batas = Math.max(1, Math.min(16, Number(opsi.batas) || 4));
  const riwayat = Array.isArray(opsi.riwayatPesan) ? opsi.riwayatPesan : [];
  const kompartemen = opsi.kompartemen === 'owner' ? 'owner' : 'ordinary';

  /* Susun daftar teks per giliran (terlama -> terbaru), selalu mengakhiri dengan `teks` bila ada */
  const barisRiwayat = riwayat
    .map(m => String(typeof m === 'string' ? m : (m?.teks ?? m?.content ?? '')).trim().toLowerCase())
    .filter(Boolean);
  const teksBaru = String(teks || '').trim().toLowerCase();
  if (teksBaru && barisRiwayat[barisRiwayat.length - 1] !== teksBaru) {
    barisRiwayat.push(teksBaru);
  }

  const sumber = daftarLorebook(karakterId, { kompartemen });
  const terpicu = [];

  for (const item of sumber) {
    if (!item.aktif) continue;

    /* 1. Constant / Selalu Aktif → selalu masuk meski teks kosong */
    if (item.selaluAktif) {
      terpicu.push({ ...item, kataCocok: [], alasanPicu: 'constant' });
      continue;
    }

    if (!barisRiwayat.length) continue;

    /* 2. Pindai hingga `kedalamanPindai` pesan terakhir (tahan typo, huruf berulang, & tanda baca) */
    const korpus = barisRiwayat.slice(-item.kedalamanPindai).join('\n');
    const cocokPrimer = [];
    let adaFuzzy = false;
    for (const k of item.kataKunci) {
      if (!k) continue;
      const m = cocokKataKunciFuzzy(k, korpus);
      if (m.cocok) {
        cocokPrimer.push(k);
        if (m.mode === 'fuzzy') adaFuzzy = true;
      }
    }
    if (!cocokPrimer.length) continue;

    /* 3. Evaluasi Kata Kunci Sekunder (AND / NOT) — juga tahan typo */
    if (item.kataKunciSekunder.length) {
      const cocokSek = item.kataKunciSekunder.filter(k => k && cocokKataKunciFuzzy(k, korpus).cocok);
      if (item.modeSekunder === 'and' && !cocokSek.length) continue;
      if (item.modeSekunder === 'not' && cocokSek.length) continue;
    }

    terpicu.push({ ...item, kataCocok: cocokPrimer, alasanPicu: adaFuzzy ? 'fuzzy' : 'keyword' });
  }

  terpicu.sort((a, b) =>
    Number(b.selaluAktif) - Number(a.selaluAktif)
    || b.prioritas - a.prioritas
    || b.kataCocok.length - a.kataCocok.length
  );
  return terpicu.slice(0, batas);
}

/* ── 3.3 KURIKULUM & KNOWLEDGE BINDING ──────────────────────────────────── */

export function ambilKurikulum(karakterId = 'hara') {
  const k = wadahKarakter(karakterId).kurikulum;
  return {
    tags: [...k.tags],
    tag: [...k.tags],
    noteIds: [...k.noteIds],
    catatanIds: [...k.noteIds],
    dokumen: k.dokumen.map(d => ({ ...d })),
  };
}

export function tambahTagKurikulum(karakterId = 'hara', tag) {
  const t = String(tag || '').replace(/^#+/, '').trim().toLowerCase();
  if (!t) return ambilKurikulum(karakterId);
  const w = wadahKarakter(karakterId);
  if (!w.kurikulum.tags.includes(t)) {
    w.kurikulum.tags.push(t);
    simpanStore();
  }
  return ambilKurikulum(karakterId);
}

export function hapusTagKurikulum(karakterId = 'hara', tag) {
  const t = String(tag || '').replace(/^#+/, '').trim().toLowerCase();
  const w = wadahKarakter(karakterId);
  w.kurikulum.tags = w.kurikulum.tags.filter(x => x !== t);
  simpanStore();
  return ambilKurikulum(karakterId);
}

export function toggleTagKurikulum(karakterId = 'hara', tag) {
  const t = String(tag || '').replace(/^#+/, '').trim().toLowerCase();
  if (!t) return ambilKurikulum(karakterId);
  const w = wadahKarakter(karakterId);
  const i = w.kurikulum.tags.indexOf(t);
  if (i >= 0) w.kurikulum.tags.splice(i, 1);
  else w.kurikulum.tags.push(t);
  simpanStore();
  return ambilKurikulum(karakterId);
}

export function toggleCatatanKurikulum(karakterId = 'hara', noteId) {
  const id = String(noteId || '').trim();
  if (!id) return ambilKurikulum(karakterId);
  const w = wadahKarakter(karakterId);
  const i = w.kurikulum.noteIds.indexOf(id);
  if (i >= 0) w.kurikulum.noteIds.splice(i, 1);
  else w.kurikulum.noteIds.push(id);
  simpanStore();
  return ambilKurikulum(karakterId);
}

export function tambahDokumenMateri(karakterId = 'hara', { judul = '', isi = '' } = {}) {
  const j = String(judul || '').trim().slice(0, 90);
  const b = String(isi || '').trim().slice(0, 8000);
  if (!b) return null;
  const w = wadahKarakter(karakterId);
  if (w.kurikulum.dokumen.length >= MAKS_DOKUMEN) return null;
  const dok = {
    id: idUnik('dok'),
    judul: j || 'Materi Belajar',
    isi: b,
    ditambah: Date.now(),
  };
  w.kurikulum.dokumen.unshift(dok);
  simpanStore();
  return { ...dok };
}

export function hapusDokumenMateri(karakterId = 'hara', id) {
  const w = wadahKarakter(karakterId);
  const i = w.kurikulum.dokumen.findIndex(d => d.id === id);
  if (i < 0) return false;
  w.kurikulum.dokumen.splice(i, 1);
  simpanStore();
  return true;
}

/* Cari khusus di bahan kurikulum karakter (Catatan/Tag terikat + Dokumen Materi).
   Tetap 100% menghormati privasi catatan terkunci & Sampah! */
export function cariMateriKurikulum(karakterId = 'hara', kueri = '', batas = 3) {
  const q = String(kueri || '').trim();
  if (!q) return [];
  const kur = wadahKarakter(karakterId).kurikulum;
  const hasil = [];

  for (const d of kur.dokumen) {
    const skor = skorCocokTeks(q, { judul: d.judul, isi: d.isi });
    if (skor > 0) {
      hasil.push({
        jenis: 'dokumen',
        id: d.id,
        judul: d.judul,
        cuplikan: cuplikanRelevan(d.isi, q, 220),
        skor: skor + 15,
      });
    }
  }

  const tagSet = new Set(kur.tags.map(t => t.toLowerCase()));
  const idSet = new Set(kur.noteIds);
  if (tagSet.size || idSet.size) {
    for (const n of (state.notes || [])) {
      if (!catatanTerlihat(n)) continue;
      const terikat = idSet.has(n.id) || (n.tags || []).some(t => tagSet.has(String(t).toLowerCase()));
      if (!terikat) continue;
      const isi = teksCatatan(n);
      const skor = skorCocokTeks(q, { judul: n.title || '', tag: (n.tags || []).join(' '), isi });
      if (skor > 0) {
        hasil.push({
          jenis: 'catatan',
          id: n.id,
          judul: n.title || 'Tanpa judul',
          cuplikan: cuplikanRelevan(isi, q, 220),
          skor: skor + 10,
        });
      }
    }
  }

  hasil.sort((a, b) => b.skor - a.skor);
  return hasil.slice(0, batas);
}

/* Buat pertanyaan uji cepat dari bahan kurikulum karakter (Mode Uji Tanya-Jawab). */
export function buatSoalUjiKurikulum(karakterId = 'hara') {
  const kur = wadahKarakter(karakterId).kurikulum;
  const sumber = [];
  for (const d of kur.dokumen) sumber.push({ judul: d.judul, isi: d.isi });
  const tagSet = new Set(kur.tags.map(t => t.toLowerCase()));
  const idSet = new Set(kur.noteIds);
  for (const n of (state.notes || [])) {
    if (!catatanTerlihat(n)) continue;
    if (idSet.has(n.id) || (n.tags || []).some(t => tagSet.has(String(t).toLowerCase()))) {
      sumber.push({ judul: n.title || 'Tanpa judul', isi: teksCatatan(n) });
    }
  }
  if (!sumber.length) return null;
  const pilih = sumber[Math.floor(Math.random() * sumber.length)];
  const toks = tokenisasi(`${pilih.judul} ${pilih.isi}`);
  const kata = toks[0] || pilih.judul;
  return {
    judul: pilih.judul,
    pertanyaan: `Apa yang kamu ingat dari materi "${pilih.judul}" tentang ${kata}?`,
  };
}

export function tambahDokumenKurikulum(karakterId = 'hara', opts = {}) {
  return tambahDokumenMateri(karakterId, opts);
}

export function hapusDokumenKurikulum(karakterId = 'hara', id) {
  return hapusDokumenMateri(karakterId, id);
}

/* Hasilkan daftar soal kuis tanya-jawab lengkap dengan kunci jawaban dari bahan kurikulum aman. */
export function buatKuisKurikulum(karakterId = 'hara', maks = 6) {
  const kur = wadahKarakter(karakterId).kurikulum;
  const sumber = [];
  for (const d of kur.dokumen) sumber.push({ judul: d.judul, isi: d.isi });
  const tagSet = new Set(kur.tags.map(t => t.toLowerCase()));
  const idSet = new Set(kur.noteIds);
  for (const n of (state.notes || [])) {
    if (!catatanTerlihat(n)) continue;
    if (idSet.has(n.id) || (n.tags || []).some(t => tagSet.has(String(t).toLowerCase()))) {
      sumber.push({ judul: n.title || 'Tanpa judul', isi: teksCatatan(n) });
    }
  }
  const soal = [];
  for (const s of sumber) {
    const kalimat = String(s.isi || '')
      .split(/(?<=[.!?])\s+|\n+/)
      .map(x => x.trim())
      .filter(x => x.length >= 24);
    for (const k of kalimat) {
      if (soal.length >= maks) break;
      const toks = tokenisasi(k).filter(w => w.length >= 4);
      const kata = toks[0] || s.judul;
      soal.push({
        sumber: s.judul,
        pertanyaan: `Jelaskan poin penting dari "${s.judul}" terkait "${kata}"!`,
        kunciJawaban: k,
      });
    }
    if (soal.length >= maks) break;
  }
  return soal;
}

/* ── 3.4 SKILL PLAYBOOKS ────────────────────────────────────────────────── */

export function daftarSemuaPlaybook(karakterId = 'hara') {
  const w = wadahKarakter(karakterId);
  const aktifSet = new Set(w.playbookAktifIds);
  return [
    ...PLAYBOOK_BAWAAN.map(p => ({ ...p, pemicu: [...p.pemicu], aktif: aktifSet.has(p.id) })),
    ...w.playbookKustom.map(p => ({ ...p, pemicu: [...p.pemicu], bawaan: false, aktif: aktifSet.has(p.id) })),
  ];
}

export function daftarPlaybook(karakterId = 'hara') {
  return daftarSemuaPlaybook(karakterId);
}

export function togglePlaybook(karakterId = 'hara', playbookId, paksaAktif) {
  const w = wadahKarakter(karakterId);
  const i = w.playbookAktifIds.indexOf(playbookId);
  const mauAktif = typeof paksaAktif === 'boolean' ? paksaAktif : i < 0;
  if (mauAktif && i < 0) w.playbookAktifIds.push(playbookId);
  else if (!mauAktif && i >= 0) w.playbookAktifIds.splice(i, 1);
  simpanStore();
  return mauAktif;
}

export function tambahPlaybookKustom(karakterId = 'hara', {
  nama = '', deskripsi = '', pemicu = [], instruksi = '',
} = {}) {
  const nm = String(nama || '').trim().slice(0, 60);
  const ins = String(instruksi || '').trim().slice(0, 800);
  if (!nm || !ins) return null;
  const w = wadahKarakter(karakterId);
  if (w.playbookKustom.length >= MAKS_PLAYBOOK_KUSTOM) return null;
  const pem = (Array.isArray(pemicu) ? pemicu : String(pemicu || '').split(/[,;\n]/))
    .map(x => String(x || '').trim().toLowerCase()).filter(Boolean).slice(0, 10);
  const pb = {
    id: idUnik('pb'),
    bawaan: false,
    nama: nm,
    deskripsi: String(deskripsi || '').trim().slice(0, 140),
    pemicu: pem.length ? pem : [nm.toLowerCase()],
    instruksi: ins,
  };
  w.playbookKustom.unshift(pb);
  w.playbookAktifIds.push(pb.id);
  simpanStore();
  return { ...pb, aktif: true };
}

export function hapusPlaybookKustom(karakterId = 'hara', playbookId) {
  const w = wadahKarakter(karakterId);
  const i = w.playbookKustom.findIndex(p => p.id === playbookId);
  if (i < 0) return false;
  w.playbookKustom.splice(i, 1);
  w.playbookAktifIds = w.playbookAktifIds.filter(id => id !== playbookId);
  simpanStore();
  return true;
}

export function cocokkanPlaybookAktif(karakterId = 'hara', kueri = '') {
  const rendah = String(kueri || '').toLowerCase();
  const semua = daftarSemuaPlaybook(karakterId).filter(p => p.aktif);
  if (!semua.length) return [];
  const cocok = semua.filter(p => p.pemicu.some(k => k && rendah.includes(k)));
  return cocok.length ? cocok : semua.slice(0, 2);
}

/* Ringkasan statistik Training Lab untuk badge/dashboard. */
export function ringkasanLatihanKarakter(karakterId = 'hara') {
  const w = wadahKarakter(karakterId);
  const semuaLore = daftarLorebook(karakterId);
  return {
    exemplar: w.exemplar.length,
    lorebook: semuaLore.filter(x => x.aktif).length,
    lorebookTotal: semuaLore.length,
    kurikulum: w.kurikulum.tags.length + w.kurikulum.noteIds.length + w.kurikulum.dokumen.length,
    playbookAktif: w.playbookAktifIds.length,
  };
}

/* Ekspor & impor utuh seluruh data Training Lab milik 1 karakter (Fase 6.4 Bundel Karakter). */
export function eksporDataLatihanKarakter(karakterId = 'hara') {
  const w = wadahKarakter(karakterId);
  return {
    exemplar: w.exemplar.map(x => ({ ...x })),
    lorebook: w.lorebook
      .filter(x => !x?.kanon && !adalahIdLoreKanon(x?.id))
      .map(x => normalisasiEntriLore(x)),
    kurikulum: {
      tags: [...w.kurikulum.tags],
      noteIds: [...w.kurikulum.noteIds],
      dokumen: w.kurikulum.dokumen.map(d => ({ ...d })),
    },
    playbookAktifIds: [...w.playbookAktifIds],
    playbookKustom: w.playbookKustom.map(p => ({ ...p, pemicu: [...(p.pemicu || [])] })),
  };
}

export function imporDataLatihanKarakter(karakterId = 'hara', data = {}, { timpa = false } = {}) {
  if (!data || typeof data !== 'object') {
    return { exemplar: 0, lorebook: 0, dokumen: 0, playbook: 0 };
  }
  const w = wadahKarakter(karakterId);
  if (timpa) {
    w.exemplar = [];
    w.lorebook = [];
    w.kurikulum = { tags: [], noteIds: [], dokumen: [] };
    w.playbookKustom = [];
    w.playbookAktifIds = [];
  }

  let cEx = 0;
  for (const ex of (Array.isArray(data.exemplar) ? data.exemplar : [])) {
    if (w.exemplar.length >= MAKS_EXEMPLAR) break;
    if (!ex || typeof ex !== 'object') continue;
    const jwb = String(ex.jawabanIdeal || '').trim().slice(0, 600);
    const atr = String(ex.aturan || '').trim().slice(0, 200);
    if (!jwb && !atr) continue;
    w.exemplar.push({
      id: idUnik('ex'),
      pertanyaan: String(ex.pertanyaan || '').trim().slice(0, 300),
      jawabanLama: String(ex.jawabanLama || '').trim().slice(0, 400),
      jawabanIdeal: jwb,
      aturan: atr,
      penilaian: ex.penilaian === -1 ? -1 : 1,
      dibuat: Number(ex.dibuat) || Date.now(),
    });
    cEx++;
  }

  let cLore = 0;
  const judulKanon = new Set(lorebookKanonUntukKarakter(karakterId).map(x => x.judul.toLowerCase()));
  for (const l of (Array.isArray(data.lorebook) ? data.lorebook : [])) {
    if (w.lorebook.length >= MAKS_LOREBOOK) break;
    if (!l || typeof l !== 'object') continue;
    if (l.kanon || adalahIdLoreKanon(l.id)) continue;
    if (l.judul && judulKanon.has(String(l.judul).trim().toLowerCase()) && l.kanon !== false) continue;
    const ent = normalisasiEntriLore({ ...l, id: idUnik('lore'), kanon: false });
    if (!ent.judul && !ent.isi) continue;
    w.lorebook.push(ent);
    cLore++;
  }

  let cDok = 0;
  if (data.kurikulum && typeof data.kurikulum === 'object') {
    for (const tg of (Array.isArray(data.kurikulum.tags) ? data.kurikulum.tags : [])) {
      const s = String(tg || '').trim().toLowerCase().replace(/^#/, '').slice(0, 32);
      if (s && !w.kurikulum.tags.includes(s)) w.kurikulum.tags.push(s);
    }
    for (const d of (Array.isArray(data.kurikulum.dokumen) ? data.kurikulum.dokumen : [])) {
      if (w.kurikulum.dokumen.length >= MAKS_DOKUMEN) break;
      if (!d || typeof d !== 'object') continue;
      const isi = String(d.isi || '').trim().slice(0, 6000);
      if (!isi) continue;
      w.kurikulum.dokumen.push({
        id: idUnik('dok'),
        judul: String(d.judul || 'Materi').trim().slice(0, 80),
        isi,
        dibuat: Number(d.dibuat) || Date.now(),
      });
      cDok++;
    }
  }

  let cPb = 0;
  for (const p of (Array.isArray(data.playbookKustom) ? data.playbookKustom : [])) {
    if (w.playbookKustom.length >= MAKS_PLAYBOOK_KUSTOM) break;
    if (!p || typeof p !== 'object') continue;
    const nama = String(p.nama || '').trim().slice(0, 60);
    const instruksi = String(p.instruksi || '').trim().slice(0, 600);
    if (!nama || !instruksi) continue;
    const idBaru = idUnik('pb');
    w.playbookKustom.push({
      id: idBaru,
      bawaan: false,
      nama,
      deskripsi: String(p.deskripsi || '').trim().slice(0, 140),
      pemicu: pecahKataKunci(p.pemicu),
      instruksi,
    });
    w.playbookAktifIds.push(idBaru);
    cPb++;
  }

  if (Array.isArray(data.playbookAktifIds)) {
    for (const pid of data.playbookAktifIds) {
      if (PLAYBOOK_BAWAAN.some(b => b.id === pid) && !w.playbookAktifIds.includes(pid)) {
        w.playbookAktifIds.push(pid);
      }
    }
  }

  simpanStore();
  return { exemplar: cEx, lorebook: cLore, dokumen: cDok, playbook: cPb };
}
