/* Memori Bertingkat 3-Lapis (Fase 3 — Transparan & 100% Terkendali Pengguna):
   - Lapis 1: Profil User (fakta inti tentang pengguna: identitas, minat, tujuan, preferensi).
   - Lapis 2: Memori Episodik (ringkasan obrolan lintas sesi yang relevan).
   - Lapis 3: Konteks Sesi Aktif (dikelola otomatis oleh Context Budget Manager di konteks.js).
   Pengguna bisa melihat, mengedit, mengunci (pin), atau menghapus setiap butir memori. */

import { skorCocokTeks, tokenisasi } from './rag-lokal.js?v=20261216024527';
import { normalisasiTeksCari, cocokKataKunciFuzzy } from './bahasa-cermin.js?v=20261216024527';
import { adalahKandidatNoiseMemori } from './brilliance.js?v=20261216024527';
import { simpanMemoriInti, simpanTimelineEpisodik } from './memori-idb.js?v=20261216024527';
import { ambilPrefAsisten, sesiAktif } from './simpan.js?v=20261216024527';
import { idFaktaKonteksKerja } from './konteks-kerja.js?v=20261216024527';

const KUNCI_PROFIL = 'hara.v3.asisten.memori.profil';
const KUNCI_EPISODIK = 'hara.v3.asisten.memori.episodik';

export const MAKS_PROFIL = 60;
export const MAKS_EPISODIK = 80;

/* Saklar global pengguna untuk pemakaian dan penyimpanan memori jangka panjang.
   Data lama tetap bisa dilihat/diedit/dihapus; hanya pemanggilan & penulisan baru
   yang dihentikan saat saklar ini mati. */
export function memoriJangkaPanjangAktif() {
  try {
    return ambilPrefAsisten().memoriAktif !== false;
  } catch {
    return true;
  }
}

export function normalisasiKompartemen(komp) {
  return komp === 'owner' ? 'owner' : 'ordinary';
}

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
    cacheProfil = Array.isArray(raw)
      ? raw.filter(x => x && x.id && x.isi).map(x => ({ ...x, kompartemen: normalisasiKompartemen(x.kompartemen) }))
      : [];
  }
  return cacheProfil;
}

function muatEpisodik() {
  if (!cacheEpisodik) {
    const raw = bacaJson(KUNCI_EPISODIK, []);
    cacheEpisodik = Array.isArray(raw)
      ? raw.filter(x => x && x.id && x.ringkasan).map(x => ({ ...x, kompartemen: normalisasiKompartemen(x.kompartemen) }))
      : [];
  }
  return cacheEpisodik;
}

function pangkasPerKompartemen(arr, maks) {
  const ord = arr.filter(x => normalisasiKompartemen(x.kompartemen) === 'ordinary');
  const own = arr.filter(x => normalisasiKompartemen(x.kompartemen) === 'owner');
  const pangkas = sub => {
    if (sub.length <= maks) return sub;
    const kunci = sub.filter(x => x.terkunci);
    const biasa = sub.filter(x => !x.terkunci);
    return [...kunci, ...biasa].slice(0, maks);
  };
  return [...pangkas(own), ...pangkas(ord)];
}

function simpanProfil() {
  if (!cacheProfil) return;
  cacheProfil = pangkasPerKompartemen(cacheProfil, MAKS_PROFIL);
  tulisJson(KUNCI_PROFIL, cacheProfil);
}

function simpanEpisodik() {
  if (!cacheEpisodik) return;
  cacheEpisodik = pangkasPerKompartemen(cacheEpisodik, MAKS_EPISODIK);
  tulisJson(KUNCI_EPISODIK, cacheEpisodik);
}

export function resetCacheMemori() {
  cacheProfil = null;
  cacheEpisodik = null;
}

/* ── LAPIS 1: PROFIL USER (TERISOLASI 2-KOMPARTEMEN) ────────────────────── */

export function daftarProfilUser({ kompartemen = 'ordinary', semua = false } = {}) {
  const k = normalisasiKompartemen(kompartemen);
  return muatProfil()
    .filter(x => semua || normalisasiKompartemen(x.kompartemen) === k)
    .slice()
    .sort((a, b) => Number(!!b.terkunci) - Number(!!a.terkunci) || (b.diubah || 0) - (a.diubah || 0))
    .map(x => ({ ...x, kompartemen: normalisasiKompartemen(x.kompartemen) }));
}

export function tambahFaktaUser({ kategori = 'preferensi', isi = '', terkunci = false, kompartemen = 'ordinary' } = {}) {
  if (!memoriJangkaPanjangAktif()) return null;
  const teks = String(isi || '').replace(/\s+/g, ' ').trim().slice(0, 240);
  if (!teks) return null;
  const k = normalisasiKompartemen(kompartemen);
  const arr = muatProfil();
  /* Deduplikasi wajib per kompartemen agar Ordinary tidak pernah mendeteksi fakta Owner */
  const duplikat = arr.find(x => normalisasiKompartemen(x.kompartemen) === k && x.isi.toLowerCase() === teks.toLowerCase());
  if (duplikat) {
    duplikat.diubah = Date.now();
    if (terkunci) duplikat.terkunci = true;
    simpanProfil();
    return { ...duplikat };
  }
  const kat = KATEGORI_MEMORI.some(c => c.id === kategori) ? kategori : 'lainnya';
  const item = {
    id: idUnik('usr'),
    kategori: kat,
    isi: teks,
    terkunci: !!terkunci,
    kompartemen: k,
    dibuat: Date.now(),
    diubah: Date.now(),
  };
  arr.unshift(item);
  simpanProfil();
  simpanMemoriInti({
    id: `mig_c_${item.id}`,
    kunci: `${kat}-${teks.slice(0, 24)}`,
    nilai: teks,
    kategori: kat,
    kompartemen: k,
  }).catch(() => {});
  return { ...item };
}

export function ubahFaktaUser(id, patch = {}, { kompartemen = null } = {}) {
  const arr = muatProfil();
  const idx = arr.findIndex(x => x.id === id);
  if (idx < 0) return null;
  const lama = arr[idx];
  if (kompartemen !== null && normalisasiKompartemen(lama.kompartemen) !== normalisasiKompartemen(kompartemen)) {
    return null;
  }
  arr[idx] = {
    ...lama,
    kategori: KATEGORI_MEMORI.some(k => k.id === patch.kategori) ? patch.kategori : lama.kategori,
    isi: patch.isi !== undefined ? String(patch.isi).replace(/\s+/g, ' ').trim().slice(0, 240) || lama.isi : lama.isi,
    terkunci: typeof patch.terkunci === 'boolean' ? patch.terkunci : lama.terkunci,
    kompartemen: normalisasiKompartemen(lama.kompartemen),
    diubah: Date.now(),
  };
  simpanProfil();
  return { ...arr[idx] };
}

export function hapusFaktaUser(id, { kompartemen = null } = {}) {
  const arr = muatProfil();
  const idx = arr.findIndex(x => x.id === id);
  if (idx < 0) return false;
  if (kompartemen !== null && normalisasiKompartemen(arr[idx].kompartemen) !== normalisasiKompartemen(kompartemen)) {
    return false;
  }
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
  let fakta = m[1].trim();
  /* 21.2: penanda sesi sementara — di akhir maupun awal isi fakta. */
  let sementara = false;
  const penandaAkhir = /[\s,;—-]*\b(?:hanya\s+untuk\s+sesi\s+ini|sesi\s+ini\s+saja|untuk\s+sesi\s+ini|session[- ]only|just\s+for\s+(?:this|the)\s+session)\b\s*\.?\s*$/i;
  if (penandaAkhir.test(fakta)) {
    sementara = true;
    fakta = fakta.replace(penandaAkhir, '').trim();
  } else {
    const penandaAwal = /^(?:sementara|sesi\s+ini\s+saja)\s*:?\s+/i;
    if (penandaAwal.test(fakta)) {
      sementara = true;
      fakta = fakta.replace(penandaAwal, '').trim();
    }
  }
  if (fakta.length < 4) return null;
  let kategori = 'lainnya';
  if (/(?:nama|tinggal|kerja|kuliah|profesi|umur|asal)/i.test(fakta)) kategori = 'identitas';
  else if (/(?:suka|hobi|favorit|gemar|senang|love|like)/i.test(fakta)) kategori = 'minat';
  else if (/(?:target|tujuan|rencana|ingin|mau\s+belajar|goal)/i.test(fakta)) kategori = 'tujuan';
  else if (/(?:panggil|bahasa|ringkas|format|lebih\s+suka|prefer)/i.test(fakta)) kategori = 'preferensi';
  return { kategori, isi: fakta, sementara };
}

/* ── 21.2: MEMORI SESI SEMENTARA (RAM SAJA, PER SESI) ────────────────────
   Fakta yang diminta pengguna "hanya untuk sesi ini": hidup hanya di RAM
   modul ini, terikat id sesi aktif saat disimpan, TIDAK PERNAH ditulis ke
   localStorage/IndexedDB. Berganti sesi menyembunyikan fakta sesi lain
   (tetap di RAM dengan batas global) — kembali ke sesi asal menampilkannya
   lagi; restart aplikasi menghapus semuanya secara alami.
   Bentuk butir sama dengan profil agar nomor gabungan, pencarian relevan,
   dan konfirmasi 21.1 dapat memperlakukannya secara seragam. */
export const MAKS_SEMENTARA = 20;
let cacheSementara = [];

function idSesiAktifKini() {
  try { return sesiAktif()?.id || ''; } catch { return ''; }
}

/* Batas global RAM lintas sesi: fakta sesi lain hanya disembunyikan dari
   daftar sesi aktif (bukan dihapus), tetapi akumulasi antar-sesi dalam satu
   umur aplikasi tetap dibatasi — tertua tak terkunci dibuang lebih dulu. */
const MAKS_SEMENTARA_GLOBAL = 40;
function pangkasGlobalSementara() {
  if (cacheSementara.length <= MAKS_SEMENTARA_GLOBAL) return;
  const urut = cacheSementara.slice().sort((a, b) => (a.dibuat || 0) - (b.dibuat || 0));
  const buang = new Set(urut.filter(x => !x.terkunci).slice(0, cacheSementara.length - MAKS_SEMENTARA_GLOBAL));
  cacheSementara = cacheSementara.filter(x => !buang.has(x));
}

export function tambahFaktaSesiSementara({ kategori = 'preferensi', isi = '', kompartemen = 'ordinary' } = {}) {
  const teks = String(isi || '').replace(/\s+/g, ' ').trim().slice(0, 240);
  if (!teks) return null;
  const k = normalisasiKompartemen(kompartemen);
  const idSesi = idSesiAktifKini();
  const duplikat = cacheSementara.find(x => x.sesiId === idSesi && x.kompartemen === k && x.isi.toLowerCase() === teks.toLowerCase());
  if (duplikat) {
    duplikat.diubah = Date.now();
    return { ...duplikat };
  }
  const kat = KATEGORI_MEMORI.some(c => c.id === kategori) ? kategori : 'lainnya';
  const item = {
    id: idUnik('sess'),
    kategori: kat,
    isi: teks,
    terkunci: false,
    kompartemen: k,
    sementara: true,
    sesiId: idSesi,
    dibuat: Date.now(),
    diubah: Date.now(),
  };
  cacheSementara.push(item);
  const milik = cacheSementara.filter(x => x.sesiId === idSesi && x.kompartemen === k);
  if (milik.length > MAKS_SEMENTARA) {
    const buang = new Set(milik.filter(x => !x.terkunci).slice(0, milik.length - MAKS_SEMENTARA));
    cacheSementara = cacheSementara.filter(x => !buang.has(x));
  }
  pangkasGlobalSementara();
  return { ...item };
}

export function daftarSesiSementara({ kompartemen = 'ordinary' } = {}) {
  const k = normalisasiKompartemen(kompartemen);
  const idSesi = idSesiAktifKini();
  return cacheSementara
    .filter(x => x.sesiId === idSesi && x.kompartemen === k)
    .slice()
    .sort((a, b) => Number(!!b.terkunci) - Number(!!a.terkunci) || (b.diubah || 0) - (a.diubah || 0))
    .map(x => ({ ...x }));
}

/* Daftar bernomor 21.1 atas gabungan persisten + sesi sementara sesi aktif:
   nomor persisten dulu (urutannya persis daftarProfilUser), lalu sementara.
   Setiap entri membawa `nomor` global itu dan bendera `sementara`. */
export function daftarMemoriGabungan({ kompartemen = 'ordinary' } = {}) {
  const persisten = daftarProfilUser({ kompartemen });
  const sementara = daftarSesiSementara({ kompartemen });
  return [
    ...persisten.map((p, i) => ({ ...p, nomor: i + 1, sementara: false })),
    ...sementara.map((x, j) => ({ ...x, nomor: persisten.length + j + 1, sementara: true })),
  ];
}

export function faktaSesiSementaraById(id) {
  const idSesi = idSesiAktifKini();
  const item = cacheSementara.find(x => x.id === id && x.sesiId === idSesi);
  return item ? { ...item } : null;
}

export function ubahFaktaSesiSementara(id, patch = {}, { kompartemen = null } = {}) {
  const idSesi = idSesiAktifKini();
  const item = cacheSementara.find(x => x.id === id && x.sesiId === idSesi
    && (kompartemen === null || normalisasiKompartemen(x.kompartemen) === normalisasiKompartemen(kompartemen)));
  if (!item) return null;
  if (patch.isi !== undefined) item.isi = String(patch.isi).replace(/\s+/g, ' ').trim().slice(0, 240) || item.isi;
  if (patch.kategori !== undefined && KATEGORI_MEMORI.some(c => c.id === patch.kategori)) item.kategori = patch.kategori;
  if (typeof patch.terkunci === 'boolean') item.terkunci = patch.terkunci;
  item.diubah = Date.now();
  return { ...item };
}

export function hapusFaktaSesiSementara(id, { kompartemen = null } = {}) {
  const idSesi = idSesiAktifKini();
  const idx = cacheSementara.findIndex(x => x.id === id && x.sesiId === idSesi
    && (kompartemen === null || normalisasiKompartemen(x.kompartemen) === normalisasiKompartemen(kompartemen)));
  if (idx < 0) return false;
  cacheSementara.splice(idx, 1);
  return true;
}

export function bersihkanMemoriSesiSementara({ kompartemen = 'ordinary' } = {}) {
  const idSesi = idSesiAktifKini();
  const k = normalisasiKompartemen(kompartemen);
  const sebelum = cacheSementara.filter(x => x.sesiId === idSesi && x.kompartemen === k).length;
  cacheSementara = cacheSementara.filter(x => !(x.sesiId === idSesi && x.kompartemen === k));
  return sebelum;
}

export function kosongkanMemoriSesiSementara() {
  cacheSementara = [];
}

/* ── LAPIS 2: MEMORI EPISODIK (LINTAS SESI, TERISOLASI 2-KOMPARTEMEN) ──── */

export function daftarEpisodik(karakterId = '', { kompartemen = 'ordinary', semua = false } = {}) {
  const k = normalisasiKompartemen(kompartemen);
  const arr = muatEpisodik().slice();
  const tersaring = arr.filter(x => {
    if (!semua && normalisasiKompartemen(x.kompartemen) !== k) return false;
    return karakterId ? (!x.karakterId || x.karakterId === karakterId) : true;
  });
  return tersaring
    .sort((a, b) => Number(!!b.terkunci) - Number(!!a.terkunci) || (b.waktu || 0) - (a.waktu || 0))
    .map(x => ({ ...x, kompartemen: normalisasiKompartemen(x.kompartemen), kataKunci: [...(x.kataKunci || [])] }));
}

/* Ringkas sebuah sesi percakapan menjadi 1 entri Memori Episodik padat (100% offline 0 MB). */
export function simpanRingkasanSesi(sesi, karakterId = 'maou-sylvaine', { kompartemen = null } = {}) {
  if (!memoriJangkaPanjangAktif()) return null;
  if (!sesi || !Array.isArray(sesi.pesan) || sesi.pesan.length < 2) return null;
  const pesanUser = sesi.pesan.filter(p => p.peran === 'user').map(p => p.teks.trim()).filter(Boolean);
  if (!pesanUser.length) return null;

  const k = normalisasiKompartemen(kompartemen ?? sesi.kompartemen ?? 'ordinary');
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
  const idx = arr.findIndex(x => x.sesiId === sesi.id && normalisasiKompartemen(x.kompartemen) === k);
  const item = {
    id: idx >= 0 ? arr[idx].id : idUnik('epi'),
    sesiId: sesi.id,
    karakterId: String(karakterId || 'maou-sylvaine'),
    kompartemen: k,
    judul,
    ringkasan,
    kataKunci,
    terkunci: idx >= 0 ? !!arr[idx].terkunci : false,
    waktu: Date.now(),
  };
  if (idx >= 0) arr[idx] = item;
  else arr.unshift(item);
  simpanEpisodik();
  konsolidasiOtomatisBilaPerlu(item.karakterId, { kompartemen: k });
  return { ...item, kataKunci: [...item.kataKunci] };
}

export function tambahEpisodikManual({ judul = '', ringkasan = '', karakterId = 'maou-sylvaine', terkunci = false, kompartemen = 'ordinary' } = {}) {
  if (!memoriJangkaPanjangAktif()) return null;
  const r = String(ringkasan || '').trim().slice(0, 420);
  if (!r) return null;
  const j = String(judul || '').trim().slice(0, 72) || r.slice(0, 48);
  const k = normalisasiKompartemen(kompartemen);
  const arr = muatEpisodik();
  const item = {
    id: idUnik('epi'),
    sesiId: '',
    karakterId: String(karakterId || 'maou-sylvaine'),
    kompartemen: k,
    judul: j,
    ringkasan: r,
    kataKunci: [...new Set(tokenisasi(`${j} ${r}`))].slice(0, 8),
    terkunci: !!terkunci,
    waktu: Date.now(),
  };
  arr.unshift(item);
  simpanEpisodik();
  konsolidasiOtomatisBilaPerlu(item.karakterId, { kompartemen: k });
  simpanTimelineEpisodik({
    id: `mig_t_${item.id}`,
    judul: j,
    ringkasan: r,
    kompartemen: k,
    karakterId: item.karakterId,
  }).catch(() => {});
  return { ...item, kataKunci: [...item.kataKunci] };
}

export function ubahEpisodik(id, patch = {}, { kompartemen = null } = {}) {
  const arr = muatEpisodik();
  const idx = arr.findIndex(x => x.id === id);
  if (idx < 0) return null;
  const lama = arr[idx];
  if (kompartemen !== null && normalisasiKompartemen(lama.kompartemen) !== normalisasiKompartemen(kompartemen)) {
    return null;
  }
  const rBaru = patch.ringkasan !== undefined ? String(patch.ringkasan).trim().slice(0, 420) || lama.ringkasan : lama.ringkasan;
  const jBaru = patch.judul !== undefined ? String(patch.judul).trim().slice(0, 72) || lama.judul : lama.judul;
  arr[idx] = {
    ...lama,
    judul: jBaru,
    ringkasan: rBaru,
    kataKunci: [...new Set(tokenisasi(`${jBaru} ${rBaru}`))].slice(0, 8),
    terkunci: typeof patch.terkunci === 'boolean' ? patch.terkunci : lama.terkunci,
    kompartemen: normalisasiKompartemen(lama.kompartemen),
    waktu: Date.now(),
  };
  simpanEpisodik();
  return { ...arr[idx] };
}

export function hapusEpisodik(id, { kompartemen = null } = {}) {
  const arr = muatEpisodik();
  const idx = arr.findIndex(x => x.id === id);
  if (idx < 0) return false;
  if (kompartemen !== null && normalisasiKompartemen(arr[idx].kompartemen) !== normalisasiKompartemen(kompartemen)) {
    return false;
  }
  arr.splice(idx, 1);
  simpanEpisodik();
  return true;
}

export function cariEpisodikRelevan(kueri = '', karakterId = '', batas = 3, {
  kompartemen = 'ordinary',
  skorMinimum = 14,
  izinkanTerkunciTanpaCocok = false,
} = {}) {
  const q = String(kueri || '').trim();
  const qNorm = normalisasiTeksCari(q);
  const qKata = qNorm.split(' ').filter(w => w.length >= 4);
  const daftar = daftarEpisodik(karakterId, { kompartemen });
  if (!q) return izinkanTerkunciTanpaCocok ? daftar.filter(x => x.terkunci).slice(0, batas) : [];
  const sekarang = Date.now();
  const hasil = [];
  for (const ep of daftar) {
    const korpus = `${ep.judul} ${(ep.kataKunci || []).join(' ')} ${ep.ringkasan}`;
    let skor = Math.max(
      skorCocokTeks(q, { judul: ep.judul, tag: (ep.kataKunci || []).join(' '), isi: ep.ringkasan }),
      qNorm ? skorCocokTeks(qNorm, { judul: normalisasiTeksCari(ep.judul), tag: (ep.kataKunci || []).join(' '), isi: normalisasiTeksCari(ep.ringkasan) }) : 0,
    );
    if (skor === 0 && qKata.length) {
      let cocokFuzzy = 0;
      for (const kw of qKata.slice(0, 5)) {
        if (cocokKataKunciFuzzy(kw, korpus).cocok) cocokFuzzy++;
      }
      if (cocokFuzzy >= 1) skor += cocokFuzzy * (qKata.length === 1 ? 14 : 10);
    }
    const relevan = skor >= skorMinimum;
    if (relevan || (izinkanTerkunciTanpaCocok && ep.terkunci)) {
      /* Peluruhan waktu (temporal decay): memori baru tetap lebih tajam */
      const umurHari = Math.max(0, (sekarang - Number(ep.waktu || sekarang)) / 86400000);
      const bobotBaru = Math.max(0.55, 1 - umurHari / 120);
      const skorAkhir = Math.round(skor * (0.7 + 0.3 * bobotBaru)) + (ep.terkunci && relevan ? 18 : 0);
      hasil.push({ ...ep, skor: skorAkhir });
    }
  }
  hasil.sort((a, b) => b.skor - a.skor || b.waktu - a.waktu);
  return hasil.slice(0, batas);
}

/* Deteksi & tandai fakta Profil User yang kemungkinan berubah/kontradiktif (#6) */
export function deteksiDanTandaiKonflikProfil(isiBaru = '', { kompartemen = 'ordinary' } = {}) {
  const s = String(isiBaru || '').trim().toLowerCase();
  if (!s) return [];
  const k = normalisasiKompartemen(kompartemen);
  const polaPrefiks = /^(?:sekarang\s+)?(suka|tidak suka|benci|alergi|tinggal di|kerja di|bekerja sebagai|nama|panggil|lebih suka|sedang fokus|target)\s+(.+)$/i;
  const mBaru = s.match(polaPrefiks);
  if (!mBaru) return [];
  const kunciTopik = mBaru[1].replace(/^tidak\s+/, '');
  const diganti = [];
  const arr = muatProfil();
  for (const item of arr) {
    if (normalisasiKompartemen(item.kompartemen) !== k || item.terkunci || item.aktif === false) continue;
    const lama = String(item.isi || '').trim().toLowerCase();
    if (lama === s) continue;
    const mLama = lama.match(polaPrefiks);
    if (mLama && mLama[1].replace(/^tidak\s+/, '') === kunciTopik) {
      item.aktif = false;
      item.digantikanPada = Date.now();
      diganti.push(item.id);
    }
  }
  if (diganti.length) simpanProfil();
  return diganti;
}

/* Konsolidasi memori episodik ("sleep consolidation"): gabungkan duplikat judul/kata kunci (#6) */
/* 21.4 — Konsolidasi episodik: gabungkan entri berjudul sama persis dalam
   satu kompartemen (+karakter). `kering: true` hanya menghitung rencana
   ({rencana: [{judul, jumlah}]}) tanpa menulis apa pun — dipakai pratinjau
   konfirmasi chat. Entri terkunci dan lintas kompartemen/karakter tidak
   pernah disentuh; teks ringkasan digabung, bukan dibuang. */
export function konsolidasiMemoriEpisodik(karakterId = '', { kompartemen = 'ordinary', kering = false } = {}) {
  const k = normalisasiKompartemen(kompartemen);
  const dalamLingkup = ep => normalisasiKompartemen(ep.kompartemen) === k && (!karakterId || ep.karakterId === karakterId);
  const arr = muatEpisodik().map(ep => (dalamLingkup(ep) ? { ...ep } : ep));
  const dilihat = new Map();
  const kelompok = new Map();
  let digabung = 0;
  const sisa = [];
  for (const ep of arr) {
    if (!dalamLingkup(ep)) {
      sisa.push(ep);
      continue;
    }
    const kunci = String(ep.judul || '').toLowerCase().replace(/[^a-z0-9\u3040-\u9fff]+/g, ' ').trim();
    if (!kunci || ep.terkunci) {
      sisa.push(ep);
      continue;
    }
    if (dilihat.has(kunci)) {
      const target = dilihat.get(kunci);
      if (ep.ringkasan && !target.ringkasan.includes(ep.ringkasan.slice(0, 40))) {
        target.ringkasan = `${target.ringkasan} | ${ep.ringkasan}`.slice(0, 420);
      }
      target.waktu = Math.max(target.waktu || 0, ep.waktu || 0);
      const g = kelompok.get(kunci);
      if (g) g.jumlah++;
      digabung++;
    } else {
      dilihat.set(kunci, ep);
      kelompok.set(kunci, { judul: ep.judul, jumlah: 1 });
      sisa.push(ep);
    }
  }
  if (!kering && digabung > 0) {
    cacheEpisodik = sisa;
    simpanEpisodik();
  }
  return {
    digabung,
    tersisa: sisa.length,
    rencana: [...kelompok.values()].filter(g => g.jumlah > 1),
  };
}

/* 21.4 — Pemicu otomatis: begitu jumlah entri episodik satu kompartemen
   mencapai ambang, duplikat berjudul sama langsung digabung di jalur tulis
   (simpan ringkasan sesi / tambah manual). Di bawah ambang tidak ada
   pekerjaan — perilaku lama utuh. Mengembalikan null bila tak berubah. */
export const AMBANG_KONSOLIDASI_EPISODIK = 48;
export function konsolidasiOtomatisBilaPerlu(karakterId = '', { kompartemen = 'ordinary' } = {}) {
  const k = normalisasiKompartemen(kompartemen);
  if (daftarEpisodik(karakterId, { kompartemen: k }).length < AMBANG_KONSOLIDASI_EPISODIK) return null;
  const hasil = konsolidasiMemoriEpisodik(karakterId, { kompartemen: k });
  return hasil.digabung > 0 ? hasil : null;
}

/* Ambil fakta Profil User relevan (yang dikunci selalu diprioritaskan + fuzzy recall per kompartemen). */
export function cariProfilRelevan(kueri = '', batas = 8, { kompartemen = 'ordinary' } = {}) {
  /* 21.2: fakta sesi sementara sesi aktif ikut dinilai relevan (ditandai
     `sementara`) agar dapat dipakai konteks — tanpa pernah tersimpan. */
  const semua = [...daftarProfilUser({ kompartemen }), ...daftarSesiSementara({ kompartemen })];
  if (!kueri || semua.length <= batas) return semua.slice(0, batas);
  const qNorm = normalisasiTeksCari(kueri);
  const qKata = qNorm.split(' ').filter(w => w.length >= 4);
  const terkunci = semua.filter(x => x.terkunci);
  /* 21.3: fakta yang sedang berada di konteks kerja sesi (baru saja
     dibahas) mendapat bobot tambahan agar ikut terpilih untuk kueri
     elips. Tanpa rujukan tercatat, himpunan ini kosong → perilaku lama. */
  const idKerja = idFaktaKonteksKerja({ kompartemen });
  const lain = semua.filter(x => !x.terkunci).map(x => {
    let skor = Math.max(
      skorCocokTeks(kueri, { judul: x.isi, tag: x.kategori }),
      qNorm ? skorCocokTeks(qNorm, { judul: normalisasiTeksCari(x.isi), tag: x.kategori }) : 0,
    );
    if (skor === 0 && qKata.length) {
      for (const kw of qKata.slice(0, 5)) {
        if (cocokKataKunciFuzzy(kw, `${x.isi} ${x.kategori}`).cocok) skor += 8;
      }
    }
    const diKonteksKerja = idKerja.has(x.id);
    return { ...x, skor: skor + (diKonteksKerja ? 25 : 0), ...(diKonteksKerja ? { dariKonteksKerja: true } : {}) };
  }).sort((a, b) => b.skor - a.skor || b.diubah - a.diubah);
  return [...terkunci, ...lain].slice(0, batas);
}

/* ── FASE 6.8: EKSTRAKSI MEMORI OTOMATIS 1-KETUK (AUTO-MEMORY) ───────────
   Memindai sesi percakapan secara lokal (100% offline & instan) untuk
   mengusulkan kandidat fakta Profil User + Ringkasan Episodik.
   Pengguna selalu meninjau, mengedit, dan menyetujui sebelum disimpan. */

const POLA_FAKTA_AUTO = [
  /* Identitas */
  { kategori: 'identitas', re: /(?:nama\s+(?:ku|aku|saya)|panggil\s+(?:aku|saya)|call\s+me|my\s+name\s+is)\s+(?:adalah\s+|itu\s+)?([a-zA-Z0-9\u3040-\u30ff\u4e00-\u9faf' -]{2,36})/i, fmt: m => `Nama / panggilan pengguna: ${m[1].trim()}` },
  { kategori: 'identitas', re: /(?:aku|saya|gue|gw)\s+(?:tinggal|berasal|domisili)\s+(?:di|dari)\s+([^.!?\n,;]{2,60})/i, fmt: m => `Domisili: ${m[1].trim()}` },
  { kategori: 'identitas', re: /(?:i\s+live\s+in|i'm\s+from|i\s+am\s+from)\s+([^.!?\n,;]{2,60})/i, fmt: m => `Domisili: ${m[1].trim()}` },
  { kategori: 'identitas', re: /(?:aku|saya)\s+(?:kerja|bekerja|kuliah|sekolah|berprofesi)\s+(?:sebagai|di|jurusan)\s+([^.!?\n;]{3,80})/i, fmt: m => `Pekerjaan/studi: ${m[1].trim()}` },
  { kategori: 'identitas', re: /(?:i\s+work\s+as|i'm\s+a|i\s+am\s+a)\s+([^.!?\n;]{3,70})/i, fmt: m => `Profesi: ${m[1].trim()}` },
  /* Minat & Hobi */
  { kategori: 'minat', re: /(?:hobi\s*(?:ku|aku|saya)\s+(?:itu\s+|adalah\s+)?|aku\s+(?:suka|gemar|senang|hobi)\s+(?:banget\s+)?)([^.!?\n;]{3,90})/i, fmt: m => `Menyukai / hobi: ${m[1].trim()}` },
  { kategori: 'minat', re: /(?:aku|saya)\s+(?:lagi|sedang)\s+belajar\s+([^.!?\n;]{3,90})/i, fmt: m => `Sedang belajar: ${m[1].trim()}` },
  { kategori: 'minat', re: /(?:my\s+hobby\s+is|i\s+(?:really\s+)?(?:like|love|enjoy))\s+([^.!?\n;]{3,90})/i, fmt: m => `Minat: ${m[1].trim()}` },
  /* Tujuan */
  { kategori: 'tujuan', re: /(?:target\s*(?:ku|aku|saya)|tujuan\s*(?:ku|aku|saya)|rencana\s*(?:ku|aku|saya))\s+(?:adalah\s+|itu\s+|mau\s+|ingin\s+)?([^.!?\n;]{4,110})/i, fmt: m => `Target: ${m[1].trim()}` },
  { kategori: 'tujuan', re: /(?:aku|saya)\s+(?:ingin|mau|berencana)\s+(?:bikin|buat|membangun|menyelesaikan|mencapai|lulus|rilis)\s+([^.!?\n;]{4,110})/i, fmt: m => `Rencana: ${m[0].trim()}` },
  { kategori: 'tujuan', re: /(?:my\s+goal\s+is\s+(?:to\s+)?|i\s+want\s+to\s+(?:build|finish|learn|achieve))\s+([^.!?\n;]{4,110})/i, fmt: m => `Goal: ${m[1].trim()}` },
  /* Preferensi */
  { kategori: 'preferensi', re: /(?:aku|saya)\s+lebih\s+suka\s+([^.!?\n;]{3,100})/i, fmt: m => `Preferensi: lebih suka ${m[1].trim()}` },
  { kategori: 'preferensi', re: /(?:tolong\s+selalu|jangan\s+terlalu|aku\s+(?:nggak|gak|tidak)\s+suka)\s+([^.!?\n;]{3,100})/i, fmt: m => `Preferensi komunikasi: ${m[0].trim()}` },
  { kategori: 'preferensi', re: /(?:i\s+prefer|please\s+always)\s+([^.!?\n;]{3,100})/i, fmt: m => `Preferensi: ${m[1].trim()}` },
];

export function ekstrakKandidatMemoriDariSesi(sesi, { karakterId = '', kompartemen = null } = {}) {
  if (!sesi || !Array.isArray(sesi.pesan) || !sesi.pesan.length) {
    return { fakta: [], episodik: null };
  }
  const kid = String(karakterId || sesi.karakterId || 'maou-sylvaine');
  const k = normalisasiKompartemen(kompartemen ?? sesi.kompartemen ?? 'ordinary');
  const profilLama = daftarProfilUser({ kompartemen: k }).map(p => p.isi.toLowerCase());
  const dilihat = new Set();
  const fakta = [];

  const pesanUser = sesi.pesan.filter(p => p.peran === 'user' && String(p.teks || '').trim());

  for (const msg of pesanUser) {
    const kalimat = String(msg.teks).split(/(?<=[.!?\n])\s+/);
    for (const kKal of kalimat) {
      const s = kKal.trim();
      if (s.length < 6) continue;
      for (const aturan of POLA_FAKTA_AUTO) {
        const m = s.match(aturan.re);
        if (!m) continue;
        const isi = aturan.fmt(m).replace(/\s+/g, ' ').replace(/[.,;:]+$/, '').trim().slice(0, 220);
        if (isi.length < 8) continue;
        /* Penyaring Anti-Noise Fase 4: tolak keadaan fana, hipotesis, & potensi secret/API key */
        if (adalahKandidatNoiseMemori(s) || adalahKandidatNoiseMemori(isi)) continue;
        const kunci = isi.toLowerCase();
        if (dilihat.has(kunci)) continue;
        dilihat.add(kunci);
        const sudahAda = profilLama.some(lama => lama === kunci || lama.includes(kunci) || kunci.includes(lama));
        fakta.push({
          id: idUnik('cand'),
          kategori: aturan.kategori,
          isi,
          sudahAda,
          dipilih: !sudahAda,
        });
        if (fakta.length >= 10) break;
      }
      if (fakta.length >= 10) break;
    }
    if (fakta.length >= 10) break;
  }

  /* Susun kandidat Ringkasan Episodik dari sesi */
  let episodik = null;
  if (pesanUser.length >= 1) {
    const judul = String(sesi.judul || pesanUser[0].teks).replace(/\s+/g, ' ').trim().slice(0, 72);
    const cuplikanUser = pesanUser
      .slice(-5)
      .map(p => p.teks.replace(/\s+/g, ' ').trim().slice(0, 85))
      .filter(Boolean);
    const ringkasan = `Obrolan "${judul}": ${cuplikanUser.join(' · ')}`.slice(0, 420);
    episodik = {
      sesiId: sesi.id,
      karakterId: kid,
      kompartemen: k,
      judul,
      ringkasan,
      dipilih: pesanUser.length >= 2,
    };
  }

  return { fakta, episodik };
}

export function terapkanKandidatMemori({ fakta = [], episodik = null, karakterId = 'maou-sylvaine', sesiId = '', kompartemen = 'ordinary' } = {}) {
  if (!memoriJangkaPanjangAktif()) {
    return { tersimpanProfil: 0, tersimpanEpisodik: 0, dinonaktifkan: true };
  }
  const k = normalisasiKompartemen(kompartemen);
  let tersimpanProfil = 0;
  let tersimpanEpisodik = 0;

  if (Array.isArray(fakta)) {
    for (const item of fakta) {
      if (!item || item.dipilih === false) continue;
      const res = tambahFaktaUser({
        kategori: item.kategori || 'preferensi',
        isi: item.isi || '',
        terkunci: !!item.terkunci,
        kompartemen: k,
      });
      if (res) tersimpanProfil++;
    }
  }

  if (episodik && episodik.dipilih !== false && String(episodik.ringkasan || '').trim()) {
    const j = String(episodik.judul || '').trim().slice(0, 72);
    const r = String(episodik.ringkasan || '').trim().slice(0, 420);
    const kid = String(episodik.karakterId || karakterId || 'maou-sylvaine');
    const sid = String(episodik.sesiId || sesiId || '');
    if (sid) {
      const arr = muatEpisodik();
      const idx = arr.findIndex(x => x.sesiId === sid && normalisasiKompartemen(x.kompartemen) === k);
      const item = {
        id: idx >= 0 ? arr[idx].id : idUnik('epi'),
        sesiId: sid,
        karakterId: kid,
        kompartemen: k,
        judul: j || r.slice(0, 48),
        ringkasan: r,
        kataKunci: [...new Set(tokenisasi(`${j} ${r}`))].slice(0, 8),
        terkunci: idx >= 0 ? !!arr[idx].terkunci : false,
        waktu: Date.now(),
      };
      if (idx >= 0) arr[idx] = item;
      else arr.unshift(item);
      simpanEpisodik();
      tersimpanEpisodik = 1;
    } else {
      const res = tambahEpisodikManual({ judul: j, ringkasan: r, karakterId: kid, kompartemen: k });
      if (res) tersimpanEpisodik = 1;
    }
  }

  return { tersimpanProfil, tersimpanEpisodik };
}

