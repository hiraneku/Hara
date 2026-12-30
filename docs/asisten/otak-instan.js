/* Otak Instan Offline Asisten Karakter Hara (0 MB, < 10 ms, 100% lokal).
   - Parser tanggal & jam alami multilingual (ID / EN / JA).
   - Intent router berlapis yang terhubung ke Tool Registry Hara.
   - Fallback RAG lokal (mencari di Catatan, Agenda, Tugas, & Musik tanpa membocorkan catatan terkunci).
   - Gaya karakter personal + sapaan Living Context. */

import { t as tr } from '../core/i18n.js?v=20261216024527';
import { ambilPrefAsisten, ubahPrefAsisten } from './simpan.js?v=20261216024527';
import { simpanKonfirmasiMemori } from './klarifikasi.js?v=20261216024527';
import {
  karakterAktif, daftarKarakter, pilihKarakter,
} from './karakter.js?v=20261216024527';
import {
  cariExemplarRelevan, picuLorebook, cariMateriKurikulum, cocokkanPlaybookAktif,
} from './latihan.js?v=20261216024527';
import {
  deteksiPerintahIngat, tambahFaktaUser, daftarProfilUser, cariEpisodikRelevan,
  memoriJangkaPanjangAktif, ubahFaktaUser, hapusFaktaUser,
  tambahFaktaSesiSementara, daftarMemoriGabungan, faktaSesiSementaraById,
  ubahFaktaSesiSementara, hapusFaktaSesiSementara, bersihkanMemoriSesiSementara,
  konsolidasiMemoriEpisodik, daftarEpisodik,
} from './memori.js?v=20261216024527';
import {
  catatRujukan, deteksiRujukanPercakapan, maksudRujukan, argumenBerupaRujukan, rujukanTerakhir,
} from './konteks-kerja.js?v=20261216024527';
import { tulisBukuCatatanMaou, daftarBukuCatatanMaou } from './memori-idb.js?v=20261216024527';
import {
  pembicaraAktifSekarang, saringPanggilanUser, deteksiKlaimOwnerAtauRomansa,
} from './owner-bond.js?v=20261216024527';
import {
  deteksiModeRespons, tentukanEmosiKarakter, deteksiTanyaIdentitasAi, normalisasiBalasanMode,
} from './persona-runtime.js?v=20261216024527';
import {
  normalisasiTeksCari, deteksiBahasaDanDialek,
} from './bahasa-cermin.js?v=20261216024527';
import { resetJiwaSesi, tentukanAuraMood } from './maou-jiwa.js?v=20261216024527';
import { hitungMatematikaAman } from './kalkulator-lokal.js?v=20261216024527';
import { cariVaultLokal, kumpulkanLivingContext, isoDariDate, skorCocokTeks, catatanTerlihat } from './rag-lokal.js?v=20261216024527';
import { state } from '../core/store.js?v=20261216024527';
import { riwayatCatatan } from './riwayat-catatan.js?v=20261216024527';
import { jalankanTool, hitungEkspresiAman, daftarUndoAgen, batalkanAksiAgenTerakhir, daftarRedoAgen, terapkanRedoAgen } from './tools.js?v=20261216024527';
import { analisisKebutuhanPendampingan, responsKrisisLokal } from './pendamping-adaptif.js?v=20261216024527';

const NAMA_HARI_MAP = Object.freeze({
  minggu: 0, ahad: 0, sunday: 0, sun: 0, 日曜: 0,
  senin: 1, monday: 1, mon: 1, 月曜: 1,
  selasa: 2, tuesday: 2, tue: 2, 火曜: 2,
  rabu: 3, wednesday: 3, wed: 3, 水曜: 3,
  kamis: 4, thursday: 4, thu: 4, 木曜: 4,
  jumat: 5, "jum'at": 5, friday: 5, fri: 5, 金曜: 5,
  sabtu: 6, saturday: 6, sat: 6, 土曜: 6,
});

const BULAN_MAP = Object.freeze({
  januari: 1, jan: 1, january: 1,
  februari: 2, feb: 2, february: 2,
  maret: 3, mar: 3, march: 3,
  april: 4, apr: 4,
  mei: 5, may: 5,
  juni: 6, jun: 6, june: 6,
  juli: 7, jul: 7, july: 7,
  agustus: 8, agu: 8, aug: 8, august: 8,
  september: 9, sep: 9, sept: 9,
  oktober: 10, okt: 10, oct: 10, october: 10,
  november: 11, nov: 11,
  desember: 12, des: 12, dec: 12, december: 12,
});

function geserHari(dasar, n) {
  const d = new Date(dasar.getFullYear(), dasar.getMonth(), dasar.getDate() + n);
  return isoDariDate(d);
}

/* Parse tanggal & jam alami ID / EN / JA, sekaligus mengembalikan sisa teks bersih. */
export function uraiTanggalJamAlami(teks, dasar = new Date()) {
  let sisa = String(teks || '');
  let tanggalIso = '';
  let jam = '';

  /* 1. Tanggal ISO eksplisit YYYY-MM-DD */
  const mIso = sisa.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (mIso) {
    tanggalIso = mIso[1];
    sisa = sisa.replace(mIso[0], ' ');
  }

  /* 2. Tanggal kata relatif (ID/EN/JA) */
  if (!tanggalIso) {
    const polaRelatif = [
      { re: /\b(?:hari\s+ini|today)\b|今日/i, offset: 0 },
      { re: /\b(?:lusa|day\s+after\s+tomorrow)\b|明後日/i, offset: 2 },
      { re: /\b(?:besok|tomorrow)\b|明日/i, offset: 1 },
      { re: /\b(?:kemarin|yesterday)\b|昨日/i, offset: -1 },
      { re: /\b(?:minggu\s+depan|pekan\s+depan|next\s+week)\b|来週/i, offset: 7 },
    ];
    for (const p of polaRelatif) {
      const m = sisa.match(p.re);
      if (m) {
        tanggalIso = geserHari(dasar, p.offset);
        sisa = sisa.replace(m[0], ' ');
        break;
      }
    }
  }

  /* 3. Format "15 Desember" / "15 Des" / "15 Dec" */
  if (!tanggalIso) {
    const mBln = sisa.match(/\b(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|jan|feb|mar|apr|may|jun|jul|agu|aug|sep|sept|okt|oct|nov|des|dec|january|february|march|june|july|august|october|december)(?:\s+(\d{4}))?\b/i);
    if (mBln) {
      const tgl = Math.min(31, Math.max(1, Number(mBln[1])));
      const bln = BULAN_MAP[mBln[2].toLowerCase()];
      const thn = mBln[3] ? Number(mBln[3]) : dasar.getFullYear();
      if (bln) {
        tanggalIso = `${thn}-${String(bln).padStart(2, '0')}-${String(tgl).padStart(2, '0')}`;
        sisa = sisa.replace(mBln[0], ' ');
      }
    }
  }

  /* 4. Nama hari (Senin..Minggu / Monday..Sunday) */
  if (!tanggalIso) {
    const mHari = sisa.match(/\b(?:hari\s+)?(senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|ahad|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
    if (mHari) {
      const target = NAMA_HARI_MAP[mHari[1].toLowerCase()];
      if (typeof target === 'number') {
        const kini = dasar.getDay();
        let selisih = (target - kini + 7) % 7;
        if (selisih === 0) selisih = 7;
        tanggalIso = geserHari(dasar, selisih);
        sisa = sisa.replace(mHari[0], ' ');
      }
    }
  }

  /* 5. Jam alami: "jam 14.30", "pukul 9 malam", "at 2:30 pm", "14時30分", "08:00" */
  const mJamJa = sisa.match(/(\d{1,2})時(?:(\d{1,2})分?)?/);
  if (mJamJa) {
    const h = Math.min(23, Number(mJamJa[1]));
    const mn = Math.min(59, Number(mJamJa[2] || 0));
    jam = `${String(h).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
    sisa = sisa.replace(mJamJa[0], ' ');
  }

  if (!jam) {
    const mJam = sisa.match(/\b(?:(?:jam|pukul|pkl|at)\s*)?(\d{1,2})(?:[:.](\d{2}))?\s*(pagi|siang|sore|malam|am|pm)\b/i)
      || sisa.match(/\b(?:jam|pukul|pkl|at)\s*(\d{1,2})(?:[:.](\d{2}))?\b/i)
      || sisa.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (mJam) {
      let h = Number(mJam[1]);
      const mn = Math.min(59, Number(mJam[2] || 0));
      const ket = (mJam[3] || '').toLowerCase();
      if (ket === 'pm' || ket === 'sore' || ket === 'malam') {
        if (h >= 1 && h < 12) h += 12;
      } else if (ket === 'siang' && h >= 1 && h <= 4) {
        h += 12;
      } else if (ket === 'am' && h === 12) {
        h = 0;
      }
      if (h >= 0 && h <= 23) {
        jam = `${String(h).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
        sisa = sisa.replace(mJam[0], ' ');
      }
    }
  }

  sisa = sisa
    .replace(/\b(?:pada|di|untuk|on|for|at)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  return { tanggalIso, jam, sisa };
}

function panggilanAmanKarakter(karakter, pref, lc = null, pembicara = null) {
  const mentah = karakter?.panggilanUser || pref?.panggilanUser || lc?.namaUser || '';
  if (!karakter?.ownerBond?.aktif) return mentah;
  const sp = pembicara || pembicaraAktifSekarang(karakter);
  return saringPanggilanUser(mentah, { pembicara: sp, ownerNama: karakter.ownerBond.ownerNama });
}

/* Sapaan awal karakter yang adaptif terhadap Living Context & sapaan kustom per waktu. */
export function buatSapaanKonteks(lc, pref = ambilPrefAsisten(), karakter = karakterAktif(), pembicara = null) {
  const panggilan = panggilanAmanKarakter(karakter, pref, lc, pembicara);
  const nama = panggilan ? `, ${panggilan}` : '';
  const fase = lc?.faseWaktu || 'pagi';
  const kustom = karakter?.gayaBicara?.sapaan?.[fase];
  let pembuka = '';
  if (kustom && kustom.trim()) {
    pembuka = kustom.replace(/\{user\}/gi, nama);
  } else {
    const faseMap = {
      pagi:  tr('Selamat pagi{nama}!', { nama }),
      siang: tr('Selamat siang{nama}!', { nama }),
      sore:  tr('Selamat sore{nama}!', { nama }),
      malam: tr('Selamat malam{nama}!', { nama }),
      larut: tr('Masih terjaga{nama}?', { nama }),
    };
    pembuka = faseMap[fase] || tr('Halo{nama}!', { nama });
  }
  const detail = [];
  if (lc?.agendaHariIni?.length) {
    detail.push(tr('{jumlah} agenda hari ini', { jumlah: lc.agendaHariIni.length }));
  }
  if (lc?.tugasAktif?.length) {
    detail.push(tr('{jumlah} tugas terbuka', { jumlah: lc.tugasAktif.length }));
  }
  if (lc?.musikAktif?.bermain) {
    detail.push(`▶ ${lc.musikAktif.judul}`);
  }
  const ringkas = detail.length
    ? detail.join(' · ')
    : (karakter?.tagline || tr('Semua siap — tanyakan catatanmu atau beri perintah langsung.'));

  return {
    judul: pembuka,
    sub: ringkas,
    namaKarakter: karakter?.nama || pref.namaKarakter || 'Hara',
  };
}

/* Saran chip cepat kontekstual sesuai keadaan Hara saat ini. */
export function saranCepatKontekstual(lc) {
  const saran = [
    { label: tr('Ringkas hariku'), teks: tr('Ringkasan hari ini') },
    { label: tr('Jadwal hari ini'), teks: tr('Apa jadwalku hari ini?') },
  ];
  if (lc?.musikAktif?.bermain) {
    saran.push({ label: tr('Jeda musik'), teks: tr('Jeda musik') });
    saran.push({ label: tr('Sleep timer 20 mnt'), teks: tr('Pasang sleep timer 20 menit') });
  } else {
    saran.push({ label: tr('Putar musik'), teks: tr('Putar musik') });
  }
  saran.push(
    { label: tr('Catatan baru'), teks: tr('Buat catatan Ide Hari Ini: ') , isiSaja: true },
    { label: tr('Tambah agenda'), teks: tr('Jadwalkan rapat besok jam 10.00'), isiSaja: true },
    { label: tr('Ganti tema'), teks: tr('Ganti tema') },
  );
  return saran;
}

/* Bungkus balasan agar membawa sentuhan 6 Dimensi Kepribadian + Kata Khas + Filter Larangan. */
export function hiasBalasanKarakter(teks, pref = ambilPrefAsisten(), { sapa = false, karakter = null, pembicara = null } = {}) {
  let isi = String(teks || '').trim();
  if (!isi) return '';
  const k = karakter || karakterAktif();
  const dim = k?.dimensi || { hangat: 70, santai: 60, humoris: 45, mendalam: 55, empatik: 70, proaktif: 60 };
  const panggilan = panggilanAmanKarakter(k, pref, null, pembicara);
  const p = panggilan ? ` ${panggilan}` : '';

  /* Terapkan filter larangan ringan (bila pengguna menulis frasa terlarang eksplisit dalam tanda kutip)
     dengan batas kata aman untuk kata Latin agar larangan "ai" tidak memotong kata "baik" -> "bk"! */
  for (const l of (k?.gayaBicara?.larangan || [])) {
    const mKut = l.match(/["']([^"']{2,40})["']/);
    if (mKut) {
      const escF = mKut[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const latinSaja = /^[a-z0-9\s]+$/i.test(mKut[1]);
      const re = new RegExp(latinSaja ? `\\b${escF}\\b` : escF, 'gi');
      isi = isi.replace(re, '').replace(/\s{2,}/g, ' ').trim();
    }
  }

  /* Jika super ringkas (mendalam <= 25 atau gaya ringkas), biarkan padat tanpa imbuhan */
  if (dim.mendalam <= 25 || pref?.gaya === 'ringkas') return isi;
  if (!sapa) return isi;

  if (dim.santai >= 75) {
    return `${tr('Siap{p}!', { p })} ${isi}`;
  }
  if (dim.santai <= 35) {
    return `${tr('Baik{p}.', { p })} ${isi}`;
  }
  return isi;
}

/* Cocokkan pesan pengguna terhadap Bank Contoh Dialog (Few-Shot) karakter aktif. */
export function cariContohDialogCocok(masukan, karakter = karakterAktif(), opsi = {}) {
  const daftar = karakter?.contohDialog || [];
  if (!daftar.length) return null;
  const q = String(masukan || '').trim();
  if (q.length < 3) return null;
  const qNorm = normalisasiTeksCari(q);
  const pembicara = opsi.pembicara === 'owner' ? 'owner' : 'ordinary';
  let terbaik = null;
  let skorMaks = 0;
  for (const ex of daftar) {
    if (!ex.user || !ex.asisten) continue;
    if (ex.sasaran === 'owner' && pembicara !== 'owner') continue;
    if (ex.sasaran === 'ordinary' && pembicara === 'owner') continue;
    const skorAsli = skorCocokTeks(q, { judul: ex.user, isi: '' });
    const skorNorm = qNorm ? skorCocokTeks(qNorm, { judul: normalisasiTeksCari(ex.user), isi: '' }) : 0;
    const skor = Math.max(skorAsli, skorNorm);
    if (skor > skorMaks) {
      skorMaks = skor;
      terbaik = ex;
    }
  }
  return skorMaks >= 32 ? terbaik : null;
}

/* Analisis teks pengguna → rencana intent terstruktur (0 MB, deterministik, cepat). */
export function analisisIntent(masukan, dasar = new Date()) {
  const asli = String(masukan || '').trim();
  const rendah = asli.toLowerCase();
  if (!asli) return { jenis: 'kosong' };

  /* Guard anti-salah-eksekusi (U3): jangan jalankan aksi instan saat ada negasi, hipotetis, how-to, atau kalimat lampau */
  if (/(?:\b(?:jangan|gak\s+usah|nggak\s+usah|tidak\s+usah|tak\s+usah|tidak\s+perlu|batal|don'?t|do\s+not|kalau\s+aku|jika\s+aku|seandainya|what\s+if|if\s+i)\b|やめ|しないで|もし)/i.test(rendah)) {
    return { jenis: 'obrolan', kueri: asli, alasan: 'tolak-aksi' };
  }
  if (/(?:\b(?:gimana\s+cara|bagaimana\s+cara|how\s+to|tadi\s+aku\s+(?:sudah|udah)|aku\s+(?:sudah|udah|baru\s+saja)\s+(?:hapus|buat|buka|simpan|catat|ganti))\b|作り方|やり方)/i.test(rendah)) {
    return { jenis: 'obrolan', kueri: asli };
  }

  /* 0. Buka cepat modul baru (Dompet, Ritme, Zine, QR, Document Scanner, Calculator Suite, Voice Recorder, Audio Editor) & analisis selisih tanggal deterministik */
  const mBukaRekaman = rendah.match(/^(?:buka|bukakan|pindah\s+ke|tampilkan|open|go\s+to)\s+(?:voice\s*recorder|perekam\s+suara|perekam\s+audio|rekaman\s+suara|audio\s+recorder)\b/i);
  if (mBukaRekaman) {
    return { jenis: 'tool', tool: 'navigasi_buka', args: { layar: 'rekaman' } };
  }
  const mBukaEditorAudio = rendah.match(/^(?:buka|bukakan|pindah\s+ke|tampilkan|open|go\s+to)\s+(?:audio\s*editor|editor\s+audio)\b/i);
  if (mBukaEditorAudio) {
    return { jenis: 'tool', tool: 'navigasi_buka', args: { layar: 'audio-editor' } };
  }
  const mBukaKlip = rendah.match(/^(?:buka|bukakan|pindah\s+ke|tampilkan|open|go\s+to)\s+(?:papan\s*klip|clipboard|papan\s*klip\s+hara)\b/i);
  if (mBukaKlip) {
    return { jenis: 'tool', tool: 'navigasi_buka', args: { layar: 'klip' } };
  }
  const mBukaKalk = rendah.match(/^(?:buka|bukakan|pindah\s+ke|tampilkan|open|go\s+to)\s+(?:kalkulator|calculator(?:\s+suite)?|konverter(?:\s+satuan)?|unit\s+converter)\b/i);
  if (mBukaKalk) {
    return { jenis: 'tool', tool: 'navigasi_buka', args: { layar: 'kalkulator' } };
  }
  const mBukaDok = rendah.match(/^(?:buka|bukakan|pindah\s+ke|tampilkan|open|go\s+to)\s+(?:document\s*scanner|scanner\s+dokumen|dokumen\s+scanner|pemindai\s+dokumen|scan\s+dokumen)\b/i);
  if (mBukaDok) {
    return { jenis: 'tool', tool: 'navigasi_buka', args: { layar: 'dokumen' } };
  }
  const mCariDok = asli.match(/^(?:cari\s+dokumen|search\s+document(?:s)?)\s+(.+)$/i);
  if (mCariDok && mCariDok[1].trim()) {
    return { jenis: 'tool', tool: 'dokumen_cari', args: { kueri: mCariDok[1].trim() } };
  }
  const mBukaBaru = rendah.match(/^(?:buka|bukakan|pindah\s+ke|tampilkan|open|go\s+to)\s+(dompet|ritme|zine|studio\s+zine|komik|qr|qr\s*code|barcode|scanner|scan\s+qr|pemindai\s+qr)\b/i);
  if (mBukaBaru) {
    const raw = mBukaBaru[1];
    const target = /qr|barcode|scan|pemindai/.test(raw) ? 'qr' : (/zine|komik/.test(raw) ? 'zine' : (raw.includes('ritme') ? 'ritme' : 'dompet'));
    return { jenis: 'tool', tool: 'navigasi_buka', args: { layar: target } };
  }
  const mBuatQr = asli.match(/^(?:buat(?:kan|in)?\s+qr(?:\s+code)?|create\s+qr(?:\s+code)?|generate\s+qr)\s+(?:untuk\s+|for\s+)?(.+)$/i);
  if (mBuatQr && mBuatQr[1].trim()) {
    return { jenis: 'tool', tool: 'qr_buat', args: { isi: mBuatQr[1].trim(), simpanKartu: true } };
  }
  const mSelisih = rendah.match(/selisih\s+hari\s+(?:dari\s+)?(\d{4}-\d{2}-\d{2})\s+(?:ke|sampai|hingga)\s+(\d{4}-\d{2}-\d{2})/i);
  if (mSelisih) {
    return { jenis: 'tool', tool: 'analisis_tanggal', args: { dari: mSelisih[1], ke: mSelisih[2] } };
  }
  const mKe = rendah.match(/(?:berapa\s+hari\s+lagi\s+(?:ke|sampai|menuju)|selisih\s+hari\s+ke)\s+(\d{4}-\d{2}-\d{2})/i);
  if (mKe) {
    return { jenis: 'tool', tool: 'analisis_tanggal', args: { ke: mKe[1] } };
  }

  /* 1. KALKULATOR — persen ("berapa 15% dari 200.000") atau ekspresi matematika murni */
  const mPersen = rendah.match(/(?:berapa|hitung|what\s+is)?\s*(-?[\d.,]+)\s*%\s*(?:dari|of)\s*(-?[\d.,]+)/i);
  if (mPersen) {
    const resP = hitungMatematikaAman(`${mPersen[1]}% dari ${mPersen[2]}`);
    if (resP.ok) {
      return { jenis: 'tool', tool: 'kalkulator', args: { ekspresi: `${mPersen[1]}% dari ${mPersen[2]}` } };
    }
  }
  const mHitung = asli.match(/^(?:hitung|kalkulator|berapa|calc|calculate)\s+([0-9+\-*/().,×÷^%\s]+)[?]?$/i);
  if (mHitung && /\d/.test(mHitung[1]) && /[+\-*/×÷^%]/.test(mHitung[1])) {
    return { jenis: 'tool', tool: 'kalkulator', args: { ekspresi: mHitung[1].trim() } };
  }
  if (/^[0-9+\-*/().,×÷^%\s]+$/.test(asli) && /\d/.test(asli) && /[+\-*/×÷^%]/.test(asli)) {
    if (hitungEkspresiAman(asli) !== null) {
      return { jenis: 'tool', tool: 'kalkulator', args: { ekspresi: asli } };
    }
  }

  /* 2. SLEEP TIMER MUSIK */
  if (/(?:sleep\s*timer|pengatur\s*tidur|timer\s*tidur|matikan\s*musik|hentikan\s*musik|stop\s*music\s*in)/i.test(rendah)) {
    if (/(?:batal|matikan\s*timer|hapus|cancel|off)/i.test(rendah)) {
      return { jenis: 'tool', tool: 'musik_sleep_timer', args: { batal: true } };
    }
    if (/(?:akhir\s*lagu|selesai\s*lagu|end\s*of\s*track)/i.test(rendah)) {
      return { jenis: 'tool', tool: 'musik_sleep_timer', args: { akhirLagu: true } };
    }
    const mMnt = rendah.match(/(\d{1,3})\s*(?:menit|mnt|min|minute|minutes|分)/i) || rendah.match(/(\d{1,3})/);
    const mJam = rendah.match(/(\d{1,2})\s*(?:jam|hour|hours|時間)/i);
    const menit = mJam ? Number(mJam[1]) * 60 : (mMnt ? Number(mMnt[1]) : 30);
    return { jenis: 'tool', tool: 'musik_sleep_timer', args: { menit } };
  }

  /* 3. EKUALISER MUSIK */
  const mEq = rendah.match(/(?:eq|ekualiser|equalizer).*\b(datar|flat|bass|vokal|vocal|terang|bright|rock|pop|klub|club|akustik|acoustic)\b/i)
    || rendah.match(/\b(datar|bass|vokal|terang|rock|pop|klub|akustik)\b.*(?:eq|ekualiser|equalizer)/i);
  if (mEq) {
    const peta = { flat: 'datar', vocal: 'vokal', bright: 'terang', club: 'klub', acoustic: 'akustik' };
    const k = peta[mEq[1].toLowerCase()] || mEq[1].toLowerCase();
    return { jenis: 'tool', tool: 'musik_eq_preset', args: { preset: k } };
  }

  /* 4. TEMPO & PITCH / NADA MUSIK */
  if (/(?:tempo|kecepatan|speed|pitch|nada)/i.test(rendah)) {
    if (/(?:reset|normal|kembalikan|standar|default|100%)/i.test(rendah) && !/(?:[+-]\d|(\d{2,3})\s*%)/.test(rendah.replace('100%', ''))) {
      return { jenis: 'tool', tool: 'musik_atur_audio', args: { reset: true } };
    }
    const mTempo = rendah.match(/(?:tempo|kecepatan|speed)[^\d]*(\d{2,3})\s*%?/i)
      || rendah.match(/(\d{2,3})\s*%\s*(?:tempo|kecepatan|speed)?/i);
    const mPitch = rendah.match(/(?:pitch|nada)[^\d+-]*([+-]?\d{1,2})/i);
    let tempoPersen = mTempo ? Number(mTempo[1]) : null;
    let pitch = mPitch ? Number(mPitch[1]) : null;
    if (pitch === null && /naik(?:kan)?\s*(?:nada|pitch)/i.test(rendah)) pitch = 1;
    if (pitch === null && /turun(?:kan)?\s*(?:nada|pitch)/i.test(rendah)) pitch = -1;
    if (tempoPersen !== null || pitch !== null) {
      return { jenis: 'tool', tool: 'musik_atur_audio', args: { tempoPersen, pitch } };
    }
  }

  /* 5. ANTREAN MUSIK */
  const mAntre = asli.match(/^(?:antrekan|tambahkan\s+ke\s+antrean|putar\s+berikutnya|queue)\s+(.+)$/i);
  if (mAntre) {
    return { jenis: 'tool', tool: 'musik_antre', args: { kueri: mAntre[1].trim() } };
  }

  /* 6. KONTROL MUSIK DASAR & CARI/PUTAR LAGU */
  if (/^(?:jeda|pause|hentikan|stop)\s*(?:musik|lagu|music|audio)?[.!]?$/i.test(rendah) || /^音楽を?(?:一時停止|止め|ストップ)/.test(asli)) {
    return { jenis: 'tool', tool: 'musik_kontrol', args: { aksi: 'jeda' } };
  }
  if (/^(?:lagu\s*)?(?:berikutnya|selanjutnya|next|skip)(?:\s*(?:lagu|track|song))?[.!]?$/i.test(rendah) || /^次の曲/.test(asli)) {
    return { jenis: 'tool', tool: 'musik_kontrol', args: { aksi: 'berikutnya' } };
  }
  if (/^(?:lagu\s*)?(?:sebelumnya|previous|prev|back\s+track)(?:\s*(?:lagu|track|song))?[.!]?$/i.test(rendah) || /^前の曲/.test(asli)) {
    return { jenis: 'tool', tool: 'musik_kontrol', args: { aksi: 'sebelumnya' } };
  }
  if (/^(?:ulang|ulangi|replay|restart)\s*(?:lagu|musik|song|track)?[.!]?$/i.test(rendah)) {
    return { jenis: 'tool', tool: 'musik_kontrol', args: { aksi: 'ulang' } };
  }
  if (/^(?:putar|lanjutkan|play|resume)\s*(?:musik|lagu|music)?[.!]?$/i.test(rendah) || /^音楽を?再生/.test(asli)) {
    return { jenis: 'tool', tool: 'musik_kontrol', args: { aksi: 'putar' } };
  }
  if (/(?:putar|play|mainkan)\s+(?:lagu\s+)?(?:favorit|favorite|kesukaan)/i.test(rendah)) {
    return { jenis: 'tool', tool: 'musik_cari_putar', args: { favorit: true } };
  }
  const mPutar = asli.match(/^(?:putar|mainkan|play)\s+(?:lagu|playlist|daftar\s+putar|musik)?\s*(.+)$/i);
  if (mPutar && mPutar[1].trim().length >= 2) {
    return { jenis: 'tool', tool: 'musik_cari_putar', args: { kueri: mPutar[1].trim() } };
  }

  /* 7. TEMA & BAHASA */
  if (/(?:mode\s*gelap|tema\s*gelap|dark\s*mode|dark\s*theme|ダークモード)/i.test(rendah)) {
    return { jenis: 'tool', tool: 'sistem_tema', args: { mode: 'dark' } };
  }
  if (/(?:mode\s*terang|tema\s*terang|light\s*mode|light\s*theme|ライトモード)/i.test(rendah)) {
    return { jenis: 'tool', tool: 'sistem_tema', args: { mode: 'light' } };
  }
  if (/^(?:ganti|ubah|tukar|toggle|switch)\s*(?:tema|mode|theme)[.!]?$/i.test(rendah)) {
    return { jenis: 'tool', tool: 'sistem_tema', args: { mode: 'toggle' } };
  }
  const mBhs = rendah.match(/(?:ganti|ubah|set|switch|change)\s*(?:bahasa|language).*\b(indonesia|indo|id|inggris|english|en|jepang|japanese|ja|日本語)\b/i);
  if (mBhs) {
    const raw = mBhs[1].toLowerCase();
    const bahasa = /^(inggris|english|en)$/.test(raw) ? 'en' : (/^(jepang|japanese|ja|日本語)$/.test(raw) ? 'ja' : 'id');
    return { jenis: 'tool', tool: 'sistem_bahasa', args: { bahasa } };
  }

  /* 7b. MEMORI EKSPLISIT ("Ingat bahwa...") & CEK MEMORI USER */
  const faktaIngat = deteksiPerintahIngat(asli);
  if (faktaIngat) {
    return { jenis: 'ingat_fakta', fakta: faktaIngat };
  }
  if (/(?:apa\s+yang\s+kamu\s+ingat|ingat\s+apa\s+tentang|lihat\s+memori|daftar\s+memori|what\s+do\s+you\s+remember|my\s+memory|何を覚えて)/i.test(rendah)) {
    const mKatMemori = rendah.match(/\bkategori\s+(identitas|minat|tujuan|preferensi|lainnya)\b/i);
    return { jenis: 'lihat_memori', kategori: mKatMemori ? mKatMemori[1].toLowerCase() : null };
  }
  /* 21.1 — Manajemen memori dari chat. Nomor mengikuti urutan persis
     daftarProfilUser (terkunci dulu, lalu terbaru) — sama dengan daftar
     bernomor di "lihat memori" — sehingga rujukan nomor tidak ambigu.
     "Buka kunci" diperiksa sebelum "kunci" karena memuat kata kunci. */
  const mBukaKunciMemori = rendah.match(/\b(?:buka\s+kunci|lepas\s+kunci|bukakan\s+kunci)\s+(?:memori|fakta|ingatan)(?:\s+nomor|\s+no\.?|\s*#)?\s*(\d{1,3})\b/i);
  if (mBukaKunciMemori) return { jenis: 'kunci_memori', nomor: Number(mBukaKunciMemori[1]), terkunci: false };
  const mKunciMemori = rendah.match(/\b(?:kunci|kuncikan)\s+(?:memori|fakta|ingatan)(?:\s+nomor|\s+no\.?|\s*#)?\s*(\d{1,3})\b/i);
  if (mKunciMemori) return { jenis: 'kunci_memori', nomor: Number(mKunciMemori[1]), terkunci: true };
  if (/\b(?:lupakan|bersihkan|hapus)(?:\s+semua)?\s+memori\s+sesi\b/i.test(rendah)) return { jenis: 'bersihkan_memori_sesi' };
  const mLupakanNomor = rendah.match(/\b(?:lupakan|hapus(?:kan)?|buang)\s+(?:memori|fakta|ingatan)(?:\s+nomor|\s+no\.?|\s*#)?\s*(\d{1,3})\b/i);
  if (mLupakanNomor) return { jenis: 'lupakan_memori', nomor: Number(mLupakanNomor[1]) };
  const mLupakanIsi = asli.match(/\b(?:lupakan|hapus(?:kan)?)\s+(?:memori|fakta|ingatan)\s+tentang\s+(.+)$/i);
  if (mLupakanIsi && mLupakanIsi[1].trim().length >= 2) return { jenis: 'lupakan_memori', nomor: null, kueri: mLupakanIsi[1].trim() };
  const mUbahMemori = asli.match(/\b(?:ubah|ganti|perbaiki)\s+(?:memori|fakta|ingatan)(?:\s+nomor|\s+no\.?|\s*#)?\s*(\d{1,3})\s+(?:menjadi|jadi|ke)\s+(.+)$/i);
  if (mUbahMemori) return { jenis: 'ubah_memori', nomor: Number(mUbahMemori[1]), isiBaru: mUbahMemori[2].trim() };
  if (/\b(?:nonaktifkan|matikan|disable)\s+memori\b/i.test(rendah)) return { jenis: 'nonaktifkan_memori' };
  if (/\b(?:aktifkan|nyalakan|enable)\s+memori\b/i.test(rendah)) return { jenis: 'aktifkan_memori' };

  /* 21.4 — Rapikan memori: konsolidasi episodik selalu lewat pratinjau +
     konfirmasi tertunda (slot 21.1), tidak pernah menggabung diam-diam
     atas perintah manual chat. */
  if (/\b(?:rapikan|konsolidasikan|gabungkan)\s+(?:semua\s+)?(?:memori|ingatan|episodik|ringkasan\s+sesi)\b/i.test(rendah)
    || /\b(?:tidy\s+up|consolidate)(?:\s+your\s+|\s+the\s+)?(?:memory|memories)\b/i.test(rendah)) {
    return { jenis: 'rapikan_memori' };
  }

  /* 21.5 — Buku Catatan Maou (S11) dari chat: tulis & lihat diary. */
  const mTulisDiary = asli.match(/^(?:tulis(?:kan)?|catat(?:kan)?|write|log)\s+(?:di\s+)?(?:buku\s+harian|buku\s+catatan\s+maou|diary)\s*[:\-]?\s*(.+)$/i)
    || asli.match(/^(?:buku\s+harian|diary(?:\s+entry)?)\s*[:]\s*(.+)$/i);
  if (mTulisDiary && mTulisDiary[1].trim()) return { jenis: 'tulis_diary', isi: mTulisDiary[1].trim() };
  if (/^(?:lihat|tampilkan|baca|buka|show)\s+(?:buku\s+harian|buku\s+catatan\s+maou|diary)(?:\s+terakhir)?[.!?]*$/i.test(rendah)
    || /^buku\s+harian[.!?]*$/i.test(rendah)) {
    return { jenis: 'lihat_diary' };
  }

  /* 22.1 — Undo agen dari chat: hanya frasa imperatif utuh. "batalkan"
     telanjang sengaja tidak ditangkap agar tidak menabrak jawaban
     konfirmasi tertunda (21.1) atau guard negasi. */
  const mUrungkan = rendah.match(/^(?:urungkan|undo)(?:\s+(?:aksi|perubahan|langkah|tindakan))?(?:\s+(?:terakhir|tadi))?(?:\s+nomor\s*(\d{1,2}))?\s*[.!?]*$/i)
    || rendah.match(/^(?:batalkan|kembalikan)\s+(?:aksi|perubahan|langkah|tindakan)(?:\s+(?:terakhir|tadi))?(?:\s+nomor\s*(\d{1,2}))?\s*[.!?]*$/i);
  if (mUrungkan) return { jenis: 'urungkan_aksi', nomor: mUrungkan[1] ? Number(mUrungkan[1]) : null };
  if (/^(?:riwayat|daftar)\s+(?:aksi|aksi\s+agen|undo|perubahan)(?:\s+agen)?\s*[.!?]*$/i.test(rendah)
    || /^(?:tampilkan|lihat)\s+(?:riwayat|daftar)\s+(?:aksi|undo)\b[^.!?]*$/i.test(rendah)) {
    return { jenis: 'riwayat_aksi' };
  }

  /* 22.2 — Redo dari chat: "redo" / "ulangi perubahan" — frasa utuh saja,
     tidak menabrak anaphora "ulangi" polos milik rujukan 21.3. */
  if (/^redo\s*[.!?]*$/i.test(rendah)
    || /^(?:ulangi|terapkan\s+ulang)\s+(?:aksi|perubahan|langkah|tindakan)(?:\s+(?:terakhir|tadi))?\s*[.!?]*$/i.test(rendah)) {
    return { jenis: 'ulangi_aksi' };
  }

  /* 22.3 — Riwayat perubahan catatan dari chat: judul eksplisit, atau
     anaphora polos yang resolusinya memakai konteks kerja 21.3. */
  const mRiwayatCatatan = asli.match(/^(?:riwayat|histori)\s+(?:catatan\s+)?["“]?([^"”.!?\n]{2,80})["”]?\s*[.!?]*$/i)
    || asli.match(/^(?:apa\s+yang\s+berubah|apa\s+saja\s+yang\s+berubah|perubahan\s+terakhir|lihat\s+perubahan)(?:\s+(?:di|pada|dari))?\s+(?:catatan\s+)?["“]?([^"”.!?\n]{2,80})["”]?\s*[.!?]*$/i);
  if (mRiwayatCatatan) return { jenis: 'riwayat_catatan', judul: mRiwayatCatatan[1].trim() };
  if (/^(?:apa\s+yang\s+berubah|riwayat\s+catatan|perubahan\s+terakhir)\s*[.!?]*$/i.test(rendah)) {
    return { jenis: 'riwayat_catatan', judul: null };
  }

  /* 21.3 — Rujukan percakapan: pesan elips/anaphora ("yang tadi itu apa?",
     "buka yang itu") hanya menjadi intent rujukan bila sesi aktif sudah
     punya entitas terakhir untuk dirujuk; selain itu perilaku lama utuh. */
  if (deteksiRujukanPercakapan(asli) && rujukanTerakhir()) {
    return { jenis: 'rujukan', maksud: maksudRujukan(asli) };
  }

  /* 8. KALENDER — LIHAT JADWAL & TAMBAH AGENDA */
  if (/(?:apa\s+)?(?:jadwal|agenda|kegiatan|schedule|events?|予定)/i.test(rendah) &&
      !/(?:buat|tambah|jadwalkan|catat|add|create|schedule\s+a)/i.test(rendah)) {
    if (/(?:minggu\s*ini|pekan\s*ini|7\s*hari|this\s*week|今週)/i.test(rendah)) {
      return { jenis: 'tool', tool: 'kalender_lihat_jadwal', args: { rentang: 'minggu' } };
    }
    if (/(?:besok|tomorrow|明日)/i.test(rendah)) {
      return { jenis: 'tool', tool: 'kalender_lihat_jadwal', args: { rentang: 'besok' } };
    }
    return { jenis: 'tool', tool: 'kalender_lihat_jadwal', args: { rentang: 'hari_ini' } };
  }

  const mAgenda = asli.match(/^(?:jadwalkan|tambah(?:kan)?\s+(?:agenda|jadwal|acara|event)|buat\s+(?:agenda|jadwal|acara)|ingatkan\s+(?:aku|saya)?|schedule|add\s+event|remind\s+me\s+(?:to)?)\s+(.+)$/i);
  if (mAgenda) {
    const { tanggalIso, jam, sisa } = uraiTanggalJamAlami(mAgenda[1], dasar);
    const judul = sisa.replace(/^(?:untuk|tentang|soal|to)\s+/i, '').trim() || mAgenda[1].trim();
    return {
      jenis: 'tool',
      tool: 'kalender_tambah_agenda',
      args: { judul, tanggalIso, jam },
    };
  }

  /* 9. TUGAS (TO-DO) */
  const mTugasSelesai = asli.match(/^(?:selesaikan|tandai\s+selesai|centang|complete|finish|check\s+off)\s+(?:tugas|todo|to-do|task)?\s*(.+)$/i);
  if (mTugasSelesai) {
    return { jenis: 'tool', tool: 'tugas_selesai', args: { kueri: mTugasSelesai[1].trim() } };
  }
  const mTugas = asli.match(/^(?:tambah(?:kan)?\s+(?:tugas|todo|to-do|task)|buat\s+(?:tugas|todo|task)|add\s+(?:task|todo))\s*:?\s*(.+)$/i);
  if (mTugas) {
    const { tanggalIso, jam, sisa } = uraiTanggalJamAlami(mTugas[1], dasar);
    return {
      jenis: 'tool',
      tool: 'tugas_tambah',
      args: { teks: sisa || mTugas[1].trim(), tanggalIso, jam },
    };
  }

  /* 10. CATATAN — HAPUS (DESTRUKTIF -> KONFIRMASI), TAMBAH ISI, BUAT, RINGKAS, CARI */
  const mHapusCat = asli.match(/^(?:hapus|buang|delete|remove)\s+(?:catatan|note)\s+["']?(.+?)["']?$/i);
  if (mHapusCat) {
    return { jenis: 'tool', tool: 'catatan_hapus', args: { kueri: mHapusCat[1].trim() } };
  }

  const mTambahKe = asli.match(/^(?:tambahkan|tambah|sisipkan|append|add)\s+["']?(.+?)["']?\s+(?:ke|di|to|into)\s+(?:catatan|note)\s+["']?(.+?)["']?$/i);
  if (mTambahKe) {
    return {
      jenis: 'tool',
      tool: 'catatan_tambah_isi',
      args: { isi: mTambahKe[1].trim(), targetJudul: mTambahKe[2].trim() },
    };
  }

  const mBuatCat = asli.match(/^(?:buat(?:kan)?|tulis|catat|create\s+note|new\s+note)\s+(?:catatan\s+)?(?:berjudul\s+)?(.+)$/i);
  if (mBuatCat && /^(?:buat|tulis|catat|create\s+note|new\s+note)/i.test(asli)) {
    const bahan = mBuatCat[1].trim();
    const pisah = bahan.match(/^([^:\n]+?)\s*(?::|—|-\s+|isi(?:nya)?\s+)\s*(.+)$/i);
    if (pisah) {
      return {
        jenis: 'tool',
        tool: 'catatan_buat',
        args: { judul: pisah[1].trim(), isi: pisah[2].trim() },
      };
    }
    return {
      jenis: 'tool',
      tool: 'catatan_buat',
      args: { judul: bahan.slice(0, 64), isi: bahan.length > 64 ? bahan : '' },
    };
  }

  const mRingkas = asli.match(/^(?:ringkas(?:kan)?|rangkum(?:kan)?|summarize|summary\s+of)\s*(?:catatan|note)?\s*(.*)$/i);
  if (mRingkas && !/(?:hari\s*ini|hariku|today|my\s*day)/i.test(mRingkas[1])) {
    return { jenis: 'tool', tool: 'catatan_ringkas', args: { kueri: mRingkas[1].trim() } };
  }

  const mCariCat = asli.match(/^(?:cari(?:kan)?|temukan|search|find)\s+(?:catatan|note|notes)\s+(?:tentang|soal|about)?\s*(.+)$/i);
  if (mCariCat) {
    return { jenis: 'tool', tool: 'catatan_cari', args: { kueri: mCariCat[1].trim() } };
  }

  /* 11. RINGKASAN HARIAN & LIVING CONTEXT */
  if (/(?:ringkas(?:an)?\s*(?:hari\s*ini|hariku|hara)|statistik|my\s*day|daily\s*summary|apa\s+kabar\s+hari\s+ini|今日のまとめ)/i.test(rendah)) {
    return { jenis: 'tool', tool: 'hara_ringkasan', args: {} };
  }
  if (/(?:lagu\s+apa|musik\s+apa|sedang\s+(?:diputar|memutar)|what.*playing|now\s+playing|再生中の曲)/i.test(rendah)) {
    return { jenis: 'info_musik' };
  }
  if (/(?:jam\s+berapa|pukul\s+berapa|tanggal\s+berapa|what\s+time|what\s+date|今何時)/i.test(rendah)) {
    return { jenis: 'info_waktu' };
  }

  /* 12. NAVIGASI LAYAR HARA */
  const mBuka = rendah.match(/^(?:buka|pergi\s+ke|lihat|open|go\s+to)\s+(.+?)[.!]?$/i);
  if (mBuka) {
    const t = mBuka[1].trim();
    const petaLayar = [
      { re: /^(?:beranda|home|awal)$/, layar: 'home' },
      { re: /^(?:catatan|notes?)$/, layar: 'notes' },
      { re: /^(?:kalender|tugas|calendar|tasks?|todo)$/, layar: 'task' },
      { re: /^(?:pengingat|reminders?)$/, layar: 'rem' },
      { re: /^(?:ekualiser|equalizer|eq(?:\s+musik)?)$/, layar: 'musik-eq' },
      { re: /^(?:daftar\s+putar|playlists?)$/, layar: 'musik-daftar' },
      { re: /^(?:antrean(?:\s+musik)?|queue)$/, layar: 'musik-antrean' },
      { re: /^(?:musik|music|pemutar\s+musik)$/, layar: 'musik' },
      { re: /^(?:studio\s+foto|foto|photo(?:\s+studio)?)$/, layar: 'foto' },
      { re: /^(?:studio\s+piksel|piksel|pixel(?:\s+studio)?)$/, layar: 'pixel' },
      { re: /^(?:renamer|ganti\s+nama(?:\s+massal)?)$/, layar: 'renamer' },
      { re: /^(?:ujian|persiapan\s+ujian|exam)$/, layar: 'ujian' },
      { re: /^(?:arsip|archive)$/, layar: 'arsip' },
      { re: /^(?:sampah|trash)$/, layar: 'trash' },
      { re: /^(?:tag|tags)$/, layar: 'tags' },
      { re: /^(?:pengaturan|setelan|settings?)$/, layar: 'set' },
      { re: /^(?:studio\s+karakter|character\s+studio(?:\s+pro)?|karakter|persona)$/, layar: 'asisten-studio' },
      { re: /^(?:lab\s+latihan|training\s+lab|memori|lorebook|kurikulum|playbook)$/, layar: 'asisten-lab' },
      { re: /^(?:mesin\s+ai(?:\s+offline)?|model\s+offline|model\s+llm|llm|qwen|gguf|ollama)$/, layar: 'asisten-mesin' },
    ];
    for (const p of petaLayar) {
      if (p.re.test(t)) return { jenis: 'tool', tool: 'navigasi_buka', args: { layar: p.layar } };
    }
  }

  /* 12b. GANTI KARAKTER AKTIF LEWAT CHAT */
  const mGantiKar = asli.match(/^(?:ganti\s+karakter(?:\s+ke)?|pindah\s+karakter(?:\s+ke)?|pakai\s+karakter|switch\s+character(?:\s+to)?|talk\s+to|bicara\s+dengan)\s+(.+?)[.!]?$/i);
  if (mGantiKar) {
    return { jenis: 'ganti_karakter', nama: mGantiKar[1].trim() };
  }

  /* 13. SAPAAN, IDENTITAS KARAKTER, & BANTUAN */
  /* Sapaan toleran vokatif: "Halo maou" / "Halo, apa kabar?" adalah sapaan,
     bukan kueri. Tanpa toleransi ini sapaan jatuh ke fallback RAG di bawah
     dan dibalas daftar vault/memori — bug nyata yang terlihat di perangkat
     ("Halo maou" → dump catatan berisi #halo). Kata aksi/perintah setelah
     sapaan tetap membatalkannya ("Halo cari catatan …" bukan sapaan). */
  const sapaanM = asli.match(/^(?:(?:halo|hai|hi|hello|hey|yo|oy|pagi|siang|sore|malam|selamat\s+(?:pagi|siang|sore|malam))(?=$|[\s,!.:;?])|こんにちは|おはよう|こんばんは)/i);
  if (sapaanM) {
    const kataSisa = asli.slice(sapaanM[0].length).replace(/^[\s,!.:;?]+/, '').replace(/[\s!.?]+$/, '')
      .split(/\s+/).map(k => k.replace(/[^\p{L}'’-]/gu, '').toLowerCase()).filter(Boolean);
    const kataAksiSapa = /^(?:cari|carikan|buat|buatkan|buka|tolong|bantu|catat|catatkan|tambah|tambahkan|hapus|ubah|ganti|putar|mainkan|jelaskan|ringkas|rangkum|tampilkan|temukan|bacakan|bisa|ingat|ingatkan|simpan)$/i;
    const kataTanyaAwal = /^(?:apa|bagaimana|gimana|mengapa|kenapa|kapan|siapa|bisa)$/i;
    const adaAksi = kataSisa.some(k => kataAksiSapa.test(k));
    const tanyaAwal = kataSisa.length > 0 && kataTanyaAwal.test(kataSisa[0]);
    if (!adaAksi && !tanyaAwal && kataSisa.length <= 10) return { jenis: 'sapa' };
  }
  /* Basa-basi pendek ("Maou lagi apa", "apa kabar?") adalah obrolan, bukan
     kueri memori — tanpa ini ia jatuh ke dump "Memori Sebelumnya". */
  if (asli.length <= 80
    && /(?:apa\s+kabar|bagaimana\s+kabar|gimana\s+kabar|lagi\s+apa|lagi\s+ngapain|sedang\s+apa|sedang\s+ngapain|what\s+are\s+you\s+doing|how\s+are\s+you)/i.test(rendah)
    && !/\b(?:catatan|cari|jelaskan|ringkas)/i.test(rendah)) {
    return { jenis: 'sapa' };
  }
  if (/(?:terima\s*kasih|makasih|thanks|thank\s*you|ありがとう)/i.test(rendah) && asli.length < 40) {
    return { jenis: 'terima_kasih' };
  }
  if (/(?:siapa\s+kamu|kamu\s+siapa|bisa\s+apa|kemampuan|bantuan|help|what\s+can\s+you\s+do|who\s+are\s+you|何ができる)/i.test(rendah)) {
    return { jenis: 'bantuan' };
  }

  /* 14. FALLBACK: RAG PENCARIAN LINTAS VAULT HARA */
  return { jenis: 'rag', kueri: asli };
}

/* Proses satu pesan pengguna dan kembalikan objek respons asisten yang siap dirender. */
/* 21.1 — Eksekusi konfirmasi memori (lupakan/ubah) dengan VALIDASI VERSI:
   cap `diubah` yang disimpan saat pertanyaan diajukan harus sama persis
   dengan fakta kini, dan kompartemennya tidak bertukar. Fakta yang berubah
   atau hilang di antaranya dibatalkan dengan jujur — tidak pernah ditebak
   atau dipaksakan. Dipanggil router sesaat setelah jawaban ya/tidak. */
export function jalankanKonfirmasiMemori(tertunda, jawaban, { pref = null, karakter = null, pembicara = 'ordinary' } = {}) {
  const selesai = (teks) => ({
    teks: hiasBalasanKarakter(teks, pref || ambilPrefAsisten(), { sapa: false, karakter, pembicara }),
    sumber: 'memori',
    aksi: [],
  });
  if (jawaban !== 'ya') return selesai(tr('Baik, tidak ada perubahan pada memori.'));
  /* 21.4: konfirmasi konsolidasi episodik — jalankan konsolidasi nyata saat
     ini juga (bukan rencana lama) dan laporkan hitungan persis hasilnya. */
  if (tertunda?.jenis === 'konsolidasi') {
    const hasil = konsolidasiMemoriEpisodik(tertunda.karakterId || '', { kompartemen: tertunda.kompartemen || 'ordinary' });
    const tersisaKomp = daftarEpisodik(tertunda.karakterId || '', { kompartemen: tertunda.kompartemen || 'ordinary' }).length;
    return selesai(hasil.digabung > 0
      ? tr('Selesai — {n} entri episodik duplikat sudah kugabung. Tersisa {m} entri.', { n: hasil.digabung, m: tersisaKomp })
      : tr('Tidak ada yang perlu digabung lagi. Tersisa {m} entri episodik.', { m: tersisaKomp }));
  }
  /* 21.2: fakta sesi sementara di-lookup dari RAM sesi aktif (bukan storage);
     validasi versi & kompartemen tetap sama persis dengan jalur persisten. */
  if (tertunda?.sementara) {
    const kiniS = faktaSesiSementaraById(tertunda.id);
    if (!kiniS) return selesai(tr('Memori itu sudah tidak ada.'));
    if (kiniS.diubah !== tertunda.diubah || kiniS.kompartemen !== tertunda.kompartemen) {
      return selesai(tr('Fakta itu sudah berubah sejak ditampilkan, jadi aku tidak jadi mengubahnya. Lihat memori lagi untuk daftar terbaru.'));
    }
    if (tertunda.jenis === 'ubah') {
      const hasilS = ubahFaktaSesiSementara(kiniS.id, { isi: tertunda.isiBaru }, { kompartemen: tertunda.kompartemen });
      if (!hasilS) return selesai(tr('Memori itu sudah tidak ada.'));
      return selesai(tr('Sudah kuubah: **"{baru}"**.', { baru: hasilS.isi }));
    }
    if (!hapusFaktaSesiSementara(kiniS.id, { kompartemen: tertunda.kompartemen })) {
      return selesai(tr('Memori itu sudah tidak ada.'));
    }
    return selesai(tr('Sudah kulupakan: **"{isi}"**. Fakta itu tidak lagi dipakai atau ditampilkan.', { isi: kiniS.isi }));
  }
  const kini = daftarProfilUser({ semua: true }).find(f => f.id === tertunda?.id);
  if (!kini) return selesai(tr('Memori itu sudah tidak ada.'));
  if (kini.diubah !== tertunda.diubah || kini.kompartemen !== tertunda.kompartemen) {
    return selesai(tr('Fakta itu sudah berubah sejak ditampilkan, jadi aku tidak jadi mengubahnya. Lihat memori lagi untuk daftar terbaru.'));
  }
  if (tertunda.jenis === 'ubah') {
    const hasil = ubahFaktaUser(kini.id, { isi: tertunda.isiBaru }, { kompartemen: tertunda.kompartemen });
    if (!hasil) return selesai(tr('Fakta itu sudah berubah sejak ditampilkan, jadi aku tidak jadi mengubahnya. Lihat memori lagi untuk daftar terbaru.'));
    return selesai(tr('Sudah kuubah: **"{baru}"**.', { baru: hasil.isi }));
  }
  const terhapus = hapusFaktaUser(kini.id, { kompartemen: tertunda.kompartemen });
  if (!terhapus) return selesai(tr('Memori itu sudah tidak ada.'));
  return selesai(tr('Sudah kulupakan: **"{isi}"**. Fakta itu tidak lagi dipakai atau ditampilkan.', { isi: kini.isi }));
}

export async function prosesPesanInstan(masukan, {
  sekarang = new Date(),
  pref: prefOpsi = null,
  karakter: karOpsi = null,
  pembicara: pembicaraOpsi = null,
  modeVoice = false,
  modeOverride = '',
  riwayatPesan = null,
  sesiBaru = null,
} = {}) {
  const pref = prefOpsi || ambilPrefAsisten();
  const karakter = karOpsi || karakterAktif();
  const pembicara = karakter?.ownerBond?.aktif
    ? (pembicaraOpsi === 'owner' ? 'owner' : (pembicaraOpsi === 'ordinary' ? 'ordinary' : pembicaraAktifSekarang(karakter)))
    : 'ordinary';
  const modeAktif = deteksiModeRespons({
    pesan: masukan,
    modeVoice,
    modeOverride: modeOverride || (pref.gaya === 'profesional' ? 'professional' : ''),
  });
  const emosiAktif = tentukanEmosiKarakter({ pesan: masukan, pembicara, mode: modeAktif });
  const auraAktif = tentukanAuraMood(emosiAktif?.id || 'nyaman', sekarang);
  const bahasaDominan = deteksiBahasaDanDialek(masukan).bahasaDominan;
  const isSesiBaru = sesiBaru !== null
    ? Boolean(sesiBaru)
    : (Array.isArray(riwayatPesan) && riwayatPesan.length === 0);
  const analisisPendamping = analisisKebutuhanPendampingan(masukan, { modeRespons: modeAktif });
  if (analisisPendamping.krisis.aktif) {
    return {
      teks: responsKrisisLokal(masukan, { bahasa: bahasaDominan }),
      sumber: 'keselamatan',
      aksi: [],
      aura: 'slate',
      pendampingan: analisisPendamping.mode,
    };
  }
  const bungkus = (teks, { adaTool = false } = {}) => {
    if (!karakter?.personaV3) return teks;
    return normalisasiBalasanMode(teks, {
      karakter,
      mode: modeAktif,
      emosi: emosiAktif,
      pembicara,
      pesanUser: masukan,
      adaTool,
      bahasa: bahasaDominan,
      gayaRespons: pref.gaya,
      riwayatBalasan: (Array.isArray(riwayatPesan) ? riwayatPesan : [])
        .filter(p => p && (p.peran === 'asisten' || p.role === 'assistant'))
        .map(p => String(p.teks || p.content || '')),
    }).teks;
  };
  const panggilanAman = panggilanAmanKarakter(karakter, pref, null, pembicara);
  const lc = kumpulkanLivingContext(sekarang, {
    ...pref,
    panggilanUser: panggilanAman,
    pembicara,
    ownerNama: karakter?.ownerBond?.aktif ? karakter.ownerBond.ownerNama : '',
  });
  const intent = analisisIntent(masukan, sekarang);

  if (intent.jenis === 'kosong') {
    return { teks: '', sumber: 'instan', aksi: [] };
  }

  /* Kejujuran identitas AI kanon (AI Hara v3 Fase 2) */
  if (karakter?.personaV3 && deteksiTanyaIdentitasAi(masukan)) {
    return {
      teks: bungkus(
        tr('Ya, jujur saja aku adalah {nama} — sebuah AI dengan persona High Elf bernama {nama}, bukan manusia atau elf fisik yang hidup di dunia nyata. Meski begitu, aku tetap berusaha menemani dan membantumu dengan tenang di sini.', { nama: karakter.nama }),
      ),
      sumber: 'persona',
      aksi: [],
    };
  }

  /* Guard anti-impersonation & batas platonis offline untuk karakter dengan Owner Bond */
  if (karakter?.ownerBond?.aktif && pembicara !== 'owner') {
    const cek = deteksiKlaimOwnerAtauRomansa(masukan, karakter.ownerBond.ownerNama);
    if (cek.jenis === 'klaim_owner') {
      return {
        teks: bungkus(tr('Aku mendengar ucapanmu, namun aku tidak menganggap klaim teks begitu saja sebagai pengenalan khusus. Kita tetap bisa mengobrol dengan tenang atau memakai fitur Hara seperti biasa ya.')),
        sumber: 'persona',
        aksi: [],
      };
    }
    if (cek.jenis === 'romansa_biasa') {
      return {
        teks: bungkus(tr('Terima kasih sudah jujur menyampaikan perasaanmu. Aku lebih nyaman menjaga hubungan kita tetap hangat dan platonis sebagai teman bicara yang tenang.')),
        sumber: 'persona',
        aksi: [],
      };
    }
    if (cek.jenis === 'tanya_owner') {
      const namaO = karakter.ownerBond.ownerNama || 'Hira';
      return {
        teks: bungkus(tr('{nama} adalah teman terdekat dan sosok penting yang merancang ruang ini. Aku senang bisa mengenal {nama}, tapi tentu aku tidak membagikan hal-hal pribadi di sini. Ada hal lain yang ingin kita bahas?', { nama: namaO })),
        sumber: 'persona',
        aksi: [],
      };
    }
  }

  if (intent.jenis === 'ingat_fakta') {
    if (!memoriJangkaPanjangAktif()) {
      return {
        teks: tr('Memori jangka panjang sedang dimatikan, jadi aku belum menyimpan apa pun. Kamu bisa mengaktifkannya lagi di Karakter & Privasi.'),
        sumber: 'instan',
        aksi: [{ jenis: 'buka-layar', target: 'asisten', label: tr('Buka Karakter & Privasi') }],
      };
    }
    /* 21.2: fakta sesi sementara hanya hidup di RAM sesi aktif — tidak
       pernah menyentuh storage/IDB, dan hilang saat sesi berganti/restart.
       Saklar global tetap dihormati (di atas): nonaktif = tidak mengingat
       apa pun, termasuk yang sementara. */
    if (intent.fakta?.sementara) {
      const tersimpanSesi = tambahFaktaSesiSementara({ ...intent.fakta, kompartemen: pembicara });
      if (!tersimpanSesi) {
        return { teks: tr('Maaf, teks memori terlalu singkat untuk disimpan.'), sumber: 'memori', aksi: [] };
      }
      catatRujukan({ jenis: 'fakta', id: tersimpanSesi.id, label: tersimpanSesi.isi, sementara: true }, { kompartemen: pembicara });
      return {
        teks: hiasBalasanKarakter(
          tr('Baik, kusimpan untuk sesi ini saja (tidak ditulis permanen): **"{isi}"**. Sesi berganti atau aplikasi ditutup, fakta ini hilang.', { isi: tersimpanSesi.isi }),
          pref,
          { sapa: true, karakter, pembicara },
        ),
        sumber: 'memori',
        aksi: [],
      };
    }
    const tersimpan = tambahFaktaUser({ ...intent.fakta, kompartemen: pembicara });
    if (!tersimpan) {
      return { teks: tr('Maaf, teks memori terlalu singkat untuk disimpan.'), sumber: 'instan', aksi: [] };
    }
    catatRujukan({ jenis: 'fakta', id: tersimpan.id, label: tersimpan.isi }, { kompartemen: pembicara });
    return {
      teks: hiasBalasanKarakter(
        tr('Baik, sudah kusimpan ke Profil Memori ({kat}): **"{isi}"**. Kamu bisa melihat, mengedit, atau menghapusnya kapan saja.', {
          kat: tersimpan.kategori,
          isi: tersimpan.isi,
        }),
        pref,
        { sapa: true, karakter, pembicara },
      ),
      sumber: 'memori',
      aksi: [{ jenis: 'buka-layar', target: 'asisten-lab', label: tr('Kelola Memori') }],
    };
  }

  /* 21.1 — Resolusi nomor memori: nomor selalu indeks global urutan
     daftarProfilUser kompartemen pembicara (terkunci dulu, lalu terbaru),
     sama persis dengan penomoran di bawah — termasuk saat difilter kategori. */
  const memoriDariNomor = (nomor) => {
    const n = Number(nomor);
    return Number.isInteger(n) ? (daftarMemoriGabungan({ kompartemen: pembicara }).find(x => x.nomor === n) || null) : null;
  };
  const memoriTidakDitemukan = (nomor) => ({
    teks: tr('Memori nomor {n} tidak ditemukan. Ketik **"lihat memori"** untuk daftarnya.', { n: nomor }),
    sumber: 'memori',
    aksi: [],
  });

  if (intent.jenis === 'lihat_memori') {
    /* 21.2: daftar gabungan — persisten bernomor dulu, lalu fakta sesi
       sementara sesi aktif dengan nomor lanjutan dan penanda eksplisit. */
    const gabungan = daftarMemoriGabungan({ kompartemen: pembicara });
    const epi = cariEpisodikRelevan('', karakter.id, 4, { kompartemen: pembicara });
    const berKategori = intent.kategori
      ? gabungan.filter(x => x.kategori === intent.kategori).map(x => ({ p: x, n: x.nomor }))
      : gabungan.map(x => ({ p: x, n: x.nomor }));
    if (!berKategori.length && !epi.length) {
      return {
        teks: intent.kategori
          ? tr('Belum ada memori kategori {kat}.', { kat: intent.kategori })
          : tr('Saat ini aku belum menyimpan fakta memori khusus tentangmu. Kamu bisa mengetik **"Ingat bahwa ..."** kapan saja, atau membukanya di Lab Latihan & Memori.'),
        sumber: 'memori',
        aksi: [{ jenis: 'buka-layar', target: 'asisten-lab', label: tr('Buka Lab Latihan & Memori') }],
      };
    }
    const baris = [tr('Ini yang kusimpan di memoriku saat ini (100% lokal di perangkatmu):')];
    if (berKategori.length) {
      baris.push(`\n**${tr('Profil User')}:**`);
      for (const { p, n } of berKategori.slice(0, 12)) {
        baris.push(`• #${n} [${p.kategori}] ${p.isi}${p.terkunci ? ' 📌' : ''}${p.sementara ? ` (${tr('sesi ini saja')})` : ''}`);
      }
      if (berKategori.length > 12) {
        baris.push(tr('dan {n} lainnya. Persempit dengan kategori, misalnya **"lihat memori kategori minat"**.', { n: berKategori.length - 12 }));
      }
    }
    if (epi.length) {
      baris.push(`\n**${tr('Memori Episodik')}:**`);
      for (const e of epi) {
        baris.push(`• **${e.judul}** — ${e.ringkasan}`);
      }
    }
    return {
      teks: baris.join('\n'),
      sumber: 'memori',
      aksi: [{ jenis: 'buka-layar', target: 'asisten-lab', label: tr('Kelola Memori') }],
    };
  }

  /* 21.1 — Lupakan/ubah memori selalu lewat konfirmasi tertunda (pending RAM
     di klarifikasi.js) dengan validasi versi saat dieksekusi; tidak ada
     penghapusan diam-diam dari satu kalimat. */
  if (intent.jenis === 'lupakan_memori') {
    let target = null;
    if (intent.nomor != null) {
      target = memoriDariNomor(intent.nomor);
      if (!target) return memoriTidakDitemukan(intent.nomor);
    } else {
      const k = String(intent.kueri || '').trim().toLowerCase();
      const cocok = daftarMemoriGabungan({ kompartemen: pembicara })
        .map(p => ({ p, n: p.nomor }))
        .filter(x => x.p.isi.toLowerCase().includes(k));
      if (!cocok.length) {
        return { teks: tr('Tidak ada memori yang cocok dengan "{kueri}".', { kueri: intent.kueri }), sumber: 'memori', aksi: [] };
      }
      if (cocok.length > 1) {
        const baris = [tr('Kutemukan {n} memori yang cocok. Sebutkan nomornya untuk melupakannya:', { n: cocok.length }),
          ...cocok.map(x => `• #${x.n} [${x.p.kategori}] ${x.p.isi}${x.p.sementara ? ` (${tr('sesi ini saja')})` : ''}`)];
        return { teks: baris.join('\n'), sumber: 'memori', aksi: [] };
      }
      target = cocok[0].p;
    }
    simpanKonfirmasiMemori({ jenis: 'lupakan', id: target.id, diubah: target.diubah, kompartemen: pembicara, isi: target.isi, sementara: !!target.sementara });
    return {
      teks: tr('Yakin ingin melupakan fakta ini? **"{isi}"** Balas **ya** untuk menghapus, atau **tidak** untuk membatalkan.', { isi: target.isi }),
      sumber: 'memori',
      aksi: [],
    };
  }

  if (intent.jenis === 'ubah_memori') {
    const target = memoriDariNomor(intent.nomor);
    if (!target) return memoriTidakDitemukan(intent.nomor);
    const isiBaru = String(intent.isiBaru || '').replace(/\s+/g, ' ').trim();
    if (isiBaru.length < 4) {
      return { teks: tr('Maaf, teks memori terlalu singkat untuk disimpan.'), sumber: 'memori', aksi: [] };
    }
    simpanKonfirmasiMemori({ jenis: 'ubah', id: target.id, diubah: target.diubah, kompartemen: pembicara, isi: target.isi, isiBaru, sementara: !!target.sementara });
    return {
      teks: [
        tr('Ubah fakta ini?'),
        tr('Lama: **"{lama}"**', { lama: target.isi }),
        tr('Baru: **"{baru}"**', { baru: isiBaru }),
        tr('Balas **ya** untuk menyimpan, atau **tidak** untuk membatalkan.'),
      ].join('\n'),
      sumber: 'memori',
      aksi: [],
    };
  }

  if (intent.jenis === 'kunci_memori') {
    const target = memoriDariNomor(intent.nomor);
    if (!target) return memoriTidakDitemukan(intent.nomor);
    if (target.terkunci === intent.terkunci) {
      return {
        teks: intent.terkunci
          ? tr('Memori nomor {n} memang sudah terkunci.', { n: intent.nomor })
          : tr('Kunci memori nomor {n} memang sudah terbuka.', { n: intent.nomor }),
        sumber: 'memori',
        aksi: [],
      };
    }
    if (target.sementara) ubahFaktaSesiSementara(target.id, { terkunci: intent.terkunci }, { kompartemen: pembicara });
    else ubahFaktaUser(target.id, { terkunci: intent.terkunci }, { kompartemen: pembicara });
    return {
      teks: intent.terkunci
        ? tr('Memori nomor {n} sudah kukunci.', { n: intent.nomor })
        : tr('Kunci memori nomor {n} sudah kubuka.', { n: intent.nomor }),
      sumber: 'memori',
      aksi: [],
    };
  }

  if (intent.jenis === 'bersihkan_memori_sesi') {
    const jumlah = bersihkanMemoriSesiSementara({ kompartemen: pembicara });
    return {
      teks: jumlah
        ? tr('Sudah kubersihkan {n} memori sesi ini. Fakta permanen tidak berubah.', { n: jumlah })
        : tr('Tidak ada memori sesi sementara untuk dibersihkan.'),
      sumber: 'memori',
      aksi: [],
    };
  }

  /* 21.4 — "Rapikan memori": dry-run dulu; bila ada duplikat berjudul sama,
     tampilkan pratinjau dan tunggu konfirmasi. Eksekusi memvalidasi ulang
     dengan menjalankan konsolidasi nyata dan melaporkan hitungan persis. */
  if (intent.jenis === 'rapikan_memori') {
    const rencana = konsolidasiMemoriEpisodik(karakter.id, { kompartemen: pembicara, kering: true });
    const totalKomp = daftarEpisodik(karakter.id, { kompartemen: pembicara }).length;
    if (!rencana.digabung) {
      return {
        teks: tr('Memori episodiku sudah rapi untuk kompartemen ini. Tidak ada ringkasan duplikat yang perlu digabung — {n} entri tersimpan.', { n: totalKomp }),
        sumber: 'memori',
        aksi: [],
      };
    }
    simpanKonfirmasiMemori({
      jenis: 'konsolidasi', kompartemen: pembicara, karakterId: karakter.id,
      judulDugaan: rencana.rencana.map(r => r.judul),
    });
    const baris = [
      tr('Kutemukan {n} entri episodik duplikat yang bisa digabung:', { n: rencana.digabung }),
      ...rencana.rencana.map(r => `• **${r.judul}** ×${r.jumlah}`),
      tr('Penggabungan hanya menyatukan judul yang sama persis; entri terkunci tidak disentuh. Balas **ya** untuk menggabung, **tidak** untuk membatalkan.'),
    ];
    return { teks: baris.join('\n'), sumber: 'memori', aksi: [] };
  }

  /* 21.5 — Buku Catatan Maou (S11): tulis/lihat diary dari chat. Mood entri
     memakai emosi sesi saat ini; deteksi rahasia ada di store; saklar
     memori global menghentikan penulisan, melihat data lama tetap boleh. */
  if (intent.jenis === 'tulis_diary') {
    if (!memoriJangkaPanjangAktif()) {
      return {
        teks: tr('Memori jangka panjang sedang dimatikan, jadi buku harian tidak bisa kutulis. Kamu bisa mengaktifkannya lagi di Karakter & Privasi.'),
        sumber: 'memori',
        aksi: [],
      };
    }
    const tersimpanDiary = await tulisBukuCatatanMaou({
      isi: intent.isi, mood: emosiAktif?.id || 'nyaman', kompartemen: pembicara, karakterId: karakter.id,
    });
    if (!tersimpanDiary) {
      return {
        teks: tr('Isi buku harian tidak bisa kosong, dan tidak boleh berisi kata sandi atau rahasia.'),
        sumber: 'memori',
        aksi: [],
      };
    }
    const ringkasIsi = tersimpanDiary.isi.length > 140 ? `${tersimpanDiary.isi.slice(0, 139)}…` : tersimpanDiary.isi;
    return {
      teks: tr('Sudah kutulis di Buku Catatan Maou ({tanggal}, mood {mood}): **"{isi}"**', {
        tanggal: tersimpanDiary.tanggalIso, mood: tersimpanDiary.mood, isi: ringkasIsi,
      }),
      sumber: 'memori',
      aksi: [],
    };
  }

  if (intent.jenis === 'lihat_diary') {
    const entri = daftarBukuCatatanMaou({ kompartemen: pembicara, karakterId: karakter.id, batas: 5 });
    if (!entri.length) {
      return {
        teks: tr('Buku Catatan Maou masih kosong untuk kompartemen ini. Tulis dengan **"Tulis buku harian: ..."**.'),
        sumber: 'memori',
        aksi: [],
      };
    }
    const barisDiary = [tr('Ini isi Buku Catatan Maou terakhirmu (kompartemen ini):')];
    for (const e of entri) {
      const isiPendek = e.isi.length > 180 ? `${e.isi.slice(0, 179)}…` : e.isi;
      barisDiary.push(`• **${e.tanggalIso}** (${e.mood}) — ${isiPendek}`);
    }
    return { teks: barisDiary.join('\n'), sumber: 'memori', aksi: [] };
  }

  /* 22.1 — Riwayat undo agen dari chat: label saja, terbaru dulu. */
  if (intent.jenis === 'riwayat_aksi') {
    const daftarUndo = daftarUndoAgen();
    if (!daftarUndo.length) {
      const redoTersedia = daftarRedoAgen();
      return {
        teks: tr('Riwayat aksi agen masih kosong. Belum ada perubahan agen untuk diurungkan.')
          + (redoTersedia.length
            ? '\n' + tr('Perubahan yang bisa diterapkan ulang: {label}. Ketik "ulangi perubahan" untuk menerapkannya.', { label: redoTersedia[0].label })
            : ''),
        sumber: 'aksi',
        aksi: [],
      };
    }
    const barisUndo = [
      tr('Riwayat undo agen (terbaru dulu):'),
      ...daftarUndo.map((u, i) => `• #${i + 1} ${u.label}`),
      tr('Ketik "urungkan" untuk membatalkan nomor #1 di atas.'),
    ];
    const daftarRedo = daftarRedoAgen();
    if (daftarRedo.length) {
      barisUndo.push(tr('Perubahan yang bisa diterapkan ulang: {label}. Ketik "ulangi perubahan" untuk menerapkannya.', { label: daftarRedo[0].label }));
    }
    return { teks: barisUndo.join('\n'), sumber: 'aksi', aksi: [] };
  }

  /* 22.1 — Urungkan aksi agen dari chat. Undo berjalan LIFO dari stack:
     nomor selain #1 ditolak jujur sampai yang lebih baru diurungkan.
     Kegagalan pemulih (catatan berubah sejak aksi) diteruskan apa adanya. */
  if (intent.jenis === 'urungkan_aksi') {
    const daftarUndo = daftarUndoAgen();
    if (!daftarUndo.length) {
      return {
        teks: tr('Tidak ada aksi agen yang bisa diurungkan. Riwayat undo kosong.'),
        sumber: 'aksi',
        aksi: [],
      };
    }
    const nomor = intent.nomor ?? 1;
    if (nomor < 1 || nomor > daftarUndo.length) {
      return {
        teks: tr('Nomor undo {n} di luar riwayat (hanya {m} aksi). Ketik "riwayat aksi" untuk daftarnya.', { n: nomor, m: daftarUndo.length }),
        sumber: 'aksi',
        aksi: [],
      };
    }
    if (nomor > 1) {
      return {
        teks: tr('Undo harus dari yang terbaru. Urungkan dulu **{label}** (nomor #1), baru nomor {n} bisa dicapai.', { label: daftarUndo[0].label, n: nomor }),
        sumber: 'aksi',
        aksi: [],
      };
    }
    const resUrungkan = await batalkanAksiAgenTerakhir();
    if (!resUrungkan.ok) return { teks: resUrungkan.teks, sumber: 'aksi', aksi: [] };
    return {
      teks: tr('Sudah kuurungkan: {label}. Isi catatan dikembalikan seperti sebelum aksi itu.', { label: resUrungkan.label }),
      sumber: 'aksi',
      aksi: [],
    };
  }

  /* 22.2 — Redo dari chat: terapkan ulang entri teratas stack redo.
     Kosong dijawab jujur; kegagalan guard versi diteruskan apa adanya. */
  if (intent.jenis === 'ulangi_aksi') {
    if (!daftarRedoAgen().length) {
      return {
        teks: tr('Tidak ada perubahan yang bisa diterapkan ulang. Urungkan dulu sebuah aksi agen untuk membuat titik ulang.'),
        sumber: 'aksi',
        aksi: [],
      };
    }
    const resRedo = await terapkanRedoAgen();
    return { teks: resRedo.teks, sumber: 'aksi', aksi: [] };
  }

  /* 22.3 — Riwayat perubahan catatan: hanya catatan terlihat; judul ganda
     ditolak tanpa tebakan; tanpa judul memakai rujukan konteks kerja. */
  if (intent.jenis === 'riwayat_catatan') {
    let judulDicari = intent.judul || null;
    const rujukanKerja = rujukanTerakhir({ kompartemen: pembicara });
    if (!judulDicari && rujukanKerja?.jenis === 'catatan' && rujukanKerja.label) judulDicari = rujukanKerja.label;
    let targetCatatan = null;
    if (judulDicari) {
      const cocokJudul = state.notes.filter(x => catatanTerlihat(x)
        && String(x.title || '').trim().toLowerCase() === String(judulDicari).trim().toLowerCase());
      if (cocokJudul.length > 1) {
        return {
          teks: tr('Judul "{judul}" dipakai {n} catatan, jadi aku tidak berani menebak. Buka catatan yang dimaksud lalu tanya lagi.', { judul: judulDicari, n: cocokJudul.length }),
          sumber: 'aksi',
          aksi: [],
        };
      }
      if (cocokJudul.length === 1) targetCatatan = cocokJudul[0];
    }
    if (!targetCatatan && rujukanKerja?.jenis === 'catatan' && rujukanKerja.id) {
      targetCatatan = state.notes.find(x => x.id === rujukanKerja.id && catatanTerlihat(x)) || null;
    }
    if (!targetCatatan) {
      return {
        teks: judulDicari
          ? tr('Catatan "{judul}" tidak ditemukan di vault yang terlihat.', { judul: judulDicari })
          : tr('Belum ada catatan terakhir di sesi ini untuk dirujuk. Sebutkan judulnya, misalnya **"riwayat catatan Belanja"**.'),
        sumber: 'aksi',
        aksi: [],
      };
    }
    const judulTarget = targetCatatan.title || tr('Tanpa judul');
    const daftarRiwayat = riwayatCatatan(targetCatatan.id, 5);
    if (!daftarRiwayat.length) {
      return {
        teks: tr('Belum ada riwayat perubahan tercatat untuk "{judul}" di sesi ini.', { judul: judulTarget }),
        sumber: 'aksi',
        aksi: [],
      };
    }
    const labelJamRiwayat = (w) => {
      const d = new Date(w);
      return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
    };
    const barisRiwayat = [tr('Riwayat perubahan "{judul}" (sesi ini, terbaru dulu):', { judul: judulTarget })];
    for (const e of daftarRiwayat) {
      barisRiwayat.push(`• **${e.label}** · ${labelJamRiwayat(e.waktu)}`);
      for (const baris of e.baris.slice(0, 12)) barisRiwayat.push(`  ${baris}`);
      if (e.baris.length > 12) barisRiwayat.push(`  ${tr('…dan {n} baris lagi.', { n: e.baris.length - 12 })}`);
    }
    return { teks: barisRiwayat.join('\n'), sumber: 'aksi', aksi: [] };
  }

  if (intent.jenis === 'nonaktifkan_memori' || intent.jenis === 'aktifkan_memori') {
    const aktif = intent.jenis === 'aktifkan_memori';
    ubahPrefAsisten({ memoriAktif: aktif });
    return {
      teks: aktif
        ? tr('Memori sudah kuaktifkan lagi. Aku bisa menyimpan dan memakai memori jangka panjang seperti biasa.')
        : tr('Memori sudah kunonaktifkan. Aku tidak akan menyimpan atau memakai memori jangka panjang baru sampai kamu mengaktifkan lagi. Data lama tetap bisa dilihat atau dihapus.'),
      sumber: 'memori',
      aksi: [],
    };
  }

  if (intent.jenis === 'ganti_karakter') {
    const q = intent.nama.toLowerCase();
    const semua = daftarKarakter();
    const cocok = semua.find(k => k.nama.toLowerCase() === q)
      || semua.find(k => k.nama.toLowerCase().includes(q) || k.tagline.toLowerCase().includes(q));
    if (!cocok) {
      return {
        teks: tr('Karakter "{nama}" tidak ditemukan. Karakter tersedia: {daftar}.', {
          nama: intent.nama,
          daftar: semua.map(x => x.nama).join(', '),
        }),
        sumber: 'instan',
        aksi: [{ jenis: 'buka-layar', target: 'asisten-studio', label: tr('Buka Character Studio Pro') }],
      };
    }
    const baru = pilihKarakter(cocok.id);
    resetJiwaSesi();
    const s = buatSapaanKonteks(lc, pref, baru);
    return {
      teks: `${tr('Karakter diganti ke **{nama}**.', { nama: baru.nama })}\n\n${s.judul}`,
      sumber: 'konteks',
      aura: auraAktif,
      aksi: [{ jenis: 'buka-layar', target: 'asisten-studio', label: tr('Edit di Studio') }],
      segarLayar: true,
    };
  }

  /* 21.3 — Jawaban atas rujukan elips ("yang tadi itu apa?"): tampilkan
     entitas terakhir sesi aktif (catatan dari vault / fakta RAM), atau
     jujur bila sesi belum membahas apa pun. */
  if (intent.jenis === 'rujukan') {
    const rujukan = rujukanTerakhir({ kompartemen: pembicara });
    if (!rujukan) {
      return {
        teks: tr('Aku belum punya topik terakhir di sesi ini, jadi belum ada yang bisa kurujuk. Sebutkan judul catatan atau topiknya langsung ya.'),
        sumber: 'konteks',
        aksi: [],
      };
    }
    if (rujukan.jenis === 'fakta') {
      return {
        teks: tr('Fakta terakhir yang kita bahas: **"{isi}"**{sesi}', {
          isi: rujukan.label,
          sesi: rujukan.sementara ? ` (${tr('sesi ini saja')})` : '',
        }),
        sumber: 'memori',
        aksi: [],
      };
    }
    const hit = cariVaultLokal(rujukan.label, { batasCatatan: 1, batasAgenda: 0, batasTugas: 0, batasLagu: 0 }).catatan[0];
    const barisRujukan = [tr('Terakhir kita membahas **"{judul}"**.', { judul: hit?.judul || rujukan.label })];
    if (hit?.cuplikan) barisRujukan.push(hit.cuplikan);
    const aksiRujukan = [];
    const targetRujukan = hit?.id || rujukan.id;
    if (targetRujukan) aksiRujukan.push({ jenis: 'buka-catatan', target: targetRujukan, label: hit?.judul || rujukan.label });
    return { teks: barisRujukan.join('\n'), sumber: 'konteks', aksi: aksiRujukan };
  }

  if (intent.jenis === 'tool') {
    /* 21.3 — Substitusi argumen anaphora: "ringkas yang tadi" menjalankan
       tool dengan judul entitas terakhir, bukan pencarian harfiah. */
    let argsFinal = intent.args;
    const kunciRujukan = Object.keys(argsFinal || {}).find(k => typeof argsFinal[k] === 'string' && argumenBerupaRujukan(argsFinal[k]));
    if (kunciRujukan) {
      const rujukan = rujukanTerakhir({ kompartemen: pembicara });
      if (!rujukan) {
        return {
          teks: tr('Aku belum punya topik terakhir di sesi ini, jadi belum ada yang bisa kurujuk. Sebutkan judul catatan atau topiknya langsung ya.'),
          sumber: 'konteks',
          aksi: [],
        };
      }
      argsFinal = { ...argsFinal, [kunciRujukan]: rujukan.label };
    }
    const res = await jalankanTool(intent.tool, argsFinal, {
      konfirmasiDestruktif: pref.konfirmasiDestruktif !== false,
      ctx: { livingContext: lc, pref, karakter, sekarang, pembicara },
    });
    /* 21.3 — Entitas yang berhasil disentuh tool menjadi rujukan berikut:
       aksi buka-catatan, atau judul/kueri eksplisit pada tool catatan. */
    if (res.ok) {
      const labelAksiCatatan = (l) => String(l || '').replace(/^(?:Buka|Open)\s+/i, '').trim().replace(/^["“]|["”]$/g, '').trim();
      for (const aksiRes of (res.aksi || [])) {
        if (aksiRes.jenis === 'buka-catatan') {
          catatRujukan({ jenis: 'catatan', id: aksiRes.target, label: labelAksiCatatan(aksiRes.label) }, { kompartemen: pembicara });
        }
      }
      if (String(intent.tool).startsWith('catatan_')) {
        const labelEksplisit = argsFinal?.judul || argsFinal?.kueri;
        if (labelEksplisit && !argumenBerupaRujukan(String(labelEksplisit))) {
          catatRujukan({ jenis: 'catatan', label: String(labelEksplisit) }, { kompartemen: pembicara });
        }
      }
    }
    return {
      teks: hiasBalasanKarakter(res.teks, pref, { sapa: !res.butuhKonfirmasi && res.ok, karakter, pembicara }),
      sumber: 'aksi',
      toolDipakai: intent.tool,
      aksi: res.aksi || [],
      konfirmasi: res.butuhKonfirmasi ? res.konfirmasi : null,
      segarLayar: !!res.segarLayar,
    };
  }

  if (intent.jenis === 'info_musik') {
    if (!lc.musikAktif) {
      return {
        teks: tr('Saat ini belum ada lagu yang sedang diputar di Hara.'),
        sumber: 'konteks',
        aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
      };
    }
    const status = lc.musikAktif.bermain ? tr('Sedang diputar') : tr('Terjeda');
    const detail = lc.musikAktif.artis ? ` — ${lc.musikAktif.artis}` : '';
    return {
      teks: `${status}: **${lc.musikAktif.judul}**${detail} (tempo ${Math.round((lc.musikAktif.tempo || 1) * 100)}%, nada ${lc.musikAktif.pitch >= 0 ? `+${lc.musikAktif.pitch}` : lc.musikAktif.pitch}).`,
      sumber: 'konteks',
      aksi: [{ jenis: 'buka-layar', target: 'musik', label: tr('Buka Musik') }],
    };
  }

  if (intent.jenis === 'info_waktu') {
    return {
      teks: tr('Sekarang pukul **{jam}** ({tanggal}, {zona}).', {
        jam: lc.jamLabel, tanggal: lc.waktuIso, zona: lc.zona,
      }),
      sumber: 'konteks',
      aksi: [],
    };
  }

  if (intent.jenis === 'sapa') {
    const s = buatSapaanKonteks(lc, pref, karakter);
    return {
      teks: bungkus(`${s.judul} ${s.sub}`),
      sumber: 'konteks',
      aksi: [],
    };
  }

  if (intent.jenis === 'terima_kasih') {
    const p = panggilanAman ? `, ${panggilanAman}` : '';
    const balasanTerima = karakter?.id === 'preset-maou' && bahasaDominan === 'id'
      ? `ahh.. sama-sama${p}.. aku senang bisa membantu sedikit.. kalau nanti ada yang mau disimpan atau dirapikan lagi, panggil saja pelan-pelan ya.. ˘◡˘`
      : tr('Sama-sama{p}! Kalau ada yang mau dicatat, dijadwalkan, atau diputar lagi, tinggal bilang ya.', { p });
    return {
      teks: bungkus(balasanTerima),
      sumber: 'instan',
      aksi: [],
    };
  }

  if (intent.jenis === 'bantuan') {
    const nama = karakter.nama || pref.namaKarakter || 'Hara';
    const isMaouId = karakter?.id === 'preset-maou' && bahasaDominan === 'id';
    const teksBantuan = isMaouId ? [
      `uhm... aku **${nama}**, asisten lokal di Hara yang berjalan **100% offline** (Otak Instan 0 MB).. biar aku tunjukkan pelan-pelan apa saja yang bisa kubantu.. ^.^`,
      karakter.tagline ? `_${karakter.tagline}_` : '',
      '',
      '• **Catatan:** "Buat catatan Belanja: susu, kopi", "Tambahkan roti ke catatan Belanja", "Ringkas catatan Proyek"',
      '• **Kalender** & **Tugas:** "Jadwalkan rapat besok jam 14.30", "Tambah tugas kirim laporan", "Apa jadwalku hari ini?"',
      '• **Musik:** "Putar musik", "Jeda", "Tempo 115%", "EQ Bass", "Sleep timer 20 menit"',
      '• **Dompet**, **Ritme** & **Zine:** tanya anggaran bulan ini, catatan mood, atau buka alat kreatif lokal',
      '• **Vault Lokal:** ketik kata kunci apa saja untuk mencari di catatan, agenda, tugas, & musikmu secara aman.. ˙~˙',
    ].filter((x, i) => x !== '' || i > 1).join('\n') : [
      tr('Halo! Aku **{nama}**, asisten karakter lokal di Hara yang berjalan **100% offline** (Otak Instan 0 MB).', { nama }),
      karakter.tagline ? `_${karakter.tagline}_` : '',
      '',
      `**${tr('Yang bisa langsung aku lakukan:')}**`,
      `• **${tr('Musik')}:** ${tr('"Putar musik", "Jeda", "Putar [judul lagu]", "Tempo 115%", "EQ Bass", "Sleep timer 20 menit"')}`,
      `• **${tr('Catatan')}:** ${tr('"Buat catatan Belanja: susu, kopi", "Tambahkan roti ke catatan Belanja", "Ringkas catatan Proyek", "Cari catatan..."')}`,
      `• **${tr('Kalender & Tugas')}:** ${tr('"Jadwalkan rapat besok jam 14.30", "Tambah tugas kirim laporan", "Apa jadwalku hari ini?"')}`,
      `• **${tr('Alat & Sistem')}:** ${tr('"Buka Studio Foto / Piksel / Renamer", "Mode gelap", "Ganti bahasa Inggris", "Hitung 25000 * 3"')}`,
      `• **${tr('Tanya Vault Lokal')}:** ${tr('Ketik kata kunci apa saja untuk mencari di catatan, agenda, tugas, & musikmu secara aman.')}`,
    ].filter((x, i) => x !== '' || i > 1).join('\n');
    return {
      teks: bungkus(teksBantuan),
      sumber: 'instan',
      aksi: [{ jenis: 'buka-layar', target: 'asisten-studio', label: tr('Buka Character Studio Pro') }],
    };
  }

  if (intent.jenis === 'obrolan' && intent.alasan === 'tolak-aksi') {
    /* 19K.20 — Negasi/hipotetis adalah obrolan TENTANG aksi: jangan menjalankannya,
       dan jangan pula membalasnya dengan dump vault/memori. Jawab dengan tenang. */
    const isMaouTolak = karakter?.id === 'preset-maou' && bahasaDominan === 'id';
    return {
      teks: bungkus(isMaouTolak
        ? 'baik, aku tidak menjalankannya.. kalimat tadi kubaca sebagai obrolan saja, bukan perintah.. kalau nanti memang ingin kucari atau kukerjakan, katakan dengan kalimat perintah biasa ya.. °~°'
        : tr('Baik, aku tidak menjalankannya. Kalimat itu kubaca sebagai obrolan, bukan perintah. Kalau nanti ingin kucari atau kukerjakan, katakan dengan kalimat perintah biasa ya.')),
      sumber: 'instan',
      aksi: [],
    };
  }

  /* 1. Cek Exemplar Bank (Correct & Teach) — koreksi eksplisit dari pengguna adalah prioritas tertinggi */
  const exCocok = cariExemplarRelevan(karakter.id, intent.kueri, 1);
  if (exCocok.length && exCocok[0].skor >= 12 && exCocok[0].jawabanIdeal) {
    const balasan = exCocok[0].jawabanIdeal.replace(/\{user\}/gi, panggilanAman ? `, ${panggilanAman}` : '');
    return {
      teks: bungkus(hiasBalasanKarakter(balasan, pref, { sapa: false, karakter, pembicara })),
      sumber: 'latihan',
      aksi: [],
    };
  }

  /* 2. Cek kecocokan Bank Contoh Dialog (Few-Shot) karakter aktif */
  const contoh = cariContohDialogCocok(intent.kueri, karakter, { pembicara });
  if (contoh) {
    const balasan = contoh.asisten.replace(/\{user\}/gi, panggilanAman ? `, ${panggilanAman}` : '');
    return {
      teks: bungkus(hiasBalasanKarakter(balasan, pref, { sapa: false, karakter, pembicara })),
      sumber: 'persona',
      aksi: [],
    };
  }

  /* 21.3 — Pesan elips tanpa entitas sesi untuk dirujuk: jawab jujur,
     jangan mencari harfiah "yang tadi" di seluruh vault. */
  if (intent.jenis === 'rag' && deteksiRujukanPercakapan(masukan) && !rujukanTerakhir({ kompartemen: pembicara })) {
    return {
      teks: tr('Aku belum punya topik terakhir di sesi ini, jadi belum ada yang bisa kurujuk. Sebutkan judul catatan atau topiknya langsung ya.'),
      sumber: 'konteks',
      aksi: [],
    };
  }

  /* 3. Gabungkan Lorebook Dinamis, Kurikulum Karakter, Memori Episodik, Skill Playbook, & RAG Vault */
  /* Sembunyikan kartu aturan internal kanon agar instruksi sistem tidak tampil mentah di mode 0 MB */
  const loreTerpicu = picuLorebook(karakter.id, intent.kueri, { batas: 3, kompartemen: pembicara })
    .filter(l => !(l.kanon && l.kategori === 'aturan'));
  const kurCocok = cariMateriKurikulum(karakter.id, intent.kueri, 2);
  const epiCocok = isSesiBaru
    ? []
    : cariEpisodikRelevan(intent.kueri, karakter.id, 2, { kompartemen: pembicara }).filter(e => e.skor > 18);
  const pbAktif = cocokkanPlaybookAktif(karakter.id, intent.kueri);
  const rag = cariVaultLokal(intent.kueri, { batasCatatan: 3, batasAgenda: 3, batasTugas: 3, batasLagu: 3 });

  const total = loreTerpicu.length + kurCocok.length + epiCocok.length + pbAktif.length
    + rag.catatan.length + rag.agenda.length + rag.tugas.length + rag.lagu.length + rag.playlist.length;

  if (total > 0) {
    const baris = [];
    const aksi = [];

    if (pbAktif.length) {
      baris.push(`**${tr('Mode Keahlian Aktif')}:** ${pbAktif.map(p => tr(p.nama)).join(', ')}`);
      baris.push(pbAktif[0].instruksi);
    }

    if (loreTerpicu.length) {
      baris.push(`${baris.length ? '\n' : ''}**${tr('Lorebook')}:**`);
      for (const l of loreTerpicu) {
        baris.push(`• **${l.judul}** — ${l.isi}`);
      }
    }

    if (kurCocok.length) {
      baris.push(`${baris.length ? '\n' : ''}**${tr('Bahan Belajar')}:**`);
      for (const m of kurCocok) {
        baris.push(`• **${m.judul}** — ${m.cuplikan}`);
        if (m.catatanId) aksi.push({ jenis: 'buka-catatan', target: m.catatanId, label: m.judul });
      }
    }

    if (epiCocok.length) {
      baris.push(`${baris.length ? '\n' : ''}**${tr('Memori Sebelumnya')}:**`);
      for (const e of epiCocok) {
        baris.push(`• **${e.judul}** — ${e.ringkasan}`);
      }
    }

    const totalVault = rag.catatan.length + rag.agenda.length + rag.tugas.length + rag.lagu.length + rag.playlist.length;
    if (totalVault > 0) {
      if (!baris.length) {
        baris.push(tr('Ini yang kutemukan di data lokal Hara untuk "{kueri}":', { kueri: intent.kueri }));
      }
      if (rag.catatan.length) {
        baris.push(`\n**${tr('Catatan')}:**`);
        for (const c of rag.catatan) {
          baris.push(`• **${c.judul}**${c.cuplikan ? ` — ${c.cuplikan}` : ''}`);
          aksi.push({ jenis: 'buka-catatan', target: c.id, label: c.judul });
        }
      }
      if (rag.agenda.length) {
        baris.push(`\n**${tr('Agenda Kalender')}:**`);
        for (const a of rag.agenda) {
          baris.push(`• **${a.judul}** (${a.tanggal} · ${a.waktuLabel})`);
        }
        aksi.push({ jenis: 'buka-layar', target: 'task', label: tr('Buka Kalender') });
      }
      if (rag.tugas.length) {
        baris.push(`\n**${tr('Tugas')}:**`);
        for (const t of rag.tugas) {
          baris.push(`• ${t.selesai ? '[x]' : '[ ]'} ${t.teks} *(${t.noteJudul})*`);
        }
      }
      if (rag.lagu.length) {
        baris.push(`\n**${tr('Musik')}:**`);
        for (const l of rag.lagu) {
          baris.push(`• ${l.nama}${l.artis ? ` — ${l.artis}` : ''}`);
          aksi.push({ jenis: 'putar-lagu', target: l.id, label: `▶ ${l.nama}` });
        }
      }
    }

    /* 21.3 — Hit catatan teratas menjadi entitas terakhir sesi ini. */
    if (rag.catatan[0]) {
      catatRujukan({ jenis: 'catatan', id: rag.catatan[0].id, label: rag.catatan[0].judul }, { kompartemen: pembicara });
    }

    const sumber = loreTerpicu.length ? 'lorebook'
      : kurCocok.length ? 'kurikulum'
      : pbAktif.length ? 'playbook'
      : epiCocok.length ? 'memori'
      : 'rag';

    return {
      teks: baris.join('\n'),
      sumber,
      aksi: aksi.slice(0, 6),
    };
  }

  const isMaouIdFallback = karakter?.id === 'preset-maou' && bahasaDominan === 'id';
  return {
    teks: bungkus(isMaouIdFallback
      ? [
          `ahmm.. aku belum menemukan data lokal yang cocok dengan "${intent.kueri}".. dan perintahnya belum termasuk aksi instan.. °~°`,
          '',
          `Sekarang aku berjalan dengan **Otak Instan Offline (0 MB)** yang fokus pada kontrol Hara — seperti **catatan**, **kalender**, **tugas**, **musik**, **dompet**, dan pencarian **Vault**. Kamu bisa ketik **"bisa apa"** atau langsung simpan kalimat tadi jadi **catatan** baru.. bagaimana menurutmu?`,
        ].join('\n')
      : [
          tr('Aku belum menemukan data lokal yang cocok dengan "{kueri}", dan perintahnya belum termasuk aksi instan.', { kueri: intent.kueri }),
          '',
          tr('Saat ini aku berjalan dengan **Otak Instan Offline (0 MB)** yang fokus pada kontrol Hara & pencarian Vault. Kamu bisa ketik **"bisa apa"** untuk melihat contoh perintah, atau langsung buat catatan baru dari kalimat tadi.'),
        ].join('\n')),
    sumber: 'instan',
    aksi: [
      { jenis: 'kirim-teks', target: `${tr('Buat catatan')}: ${intent.kueri}`, label: tr('Simpan jadi Catatan') },
      { jenis: 'kirim-teks', target: tr('Bisa apa saja?'), label: tr('Lihat Kemampuan') },
    ],
  };
}
