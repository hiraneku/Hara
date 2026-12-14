/**
 * Asisten Hara Fase 7.3 — Ruang Obrolan Multi-Karakter (2–3 Karakter Sekaligus)
 *
 * Memungkinkan 2–3 karakter dari Character Studio Pro berdiskusi bersama pengguna
 * dalam satu sesi chat (cocok untuk brainstorming lintas sudut pandang & roleplay).
 * Mendukung penyebutan `@NamaKarakter`, giliran bicara alami, & identitas persona terpisah.
 */

const KUNCI_MULTI = 'hara.v7.asisten.multiKarakter';
export const MIN_PESERTA_MULTI = 2;
export const MAKS_PESERTA_MULTI = 3;

function bacaState() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KUNCI_MULTI) : null;
    const p = raw ? JSON.parse(raw) : null;
    if (p && typeof p === 'object') {
      return {
        aktif: !!p.aktif,
        peserta: Array.isArray(p.peserta) ? p.peserta.map(String).filter(Boolean).slice(0, MAKS_PESERTA_MULTI) : [],
        maksGiliran: p.maksGiliran === 1 || p.maksGiliran === 2 ? p.maksGiliran : 2,
      };
    }
  } catch {}
  return { aktif: false, peserta: [], maksGiliran: 2 };
}

function tulisState(st) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KUNCI_MULTI, JSON.stringify(st));
  } catch {}
}

export function ambilStateMultiKarakter(daftarKarakter = []) {
  const st = bacaState();
  const validIds = new Set((daftarKarakter || []).map(k => k.id));
  let peserta = validIds.size ? st.peserta.filter(id => validIds.has(id)) : [...st.peserta];
  if (peserta.length < MIN_PESERTA_MULTI && daftarKarakter.length >= MIN_PESERTA_MULTI) {
    for (const k of daftarKarakter) {
      if (!peserta.includes(k.id)) peserta.push(k.id);
      if (peserta.length >= MIN_PESERTA_MULTI) break;
    }
  }
  return {
    aktif: st.aktif && peserta.length >= MIN_PESERTA_MULTI,
    peserta: peserta.slice(0, MAKS_PESERTA_MULTI),
    maksGiliran: st.maksGiliran,
  };
}

export function simpanStateMultiKarakter(patch = {}, daftarKarakter = []) {
  const lama = ambilStateMultiKarakter(daftarKarakter);
  const validIds = new Set((daftarKarakter || []).map(k => k.id));
  let peserta = Array.isArray(patch.peserta)
    ? [...new Set(patch.peserta.map(String).filter(id => !validIds.size || validIds.has(id)))].slice(0, MAKS_PESERTA_MULTI)
    : lama.peserta;
  const aktif = typeof patch.aktif === 'boolean' ? (patch.aktif && peserta.length >= MIN_PESERTA_MULTI) : lama.aktif;
  const maksGiliran = patch.maksGiliran === 1 || patch.maksGiliran === 2 ? patch.maksGiliran : lama.maksGiliran;
  const baru = { aktif, peserta, maksGiliran };
  tulisState(baru);
  return baru;
}

/**
 * Tentukan urutan karakter yang merespons pesan pengguna:
 * - Jika pengguna menyebut `@Nama` (atau `Nama, ...`), karakter itu diprioritaskan.
 * - Jika tidak menyebut khusus, pilih hingga `maksGiliran` (default 2) karakter secara bergilir
 *   agar percakapan terasa hidup dan seimbang.
 */
export function pilihPembicaraBerikutnya(teksUser = '', pesertaKarakter = [], riwayat = [], maksGiliran = 2) {
  const daftar = (pesertaKarakter || []).filter(Boolean).slice(0, MAKS_PESERTA_MULTI);
  if (!daftar.length) return [];
  const teks = String(teksUser || '').trim().toLowerCase();

  // Deteksi penyebutan @Nama atau nama di awal kalimat
  const disebut = [];
  for (const k of daftar) {
    const nama = String(k.nama || '').trim().toLowerCase();
    if (!nama) continue;
    if (teks.includes(`@${nama}`) || new RegExp(`(?:^|[\\s,.:;!?])${nama.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[\\s,.:;!?])`, 'i').test(teks)) {
      disebut.push(k);
    }
  }
  if (disebut.length) return disebut.slice(0, Math.min(MAKS_PESERTA_MULTI, Math.max(1, maksGiliran)));

  // Cari karakter terakhir yang berbicara agar giliran berikutnya dimulai dari karakter lain
  const pesanAi = (riwayat || []).filter(m => m && m.peran === 'asisten' && m.karakterId);
  const terakhirId = pesanAi.length ? pesanAi[pesanAi.length - 1].karakterId : '';
  const idxTerakhir = daftar.findIndex(k => k.id === terakhirId);
  const urutan = [];
  for (let i = 1; i <= daftar.length; i++) {
    urutan.push(daftar[(Math.max(0, idxTerakhir) + i) % daftar.length]);
  }
  const jml = Math.min(daftar.length, Math.max(1, Math.min(2, maksGiliran)));
  return urutan.slice(0, jml);
}

/**
 * Susun konteks ringkas grup agar tiap karakter menjaga perannya & merespons rekan karakter.
 */
export function susunKonteksGrup(karakterAktif, pesertaKarakter = [], balasanSesiIni = []) {
  const rekan = (pesertaKarakter || [])
    .filter(k => k && k.id !== karakterAktif?.id)
    .map(k => `${k.nama}${k.peran ? ` (${k.peran})` : ''}`);
  const baris = [
    `[Ruang Multi-Karakter] Kamu adalah ${karakterAktif?.nama || 'Hara'}. Rekan bicara di ruangan ini: ${rekan.join(', ') || '-'}.`,
    'Berikan sudut pandang khas kepribadianmu sendiri secara ringkas (1–3 kalimat alami), jangan mengulang persis kata rekanmu.',
  ];
  if (balasanSesiIni.length) {
    baris.push('Barusan rekanmu berkata:');
    for (const b of balasanSesiIni) {
      baris.push(`- ${b.nama}: ${String(b.teks || '').slice(0, 220)}`);
    }
  }
  return baris.join('\n');
}

/**
 * Eksekusi giliran multi-karakter secara berurutan (murni & mudah diuji).
 */
export async function eksekusiBalasanMultiKarakter(teksUser, {
  pesertaKarakter = [],
  riwayat = [],
  maksGiliran = 2,
  jawabSatuKarakter,
} = {}) {
  const pembicara = pilihPembicaraBerikutnya(teksUser, pesertaKarakter, riwayat, maksGiliran);
  const hasil = [];
  for (const k of pembicara) {
    const konteksGrup = susunKonteksGrup(k, pesertaKarakter, hasil);
    const teks = await jawabSatuKarakter(k, konteksGrup, hasil);
    hasil.push({
      karakterId: k.id,
      nama: k.nama,
      warnaAksen: k.warnaAksen || '',
      teks: String(teks || '').trim(),
    });
  }
  return hasil;
}
