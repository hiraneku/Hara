/* Training Lab Engine (Fase 3 — 100% Opsional per Karakter):
   1. Correct & Teach / Exemplar Bank (belajar dari koreksi & umpan balik langsung di chat).
   2. Lorebook / World Info Dinamis berbasis kata kunci pemicu & prioritas.
   3. Kurikulum & Bahan Belajar (Knowledge Binding ke Catatan/Tag Hara + Dokumen Materi).
   4. Skill Playbooks (resep prosedur/format keahlian bawaan & kustom). */

import { state } from '../core/store.js?v=20261214072145';
import {
  catatanTerlihat, teksCatatan, skorCocokTeks, cuplikanRelevan, tokenisasi,
} from './rag-lokal.js?v=20261214072145';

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

/* ── 3.2 LOREBOOK / WORLD INFO DINAMIS ──────────────────────────────────── */

export function daftarLorebook(karakterId = 'hara') {
  return wadahKarakter(karakterId).lorebook.map(x => ({ ...x, kataKunci: [...x.kataKunci] }));
}

export function tambahLorebook(karakterId = 'hara', {
  judul = '', kategori = 'istilah', kataKunci = [], isi = '', prioritas = 5, aktif = true,
} = {}) {
  const j = String(judul || '').trim().slice(0, 80);
  const body = String(isi || '').trim().slice(0, 1200);
  const kunciArr = (Array.isArray(kataKunci) ? kataKunci : String(kataKunci || '').split(/[,;\n]/))
    .map(x => String(x || '').trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 12);
  if (!j && !body) return null;
  if (!kunciArr.length && j) kunciArr.push(j.toLowerCase());

  const w = wadahKarakter(karakterId);
  if (w.lorebook.length >= MAKS_LOREBOOK) return null;

  const katSah = KATEGORI_LORE.some(k => k.id === kategori) ? kategori : 'istilah';
  const item = {
    id: idUnik('lore'),
    judul: j || kunciArr[0],
    kategori: katSah,
    kataKunci: [...new Set(kunciArr)],
    isi: body,
    prioritas: Math.max(1, Math.min(10, Math.round(Number(prioritas) || 5))),
    aktif: !!aktif,
    diubah: Date.now(),
  };
  w.lorebook.unshift(item);
  simpanStore();
  return { ...item, kataKunci: [...item.kataKunci] };
}

export function ubahLorebook(karakterId = 'hara', id, patch = {}) {
  const w = wadahKarakter(karakterId);
  const idx = w.lorebook.findIndex(x => x.id === id);
  if (idx < 0) return null;
  const lama = w.lorebook[idx];
  const kunciBaru = patch.kataKunci !== undefined
    ? [...new Set((Array.isArray(patch.kataKunci) ? patch.kataKunci : String(patch.kataKunci || '').split(/[,;\n]/))
        .map(x => String(x || '').trim().toLowerCase()).filter(Boolean).slice(0, 12))]
    : lama.kataKunci;
  w.lorebook[idx] = {
    ...lama,
    judul: patch.judul !== undefined ? String(patch.judul).trim().slice(0, 80) || lama.judul : lama.judul,
    kategori: KATEGORI_LORE.some(k => k.id === patch.kategori) ? patch.kategori : lama.kategori,
    kataKunci: kunciBaru.length ? kunciBaru : lama.kataKunci,
    isi: patch.isi !== undefined ? String(patch.isi).trim().slice(0, 1200) : lama.isi,
    prioritas: patch.prioritas !== undefined ? Math.max(1, Math.min(10, Math.round(Number(patch.prioritas) || 5))) : lama.prioritas,
    aktif: typeof patch.aktif === 'boolean' ? patch.aktif : lama.aktif,
    diubah: Date.now(),
  };
  simpanStore();
  return { ...w.lorebook[idx], kataKunci: [...w.lorebook[idx].kataKunci] };
}

export function hapusLorebook(karakterId = 'hara', id) {
  const w = wadahKarakter(karakterId);
  const i = w.lorebook.findIndex(x => x.id === id);
  if (i < 0) return false;
  w.lorebook.splice(i, 1);
  simpanStore();
  return true;
}

/* Hanya picu entri Lorebook aktif saat kata kunci pemicunya muncul dalam teks (hemat RAM/token!). */
export function picuLorebook(karakterId = 'hara', teks = '', batas = 4) {
  const rendah = String(teks || '').toLowerCase();
  if (!rendah.trim()) return [];
  const w = wadahKarakter(karakterId);
  const terpicu = [];
  for (const item of w.lorebook) {
    if (!item.aktif) continue;
    const cocok = item.kataKunci.filter(k => k && rendah.includes(k));
    if (cocok.length) {
      terpicu.push({ ...item, kataCocok: cocok });
    }
  }
  terpicu.sort((a, b) => b.prioritas - a.prioritas || b.kataCocok.length - a.kataCocok.length);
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
  return {
    exemplar: w.exemplar.length,
    lorebook: w.lorebook.filter(x => x.aktif).length,
    lorebookTotal: w.lorebook.length,
    kurikulum: w.kurikulum.tags.length + w.kurikulum.noteIds.length + w.kurikulum.dokumen.length,
    playbookAktif: w.playbookAktifIds.length,
  };
}
