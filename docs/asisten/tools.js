import { batalPembuatan } from './buat-terstruktur.js?v=20261216024527';
import { batalDraf } from './edit-presisi.js?v=20261216024527';
import { pemulihCatatan, GAGAL_TULIS } from './pulih-catatan.js?v=20261216024527';
import { bukti } from './bukti.js?v=20261216024527';
import { buatTerstruktur } from './buat-terstruktur.js?v=20261216024527';
import { terapkanEdit } from './edit-presisi.js?v=20261216024527';
import { barisPerubahanJudul, catatRiwayatCatatan } from './riwayat-catatan.js?v=20261216024527';
/* Tool Registry Terpadu untuk Asisten Karakter Hara.
   - Satu pintu kontrol seluruh ekosistem Hara: Musik, Catatan, Kalender & Tugas,
     Studio Foto, Studio Piksel, Renamer, Sistem (Tema/Bahasa/Navigasi), Kalkulator, & Ringkasan.
   - Siap dipakai oleh Otak Instan 0 MB (Fase 1) maupun JSON Tool Calling `Qwen3.5 2B` (Fase 4).
   - Aksi destruktif (`destruktif: true`) WAJIB melewati konfirmasi 1-ketuk sebelum dijalankan. */

import { state, save, simpanTahan } from '../core/store.js?v=20261216024527';
import { go, cur as layarAktifSekarang } from '../core/router.js?v=20261216024527';
import { t as tr, setBahasa, bahasaSekarang, terjemahStatis } from '../core/i18n.js?v=20261216024527';
import { modeSekarang, toggle as toggleTema, terapkan as terapkanTema } from '../core/theme.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { makeNote, makeBlock } from '../notes/note-model.js?v=20261216024527';
import { openNote, findNote, hapusNoteDariList } from '../notes/model.js?v=20261216024527';
import {
  normalisasiAcara, timestampDariDinding,
} from '../notes/kalender-acara-murni.js?v=20261216024527';
import { jadwalkan as jadwalkanPengingatKalender } from '../notes/kalender-pengingat.js?v=20261216024527';
import * as M from '../musik/mesin.js?v=20261216024527';
import * as S from '../musik/simpan.js?v=20261216024527';
import * as A from '../musik/aksi.js?v=20261216024527';
import * as T from '../musik/tidur.js?v=20261216024527';
import * as EQ from '../musik/eq.js?v=20261216024527';
import * as EFEK_MOD from '../musik/efek.js?v=20261216024527';
import * as DAFTAR from '../musik/daftar.js?v=20261216024527';
import {
  PRESET_EQ, NAMA_PRESET_EQ, klampTempo, klampPitch, klampEq, formatWaktu,
} from '../musik/logika.js?v=20261216024527';
import { parseLrc, barisLirikPolos } from '../musik/lirik.js?v=20261216024527';
import { catatMomenLagu } from '../musik/momen-catatan.js?v=20261216024527';
import {
  cariVaultLokal, catatanTerlihat, ringkasTeksCatatan, agendaPadaTanggal,
  daftarTugasTerbuka, kumpulkanLivingContext, isoDariDate, zonaLokal, teksCatatan,
} from './rag-lokal.js?v=20261216024527';
import { jalankanKueriRelasi } from './indeks-pengetahuan.js?v=20261216024527';
import { bacaReferensiEntitas } from './relasi-lokal.js?v=20261216024527';
import { cariWebPublik, bacaHalamanWeb } from './cari-web.js?v=20261216024527';
import {
  markdownKeBlokCatatan, BLOK_TERLINDUNGI, klonBlokCatatan, ringkasStrukturBlokCatatan,
} from './simpan-catatan.js?v=20261216024527';
import { hitungWrappedMini } from '../musik/wrapped.js?v=20261216024527';
import {
  terapkanTemaKurasi, ubahTemaBeranda, ambilTemaBeranda, simpanTemaBeranda,
} from '../home/beranda-tema.js?v=20261216024527';
import { bukaStandBy, bukaRuangFokus } from '../home/beranda-standby.js?v=20261216024527';
import {
  ambilDaftarHabit, tambahHabitBaru, toggleHabitHariIni, hapusHabitById,
  ambilCoretan, simpanCoretan, hitungStreakHabit,
} from '../home/beranda-widget-ekstra.js?v=20261216024527';
import { bukaAmbience, ambienceKeadaan } from '../notes/ambience-jembatan.js?v=20261216024527';
import {
  bersihkanCacheAman, bukaModalVaultTerpadu, formatUkuranByte,
} from '../core/vault-terpadu.js?v=20261216024527';
import { tambahFaktaUser, daftarProfilUser, memoriJangkaPanjangAktif } from './memori.js?v=20261216024527';
import { susunRencanaKurikulum } from './kurikulum.js?v=20261216024527';
import { cariPetaFiturHara } from './peta-hara.js?v=20261216024527';
import {
  daftarRutinitas, cariRutinitas, simpanRutinitasKustom, hapusRutinitasKustom,
} from './rutinitas.js?v=20261216024527';
import {
  simpanPresetKustom as simpanPresetFotoKustom,
  hapusPresetKustom as hapusPresetFotoKustom,
  salinResep as salinResepFoto,
} from '../foto/preset.js?v=20261216024527';
import { buatProyekBaru, kunciCel, tambahLayer as tambahLayerPiksel } from '../pixel/mesin.js?v=20261216024527';
import { simpanProyek as simpanProyekPiksel, daftarProyek as daftarProyekPiksel, muatProyek as muatProyekPiksel } from '../pixel/simpan.js?v=20261216024527';
import {
  buatSlugPro, keAsciiBersih, formatAngkaPro, ekstrakTanggalDariNama, transliterasiRomaji,
} from '../renamer/mesin-pro.js?v=20261216024527';

/* Stack Undo 1-Ketuk untuk aksi mutasi Agen AI (maks 12 entri/batch terakhir).
   22.2: entri yang punya fnTerapkan dapat diterapkan ulang (redo) setelah
   diurungkan; aksi baru yang tercatat selalu mengosongkan stack redo. */
const STACK_UNDO_AGEN = [];
const STACK_REDO_AGEN = [];
let batchUndoAktif = null;

export function mulaiBatchUndoAgen() {
  batchUndoAktif = [];
}

export function selesaiBatchUndoAgen(labelBatch = '') {
  const langkah = batchUndoAktif;
  batchUndoAktif = null;
  if (!Array.isArray(langkah) || !langkah.length) return;
  STACK_REDO_AGEN.length = 0;
  if (langkah.length === 1) {
    STACK_UNDO_AGEN.push(langkah[0]);
  } else {
    const label = String(labelBatch || '').trim()
      || tr('{n} aksi agen ({daftar})', { n: langkah.length, daftar: langkah.map(x => x.label).join(' → ') });
    const semuaBisaUlang = langkah.every(x => typeof x.fnTerapkan === 'function');
    STACK_UNDO_AGEN.push({
      id: `uab_${Date.now().toString(36)}`,
      label,
      jumlahLangkah: langkah.length,
      fnPulih: async () => {
        for (let i = langkah.length - 1; i >= 0; i--) {
          try { if (await langkah[i].fnPulih() === false) return false; } catch { return false; }
        }
        return true;
      },
      fnTerapkan: semuaBisaUlang ? async () => {
        for (let i = 0; i < langkah.length; i++) {
          try { if (await langkah[i].fnTerapkan() === false) return false; } catch { return false; }
        }
        return true;
      } : null,
    });
  }
  if (STACK_UNDO_AGEN.length > 12) STACK_UNDO_AGEN.shift();
}

export function catatUndoAgen(label, fnPulih, presisi=null, fnTerapkan=null) {
  if (typeof fnPulih !== 'function') return;
  const entri = {
    id: `ua_${Date.now().toString(36)}`, label: String(label || ''), fnPulih, presisi,
    fnTerapkan: typeof fnTerapkan === 'function' ? fnTerapkan : null,
  };
  if (Array.isArray(batchUndoAktif)) {
    batchUndoAktif.push(entri);
    return;
  }
  STACK_REDO_AGEN.length = 0;
  STACK_UNDO_AGEN.push(entri);
  if (STACK_UNDO_AGEN.length > 12) STACK_UNDO_AGEN.shift();
}

export function dapatPulihPresisi(token) {
  return !!token && STACK_UNDO_AGEN.at(-1)?.presisi?.token===token;
}
let sedangPulih=false;
export async function pulihPresisi(token) {
  if (!dapatPulihPresisi(token)) return false;
  return (await batalkanAksiAgenTerakhir()).ok;
}

export function adaUndoAgen() {
  return !sedangPulih && STACK_UNDO_AGEN.length > 0;
}

export async function batalkanAksiAgenTerakhir() {
  const gagal={ok:false,teks:tr('Gagal membatalkan aksi agen.')};
  if (sedangPulih) return gagal;
  const entri=STACK_UNDO_AGEN.pop();
  if (!entri) return {ok:false,teks:tr('Tidak ada aksi agen yang bisa dibatalkan.')};
  const posisi=STACK_UNDO_AGEN.length;
  sedangPulih=true;
  try {
    if (await entri.fnPulih() === false) return gagal;
    /* 22.2: titik ulang hanya untuk entri yang bisa diterapkan ulang. */
    if (typeof entri.fnTerapkan === 'function') {
      STACK_REDO_AGEN.push(entri);
      if (STACK_REDO_AGEN.length > 12) STACK_REDO_AGEN.shift();
    }
    return {ok:true,label:entri.label,teks:tr('Aksi agen dibatalkan: {label}',{label:entri.label})};
  } catch (e) {
    // Hanya ulangi operasi tunggal yang sudah dikembalikan ke keadaan awal.
    if (e===GAGAL_TULIS && STACK_UNDO_AGEN.length<12) {
      STACK_UNDO_AGEN.splice(posisi,0,entri);
      return {ok:false,teks:tr('Penyimpanan gagal. Periksa kembali catatanmu.')};
    }
    return gagal;
  }
  finally { sedangPulih=false; }
}

/* 22.1 — Daftar riwayat undo untuk chat: hanya label + jumlah langkah.
   Fungsi pemulih tidak pernah diekspos ke lapisan teks/UI. */
export function daftarUndoAgen() {
  return STACK_UNDO_AGEN.slice().reverse().map(entri => ({
    label: entri.label,
    jumlahLangkah: entri.jumlahLangkah || 1,
  }));
}

/* 22.2 — Redo: terapkan ulang entri teratas stack redo (persis kebalikan
   batalkanAksiAgenTerakhir; sukses mengembalikan entri ke stack undo). */
export function daftarRedoAgen() {
  return STACK_REDO_AGEN.slice().reverse().map(entri => ({
    label: entri.label,
    jumlahLangkah: entri.jumlahLangkah || 1,
  }));
}

export function adaRedoAgen() {
  return !sedangPulih && STACK_REDO_AGEN.length > 0;
}

export async function terapkanRedoAgen() {
  const gagal={ok:false,teks:tr('Gagal menerapkan ulang perubahan.')};
  if (sedangPulih) return gagal;
  const entri=STACK_REDO_AGEN.pop();
  if (!entri) return {ok:false,teks:tr('Tidak ada perubahan yang bisa diterapkan ulang.')};
  const posisi=STACK_REDO_AGEN.length;
  sedangPulih=true;
  try {
    if (await entri.fnTerapkan() === false) return gagal;
    STACK_UNDO_AGEN.push(entri);
    if (STACK_UNDO_AGEN.length > 12) STACK_UNDO_AGEN.shift();
    return {ok:true,label:entri.label,teks:tr('Perubahan diterapkan ulang: {label}',{label:entri.label})};
  } catch (e) {
    if (e===GAGAL_TULIS && STACK_REDO_AGEN.length<12) {
      STACK_REDO_AGEN.splice(posisi,0,entri);
      return {ok:false,teks:tr('Penyimpanan gagal. Periksa kembali catatanmu.')};
    }
    return gagal;
  }
  finally { sedangPulih=false; }
}

/* Hanya untuk uji deterministik (preseden resetCacheMemoriDalamUntukUji). */
export function resetStackUndoRedoUntukUji() {
  STACK_UNDO_AGEN.length = 0;
  STACK_REDO_AGEN.length = 0;
  batchUndoAktif = null;
}

/* Evaluasi ekspresi aritmetika aman (recursive descent parser — 0% eval/Function). */
import { hitungMatematikaAman } from './kalkulator-lokal.js?v=20261216024527';

export function hitungEkspresiAman(ekspresi) {
  if (/%\s*(?:dari|of)\b/i.test(ekspresi)) {
    const r = hitungMatematikaAman(ekspresi);
    return r.ok && Number.isFinite(r.hasil) ? r.hasil : null;
  }
  let s = String(ekspresi || '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/,/g, '.')
    .replace(/(\d+(?:\.\d+)?)%/g, '($1/100)')
    .replace(/\s+/g, '');
  if (!s || !/^[0-9+\-*/().^]+$/.test(s)) return null;
  if (s.length > 140) return null;

  let pos = 0;
  const peek = () => s[pos];
  const eat = ch => (s[pos] === ch ? (pos++, true) : false);

  function parseExpr() {
    let val = parseTerm();
    if (val === null) return null;
    while (peek() === '+' || peek() === '-') {
      const op = s[pos++];
      const rhs = parseTerm();
      if (rhs === null) return null;
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  }

  function parseTerm() {
    let val = parsePow();
    if (val === null) return null;
    while (peek() === '*' || peek() === '/') {
      const op = s[pos++];
      const rhs = parsePow();
      if (rhs === null) return null;
      if (op === '/' && rhs === 0) return null;
      val = op === '*' ? val * rhs : val / rhs;
    }
    return val;
  }

  function parsePow() {
    let val = parseUnary();
    if (val === null) return null;
    if (eat('^')) {
      const rhs = parsePow();
      if (rhs === null) return null;
      val = Math.pow(val, rhs);
    }
    return val;
  }

  function parseUnary() {
    if (eat('+')) return parseUnary();
    if (eat('-')) {
      const v = parseUnary();
      return v === null ? null : -v;
    }
    if (eat('(')) {
      const v = parseExpr();
      if (v === null || !eat(')')) return null;
      return v;
    }
    const awal = pos;
    let titik = false;
    while (pos < s.length && ((s[pos] >= '0' && s[pos] <= '9') || (s[pos] === '.' && !titik))) {
      if (s[pos] === '.') titik = true;
      pos++;
    }
    if (pos === awal) return null;
    const num = Number(s.slice(awal, pos));
    return Number.isFinite(num) ? num : null;
  }

  const hasil = parseExpr();
  if (hasil === null || pos !== s.length || !Number.isFinite(hasil)) return null;
  return Math.round(hasil * 1e10) / 1e10;
}

export function formatAngka(n) {
  if (!Number.isFinite(n)) return '0';
  return Number.isInteger(n)
    ? n.toLocaleString('id-ID')
    : n.toLocaleString('id-ID', { maximumFractionDigits: 6 });
}

function geserIsoHari(offset = 0, dasar = new Date()) {
  const d = new Date(dasar.getFullYear(), dasar.getMonth(), dasar.getDate() + offset);
  return isoDariDate(d);
}

const LAYAR_INFO = Object.freeze({
  home:          { nama: 'Beranda' },
  notes:         { nama: 'Catatan' },
  task:          { nama: 'Tugas & Kalender' },
  rem:           { nama: 'Pengingat' },
  search:        { nama: 'Cari Catatan' },
  tags:          { nama: 'Tag' },
  arsip:         { nama: 'Arsip' },
  trash:         { nama: 'Sampah' },
  musik:         { nama: 'Musik' },
  'musik-daftar':{ nama: 'Daftar Putar Musik' },
  'musik-eq':    { nama: 'Ekualiser Musik' },
  'musik-antrean': { nama: 'Antrean Musik' },
  foto:          { nama: 'Studio Foto' },
  pixel:         { nama: 'Studio Piksel' },
  renamer:       { nama: 'Ganti Nama Massal' },
  ujian:         { nama: 'Persiapan Ujian' },
  set:           { nama: 'Pengaturan' },
  asisten:       { nama: 'Asisten Hara' },
  'asisten-studio': { nama: 'Character Studio Pro' },
  'asisten-lab': { nama: 'Lab Latihan & Memori' },
  'asisten-mesin': { nama: 'Mesin AI Offline' },
  dompet:          { nama: 'Dompet' },
  ritme:           { nama: 'Ritme Harian' },
  zine:            { nama: 'Studio Zine & Komik' },
  qr:              { nama: 'QR & Barcode Toolkit' },
  dokumen:         { nama: 'Document Scanner' },
  kalkulator:      { nama: 'Calculator Suite' },
  rekaman:         { nama: 'Voice Recorder' },
  'audio-editor':  { nama: 'Audio Editor' },
  klip:            { nama: 'Papan Klip' },
});

const REGISTRY = new Map();

function daftar(def) {
  REGISTRY.set(def.id, def);
}

/* ── 1. MUSIK ───────────────────────────────────────────────────────────── */

daftar({
  id: 'musik_kontrol',
  nama: 'Kontrol Pemutar Musik',
  kategori: 'musik',
  deskripsi: 'Putar, jeda, lanjut ke lagu berikutnya, sebelumnya, atau ulang dari awal.',
  destruktif: false,
  params: { aksi: 'putar | jeda | toggle | berikutnya | sebelumnya | ulang' },
  async jalankan({ aksi = 'toggle' }) {
    const k = M.keadaan();
    if (aksi === 'jeda') {
      if (!k.bermain) return { ok: true, teks: tr('Musik memang sudah dalam keadaan terjeda.'), aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }] };
      M.jeda();
      return { ok: true, teks: tr('Musik sudah dijeda.'), aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }] };
    }
    if (aksi === 'putar') {
      if (k.id) await M.putar();
      else await A.lanjutkanAtauMulai();
      const kini = M.keadaan();
      const lagu = kini.id ? S.laguById(kini.id) : null;
      if (!lagu) {
        return {
          ok: false,
          teks: tr('Belum ada lagu untuk diputar. Impor atau pindai lagu dulu di layar Musik.'),
          aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
        };
      }
      if (!kini.bermain) {
        return {
          ok: false,
          teks: tr('Lagu "{judul}" sudah dimuat, tetapi belum berbunyi. Sentuh putar di layar Musik untuk menjalankannya.', { judul: lagu.nama }),
          aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
        };
      }
      return {
        ok: true,
        teks: tr('Memutar "{judul}".', { judul: lagu.nama }),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    if (aksi === 'berikutnya') {
      await A.gantiLagu(1);
      const lagu = M.keadaan().id ? S.laguById(M.keadaan().id) : null;
      if (!lagu) {
        return {
          ok: false,
          teks: tr('Belum ada lagu untuk diputar. Impor atau pindai lagu dulu di layar Musik.'),
          aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
        };
      }
      return {
        ok: true,
        teks: tr('Lanjut ke lagu "{judul}".', { judul: lagu.nama }),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    if (aksi === 'sebelumnya') {
      await A.gantiLagu(-1);
      const lagu = M.keadaan().id ? S.laguById(M.keadaan().id) : null;
      if (!lagu) {
        return {
          ok: false,
          teks: tr('Belum ada lagu untuk diputar. Impor atau pindai lagu dulu di layar Musik.'),
          aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
        };
      }
      return {
        ok: true,
        teks: tr('Kembali ke lagu "{judul}".', { judul: lagu.nama }),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    if (aksi === 'ulang') {
      if (!k.id) {
        return {
          ok: false,
          teks: tr('Belum ada lagu untuk diputar. Impor atau pindai lagu dulu di layar Musik.'),
          aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
        };
      }
      M.seek(0);
      if (!k.bermain && k.id) await M.putar();
      return { ok: true, teks: tr('Lagu diulang dari awal.'), aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }] };
    }
    await A.togglePutarUtama();
    const kiniToggle = M.keadaan();
    if (!kiniToggle.id) {
      return {
        ok: false,
        teks: tr('Belum ada lagu untuk diputar. Impor atau pindai lagu dulu di layar Musik.'),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    return {
      ok: true,
      teks: kiniToggle.bermain ? tr('Musik diputar kembali.') : tr('Musik dijeda.'),
      aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
    };
  },
});

daftar({
  id: 'musik_cari_putar',
  nama: 'Cari & Putar Lagu / Daftar Putar',
  kategori: 'musik',
  deskripsi: 'Mencari lagu atau daftar putar di pustaka lokal Hara lalu memutarnya.',
  destruktif: false,
  params: { kueri: 'string', favorit: 'boolean' },
  async jalankan({ kueri = '', favorit = false }) {
    const semua = S.daftarLagu() || [];
    if (!semua.length) {
      return {
        ok: false,
        teks: tr('Pustaka musik Hara masih kosong. Impor atau pindai lagu dulu di layar Musik.'),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    if (favorit) {
      const fav = semua.filter(l => l.favorit);
      if (!fav.length) {
        return {
          ok: false,
          teks: tr('Belum ada lagu yang ditandai favorit di pustaka musikmu.'),
          aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
        };
      }
      const pilihan = fav[0];
      await A.mainkanLagu(pilihan.id, { putar: true });
      return {
        ok: true,
        teks: tr('Memutar lagu favorit "{judul}" ({jumlah} favorit tersedia).', { judul: pilihan.nama, jumlah: fav.length }),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }

    const hasil = cariVaultLokal(kueri, { batasCatatan: 0, batasAgenda: 0, batasTugas: 0, batasLagu: 5 });
    if (hasil.playlist.length && (!hasil.lagu.length || hasil.playlist[0].skor >= hasil.lagu[0].skor)) {
      const pl = hasil.playlist[0];
      await A.mainkanDaftar(pl.id, 0);
      return {
        ok: true,
        teks: tr('Memutar daftar putar "{nama}".', { nama: pl.nama }),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    if (!hasil.lagu.length) {
      return {
        ok: false,
        teks: tr('Tidak ada lagu atau daftar putar yang cocok dengan "{kueri}".', { kueri }),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Lihat Pustaka Musik') }],
      };
    }
    const utama = hasil.lagu[0];
    await A.mainkanLagu(utama.id, { putar: true });
    const aksi = [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }];
    for (const lain of hasil.lagu.slice(1, 3)) {
      aksi.push({ jenis: 'putar-lagu', target: lain.id, label: `▶ ${lain.nama}` });
    }
    return {
      ok: true,
      teks: tr('Memutar "{judul}"{artis}.', {
        judul: utama.nama,
        artis: utama.artis ? ` — ${utama.artis}` : '',
      }),
      aksi,
    };
  },
});

function parseWaktuDetik(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.max(0, v);
  const s = String(v || '').trim();
  if (!s) return null;
  if (/^\d+(?:\.\d+)?$/.test(s)) return Math.max(0, Number(s));
  const m = s.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (!m) return null;
  if (m[3] != null) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  return Number(m[1]) * 60 + Number(m[2]);
}

daftar({
  id: 'musik_atur_audio',
  nama: 'Atur Tempo & Nada Musik',
  kategori: 'musik',
  deskripsi: 'Mengubah tempo (tempoPersen 50–200 atau tempo desimal 0.5–2.0), pitch/nada (-12 sampai +12 semitone), mereset ke normal, atau sekaligus mencari & memutar lagu tertentu (kueri) lalu menerapkan tempo/pitch tersebut.',
  destruktif: false,
  params: { kueri: 'string?', tempoPersen: 'number?', tempo: 'number?', pitch: 'number?', reset: 'boolean?' },
  async jalankan({ kueri = '', tempoPersen = null, tempo = null, pitch = null, reset = false } = {}) {
    let judulDiputar = '';
    if (kueri && String(kueri).trim()) {
      const hasil = cariVaultLokal(String(kueri), { batasCatatan: 0, batasAgenda: 0, batasTugas: 0, batasLagu: 1 });
      if (hasil.lagu[0]) {
        const lagu = hasil.lagu[0];
        judulDiputar = lagu.nama;
        try { await A.mainkanLagu(lagu.id, { putar: true }); } catch { /* abaikan di headless */ }
      }
    }
    const k = M.keadaan();
    const id = k.id;
    const snapTempo = k.tempo ?? 1;
    const snapPitch = k.pitch ?? 0;

    const daftarUndo = (ket) => {
      catatUndoAgen(ket, () => {
        M.setTempo(snapTempo);
        M.setPitch(snapPitch);
        if (id) S.simpanAtur(id, { ...S.aturLagu(id), tempo: snapTempo, pitch: snapPitch });
        return true;
      });
    };

    if (reset) {
      M.setTempo(1);
      M.setPitch(0);
      if (id) S.simpanAtur(id, { ...S.aturLagu(id), tempo: 1, pitch: 0 });
      daftarUndo(tr('Reset tempo & nada musik'));
      return {
        ok: true,
        teks: tr('Tempo dikembalikan ke 100% dan nada ke 0 semitone.'),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    const bagian = [];
    const patch = id ? { ...S.aturLagu(id) } : {};
    let nilaiTempo = null;
    if (typeof tempo === 'number' && Number.isFinite(tempo)) nilaiTempo = klampTempo(tempo);
    else if (typeof tempoPersen === 'number' && Number.isFinite(tempoPersen)) nilaiTempo = klampTempo(tempoPersen / 100);
    if (nilaiTempo !== null) {
      M.setTempo(nilaiTempo);
      patch.tempo = nilaiTempo;
      bagian.push(tr('tempo {persen}%', { persen: Math.round(nilaiTempo * 100) }));
    }
    if (typeof pitch === 'number' && Number.isFinite(pitch)) {
      const p = klampPitch(pitch);
      M.setPitch(p);
      patch.pitch = p;
      const tanda = p > 0 ? `+${p}` : `${p}`;
      bagian.push(tr('nada {nada} semitone', { nada: tanda }));
    }
    if (id && bagian.length) S.simpanAtur(id, patch);
    if (bagian.length) daftarUndo(tr('Atur audio musik'));
    const awalan = judulDiputar ? `${tr('Memutar "{judul}" dengan', { judul: judulDiputar })} ` : '';
    return {
      ok: bagian.length > 0 || !!judulDiputar,
      teks: bagian.length
        ? `${awalan}${tr('Audio musik diatur ke {detail}.', { detail: bagian.join(' & ') })}`
        : (judulDiputar
          ? tr('Memutar "{judul}".', { judul: judulDiputar })
          : tr('Sebutkan nilai tempo (misal 115% atau 0.85) atau nada (misal +2).')),
      aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
    };
  },
});

daftar({
  id: 'musik_atur_efek',
  nama: 'AI Audio Engineer & Efek DSP Musik',
  kategori: 'musik',
  deskripsi: 'Mengatur 7 efek DSP Spatial & Ambience (reverb, echo, delay, lebar, spasial, pantulan, konvolusi dengan IR aula/ruangan-kecil/gua) atau menerapkan resep DJ komposit 1-perintah: slowed_reverb, nightcore, 8d, lofi, konser, studio, gua, reset.',
  destruktif: false,
  params: {
    resep: 'slowed_reverb|nightcore|8d|spasial3d|lofi|konser|studio|gua|reset?',
    efek: 'reverb|echo|delay|lebar|spasial|pantulan|konvolusi?',
    aktif: 'boolean?',
    wet: 'number?',
    ukuran: 'number?',
    lebar: 'number?',
    jeda: 'number?',
    umpan: 'number?',
    putar: 'number?',
    ruang: 'aula|ruangan-kecil|gua?',
    bypass: 'boolean?',
  },
  async jalankan({
    resep = '', efek = '', aktif = true, wet = null, ukuran = null,
    lebar = null, jeda = null, umpan = null, putar = null, ruang = '', bypass = null,
  } = {}) {
    const snapEfek = JSON.parse(JSON.stringify(EFEK_MOD.ambilEfek()));
    const snapBypass = EFEK_MOD.ambilBypassEfek();
    const k = M.keadaan();
    const snapTempo = k.tempo ?? 1;
    const snapPitch = k.pitch ?? 0;
    const id = k.id;

    const simpanUndo = (ket) => {
      catatUndoAgen(ket, () => {
        EFEK_MOD.pulihkanEfek(snapEfek, snapBypass);
        M.setTempo(snapTempo);
        M.setPitch(snapPitch);
        if (id) S.simpanAtur(id, { ...S.aturLagu(id), tempo: snapTempo, pitch: snapPitch });
        return true;
      });
    };

    if (typeof bypass === 'boolean') {
      EFEK_MOD.aturBypassEfek(bypass);
      simpanUndo(tr('Ubah bypass efek DSP'));
      return {
        ok: true,
        teks: bypass ? tr('Semua efek DSP audio sementara dibypass.') : tr('Efek DSP audio diaktifkan kembali.'),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }

    const r = String(resep || '').toLowerCase().replace(/[\s+-]+/g, '_').trim();
    if (r) {
      EFEK_MOD.aturBypassEfek(false);
      if (r === 'reset' || r === 'normal' || r === 'mati') {
        EFEK_MOD.terapkanPresetEfek('mati');
        M.setTempo(1);
        M.setPitch(0);
        if (id) S.simpanAtur(id, { ...S.aturLagu(id), tempo: 1, pitch: 0 });
        simpanUndo(tr('Reset efek DSP & audio'));
        return {
          ok: true,
          teks: tr('Semua efek DSP dimatikan, tempo 100%, dan nada 0 semitone.'),
          aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
        };
      }
      if (r === 'slowed_reverb' || r === 'slowed') {
        EFEK_MOD.terapkanPresetEfek('mati');
        EFEK_MOD.ubahEfek('reverb', { aktif: true, p: { wet: 52, ukuran: 78, damping: 55, lebar: 100 } });
        EFEK_MOD.ubahEfek('lebar', { aktif: true, p: { lebar: 128 } });
        M.setTempo(0.85);
        M.setPitch(-2);
        if (id) S.simpanAtur(id, { ...S.aturLagu(id), tempo: 0.85, pitch: -2 });
        simpanUndo(tr('Resep Slowed + Reverb'));
        return {
          ok: true,
          teks: tr('Mode **Slowed + Reverb** aktif (tempo 85%, nada -2 semitone, Reverb 52% ruangan luas, Stereo 128%).'),
          aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
        };
      }
      if (r === 'nightcore') {
        EFEK_MOD.terapkanPresetEfek('mati');
        EFEK_MOD.ubahEfek('lebar', { aktif: true, p: { lebar: 135 } });
        M.setTempo(1.25);
        M.setPitch(3);
        if (id) S.simpanAtur(id, { ...S.aturLagu(id), tempo: 1.25, pitch: 3 });
        simpanUndo(tr('Resep Nightcore'));
        return {
          ok: true,
          teks: tr('Mode **Nightcore** aktif (tempo 125%, nada +3 semitone, Stereo 135%).'),
          aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
        };
      }
      if (r === '8d' || r === 'spasial3d' || r === 'ruang_3d') {
        EFEK_MOD.terapkanPresetEfek('spasial3d');
        EFEK_MOD.ubahEfek('spasial', { aktif: true, p: { arah: 0, jarak: 40, putar: 0.18 } });
        EFEK_MOD.ubahEfek('reverb', { aktif: true, p: { wet: 24, ukuran: 55 } });
        simpanUndo(tr('Resep 8D / Ruang 3D'));
        return {
          ok: true,
          teks: tr('Mode **8D / Ruang 3D** aktif (Spatial Audio berputar 0.18 Hz, Stereo 150%, Reverb lembut).'),
          aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
        };
      }
      if (r === 'lofi') {
        EFEK_MOD.terapkanPresetEfek('lofi');
        M.setTempo(0.94);
        if (id) S.simpanAtur(id, { ...S.aturLagu(id), tempo: 0.94 });
        simpanUndo(tr('Resep Lo-Fi Hangat'));
        return {
          ok: true,
          teks: tr('Mode **Lo-Fi Hangat** aktif (tempo 94%, Reverb hangat & Echo lembut).'),
          aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
        };
      }
      if (r === 'konser' || r === 'studio') {
        EFEK_MOD.terapkanPresetEfek(r);
        if (r === 'konser') EFEK_MOD.ubahEfek('konvolusi', { aktif: true, p: { wet: 32, ruang: 'aula' } });
        simpanUndo(tr('Preset efek {nama}', { nama: r }));
        return {
          ok: true,
          teks: tr('Preset efek DSP "{nama}" diaktifkan.', { nama: r }),
          aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
        };
      }
      if (r === 'gua') {
        EFEK_MOD.terapkanPresetEfek('mati');
        EFEK_MOD.ubahEfek('konvolusi', { aktif: true, p: { wet: 55, ruang: 'gua' } });
        simpanUndo(tr('Resep Gema Gua'));
        return {
          ok: true,
          teks: tr('Mode **Gema Gua** aktif (Convolution Reverb IR Gua 55%).'),
          aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
        };
      }
    }

    const idEfek = String(efek || '').toLowerCase().trim();
    if (!idEfek) {
      return { ok: false, teks: tr('Sebutkan resep (slowed_reverb, nightcore, 8d, lofi, konser, studio, gua, reset) atau nama efek DSP (reverb, echo, delay, lebar, spasial, pantulan, konvolusi).') };
    }
    const p = {};
    if (typeof wet === 'number' && Number.isFinite(wet)) p.wet = wet;
    if (typeof ukuran === 'number' && Number.isFinite(ukuran)) p.ukuran = ukuran;
    if (typeof lebar === 'number' && Number.isFinite(lebar)) p.lebar = lebar;
    if (typeof jeda === 'number' && Number.isFinite(jeda)) p.jeda = jeda;
    if (typeof umpan === 'number' && Number.isFinite(umpan)) p.umpan = umpan;
    if (typeof putar === 'number' && Number.isFinite(putar)) p.putar = putar;
    if (ruang && ['aula', 'ruangan-kecil', 'gua'].includes(String(ruang))) p.ruang = String(ruang);

    EFEK_MOD.aturBypassEfek(false);
    const hasil = EFEK_MOD.ubahEfek(idEfek, { aktif: !!aktif, p });
    if (!hasil?.[idEfek]) {
      return { ok: false, teks: tr('Efek DSP "{efek}" tidak dikenal.', { efek: idEfek }) };
    }
    simpanUndo(tr('Ubah efek DSP {efek}', { efek: idEfek }));
    return {
      ok: true,
      teks: aktif
        ? tr('Efek DSP "{efek}" diaktifkan dan disesuaikan.', { efek: idEfek })
        : tr('Efek DSP "{efek}" dimatikan.', { efek: idEfek }),
      aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
    };
  },
});

daftar({
  id: 'musik_atur_eq_band',
  nama: 'Atur EQ 10-Band Kustom',
  kategori: 'musik',
  deskripsi: 'Mengatur ekualiser 10-band Hara secara presisi: kirim array 10 gain (-12..+12 dB untuk 31Hz–16kHz), atau ubah relatif bassDelta/midDelta/trebleDelta, preamp/autoPreamp, serta simpan sebagai preset kustom.',
  destruktif: false,
  params: {
    gain: 'string?',
    bassDelta: 'number?',
    midDelta: 'number?',
    trebleDelta: 'number?',
    preamp: 'number?',
    autoPreamp: 'boolean?',
    simpanPreset: 'string?',
  },
  async jalankan({
    gain = '', bassDelta = null, midDelta = null, trebleDelta = null,
    preamp = null, autoPreamp = null, simpanPreset = '',
  } = {}) {
    const snap = JSON.parse(JSON.stringify(EQ.ambilEq()));
    const gSekarang = [...(snap.gain || Array(10).fill(0))];

    if (Array.isArray(gain) && gain.length === 10) {
      for (let i = 0; i < 10; i++) gSekarang[i] = klampEq(gain[i]);
    } else if (typeof gain === 'string' && gain.trim()) {
      const angka = gain.split(/[,\s]+/).map(Number).filter(Number.isFinite);
      if (angka.length === 10) {
        for (let i = 0; i < 10; i++) gSekarang[i] = klampEq(angka[i]);
      }
    }
    if (typeof bassDelta === 'number' && Number.isFinite(bassDelta)) {
      for (const i of [0, 1, 2]) gSekarang[i] = klampEq(gSekarang[i] + bassDelta);
    }
    if (typeof midDelta === 'number' && Number.isFinite(midDelta)) {
      for (const i of [3, 4, 5, 6]) gSekarang[i] = klampEq(gSekarang[i] + midDelta);
    }
    if (typeof trebleDelta === 'number' && Number.isFinite(trebleDelta)) {
      for (const i of [7, 8, 9]) gSekarang[i] = klampEq(gSekarang[i] + trebleDelta);
    }

    const patch = { aktif: true, bypass: false, gain: gSekarang };
    if (typeof preamp === 'number' && Number.isFinite(preamp)) patch.preamp = klampEq(preamp);
    if (typeof autoPreamp === 'boolean') patch.autoPreamp = autoPreamp;

    const baru = EQ.ubahEq(patch);
    M.setEq(baru);
    let savedLabel = '';
    if (simpanPreset && String(simpanPreset).trim()) {
      if (EQ.simpanKustom(String(simpanPreset).trim())) savedLabel = String(simpanPreset).trim();
    }
    catatUndoAgen(tr('Ubah EQ 10-band'), () => {
      const pulih = EQ.ubahEq(snap);
      M.setEq(pulih);
      return true;
    });
    const ringkasBand = baru.gain.map(v => (v > 0 ? `+${v}` : `${v}`)).join(', ');
    return {
      ok: true,
      teks: savedLabel
        ? tr('EQ 10-band diatur [{band}] dB dan disimpan sebagai preset "{nama}".', { band: ringkasBand, nama: savedLabel })
        : tr('EQ 10-band diatur ke [{band}] dB.', { band: ringkasBand }),
      aksi: [{ jenis: 'buka-layar', target: 'musik-eq', label: tr('Buka Ekualiser') }],
    };
  },
});

daftar({
  id: 'musik_sleep_timer',
  nama: 'Sleep Timer Musik',
  kategori: 'musik',
  deskripsi: 'Menyalakan pengatur waktu tidur musik dalam menit tertentu, akhir lagu, atau membatalkannya.',
  destruktif: false,
  params: { menit: 'number?', akhirLagu: 'boolean?', batal: 'boolean?' },
  async jalankan({ menit = null, akhirLagu = false, batal = false }) {
    if (batal) {
      T.batalTidur();
      return { ok: true, teks: tr('Sleep timer musik dibatalkan.') };
    }
    if (akhirLagu) {
      T.mulaiTidur({ mode: 'lagu' });
      return { ok: true, teks: tr('Musik akan berhenti otomatis setelah lagu ini selesai.') };
    }
    const m = Math.max(1, Math.min(240, Math.round(Number(menit) || 30)));
    T.mulaiTidur({ mode: 'waktu', menit: m });
    return {
      ok: true,
      teks: tr('Sleep timer disetel {menit} menit. Musik akan memudar pelan sebelum berhenti.', { menit: m }),
      aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
    };
  },
});

daftar({
  id: 'musik_eq_preset',
  nama: 'Preset Ekualiser Musik',
  kategori: 'musik',
  deskripsi: 'Mengaktifkan preset ekualiser bawaan Hara (Datar, Bass, Vokal, Terang, Rock, Pop, Klub, Akustik).',
  destruktif: false,
  params: { preset: 'datar | bass | vokal | terang | rock | pop | klub | akustik' },
  async jalankan({ preset = 'datar' }) {
    const kunci = String(preset || '').toLowerCase();
    if (!PRESET_EQ[kunci]) {
      return {
        ok: false,
        teks: tr('Preset EQ yang tersedia: Datar, Bass, Vokal, Terang, Rock, Pop, Klub, Akustik.'),
      };
    }
    const snap = JSON.parse(JSON.stringify(EQ.ambilEq()));
    const baru = EQ.ubahEq({ aktif: true, bypass: false, gain: [...PRESET_EQ[kunci]] });
    M.setEq(baru);
    catatUndoAgen(tr('Preset EQ {nama}', { nama: kunci }), () => {
      M.setEq(EQ.ubahEq(snap));
      return true;
    });
    return {
      ok: true,
      teks: tr('Ekualiser diatur ke preset "{nama}".', { nama: tr(NAMA_PRESET_EQ[kunci]) }),
      aksi: [{ jenis: 'buka-layar', target: 'musik-eq', label: tr('Buka Ekualiser') }],
    };
  },
});

daftar({
  id: 'musik_antre',
  nama: 'Kelola Antrean & Mode Putar Musik',
  kategori: 'musik',
  deskripsi: 'Menambahkan lagu ke antrean putar berikutnya (kueri), melihat daftar antrean (aksi="daftar"), mengosongkan antrean ("kosongkan"), atau mengatur shuffle/repeat.',
  destruktif: false,
  params: {
    kueri: 'string?',
    aksi: 'berikutnya|daftar|kosongkan|shuffle|repeat?',
    aktif: 'boolean?',
    modeRepeat: 'off|semua|satu?',
  },
  async jalankan({ kueri = '', aksi = 'berikutnya', aktif = true, modeRepeat = 'semua' } = {}) {
    const mode = String(aksi || 'berikutnya').toLowerCase().trim();
    if (mode === 'daftar') {
      const antrean = A.antreanLagu();
      if (!antrean.length) return { ok: true, teks: tr('Antrean musik saat ini kosong.') };
      const baris = antrean.slice(0, 12).map((l, i) => `${i + 1}. ${l.nama}${l.artis ? ` — ${l.artis}` : ''}`).join('\n');
      return {
        ok: true,
        teks: `${tr('Antrean putar ({n} lagu):', { n: antrean.length })}\n${baris}`,
        aksi: [{ jenis: 'buka-layar', target: 'musik-antrean', label: tr('Lihat Antrean') }],
      };
    }
    if (mode === 'kosongkan') {
      A.kosongkanAntrean();
      return { ok: true, teks: tr('Antrean musik dikosongkan.') };
    }
    if (mode === 'shuffle') {
      A.aturMode({ acak: !!aktif });
      return {
        ok: true,
        teks: aktif ? tr('Mode putar acak (Shuffle) diaktifkan.') : tr('Mode putar acak (Shuffle) dimatikan.'),
      };
    }
    if (mode === 'repeat') {
      const mRep = ['off', 'semua', 'satu'].includes(modeRepeat) ? modeRepeat : 'semua';
      A.aturMode({ ulang: mRep === 'off' ? 'mati' : mRep });
      return {
        ok: true,
        teks: tr('Mode ulang musik diatur ke "{mode}".', { mode: mRep }),
      };
    }
    const hasil = cariVaultLokal(kueri, { batasCatatan: 0, batasAgenda: 0, batasTugas: 0, batasLagu: 3 });
    if (!hasil.lagu.length) {
      return { ok: false, teks: tr('Lagu "{kueri}" tidak ditemukan di pustaka musik.', { kueri }) };
    }
    const lagu = hasil.lagu[0];
    A.putarBerikutnya(lagu.id);
    return {
      ok: true,
      teks: tr('"{judul}" ditambahkan untuk diputar berikutnya.', { judul: lagu.nama }),
      aksi: [{ jenis: 'buka-layar', target: 'musik-antrean', label: tr('Lihat Antrean') }],
    };
  },
});

daftar({
  id: 'musik_playlist_buat',
  nama: 'Buat Playlist Musik Otomatis',
  kategori: 'musik',
  deskripsi: 'Membuat playlist baru di Hara Musik dan mengisinya otomatis dengan lagu-lagu dari pustaka yang cocok dengan kata kunci (atau semua lagu jika kueri kosong).',
  destruktif: false,
  params: { nama: 'string', kueri: 'string?', batas: 'number?' },
  async jalankan({ nama = '', kueri = '', batas = 15 } = {}) {
    const judul = String(nama || '').trim() || tr('Playlist AI');
    const semua = S.daftarLagu();
    let cocok = [];
    if (kueri && String(kueri).trim()) {
      const hasil = cariVaultLokal(String(kueri), {
        batasCatatan: 0, batasAgenda: 0, batasTugas: 0,
        batasLagu: Math.max(1, Math.min(40, Number(batas) || 15)),
      });
      cocok = hasil.lagu;
    } else {
      cocok = semua.slice(0, Math.max(1, Math.min(40, Number(batas) || 15)));
    }
    const idDaftar = DAFTAR.buatDaftar(judul);
    if (!idDaftar) return { ok: false, teks: tr('Gagal membuat playlist baru.') };
    for (const l of cocok) DAFTAR.tambahLagu(idDaftar, l.id);
    const d = DAFTAR.daftarById(idDaftar);
    const namaResmi = d?.nama || judul;
    catatUndoAgen(tr('Buat playlist "{nama}"', { nama: namaResmi }), () => {
      DAFTAR.hapusDaftar(idDaftar);
      return true;
    });
    return {
      ok: true,
      teks: tr('Playlist "{nama}" dibuat dengan {n} lagu.', { nama: namaResmi, n: cocok.length }),
      aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
    };
  },
});

daftar({
  id: 'musik_seek_loop_momen',
  nama: 'Seek, A-B Loop, Lirik, & Simpan Momen Lagu',
  kategori: 'musik',
  deskripsi: 'Melompat ke posisi lagu tertentu (aksi="seek" detik atau "mm:ss"), maju/mundur ("lompat" deltaDetik), menyetel A-B Loop ("loop_ab" titikA & titikB, atau "loop_reset"), membaca lirik lagu aktif ("baca_lirik"), atau menyimpan momen lagu saat ini ke Catatan Hara ("catat_momen").',
  destruktif: false,
  params: {
    aksi: 'seek|lompat|loop_ab|loop_reset|baca_lirik|catat_momen',
    detik: 'string?',
    deltaDetik: 'number?',
    titikA: 'string?',
    titikB: 'string?',
  },
  async jalankan({ aksi = 'seek', detik = '', deltaDetik = 0, titikA = '', titikB = '' } = {}) {
    const mode = String(aksi || 'seek').toLowerCase().trim();
    const k = M.keadaan();
    const lagu = k.id ? S.laguById(k.id) : null;

    if (mode === 'seek') {
      const pos = parseWaktuDetik(detik);
      if (pos === null) return { ok: false, teks: tr('Sebutkan posisi waktu tujuan (misal "1:30" atau 90).') };
      M.seek(pos);
      return { ok: true, teks: tr('Posisi lagu dipindahkan ke {waktu}.', { waktu: formatWaktu(pos) }) };
    }
    if (mode === 'lompat') {
      const d = Number(deltaDetik) || 0;
      M.lompat(d);
      return {
        ok: true,
        teks: d >= 0
          ? tr('Lagu maju {d} detik.', { d: Math.round(d) })
          : tr('Lagu mundur {d} detik.', { d: Math.abs(Math.round(d)) }),
      };
    }
    if (mode === 'loop_ab') {
      const a = parseWaktuDetik(titikA);
      const b = parseWaktuDetik(titikB);
      if (a === null || b === null || b <= a) {
        return { ok: false, teks: tr('Sebutkan titikA dan titikB yang valid (contoh titikA="0:30", titikB="1:00").') };
      }
      M.terapkanSegmenLoop({ a, b });
      return {
        ok: true,
        teks: tr('A-B Loop aktif dari {a} sampai {b}.', { a: formatWaktu(a), b: formatWaktu(b) }),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    if (mode === 'loop_reset') {
      M.resetLoop();
      return { ok: true, teks: tr('A-B Loop musik dimatikan.') };
    }
    if (mode === 'baca_lirik') {
      if (!lagu) return { ok: false, teks: tr('Belum ada lagu yang sedang dipilih.') };
      const raw = String(lagu.lirik || '').trim();
      if (!raw) return { ok: true, teks: tr('Lagu "{judul}" belum memiliki lirik tersimpan.', { judul: lagu.nama }) };
      const lrc = parseLrc(raw);
      const baris = lrc.length ? lrc.map(x => `[${formatWaktu(x.t)}] ${x.teks}`) : barisLirikPolos(raw);
      return {
        ok: true,
        teks: `${tr('Lirik "{judul}":', { judul: lagu.nama })}\n${baris.slice(0, 60).join('\n')}`,
      };
    }
    if (mode === 'catat_momen') {
      if (!lagu) return { ok: false, teks: tr('Belum ada lagu aktif untuk disimpan momennya.') };
      const posisi = Math.max(0, Math.floor(k.posisi || 0));
      const res = await catatMomenLagu(lagu, posisi);
      return {
        ok: true,
        teks: tr('Momen lagu "{judul}" ({waktu}) disimpan ke Catatan Hara.', {
          judul: lagu.nama, waktu: formatWaktu(posisi),
        }),
        aksi: res?.noteId
          ? [{ jenis: 'buka-catatan', target: res.noteId, label: tr('Buka Catatan Momen') }]
          : [{ jenis: 'buka-layar', target: 'notes', label: tr('Buka Catatan') }],
      };
    }
    return { ok: false, teks: tr('Aksi "{aksi}" tidak dikenal.', { aksi: mode }) };
  },
});

daftar({
  id: 'musik_status_audio',
  nama: 'Baca Status Audio & DSP Musik',
  kategori: 'musik',
  deskripsi: 'Membaca status lengkap pemutar musik Hara saat ini: lagu aktif, posisi/durasi, tempo, pitch, efek DSP aktif, EQ 10-band, & jumlah antrean.',
  destruktif: false,
  params: {},
  async jalankan() {
    const k = M.keadaan();
    const lagu = k.id ? S.laguById(k.id) : null;
    const ef = EFEK_MOD.ambilEfek();
    const efekAktif = Object.entries(ef)
      .filter(([, v]) => v?.aktif)
      .map(([nama]) => nama);
    const eq = EQ.ambilEq();
    const antrean = A.antreanLagu();
    const baris = [
      lagu
        ? `${tr('Lagu aktif')}: ${lagu.nama}${lagu.artis ? ` — ${lagu.artis}` : ''} (${k.bermain ? tr('Sedang diputar') : tr('Dijeda')}, ${formatWaktu(k.posisi || 0)}/${formatWaktu(k.durasi || lagu.durasi || 0)})`
        : `${tr('Lagu aktif')}: ${tr('Tidak ada')}`,
      `${tr('Tempo & Nada')}: ${Math.round((k.tempo || 1) * 100)}% · ${k.pitch > 0 ? `+${k.pitch}` : (k.pitch || 0)} semitone`,
      `${tr('Efek DSP aktif')}: ${EFEK_MOD.ambilBypassEfek() ? tr('Bypass') : (efekAktif.length ? efekAktif.join(', ') : tr('Tidak ada'))}`,
      `${tr('EQ 10-band')}: [${(eq.gain || []).join(', ')}] dB`,
      `${tr('Antrean')}: ${antrean.length} ${tr('lagu')} · ${tr('Pustaka')}: ${S.daftarLagu().length} ${tr('lagu')}`,
      `${tr('Mesin audio')}: ${typeof M.didukung === 'function' && M.didukung() ? tr('Tersedia') : tr('Tidak tersedia di perangkat ini')}`,
    ];
    return {
      ok: true,
      teks: baris.join('\n'),
      data: { k, efekAktif, eq, jumlahAntrean: antrean.length },
    };
  },
});

/* ── 2. CATATAN ─────────────────────────────────────────────────────────── */

daftar({
  id: 'catatan_buat',
  nama: 'Buat Catatan Baru',
  kategori: 'catatan',
  deskripsi: 'Membuat catatan baru di Vault Catatan Hara dengan judul dan isi atau daftar poin.',
  destruktif: false,
  params: { judul: 'string', isi: 'string?', jenis: 'paragraph | todo?' },
  async jalankan({ judul = '', isi = '', jenis = 'paragraph' }) {
    const j = String(judul || '').trim() || tr('Catatan dari Asisten');
    const baris = String(isi || '')
      .split(/\n|;\s*/)
      .map(x => x.trim())
      .filter(Boolean);
    const blocks = baris.length
      ? baris.map(b => makeBlock({ type: jenis === 'todo' ? 'todo' : 'paragraph', content: esc(b) }))
      : [makeBlock({ type: 'paragraph', content: '' })];

    const n = makeNote({ title: j, blocks });
    state.notes.unshift(n);
    const versi = JSON.stringify(n);
    const utuh = () => state.notes.includes(n) && catatanTerlihat(n) && JSON.stringify(n) === versi;
    if (!await simpanTahan()) {
      if (utuh()) state.notes.splice(state.notes.indexOf(n), 1);
      return { ok:false, teks:tr('Penyimpanan gagal. Periksa kembali catatanmu.') };
    }
    if (!utuh()) return { ok:false, teks:tr('Catatan berubah saat disimpan. Periksa hasilnya.') };
    catatUndoAgen(tr('Buat catatan "{judul}"', { judul: j }), pemulihCatatan(n));
    catatRiwayatCatatan({ noteId: n.id, judul: n.title, label: tr('Buat catatan "{judul}"', { judul: j }) }, [], n.blocks);
    return {
      ok: true,
      noteId: n.id,
      teks: baris.length
        ? tr('Catatan "{judul}" berhasil dibuat dengan {jumlah} baris isi.', { judul: n.title, jumlah: baris.length })
        : tr('Catatan "{judul}" berhasil dibuat.', { judul: n.title }),
      aksi: [{ jenis: 'buka-catatan', target: n.id, label: tr('Buka "{judul}"', { judul: n.title }) }],
    };
  },
});

daftar({
  id: 'catatan_tambah_isi',
  nama: 'Tambahkan Isi ke Catatan',
  kategori: 'catatan',
  deskripsi: 'Menambahkan paragraf atau tugas baru ke dalam catatan yang sudah ada.',
  destruktif: false,
  params: { targetJudul: 'string', isi: 'string', jenis: 'paragraph | todo?' },
  async jalankan({ targetJudul = '', isi = '', jenis = 'paragraph' }) {
    const teksIsi = String(isi || '').trim();
    if (!teksIsi) return { ok: false, teks: tr('Isi yang ingin ditambahkan masih kosong.') };
    const nama = String(targetJudul || '').trim().toLowerCase();
    const daftar = state.notes.filter(n=>nama && catatanTerlihat(n) && n.title?.trim().toLowerCase()===nama);
    if (daftar.length !== 1) return {ok:false,teks:tr('Aku perlu satu catatan yang bisa dibaca dengan judul unik. Belum ada perubahan.')};
    const n = daftar[0];
    const lama = {blocks:n.blocks, updatedAt:n.updatedAt};
    n.blocks = [...(n.blocks || []),makeBlock({type:jenis==='todo'?'todo':'paragraph',content:esc(teksIsi)})];
    n.updatedAt = Date.now();
    const versi = JSON.stringify(n);
    const utuh = () => state.notes.includes(n) && catatanTerlihat(n) && JSON.stringify(n) === versi;
    if (!await simpanTahan()) {
      if (utuh()) Object.assign(n,lama);
      return {ok:false,teks:tr('Penyimpanan gagal. Periksa kembali catatanmu.')};
    }
    if (!utuh()) return {ok:false,teks:tr('Catatan berubah saat disimpan. Periksa hasilnya.')};
    catatUndoAgen(tr('Edit catatan "{judul}"',{judul:n.title}), pemulihCatatan(n,lama));
    catatRiwayatCatatan({ noteId: n.id, judul: n.title, label: tr('Edit catatan "{judul}"', { judul: n.title }) }, lama.blocks, n.blocks);
    return {
      ok: true,
      teks: tr('Berhasil menambahkan "{isi}" ke catatan "{judul}".', { isi: teksIsi, judul: n.title || tr('Tanpa judul') }),
      aksi: [{ jenis: 'buka-catatan', target: n.id, label: tr('Buka "{judul}"', { judul: n.title || tr('Tanpa judul') }) }],
    };
  },
});

daftar({
  id: 'catatan_cari',
  nama: 'Cari Catatan',
  kategori: 'catatan',
  deskripsi: 'Mencari catatan di Vault Hara (menghormati catatan terkunci & sampah).',
  destruktif: false,
  params: { kueri: 'string' },
  async jalankan({ kueri = '' }) {
    const hasil = cariVaultLokal(kueri, { batasCatatan: 5, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
    if (!hasil.catatan.length) {
      return {
        ok: true,
        teks: tr('Belum ada catatan yang cocok dengan "{kueri}".', { kueri }),
        aksi: [{ jenis: 'buka-layar', target: 'notes', label: tr('Lihat Semua Catatan') }],
      };
    }
    const baris = hasil.catatan.map((c, i) =>
      `${i + 1}. **${c.judul}**${c.cuplikan ? `\n   ${c.cuplikan}` : ''}`
    ).join('\n');
    return {
      ok: true,
      teks: `${tr('Menemukan {jumlah} catatan yang cocok dengan "{kueri}":', { jumlah: hasil.catatan.length, kueri })}\n\n${baris}`,
      aksi: hasil.catatan.slice(0, 4).map(c => ({
        jenis: 'buka-catatan',
        target: c.id,
        label: c.judul,
      })),
    };
  },
});

/* 19K.18 — Pembaca relasi untuk LLM (GGUF native & endpoint). Ketiga alat
   read-only ini memakai inti kueri yang sama dengan jalur chat
   (jalankanKueriRelasi) sehingga bukti, sitasi blok, pengelompokan
   pernyataan, dan pertanyaan klarifikasi selalu identik di ketiga mesin.
   Rujukan divalidasi parser yang sama; model tidak pernah mengarang relasi. */
function petakanHasilRelasi(res) {
  if (!res) return { ok: false, teks: tr('Belum ada catatan yang bisa dibaca.'), aksi: [] };
  if (res.ok === false) return { ok: false, teks: res.teks || '', aksi: [] };
  if (!res.bukti) {
    /* Balasan tanpa bukti dari inti relasi adalah pertanyaan klarifikasi
       19K.17 yang tersimpan di RAM: jawaban pengguna berikutnya menjalankan
       ulang kueri. Sampaikan apa adanya — model tidak memilihkan jawaban. */
    return {
      ok: true,
      teks: `${res.teks}\n[Pertanyaan klarifikasi di atas terbuka untuk dijawab pengguna; sampaikan apa adanya dan jangan memilihkan jawaban.]`,
      aksi: Array.isArray(res.aksi) ? res.aksi : [],
    };
  }
  return { ok: true, teks: res.teks || '', aksi: Array.isArray(res.aksi) ? res.aksi : [] };
}
const klampHalamanRelasi = v => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 9999 ? n : 1;
};
const klampLangkahRelasi = v => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 3 ? n : 1;
};
const kutipAmanRelasi = s => String(s || '').replace(/["\r\n]/g, '').trim();

daftar({
  id: 'catatan_relasi',
  nama: 'Relasi Entitas',
  kategori: 'catatan',
  deskripsi: 'Membaca relasi eksplisit satu nama entitas atau profil: tetangga langsung, deklarasi asli dengan sitasi catatan dan blok, sampai N langkah bila diminta. Jawaban identik dengan perintah chat Cari relasi. Homonim ambigu menghasilkan pertanyaan klarifikasi, bukan tebakan.',
  destruktif: false,
  params: { entitas: 'string', jenis: 'string?', di_catatan: 'string?', langkah: 'number?', halaman: 'number?' },
  async jalankan(args = {}) {
    const entitas = String(args.entitas || '').trim();
    if (!entitas) return { ok: false, teks: tr('Sebutkan satu nama entitas atau profil yang lengkap.'), aksi: [] };
    const jenis = String(args.jenis || '').trim().toLowerCase();
    const profilOnly = jenis === 'profil';
    const namaOnly = ['nama', 'artist', 'alias'].includes(jenis);
    const ref = bacaReferensiEntitas(entitas, { profilOnly, namaOnly });
    if (ref.galat) {
      const pesan = ref.galat === 'platform'
        ? tr('Sebutkan ID atau handle profil yang valid untuk platform tersebut.')
        : ref.galat === 'tautan'
          ? tr('Relasi hanya menerima nama entitas atau profil, bukan alamat tautan.')
          : tr('Sebutkan satu nama entitas atau profil yang lengkap.');
      return { ok: false, teks: pesan, aksi: [] };
    }
    const halaman = klampHalamanRelasi(args.halaman);
    const langkah = klampLangkahRelasi(args.langkah);
    const di = kutipAmanRelasi(args.di_catatan);
    const q = { kunci: ref.kunci, ref, halaman, catatan: di || null, langkah, jenis: jenis || 'entitas' };
    /* Pesan sintetis mengikuti urutan parser bacaKueriRelasi (halaman →
       langkah → di catatan) agar jawaban klarifikasi 19K.17 dapat
       menjalankan ulang kueri asli dari pesanAsal yang tersimpan. */
    const awalan = profilOnly ? 'profil ' : namaOnly ? 'nama ' : '';
    let pesanSintetis = `Cari relasi ${awalan}${entitas}`;
    if (di) pesanSintetis += ` di catatan "${di}"`;
    if (langkah > 1) pesanSintetis += ` sampai ${langkah} langkah`;
    if (halaman > 1) pesanSintetis += ` halaman ${halaman}`;
    return petakanHasilRelasi(await jalankanKueriRelasi(q, null, pesanSintetis));
  },
});

daftar({
  id: 'catatan_jalur_relasi',
  nama: 'Jalur Relasi',
  kategori: 'catatan',
  deskripsi: 'Menelusuri jalur relasi eksplisit dari satu entitas ke entitas lain. Arah deklarasi asli dipertahankan; langkah mundur ditandai panah terbalik. Jawaban identik dengan perintah chat Jalur relasi. Tidak ditemukan berarti tidak dikarang.',
  destruktif: false,
  params: { dari: 'string', ke: 'string', di_catatan: 'string?' },
  async jalankan(args = {}) {
    const dari = String(args.dari || '').trim();
    const ke = String(args.ke || '').trim();
    if (!dari || !ke) return { ok: false, teks: tr('Sebutkan dua rujukan entitas yang berbeda untuk jalur relasi.'), aksi: [] };
    const rDari = bacaReferensiEntitas(dari);
    const rKe = bacaReferensiEntitas(ke);
    if (rDari.galat || rKe.galat) {
      const galat = rDari.galat === 'platform' || rKe.galat === 'platform' ? 'platform'
        : rDari.galat === 'tautan' || rKe.galat === 'tautan' ? 'tautan' : 'jalur';
      const pesan = galat === 'platform'
        ? tr('Sebutkan ID atau handle profil yang valid untuk platform tersebut.')
        : galat === 'tautan'
          ? tr('Relasi hanya menerima nama entitas atau profil, bukan alamat tautan.')
          : tr('Sebutkan dua rujukan entitas yang berbeda untuk jalur relasi.');
      return { ok: false, teks: pesan, aksi: [] };
    }
    if (rDari.profil && rDari.kunci === rKe.kunci) {
      return { ok: false, teks: tr('Sebutkan dua rujukan entitas yang berbeda untuk jalur relasi.'), aksi: [] };
    }
    const di = kutipAmanRelasi(args.di_catatan);
    const q = { jalur: { dari: rDari, ke: rKe }, halaman: 1, catatan: di || null, jenis: 'jalur-entitas' };
    const pesanSintetis = `Jalur relasi "${dari}" ke "${ke}"${di ? ` di catatan "${di}"` : ''}`;
    return petakanHasilRelasi(await jalankanKueriRelasi(q, null, pesanSintetis));
  },
});

daftar({
  id: 'catatan_konflik_relasi',
  nama: 'Konflik Relasi',
  kategori: 'catatan',
  deskripsi: 'Menampilkan pasangan entitas yang pernyataan relasinya bertentangan antar catatan beserta semua varian dan sumbernya. Tidak ada varian yang dipilih sebagai kebenaran. Jawaban identik dengan perintah chat Cari konflik relasi.',
  destruktif: false,
  params: { di_catatan: 'string?', halaman: 'number?' },
  async jalankan(args = {}) {
    const halaman = klampHalamanRelasi(args.halaman);
    const di = kutipAmanRelasi(args.di_catatan);
    const q = { konflik: true, halaman, catatan: di || null };
    let pesanSintetis = 'Cari konflik relasi';
    if (di) pesanSintetis += ` di catatan "${di}"`;
    if (halaman > 1) pesanSintetis += ` halaman ${halaman}`;
    return petakanHasilRelasi(await jalankanKueriRelasi(q, null, pesanSintetis));
  },
});

daftar({
  id: 'catatan_ringkas',
  nama: 'Ringkas Catatan',
  kategori: 'catatan',
  deskripsi: 'Membuat ringkasan cepat dari catatan berdasarkan judul atau catatan terbaru.',
  destruktif: false,
  params: { kueri: 'string?' },
  async jalankan({ kueri = '' }) {
    let target = null;
    if (kueri && kueri.trim()) {
      const hasil = cariVaultLokal(kueri, { batasCatatan: 2, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
      if (hasil.catatan[0]) target = findNote(hasil.catatan[0].id);
    } else {
      const buka = state.openId ? findNote(state.openId) : null;
      if (buka && catatanTerlihat(buka)) target = buka;
      else target = (state.notes || []).find(n => catatanTerlihat(n) && !n.archived) || null;
    }
    if (!target || !catatanTerlihat(target)) {
      return { ok: false, teks: tr('Belum ada catatan yang bisa diringkas.') };
    }
    const ringkas = ringkasTeksCatatan(target, 3);
    const judul = target.title || tr('Tanpa judul');
    return {
      ok: true,
      teks: ringkas
        ? `${tr('Ringkasan "{judul}":', { judul })}\n\n${ringkas}`
        : tr('Catatan "{judul}" masih kosong sehingga belum bisa diringkas.', { judul }),
      aksi: [{ jenis: 'buka-catatan', target: target.id, label: tr('Buka "{judul}"', { judul }) }],
    };
  },
});

daftar({
  id: 'catatan_hapus',
  nama: 'Hapus Catatan (ke Sampah)',
  kategori: 'catatan',
  deskripsi: 'Memindahkan sebuah catatan ke Sampah. Aksi destruktif — wajib konfirmasi pengguna.',
  destruktif: true,
  params: { kueri: 'string', noteId: 'string?' },
  ringkasKonfirmasi({ kueri = '', noteId = '' }) {
    const n = noteId ? findNote(noteId) : null;
    if (n && catatanTerlihat(n)) {
      return tr('Pindahkan catatan "{judul}" ke Sampah?', { judul: n.title || tr('Tanpa judul') });
    }
    const hasil = cariVaultLokal(kueri, { batasCatatan: 1, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
    const target = hasil.catatan[0];
    return target
      ? tr('Pindahkan catatan "{judul}" ke Sampah?', { judul: target.judul })
      : tr('Pindahkan catatan yang cocok dengan "{kueri}" ke Sampah?', { kueri });
  },
  async jalankan({ kueri = '', noteId = '' }) {
    let target = noteId ? findNote(noteId) : null;
    if (!target && kueri) {
      const hasil = cariVaultLokal(kueri, { batasCatatan: 1, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
      if (hasil.catatan[0]) target = findNote(hasil.catatan[0].id);
    }
    if (!target || !catatanTerlihat(target)) {
      return { ok: false, teks: tr('Catatan yang ingin dihapus tidak ditemukan.') };
    }
    const judul = target.title || tr('Tanpa judul');
    const blokSebelumHapus = klonBlokCatatan(target.blocks);
    hapusNoteDariList(target.id);
    catatRiwayatCatatan({ noteId: target.id, judul, label: tr('Hapus catatan "{judul}"', { judul }) }, blokSebelumHapus, []);
    return {
      ok: true,
      teks: tr('Catatan "{judul}" dipindahkan ke Sampah. Kamu masih bisa memulihkannya dari layar Sampah.', { judul }),
      aksi: [{ jenis: 'buka-layar', target: 'trash', label: tr('Buka Sampah') }],
    };
  },
});

/* ── 3. KALENDER & TUGAS ────────────────────────────────────────────────── */

daftar({
  id: 'kalender_tambah_agenda',
  nama: 'Tambah Agenda Kalender',
  kategori: 'kalender',
  deskripsi: 'Menambahkan agenda baru ke Kalender Hara pada tanggal dan jam tertentu.',
  destruktif: false,
  params: { judul: 'string', tanggalIso: 'YYYY-MM-DD', jam: 'HH:MM?', durasiMenit: 'number?' },
  async jalankan({ judul = '', tanggalIso = '', jam = '', durasiMenit = 60 }) {
    const j = String(judul || '').trim();
    if (!j) return { ok: false, teks: tr('Sebutkan nama agenda yang ingin dijadwalkan.') };
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(tanggalIso) ? tanggalIso : geserIsoHari(0);
    const zona = zonaLokal();
    let acara = null;
    if (jam && /^\d{2}:\d{2}$/.test(jam)) {
      const mulai = timestampDariDinding(iso, jam, zona);
      const durasi = Math.max(15, Math.min(720, Number(durasiMenit) || 60));
      const selesai = mulai !== null ? mulai + durasi * 60 * 1000 : null;
      if (mulai !== null && selesai !== null) {
        acara = normalisasiAcara({
          judul: j, sepanjangHari: false, mulai, selesai, zonaWaktu: zona, kategori: 'personal',
        });
      }
    }
    if (!acara) {
      acara = normalisasiAcara({
        judul: j, sepanjangHari: true, tanggalMulai: iso, tanggalAkhir: iso, zonaWaktu: zona, kategori: 'personal',
      });
    }
    if (!acara) return { ok: false, teks: tr('Gagal menyusun data agenda.') };
    if (!Array.isArray(state.acaraKalender)) state.acaraKalender = [];
    let bentrok = null;
    if (!acara.sepanjangHari && Number.isFinite(acara.mulai) && Number.isFinite(acara.selesai)) {
      bentrok = state.acaraKalender.find(a => !a.sepanjangHari && Number.isFinite(a.mulai) && Number.isFinite(a.selesai)
        && a.mulai < acara.selesai && acara.mulai < a.selesai) || null;
    }
    state.acaraKalender.push(acara);
    save();
    try { jadwalkanPengingatKalender(); } catch { /* aman di lingkungan test */ }
    const teksDasar = jam
      ? tr('Agenda "{judul}" dijadwalkan pada {tanggal} pukul {jam}.', { judul: j, tanggal: iso, jam })
      : tr('Agenda "{judul}" dijadwalkan pada {tanggal} (sepanjang hari).', { judul: j, tanggal: iso });
    return {
      ok: true,
      acaraId: acara.id,
      teks: bentrok
        ? `${teksDasar} ${tr('Peringatan: agenda ini bentrok dengan "{judul}".', { judul: bentrok.judul || '' })}`
        : teksDasar,
      aksi: [{ jenis: 'buka-layar', target: 'task', label: tr('Buka Kalender & Tugas') }],
    };
  },
});

daftar({
  id: 'kalender_lihat_jadwal',
  nama: 'Lihat Jadwal Kalender & Tugas',
  kategori: 'kalender',
  deskripsi: 'Menampilkan agenda kalender dan tugas terbuka untuk hari ini, besok, atau 7 hari ke depan.',
  destruktif: false,
  params: { rentang: 'hari_ini | besok | minggu' },
  async jalankan({ rentang = 'hari_ini' }, ctx) {
    const kini = ctx?.sekarang instanceof Date ? ctx.sekarang : new Date();
    const bagian = [];
    if (rentang === 'minggu') {
      let total = 0;
      for (let i = 0; i < 7; i++) {
        const iso = geserIsoHari(i, kini);
        const list = agendaPadaTanggal(iso);
        if (list.length) {
          total += list.length;
          bagian.push(`**${iso}**\n` + list.map(a => `• ${a.judul} (${a.waktuLabel})`).join('\n'));
        }
      }
      if (!total) bagian.push(tr('Tidak ada agenda kalender selama 7 hari ke depan.'));
    } else {
      const iso = geserIsoHari(rentang === 'besok' ? 1 : 0, kini);
      const list = agendaPadaTanggal(iso);
      const judulRentang = rentang === 'besok' ? tr('Jadwal besok ({tanggal}):', { tanggal: iso }) : tr('Jadwal hari ini ({tanggal}):', { tanggal: iso });
      if (list.length) {
        bagian.push(`${judulRentang}\n` + list.map(a => `• **${a.judul}** — ${a.waktuLabel}${a.lokasi ? ` · ${a.lokasi}` : ''}`).join('\n'));
      } else {
        bagian.push(rentang === 'besok'
          ? tr('Belum ada agenda kalender untuk besok ({tanggal}).', { tanggal: iso })
          : tr('Belum ada agenda kalender untuk hari ini ({tanggal}).', { tanggal: iso }));
      }
    }

    const tugas = daftarTugasTerbuka({ termasukSelesai: false });
    if (tugas.length) {
      bagian.push(`\n${tr('Tugas terbuka ({jumlah}):', { jumlah: tugas.length })}\n` +
        tugas.slice(0, 5).map(t => `• [ ] ${t.teks} _(${t.noteJudul})_`).join('\n'));
    }

    return {
      ok: true,
      teks: bagian.join('\n'),
      aksi: [{ jenis: 'buka-layar', target: 'task', label: tr('Buka Kalender & Tugas') }],
    };
  },
});

daftar({
  id: 'tugas_tambah',
  nama: 'Tambah Tugas (To-Do)',
  kategori: 'kalender',
  deskripsi: 'Menambahkan item tugas baru (dengan tenggat opsional) ke catatan tugas Hara.',
  destruktif: false,
  params: { teks: 'string', tanggalIso: 'YYYY-MM-DD?', jam: 'HH:MM?' },
  async jalankan({ teks = '', tanggalIso = '', jam = '' }) {
    const isi = String(teks || '').trim();
    if (!isi) return { ok: false, teks: tr('Sebutkan isi tugas yang ingin ditambahkan.') };
    let awalan = '';
    if (tanggalIso && /^\d{4}-\d{2}-\d{2}$/.test(tanggalIso)) {
      awalan = tanggalIso + (jam && /^\d{2}:\d{2}$/.test(jam) ? ` ${jam}` : '');
    }
    const baris = awalan ? `${awalan} ${isi}` : isi;
    /* Cari catatan "Daftar Tugas" yang ada agar tugas tidak tercecer. */
    let target = (state.notes || []).find(n => catatanTerlihat(n) && !n.archived && /^(daftar tugas|to-?do|tasks?)$/i.test((n.title || '').trim()));
    if (!target) {
      target = makeNote({
        title: tr('Daftar Tugas'),
        blocks: [makeBlock({ type: 'todo', content: esc(baris) })],
      });
      state.notes.unshift(target);
    } else {
      if (!Array.isArray(target.blocks)) target.blocks = [];
      target.blocks.push(makeBlock({ type: 'todo', content: esc(baris) }));
      target.updated = Date.now();
    }
    save();
    return {
      ok: true,
      teks: awalan
        ? tr('Tugas "{isi}" ditambahkan dengan tenggat {tenggat}.', { isi, tenggat: awalan })
        : tr('Tugas "{isi}" berhasil ditambahkan ke "{judul}".', { isi, judul: target.title }),
      aksi: [
        { jenis: 'buka-layar', target: 'task', label: tr('Lihat Tugas') },
        { jenis: 'buka-catatan', target: target.id, label: target.title },
      ],
    };
  },
});

daftar({
  id: 'tugas_selesai',
  nama: 'Tandai Tugas Selesai',
  kategori: 'kalender',
  deskripsi: 'Menandai item to-do yang cocok sebagai selesai.',
  destruktif: false,
  params: { kueri: 'string' },
  async jalankan({ kueri = '' }) {
    const hasil = cariVaultLokal(kueri, { batasCatatan: 0, batasAgenda: 0, batasTugas: 5, batasLagu: 0 });
    const terbuka = hasil.tugas.find(x => !x.selesai);
    if (!terbuka) {
      return { ok: false, teks: tr('Tidak menemukan tugas terbuka yang cocok dengan "{kueri}".', { kueri }) };
    }
    const n = findNote(terbuka.noteId);
    const blok = n?.blocks?.find(b => b.id === terbuka.blockId);
    if (!blok) return { ok: false, teks: tr('Tugas tidak ditemukan di catatan.') };
    blok.meta = { ...(blok.meta || {}), checked: true, done: Date.now() };
    n.updated = Date.now();
    save();
    return {
      ok: true,
      teks: tr('Mantap! Tugas "{isi}" sudah ditandai selesai.', { isi: terbuka.teks }),
      aksi: [{ jenis: 'buka-catatan', target: n.id, label: terbuka.noteJudul }],
    };
  },
});

/* ── 4. NAVIGASI, SISTEM, KALKULATOR, & RINGKASAN ───────────────────────── */

daftar({
  id: 'navigasi_buka',
  nama: 'Buka Layar Hara',
  kategori: 'sistem',
  deskripsi: 'Membuka fitur atau layar mana saja di dalam Hara (Beranda, Catatan, Musik, Studio Foto, Studio Piksel, Renamer, Pengaturan, dll).',
  destruktif: false,
  params: { layar: 'string' },
  async jalankan({ layar = 'home' }) {
    const info = LAYAR_INFO[layar];
    if (!info) {
      return { ok: false, teks: tr('Layar "{layar}" tidak dikenal.', { layar }) };
    }
    try { go(layar); } catch { /* kegagalan diverifikasi lewat layar aktif di bawah */ }
    if (layarAktifSekarang !== layar) {
      return { ok: false, teks: tr('Layar "{nama}" tidak dapat dibuka saat ini.', { nama: tr(info.nama) }) };
    }
    return {
      ok: true,
      layar,
      teks: tr('Membuka layar {nama}.', { nama: tr(info.nama) }),
      aksi: [{ jenis: 'buka-layar', target: layar, label: tr('Buka {nama}', { nama: tr(info.nama) }) }],
    };
  },
});

daftar({
  id: 'sistem_tema',
  nama: 'Ubah Tema Terang / Gelap',
  kategori: 'sistem',
  deskripsi: 'Mengubah tema aplikasi Hara ke mode gelap, mode terang, atau menukarnya.',
  destruktif: false,
  params: { mode: 'dark | light | toggle' },
  async jalankan({ mode = 'toggle' }) {
    const modeNorm = String(mode || 'toggle').toLowerCase();
    if (!['dark', 'light', 'toggle'].includes(modeNorm)) {
      return { ok: false, teks: tr('Mode tema tidak dikenal. Pilihan: dark, light, toggle.') };
    }
    mode = modeNorm;
    let akhir = modeSekarang();
    if (mode === 'toggle') {
      akhir = toggleTema();
    } else if (mode === 'dark' || mode === 'light') {
      if (modeSekarang() !== mode) akhir = toggleTema();
      else terapkanTema();
    }
    return {
      ok: true,
      mode: akhir,
      teks: akhir === 'dark' ? tr('Tema Hara diubah ke mode gelap.') : tr('Tema Hara diubah ke mode terang.'),
    };
  },
});

daftar({
  id: 'sistem_bahasa',
  nama: 'Ubah Bahasa Antarmuka',
  kategori: 'sistem',
  deskripsi: 'Mengganti bahasa antarmuka Hara ke Indonesia (id), Inggris (en), atau Jepang (ja).',
  destruktif: false,
  params: { bahasa: 'id | en | ja' },
  async jalankan({ bahasa = 'id' }) {
    if (!['id', 'en', 'ja'].includes(bahasa)) {
      return { ok: false, teks: tr('Bahasa tidak dikenal. Pilihan: id, en, ja.') };
    }
    const kode = bahasa;
    const berhasil = await setBahasa(kode);
    if (!berhasil) {
      return { ok: false, teks: tr('Bahasa gagal diubah. Coba lagi dari Pengaturan.') };
    }
    try { terjemahStatis(document); } catch { /* lingkungan non-DOM */ }
    const label = kode === 'id' ? 'Bahasa Indonesia' : (kode === 'en' ? 'English' : '日本語');
    return {
      ok: true,
      bahasa: bahasaSekarang(),
      teks: tr('Bahasa antarmuka diubah ke {bahasa}.', { bahasa: label }),
      segarLayar: true,
    };
  },
});

daftar({
  id: 'kalkulator',
  nama: 'Kalkulator Presisi',
  kategori: 'utilitas',
  deskripsi: 'Menghitung operasi matematika secara presisi dan offline.',
  destruktif: false,
  params: { ekspresi: 'string' },
  async jalankan({ ekspresi = '' }) {
    const hasil = hitungEkspresiAman(ekspresi);
    if (hasil === null) {
      return { ok: false, teks: tr('Ekspresi matematika "{ekspresi}" belum bisa dihitung.', { ekspresi }) };
    }
    return {
      ok: true,
      hasil,
      teks: `\`${ekspresi}\` = **${formatAngka(hasil)}**`,
    };
  },
});

daftar({
  id: 'hara_ringkasan',
  nama: 'Ringkasan Harian & Statistik Hara',
  kategori: 'konteks',
  deskripsi: 'Menyajikan ringkasan agenda hari ini, tugas terbuka, musik yang diputar, dan statistik lokal.',
  destruktif: false,
  params: {},
  async jalankan(_args, ctx) {
    const lc = ctx?.livingContext || kumpulkanLivingContext();
    const baris = [
      `**${tr('Ringkasan Hari Ini')}** (${lc.waktuIso} · ${lc.jamLabel})`,
    ];
    if (lc.agendaHariIni.length) {
      baris.push(`\n• **${tr('Agenda hari ini')} (${lc.agendaHariIni.length}):** ` +
        lc.agendaHariIni.slice(0, 3).map(a => `${a.judul} (${a.waktuLabel})`).join(', '));
    } else {
      baris.push(`\n• **${tr('Agenda hari ini')}:** ${tr('kosong, waktumu cukup leluasa.')}`);
    }
    baris.push(`• **${tr('Tugas terbuka')}:** ${lc.tugasAktif.length}` +
      (lc.tugasAktif.length ? ` — ${lc.tugasAktif.slice(0, 2).map(x => x.teks).join('; ')}` : ''));
    if (lc.musikAktif) {
      baris.push(`• **${tr('Musik')}:** ${lc.musikAktif.bermain ? '▶' : '⏸'} ${lc.musikAktif.judul}`);
    }
    if (lc.moodHariIni) {
      baris.push(`• **${tr('Mood hari ini')}:** ${lc.moodHariIni}`);
    }
    baris.push(`• **${tr('Pustaka lokal')}:** ${lc.statistik.catatan} ${tr('catatan')} · ${lc.statistik.agendaTotal} ${tr('agenda')} · ${lc.statistik.lagu} ${tr('lagu')}`);
    return {
      ok: true,
      teks: baris.join('\n'),
      aksi: [
        { jenis: 'buka-layar', target: 'task', label: tr('Buka Kalender & Tugas') },
        { jenis: 'buka-layar', target: 'notes', label: tr('Buka Catatan') },
      ],
    };
  },
});

/* ── 7. MODE ONLINE OPSIONAL (WEB SEARCH PUBLIK — OFF BY DEFAULT) ───────── */

daftar({
  id: 'web_search',
  nama: 'Pencarian Web Publik',
  kategori: 'web',
  deskripsi: 'Cari info terbaru di web publik (hanya aktif jika pengguna menyalakan Mode Online Opsional).',
  destruktif: false,
  params: { kueri: 'kata kunci pencarian publik', batas: '1..6 (opsional)' },
  async jalankan({ kueri = '', batas = 4 } = {}) {
    const res = await cariWebPublik(kueri, { batas });
    if (!res.ok) {
      return {
        ok: false,
        teks: res.diblokirOffline
          ? tr('Mode Online sedang dimatikan (Offline Murni). Nyalakan Online Search di Karakter & Privasi bila kamu mengizinkan pencarian web.')
          : (res.pesan || tr('Pencarian web belum berhasil.')),
        aksi: res.diblokirOffline ? [{ jenis: 'aktifkan-web', target: 'minta', label: tr('Aktifkan Cari Web') }] : [],
      };
    }
    if (!res.sumber.length) {
      return { ok: true, teks: tr('Tidak ditemukan hasil web publik untuk "{kueri}".', { kueri }), sumberWeb: [], aksi: [] };
    }
    const baris = [tr('Hasil pencarian web untuk **"{kueri}"**:', { kueri })];
    res.sumber.forEach((s, i) => {
      baris.push(`${i + 1}. **${s.judul}** _(${s.domain})_${s.cuplikan ? ` — ${s.cuplikan}` : ''}`);
    });
    return {
      ok: true,
      teks: baris.join('\n'),
      sumberWeb: res.sumber,
      aksi: [],
    };
  },
});

daftar({
  id: 'baca_halaman',
  nama: 'Baca Ringkas Halaman Web',
  kategori: 'web',
  deskripsi: 'Membaca cuplikan teks dari satu tautan web publik (hanya saat Mode Online aktif).',
  destruktif: false,
  params: { url: 'URL https:// publik' },
  async jalankan({ url = '' } = {}) {
    const res = await bacaHalamanWeb(url, { maksKarakter: 2200 });
    if (!res.ok) {
      return { ok: false, teks: res.pesan || tr('Gagal membaca halaman web.'), aksi: [] };
    }
    return {
      ok: true,
      teks: `${tr('Cuplikan halaman')} (${res.url}):\n${res.teks.slice(0, 900)}`,
      sumberWeb: [{ judul: res.url, url: res.url, domain: new URL(res.url).hostname, cuplikan: res.teks.slice(0, 180) }],
      aksi: [],
    };
  },
});

/* ── 6. EKSPANSİ EKOSISTEM PENUH (TAHAP 2: CATATAN PRO, KALENDER, FOKUS, BERANDA, MUSIK DJ, & VAULT) ── */

daftar({
  id: 'catatan_baca',
  nama: 'Baca Isi Penuh Catatan',
  kategori: 'catatan',
  deskripsi: 'Membaca isi teks lengkap sebuah catatan berdasarkan judul/kueri atau noteId (menghormati privasi catatan terkunci).',
  destruktif: false,
  params: { kueri: 'string', noteId: 'string?' },
  async jalankan({ kueri = '', noteId = '' }) {
    let target = noteId ? findNote(noteId) : null;
    if (!target && kueri) {
      const hasil = cariVaultLokal(kueri, { batasCatatan: 1, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
      if (hasil.catatan[0]) target = findNote(hasil.catatan[0].id);
    }
    if (!target || !catatanTerlihat(target)) {
      return { ok: false, teks: tr('Catatan "{kueri}" tidak ditemukan atau sedang terkunci.', { kueri: kueri || noteId }) };
    }
    const judul = target.title || tr('Tanpa judul');
    const isiPenuh = teksCatatan(target).trim();
    const cuplikan = isiPenuh.slice(0, 3200);
    return {
      ok: true,
      teks: cuplikan
        ? `${tr('Isi catatan "{judul}"', { judul })}:\n\n${cuplikan}${isiPenuh.length > 3200 ? '…' : ''}`
        : tr('Catatan "{judul}" masih kosong.', { judul }),
      aksi: [{ jenis: 'buka-catatan', target: target.id, label: tr('Buka "{judul}"', { judul }) }],
    };
  },
});

daftar({
  id: 'catatan_edit',
  nama: 'Edit / Sisip Blok Catatan',
  kategori: 'catatan',
  deskripsi: 'Mengubah judul catatan atau menyisipkan isi Markdown kaya (heading, todo, list, tabel, callout, toggle, math, chart, diagram) ke catatan yang sudah ada. Dilengkapi Media Guard (blok gambar/audio/file/tabel/diagram terlindungi) & Undo 1-ketuk.',
  destruktif: false,
  params: {
    kueri: 'string?',
    judulBaru: 'string?',
    isiMarkdown: 'string?',
    mode: 'tambah|ganti?',
    noteId: 'string?',
    timpaMedia: 'boolean?',
  },
  async jalankan({ kueri = '', judulBaru = '', isiMarkdown = '', mode = 'tambah', noteId = '', timpaMedia = false }) {
    let target = noteId ? findNote(noteId) : (state.activeNoteId ? findNote(state.activeNoteId) : null);
    if ((!target || !catatanTerlihat(target)) && kueri) {
      const hasil = cariVaultLokal(kueri, { batasCatatan: 1, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
      if (hasil.catatan[0]) target = findNote(hasil.catatan[0].id);
    } else if (kueri && !noteId) {
      const hasil = cariVaultLokal(kueri, { batasCatatan: 1, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
      if (hasil.catatan[0]) target = findNote(hasil.catatan[0].id);
    }
    if (!target || !catatanTerlihat(target)) {
      return { ok: false, teks: tr('Catatan yang ingin diedit tidak ditemukan atau sedang terkunci.') };
    }
    const snapJudul = target.title;
    const snapBlok = klonBlokCatatan(target.blocks);
    const snapWaktu = target.updatedAt;
    const targetId = target.id;
    let jumlahMediaDijaga = 0;

    if (judulBaru && String(judulBaru).trim()) {
      target.title = String(judulBaru).trim().slice(0, 120);
    }
    if (isiMarkdown && String(isiMarkdown).trim()) {
      const blokBaru = markdownKeBlokCatatan(String(isiMarkdown));
      if (mode === 'ganti') {
        const mediaLama = !timpaMedia
          ? (target.blocks || []).filter(b => BLOK_TERLINDUNGI.has(b?.type))
          : [];
        jumlahMediaDijaga = mediaLama.length;
        target.blocks = blokBaru.length ? [...blokBaru, ...mediaLama] : target.blocks;
      } else {
        target.blocks.push(...blokBaru);
      }
    }
    target.updatedAt = Date.now();
    const lama={title:snapJudul,blocks:snapBlok,updatedAt:snapWaktu};
    const versi=JSON.stringify(target);
    const sesuai=()=>findNote(targetId)===target && JSON.stringify(target)===versi;
    if (!await simpanTahan()) {
      if (sesuai()) Object.assign(target,lama);
      return {ok:false,teks:tr('Penyimpanan gagal. Periksa kembali catatanmu.')};
    }
    if (!sesuai() || !catatanTerlihat(target)) return {ok:false,teks:tr('Catatan berubah saat disimpan. Periksa hasilnya.')};
    const judul = target.title || tr('Tanpa judul');
    catatUndoAgen(tr('Edit catatan "{judul}"', { judul }), pemulihCatatan(target,lama));
    /* 22.11: perubahan judul lewat tool ikut tercatat sebagai baris digest
       (snapJudul sudah diambil sebelum mutasi) — sama seperti jalur presisi. */
    catatRiwayatCatatan({ noteId: targetId, judul: target.title, label: tr('Edit catatan "{judul}"', { judul }) }, snapBlok, target.blocks, barisPerubahanJudul(snapJudul, target.title));
    const infoGuard = jumlahMediaDijaga > 0
      ? ` ${tr('({n} blok media/kaya tetap dilindungi).', { n: jumlahMediaDijaga })}`
      : '';
    return {
      ok: true,
      teks: `${tr('Catatan "{judul}" berhasil diperbarui.', { judul })}${infoGuard}`,
      aksi: [{ jenis: 'buka-catatan', target: target.id, label: tr('Buka "{judul}"', { judul }) }],
    };
  },
});

daftar({
  id: 'catatan_baca_struktur',
  nama: 'Baca Struktur Blok Catatan',
  kategori: 'catatan',
  deskripsi: 'Membaca peta bernomor seluruh blok catatan (heading, paragraf, todo, tabel, gambar, audio, file, callout, diagram, dll.) dengan paginasi. Gunakan ini sebelum melakukan edit bedah per-blok pada catatan panjang atau kompleks.',
  destruktif: false,
  params: { kueri: 'string?', noteId: 'string?', mulai: 'number?', batas: 'number?' },
  async jalankan({ kueri = '', noteId = '', mulai = 0, batas = 40 } = {}) {
    let target = noteId ? findNote(noteId) : null;
    if (!target && !noteId && kueri) {
      const hasil = cariVaultLokal(kueri, { batasCatatan: 1, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
      if (hasil.catatan[0]) target = findNote(hasil.catatan[0].id);
    }
    if (!target && !noteId && !kueri && state.activeNoteId) target = findNote(state.activeNoteId);
    if (!target || !catatanTerlihat(target)) {
      return { ok: false, teks: tr('Catatan tidak ditemukan atau sedang terkunci.') };
    }
    const peta = ringkasStrukturBlokCatatan(target, { mulai, batas });
    const judul = target.title || tr('Tanpa judul');
    const tajuk = tr('Struktur "{judul}" ({total} blok · {terlindungi} blok media/kaya dilindungi · menampilkan #{mulai}–#{akhir}):', {
      judul,
      total: peta.totalBlok,
      terlindungi: peta.jumlahTerlindungi,
      mulai: peta.mulai,
      akhir: Math.max(peta.mulai, peta.akhir - 1),
    });
    const lanjut = peta.masihAda
      ? `\n\n${tr('Masih ada blok berikutnya — panggil lagi dengan mulai={n}.', { n: peta.akhir })}`
      : '';
    return {
      ok: true,
      teks: `${tajuk}\n${peta.baris.join('\n')}${lanjut}`,
      data: { noteId: target.id, ...peta },
      aksi: [{ jenis: 'buka-catatan', target: target.id, label: tr('Buka "{judul}"', { judul }) }],
    };
  },
});

let drafBlok;
const versiBlok = n => JSON.stringify([n.title, n.updatedAt, n.blocks]);
const blokBatal = () => ({ok:false, teks:tr('Pratinjau kedaluwarsa atau catatan berubah. Belum diterapkan.')});
export function batalBlok(token) {
  if (drafBlok?.token === token) drafBlok = null;
}

// Ikat persetujuan ke isi saat pratinjau, bukan indeks yang bisa bergeser.
export function aktifBlok(token) {
  return !!drafBlok && token===drafBlok.token && Date.now()<=drafBlok.akhir;
}
function siapkanBlok(tool, args) {
  if (!args || (args.kueri != null && typeof args.kueri !== 'string')) return blokBatal();
  const {noteId, kueri, aksi, indeks, indeksTujuan, isiMarkdown} = args;
  const cocok = noteId ? [findNote(noteId)] : kueri?.trim()
    ? state.notes.filter(n => catatanTerlihat(n) && n.title?.trim().toLowerCase() === kueri.trim().toLowerCase())
    : [findNote(state.activeNoteId)];
  const n = cocok[0];
  if (cocok.length !== 1 || !n || !catatanTerlihat(n) || !Array.isArray(n.blocks))
    return {ok:false, teks:tr('Catatan tidak ditemukan atau sedang terkunci.')};
  if (!['ubah','hapus','sisip_setelah','rapikan_todo','pindah'].includes(aksi)) return blokBatal();
  const valid = i => Number.isInteger(i) && i >= 0 && i < n.blocks.length;
  if (aksi !== 'rapikan_todo' && !valid(indeks) && !(aksi==='sisip_setelah' && indeks===-1)) return blokBatal();
  if (aksi==='pindah' && !valid(indeksTujuan)) return blokBatal();
  if (['ubah','hapus'].includes(aksi) && BLOK_TERLINDUNGI.has(n.blocks[indeks]?.type))
    return {ok:false, teks:'Media Guard: '+tr('Blok ini dilindungi.')};
  if (['ubah','sisip_setelah'].includes(aksi) && (typeof isiMarkdown!=='string' || !isiMarkdown.trim() || isiMarkdown.length>5000)) return blokBatal();
  const token = crypto.randomUUID();
  drafBlok = {token, n, versi:versiBlok(n), akhir:Date.now()+300000,
    args:{noteId:n.id, aksi, indeks, indeksTujuan, isiMarkdown}};
  const posisi = aksi==='rapikan_todo' ? '' : ` #${indeks}` + (aksi==='pindah' ? ` → #${indeksTujuan}` : '');
  setTimeout(() => batalBlok(token), 300000).unref?.();
  const label = {ubah:'Ubah blok',hapus:'Hapus blok',pindah:'Pindahkan blok',
    sisip_setelah:'Sisipkan setelah blok',rapikan_todo:'Urutkan tugas dan hapus duplikat'};
  const ringkasan = `${tr(label[aksi])}${posisi} · ${String(n.title || tr('Tanpa judul')).slice(0,100)}`;
  const isi = ['ubah','sisip_setelah'].includes(aksi) ? `\n${isiMarkdown}` : '';
  return {ok:true,butuhKonfirmasi:true,teks:ringkasan+isi,aksi:[],
    konfirmasi:{tool:tool.id,args:{token},ringkasan,status:'menunggu'}};
}

daftar({
  id: 'catatan_edit_blok',
  nama: 'Edit Bedah Per-Blok Catatan',
  kategori: 'catatan',
  deskripsi: 'Operasi presisi pada blok catatan tanpa menyentuh blok lain atau gambar/audio/tabel. Aksi: "ubah" (ganti blok indeks), "sisip_setelah" (sisipkan blok kaya setelah indeks, -1 untuk paling atas), "hapus", "pindah" (indeks -> indeksTujuan), "rapikan_todo" (deduplikasi & urutkan belum selesai di atas).',
  destruktif: true,
  params: {
    kueri: 'string?',
    noteId: 'string?',
    aksi: 'ubah|sisip_setelah|hapus|pindah|rapikan_todo',
    indeks: 'number?',
    indeksTujuan: 'number?',
    isiMarkdown: 'string?',
  },
  async jalankan({
    kueri = '', noteId = '', aksi = 'sisip_setelah',
    indeks = 0, indeksTujuan = 0, isiMarkdown = '',
  } = {}) {
    const target = findNote(noteId);
    if (!target || !catatanTerlihat(target) || !Array.isArray(target.blocks)) return blokBatal();
    const judul = target.title || tr('Tanpa judul');
    const snapBlok = klonBlokCatatan(target.blocks);
    const snapWaktu = target.updatedAt;
    const targetId = target.id;
    const mode = String(aksi || '').toLowerCase().trim();
    const idx = Number(indeks);

    const simpanUndo = async (ket) => {
      target.updatedAt = Date.now();
      const versi = versiBlok(target);
      const sesuai = () => findNote(targetId) === target && versiBlok(target) === versi;
      if (!await simpanTahan()) {
        if (sesuai()) { target.blocks = snapBlok; target.updatedAt = snapWaktu; }
        throw new Error(tr('Penyimpanan gagal. Periksa kembali catatanmu.'));
      }
      if (!sesuai() || !catatanTerlihat(target)) throw new Error(tr('Catatan berubah saat disimpan. Periksa hasilnya.'));
      catatUndoAgen(ket,pemulihCatatan(target,{blocks:snapBlok,updatedAt:snapWaktu}));
    };

    if (mode === 'rapikan_todo') {
      const lihat = new Set();
      const todoBelum = [];
      const todoSelesai = [];
      const lainnya = [];
      let dihapusDup = 0;
      for (const b of target.blocks) {
        if (b?.type === 'todo') {
          const kunci = String(b.content || '').replace(/<[^>]*>/g, '').trim().toLowerCase();
          if (kunci && lihat.has(kunci)) {
            dihapusDup++;
            continue;
          }
          if (kunci) lihat.add(kunci);
          if (b.meta?.checked) todoSelesai.push(b);
          else todoBelum.push(b);
        } else {
          lainnya.push(b);
        }
      }
      if (!todoBelum.length && !todoSelesai.length) {
        return { ok: false, teks: tr('Catatan "{judul}" tidak memiliki blok to-do untuk dirapikan.', { judul }) };
      }
      target.blocks = [...lainnya, ...todoBelum, ...todoSelesai];
      await simpanUndo(tr('Rapikan to-do "{judul}"', { judul }));
      return {
        ok: true, bukti: bukti('simpan', {catatan:1, blok:target.blocks.length}),
        teks: tr('To-do pada "{judul}" dirapikan: {belum} belum selesai di atas, {selesai} selesai di bawah, {dup} duplikat dihapus. Semua blok media & teks lain utuh.', {
          judul, belum: todoBelum.length, selesai: todoSelesai.length, dup: dihapusDup,
        }),
        aksi: [{ jenis: 'buka-catatan', target: target.id, label: tr('Buka "{judul}"', { judul }) }],
      };
    }

    if (mode === 'sisip_setelah') {
      const blokBaru = markdownKeBlokCatatan(String(isiMarkdown || ''));
      if (!blokBaru.length) {
        return { ok: false, teks: tr('Berikan isiMarkdown yang ingin disisipkan.') };
      }
      const pos = Number.isFinite(idx)
        ? Math.max(0, Math.min(target.blocks.length, idx + 1))
        : target.blocks.length;
      target.blocks.splice(pos, 0, ...blokBaru);
      await simpanUndo(tr('Sisip blok ke "{judul}"', { judul }));
      return {
        ok: true, bukti: bukti('simpan', {catatan:1, blok:target.blocks.length}),
        teks: tr('{n} blok baru disisipkan ke "{judul}" pada posisi #{pos}.', {
          n: blokBaru.length, judul, pos,
        }),
        aksi: [{ jenis: 'buka-catatan', target: target.id, label: tr('Buka "{judul}"', { judul }) }],
      };
    }

    if (!Number.isInteger(idx) || idx < 0 || idx >= target.blocks.length) {
      return {
        ok: false,
        teks: tr('Indeks blok #{idx} di luar jangkauan (catatan memiliki {n} blok, 0–{maks}).', {
          idx: Number.isFinite(idx) ? idx : '?',
          n: target.blocks.length,
          maks: Math.max(0, target.blocks.length - 1),
        }),
      };
    }

    const blokSasaran = target.blocks[idx];
    if ((mode === 'ubah' || mode === 'hapus') && BLOK_TERLINDUNGI.has(blokSasaran?.type)) {
      return {
        ok: false,
        teks: 'Media Guard: '+tr('Blok ini dilindungi.'),
      };
    }

    if (mode === 'ubah') {
      const blokBaru = markdownKeBlokCatatan(String(isiMarkdown || ''));
      if (!blokBaru.length) {
        return { ok: false, teks: tr('Berikan isiMarkdown pengganti untuk blok #{idx}.', { idx }) };
      }
      target.blocks.splice(idx, 1, ...blokBaru);
      await simpanUndo(tr('Ubah blok #{idx} "{judul}"', { idx, judul }));
      return {
        ok: true, bukti: bukti('simpan', {catatan:1, blok:target.blocks.length}),
        teks: tr('Blok #{idx} pada "{judul}" berhasil diperbarui ({n} blok).', { idx, judul, n: blokBaru.length }),
        aksi: [{ jenis: 'buka-catatan', target: target.id, label: tr('Buka "{judul}"', { judul }) }],
      };
    }

    if (mode === 'hapus') {
      target.blocks.splice(idx, 1);
      await simpanUndo(tr('Hapus blok #{idx} "{judul}"', { idx, judul }));
      return {
        ok: true, bukti: bukti('simpan', {catatan:1, blok:target.blocks.length}),
        teks: tr('Blok #{idx} pada "{judul}" telah dihapus (bisa dibatalkan 1-ketuk).', { idx, judul }),
        aksi: [{ jenis: 'buka-catatan', target: target.id, label: tr('Buka "{judul}"', { judul }) }],
      };
    }

    if (mode === 'pindah') {
      const tIdx = Math.max(0, Math.min(target.blocks.length - 1, Number(indeksTujuan) || 0));
      const [diambil] = target.blocks.splice(idx, 1);
      target.blocks.splice(tIdx, 0, diambil);
      await simpanUndo(tr('Pindah blok #{idx} "{judul}"', { idx, judul }));
      return {
        ok: true, bukti: bukti('simpan', {catatan:1, blok:target.blocks.length}),
        teks: tr('Blok #{idx} pada "{judul}" dipindahkan ke posisi #{tujuan}.', { idx, judul, tujuan: tIdx }),
        aksi: [{ jenis: 'buka-catatan', target: target.id, label: tr('Buka "{judul}"', { judul }) }],
      };
    }

    return { ok: false, teks: tr('Aksi blok "{aksi}" tidak dikenal.', { aksi: mode }) };
  },
});

daftar({
  id: 'catatan_tautkan_wikilink',
  nama: 'Tautkan Wikilink Graf Cerdas',
  kategori: 'catatan',
  deskripsi: 'Mencari catatan lain di Vault yang saling terkait (berdasarkan kata kunci/tag) dan menyisipkan tautan [[Judul Catatan]] ke catatan sasaran agar Graf Pengetahuan Hara saling terhubung.',
  destruktif: false,
  params: { kueri: 'string?', noteId: 'string?', batas: 'number?' },
  async jalankan({ kueri = '', noteId = '', batas = 3 } = {}) {
    let target = noteId ? findNote(noteId) : null;
    if (!target && kueri) {
      const hasil = cariVaultLokal(kueri, { batasCatatan: 1, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
      if (hasil.catatan[0]) target = findNote(hasil.catatan[0].id);
    }
    if (!target && state.activeNoteId) target = findNote(state.activeNoteId);
    if (!target || !catatanTerlihat(target)) {
      return { ok: false, teks: tr('Catatan sasaran tidak ditemukan atau terkunci.') };
    }
    const teksTarget = `${target.title || ''} ${teksCatatan(target)}`.toLowerCase();
    const kataTarget = new Set(
      teksTarget.replace(/[^a-z0-9\u00c0-\u024f\u3040-\u30ff\u4e00-\u9faf\s]/gi, ' ')
        .split(/\s+/).filter(w => w.length >= 4)
    );
    const tagTarget = new Set((target.tags || []).map(x => String(x).toLowerCase()));
    const kandidat = (state.notes || [])
      .filter(n => n && n.id !== target.id && catatanTerlihat(n) && (n.title || '').trim())
      .map(n => {
        let skor = 0;
        for (const tg of (n.tags || [])) {
          if (tagTarget.has(String(tg).toLowerCase())) skor += 5;
        }
        const kataLain = `${n.title} ${teksCatatan(n).slice(0, 400)}`.toLowerCase()
          .replace(/[^a-z0-9\u00c0-\u024f\u3040-\u30ff\u4e00-\u9faf\s]/gi, ' ')
          .split(/\s+/).filter(w => w.length >= 4);
        const unik = new Set(kataLain);
        for (const w of unik) if (kataTarget.has(w)) skor += 1;
        return { n, skor };
      })
      .filter(x => x.skor >= 2 && !teksTarget.includes(`[[${x.n.title.toLowerCase()}]]`))
      .sort((a, b) => b.skor - a.skor)
      .slice(0, Math.max(1, Math.min(6, Number(batas) || 3)));

    const judul = target.title || tr('Tanpa judul');
    if (!kandidat.length) {
      return { ok: true, teks: tr('Belum ditemukan catatan terkait baru untuk ditautkan ke "{judul}".', { judul }) };
    }

    const snapBlok = klonBlokCatatan(target.blocks);
    const snapWaktu = target.updatedAt;
    const targetId = target.id;
    const mdTautan = `### ${tr('Tautan Terkait')}\n` + kandidat.map(x => `- [[${x.n.title}]]`).join('\n');
    target.blocks.push(...markdownKeBlokCatatan(mdTautan));
    target.updatedAt = Date.now();
    save();
    catatUndoAgen(tr('Tautkan wikilink ke "{judul}"', { judul }), () => {
      const n = findNote(targetId);
      if (!n) return false;
      n.blocks = snapBlok;
      n.updatedAt = snapWaktu;
      save();
      return true;
    });
    const daftarJudul = kandidat.map(x => `[[${x.n.title}]]`).join(', ');
    return {
      ok: true,
      teks: tr('{n} tautan Graf Pengetahuan ditambahkan ke "{judul}": {daftar}.', {
        n: kandidat.length, judul, daftar: daftarJudul,
      }),
      aksi: [{ jenis: 'buka-catatan', target: target.id, label: tr('Buka "{judul}"', { judul }) }],
    };
  },
});

daftar({
  id: 'catatan_triage_inbox',
  nama: 'Rapikan Inbox Cerdas Catatan',
  kategori: 'catatan',
  deskripsi: 'Merapikan catatan yang masih berada di Inbox Cerdas (keluarkan dari inbox, tambahkan tag/ruang bila diberikan, atau beri laporan catatan Inbox).',
  destruktif: false,
  params: { aksi: 'daftar|rapikan?', tagDefault: 'string?', ruangId: 'string?' },
  async jalankan({ aksi = 'rapikan', tagDefault = '', ruangId = '' } = {}) {
    const inbox = (state.notes || []).filter(n => n && n.inbox && catatanTerlihat(n));
    if (!inbox.length) {
      return { ok: true, teks: tr('Inbox Cerdas sudah bersih — tidak ada catatan menunggu.') };
    }
    if (String(aksi).toLowerCase() === 'daftar') {
      const list = inbox.slice(0, 15).map((n, i) => `${i + 1}. ${n.title || tr('Tanpa judul')}`).join('\n');
      return {
        ok: true,
        teks: `${tr('Ada {n} catatan di Inbox Cerdas:', { n: inbox.length })}\n${list}`,
      };
    }
    const snap = inbox.map(n => ({
      id: n.id,
      inbox: !!n.inbox,
      tags: [...(n.tags || [])],
      tagsManual: [...(n.tagsManual || [])],
      spaceId: n.spaceId,
    }));
    const tBersih = String(tagDefault || '').replace(/^#+/, '').trim().toLowerCase().slice(0, 32);
    for (const n of inbox) {
      n.inbox = false;
      if (tBersih) {
        n.tags = Array.isArray(n.tags) ? n.tags : [];
        n.tagsManual = Array.isArray(n.tagsManual) ? n.tagsManual : [];
        if (!n.tags.includes(tBersih)) n.tags.push(tBersih);
        if (!n.tagsManual.includes(tBersih)) n.tagsManual.push(tBersih);
      }
      if (ruangId && String(ruangId).trim()) n.spaceId = String(ruangId).trim();
      n.updatedAt = Date.now();
    }
    save();
    catatUndoAgen(tr('Rapikan {n} catatan Inbox', { n: inbox.length }), () => {
      for (const s of snap) {
        const n = findNote(s.id);
        if (!n) continue;
        n.inbox = s.inbox;
        n.tags = s.tags;
        n.tagsManual = s.tagsManual;
        n.spaceId = s.spaceId;
      }
      save();
      return true;
    });
    return {
      ok: true,
      teks: tr('{n} catatan di Inbox Cerdas selesai ditriage{ket}.', {
        n: inbox.length,
        ket: tBersih ? ` (#${tBersih})` : '',
      }),
    };
  },
});

daftar({
  id: 'catatan_pin_arsip',
  nama: 'Sematkan / Arsipkan Catatan',
  kategori: 'catatan',
  deskripsi: 'Menyematkan (pin), melepas sematan (unpin), mengarsipkan (arsip), atau memulihkan dari arsip (pulihkan) sebuah catatan.',
  destruktif: false,
  params: { kueri: 'string?', noteId: 'string?', aksi: 'pin|unpin|arsip|pulihkan' },
  async jalankan({ kueri = '', noteId = '', aksi = 'pin' } = {}) {
    let target = noteId ? findNote(noteId) : null;
    if (!target && kueri) {
      const hasil = cariVaultLokal(kueri, { batasCatatan: 1, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
      if (hasil.catatan[0]) target = findNote(hasil.catatan[0].id);
    }
    if (!target && state.activeNoteId) target = findNote(state.activeNoteId);
    if (!target || !catatanTerlihat(target)) {
      return { ok: false, teks: tr('Catatan tidak ditemukan atau terkunci.') };
    }
    const mode = String(aksi || 'pin').toLowerCase().trim();
    const prevPinned = !!target.pinned;
    const prevArchived = !!target.archived;
    const targetId = target.id;
    const judul = target.title || tr('Tanpa judul');

    if (mode === 'pin') target.pinned = true;
    else if (mode === 'unpin') target.pinned = false;
    else if (mode === 'arsip') target.archived = true;
    else if (mode === 'pulihkan') target.archived = false;
    else return { ok: false, teks: tr('Aksi "{aksi}" tidak dikenal.', { aksi: mode }) };

    target.updatedAt = Date.now();
    save();
    catatUndoAgen(tr('Ubah status "{judul}"', { judul }), () => {
      const n = findNote(targetId);
      if (!n) return false;
      n.pinned = prevPinned;
      n.archived = prevArchived;
      save();
      return true;
    });
    const pesanMap = {
      pin: tr('Catatan "{judul}" disematkan di atas.', { judul }),
      unpin: tr('Sematan catatan "{judul}" dilepas.', { judul }),
      arsip: tr('Catatan "{judul}" dipindahkan ke Arsip.', { judul }),
      pulihkan: tr('Catatan "{judul}" dipulihkan dari Arsip.', { judul }),
    };
    return {
      ok: true,
      teks: pesanMap[mode],
      aksi: [{ jenis: 'buka-catatan', target: target.id, label: tr('Buka "{judul}"', { judul }) }],
    };
  },
});

daftar({
  id: 'catatan_tag_atur',
  nama: 'Atur Tag Catatan',
  kategori: 'catatan',
  deskripsi: 'Menambahkan atau menghapus tag pada sebuah catatan Hara.',
  destruktif: false,
  params: { kueri: 'string', tag: 'string', aksi: 'tambah|hapus?' },
  async jalankan({ kueri = '', tag = '', aksi = 'tambah' }) {
    const tBersih = String(tag || '').replace(/^#+/, '').trim().toLowerCase().slice(0, 32);
    if (!tBersih) return { ok: false, teks: tr('Sebutkan nama tag yang ingin diatur.') };
    const hasil = cariVaultLokal(kueri, { batasCatatan: 1, batasAgenda: 0, batasTugas: 0, batasLagu: 0 });
    const target = hasil.catatan[0] ? findNote(hasil.catatan[0].id) : null;
    if (!target || !catatanTerlihat(target)) {
      return { ok: false, teks: tr('Catatan tidak ditemukan.') };
    }
    target.tags = Array.isArray(target.tags) ? target.tags : [];
    target.tagsManual = Array.isArray(target.tagsManual) ? target.tagsManual : [];
    if (aksi === 'hapus') {
      target.tags = target.tags.filter(x => x !== tBersih);
      target.tagsManual = target.tagsManual.filter(x => x !== tBersih);
    } else {
      if (!target.tags.includes(tBersih)) target.tags.push(tBersih);
      if (!target.tagsManual.includes(tBersih)) target.tagsManual.push(tBersih);
    }
    target.updatedAt = Date.now();
    save();
    return {
      ok: true,
      teks: aksi === 'hapus'
        ? tr('Tag #{tag} dihapus dari "{judul}".', { tag: tBersih, judul: target.title || tr('Tanpa judul') })
        : tr('Tag #{tag} ditambahkan ke "{judul}".', { tag: tBersih, judul: target.title || tr('Tanpa judul') }),
      aksi: [{ jenis: 'buka-catatan', target: target.id, label: tr('Buka "{judul}"', { judul: target.title || tr('Tanpa judul') }) }],
    };
  },
});

daftar({
  id: 'jurnal_tulis',
  nama: 'Tulis Jurnal Hari Ini',
  kategori: 'catatan',
  deskripsi: 'Menambahkan entri refleksi atau catatan harian ke Jurnal Hari Ini (otomatis dibuat jika belum ada).',
  destruktif: false,
  params: { isi: 'string', mood: 'string?' },
  async jalankan({ isi = '', mood = '' }) {
    const teks = String(isi || '').trim();
    if (!teks) return { ok: false, teks: tr('Tuliskan isi jurnal yang ingin dicatat hari ini.') };
    const iso = isoDariDate(new Date());
    let target = (state.notes || []).find(n => catatanTerlihat(n) && (n.journalDate === iso || (n.title || '').includes(iso)));
    const blokBaru = markdownKeBlokCatatan(mood ? `**Mood:** ${mood}\n\n${teks}` : teks);
    if (!target) {
      target = makeNote({
        title: `${tr('Jurnal')} ${iso}`,
        blocks: blokBaru,
        tags: ['jurnal'],
      });
      target.journalDate = iso;
      state.notes.unshift(target);
    } else {
      target.blocks.push(...blokBaru);
      target.updatedAt = Date.now();
    }
    save();
    return {
      ok: true,
      teks: tr('Entri berhasil dicatat ke Jurnal Hari Ini ({iso}).', { iso }),
      aksi: [{ jenis: 'buka-catatan', target: target.id, label: tr('Buka Jurnal') }],
    };
  },
});

daftar({
  id: 'kalender_cari_slot',
  nama: 'Cari Slot Waktu Kosong',
  kategori: 'kalender',
  deskripsi: 'Mencari rentang jam kosong pada tanggal tertentu di Kalender Hara (antara 08:00–21:00).',
  destruktif: false,
  params: { tanggalIso: 'YYYY-MM-DD?', durasiMenit: 'number?' },
  async jalankan({ tanggalIso = '', durasiMenit = 60 } = {}) {
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(tanggalIso) ? tanggalIso : isoDariDate(new Date());
    const durasi = Math.max(15, Math.min(360, Number(durasiMenit) || 60));
    const zona = zonaLokal();
    const awalHari = timestampDariDinding(iso, '08:00', zona);
    const akhirHari = timestampDariDinding(iso, '21:00', zona);
    const batasHariAwal = timestampDariDinding(iso, '00:00', zona);
    const batasHariAkhir = batasHariAwal + 24 * 3600 * 1000;
    const acara = (state.acaraKalender || [])
      .filter(a => !a.sepanjangHari && Number.isFinite(a.mulai) && Number.isFinite(a.selesai)
        && a.selesai > batasHariAwal && a.mulai < batasHariAkhir)
      .sort((a, b) => a.mulai - b.mulai);

    const slot = [];
    let kursor = awalHari;
    for (const a of acara) {
      if (a.mulai > kursor && (a.mulai - kursor) >= durasi * 60000) {
        slot.push([kursor, Math.min(a.mulai, akhirHari)]);
      }
      if (a.selesai > kursor) kursor = a.selesai;
    }
    if (akhirHari > kursor && (akhirHari - kursor) >= durasi * 60000) {
      slot.push([kursor, akhirHari]);
    }
    const fmt = ms => {
      const d = new Date(ms);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    };
    if (!slot.length) {
      return {
        ok: true,
        teks: tr('Jadwal pada {iso} penuh untuk slot {durasi} menit.', { iso, durasi }),
        aksi: [{ jenis: 'buka-layar', target: 'calendar', label: tr('Buka Kalender') }],
      };
    }
    const daftarSlot = slot.slice(0, 6).map(([s, e]) => `- ${fmt(s)}–${fmt(e)}`).join('\n');
    return {
      ok: true,
      teks: `${tr('Slot kosong minimal {durasi} menit pada {iso}', { durasi, iso })}:\n${daftarSlot}`,
      aksi: [{ jenis: 'buka-layar', target: 'calendar', label: tr('Buka Kalender') }],
    };
  },
});

daftar({
  id: 'kalender_ubah_agenda',
  nama: 'Ubah Agenda Kalender',
  kategori: 'kalender',
  deskripsi: 'Mengubah judul, tanggal, atau jam sebuah agenda yang sudah ada di Kalender Hara.',
  destruktif: false,
  params: { kueri: 'string', judulBaru: 'string?', tanggalIso: 'YYYY-MM-DD?', jam: 'HH:MM?', durasiMenit: 'number?' },
  async jalankan({ kueri = '', judulBaru = '', tanggalIso = '', jam = '', durasiMenit = 60 }) {
    const q = String(kueri || '').trim().toLowerCase();
    if (!q) return { ok: false, teks: tr('Sebutkan nama agenda yang ingin diubah.') };
    const list = state.acaraKalender || [];
    const target = list.find(a => (a.judul || '').toLowerCase().includes(q));
    if (!target) return { ok: false, teks: tr('Agenda yang cocok dengan "{kueri}" tidak ditemukan.', { kueri }) };
    if (judulBaru && String(judulBaru).trim()) target.judul = String(judulBaru).trim().slice(0, 120);
    if (tanggalIso && /^\d{4}-\d{2}-\d{2}$/.test(tanggalIso)) {
      const zona = target.zonaWaktu || zonaLokal();
      if (jam && /^\d{2}:\d{2}$/.test(jam)) {
        const m = timestampDariDinding(tanggalIso, jam, zona);
        if (m !== null) {
          target.sepanjangHari = false;
          target.mulai = m;
          target.selesai = m + Math.max(15, Number(durasiMenit) || 60) * 60000;
        }
      } else {
        target.tanggalMulai = tanggalIso;
        target.tanggalSelesai = tanggalIso;
      }
    }
    target.diubahPada = Date.now();
    save();
    try { jadwalkanPengingatKalender(); } catch { /* abaikan */ }
    return {
      ok: true,
      teks: tr('Agenda "{judul}" berhasil diperbarui.', { judul: target.judul }),
      aksi: [{ jenis: 'buka-layar', target: 'calendar', label: tr('Buka Kalender') }],
    };
  },
});

daftar({
  id: 'kalender_hapus_agenda',
  nama: 'Hapus Agenda Kalender',
  kategori: 'kalender',
  deskripsi: 'Menghapus satu agenda dari Kalender Hara. Aksi destruktif — wajib konfirmasi pengguna.',
  destruktif: true,
  params: { kueri: 'string' },
  ringkasKonfirmasi({ kueri = '' }) {
    const q = String(kueri || '').trim().toLowerCase();
    if (!q) return tr('Sebutkan nama agenda yang ingin dihapus.');
    const target = (state.acaraKalender || []).find(a => (a.judul || '').toLowerCase().includes(q));
    return target
      ? tr('Hapus agenda "{judul}" dari Kalender?', { judul: target.judul })
      : tr('Hapus agenda yang cocok dengan "{kueri}" dari Kalender?', { kueri });
  },
  async jalankan({ kueri = '' }) {
    const q = String(kueri || '').trim().toLowerCase();
    if (!q) return { ok: false, teks: tr('Sebutkan nama agenda yang ingin dihapus.') };
    const list = state.acaraKalender || [];
    const idx = list.findIndex(a => (a.judul || '').toLowerCase().includes(q));
    if (idx < 0) return { ok: false, teks: tr('Agenda yang ingin dihapus tidak ditemukan.') };
    const [terhapus] = list.splice(idx, 1);
    save();
    return {
      ok: true,
      teks: tr('Agenda "{judul}" dihapus dari Kalender.', { judul: terhapus.judul }),
      aksi: [{ jenis: 'buka-layar', target: 'calendar', label: tr('Buka Kalender') }],
    };
  },
});


/* ── Tahap 24.1: Kurikulum lintas-fitur (referensi → jadwal + checklist + widget) ── */

function sumberKurikulumTerlihat(sumberJudul) {
  const nama = String(sumberJudul || '').trim().toLowerCase();
  if (!nama) return { galatTeks: tr('Sebutkan judul catatan sumber kurikulum.') };
  const cocok = (state.notes || []).filter(n => catatanTerlihat(n) && !n.archived && (n.title || '').trim().toLowerCase() === nama);
  if (!cocok.length) {
    return { galatTeks: tr('Catatan sumber "{judul}" tidak ditemukan di vault yang terlihat.', { judul: String(sumberJudul).trim() }) };
  }
  if (cocok.length > 1) {
    return { galatTeks: tr('Judul sumber ambigu: {n} catatan terlihat bernama sama. Bedakan judulnya dulu.', { n: cocok.length }) };
  }
  return { note: cocok[0] };
}

function rencanaKurikulumDariArgs(args = {}) {
  const sumber = sumberKurikulumTerlihat(args.sumberJudul);
  if (sumber.galatTeks) return { ok: false, teks: sumber.galatTeks };
  const rencana = susunRencanaKurikulum({
    note: sumber.note,
    mulaiIso: args.mulaiIso || isoDariDate(new Date()),
    sesiPerHari: args.sesiPerHari,
    menitPerSesi: args.menitPerSesi,
    jadwalPadaTanggal: iso => agendaPadaTanggal(iso),
  });
  if (!rencana.ok) {
    const peta = {
      'sumber-kosong': tr('Catatan sumber tidak punya heading atau isi yang bisa dijadikan topik sesi.'),
      'tanggal-tidak-valid': tr('Tanggal mulai tidak valid. Gunakan format YYYY-MM-DD.'),
      'parameter-tidak-valid': tr('Parameter kurikulum tidak valid.'),
      'sumber-tidak-ada': tr('Catatan sumber tidak ditemukan di vault yang terlihat.'),
    };
    return { ok: false, teks: peta[rencana.galat] || tr('Rencana kurikulum tidak dapat disusun.') };
  }
  return { ok: true, rencana };
}

function formatRencanaKurikulum(rencana) {
  const baris = [tr('Kurikulum dari "{sumber}" ({n} sesi):', { sumber: rencana.sumber.judul, n: rencana.sesi.length })];
  for (const sesi of rencana.sesi) {
    baris.push(`- ${sesi.tanggalIso}: ${sesi.topik}${sesi.bentrok.length ? ` (${tr('bentrok dengan {judul}', { judul: sesi.bentrok.join(', ') })})` : ''}`);
  }
  return baris.join('\n');
}

daftar({
  id: 'kurikulum_rencana',
  nama: 'Susun Rencana Kurikulum dari Referensi',
  kategori: 'kalender',
  deskripsi: 'Menyusun rencana kurikulum dari heading catatan referensi yang terlihat: sesi per topik dengan tanggal, bentrok jadwal yang dinyatakan, tanpa menulis apa pun (pratinjau).',
  destruktif: false,
  params: { sumberJudul: 'string', mulaiIso: 'YYYY-MM-DD?', sesiPerHari: 'number?', menitPerSesi: 'number?' },
  async jalankan(args = {}) {
    const hasil = rencanaKurikulumDariArgs(args);
    if (!hasil.ok) return { ok: false, teks: hasil.teks };
    return {
      ok: true,
      teks: formatRencanaKurikulum(hasil.rencana),
      data: { sidik: hasil.rencana.sidik, sesi: hasil.rencana.sesi, sumber: hasil.rencana.sumber },
      aksi: [{ jenis: 'buka-catatan', target: hasil.rencana.sumber.noteId, label: hasil.rencana.sumber.judul }],
    };
  },
});

daftar({
  id: 'kurikulum_terapkan',
  nama: 'Terapkan Kurikulum ke Kalender, Checklist & Top 3',
  kategori: 'kalender',
  deskripsi: 'Menulis rencana kurikulum (sidik harus cocok dengan pratinjau terakhir) menjadi agenda kalender per sesi, catatan checklist Kurikulum, dan fokus sesi pertama di Top 3 Beranda bila ada slot kosong. Wajib konfirmasi & mendukung Undo.',
  destruktif: true,
  params: { sumberJudul: 'string', mulaiIso: 'YYYY-MM-DD?', sesiPerHari: 'number?', menitPerSesi: 'number?', jam: 'HH:MM?', sidik: 'string' },
  ringkasKonfirmasi(args = {}) {
    const hasil = rencanaKurikulumDariArgs(args);
    if (!hasil.ok) return hasil.teks;
    const r = hasil.rencana;
    return tr('Terapkan kurikulum "{judul}" ({n} sesi mulai {tanggal}) ke Kalender, Checklist & Top 3?', { judul: r.sumber.judul, n: r.sesi.length, tanggal: r.sesi[0]?.tanggalIso || '' });
  },
  async jalankan(args = {}) {
    const hasil = rencanaKurikulumDariArgs(args);
    if (!hasil.ok) return { ok: false, teks: hasil.teks };
    const rencana = hasil.rencana;
    if (!args.sidik || args.sidik !== rencana.sidik) {
      return { ok: false, teks: tr('Rencana kurikulum sudah berubah sejak ditinjau (sumber atau jadwal berubah). Tinjau ulang dulu dengan kurikulum_rencana.') };
    }

    /* 1) Checklist dulu — bila gagal, belum ada tulisan lain. */
    const judulChecklist = tr('Kurikulum: {judul}', { judul: rencana.sumber.judul });
    const noteBaru = makeNote({
      title: judulChecklist,
      blocks: rencana.sesi.map(sesi => makeBlock({
        type: 'todo',
        content: esc(`[${sesi.tanggalIso}] Belajar: ${sesi.topik} — sumber: ${rencana.sumber.judul}`),
      })),
    });
    state.notes.unshift(noteBaru);
    save();
    if (!state.notes.includes(noteBaru)) {
      return { ok: false, teks: tr('Catatan checklist kurikulum gagal dibuat.') };
    }

    /* 2) Agenda per sesi lewat alat kalender yang sama. */
    const idAgenda = [];
    let gagalAgenda = 0;
    for (const sesi of rencana.sesi) {
      const r = await jalankanTool('kalender_tambah_agenda', {
        judul: `Belajar: ${sesi.topik}`,
        tanggalIso: sesi.tanggalIso,
        jam: args.jam || '',
        durasiMenit: rencana.menitPerSesi,
      });
      if (r.ok && r.acaraId) idAgenda.push(r.acaraId);
      else gagalAgenda += 1;
    }

    /* 3) Widget: fokus sesi pertama hanya bila ada slot Top 3 kosong. */
    let widgetOk = false;
    let widgetDilewati = false;
    try {
      const kunciTop3 = 'hara.beranda.top3.v1';
      const isoHariIni = isoDariDate(new Date());
      let dataTop3 = { hari: {} };
      try { dataTop3 = JSON.parse(localStorage.getItem(kunciTop3) || '{"hari":{}}') || { hari: {} }; } catch { dataTop3 = { hari: {} }; }
      const itemHari = dataTop3.hari?.[isoHariIni]?.item || [];
      const adaKosong = itemHari.length < 3 || itemHari.some(x => !String(x.teks || '').trim());
      if (adaKosong && rencana.sesi[0]) {
        const rw = await jalankanTool('beranda_top3_atur', { aksi: 'tambah', teks: `Belajar: ${rencana.sesi[0].topik}`.slice(0, 96) });
        widgetOk = rw.ok === true;
        widgetDilewati = !widgetOk;
      } else {
        widgetDilewati = true;
      }
    } catch { widgetDilewati = true; }

    const teksWidgetSesi = rencana.sesi[0] ? `Belajar: ${rencana.sesi[0].topik}`.slice(0, 96) : '';
    catatUndoAgen(tr('Terapkan kurikulum "{judul}"', { judul: rencana.sumber.judul }), async () => {
      if (Array.isArray(state.acaraKalender)) {
        state.acaraKalender = state.acaraKalender.filter(a => !idAgenda.includes(a.id));
      }
      hapusNoteDariList(noteBaru.id);
      try {
        const kunciTop3 = 'hara.beranda.top3.v1';
        const isoHariIni = isoDariDate(new Date());
        const dataTop3 = JSON.parse(localStorage.getItem(kunciTop3) || '{"hari":{}}');
        const items = dataTop3?.hari?.[isoHariIni]?.item;
        if (Array.isArray(items)) {
          for (const item of items) {
            if (item.teks === teksWidgetSesi) item.teks = '';
          }
          localStorage.setItem(kunciTop3, JSON.stringify(dataTop3));
        }
      } catch { /* widget opsional */ }
      save();
      return true;
    });

    const bentrokTotal = rencana.sesi.filter(sesi => sesi.bentrok.length).length;
    const bagian = [
      tr('Kurikulum "{judul}" diterapkan: {n} sesi ke Kalender, checklist "{catatan}".', { judul: rencana.sumber.judul, n: idAgenda.length, catatan: judulChecklist }),
    ];
    if (gagalAgenda) bagian.push(tr('Sebagian gagal: {n} sesi tidak terjadwal.', { n: gagalAgenda }));
    if (widgetOk) bagian.push(tr('Fokus sesi pertama ditambahkan ke Top 3 Beranda.'));
    else if (widgetDilewati) bagian.push(tr('Top 3 dilewati karena semua slot terisi.'));
    if (bentrokTotal) bagian.push(tr('{n} sesi bentrok dengan agenda yang sudah ada.', { n: bentrokTotal }));
    return {
      ok: true,
      teks: bagian.join(' '),
      data: {
        sidik: rencana.sidik, idAgenda, gagalAgenda, checklistId: noteBaru.id,
        widgetOk, widgetDilewati, parsial: gagalAgenda > 0 || widgetDilewati,
      },
      aksi: [
        { jenis: 'buka-layar', target: 'calendar', label: tr('Buka Kalender') },
        { jenis: 'buka-catatan', target: noteBaru.id, label: judulChecklist },
      ],
    };
  },
});

daftar({
  id: 'beranda_top3_atur',
  nama: 'Atur Top 3 Fokus Hari Ini',
  kategori: 'beranda',
  deskripsi: 'Melihat, menambahkan, mencentang selesai, atau mereset daftar Top 3 Fokus prioritas hari ini di Beranda.',
  destruktif: false,
  params: { aksi: 'lihat|tambah|centang|reset', teks: 'string?', slot: 'number?' },
  async jalankan({ aksi = 'lihat', teks = '', slot = 0 } = {}) {
    const iso = isoDariDate(new Date());
    const kunci = 'hara.beranda.top3.v1';
    let data = { hari: {} };
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(kunci) : null;
      if (raw) data = JSON.parse(raw) || { hari: {} };
    } catch { data = { hari: {} }; }
    if (!data.hari || typeof data.hari !== 'object') data.hari = {};
    if (!data.hari[iso] || !Array.isArray(data.hari[iso].item)) {
      data.hari[iso] = { item: [{ teks: '', selesai: false }, { teks: '', selesai: false }, { teks: '', selesai: false }] };
    }
    const items = data.hari[iso].item;
    while (items.length < 3) items.push({ teks: '', selesai: false });

    const simpanTop3 = () => {
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(kunci, JSON.stringify(data)); } catch {}
    };

    if (aksi === 'tambah') {
      const t = String(teks || '').trim().slice(0, 96);
      if (!t) return { ok: false, teks: tr('Sebutkan prioritas fokus yang ingin ditambahkan.') };
      const idx = (slot >= 1 && slot <= 3)
        ? slot - 1
        : items.findIndex(x => !String(x.teks || '').trim());
      const targetIdx = idx >= 0 ? idx : 2;
      items[targetIdx] = { teks: t, selesai: false };
      simpanTop3();
      return {
        ok: true,
        teks: tr('Prioritas #{slot} hari ini disetel: "{teks}".', { slot: targetIdx + 1, teks: t }),
        aksi: [{ jenis: 'buka-layar', target: 'home', label: tr('Buka Beranda') }],
      };
    }
    if (aksi === 'centang') {
      const idx = (slot >= 1 && slot <= 3)
        ? slot - 1
        : items.findIndex(x => x.teks && !x.selesai && (!teks || x.teks.toLowerCase().includes(String(teks).toLowerCase())));
      if (idx < 0 || !items[idx]?.teks) {
        return { ok: false, teks: tr('Prioritas fokus yang ingin ditandai selesai tidak ditemukan.') };
      }
      items[idx].selesai = true;
      simpanTop3();
      return {
        ok: true,
        teks: tr('Mantap! Fokus #{slot} ("{teks}") ditandai selesai.', { slot: idx + 1, teks: items[idx].teks }),
        aksi: [{ jenis: 'buka-layar', target: 'home', label: tr('Buka Beranda') }],
      };
    }
    if (aksi === 'reset') {
      data.hari[iso] = { item: [{ teks: '', selesai: false }, { teks: '', selesai: false }, { teks: '', selesai: false }] };
      simpanTop3();
      return { ok: true, teks: tr('Top 3 Fokus hari ini dikosongkan.') };
    }
    const terisi = items.map((x, i) => (x.teks ? `${i + 1}. [${x.selesai ? '✓' : ' '}] ${x.teks}` : null)).filter(Boolean);
    return {
      ok: true,
      teks: terisi.length
        ? `${tr('Top 3 Fokus Hari Ini')}:\n${terisi.join('\n')}`
        : tr('Top 3 Fokus hari ini belum diisi. Mau kutambahkan prioritas utamamu?'),
      aksi: [{ jenis: 'buka-layar', target: 'home', label: tr('Buka Beranda') }],
    };
  },
});

daftar({
  id: 'beranda_mood_catat',
  nama: 'Catat Mood Harian Beranda',
  kategori: 'beranda',
  deskripsi: 'Mencatat suasana hati (mood) hari ini ke widget Mood Beranda Hara.',
  destruktif: false,
  params: { mood: 'senang|tenang|fokus|lelah|semangat' },
  async jalankan({ mood = 'tenang' }) {
    const m = String(mood || 'tenang').trim().toLowerCase().slice(0, 24);
    const { catatPulse } = await import('../home/bento-ritme.js?v=20261216024527');
    const nilai = ['senang','semangat'].includes(m) ? 'cerah' : m;
    if (!catatPulse({mood:nilai})) {
      return { ok:false, teks:tr('Ritme Harian sedang terkunci dengan enkripsi AES-GCM. Buka kunci di layar Ritme dulu.') };
    }
    return {
      ok: true,
      teks: tr('Mood hari ini tercatat: **{mood}**.', { mood: m }),
      aksi: [{ jenis: 'buka-layar', target: 'home', label: tr('Buka Beranda') }],
    };
  },
});

daftar({
  id: 'beranda_tema_atur',
  nama: 'Atur Tema & Aksen Beranda',
  kategori: 'beranda',
  deskripsi: 'Mengganti tema kurasi Beranda (matcha, kyoto, midnight, sakura, cyber, nordic) atau warna aksen Beranda.',
  destruktif: false,
  params: { temaId: 'matcha|kyoto|midnight|sakura|cyber|nordic?', aksen: 'sage|senja|langit|sakura|lavender|emas?' },
  async jalankan({ temaId = '', aksen = '' } = {}) {
    if (temaId) {
      terapkanTemaKurasi(String(temaId).toLowerCase());
      return {
        ok: true,
        teks: tr('Tema kurasi Beranda diubah ke **{tema}**.', { tema: temaId }),
        aksi: [{ jenis: 'buka-layar', target: 'home', label: tr('Lihat Beranda') }],
      };
    }
    if (aksen) {
      ubahTemaBeranda(t => { t.aksen = String(aksen).toLowerCase(); });
      return {
        ok: true,
        teks: tr('Warna aksen Beranda diubah ke **{aksen}**.', { aksen }),
        aksi: [{ jenis: 'buka-layar', target: 'home', label: tr('Lihat Beranda') }],
      };
    }
    return { ok: false, teks: tr('Sebutkan tema Beranda (matcha, kyoto, midnight, sakura, cyber, nordic) atau warna aksen.') };
  },
});

daftar({
  id: 'fokus_mulai',
  nama: 'Mulai Sesi Fokus Pomodoro',
  kategori: 'fokus',
  deskripsi: 'Menyetel durasi sesi fokus Pomodoro (menit) dan membuka Beranda / Ambience agar siap berkonsentrasi.',
  destruktif: false,
  params: { menit: 'number?' },
  async jalankan({ menit = 25 } = {}) {
    const m = Math.max(5, Math.min(120, Number(menit) || 25));
    try {
      const kunci = 'hara.beranda.bento.fokus.v1';
      const prev = JSON.parse(localStorage.getItem(kunci) || '{}') || {};
      prev.menitFokus = m;
      localStorage.setItem(kunci, JSON.stringify(prev));
    } catch { /* abaikan */ }
    return {
      ok: true,
      teks: tr('Sesi Fokus Pomodoro disiapkan selama **{m} menit**. Selamat fokus!', { m }),
      aksi: [{ jenis: 'buka-layar', target: 'home', label: tr('Mulai di Beranda') }],
    };
  },
});

daftar({
  id: 'ambience_atur',
  nama: 'Buka / Cek Suara Ambience',
  kategori: 'fokus',
  deskripsi: 'Membuka panel suara latar Ambience (hujan, kafe, hutan, api unggun, ombak) atau memeriksa statusnya.',
  destruktif: false,
  params: { aksi: 'buka|status?' },
  async jalankan({ aksi = 'buka' } = {}) {
    const st = ambienceKeadaan();
    if (aksi === 'buka') {
      try { bukaAmbience(); } catch { /* abaikan di non-DOM */ }
    }
    return {
      ok: true,
      teks: st?.bermain
        ? tr('Suara Ambience sedang aktif ({nama}).', { nama: st.nama || 'Ambience' })
        : tr('Panel suara Ambience siap dibuka (hujan, kafe, hutan, ombak).'),
      aksi: [],
    };
  },
});

daftar({
  id: 'kalender_time_block',
  nama: 'Auto Time-Blocking Harian',
  kategori: 'kalender',
  deskripsi: 'Menyusun blok waktu kerja otomatis pada slot kosong kalender berdasarkan Top 3 Fokus hari ini dan tugas terbuka. Dilengkapi Undo 1-ketuk.',
  destruktif: false,
  params: { tanggal: 'string?', jamMulai: 'number?', jamSelesai: 'number?', durasiMenit: 'number?', maksBlok: 'number?' },
  async jalankan({ tanggal = '', jamMulai = 9, jamSelesai = 20, durasiMenit = 60, maksBlok = 3 } = {}) {
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(String(tanggal || '').trim())
      ? String(tanggal).trim()
      : isoDariDate(new Date());
    const jMulai = Math.max(6, Math.min(22, Number(jamMulai) || 9));
    const jSelesai = Math.max(jMulai + 1, Math.min(23, Number(jamSelesai) || 20));
    const durasi = Math.max(25, Math.min(180, Number(durasiMenit) || 60));
    const maks = Math.max(1, Math.min(5, Number(maksBlok) || 3));

    /* Kumpulkan kandidat prioritas: Top 3 Fokus belum selesai + tugas terbuka */
    const lc = kumpulkanLivingContext(new Date(), { izinKonteksHidup: true });
    const kandidat = [];
    for (const f of (lc.top3Fokus || [])) {
      if (!f.selesai && f.teks) kandidat.push(f.teks);
    }
    for (const tg of (lc.tugasAktif || [])) {
      if (kandidat.length >= maks) break;
      const t = String(tg.teks || '').trim();
      if (t && !kandidat.includes(t)) kandidat.push(t);
    }
    if (!kandidat.length) {
      return { ok: false, teks: tr('Belum ada prioritas Top 3 Fokus atau tugas terbuka untuk dijadwalkan.') };
    }

    const zona = zonaLokal();
    const sibuk = (state.acaraKalender || [])
      .filter(a => a && a.mulai && a.selesai && isoDariDate(new Date(a.mulai)) === iso)
      .map(a => ({ mulai: a.mulai, selesai: a.selesai }))
      .sort((a, b) => a.mulai - b.mulai);

    const pad2 = n => String(n).padStart(2, '0');
    let kursor = timestampDariDinding(iso, `${pad2(jMulai)}:00`, zona);
    const batasAkhir = timestampDariDinding(iso, `${pad2(jSelesai)}:00`, zona);
    if (kursor == null || batasAkhir == null) {
      return { ok: false, teks: tr('Tidak ada slot kosong {durasi} menit antara jam {a}:00–{b}:00 pada {iso}.', { durasi, a: jMulai, b: jSelesai, iso }) };
    }
    const durMs = durasi * 60000;
    const jedaMs = 15 * 60000;

    if (!Array.isArray(state.acaraKalender)) state.acaraKalender = [];
    const dibuat = [];
    for (const judulTugas of kandidat.slice(0, maks)) {
      let ditempatkan = false;
      while (kursor + durMs <= batasAkhir) {
        const sMulai = kursor;
        const sSelesai = kursor + durMs;
        const bentrok = sibuk.find(s => sMulai < s.selesai && sSelesai > s.mulai);
        if (!bentrok) {
          const acara = normalisasiAcara({
            id: `ac_tb_${Date.now().toString(36)}_${dibuat.length}`,
            judul: `[Fokus] ${judulTugas.slice(0, 72)}`,
            mulai: sMulai,
            selesai: sSelesai,
            zona,
            catatan: tr('Dijadwalkan otomatis oleh AI Hara Time-Blocking.'),
          });
          state.acaraKalender.push(acara);
          sibuk.push({ mulai: sMulai, selesai: sSelesai });
          dibuat.push(acara);
          kursor = sSelesai + jedaMs;
          ditempatkan = true;
          break;
        }
        kursor = bentrok.selesai + jedaMs;
      }
      if (!ditempatkan) break;
    }

    if (!dibuat.length) {
      return { ok: false, teks: tr('Tidak ada slot kosong {durasi} menit antara jam {a}:00–{b}:00 pada {iso}.', { durasi, a: jMulai, b: jSelesai, iso }) };
    }
    save();
    try { jadwalkanPengingatKalender(); } catch { /* abaikan */ }

    const idsDibuat = new Set(dibuat.map(a => a.id));
    catatUndoAgen(tr('Auto Time-Blocking ({n} blok)', { n: dibuat.length }), () => {
      state.acaraKalender = (state.acaraKalender || []).filter(a => !idsDibuat.has(a.id));
      save();
      return true;
    });

    const fmtJam = ts => {
      const dt = new Date(ts);
      return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    };
    const baris = dibuat.map(a => `• ${fmtJam(a.mulai)}–${fmtJam(a.selesai)} — ${a.judul}`).join('\n');
    return {
      ok: true,
      teks: `${tr('{n} blok waktu kerja dijadwalkan untuk {iso}:', { n: dibuat.length, iso })}\n${baris}`,
      aksi: [{ jenis: 'buka-layar', target: 'kalender', label: tr('Lihat Kalender') }],
    };
  },
});

daftar({
  id: 'fokus_ritual_deep_work',
  nama: 'Ritual Deep Work 1-Perintah',
  kategori: 'fokus',
  deskripsi: 'Menjalankan ritual Deep Work lengkap dalam 1 perintah: setel target fokus hari ini, siapkan Pomodoro, aktifkan suara Ambience, opsional mode musik Lo-Fi & buka Ruang Fokus StandBy.',
  destruktif: false,
  params: { topik: 'string?', menit: 'number?', ambience: 'boolean?', musikLofi: 'boolean?', bukaStandby: 'boolean?' },
  async jalankan({ topik = '', menit = 45, ambience = true, musikLofi = false, bukaStandby = false } = {}) {
    const m = Math.max(10, Math.min(120, Number(menit) || 45));
    const langkah = [];
    const snapBento = localStorage.getItem('hara.beranda.bento.fokus.v1');
    const snapFokusHarian = localStorage.getItem('hara.beranda.top3.v1');

    if (topik && String(topik).trim()) {
      try {
        const iso = isoDariDate(new Date());
        const kunci = 'hara.beranda.top3.v1';
        const data = JSON.parse(localStorage.getItem(kunci) || '{}') || {};
        if (!data.hari || typeof data.hari !== 'object') data.hari = {};
        const entri = data.hari[iso] || { item: [] };
        const items = Array.isArray(entri.item) ? [...entri.item] : [];
        while (items.length < 3) items.push({ teks: '', selesai: false });
        const slotKosong = items.findIndex(x => !x?.teks);
        const idx = slotKosong >= 0 ? slotKosong : 0;
        items[idx] = { teks: String(topik).trim().slice(0, 90), selesai: false };
        data.hari[iso] = { ...entri, item: items.slice(0, 3) };
        localStorage.setItem(kunci, JSON.stringify(data));
        langkah.push(tr('Target fokus #{n}: "{topik}"', { n: idx + 1, topik: items[idx].teks }));
      } catch { /* abaikan */ }
    }

    try {
      const kunci = 'hara.beranda.bento.fokus.v1';
      const prev = JSON.parse(localStorage.getItem(kunci) || '{}') || {};
      prev.menitFokus = m;
      localStorage.setItem(kunci, JSON.stringify(prev));
      langkah.push(tr('Pomodoro {m} menit siap', { m }));
    } catch { /* abaikan */ }

    if (ambience) {
      try { bukaAmbience(); } catch { /* abaikan di non-DOM */ }
      langkah.push(tr('Panel Ambience disiapkan'));
    }
    if (musikLofi) {
      EFEK_MOD.aturBypassEfek(false);
      EFEK_MOD.terapkanPresetEfek('lofi');
      M.setTempo(0.94);
      langkah.push(tr('Efek audio Lo-Fi Hangat aktif'));
    }
    if (bukaStandby) {
      try { bukaRuangFokus(0, { autoMulai: true }); } catch { /* abaikan di non-DOM */ }
      langkah.push(tr('Ruang Fokus StandBy dibuka'));
    }

    catatUndoAgen(tr('Ritual Deep Work ({m}m)', { m }), () => {
      if (snapBento === null) localStorage.removeItem('hara.beranda.bento.fokus.v1');
      else localStorage.setItem('hara.beranda.bento.fokus.v1', snapBento);
      if (snapFokusHarian === null) localStorage.removeItem('hara.beranda.top3.v1');
      else localStorage.setItem('hara.beranda.top3.v1', snapFokusHarian);
      return true;
    });

    return {
      ok: true,
      teks: `${tr('Ritual Deep Work aktif:')}\n${langkah.map(l => `• ${l}`).join('\n')}`,
      aksi: [{ jenis: 'buka-layar', target: 'home', label: tr('Buka Beranda Fokus') }],
    };
  },
});

daftar({
  id: 'beranda_habit_atur',
  nama: 'Kelola Habit Tracker Beranda',
  kategori: 'beranda',
  deskripsi: 'Melihat daftar kebiasaan & streak (aksi="daftar"), menambah habit baru ("tambah"), mencentang/toggle habit hari ini ("toggle"), atau menghapus habit ("hapus"). Otomatis menampilkan widget Habit di Beranda.',
  destruktif: false,
  params: { aksi: 'daftar|tambah|toggle|hapus', nama: 'string?' },
  async jalankan({ aksi = 'daftar', nama = '' } = {}) {
    const mode = String(aksi || 'daftar').toLowerCase().trim();
    const snapHabit = localStorage.getItem('hara.beranda.habit.v1');
    const simpanUndo = (ket) => {
      catatUndoAgen(ket, () => {
        if (localStorage.getItem('hara.v1.ritme.enc')) return false;
        if (snapHabit === null) localStorage.removeItem('hara.beranda.habit.v1');
        else localStorage.setItem('hara.beranda.habit.v1', snapHabit);
        return true;
      });
    };

    if (mode === 'daftar') {
      const daftar = ambilDaftarHabit();
      if (!daftar.length) return { ok: true, teks: tr('Belum ada kebiasaan di Habit Tracker Beranda.') };
      const baris = daftar.map((h, i) => `${i + 1}. ${h.nama} (streak ${hitungStreakHabit(h.riwayat)} hari)`).join('\n');
      return { ok: true, teks: `${tr('Daftar Habit Tracker:')}\n${baris}` };
    }
    const label = String(nama || '').trim();
    if (!label) return { ok: false, teks: tr('Sebutkan nama kebiasaan yang ingin diatur.') };

    if (mode === 'tambah') {
      const h = tambahHabitBaru(label);
      if (!h) return { ok: false, teks: tr('Daftar Habit sudah penuh (maks 6) atau nama tidak valid.') };
      ubahTemaBeranda(t => { if (t.widget?.tampil) t.widget.tampil.habit = true; });
      simpanUndo(tr('Tambah habit "{nama}"', { nama: h.nama }));
      return {
        ok: true,
        teks: tr('Habit "{nama}" ditambahkan ke Beranda.', { nama: h.nama }),
        aksi: [{ jenis: 'buka-layar', target: 'home', label: tr('Lihat Beranda') }],
      };
    }

    const daftar = ambilDaftarHabit();
    const low = label.toLowerCase();
    const cocok = daftar.find(h => h.nama.toLowerCase() === low)
      || daftar.find(h => h.nama.toLowerCase().includes(low));
    if (!cocok) return { ok: false, teks: tr('Habit "{nama}" tidak ditemukan.', { nama: label }) };

    if (mode === 'toggle' || mode === 'centang') {
      toggleHabitHariIni(cocok.id);
      simpanUndo(tr('Toggle habit "{nama}"', { nama: cocok.nama }));
      const terbaru = ambilDaftarHabit().find(h => h.id === cocok.id);
      return {
        ok: true,
        teks: tr('Habit "{nama}" diperbarui (streak saat ini: {s} hari).', {
          nama: cocok.nama, s: hitungStreakHabit(terbaru?.riwayat || []),
        }),
        aksi: [{ jenis: 'buka-layar', target: 'home', label: tr('Lihat Beranda') }],
      };
    }

    if (mode === 'hapus') {
      hapusHabitById(cocok.id);
      simpanUndo(tr('Hapus habit "{nama}"', { nama: cocok.nama }));
      return {
        ok: true,
        teks: tr('Habit "{nama}" dihapus dari Beranda.', { nama: cocok.nama }),
      };
    }
    return { ok: false, teks: tr('Aksi "{aksi}" tidak dikenal.', { aksi: mode }) };
  },
});

daftar({
  id: 'beranda_coretan_atur',
  nama: 'Coretan Cepat Beranda',
  kategori: 'beranda',
  deskripsi: 'Membaca (aksi="baca"), menambahkan ("tambah"), mengganti ("ganti"), atau mengosongkan ("hapus") papan Coretan Cepat di Beranda.',
  destruktif: false,
  params: { aksi: 'baca|tambah|ganti|hapus', isi: 'string?' },
  async jalankan({ aksi = 'baca', isi = '' } = {}) {
    const mode = String(aksi || 'baca').toLowerCase().trim();
    const lama = ambilCoretan();
    if (mode === 'baca') {
      return {
        ok: true,
        teks: lama ? `${tr('Coretan Cepat Beranda:')}\n${lama}` : tr('Coretan Cepat Beranda masih kosong.'),
      };
    }
    const teks = String(isi || '').trim();
    if (mode === 'hapus') {
      if (simpanCoretan('') === null) return { ok:false, teks:tr('Coretan gagal dibersihkan') };
      catatUndoAgen(tr('Kosongkan Coretan Cepat'), () => simpanCoretan(lama) !== null);
      return { ok: true, teks: tr('Coretan Cepat Beranda dikosongkan.') };
    }
    if (!teks) return { ok: false, teks: tr('Berikan teks untuk ditulis di Coretan Cepat.') };
    const baru = mode === 'ganti' ? teks : (lama ? `${lama}\n${teks}` : teks);
    if (simpanCoretan(baru) === null) return { ok:false, teks:tr('Coretan gagal disimpan') };
    ubahTemaBeranda(t => { if (t.widget?.tampil) t.widget.tampil.coretan = true; });
    catatUndoAgen(tr('Ubah Coretan Cepat'), () => simpanCoretan(lama) !== null);
    return {
      ok: true,
      teks: tr('Coretan Cepat Beranda diperbarui.'),
      aksi: [{ jenis: 'buka-layar', target: 'home', label: tr('Lihat Beranda') }],
    };
  },
});

daftar({
  id: 'beranda_desain_atur',
  nama: 'Beranda Designer Pro & StandBy',
  kategori: 'beranda',
  deskripsi: 'Mengatur tampilan lengkap Beranda Hara: tema kurasi, auto tema waktu, gaya jam (mati/tipis/mono/analog/flip), font hero (sans/serif/mono/santai), partikel atmosfer (mati/auto/kunang/hujan/sakura/bintang), quote kustom, gaya kartu (kaca/bening/garis), Liquid Glass Rim, warna aksen hex, visibilitas widget, atau membuka Mode StandBy.',
  destruktif: false,
  params: {
    temaKurasi: 'string?',
    autoTemaWaktu: 'boolean?',
    jam: 'mati|tipis|mono|analog|flip?',
    font: 'sans|serif|mono|santai?',
    partikel: 'mati|auto|kunang|hujan|sakura|bintang?',
    quote: 'string?',
    gayaKartu: 'kaca|bening|garis?',
    opasitasKartu: 'number?',
    rim: 'boolean?',
    warnaAksen: 'string?',
    widgetId: 'string?',
    widgetTampil: 'boolean?',
    bukaStandby: 'boolean?',
  },
  async jalankan({
    temaKurasi = '', autoTemaWaktu = null, jam = '', font = '', partikel = '',
    quote = null, gayaKartu = '', opasitasKartu = null, rim = null,
    warnaAksen = '', widgetId = '', widgetTampil = null, bukaStandby = false,
  } = {}) {
    const snap = JSON.parse(JSON.stringify(ambilTemaBeranda()));
    const perubahan = [];

    if (widgetTampil === false && snap.widget.tampil[widgetId] && Object.values(snap.widget.tampil).filter(Boolean).length === 1) {
      return { ok:false, teks:tr('Sisakan minimal satu widget') };
    }
    if (temaKurasi && String(temaKurasi).trim()) {
      if (!terapkanTemaKurasi(String(temaKurasi).toLowerCase().trim())) return { ok:false, teks:tr('Pengaturan gagal disimpan') };
      perubahan.push(tr('tema kurasi {v}', { v: temaKurasi }));
    }
    const hasilTema = ubahTemaBeranda(t => {
      if (typeof autoTemaWaktu === 'boolean') {
        t.latar.autoTemaWaktu = autoTemaWaktu;
        perubahan.push(autoTemaWaktu ? tr('auto tema waktu aktif') : tr('auto tema waktu mati'));
      }
      if (['mati', 'tipis', 'mono', 'analog', 'flip'].includes(jam)) {
        t.hero.jam = jam;
        perubahan.push(tr('jam {v}', { v: jam }));
      }
      if (['sans', 'serif', 'mono', 'santai'].includes(font)) {
        t.hero.font = font;
        perubahan.push(tr('font {v}', { v: font }));
      }
      if (['mati', 'auto', 'kunang', 'hujan', 'sakura', 'bintang'].includes(partikel)) {
        t.hero.partikel = partikel;
        perubahan.push(tr('partikel {v}', { v: partikel }));
      }
      if (typeof quote === 'string') {
        t.hero.quoteKustom = quote.trim().slice(0, 140);
        perubahan.push(tr('kutipan hero diperbarui'));
      }
      if (['kaca', 'bening', 'garis'].includes(gayaKartu)) {
        t.kartu.gaya = gayaKartu;
        perubahan.push(tr('kartu {v}', { v: gayaKartu }));
      }
      if (typeof opasitasKartu === 'number' && Number.isFinite(opasitasKartu)) {
        t.kartu.opasitas = Math.max(18, Math.min(82, Math.round(opasitasKartu)));
        perubahan.push(tr('opasitas {v}%', { v: t.kartu.opasitas }));
      }
      if (typeof rim === 'boolean') {
        t.kartu.rim = rim;
        perubahan.push(rim ? tr('Liquid Glass Rim aktif') : tr('Liquid Glass Rim mati'));
      }
      if (warnaAksen && /^#[0-9a-f]{6}$/i.test(String(warnaAksen).trim())) {
        t.aksen.mode = 'kustom';
        t.aksen.warna = String(warnaAksen).trim().toUpperCase();
        perubahan.push(tr('aksen {v}', { v: t.aksen.warna }));
      }
      if (widgetId && typeof widgetTampil === 'boolean' && t.widget?.tampil && widgetId in t.widget.tampil) {
        t.widget.tampil[widgetId] = widgetTampil;
        perubahan.push(tr('widget {id} {st}', { id: widgetId, st: widgetTampil ? tr('tampil') : tr('sembunyi') }));
      }
    });

    if (!hasilTema) return { ok:false, teks:tr('Pengaturan gagal disimpan') };
    if (bukaStandby) {
      try { bukaStandBy({}); } catch { /* abaikan di non-DOM */ }
      perubahan.push(tr('Mode StandBy dibuka'));
    }

    if (!perubahan.length) {
      return { ok: false, teks: tr('Sebutkan setidaknya satu pengaturan Beranda yang ingin diubah (jam, font, partikel, temaKurasi, gayaKartu, rim, warnaAksen, widgetId, atau bukaStandby).') };
    }
    catatUndoAgen(tr('Ubah desain Beranda'), () => {
      return !!simpanTemaBeranda(snap);
    });
    return {
      ok: true,
      teks: tr('Desain Beranda diperbarui: {detail}.', { detail: perubahan.join(', ') }),
      aksi: [{ jenis: 'buka-layar', target: 'home', label: tr('Lihat Beranda') }],
    };
  },
});

daftar({
  id: 'musik_dj_mood',
  nama: 'Mood DJ Musik Lokal',
  kategori: 'musik',
  deskripsi: 'Memilih & memutar lagu dari pustaka musik lokal yang paling sesuai dengan suasana/mood (fokus, santai, semangat, malam, senang) atau kata kunci.',
  destruktif: false,
  params: { mood: 'string' },
  async jalankan({ mood = 'santai' }) {
    const katalog = S.daftarLagu() || [];
    if (!katalog.length) {
      return {
        ok: false,
        teks: tr('Pustaka musik lokal masih kosong. Impor beberapa lagu dulu di layar Musik.'),
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    const q = String(mood || '').toLowerCase();
    const kataMood = {
      fokus: ['lofi', 'piano', 'study', 'ambient', 'instrumental', 'rain', 'focus', 'acoustic'],
      santai: ['chill', 'acoustic', 'jazz', 'slow', 'senja', 'relax', 'calm', 'bossa'],
      semangat: ['rock', 'pop', 'dance', 'upbeat', 'workout', 'energy', 'edm', 'run'],
      malam: ['night', 'malam', 'moon', 'midnight', 'sleep', 'ballad', 'rain'],
      senang: ['happy', 'sun', 'smile', 'summer', 'pop', 'bright'],
    };
    const kunciCari = kataMood[q] || [q];
    const cocok = katalog.filter(l => {
      const hay = `${l.nama || ''} ${l.artis || ''} ${l.album || ''} ${l.genre || ''}`.toLowerCase();
      return kunciCari.some(k => hay.includes(k));
    });
    const terpilih = cocok.length ? cocok[0] : katalog[Math.floor(Math.random() * katalog.length)];
    try { await A.putarLagu(terpilih.id); } catch { /* abaikan di headless */ }
    return {
      ok: true,
      teks: tr('Mood DJ (**{mood}**) memutar: **{judul}**{artis}.', {
        mood,
        judul: terpilih.nama || 'Lagu',
        artis: terpilih.artis ? ` — ${terpilih.artis}` : '',
      }),
      aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Pemutar Musik') }],
    };
  },
});

daftar({
  id: 'musik_wrapped',
  nama: 'Ringkasan Hara Wrapped Mini',
  kategori: 'musik',
  deskripsi: 'Menampilkan statistik pendengaran musik lokal (Hara Wrapped Mini: total lagu, artis & lagu favorit).',
  destruktif: false,
  params: { periodeHari: 'number?' },
  async jalankan({ periodeHari = 30 } = {}) {
    const katalog = S.daftarLagu() || [];
    const w = hitungWrappedMini(katalog, Number(periodeHari) || 30);
    const topLagu = (w.laguTeratas || []).slice(0, 3).map((x, i) => `${i + 1}. ${x.nama || x.judul} (${x.putar || x.hitung || 0}×)`).join('\n');
    return {
      ok: true,
      teks: [
        tr('Hara Wrapped Mini ({hari} hari terakhir):', { hari: w.periodeHari || 30 }),
        tr('- Total lagu di pustaka: {n}', { n: katalog.length }),
        tr('- Total pemutaran: {n}×', { n: w.totalPutar || 0 }),
        ...(topLagu ? [tr('Lagu teratas:') + '\n' + topLagu] : []),
      ].join('\n'),
      aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
    };
  },
});

daftar({
  id: 'sistem_kesehatan_penyimpanan',
  nama: 'Cek Kesehatan Penyimpanan Hara',
  kategori: 'sistem',
  deskripsi: 'Memeriksa ukuran penyimpanan lokal (localStorage) serta jumlah catatan, agenda, dan lagu di Hara.',
  destruktif: false,
  params: {},
  async jalankan() {
    let totalByte = 0;
    let jmlKunci = 0;
    try {
      if (typeof localStorage !== 'undefined') {
        jmlKunci = localStorage.length;
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i) || '';
          const v = localStorage.getItem(k) || '';
          totalByte += (k.length + v.length) * 2;
        }
      }
    } catch { /* abaikan */ }
    const catatanAktif = (state.notes || []).filter(n => !n.deletedAt).length;
    const sampah = (state.notes || []).filter(n => n.deletedAt).length;
    const agenda = (state.acaraKalender || []).length;
    let lagu = 0;
    try { lagu = (S.daftarLagu() || []).length; } catch {}
    return {
      ok: true,
      teks: [
        tr('Kesehatan Penyimpanan Hara:'),
        tr('- Penyimpanan lokal: {ukuran} ({kunci} entri)', { ukuran: formatUkuranByte(totalByte), kunci: jmlKunci }),
        tr('- Catatan aktif: {aktif} · Sampah: {sampah} · Agenda: {agenda} · Lagu: {lagu}', {
          aktif: catatanAktif, sampah, agenda, lagu,
        }),
      ].join('\n'),
      aksi: [],
    };
  },
});

daftar({
  id: 'sistem_bersihkan_cache',
  nama: 'Bersihkan Cache Aman',
  kategori: 'sistem',
  deskripsi: 'Membersihkan cache sementara yang aman tanpa menghapus catatan, agenda, lagu, atau karakter AI.',
  destruktif: false,
  params: {},
  async jalankan() {
    const res = bersihkanCacheAman();
    return {
      ok: true,
      teks: tr('Cache aman dibersihkan ({n} entri sementara dilepas, seluruh data pribadimu utuh).', {
        n: res?.jumlahDihapus || 0,
      }),
      aksi: [],
    };
  },
});

daftar({
  id: 'vault_buka',
  nama: 'Buka Hara Vault Terpadu',
  kategori: 'sistem',
  deskripsi: 'Membuka jendela Hara Vault untuk mencadangkan (ekspor) atau memulihkan seluruh data aplikasi Hara.',
  destruktif: false,
  params: {},
  async jalankan() {
    try {
      bukaModalVaultTerpadu();
      const terpasang = typeof document !== 'undefined' && !!document.getElementById('hv-vault-modal');
      if (!terpasang) {
        return { ok: false, teks: tr('Hara Vault tidak dapat dibuka di layar ini.'), aksi: [] };
      }
    } catch {
      return { ok: false, teks: tr('Hara Vault tidak dapat dibuka di layar ini.'), aksi: [] };
    }
    return {
      ok: true,
      teks: tr('Hara Vault Terpadu dibuka. Kamu bisa mencadangkan atau memulihkan seluruh datamu dari sana.'),
      aksi: [],
    };
  },
});

/* ── 7. CO-PILOT STUDIO KREATIF & AUTO-MEMORY CERDAS (TAHAP 4) ── */

const PALET_PIKSEL_PRESET = {
  retro:     ['#1A1C2C', '#5D275D', '#B13E53', '#EF7D57', '#FFCD75', '#A7F070', '#38B764', '#257179'],
  cyberpunk: ['#0B0A1A', '#2B1055', '#FF2E93', '#00F5D4', '#7B2CBF', '#FEE440', '#F15BB5', '#00BBF9'],
  pastel:    ['#FFF1E6', '#FDE2E4', '#FAD2E1', '#E2ECE9', '#BEE1E6', '#CDDAFD', '#DFE7FD', '#C5DEDD'],
  hutan:     ['#142419', '#23422D', '#3B6E4C', '#699E67', '#A3C98B', '#E2E8C0', '#8A5A44', '#523428'],
  senja:     ['#1D1128', '#512B58', '#A63A50', '#E06D53', '#F4A261', '#F6D58E', '#FFF3D6', '#2A4D69'],
  gameboy:   ['#0F380F', '#306230', '#8BAC0F', '#9BBC0F'],
  monokrom:  ['#111111', '#383838', '#6B6B6B', '#A3A3A3', '#D4D4D4', '#F5F5F5'],
};

const SPRITE_POLA_16 = {
  hati: [
    '................',
    '................',
    '...###....###...',
    '..#####..#####..',
    '.##############.',
    '.##############.',
    '.##############.',
    '..############..',
    '...##########...',
    '....########....',
    '.....######.....',
    '......####......',
    '.......##.......',
    '................',
    '................',
    '................',
  ],
  bintang: [
    '.......##.......',
    '.......##.......',
    '......####......',
    '......####......',
    '.##############.',
    '..############..',
    '...##########...',
    '....########....',
    '....########....',
    '...####..####...',
    '..####....####..',
    '..###......###..',
    '.##..........##.',
    '................',
    '................',
    '................',
  ],
  kopi: [
    '.....#...#......',
    '....#...#.......',
    '.....#...#......',
    '................',
    '...##########...',
    '...##########...',
    '...##########..#',
    '...##########.##',
    '...##########..#',
    '...##########...',
    '....########....',
    '.....######.....',
    '..############..',
    '...##########...',
    '................',
    '................',
  ],
  pohon: [
    '.......##.......',
    '......####......',
    '.....######.....',
    '....########....',
    '...##########...',
    '....########....',
    '...##########...',
    '..############..',
    '.##############.',
    '.......##.......',
    '.......##.......',
    '.......##.......',
    '......####......',
    '................',
    '................',
    '................',
  ],
};

function hexKeAbgr32(hex = '#E05A5A') {
  const h = String(hex || '#E05A5A').replace('#', '').trim();
  if (!/^[0-9a-f]{6}$/i.test(h)) return 0xFF5A5AE0;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

daftar({
  id: 'renamer_pola_buat',
  nama: 'Co-Pilot Pola Renamer',
  kategori: 'kreatif',
  deskripsi: 'Merancang resep pola ganti nama massal (prefix, suffix, penomoran, ganti teks, huruf kecil/besar) lengkap dengan pratinjau 3 contoh berkas.',
  destruktif: false,
  params: { prefix: 'string?', suffix: 'string?', cari: 'string?', ganti: 'string?', nomorUrut: 'boolean?', gayaHuruf: 'asli|kecil|besar|judul?' },
  async jalankan({ prefix = '', suffix = '', cari = '', ganti = '', nomorUrut = true, gayaHuruf = 'asli' } = {}) {
    const contohAwal = ['IMG_202601.jpg', 'IMG_202602.jpg', 'IMG_202603.jpg'];
    const terapkan = (nama, idx) => {
      const dot = nama.lastIndexOf('.');
      let dasar = dot > 0 ? nama.slice(0, dot) : nama;
      const ekst = dot > 0 ? nama.slice(dot) : '';
      if (cari) dasar = dasar.split(cari).join(ganti);
      if (gayaHuruf === 'kecil') dasar = dasar.toLowerCase();
      else if (gayaHuruf === 'besar') dasar = dasar.toUpperCase();
      else if (gayaHuruf === 'judul') dasar = dasar.replace(/\b\w/g, c => c.toUpperCase());
      const num = nomorUrut ? `_${String(idx + 1).padStart(3, '0')}` : '';
      return `${prefix}${dasar}${num}${suffix}${ekst}`;
    };
    const pratinjau = contohAwal.map((c, i) => `- ${c} → **${terapkan(c, i)}**`).join('\n');
    try {
      localStorage.setItem('hara.renamer.polaAi.v1', JSON.stringify({
        prefix, suffix, cari, ganti, nomorUrut: !!nomorUrut, gayaHuruf, diubah: Date.now(),
      }));
    } catch { /* abaikan */ }
    return {
      ok: true,
      teks: `${tr('Resep pola Renamer siap dipakai')}:\n${pratinjau}`,
      aksi: [{ jenis: 'buka-layar', target: 'renamer', label: tr('Buka Renamer') }],
    };
  },
});

daftar({
  id: 'piksel_palet_buat',
  nama: 'Co-Pilot Palet Warna Piksel',
  kategori: 'kreatif',
  deskripsi: 'Menyusun palet warna harmonis (4–8 warna hex) berdasarkan tema (retro, cyberpunk, pastel, hutan, senja, gameboy, monokrom) untuk Studio Piksel.',
  destruktif: false,
  params: { tema: 'retro|cyberpunk|pastel|hutan|senja|gameboy|monokrom', warnaTambahan: 'string?' },
  async jalankan({ tema = 'retro', warnaTambahan = '' } = {}) {
    const k = String(tema || 'retro').toLowerCase();
    const temaDikenal = Object.prototype.hasOwnProperty.call(PALET_PIKSEL_PRESET, k);
    const temaAktif = temaDikenal ? k : 'retro';
    const dasar = PALET_PIKSEL_PRESET[temaAktif].slice();
    const ekstra = String(warnaTambahan || '').match(/#[0-9a-f]{6}/gi) || [];
    const palet = [...new Set([...dasar, ...ekstra])].slice(0, 8);
    try {
      localStorage.setItem('hara.pixel.paletAi.v1', JSON.stringify({ tema: temaAktif, warna: palet, diubah: Date.now() }));
    } catch { /* abaikan */ }
    return {
      ok: true,
      teks: `${tr('Palet warna "{tema}" disiapkan untuk Studio Piksel', { tema: temaAktif })}${temaDikenal ? '' : ` — ${tr('Tema asal tidak dikenal, memakai retro.')}`}:\n${palet.join(' · ')}`,
      aksi: [{ jenis: 'buka-layar', target: 'pixel', label: tr('Buka Studio Piksel') }],
    };
  },
});

daftar({
  id: 'piksel_sprite_buat',
  nama: 'Co-Pilot Buat Sprite Piksel 16×16',
  kategori: 'kreatif',
  deskripsi: 'Membuat proyek sprite pixel art 16×16 baru (hati, bintang, kopi, pohon) dan menyimpannya langsung ke Studio Piksel Hara.',
  destruktif: false,
  params: { bentuk: 'hati|bintang|kopi|pohon', nama: 'string?', warnaUtama: 'string?' },
  async jalankan({ bentuk = 'hati', nama = '', warnaUtama = '' } = {}) {
    const b = String(bentuk || 'hati').toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(SPRITE_POLA_16, b)) {
      return { ok: false, teks: tr('Bentuk sprite tidak dikenal. Pilihan: hati, bintang, kopi, pohon.') };
    }
    const pola = SPRITE_POLA_16[b];
    const warnaDef = { hati: '#E54B64', bintang: '#F6C945', kopi: '#8C583A', pohon: '#3E8E5A' };
    const hex = /^#[0-9a-f]{6}$/i.test(warnaUtama) ? warnaUtama : (warnaDef[b] || '#3F6F5B');
    const judul = String(nama || '').trim() || `Sprite ${b.charAt(0).toUpperCase() + b.slice(1)}`;
    const proyek = buatProyekBaru({
      nama: judul,
      lebar: 16,
      tinggi: 16,
      paletKustom: [hex, '#1A1C2C', '#FFFFFF'],
    });
    const kCel = kunciCel(proyek.layer[0].id, proyek.frame[0].id);
    const buf = proyek.cels[kCel];
    const col32 = hexKeAbgr32(hex);
    if (buf) {
      for (let y = 0; y < 16; y++) {
        const baris = pola[y] || '';
        for (let x = 0; x < 16; x++) {
          if (baris[x] === '#') buf[y * 16 + x] = col32;
        }
      }
    }
    let tersimpanSprite = false;
    try {
      await simpanProyekPiksel(proyek);
      const daftarSetelah = await daftarProyekPiksel();
      tersimpanSprite = Array.isArray(daftarSetelah) && daftarSetelah.some(x => x.id === proyek.id);
    } catch { tersimpanSprite = false; }
    if (!tersimpanSprite) {
      return { ok: false, teks: tr('Sprite "{nama}" gagal disimpan ke Studio Piksel (penyimpanan tidak tersedia).', { nama: judul }) };
    }
    return {
      ok: true,
      teks: tr('Sprite 16×16 "{nama}" (bentuk {bentuk}, warna {hex}) dibuat di Studio Piksel.', {
        nama: judul, bentuk: b, hex,
      }),
      aksi: [{ jenis: 'buka-layar', target: 'pixel', label: tr('Buka Studio Piksel') }],
    };
  },
});

const RESEP_FOTO_PRESET = {
  sinematik:   { eksposur: -5, kontras: 18, saturasi: -8, suhu: -10, vignette: 28, ket: 'Tone teal & orange lembut bernuansa film.' },
  kodak:       { eksposur: 6, kontras: 12, saturasi: 10, suhu: 16, vignette: 14, ket: 'Hangat keemasan khas film analog Kodak.' },
  fuji:        { eksposur: 2, kontras: 10, saturasi: 6, suhu: -6, vignette: 10, ket: 'Hijau sejuk & highlight lembut ala Fujifilm.' },
  hitam_putih: { eksposur: 0, kontras: 26, saturasi: -100, suhu: 0, vignette: 22, ket: 'Monokrom klasik berkarakter kontras tajam.' },
  hangat:      { eksposur: 8, kontras: 6, saturasi: 12, suhu: 22, vignette: 8, ket: 'Cahaya senja lembut & nyaman di mata.' },
  dingin:      { eksposur: 0, kontras: 10, saturasi: -4, suhu: -22, vignette: 12, ket: 'Nuansa biru tenang & bersih.' },
  pastel:      { eksposur: 12, kontras: -12, saturasi: -14, suhu: 8, vignette: 0, ket: 'Highlight terang & warna lembut estetik.' },
  dramatis:    { eksposur: -10, kontras: 32, saturasi: -16, suhu: -6, vignette: 38, ket: 'Bayangan dalam dengan sorotan kuat.' },
};

daftar({
  id: 'foto_preset_rekomendasi',
  nama: 'Co-Pilot Resep Tone Studio Foto',
  kategori: 'kreatif',
  deskripsi: 'Merekomendasikan & menyimpan resep tone warna Studio Foto (sinematik, kodak, fuji, hitam_putih, hangat, dingin, pastel, dramatis).',
  destruktif: false,
  params: { gaya: 'sinematik|kodak|fuji|hitam_putih|hangat|dingin|pastel|dramatis' },
  async jalankan({ gaya = 'sinematik' } = {}) {
    const k = String(gaya || 'sinematik').toLowerCase();
    const gayaDikenal = Object.prototype.hasOwnProperty.call(RESEP_FOTO_PRESET, k);
    const gayaAktif = gayaDikenal ? k : 'sinematik';
    const r = RESEP_FOTO_PRESET[gayaAktif];
    try {
      localStorage.setItem('hara.foto.resepAi.v1', JSON.stringify({ gaya: gayaAktif, ...r, diubah: Date.now() }));
    } catch { /* abaikan */ }
    return {
      ok: true,
      teks: [
        tr('Resep Studio Foto **{gaya}** disiapkan:', { gaya: gayaAktif }),
        ...(gayaDikenal ? [] : [tr('Gaya asal tidak dikenal, memakai sinematik.')]),
        `- ${r.ket}`,
        `- Eksposur ${r.eksposur}, Kontras ${r.kontras}, Saturasi ${r.saturasi}, Suhu ${r.suhu}, Vignette ${r.vignette}`,
      ].join('\n'),
      aksi: [{ jenis: 'buka-layar', target: 'foto', label: tr('Buka Studio Foto') }],
    };
  },
});

daftar({
  id: 'foto_preset_simpan',
  nama: 'Simpan Preset Darkroom Studio Foto',
  kategori: 'kreatif',
  deskripsi: 'Membuat & menyimpan preset Darkroom kustom nyata ke Studio Foto Hara (langsung muncul di daftar Preset Kustom & siap tempel). Bisa memakai gaya bawaan atau parameter exposure/contrast/warmth/saturation/fade/grain/vignette.',
  destruktif: false,
  params: {
    nama: 'string',
    gaya: 'sinematik|kodak|fuji|hitam_putih|hangat|dingin|pastel|dramatis?',
    exposure: 'number?',
    contrast: 'number?',
    warmth: 'number?',
    saturation: 'number?',
    fade: 'number?',
    grain: 'number?',
    vignette: 'number?',
  },
  async jalankan({
    nama = '', gaya = '', exposure = null, contrast = null, warmth = null,
    saturation = null, fade = null, grain = null, vignette = null,
  } = {}) {
    const label = String(nama || '').trim() || tr('Preset AI');
    const baseGaya = gaya && RESEP_FOTO_PRESET[String(gaya).toLowerCase()]
      ? RESEP_FOTO_PRESET[String(gaya).toLowerCase()]
      : null;
    const resep = {
      exposure: typeof exposure === 'number' ? exposure : (baseGaya?.eksposur ?? 0),
      contrast: typeof contrast === 'number' ? contrast : (baseGaya?.kontras ?? 0),
      warmth: typeof warmth === 'number' ? warmth : (baseGaya?.suhu ?? 0),
      saturation: typeof saturation === 'number' ? saturation : (baseGaya?.saturasi ?? 0),
      fade: typeof fade === 'number' ? fade : 0,
      grain: typeof grain === 'number' ? grain : (gaya === 'kodak' ? 18 : 0),
      vignette: typeof vignette === 'number' ? vignette : (baseGaya?.vignette ?? 0),
    };
    const resSimpan = simpanPresetFotoKustom(label, resep);
    if (!resSimpan?.ok || !resSimpan?.preset) {
      return { ok: false, teks: tr('Gagal menyimpan preset foto (daftar penuh atau nama kosong).') };
    }
    const tersimpan = resSimpan.preset;
    try { salinResepFoto(tersimpan.nilai || resep); } catch { /* abaikan */ }
    catatUndoAgen(tr('Simpan preset foto "{nama}"', { nama: tersimpan.nama }), () => {
      hapusPresetFotoKustom(tersimpan.id);
      return true;
    });
    return {
      ok: true,
      teks: tr('Preset Darkroom "{nama}" disimpan ke Studio Foto & siap ditempel.', { nama: tersimpan.nama }),
      data: { id: tersimpan.id, nama: tersimpan.nama },
      aksi: [{ jenis: 'buka-layar', target: 'foto', label: tr('Buka Studio Foto') }],
    };
  },
});

daftar({
  id: 'piksel_proyek_lanjut',
  nama: 'Co-Pilot Studio Piksel Multi-Layer & Remap Palet',
  kategori: 'kreatif',
  deskripsi: 'Membuat proyek Studio Piksel multi-layer ukuran fleksibel (16/24/32/48/64) dengan daftar layer kustom (mis. "Latar,Garis,Warna"), atau melakukan remap warna palet pada proyek piksel yang sudah ada.',
  destruktif: false,
  params: {
    aksi: 'buat_multilayer|remap_palet',
    nama: 'string?',
    ukuran: 'number?',
    layers: 'string?',
    warnaDari: 'string?',
    warnaKe: 'string?',
    proyekId: 'string?',
  },
  async jalankan({
    aksi = 'buat_multilayer', nama = '', ukuran = 32, layers = 'Latar,Garis,Warna',
    warnaDari = '', warnaKe = '', proyekId = '',
  } = {}) {
    const mode = String(aksi || 'buat_multilayer').toLowerCase().trim();
    if (mode === 'buat_multilayer') {
      const uk = [16, 24, 32, 48, 64].includes(Number(ukuran)) ? Number(ukuran) : 32;
      const judul = String(nama || '').trim() || `Kanvas AI ${uk}×${uk}`;
      const namaLayers = String(layers || 'Latar,Garis,Warna')
        .split(/[,;]+/).map(x => x.trim()).filter(Boolean).slice(0, 6);
      const proyek = buatProyekBaru({ nama: judul, lebar: uk, tinggi: uk });
      if (namaLayers[0] && proyek.layer?.[0]) proyek.layer[0].nama = namaLayers[0];
      for (let i = 1; i < namaLayers.length; i++) {
        tambahLayerPiksel(proyek, namaLayers[i]);
      }
      let tersimpanProyek = false;
      try {
        await simpanProyekPiksel(proyek);
        const daftarSetelah = await daftarProyekPiksel();
        tersimpanProyek = Array.isArray(daftarSetelah) && daftarSetelah.some(x => x.id === proyek.id);
      } catch { tersimpanProyek = false; }
      if (!tersimpanProyek) {
        return { ok: false, teks: tr('Proyek Studio Piksel "{nama}" gagal disimpan (penyimpanan tidak tersedia).', { nama: judul }) };
      }
      return {
        ok: true,
        teks: tr('Proyek Studio Piksel "{nama}" ({uk}×{uk}, {n} layer: {daftar}) dibuat.', {
          nama: judul, uk, n: proyek.layer.length, daftar: proyek.layer.map(l => l.nama).join(', '),
        }),
        data: { id: proyek.id, ukuran: uk, layers: proyek.layer.map(l => l.nama) },
        aksi: [{ jenis: 'buka-layar', target: 'pixel', label: tr('Buka Studio Piksel') }],
      };
    }

    if (mode === 'remap_palet') {
      const dari = String(warnaDari || '').trim().toUpperCase();
      const ke = String(warnaKe || '').trim().toUpperCase();
      if (!/^#[0-9A-F]{6}$/.test(dari) || !/^#[0-9A-F]{6}$/.test(ke)) {
        return { ok: false, teks: tr('Berikan warnaDari dan warnaKe dalam format hex #RRGGBB.') };
      }
      let target = null;
      try {
        if (proyekId) {
          target = await muatProyekPiksel(proyekId);
          if (!target) {
            return { ok: false, teks: tr('Proyek Studio Piksel tidak ditemukan.') };
          }
        } else {
          const semua = await daftarProyekPiksel();
          if (semua?.[0]?.id) target = await muatProyekPiksel(semua[0].id);
        }
      } catch { /* abaikan */ }
      if (!target) {
        return { ok: false, teks: tr('Belum ada proyek Studio Piksel yang tersimpan untuk di-remap.') };
      }
      const hexKeAbgr = h => {
        const r = parseInt(h.slice(1, 3), 16);
        const g = parseInt(h.slice(3, 5), 16);
        const b = parseInt(h.slice(5, 7), 16);
        return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
      };
      const u1 = hexKeAbgr(dari);
      const u2 = hexKeAbgr(ke);
      let diubah = 0;
      for (const buf of Object.values(target.cels || {})) {
        if (!(buf instanceof Uint32Array)) continue;
        for (let i = 0; i < buf.length; i++) {
          if (buf[i] === u1) {
            buf[i] = u2;
            diubah++;
          }
        }
      }
      let tersimpanRemap = false;
      try {
        await simpanProyekPiksel(target);
        const cekUlang = await muatProyekPiksel(target.id);
        tersimpanRemap = !!cekUlang;
      } catch { tersimpanRemap = false; }
      if (!tersimpanRemap) {
        return { ok: false, teks: tr('Palet proyek "{nama}" gagal disimpan ke Studio Piksel (penyimpanan tidak tersedia).', { nama: target.nama }) };
      }
      return {
        ok: true,
        teks: tr('Palet proyek "{nama}" di-remap dari {dari} ke {ke} ({n} piksel diperbarui).', {
          nama: target.nama, dari, ke, n: diubah,
        }),
        aksi: [{ jenis: 'buka-layar', target: 'pixel', label: tr('Buka Studio Piksel') }],
      };
    }
    return { ok: false, teks: tr('Aksi "{aksi}" tidak dikenal.', { aksi: mode }) };
  },
});

daftar({
  id: 'renamer_pipeline_pro',
  nama: 'Simulasi Pipeline Renamer Pro (Diff)',
  kategori: 'kreatif',
  deskripsi: 'Menjalankan pipeline transformasi Renamer Pro nyata (slug, ascii, romaji, nomor urut arabic/romawi/alfabet, ekstrak tanggal, awalan/akhiran, ganti kata) pada daftar nama berkas dan menghasilkan pratinjau diff sebelum -> sesudah.',
  destruktif: false,
  params: {
    daftarNama: 'string',
    awalan: 'string?',
    akhiran: 'string?',
    gayaNomor: 'none|arabic|roman|alpha?',
    slug: 'boolean?',
    romaji: 'boolean?',
    cari: 'string?',
    ganti: 'string?',
    tanggalPola: 'boolean?',
  },
  async jalankan({
    daftarNama = '', awalan = '', akhiran = '', gayaNomor = 'none',
    slug = false, romaji = false, cari = '', ganti = '', tanggalPola = false,
  } = {}) {
    const items = String(daftarNama || '').split(/[\n,;]+/).map(x => x.trim()).filter(Boolean).slice(0, 30);
    if (!items.length) {
      return { ok: false, teks: tr('Berikan daftarNama berkas (pisahkan dengan koma atau baris baru).') };
    }
    const diff = items.map((namaAsli, idx) => {
      const titik = namaAsli.lastIndexOf('.');
      const base = titik > 0 ? namaAsli.slice(0, titik) : namaAsli;
      const ext = titik > 0 ? namaAsli.slice(titik) : '';
      let hasil = base;
      if (romaji) hasil = transliterasiRomaji(hasil);
      if (cari) hasil = hasil.split(String(cari)).join(String(ganti || ''));
      if (tanggalPola) {
        const dt = ekstrakTanggalDariNama(hasil);
        if (dt) {
          const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
          hasil = `${iso}_${hasil}`;
        }
      }
      if (slug) hasil = buatSlugPro(keAsciiBersih(hasil), '-');
      const num = gayaNomor && gayaNomor !== 'none'
        ? `${formatAngkaPro(idx + 1, { style: gayaNomor, digits: 2 })}_`
        : '';
      const baru = `${String(awalan || '')}${num}${hasil}${String(akhiran || '')}${ext}`;
      return { sebelum: namaAsli, sesudah: baru };
    });
    const teksDiff = diff.map(d => `• ${d.sebelum} → **${d.sesudah}**`).join('\n');
    return {
      ok: true,
      teks: `${tr('Pratinjau Diff Renamer Pro ({n} berkas):', { n: diff.length })}\n${teksDiff}`,
      data: { diff },
      aksi: [{ jenis: 'buka-layar', target: 'renamer', label: tr('Buka Renamer') }],
    };
  },
});

daftar({
  id: 'rutinitas_kelola',
  nama: 'AI Routines — Makro 1-Perintah',
  kategori: 'sistem',
  deskripsi: 'Melihat daftar AI Routines (aksi="daftar"), menjalankan rutinitas multi-langkah 1-ketuk ("jalankan" dengan nama: ritual_pagi, mode_belajar, tutup_hari, atau kustom), membuat rutinitas baru ("buat" dengan nama & langkahJson), atau menghapus rutinitas kustom ("hapus").',
  destruktif: false,
  params: {
    aksi: 'daftar|jalankan|buat|hapus',
    nama: 'string?',
    deskripsi: 'string?',
    langkahJson: 'string?',
  },
  async jalankan({ aksi = 'daftar', nama = '', deskripsi = '', langkahJson = '' } = {}) {
    const mode = String(aksi || 'daftar').toLowerCase().trim();
    if (mode === 'daftar') {
      const semua = daftarRutinitas();
      const baris = semua.map((r, i) => `${i + 1}. **${r.nama}** (${r.id})${r.bawaan ? ' [Bawaan]' : ''} — ${r.deskripsi || `${r.langkah.length} langkah`}`).join('\n');
      return { ok: true, teks: `${tr('Daftar AI Routines Hara:')}\n${baris}` };
    }
    if (mode === 'buat') {
      let langkah = [];
      try {
        langkah = JSON.parse(String(langkahJson || '[]'));
      } catch {
        return { ok: false, teks: tr('langkahJson harus berupa JSON array, misal [{"tool":"fokus_mulai","args":{"menit":30}}].') };
      }
      const baru = simpanRutinitasKustom({ nama, deskripsi, langkah });
      if (!baru) return { ok: false, teks: tr('Gagal membuat rutinitas — pastikan nama dan langkah valid.') };
      catatUndoAgen(tr('Buat rutinitas "{nama}"', { nama: baru.nama }), () => {
        hapusRutinitasKustom(baru.id);
        return true;
      });
      return {
        ok: true,
        teks: tr('AI Routine "{nama}" disimpan ({n} langkah).', { nama: baru.nama, n: baru.langkah.length }),
        data: { id: baru.id, nama: baru.nama },
      };
    }
    if (mode === 'hapus') {
      const target = cariRutinitas(nama);
      if (!target || target.bawaan) {
        return { ok: false, teks: tr('Rutinitas kustom "{nama}" tidak ditemukan atau merupakan bawaan.', { nama }) };
      }
      hapusRutinitasKustom(target.id);
      return { ok: true, teks: tr('Rutinitas "{nama}" dihapus.', { nama: target.nama }) };
    }
    if (mode === 'jalankan') {
      const target = cariRutinitas(nama);
      if (!target) {
        return { ok: false, teks: tr('Rutinitas "{nama}" tidak ditemukan. Panggil aksi="daftar" untuk melihat daftar.', { nama }) };
      }
      const laporan = [];
      for (const step of target.langkah) {
        const toolObj = REGISTRY.get(step.tool);
        if (!toolObj || toolObj.destruktif) {
          laporan.push(`• ${step.tool}: ${tr('dilewati (tidak tersedia/destruktif)')}`);
          continue;
        }
        const res = await jalankanTool(step.tool, step.args || {}, { konfirmasiDestruktif: true });
        laporan.push(`• ${toolObj.nama}: ${res?.teks || tr('Selesai')}`);
      }
      return {
        ok: true,
        teks: `${tr('AI Routine "{nama}" dijalankan:', { nama: target.nama })}\n${laporan.join('\n')}`,
      };
    }
    return { ok: false, teks: tr('Aksi "{aksi}" tidak dikenal.', { aksi: mode }) };
  },
});

daftar({
  id: 'memori_ingat_otomatis',
  nama: 'Simpan Fakta ke Memori Cerdas',
  kategori: 'memori',
  deskripsi: 'Menyimpan fakta atau preferensi jangka panjang pengguna ke Profil Memori Lapis-2 dengan deteksi duplikat otomatis.',
  destruktif: false,
  params: { fakta: 'string', kategori: 'identitas|preferensi|pekerjaan|hobi|tujuan|lainnya?' },
  async jalankan({ fakta = '', kategori = 'preferensi' } = {}, ctx = {}) {
    const isi = String(fakta || '').trim();
    if (!isi) return { ok: false, teks: tr('Sebutkan fakta yang ingin diingat.') };
    if (!memoriJangkaPanjangAktif()) {
      return { ok: false, teks: tr('Memori jangka panjang sedang dimatikan. Tidak ada fakta yang disimpan.') };
    }
    const kompartemen = ctx?.pembicara === 'owner' ? 'owner' : 'ordinary';
    const sudah = daftarProfilUser({ kompartemen }).some(p => p.isi.toLowerCase() === isi.toLowerCase());
    if (sudah) {
      return { ok: true, teks: tr('Fakta tersebut sudah tersimpan di memori: "{isi}".', { isi }) };
    }
    const tersimpan = tambahFaktaUser({ kategori, isi, kompartemen });
    if (!tersimpan) {
      return { ok: false, teks: tr('Fakta belum bisa disimpan ke memori saat ini.') };
    }
    return {
      ok: true,
      teks: tr('Tersimpan di Memori Cerdas [{kat}]: "{isi}".', { kat: kategori, isi }),
      aksi: [],
    };
  },
});

daftar({
  id: 'hara_bantuan_fitur',
  nama: 'Peta Pengetahuan Fitur Hara',
  kategori: 'sistem',
  deskripsi: 'Membaca peta pengetahuan resmi tentang fitur nyata aplikasi Hara (beranda, catatan, musik, kalender, studio, asisten, privasi) dan daftar kemampuannya. Panggil saat pengguna bertanya tentang fitur, cara pakai, atau kemampuan Hara.',
  destruktif: false,
  params: { topik: 'beranda|catatan|musik|kalender|studio|asisten|privasi|semua?' },
  async jalankan({ topik = 'semua' } = {}) {
    const teks = cariPetaFiturHara(topik);
    return {
      ok: true,
      teks: `${tr('Peta Fitur Nyata Aplikasi Hara:')}\n\n${teks}`,
    };
  },
});

/* ── API PUBLIK TOOL REGISTRY ───────────────────────────────────────────── */

/* Tool bertipe observasi/baca: hasil teksnya dikembalikan ke Agentic Loop agar AI dapat
   membaca data asli Hara lalu memutuskan langkah berikutnya atau menyusun jawaban final. */
const TOOL_OBSERVASI = new Set([
  'catatan_cari',
  'catatan_relasi',
  'catatan_jalur_relasi',
  'catatan_konflik_relasi',
  'catatan_ringkas',
  'catatan_baca',
  'catatan_baca_struktur',
  'kalender_lihat',
  'kalender_cari_slot',
  'hara_ringkasan',
  'web_search',
  'baca_halaman',
  'kalkulator',
  'sistem_kesehatan_penyimpanan',
  'musik_wrapped',
  'musik_status_audio',
  'renamer_pratinjau',
  'renamer_pipeline_pro',
  'hara_bantuan_fitur',
  'kurikulum_rencana',
]);

/* Dynamic Tool Router (AI Hara v2 — Fase C):
   Memetakan pesan & layar aktif ke klaster domain relevan agar payload Native Function Calling
   tetap ramping (< ~28–32 tool) dan hemat token meskipun Registry terus berkembang (>60 tool). */
const POLA_DOMAIN_TOOL = [
  { kat: 'musik', re: /\b(musik|music|lagu|song|track|putar|play|pause|jeda|skip|next|prev|tempo|pitch|semitone|slowed|reverb|nightcore|8d|lofi|lo-?fi|echo|delay|spasial|spatial|dsp|konvolusi|eq|equalizer|ekualiser|bass|treble|antrean|queue|shuffle|repeat|playlist|lirik|lyrics|loop|seek|sleep\s*timer|wrapped|dj|momen|audio|suara)\b/i },
  { kat: 'catatan', re: /\b(catatan|note|notes|vault|blok|block|tabel|table|callout|toggle|math|chart|diagram|mermaid|gambar|image|wikilink|graf|graph|relasi|hubungan|konflik|inbox|triage|tag|pin|arsip|archive|jurnal|journal|rapikan|rangkum|ringkas|todo|to-?do|tulis|edit|sisip|hapus)\b/i },
  { kat: 'kalender', re: /\b(kalender|calendar|jadwal|schedule|agenda|event|acara|rapat|meeting|slot|kosong|time.?block|tugas|task|deadline|besok|lusa|minggu|hari\s+ini|pomodoro|fokus|focus|ambience|hujan|deep\s*work|kurikulum|belajar)\b/i },
  { kat: 'fokus', re: /\b(pomodoro|fokus|focus|deep\s*work|ritual|ambience|hujan|kafe|ombak|standby|konsentrasi)\b/i },
  { kat: 'beranda', re: /\b(beranda|home|tema|theme|jam|clock|font|partikel|glass|widget|cuaca|weather|standby|mood|habit|kebiasaan|countdown|hitung\s*mundur|coretan|prioritas|top\s*3|briefing|rekap|dompet|saldo|uang|pengeluaran|pemasukan|anggaran|langganan|cicilan|utang|piutang|safe.?to.?spend|ritme|energi|syukur|napas)\b/i },
  { kat: 'kreatif', re: /\b(foto|photo|darkroom|lut|film|filter|preset|kolase|collage|piksel|pixel|sprite|palet|palette|kanvas|canvas|layer|animasi|renamer|rename|ganti\s*nama|berkas|file|exif|id3|regex|pola|zine|komik|comic|panel|balon|dialog|storyboard|cbz|mini-?zine|qr|qrcode|barcode|qris|vcard|ean|isbn|scan\s+qr|dokumen|document\s*scanner|scan\s+dokumen|pindai\s+dokumen|ocr|ktp|searchable\s+pdf|tanda\s+tangan|redaksi|watermark)\b/i },
  { kat: 'sistem', re: /\b(bantuan|help|fitur|feature|cara|bagaimana|buka|layar|screen|navigasi|gelap|terang|dark|light|bahasa|language|hitung|kalkulator|calculator|konverter|converter|diskon|split\s+bill|cicilan|pinjaman|amortisasi|ipk|gpa|bmi|bbm|rekam|rekaman|recorder|voice\s*recorder|audio\s*editor|wave\s*form|bookmark|penanda|trim|noise\s*reduction|mikrofon|microphone|clipboard|papan\s*klip|tempel|paste|snippet|cache|penyimpanan|storage|vault|rutinitas|routine|makro|ingat|memori|memory)\b/i },
  { kat: 'web', re: /\b(cari\s+web|google|internet|berita|news|online|url|https?:\/\/|halaman\s+web|cuaca\s+terkini|harga|kurs|terbaru)\b/i },
];

const TOOL_INTI_SELALU = new Set([
  'hara_bantuan_fitur',
  'hara_ringkasan',
  'navigasi_buka',
  'memori_ingat_otomatis',
  'dompet_ringkas',
  'ritme_ringkas',
  'zine_ringkas',
]);

export function pilihKategoriToolRelevan(pesan = '', layarAktif = '') {
  const teks = String(pesan || '').trim();
  const dipilih = new Set();
  for (const p of POLA_DOMAIN_TOOL) {
    if (p.re.test(teks)) dipilih.add(p.kat);
  }
  const layar = String(layarAktif || '').toLowerCase();
  if (layar.includes('musik')) dipilih.add('musik');
  else if (layar.includes('note') || layar.includes('catatan') || layar === 'editor') dipilih.add('catatan');
  else if (layar.includes('kalender') || layar.includes('calendar') || layar === 'task') dipilih.add('kalender');
  else if (layar.includes('foto') || layar.includes('pixel') || layar.includes('renamer') || layar.includes('zine') || layar === 'qr' || layar === 'dokumen') dipilih.add('kreatif');
  else if (layar === 'home' || layar === 'beranda' || layar.includes('dompet') || layar.includes('ritme')) dipilih.add('beranda');
  else if (layar === 'kalkulator' || layar === 'rekaman' || layar === 'audio-editor' || layar === 'klip') dipilih.add('sistem');
  return dipilih;
}

daftar({
  id: 'dompet_ringkas',
  kategori: 'beranda',
  nama: 'Ringkasan Dompet & Langganan',
  deskripsi: 'Menjawab pertanyaan keuangan lokal dari Dompet (saldo, pengeluaran terbesar, sisa anggaran, atau langganan jatuh tempo). 100% offline.',
  parameter: { type: 'object', properties: { pertanyaan: { type: 'string' } } },
  async jalankan(args = {}) {
    const [{ apakahDompetTerkunci, muatDompet }, { jawabTanyaDompet }] = await Promise.all([
      import('../dompet/simpan.js?v=20261216024527'),
      import('../dompet/logika.js?v=20261216024527'),
    ]);
    if (apakahDompetTerkunci()) {
      return { ok: false, teks: tr('Dompet sedang terkunci dengan enkripsi AES-GCM. Buka kunci di layar Dompet dulu.') };
    }
    const dataDompet = muatDompet();
    if (!dataDompet) {
      return { ok: false, teks: tr('Data Dompet tidak dapat dibaca saat ini. Coba buka layar Dompet dulu.') };
    }
    const teks = jawabTanyaDompet(args.pertanyaan || '', dataDompet);
    return { ok: true, teks };
  },
});

daftar({
  id: 'dompet_catat',
  kategori: 'beranda',
  nama: 'Catat Transaksi Dompet',
  deskripsi: 'Mencatat pemasukan, pengeluaran, atau langganan baru ke Dompet dari teks singkat (mis. "kopi 25rb"). Wajib konfirmasi 1-ketuk pengguna & mendukung Undo.',
  destruktif: true,
  params: { teks: 'string' },
  ringkasKonfirmasi(args = {}) {
    return tr('Catat ke Dompet: "{teks}"?', { teks: String(args.teks || '').trim() });
  },
  async jalankan(args = {}) {
    const [{ apakahDompetTerkunci, muatDompet, tambahTransaksi, tambahLangganan, urungkanAksiDompet }, { uraiInputCepat, formatNominal }] = await Promise.all([
      import('../dompet/simpan.js?v=20261216024527'),
      import('../dompet/logika.js?v=20261216024527'),
    ]);
    if (apakahDompetTerkunci()) {
      return { ok: false, teks: tr('Dompet sedang terkunci dengan enkripsi AES-GCM. Buka kunci di layar Dompet dulu.') };
    }
    const parsed = uraiInputCepat(args.teks || '');
    if (!parsed) {
      return { ok: false, teks: tr('Masukkan judul dan nominal, mis. "kopi 25rb".') };
    }
    const d = muatDompet();
    if (!d) {
      return { ok: false, teks: tr('Data Dompet tidak dapat dibaca saat ini. Coba buka layar Dompet dulu.') };
    }
    if (parsed.langganan) {
      await tambahLangganan({ nama: parsed.judul, nominal: parsed.nominal, siklus: parsed.siklus, kategori: parsed.kategori, jatuhTempo: parsed.tanggal });
    } else {
      await tambahTransaksi(parsed);
    }
    catatUndoAgen(tr('Catat Dompet: {judul}', { judul: parsed.judul }), async () => { await urungkanAksiDompet(); return true; });
    return {
      ok: true,
      teks: tr('Tercatat di Dompet: {judul} ({nominal}).', { judul: parsed.judul, nominal: formatNominal(parsed.nominal, d?.mataUang || 'IDR', !!d?.sembunyiNominal) }),
      aksi: [{ jenis: 'buka-layar', target: 'dompet', label: tr('Buka Dompet') }],
    };
  },
});

daftar({
  id: 'ritme_ringkas',
  kategori: 'beranda',
  nama: 'Ringkasan Ritme Harian & Mood',
  deskripsi: 'Menjawab pertanyaan tentang check-in mood, energi, kebiasaan paling terjaga, dan mode istirahat 7 hari terakhir. 100% offline.',
  parameter: { type: 'object', properties: {} },
  async jalankan() {
    const [{ apakahRitmeTerkunci, muatRitme }, { jawabTanyaRitme }] = await Promise.all([
      import('../ritme/simpan.js?v=20261216024527'),
      import('../ritme/logika.js?v=20261216024527'),
    ]);
    if (apakahRitmeTerkunci()) {
      return { ok: false, teks: tr('Ritme Harian sedang terkunci dengan enkripsi AES-GCM. Buka kunci di layar Ritme dulu.') };
    }
    const dataRitme = muatRitme();
    if (!dataRitme) {
      return { ok: false, teks: tr('Data Ritme Harian tidak dapat dibaca saat ini. Coba buka layar Ritme dulu.') };
    }
    return { ok: true, teks: jawabTanyaRitme(dataRitme) };
  },
});

daftar({
  id: 'ritme_catat',
  kategori: 'beranda',
  nama: 'Catat Check-in Ritme Harian',
  deskripsi: 'Menyimpan check-in mood, energi (1–5), dan catatan singkat ke Ritme Harian dari teks biasa (mis. "cerah 5 olahraga pagi"). Wajib konfirmasi 1-ketuk & mendukung Undo.',
  destruktif: true,
  params: { teks: 'string' },
  ringkasKonfirmasi(args = {}) {
    return tr('Catat check-in Ritme: "{teks}"?', { teks: String(args.teks || '').trim() });
  },
  async jalankan(args = {}) {
    const [{ apakahRitmeTerkunci, muatRitme, simpanCheckInMood, urungkanAksiRitme }, { uraiCheckInCepat, infoMood }] = await Promise.all([
      import('../ritme/simpan.js?v=20261216024527'),
      import('../ritme/logika.js?v=20261216024527'),
    ]);
    if (apakahRitmeTerkunci()) {
      return { ok: false, teks: tr('Ritme Harian sedang terkunci dengan enkripsi AES-GCM. Buka kunci di layar Ritme dulu.') };
    }
    const parsed = uraiCheckInCepat(args.teks || '');
    if (!parsed) return { ok: false, teks: tr('Sebutkan mood atau catatan singkat, mis. "cerah 5 habis olahraga".') };
    if (!muatRitme()) {
      return { ok: false, teks: tr('Data Ritme Harian tidak dapat dibaca saat ini. Coba buka layar Ritme dulu.') };
    }
    simpanCheckInMood(parsed);
    catatUndoAgen(tr('Check-in Ritme: {mood}', { mood: infoMood(parsed.mood).nama }), () => { urungkanAksiRitme(); return true; });
    return {
      ok: true,
      teks: tr('Check-in Ritme tersimpan: {mood} (Energi {e}/5).', { mood: tr(infoMood(parsed.mood).nama), e: parsed.energi }),
      aksi: [{ jenis: 'buka-layar', target: 'ritme', label: tr('Buka Ritme') }],
    };
  },
});

daftar({
  id: 'zine_ringkas',
  kategori: 'beranda',
  nama: 'Ringkasan Proyek Studio Zine',
  deskripsi: 'Meringkas proyek zine/komik aktif (judul, halaman, panel terisi gambar, balon/SFX, arah baca). 100% offline.',
  parameter: { type: 'object', properties: {} },
  async jalankan() {
    const [{ muatProyekZineAktif, daftarProyekZine }, { jawabTanyaZine }] = await Promise.all([
      import('../zine/simpan.js?v=20261216024527'),
      import('../zine/logika.js?v=20261216024527'),
    ]);
    if (!daftarProyekZine().length) {
      return { ok: true, teks: tr('Belum ada proyek Studio Zine & Komik aktif.') };
    }
    return { ok: true, teks: jawabTanyaZine(muatProyekZineAktif()) };
  },
});

daftar({
  id: 'zine_buat_skrip',
  kategori: 'beranda',
  nama: 'Buat Draf Storyboard Zine & Komik',
  deskripsi: 'Membuat proyek zine/komik baru berisi halaman sampul dan panel narasi/dialog dari naskah singkat. Wajib konfirmasi 1-ketuk pengguna.',
  destruktif: true,
  params: { judul: 'string', naskah: 'string' },
  ringkasKonfirmasi(args = {}) {
    return tr('Buat draf zine "{judul}"?', { judul: String(args.judul || 'Zine Baru').trim() });
  },
  async jalankan(args = {}) {
    const [{ simpanProyekZine, daftarProyekZine }, { proyekZineBaru, buatHalamanZine, buatBalon, bangunStoryboardDariTeks }] = await Promise.all([
      import('../zine/simpan.js?v=20261216024527'),
      import('../zine/logika.js?v=20261216024527'),
    ]);
    const p = proyekZineBaru(args.judul || 'Storyboard Hara');
    p.halaman = bangunStoryboardDariTeks(p.judul, args.naskah || '', buatHalamanZine, buatBalon);
    const hasilSimpan = simpanProyekZine(p);
    const terdaftar = daftarProyekZine().some(x => x.id === hasilSimpan?.proyek?.id);
    if (!terdaftar) {
      return { ok: false, teks: tr('Draf zine "{judul}" gagal disimpan (penyimpanan tidak tersedia).', { judul: p.judul }) };
    }
    return {
      ok: true,
      teks: tr('Draf zine "{judul}" dibuat ({n} halaman).', { judul: p.judul, n: p.halaman.length }),
      aksi: [{ jenis: 'buka-layar', target: 'zine', label: tr('Buka Studio Zine') }],
    };
  },
});

export function adalahToolObservasi(id) {
  return TOOL_OBSERVASI.has(String(id || ''));
}

export function daftarSkemaTools() {
  return [...REGISTRY.values()].map(t => ({
    id: t.id,
    nama: t.nama,
    kategori: t.kategori,
    deskripsi: t.deskripsi,
    destruktif: !!t.destruktif,
    observasi: TOOL_OBSERVASI.has(t.id),
    params: t.params,
  }));
}

/* Konversi parameter ringkas Hara ('string', 'number?', 'gelap|terang') ke JSON Schema OpenAI Function Calling. */
function konversiParamKeJsonSchema(rawSpec = '') {
  const spec = String(rawSpec || 'string').trim();
  const opsional = spec.endsWith('?') || /opsional/i.test(spec);
  const bersih = spec.replace(/\?$/, '').trim();
  if (/^number$/i.test(bersih) || /^menit/i.test(bersih) || /^durasi/i.test(bersih)) {
    return { schema: { type: 'number', description: bersih }, opsional };
  }
  if (/^boolean$/i.test(bersih)) {
    return { schema: { type: 'boolean', description: bersih }, opsional };
  }
  if (bersih.includes('|') && !bersih.includes(' ')) {
    const enumList = bersih.split('|').map(x => x.trim()).filter(Boolean);
    return { schema: { type: 'string', enum: enumList }, opsional };
  }
  return { schema: { type: 'string', description: bersih || 'string' }, opsional };
}

daftar({
  id: 'hitung_presisi',
  kategori: 'beranda',
  nama: 'Kalkulator Presisi & Statistik',
  deskripsi: 'Menghitung ekspresi matematika, persen, bunga majemuk, statistik angka, atau validasi JSON/Regex secara deterministik tanpa menebak.',
  params: { ekspresi: 'string?', mode: 'matematika|bunga|statistik|json|regex?', teks: 'string?', pola: 'string?' },
  async jalankan(args = {}) {
    const K = await import('./kalkulator-lokal.js?v=20261216024527');
    const mode = String(args.mode || 'matematika').toLowerCase();
    if (!['matematika', 'bunga', 'statistik', 'json', 'regex'].includes(mode)) {
      return { ok: false, teks: tr('Mode hitung tidak dikenal. Pilihan: matematika, bunga, statistik, json, regex.') };
    }
    if (mode === 'json' || mode === 'regex') {
      const r = K.validasiJsonAtauRegex({ mode, teks: args.teks || args.ekspresi || '', pola: args.pola || '' });
      return { ok: true, teks: r.valid ? (mode === 'regex' ? `Regex valid · cocok=${r.cocok}` : `JSON valid (${r.tipe}${r.kunci?.length ? `: ${r.kunci.join(', ')}` : ''})`) : `Tidak valid: ${r.galat}`, data: r };
    }
    if (mode === 'statistik') {
      const nums = String(args.ekspresi || args.teks || '').split(/[\s,;]+/).map(Number).filter(Number.isFinite);
      const r = K.hitungStatistikDaftar(nums);
      return r.ok
        ? { ok: true, teks: `n=${r.jumlah} · total=${formatAngka(r.total)} · rata=${formatAngka(r.rata)} · median=${formatAngka(r.median)} · min=${formatAngka(r.min)} · max=${formatAngka(r.max)}`, data: r }
        : { ok: false, teks: r.galat };
    }
    const r = K.hitungMatematikaAman(args.ekspresi || args.teks || '');
    return r.ok
      ? { ok: true, teks: `${r.ekspresi} = ${formatAngka(r.hasil)}`, data: r }
      : { ok: false, teks: r.galat };
  },
});

daftar({
  id: 'qr_buat',
  kategori: 'kreatif',
  nama: 'Buat QR Code & Kartu Cepat',
  deskripsi: 'Membuat QR code (URL/teks/Wi-Fi) dan menyimpannya ke Kartu QR Cepat Hara secara offline.',
  parameter: {
    type: 'object',
    properties: {
      isi: { type: 'string' },
      judul: { type: 'string' },
      simpanKartu: { type: 'boolean' },
    },
    required: ['isi'],
  },
  async jalankan(args = {}) {
    const teks = String(args.isi || '').trim();
    if (!teks) return { ok: false, teks: tr('Isi QR tidak boleh kosong.') };
    const [{ buatQrKustom }, { qrTerkunci, simpanKartuQr }] = await Promise.all([
      import('../qr/qr-gen.js?v=20261216024527'),
      import('../qr/simpan.js?v=20261216024527'),
    ]);
    const qr = buatQrKustom(teks, { ecc: 'M' });
    let infoKartu = '';
    if (args.simpanKartu) {
      if (qrTerkunci()) {
        infoKartu = tr(' (kartu tidak disimpan: QR Toolkit terkunci)');
      } else {
        const kartu = simpanKartuQr({ judul: String(args.judul || teks.slice(0, 28)), raw: teks, jenis: 'qr' });
        infoKartu = kartu ? ' & disimpan ke Kartu QR Cepat' : tr(' (kartu tidak disimpan)');
      }
    }
    return {
      ok: true,
      teks: `QR Code siap (v${qr.versi}, skor keterbacaan ${qr.scanability.skor}/100${infoKartu}).`,
      data: { versi: qr.versi, skor: qr.scanability.skor, dataUrl: qr.dataUrl },
      aksi: [{ jenis: 'buka-layar', target: 'qr', label: tr('Buka QR & Barcode') }],
    };
  },
});

daftar({
  id: 'qr_riwayat_cari',
  kategori: 'kreatif',
  nama: 'Cari Riwayat Scan QR & Barcode',
  deskripsi: 'Mencari riwayat pemindaian QR/barcode lokal (menghormati kunci AES-GCM & menyamarkan item sensitif).',
  parameter: { type: 'object', properties: { kueri: { type: 'string' } } },
  async jalankan(args = {}) {
    const { qrTerkunci, daftarRiwayatQr } = await import('../qr/simpan.js?v=20261216024527');
    if (qrTerkunci()) return { ok: false, teks: tr('Riwayat QR sedang terkunci (AES-GCM). Buka dulu di QR & Barcode Toolkit.') };
    const hasil = daftarRiwayatQr({ kueri: String(args.kueri || '') }).slice(0, 5);
    if (!hasil.length) return { ok: true, teks: tr('Belum ada riwayat QR/barcode yang cocok.'), aksi: [{ jenis: 'buka-layar', target: 'qr', label: tr('Buka QR & Barcode') }] };
    const baris = hasil.map(x => `• [${x.format}] ${x.sensitif ? `${x.label} (sensitif disamarkan)` : x.ringkas}`);
    return { ok: true, teks: `Ditemukan ${hasil.length} riwayat QR/barcode:\n${baris.join('\n')}`, aksi: [{ jenis: 'buka-layar', target: 'qr', label: tr('Buka QR & Barcode') }] };
  },
});

daftar({
  id: 'dokumen_cari',
  kategori: 'kreatif',
  nama: 'Cari Arsip Document Scanner',
  deskripsi: 'Mencari dokumen hasil scan berdasarkan judul atau teks OCR (menghormati kunci folder sensitif AES-GCM).',
  parameter: { type: 'object', properties: { kueri: { type: 'string' } } },
  async jalankan(args = {}) {
    const { daftarDokumen, brankasDokumenTerkunci } = await import('../dokumen/simpan.js?v=20261216024527');
    const hasil = (await daftarDokumen({ kueri: String(args.kueri || '') })).slice(0, 6);
    const infoKunci = brankasDokumenTerkunci() ? ' (folder sensitif sedang terkunci AES-GCM)' : '';
    if (!hasil.length) {
      return {
        ok: true,
        teks: `${tr('Belum ada dokumen hasil scan yang cocok.')}${infoKunci}`,
        aksi: [{ jenis: 'buka-layar', target: 'dokumen', label: tr('Buka Document Scanner') }],
      };
    }
    const baris = hasil.map(d => `• ${d.judul} (${(d.halaman || []).length} hal${d.sensitif ? ', sensitif' : ''})`);
    return {
      ok: true,
      teks: `Ditemukan ${hasil.length} dokumen${infoKunci}:\n${baris.join('\n')}`,
      aksi: [{ jenis: 'buka-layar', target: 'dokumen', label: tr('Buka Document Scanner') }],
    };
  },
});

daftar({
  id: 'dokumen_ringkas',
  kategori: 'kreatif',
  nama: 'Ringkas Statistik Document Scanner',
  deskripsi: 'Menampilkan jumlah dokumen, halaman, dan folder hasil scan (tanpa membocorkan folder sensitif terkunci).',
  parameter: { type: 'object', properties: {} },
  async jalankan() {
    const { muatStateDokumen, ambilRingkasanAmanDokumen } = await import('../dokumen/simpan.js?v=20261216024527');
    await muatStateDokumen();
    const r = ambilRingkasanAmanDokumen();
    return {
      ok: true,
      teks: `Arsip Document Scanner: ${r.jumlahDokumen} dokumen (${r.jumlahHalaman} halaman) dalam ${r.jumlahFolder} folder${r.terkunci ? ' · brankas sensitif TERKUNCI' : ''}.`,
      data: r,
      aksi: [{ jenis: 'buka-layar', target: 'dokumen', label: tr('Buka Document Scanner') }],
    };
  },
});

daftar({
  id: 'kalkulator_riwayat',
  kategori: 'sistem',
  nama: 'Ringkas Riwayat Calculator Suite',
  deskripsi: 'Menampilkan hasil terakhir (Ans), nilai memori (M), dan beberapa perhitungan terakhir dari Calculator Suite.',
  parameter: { type: 'object', properties: {} },
  async jalankan() {
    const { muatStateKalkulator, ambilRingkasanKalkulator } = await import('../kalkulator/simpan.js?v=20261216024527');
    const st = muatStateKalkulator();
    const r = ambilRingkasanKalkulator();
    const baris = st.riwayat.slice(0, 5).map(x => `• ${x.label ? `[${x.label}] ` : ''}${x.ekspresi} = ${x.hasil}`);
    return {
      ok: true,
      teks: `Calculator Suite: ${r.jumlahRiwayat} riwayat · Ans=${r.ans} · Memori=${r.memori}${baris.length ? `\n${baris.join('\n')}` : ''}`,
      data: r,
      aksi: [{ jenis: 'buka-layar', target: 'kalkulator', label: tr('Buka Calculator Suite') }],
    };
  },
});

daftar({
  id: 'rekaman_ringkas',
  kategori: 'sistem',
  nama: 'Ringkas Pustaka Voice Recorder',
  deskripsi: 'Menampilkan jumlah rekaman, total durasi, penanda waktu, dan rekaman terbaru di Voice Recorder tanpa membaca isi audio.',
  parameter: { type: 'object', properties: {} },
  async jalankan() {
    const { ambilRingkasanRekaman } = await import('../rekaman/simpan.js?v=20261216024527');
    const r = await ambilRingkasanRekaman();
    const m = Math.floor(r.durasi / 60);
    const d = Math.round(r.durasi % 60);
    return {
      ok: true,
      teks: `Voice Recorder: ${r.jumlah} rekaman · ${m} menit ${d} detik · ${r.bookmark} penanda${r.terbaru ? ` · terbaru: "${r.terbaru.judul}"` : ''}.`,
      data: { jumlah: r.jumlah, durasi: r.durasi, bookmark: r.bookmark, folder: r.folder, ukuran: r.ukuran },
      aksi: [{ jenis: 'buka-layar', target: 'rekaman', label: tr('Buka Voice Recorder') }],
    };
  },
});

daftar({
  id: 'analisis_tanggal',
  kategori: 'kalender',
  nama: 'Hitung Selisih / Tambah Tanggal',
  deskripsi: 'Menghitung selisih hari antar dua tanggal YYYY-MM-DD atau menambah N hari dari suatu tanggal beserta nama harinya.',
  params: { dari: 'string?', ke: 'string?', tambahHari: 'number?' },
  async jalankan(args = {}) {
    const K = await import('./kalkulator-lokal.js?v=20261216024527');
    const r = K.hitungTanggalDeterministik(args);
    if (!r.ok) return { ok: false, teks: r.galat };
    if (r.mode === 'tambah') return { ok: true, teks: `${r.awal} + ${r.hari} hari = ${r.hasil} (${r.namaHari}).`, data: r };
    return { ok: true, teks: `Selisih ${r.awal} → ${r.tujuan}: ${r.selisihHari} hari (jatuh pada ${r.namaHariTujuan}).`, data: r };
  },
});

/* Daftar tool dalam format Native OpenAI Function Calling (`tools` payload).
   Jika `pesan` diberikan, Dynamic Tool Router menyingkirkan tool tak relevan dan hanya
   mengirimkan klaster paling presisi (4–8 tool) agar model tidak bingung/terbelit (U4 & #8).
   Mendukung `t.params` MAUPUN `t.parameter.properties`! */
function skorRelevansiTool(t, pesanLow, katAktif) {
  let skor = 0;
  if (katAktif?.has(t.kategori)) skor += 14;
  if (TOOL_INTI_SELALU.has(t.id)) skor += 4;
  const hay = `${t.id.replace(/_/g, ' ')} ${t.nama || ''} ${t.deskripsi || ''}`.toLowerCase();
  const kata = pesanLow.match(/[a-z0-9\u3040-\u9fff]{3,}/g) || [];
  for (const w of kata.slice(0, 12)) {
    if (t.id.includes(w)) skor += 18;
    else if (hay.includes(w)) skor += 6;
  }
  return skor;
}

export function validasiDanPerbaikiArgumenTool(toolId, args = {}) {
  const tool = REGISTRY.get(toolId);
  if (!tool) return { ok: false, args: {}, galat: `Tool "${toolId}" tidak ditemukan.` };
  const hasil = (args && typeof args === 'object') ? { ...args } : {};
  const skemaRaw = tool.params && typeof tool.params === 'object'
    ? tool.params
    : (tool.parameter?.properties || {});
  const hilang = [];
  for (const [k, spec] of Object.entries(skemaRaw)) {
    const strSpec = typeof spec === 'string' ? spec : (spec?.type || 'string');
    const opsional = typeof spec === 'string'
      ? (spec.endsWith('?') || /opsional/i.test(spec))
      : !(Array.isArray(tool.parameter?.required) && tool.parameter.required.includes(k));
    if (hasil[k] === undefined || hasil[k] === null || hasil[k] === '') {
      if (!opsional) hilang.push(k);
      continue;
    }
    if (/^number/i.test(strSpec) && typeof hasil[k] === 'string') {
      const mentahAngka = hasil[k].trim();
      /* Tolak string non-angka atau sufiks unit ("5rb", "abc") agar tidak berubah diam-diam jadi 0 atau 5 */
      if (/^-?\d+(?:[.,]\d+)?$/.test(mentahAngka)) {
        const n = Number(mentahAngka.replace(',', '.'));
        if (Number.isFinite(n)) hasil[k] = n;
      } else {
        const dibersihkan = mentahAngka.replace(/[^\d.-]/g, '');
        if (/^-?\d+(?:\.\d+)?$/.test(dibersihkan) && !/[a-zA-Z]/.test(mentahAngka)) {
          const n = Number(dibersihkan);
          if (Number.isFinite(n)) hasil[k] = n;
        }
      }
    } else if (/^boolean/i.test(strSpec) && typeof hasil[k] === 'string') {
      hasil[k] = /^(?:true|ya|1|on|aktif)$/i.test(hasil[k].trim());
    }
  }
  if (hilang.length) {
    return { ok: false, args: hasil, galat: `Argumen wajib belum terisi untuk ${toolId}: ${hilang.join(', ')}.` };
  }
  return { ok: true, args: hasil };
}

export function daftarToolsOpenAi({ izinkanWeb = false, pesan = '', layarAktif = '', maks = 8 } = {}) {
  const pakaiRouter = !!String(pesan || '').trim();
  const pesanLow = String(pesan || '').toLowerCase();
  const katAktif = pakaiRouter ? pilihKategoriToolRelevan(pesan, layarAktif) : null;
  const semua = [...REGISTRY.values()].filter(t => izinkanWeb || t.kategori !== 'web');
  const batas = Math.max(4, Math.min(30, Number(maks) || 8));

  let terpilih = semua;
  if (pakaiRouter) {
    const berSkor = semua
      .map(t => ({ t, skor: skorRelevansiTool(t, pesanLow, katAktif) }))
      .sort((a, b) => b.skor - a.skor);
    const relevan = berSkor.filter(x => x.skor > 0);
    terpilih = (relevan.length ? relevan : berSkor).slice(0, batas).map(x => x.t);
    // Bantuan tetap tersedia meski skor alat domain memenuhi seluruh slot.
    const bantuan = REGISTRY.get('hara_bantuan_fitur');
    if (bantuan && !terpilih.includes(bantuan)) {
      terpilih = [...terpilih.slice(0, batas - 1), bantuan];
    }
  }

  const out = [];
  for (const t of terpilih) {
    const properties = {};
    const required = [];
    if (t.params && typeof t.params === 'object') {
      for (const [k, v] of Object.entries(t.params)) {
        const { schema, opsional } = konversiParamKeJsonSchema(v);
        properties[k] = schema;
        if (!opsional) required.push(k);
      }
    } else if (t.parameter?.properties && typeof t.parameter.properties === 'object') {
      for (const [k, v] of Object.entries(t.parameter.properties)) {
        properties[k] = { type: v?.type || 'string', ...(v?.description ? { description: v.description } : {}) };
      }
      if (Array.isArray(t.parameter.required)) required.push(...t.parameter.required);
    }
    out.push({
      type: 'function',
      function: {
        name: t.id,
        description: `${t.deskripsi}${t.destruktif ? ' (Destruktif: butuh konfirmasi 1-ketuk pengguna)' : ''}`,
        parameters: {
          type: 'object',
          properties,
          ...(required.length ? { required } : {}),
        },
      },
    });
  }
  return out;
}

export function ambilTool(id) {
  return REGISTRY.get(id) || null;
}

export function batalKonfirmasiCatatan(k) {
  const token=k?.args?.token;
  if (!token) return;
  if (k.tool==='catatan_edit_blok') batalBlok(token);
  if (k.tool==='catatan_presisi') batalDraf(token);
  if (k.tool==='catatan_buat_terstruktur') batalPembuatan(token);
}

export async function jalankanTool(id, args = {}, opsi = {}) {
  if (id==='catatan_buat_terstruktur' && opsi.sudahKonfirmasi) return buatTerstruktur(args.token,catatUndoAgen);
  if (id==='catatan_presisi' && opsi.sudahKonfirmasi) return terapkanEdit(args.token,catatUndoAgen);
  const tool = REGISTRY.get(id);
  if (!tool) {
    return { ok: false, teks: tr('Perintah "{id}" tidak tersedia.', { id }) };
  }
  if (id==='catatan_edit_blok') {
    if (!opsi.sudahKonfirmasi) return siapkanBlok(tool,args);
    const d = drafBlok;
    if (!d || d.token!==args.token) return blokBatal();
    batalBlok(d.token);
    if (Date.now()>d.akhir || findNote(d.args.noteId)!==d.n || versiBlok(d.n)!==d.versi) return blokBatal();
    args = d.args;
  }
  const wajibKonfirmasi = !!tool.destruktif && opsi.konfirmasiDestruktif !== false && !opsi.sudahKonfirmasi;
  if (wajibKonfirmasi) {
    const ringkasan = typeof tool.ringkasKonfirmasi === 'function'
      ? tool.ringkasKonfirmasi(args)
      : tr('Konfirmasi jalankan aksi "{nama}"?', { nama: tool.nama });
    return {
      ok: true,
      butuhKonfirmasi: true,
      konfirmasi: {
        tool: tool.id,
        args: { ...args },
        ringkasan,
        status: 'menunggu',
      },
      teks: ringkasan,
      aksi: [],
    };
  }
  try {
    return await tool.jalankan(args, opsi.ctx || {});
  } catch (e) {
    return {
      ok: false,
      teks: tr('Terjadi kendala saat menjalankan {nama}: {galat}', {
        nama: tool.nama,
        galat: e?.message || 'error',
      }),
    };
  }
}
