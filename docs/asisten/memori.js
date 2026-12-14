/* Memori Bertingkat 3-Lapis (Fase 3 — Transparan & 100% Terkendali Pengguna):
   - Lapis 1: Profil User (fakta inti tentang pengguna: identitas, minat, tujuan, preferensi).
   - Lapis 2: Memori Episodik (ringkasan obrolan lintas sesi yang relevan).
   - Lapis 3: Konteks Sesi Aktif (dikelola otomatis oleh Context Budget Manager di konteks.js).
   Pengguna bisa melihat, mengedit, mengunci (pin), atau menghapus setiap butir memori. */

import { skorCocokTeks, tokenisasi } from './rag-lokal.js?v=20261214100405';

const KUNCI_PROFIL = 'hara.v3.asisten.memori.profil';
const KUNCI_EPISODIK = 'hara.v3.asisten.memori.episodik';

export const MAKS_PROFIL = 60;
export const MAKS_EPISODIK = 80;

export const KATEGORI_MEMORI = Object.freeze([
  { id: 'identitas',  label: 'Identitas' },
  { id: 'minat',      label: 'Minat & Hobi' },
  { id: 'tujuan',     label: 'Tujuan' },
  { id: 'preferensi', label: 'Preferensi' },
  { id: 'lainnya',    label: 'Lainnya' },
]);

function idUnik(awalan = 'mem') {
  return `${awalan}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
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

let cacheProfil = null;
let cacheEpisodik = null;

function muatProfil() {
  if (!cacheProfil) {
    const raw = bacaJson(KUNCI_PROFIL, []);
    cacheProfil = Array.isArray(raw) ? raw.filter(x => x && x.id && x.isi) : [];
  }
  return cacheProfil;
}

function muatEpisodik() {
  if (!cacheEpisodik) {
    const raw = bacaJson(KUNCI_EPISODIK, []);
    cacheEpisodik = Array.isArray(raw) ? raw.filter(x => x && x.id && x.ringkasan) : [];
  }
  return cacheEpisodik;
}

function simpanProfil() {
  if (!cacheProfil) return;
  if (cacheProfil.length > MAKS_PROFIL) {
    /* Pertahankan memori yang dikunci lebih dulu */
    const kunci = cacheProfil.filter(x => x.terkunci);
    const biasa = cacheProfil.filter(x => !x.terkunci);
    cacheProfil = [...kunci, ...biasa].slice(0, MAKS_PROFIL);
  }
  tulisJson(KUNCI_PROFIL, cacheProfil);
}

function simpanEpisodik() {
  if (!cacheEpisodik) return;
  if (cacheEpisodik.length > MAKS_EPISODIK) {
    const kunci = cacheEpisodik.filter(x => x.terkunci);
    const biasa = cacheEpisodik.filter(x => !x.terkunci);
    cacheEpisodik = [...kunci, ...biasa].slice(0, MAKS_EPISODIK);
  }
  tulisJson(KUNCI_EPISODIK, cacheEpisodik);
}

export function resetCacheMemori() {
  cacheProfil = null;
  cacheEpisodik = null;
}

/* ── LAPIS 1: PROFIL USER ───────────────────────────────────────────────── */

export function daftarProfilUser() {
  return muatProfil()
    .slice()
    .sort((a, b) => Number(!!b.terkunci) - Number(!!a.terkunci) || (b.diubah || 0) - (a.diubah || 0))
    .map(x => ({ ...x }));
}

export function tambahFaktaUser({ kategori = 'preferensi', isi = '', terkunci = false } = {}) {
  const teks = String(isi || '').replace(/\s+/g, ' ').trim().slice(0, 240);
  if (!teks) return null;
  const arr = muatProfil();
  const duplikat = arr.find(x => x.isi.toLowerCase() === teks.toLowerCase());
  if (duplikat) {
    duplikat.diubah = Date.now();
    if (terkunci) duplikat.terkunci = true;
    simpanProfil();
    return { ...duplikat };
  }
  const kat = KATEGORI_MEMORI.some(k => k.id === kategori) ? kategori : 'lainnya';
  const item = {
    id: idUnik('usr'),
    kategori: kat,
    isi: teks,
    terkunci: !!terkunci,
    dibuat: Date.now(),
    diubah: Date.now(),
  };
  arr.unshift(item);
  simpanProfil();
  return { ...item };
}

export function ubahFaktaUser(id, patch = {}) {
  const arr = muatProfil();
  const idx = arr.findIndex(x => x.id === id);
  if (idx < 0) return null;
  const lama = arr[idx];
  arr[idx] = {
    ...lama,
    kategori: KATEGORI_MEMORI.some(k => k.id === patch.kategori) ? patch.kategori : lama.kategori,
    isi: patch.isi !== undefined ? String(patch.isi).replace(/\s+/g, ' ').trim().slice(0, 240) || lama.isi : lama.isi,
    terkunci: typeof patch.terkunci === 'boolean' ? patch.terkunci : lama.terkunci,
    diubah: Date.now(),
  };
  simpanProfil();
  return { ...arr[idx] };
}

export function hapusFaktaUser(id) {
  const arr = muatProfil();
  const idx = arr.findIndex(x => x.id === id);
  if (idx < 0) return false;
  arr.splice(idx, 1);
  simpanProfil();
  return true;
}

/* Deteksi perintah eksplisit "Ingat bahwa..." / "Remember that..." agar pengguna bisa
   mengajarkan fakta diri langsung dari chat. */
export function deteksiPerintahIngat(teks) {
  const asli = String(teks || '').trim();
  const m = asli.match(/^(?:ingat(?:kan)?\s+(?:bahwa|kalau|ya)?|catat\s+tentang(?:ku|\s+saya)\s*:?|remember\s+(?:that)?|覚えて(?:おいて)?)\s*:?\s*(.+)$/i);
  if (!m) return null;
  const fakta = m[1].trim();
  if (fakta.length < 4) return null;
  let kategori = 'lainnya';
  if (/(?:nama|tinggal|kerja|kuliah|profesi|umur|asal)/i.test(fakta)) kategori = 'identitas';
  else if (/(?:suka|hobi|favorit|gemar|senang|love|like)/i.test(fakta)) kategori = 'minat';
  else if (/(?:target|tujuan|rencana|ingin|mau\s+belajar|goal)/i.test(fakta)) kategori = 'tujuan';
  else if (/(?:panggil|bahasa|ringkas|format|lebih\s+suka|prefer)/i.test(fakta)) kategori = 'preferensi';
  return { kategori, isi: fakta };
}

/* ── LAPIS 2: MEMORI EPISODIK (LINTAS SESI) ─────────────────────────────── */

export function daftarEpisodik(karakterId = '') {
  const arr = muatEpisodik().slice();
  const tersaring = karakterId ? arr.filter(x => !x.karakterId || x.karakterId === karakterId) : arr;
  return tersaring
    .sort((a, b) => Number(!!b.terkunci) - Number(!!a.terkunci) || (b.waktu || 0) - (a.waktu || 0))
    .map(x => ({ ...x, kataKunci: [...(x.kataKunci || [])] }));
}

/* Ringkas sebuah sesi percakapan menjadi 1 entri Memori Episodik padat (100% offline 0 MB). */
export function simpanRingkasanSesi(sesi, karakterId = 'hara') {
  if (!sesi || !Array.isArray(sesi.pesan) || sesi.pesan.length < 2) return null;
  const pesanUser = sesi.pesan.filter(p => p.peran === 'user').map(p => p.teks.trim()).filter(Boolean);
  if (!pesanUser.length) return null;

  const judul = String(sesi.judul || pesanUser[0]).slice(0, 72);
  const cuplikan = pesanUser.slice(0, 4).map(t => t.slice(0, 90)).join(' · ');
  const ringkasan = `Topik: ${judul}. Poin obrolan: ${cuplikan}`.slice(0, 420);

  const frek = new Map();
  for (const w of tokenisasi(`${judul} ${pesanUser.join(' ')}`)) {
    frek.set(w, (frek.get(w) || 0) + 1);
  }
  const kataKunci = [...frek.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([w]) => w);

  const arr = muatEpisodik();
  const idx = arr.findIndex(x => x.sesiId === sesi.id);
  const item = {
    id: idx >= 0 ? arr[idx].id : idUnik('epi'),
    sesiId: sesi.id,
    karakterId: String(karakterId || 'hara'),
    judul,
    ringkasan,
    kataKunci,
    terkunci: idx >= 0 ? !!arr[idx].terkunci : false,
    waktu: Date.now(),
  };
  if (idx >= 0) arr[idx] = item;
  else arr.unshift(item);
  simpanEpisodik();
  return { ...item, kataKunci: [...item.kataKunci] };
}

export function tambahEpisodikManual({ judul = '', ringkasan = '', karakterId = 'hara', terkunci = false } = {}) {
  const r = String(ringkasan || '').trim().slice(0, 420);
  if (!r) return null;
  const j = String(judul || '').trim().slice(0, 72) || r.slice(0, 48);
  const arr = muatEpisodik();
  const item = {
    id: idUnik('epi'),
    sesiId: '',
    karakterId: String(karakterId || 'hara'),
    judul: j,
    ringkasan: r,
    kataKunci: [...new Set(tokenisasi(`${j} ${r}`))].slice(0, 8),
    terkunci: !!terkunci,
    waktu: Date.now(),
  };
  arr.unshift(item);
  simpanEpisodik();
  return { ...item, kataKunci: [...item.kataKunci] };
}

export function ubahEpisodik(id, patch = {}) {
  const arr = muatEpisodik();
  const idx = arr.findIndex(x => x.id === id);
  if (idx < 0) return null;
  const lama = arr[idx];
  const rBaru = patch.ringkasan !== undefined ? String(patch.ringkasan).trim().slice(0, 420) || lama.ringkasan : lama.ringkasan;
  const jBaru = patch.judul !== undefined ? String(patch.judul).trim().slice(0, 72) || lama.judul : lama.judul;
  arr[idx] = {
    ...lama,
    judul: jBaru,
    ringkasan: rBaru,
    kataKunci: [...new Set(tokenisasi(`${jBaru} ${rBaru}`))].slice(0, 8),
    terkunci: typeof patch.terkunci === 'boolean' ? patch.terkunci : lama.terkunci,
    waktu: Date.now(),
  };
  simpanEpisodik();
  return { ...arr[idx] };
}

export function hapusEpisodik(id) {
  const arr = muatEpisodik();
  const idx = arr.findIndex(x => x.id === id);
  if (idx < 0) return false;
  arr.splice(idx, 1);
  simpanEpisodik();
  return true;
}

export function cariEpisodikRelevan(kueri = '', karakterId = '', batas = 3) {
  const q = String(kueri || '').trim();
  const daftar = daftarEpisodik(karakterId);
  if (!q) return daftar.filter(x => x.terkunci).slice(0, batas);
  const hasil = [];
  for (const ep of daftar) {
    const skor = skorCocokTeks(q, {
      judul: ep.judul,
      tag: (ep.kataKunci || []).join(' '),
      isi: ep.ringkasan,
    });
    if (skor > 0 || ep.terkunci) {
      hasil.push({ ...ep, skor: skor + (ep.terkunci ? 18 : 0) });
    }
  }
  hasil.sort((a, b) => b.skor - a.skor || b.waktu - a.waktu);
  return hasil.slice(0, batas);
}

/* Ambil fakta Profil User relevan (yang dikunci selalu diprioritaskan). */
export function cariProfilRelevan(kueri = '', batas = 8) {
  const semua = daftarProfilUser();
  if (!kueri || semua.length <= batas) return semua.slice(0, batas);
  const terkunci = semua.filter(x => x.terkunci);
  const lain = semua.filter(x => !x.terkunci).map(x => ({
    ...x,
    skor: skorCocokTeks(kueri, { judul: x.isi, tag: x.kategori }),
  })).sort((a, b) => b.skor - a.skor || b.diubah - a.diubah);
  return [...terkunci, ...lain].slice(0, batas);
}
