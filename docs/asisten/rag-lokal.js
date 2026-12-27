/* RAG Lokal & Living Context untuk Asisten Karakter Hara (100% offline, 0 MB).
   - Membaca Catatan (menghormati privasi: catatan terkunci & di sampah TIDAK PERNAH ikut),
     Kalender (`state.acaraKalender`), Tugas (`todo`), Pustaka Musik, dan Mood Beranda.
   - Menggunakan tokenisasi multilingual (ID/EN/JA) + pembobotan TF + bonus judul/tag/frasa. */

import { state } from '../core/store.js?v=20261216024527';
import { terlihat } from '../notes/kunci.js?v=20261216024527';
import { plainText } from '../notes/note-model.js?v=20261216024527';
import {
  kejadianAcaraPadaTanggal, labelWaktuAcara,
} from '../notes/kalender-acara-murni.js?v=20261216024527';
import { saringPanggilanUser } from './owner-bond.js?v=20261216024527';
import { KELOMPOK_SINONIM, KAMUS_SLANG_TOPIK, normalisasiKata } from './kamus-topik.js?v=20261216024527';
import { tokenJepang, cocokAliasJepang, hitungAliasJepang, aliasJepangDikenal } from './jepang-topik.js?v=20261216024527';

export function isoDariDate(d = new Date()) {
  const th = d.getFullYear();
  const bl = String(d.getMonth() + 1).padStart(2, '0');
  const tg = String(d.getDate()).padStart(2, '0');
  return `${th}-${bl}-${tg}`;
}

export function zonaLokal() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}
import { tenggatBlok } from '../notes/pengingat.js?v=20261216024527';
import * as M from '../musik/mesin.js?v=20261216024527';
import * as S from '../musik/simpan.js?v=20261216024527';
import * as D from '../musik/daftar.js?v=20261216024527';

const STOPWORDS = new Set([
  /* Indonesia */
  'yang', 'dan', 'di', 'ke', 'dari', 'pada', 'untuk', 'dengan', 'ini', 'itu',
  'ada', 'atau', 'juga', 'sudah', 'akan', 'bisa', 'dapat', 'dalam', 'adalah',
  'saya', 'aku', 'kamu', 'kita', 'mereka', 'apa', 'siapa', 'mana', 'kapan',
  'bagaimana', 'kenapa', 'mengapa', 'berapa', 'tolong', 'coba', 'cari', 'carikan',
  'lihat', 'tampilkan', 'buka', 'tentang', 'soal', 'ya', 'tidak', 'nggak', 'gak',
  'dong', 'deh', 'nih', 'sih', 'nya', 'ku', 'mu', 'punya', 'mau', 'lagi',
  /* Inggris */
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'what', 'where', 'when',
  'who', 'how', 'why', 'can', 'you', 'please', 'find', 'search', 'show', 'open',
  'about', 'my', 'your', 'are', 'was', 'were', 'have', 'has', 'had', 'not',
]);

const BATAS_ALIAS_RAG = 24;

function memuatIstilah(teks, istilah) {
  const jepang = cocokAliasJepang(teks, istilah);
  return jepang === null ? String(teks).includes(istilah) : jepang;
}

function frekuensiIstilah(teks, istilah) {
  const jepang = hitungAliasJepang(teks, istilah);
  return jepang === null ? String(teks).split(istilah).length - 1 : jepang;
}

/* Pecah teks jadi token normalisasi; mendukung Latin dan karakter Jepang (CJK/Kana). */
export function tokenisasi(teks) {
  const s = normalisasiKata(teks);
  const hasil = [];
  const latin = s.match(/[a-z0-9\u00c0-\u024f]+/g) || [];
  for (const w of latin) {
    if (w.length < 2 || STOPWORDS.has(w)) continue;
    hasil.push(w);
  }
  const cjk = s.match(/[\u3040-\u30ff\u3400-\u9fff]{2,}/g) || [];
  for (const w of cjk) {
    hasil.push(w);
    if (w.length >= 3) {
      for (let i = 0; i <= w.length - 2 && i < 12; i++) {
        const kandidat = w.slice(i, i + 2);
        if (!aliasJepangDikenal(kandidat) || cocokAliasJepang(w, kandidat)) hasil.push(kandidat);
      }
    }
  }
  // Alias Jepang dibatasi oleh modul yang sama dengan indeks topik. Batas
  // jumlah menjaga kueri panjang tetap kecil tanpa fuzzy bebas pada dokumen.
  for (const w of tokenJepang(s).slice(0, BATAS_ALIAS_RAG)) {
    if (!hasil.includes(w)) hasil.push(w);
  }
  return hasil;
}

export function teksCatatan(n) {
  if (!n) return '';
  try {
    const polos = plainText(n);
    if (polos) return polos;
  } catch { /* fallback */ }
  return String(n.body || n.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function catatanTerlihat(n) {
  if (!n || n.deletedAt || n.locked) return false;
  try {
    return !!terlihat(n);
  } catch {
    return false;
  }
}

/* Skor kecocokan kueri terhadap judul + tag + isi (BM25-ringan + bonus frasa). */
export function skorCocokTeks(kueri, { judul = '', tag = '', isi = '' }) {
  const q = normalisasiKata(kueri);
  if (!q) return 0;
  const tokQ = aliasJepangDikenal(q) ? [q] : tokenisasi(q);
  const j = normalisasiKata(judul);
  const tg = normalisasiKata(tag);
  const b = normalisasiKata(isi);
  if (!tokQ.length) {
    if (memuatIstilah(j, q)) return 40;
    if (memuatIstilah(tg, q)) return 25;
    if (memuatIstilah(b, q)) return 15;
    return 0;
  }

  let skor = 0;
  let cocokUnik = 0;
  const qJepang = aliasJepangDikenal(q);
  const cocokKueri = teks => qJepang ? cocokAliasJepang(teks, q) : teks.includes(q);
  if (q.length >= 3) {
    if (j === q) skor += 80;
    else if (cocokKueri(j)) skor += 42;
    if (cocokKueri(tg)) skor += 24;
    if (cocokKueri(b)) skor += 20;
  }

  const dilihat = new Set();
  for (const t of tokQ) {
    if (dilihat.has(t)) continue;
    dilihat.add(t);
    let kena = false;
    if (memuatIstilah(j, t)) { skor += 22; kena = true; }
    if (memuatIstilah(tg, t)) { skor += 14; kena = true; }
    if (memuatIstilah(b, t)) {
      const frekuensi = Math.min(4, Math.max(1, frekuensiIstilah(b, t)));
      skor += 6 + frekuensi * 2.5;
      kena = true;
    }
    if (kena) cocokUnik++;
  }

  if (cocokUnik === 0) return 0;
  const cakupan = cocokUnik / dilihat.size;
  return Math.round(skor * (0.65 + 0.55 * cakupan));
}

/* Data klaster sinonim RAG kini dibagi dengan kamus topik, tetapi lingkupnya
   tetap terpisah agar perluasan RAG tidak mengubah semantik filter/entitas. */
const KLASTER_SINONIM = KELOMPOK_SINONIM;

export function ekspansiKueriSinonim(kueri = '') {
  const q = normalisasiKata(kueri);
  const dasar = new Set(aliasJepangDikenal(q) ? [q] : tokenisasi(q));
  // Slang topik yang eksplisit juga berguna untuk scoring RAG; fuzzy bebas
  // tetap tidak diterapkan pada seluruh teks dokumen.
  for (const [asal, target] of Object.entries(KAMUS_SLANG_TOPIK)) {
    if (dasar.has(asal)) dasar.add(target);
  }
  const tambah = new Set(dasar);
  for (const klaster of KLASTER_SINONIM) {
    if (klaster.some(k => dasar.has(k))) {
      for (const s of klaster) tambah.add(s);
    }
  }
  return [...tambah].slice(0, 28);
}

/* Skor hibrida (eksak + sinonim + semantic chunking heading/paragraf) (#4) */
export function skorCocokHibrida(kueri, doc = {}) {
  const skorDasar = skorCocokTeks(kueri, doc);
  const ekspansi = ekspansiKueriSinonim(kueri);
  const teks = normalisasiKata(`${doc.judul || ''} ${doc.tag || ''} ${doc.isi || ''}`);
  let bonusSinonim = 0;
  for (const term of ekspansi) {
    if (memuatIstilah(teks, term)) bonusSinonim += 7;
  }
  return skorDasar + Math.min(35, bonusSinonim);
}

/* Pecah catatan menjadi potongan paragraf/heading dan ambil potongan paling relevan (#4) */
export function cariChunkRelevan(isi = '', kueri = '', maksChunk = 2) {
  const blok = String(isi || '').split(/\n{2,}|(?=\n#{1,3}\s+)/).map(b => b.trim()).filter(b => b.length >= 12);
  if (blok.length <= maksChunk) return blok;
  const nilai = blok.map((teks, i) => ({
    i,
    teks,
    skor: skorCocokHibrida(kueri, { isi: teks }),
  }));
  nilai.sort((a, b) => b.skor - a.skor || a.i - b.i);
  return nilai.slice(0, maksChunk).map(x => x.teks);
}

/* Ambil cuplikan relevan di sekitar kecocokan pertama. */
export function cuplikanRelevan(isi, kueri, maksPanjang = 160) {
  const bersih = String(isi || '').replace(/\s+/g, ' ').trim();
  if (!bersih) return '';
  if (bersih.length <= maksPanjang) return bersih;
  const rendah = bersih.toLowerCase();
  const toks = tokenisasi(kueri);
  let idx = -1;
  for (const t of toks) {
    const p = rendah.indexOf(t);
    if (p >= 0 && (idx < 0 || p < idx)) idx = p;
  }
  if (idx < 0) return bersih.slice(0, maksPanjang).trim() + '…';
  const awal = Math.max(0, idx - 45);
  const akhir = Math.min(bersih.length, awal + maksPanjang);
  const potong = bersih.slice(awal, akhir).trim();
  return `${awal > 0 ? '…' : ''}${potong}${akhir < bersih.length ? '…' : ''}`;
}

/* Ringkasan ekstraktif lokal (0 MB) yang memilih kalimat paling padat informasi. */
export function ringkasTeksCatatan(note, maksKalimat = 3) {
  const isi = teksCatatan(note);
  if (!isi) return '';
  const semuaBaris = isi
    .split(/(?<=[.!?。\n])\s+|\n+/)
    .map(x => x.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter(Boolean);
  const kalimatPanjang = semuaBaris.filter(x => x.length >= 8);
  const kalimat = kalimatPanjang.length ? kalimatPanjang : semuaBaris;

  if (kalimat.length <= maksKalimat) return kalimat.join(' · ');

  const frek = new Map();
  for (const t of tokenisasi(`${note?.title || ''} ${isi}`)) {
    frek.set(t, (frek.get(t) || 0) + 1);
  }

  const nilai = kalimat.map((k, idx) => {
    const tok = tokenisasi(k);
    const total = tok.reduce((acc, w) => acc + Math.min(5, frek.get(w) || 1), 0);
    const bonusAwal = idx === 0 ? 1.28 : (idx === 1 ? 1.1 : 1);
    const norm = tok.length ? total / Math.sqrt(tok.length) : 0;
    return { idx, teks: k, skor: norm * bonusAwal };
  });

  return nilai
    .sort((a, b) => b.skor - a.skor)
    .slice(0, maksKalimat)
    .sort((a, b) => a.idx - b.idx)
    .map(x => x.teks)
    .join(' ');
}

/* Kumpulkan semua tugas (`todo`) dari catatan yang terlihat (bukan terkunci/sampah). */
export function daftarTugasTerbuka({ termasukSelesai = false } = {}) {
  const hasil = [];
  for (const n of (state.notes || [])) {
    if (!catatanTerlihat(n) || n.archived) continue;
    for (const b of (n.blocks || [])) {
      if (b.type !== 'todo') continue;
      const selesai = !!b.meta?.checked;
      if (selesai && !termasukSelesai) continue;
      const teks = String(b.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!teks) continue;
      let tenggat = null;
      try { tenggat = tenggatBlok(b); } catch { tenggat = null; }
      hasil.push({
        noteId: n.id,
        noteJudul: n.title || 'Tanpa judul',
        blockId: b.id,
        teks,
        selesai,
        tenggat,
      });
    }
  }
  return hasil;
}

/* Kumpulkan agenda kalender pada satu tanggal ISO (YYYY-MM-DD). */
export function agendaPadaTanggal(isoTanggal) {
  const acara = Array.isArray(state.acaraKalender) ? state.acaraKalender : [];
  const hasil = [];
  for (const a of acara) {
    try {
      const daftarKj = kejadianAcaraPadaTanggal(a, isoTanggal);
      if (!Array.isArray(daftarKj) || !daftarKj.length) continue;
      const kj = daftarKj[0];
      hasil.push({
        id: a.id,
        judul: a.judul || 'Tanpa judul',
        waktuLabel: labelWaktuAcara(a),
        sepanjangHari: !!a.sepanjangHari,
        mulai: kj.mulai || a.mulai || 0,
        kategori: a.kategori || 'personal',
        lokasi: a.lokasi || '',
      });
    } catch { /* abaikan acara tak valid */ }
  }
  return hasil.sort((x, y) => {
    if (x.sepanjangHari !== y.sepanjangHari) return x.sepanjangHari ? -1 : 1;
    return (x.mulai || 0) - (y.mulai || 0);
  });
}

/* Cari lintas seluruh ekosistem lokal Hara: Catatan, Agenda, Tugas, & Musik. */
export function cariVaultLokal(kueri, {
  batasCatatan = 4, batasAgenda = 4, batasTugas = 5, batasLagu = 4,
} = {}) {
  const q = String(kueri || '').trim();
  if (!q) return { catatan: [], agenda: [], tugas: [], lagu: [], playlist: [] };

  const catatan = [];
  for (const n of (state.notes || [])) {
    if (!catatanTerlihat(n)) continue;
    const isi = teksCatatan(n);
    const skor = skorCocokTeks(q, {
      judul: n.title || '',
      tag: (n.tags || []).join(' '),
      isi,
    });
    if (skor > 0) {
      catatan.push({
        id: n.id,
        judul: n.title || 'Tanpa judul',
        tags: n.tags || [],
        archived: !!n.archived,
        pinned: !!n.pinned,
        updatedAt: n.updated || n.created || 0,
        cuplikan: cuplikanRelevan(isi, q, 150),
        skor,
      });
    }
  }
  catatan.sort((a, b) => b.skor - a.skor || b.updatedAt - a.updatedAt);

  const agenda = [];
  for (const a of (state.acaraKalender || [])) {
    const skor = skorCocokTeks(q, {
      judul: a.judul || '',
      tag: `${a.kategori || ''} ${a.lokasi || ''}`,
      isi: a.catatan || '',
    });
    if (skor > 0) {
      agenda.push({
        id: a.id,
        judul: a.judul || 'Tanpa judul',
        tanggal: a.tanggalMulai || (a.mulai ? isoDariDate(new Date(a.mulai)) : ''),
        waktuLabel: labelWaktuAcara(a),
        lokasi: a.lokasi || '',
        skor,
      });
    }
  }
  agenda.sort((a, b) => b.skor - a.skor);

  const tugas = [];
  for (const t of daftarTugasTerbuka({ termasukSelesai: true })) {
    const skor = skorCocokTeks(q, { judul: t.teks, isi: t.noteJudul });
    if (skor > 0) tugas.push({ ...t, skor });
  }
  tugas.sort((a, b) => Number(a.selesai) - Number(b.selesai) || b.skor - a.skor);

  const lagu = [];
  try {
    for (const l of (S.daftarLagu() || [])) {
      const skor = skorCocokTeks(q, {
        judul: l.nama || '',
        tag: `${l.artis || ''} ${l.album || ''}`,
        isi: l.lokasi || '',
      });
      if (skor > 0) lagu.push({ ...l, skor });
    }
    lagu.sort((a, b) => b.skor - a.skor);
  } catch { /* pustaka musik belum siap */ }

  const playlist = [];
  try {
    for (const p of (D.semuaDaftar() || [])) {
      const skor = skorCocokTeks(q, { judul: p.nama || '' });
      if (skor > 0) playlist.push({ ...p, skor });
    }
    playlist.sort((a, b) => b.skor - a.skor);
  } catch { /* abaikan */ }

  return {
    catatan: catatan.slice(0, batasCatatan),
    agenda: agenda.slice(0, batasAgenda),
    tugas: tugas.slice(0, batasTugas),
    lagu: lagu.slice(0, batasLagu),
    playlist: playlist.slice(0, 3),
  };
}

function bacaMoodHariIni(isoHariIni) {
  try {
    if (typeof localStorage === 'undefined') return '';
    if (localStorage.getItem('hara.v1.ritme.enc')) return '';
    const raw = JSON.parse(localStorage.getItem('hara.beranda.bento.mood.v1') || 'null');
    if (!raw || typeof raw !== 'object') return '';
    if (raw[isoHariIni]) return String(raw[isoHariIni]);
    if (raw.hari === isoHariIni && raw.mood) return String(raw.mood);
    return '';
  } catch {
    return '';
  }
}

function bacaNamaBeranda() {
  try {
    if (typeof localStorage === 'undefined') return '';
    return String(localStorage.getItem('hara.beranda.nama') || '').trim();
  } catch {
    return '';
  }
}

function bacaTop3FokusHariIni(isoHariIni) {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = JSON.parse(localStorage.getItem('hara.beranda.top3.v1') || 'null');
    const entri = raw?.hari?.[isoHariIni];
    const items = Array.isArray(entri?.item) ? entri.item : [];
    return items
      .filter(it => it && String(it.teks || '').trim())
      .slice(0, 3)
      .map((it, idx) => ({ slot: idx + 1, teks: String(it.teks).trim(), selesai: !!it.selesai }));
  } catch {
    return [];
  }
}

export function faseWaktuDariJam(jam) {
  if (jam >= 4 && jam < 11) return 'pagi';
  if (jam >= 11 && jam < 15) return 'siang';
  if (jam >= 15 && jam < 18) return 'sore';
  if (jam >= 18 && jam < 23) return 'malam';
  return 'larut';
}

/* Kumpulkan "Living Context" Hara yang menghormati preferensi privasi pengguna. */
export function kumpulkanLivingContext(sekarang = new Date(), pref = {}) {
  const jam = sekarang.getHours();
  const menit = sekarang.getMinutes();
  const isoHariIni = isoDariDate(sekarang);
  const besok = new Date(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate() + 1);
  const isoBesok = isoDariDate(besok);

  const izin = pref.izinKonteksHidup !== false;
  const namaMentah = pref.panggilanUser || bacaNamaBeranda();
  const namaUser = pref.ownerNama
    ? saringPanggilanUser(namaMentah, { pembicara: pref.pembicara || 'ordinary', ownerNama: pref.ownerNama })
    : namaMentah;

  let musikAktif = null;
  if (izin && pref.izinMusik !== false) {
    try {
      const k = M.keadaan();
      if (k && k.id) {
        const l = S.laguById(k.id);
        musikAktif = {
          id: k.id,
          judul: l?.nama || k.judul || 'Lagu aktif',
          artis: l?.artis || '',
          bermain: !!k.bermain,
          tempo: k.tempo || 1,
          pitch: k.pitch || 0,
        };
      }
    } catch { /* abaikan */ }
  }

  const agendaHariIni = (izin && pref.izinKalender !== false) ? agendaPadaTanggal(isoHariIni) : [];
  const agendaBesok = (izin && pref.izinKalender !== false) ? agendaPadaTanggal(isoBesok) : [];
  const tugasAktif = izin ? daftarTugasTerbuka({ termasukSelesai: false }) : [];

  const catatanAktif = (state.notes || []).filter(n => catatanTerlihat(n) && !n.archived);
  let totalLagu = 0;
  try { totalLagu = (S.daftarLagu() || []).length; } catch { totalLagu = 0; }

  const moodHariIni = (izin && pref.izinMood !== false) ? bacaMoodHariIni(isoHariIni) : '';
  const top3Fokus = (izin && pref.izinMood !== false) ? bacaTop3FokusHariIni(isoHariIni) : [];

  const BLOK_KAYA = new Set([
    'image', 'audio', 'file', 'bookmark', 'table', 'chart', 'diagram',
    'columns', 'query', 'habit', 'progress', 'tabs', 'timeline', 'richcard', 'sandbox', 'calc', 'math',
  ]);
  const layarAktif = String(
    state.screen
    || (typeof window !== 'undefined' && window.location?.hash ? window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] : '')
    || 'home'
  ).trim();

  let audioEfekAktif = [];
  if (izin && pref.izinMusik !== false) {
    try {
      const bypass = JSON.parse(localStorage.getItem('hara.v2.musik.efek.bypass') || 'false') === true;
      if (!bypass) {
        const ef = JSON.parse(localStorage.getItem('hara.v2.musik.efek') || 'null');
        if (ef && typeof ef === 'object') {
          audioEfekAktif = Object.entries(ef).filter(([, v]) => v?.aktif).map(([k]) => k);
        }
      }
    } catch { /* abaikan */ }
  }

  /* Catatan aktif yang terakhir dibuka (hormati privasi catatan terkunci/sampah) */
  let catatanTerbuka = null;
  const idTerbuka = state.activeNoteId || state.openId;
  if (izin && idTerbuka) {
    const nAktif = (state.notes || []).find(n => n.id === idTerbuka);
    if (nAktif && catatanTerlihat(nAktif)) {
      const blocks = Array.isArray(nAktif.blocks) ? nAktif.blocks : [];
      catatanTerbuka = {
        id: nAktif.id,
        judul: nAktif.title || 'Tanpa judul',
        cuplikan: teksCatatan(nAktif).slice(0, 180),
        totalBlok: blocks.length,
        jumlahMediaTerlindungi: blocks.filter(b => BLOK_KAYA.has(b?.type)).length,
        todoTerbuka: blocks.filter(b => b?.type === 'todo' && !b?.meta?.checked).length,
      };
    }
  }
  const catatanTerbaru = izin
    ? catatanAktif
        .slice()
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        .slice(0, 4)
        .map(n => ({ id: n.id, judul: n.title || 'Tanpa judul' }))
    : [];

  return {
    waktuIso: isoHariIni,
    besokIso: isoBesok,
    zona: zonaLokal(),
    jam,
    menit,
    jamLabel: `${String(jam).padStart(2, '0')}:${String(menit).padStart(2, '0')}`,
    faseWaktu: faseWaktuDariJam(jam),
    layarAktif,
    namaUser,
    musikAktif,
    audioEfekAktif,
    agendaHariIni,
    agendaBesok,
    tugasAktif,
    moodHariIni,
    top3Fokus,
    catatanTerbuka,
    catatanTerbaru,
    statistik: {
      catatan: catatanAktif.length,
      tugasTerbuka: tugasAktif.length,
      agendaTotal: (state.acaraKalender || []).length,
      lagu: totalLagu,
    },
  };
}
