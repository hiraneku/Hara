import { gayaSahabat } from './mode-sahabat.js?v=20261216024527';
import { aturanStudio } from './jadwal-studio.js?v=20261216024527';
import { corakValid } from './tema-studio.js?v=20261216024527';
import { zonaValidHero } from './jam-hero.js?v=20261216024527';
import { gayaHero } from './hero-layout.js?v=20261216024527';
import { RUANG_CATATAN, namaSematan } from './ruang-catatan.js?v=20261216024527';
import { navigasiProfil, denganNavigasi, dockValid, gayaDockValid } from './dock.js?v=20261216024527';
import { RUANG_CORETAN, namaCoretan } from './ruang-coretan.js?v=20261216024527';
import { urutanValid, pindahkan, cerdasValid, sambunganValid, kunciValid, lebarValid } from './tata-letak.js?v=20261216024527';
/* Tema & Media Beranda Kustom (100% Offline):
   - Menyimpan gambar/GIF slot Atas (Hero), Latar (Background Dasar), & Bawah di IndexedDB
     sebagai Blob asli sehingga animasi GIF berjalan mulus tanpa membebani localStorage.
   - Mengelola posisi, zoom, blur, kegelapan/scrim, tekstur/pola halus, transparansi kartu kaca,
     gaya bawah (Kartu Estetik / Menyatu Full-Bleed), Mode Tajam Pixel Art, & warna aksen serasi. */

const DB_NAMA = 'hara.beranda.media.v1';
const DB_VERSI = 1;
const STORE_MEDIA = 'media';
const KUNCI_TEMA = 'hara.beranda.tema.v1';
export const BATAS_UKURAN_MEDIA = 25 * 1024 * 1024; // 25 MB batas lembut untuk GIF besar

export const PALET_AKSEN_BERANDA = [
  { id: 'sage',     nama: 'Sage',     hex: '#A9CFA6' },
  { id: 'senja',    nama: 'Senja',    hex: '#F0B68A' },
  { id: 'langit',   nama: 'Langit',   hex: '#8CC8F0' },
  { id: 'sakura',   nama: 'Sakura',   hex: '#EFA9C2' },
  { id: 'lavender', nama: 'Lavender', hex: '#BEB0F2' },
  { id: 'emas',     nama: 'Emas',     hex: '#E8D08B' },
];

export const PALET_LATAR_BERANDA = [
  { id: 'malam',   nama: 'Malam',   c1: '#111726', c2: '#070910' },
  { id: 'senja',   nama: 'Senja',   c1: '#23151A', c2: '#0C080A' },
  { id: 'hutan',   nama: 'Hutan',   c1: '#101C16', c2: '#070C0A' },
  { id: 'plum',    nama: 'Plum',    c1: '#1F1429', c2: '#0B0711' },
  { id: 'samudra', nama: 'Samudra', c1: '#0D1E24', c2: '#060D10' },
];

export const DAFTAR_WIDGET_BERANDA = Object.freeze([
  { id: 'spotlight', nama: 'Spotlight & Tangkap Cepat',    ket: 'Cari lintas fitur, kalkulator & tambah cepat', bawaan: true },
  { id: 'sahabat',   nama: 'Sahabat Hara (Karakter AI)',   ket: 'Sapaan karakter aktif, ekspresi & tanya kilat', bawaan: true },
  { id: 'ringkas',   nama: 'Ringkasan Harian (Briefing)',  ket: 'Briefing pagi, rekap malam & simpan 1-ketuk ke Jurnal', bawaan: true },
  { id: 'fokus',     nama: 'Top 3 Fokus Hari Ini',         ket: '3 prioritas harian, carry-over & sinkron tugas', bawaan: true },
  { id: 'musik',     nama: 'Kartu Musik',                  ket: 'Pemutar lagu terakhir diputar',                bawaan: true },
  { id: 'agenda',    nama: 'Agenda Ringkas',               ket: 'Jadwal & tenggat tugas hari ini',              bawaan: true },
  { id: 'bento',     nama: 'Grid Bento (Fokus & Progres)', ket: 'Pomodoro Ring, Mood 7 hari & Hitung Mundur',   bawaan: true },
  { id: 'lanjut',    nama: 'Lanjutkan & Studio Kreatif',   ket: 'Catatan terbaru, karya Piksel/Foto & Renamer', bawaan: true },
  { id: 'kenangan',  nama: 'Papan Kenangan (Pinboard)',    ket: 'Polaroid & Film 35mm dari Foto & Studio Piksel', bawaan: true },
  { id: 'coretan',   nama: 'Coretan Cepat',                ket: 'Scratchpad kilat + 1-ketuk jadi Catatan',      bawaan: false },
  { id: 'habit',     nama: 'Kebiasaan Harian (Habit)',     ket: 'Lingkaran kebiasaan harian & pelacak streak',  bawaan: false },
  { id: 'kilas',     nama: 'Kilas Balik Catatan',          ket: 'Temukan ulang kutipan dari arsip catatanmu',   bawaan: false },
  { id: 'alat',      nama: 'Bilah 5 Alat Utama',           ket: 'Catatan, Kalender, Tugas, Pengingat, Lainnya', bawaan: true },
  { id:'rekam', nama:'Rekam cepat', ket:'Rekam suara dan buka rekaman terakhir.', bawaan:false },
  { id:'inbox', nama:'Inbox', ket:'Kumpulkan ide, tautan, tugas dan pengingat.', bawaan:false },
  { id:'sambung', nama:'Lanjutkan karya', ket:'Zine, rekaman, dokumen dan draf Inbox.', bawaan:false },
  { id:'belajar', nama:'Latihan kartu', ket:'Ulas kartu sesuai jadwal langsung di Beranda.', bawaan:false },
  { id:'ruang', nama:'Penyimpanan & cadangan', ket:'Estimasi kuota dan akses Hara Vault.', bawaan:false },
  { id:'target', nama:'Penghitung target', ket:'Pantau hingga enam tujuan pribadi.', bawaan:false },
  { id:'rutin', nama:'Rutinitas harian', ket:'Pilih langkah pagi, belajar, kreatif atau tidur.', bawaan:false },
  ...RUANG_CORETAN.slice(1).map(id => ({ id, nama:namaCoretan(id), ket:'Ruang coretan terpisah. Isi tersimpan di perangkat ini.', bawaan:false })),
  ...RUANG_CATATAN.map(id => ({ id, nama:namaSematan(id), ket:'Pilih catatan dan centang tugas langsung dari Beranda.', bawaan:false })),
]);

export const URUTAN_WIDGET_BAWAAN = Object.freeze(DAFTAR_WIDGET_BERANDA.map(w => w.id));

export const TEMA_KURASI_BERANDA = Object.freeze([
  {
    id: 'matcha',
    nama: 'Warm Matcha',
    ket: 'Hijau matcha tenang, serif hangat & kunang',
    swatch: ['#132018', '#080E0B', '#A9CFA6'],
    patch: {
      latar: { mode: 'gradasi', preset: 'kustom', warna1: '#132018', warna2: '#080E0B', pola: 'pijar', nuansaWaktu: false },
      aksen: { mode: 'kustom', warna: '#A9CFA6' },
      kartu: { gaya: 'kaca', opasitas: 48 },
      hero:  { font: 'serif', jam: 'tipis', partikel: 'kunang' },
    },
  },
  {
    id: 'kyoto',
    nama: 'Kyoto Rain',
    ket: 'Biru hujan kaca bening & gerimis halus',
    swatch: ['#101A28', '#070B12', '#94C4E8'],
    patch: {
      latar: { mode: 'gradasi', preset: 'kustom', warna1: '#101A28', warna2: '#070B12', pola: 'pijar', nuansaWaktu: true },
      aksen: { mode: 'kustom', warna: '#94C4E8' },
      kartu: { gaya: 'bening', opasitas: 38 },
      hero:  { font: 'serif', jam: 'tipis', partikel: 'hujan' },
    },
  },
  {
    id: 'midnight',
    nama: 'Midnight Editorial',
    ket: 'Tinta malam, aksen emas, garis halus & bintang',
    swatch: ['#14151E', '#07070C', '#E8C88A'],
    patch: {
      latar: { mode: 'gradasi', preset: 'kustom', warna1: '#14151E', warna2: '#07070C', pola: 'grain', nuansaWaktu: false },
      aksen: { mode: 'kustom', warna: '#E8C88A' },
      kartu: { gaya: 'garis', opasitas: 42 },
      hero:  { font: 'serif', jam: 'tipis', partikel: 'bintang' },
    },
  },
  {
    id: 'sakura',
    nama: 'Sakura Glass',
    ket: 'Nuansa plum sakura, jurnal santai & kelopak',
    swatch: ['#231520', '#0B070C', '#EBA8BE'],
    patch: {
      latar: { mode: 'gradasi', preset: 'kustom', warna1: '#231520', warna2: '#0B070C', pola: 'pijar', nuansaWaktu: false },
      aksen: { mode: 'kustom', warna: '#EBA8BE' },
      kartu: { gaya: 'bening', opasitas: 36 },
      hero:  { font: 'santai', jam: 'tipis', partikel: 'sakura' },
    },
  },
  {
    id: 'cyber',
    nama: 'Cyber Pixel',
    ket: 'Indigo retro mono, pola titik & jam pixel-ready',
    swatch: ['#12142B', '#060712', '#82E8D8'],
    patch: {
      latar: { mode: 'gradasi', preset: 'kustom', warna1: '#12142B', warna2: '#060712', pola: 'titik', nuansaWaktu: false },
      aksen: { mode: 'kustom', warna: '#82E8D8' },
      kartu: { gaya: 'garis', opasitas: 46, rim: true },
      hero:  { font: 'mono', jam: 'mono', partikel: 'bintang' },
    },
  },
  {
    id: 'nordic',
    nama: 'Nordic Frost',
    ket: 'Biru es kutub, jam flip elegan & Liquid Glass Rim',
    swatch: ['#101D29', '#060B12', '#9CE0F4'],
    patch: {
      latar: { mode: 'gradasi', preset: 'kustom', warna1: '#101D29', warna2: '#060B12', pola: 'pijar', nuansaWaktu: true },
      aksen: { mode: 'kustom', warna: '#9CE0F4' },
      kartu: { gaya: 'bening', opasitas: 38, rim: true },
      hero:  { font: 'sans', jam: 'flip', partikel: 'bintang' },
    },
  },
  {
    id: 'autumn',
    nama: 'Autumn Tea',
    ket: 'Teh amber hangat, serif editorial & kunang senja',
    swatch: ['#241812', '#0B0705', '#EBB678'],
    patch: {
      latar: { mode: 'gradasi', preset: 'kustom', warna1: '#241812', warna2: '#0B0705', pola: 'grain', nuansaWaktu: false },
      aksen: { mode: 'kustom', warna: '#EBB678' },
      kartu: { gaya: 'garis', opasitas: 44, rim: true },
      hero:  { font: 'serif', jam: 'tipis', partikel: 'kunang' },
    },
  },
  {
    id: 'obsidian',
    nama: 'Obsidian Studio',
    ket: 'Monokrom studio gelap, jam analog & grain film',
    swatch: ['#15171C', '#060709', '#D4DFD8'],
    patch: {
      latar: { mode: 'gradasi', preset: 'kustom', warna1: '#15171C', warna2: '#060709', pola: 'grain', nuansaWaktu: false },
      aksen: { mode: 'kustom', warna: '#D4DFD8' },
      kartu: { gaya: 'kaca', opasitas: 50, rim: true },
      hero:  { font: 'sans', jam: 'analog', partikel: 'mati' },
    },
  },
]);

const KUNCI_PRESET_PRIBADI = 'hara.beranda.presetPribadi.v1';

export const PRESET_GAYA_BERANDA = Object.freeze([
  {
    id: 'zen',
    nama: 'Zen Minimalis',
    ket: 'Wallpaper dominan, serif estetik, kaca bening & kartu inti',
    patch: {
      hero: { jam: 'tipis', font: 'serif', partikel: 'kunang' },
      latar: { nuansaWaktu: true },
      kartu: { gaya: 'bening', opasitas: 34 },
      widget: {
        urutan: ['spotlight', 'musik', 'agenda', 'alat', 'bento', 'lanjut'],
        tampil: { spotlight: true, musik: true, agenda: true, bento: false, lanjut: false, alat: true },
      },
    },
  },
  {
    id: 'produktif',
    nama: 'Produktif',
    ket: 'Spotlight, Agenda, Pomodoro Fokus & Progres di atas',
    patch: {
      hero: { jam: 'tipis', font: 'sans', partikel: 'mati' },
      kartu: { gaya: 'kaca', opasitas: 54 },
      widget: {
        urutan: ['spotlight', 'agenda', 'bento', 'musik', 'lanjut', 'alat'],
        tampil: { spotlight: true, musik: true, agenda: true, bento: true, lanjut: true, alat: true },
      },
    },
  },
  {
    id: 'kreatif',
    nama: 'Kreatif',
    ket: 'Tipografi mono, atmosfer hidup, sorot karya Piksel/Foto & Musik',
    patch: {
      hero: { jam: 'mono', font: 'mono', partikel: 'auto' },
      kartu: { gaya: 'kaca', opasitas: 46 },
      widget: {
        urutan: ['spotlight', 'lanjut', 'musik', 'bento', 'agenda', 'alat'],
        tampil: { spotlight: true, musik: true, agenda: true, bento: true, lanjut: true, alat: true },
      },
    },
  },
]);

export const TEMA_AWAL = Object.freeze({
  atas: {
    adaMedia: false,
    posX: 50,
    posY: 42,
    zoom: 100,
    gelap: 26,
    tinggi: 'normal', // 'ringkas' | 'normal' | 'tinggi'
    pixelArt: false,
  },
  latar: {
    mode: 'bawaan',     // 'bawaan' | 'serasi' | 'gradasi' | 'lanjut' | 'gambar'
    preset: 'malam',    // 'malam' | 'senja' | 'hutan' | 'plum' | 'samudra' | 'kustom'
    warna1: '#141923',
    warna2: '#080A0F',
    serasiHex: '#191418',
    adaMedia: false,
    posX: 50,
    posY: 50,
    zoom: 100,
    blur: 10,           // 0..24 px
    gelap: 58,          // 0..88 %
    pixelArt: false,
    pola: 'mati',       // 'mati' | 'pijar' | 'titik' | 'grain'
    nuansaWaktu: false, // tint atmosfer lembut mengikuti Pagi / Siang / Senja / Malam
    autoTemaWaktu: false, // Fase F: ganti tema kurasi otomatis sesuai Pagi / Siang / Senja / Malam
  },
  bawah: {
    tampil: true,
    adaMedia: false,
    gaya: 'kartu',     // 'kartu' | 'menyatu' | 'polaroid' | 'film'
    ukuran: 'sedang',  // 'kecil' | 'sedang' | 'besar'
    posX: 50,
    posY: 50,
    zoom: 100,
    gelap: 12,
    pixelArt: false,
    caption: '',
  },
  hero: {
    zonaKedua: '',
    formatJam: '24',
    detik: 'on',
    hurufJam: 'auto',
    bobotJam: 'auto',
    spasiJam: 'auto',
    posisiJam: 'auto',
    warnaJam: 'auto',
    efekJam: 'auto',
    tanggalHero: 'auto',
    layout: 'klasik',
    jam: 'mati',        // 'mati' | 'tipis' | 'mono' | 'analog' | 'flip'
    quoteKustom: '',    // mantra / kutipan kustom (kosong = quote acak bawaan)
    font: 'sans',       // 'sans' | 'serif' | 'mono' | 'santai'
    partikel: 'mati',   // 'mati' | 'auto' | 'kunang' | 'hujan' | 'sakura' | 'bintang'
    gerak: 'halus',     // 'halus' | 'hemat' (hemat matikan parallax/stagger/partikel & ringan GPU)
  },
  kartu: {
    corak: '',
    opasitas: 52,      // 18..82 % transparansi kartu kaca
    gaya: 'kaca',      // 'kaca' | 'bening' | 'garis'
    rim: true,         // kilau tepi kaca Liquid Glass Rim (tanpa backdrop berlapis)
    frostTerang: true, // Fase F: Mode Light Frost Glass elegan saat tema terang aktif
    spotlight: true,   // tampilkan bilah Spotlight & Tangkap Cepat di Beranda
    bento: true,       // tampilkan Grid Bento 2-Kolom (Fokus & Progres/Countdown)
    lanjut: true,      // tampilkan Strip Lanjutkan Terakhir & Studio Kreatif
  },
  widget: {
    jarak: 'nyaman',
    urutan: [...URUTAN_WIDGET_BAWAAN],
    tampil: Object.fromEntries(DAFTAR_WIDGET_BERANDA.map(w => [w.id, w.bawaan])),
  },
  aksen: {
    mode: 'bawaan',    // 'bawaan' | 'auto' | 'kustom'
    kunciWarna: [],
    warna: '#A9CFA6',
    autoWarna: '#A9CFA6',
  },
});

const klamp = (v, min, max, def) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : def;
};

const cekHex = (v, def = '#A9CFA6') => {
  const s = String(v || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : def;
};

export function normalisasiTemaBeranda(raw = {}) {
  const a = raw?.atas || {};
  const l = raw?.latar || {};
  const b = raw?.bawah || {};
  const h = raw?.hero || {};
  const c = raw?.kartu || {};
  const w = raw?.widget || {};
  const wt = w?.tampil || {};
  const k = raw?.aksen || {};
  const tinggiValid = ['ringkas', 'normal', 'tinggi'];
  const modeLatarValid = ['bawaan', 'serasi', 'gradasi', 'lanjut', 'gambar'];
  const presetLatarValid = ['malam', 'senja', 'hutan', 'plum', 'samudra', 'kustom'];
  const polaValid = ['mati', 'pijar', 'titik', 'grain'];
  const gayaValid = ['kartu', 'menyatu', 'polaroid', 'film'];
  const ukuranValid = ['kecil', 'sedang', 'besar'];
  const jamValid = ['mati', 'tipis', 'mono', 'analog', 'flip', 'digital'];
  const fontValid = ['sans', 'serif', 'mono', 'santai'];
  const partikelValid = ['mati', 'auto', 'kunang', 'hujan', 'sakura', 'bintang'];
  const gerakValid = ['halus', 'hemat', 'maksimal', 'auto'];
  const gayaKartuValid = ['kaca', 'bening', 'garis'];
  const modeAksenValid = ['bawaan', 'auto', 'kustom'];

  // Normalisasi urutan widget (unik, valid, & lengkap semua slot)
  const urutan = urutanValid(w.urutan, URUTAN_WIDGET_BAWAAN);

  // Sinkronisasi kompatibel mundur kartu.{spotlight,bento,lanjut} <-> widget.tampil
  const cekTampil = (id, legacyVal, def = true) => {
    if (typeof wt[id] === 'boolean') return wt[id];
    if (typeof legacyVal === 'boolean') return legacyVal;
    return def;
  };
  const lama = { spotlight: c.spotlight, bento: c.bento, lanjut: c.lanjut };
  const tampil = Object.fromEntries(DAFTAR_WIDGET_BERANDA.map(({ id, bawaan }) =>
    [id, cekTampil(id, lama[id], bawaan)]));
  // Pulihkan konfigurasi lama yang menyembunyikan seluruh slot.
  if (!Object.values(tampil).some(Boolean)) tampil.spotlight = true;
  const jarak = ['ringkas', 'lapang'].includes(w.jarak) ? w.jarak : 'nyaman';

  const sambung = sambunganValid(w.sambung, urutan, tampil);
  return {
    sahabat: gayaSahabat(raw?.sahabat),
    profilStudio: aturanStudio(raw?.profilStudio),
    atas: {
      adaMedia: !!a.adaMedia,
      posX: klamp(a.posX, 0, 100, TEMA_AWAL.atas.posX),
      posY: klamp(a.posY, 0, 100, TEMA_AWAL.atas.posY),
      zoom: klamp(a.zoom, 100, 180, TEMA_AWAL.atas.zoom),
      gelap: klamp(a.gelap, 0, 75, TEMA_AWAL.atas.gelap),
      tinggi: tinggiValid.includes(a.tinggi) ? a.tinggi : TEMA_AWAL.atas.tinggi,
      pixelArt: !!a.pixelArt,
    },
    latar: {
      mode: modeLatarValid.includes(l.mode) ? l.mode : TEMA_AWAL.latar.mode,
      preset: presetLatarValid.includes(l.preset) ? l.preset : TEMA_AWAL.latar.preset,
      warna1: cekHex(l.warna1, TEMA_AWAL.latar.warna1),
      warna2: cekHex(l.warna2, TEMA_AWAL.latar.warna2),
      serasiHex: cekHex(l.serasiHex, TEMA_AWAL.latar.serasiHex),
      adaMedia: !!l.adaMedia,
      posX: klamp(l.posX, 0, 100, TEMA_AWAL.latar.posX),
      posY: klamp(l.posY, 0, 100, TEMA_AWAL.latar.posY),
      zoom: klamp(l.zoom, 100, 180, TEMA_AWAL.latar.zoom),
      blur: klamp(l.blur, 0, 24, TEMA_AWAL.latar.blur),
      gelap: klamp(l.gelap, 0, 88, TEMA_AWAL.latar.gelap),
      pixelArt: !!l.pixelArt,
      pola: polaValid.includes(l.pola) ? l.pola : TEMA_AWAL.latar.pola,
      nuansaWaktu: !!l.nuansaWaktu,
      autoTemaWaktu: !!l.autoTemaWaktu,
    },
    bawah: {
      tampil: b.tampil !== false,
      adaMedia: !!b.adaMedia,
      gaya: gayaValid.includes(b.gaya) ? b.gaya : TEMA_AWAL.bawah.gaya,
      ukuran: ukuranValid.includes(b.ukuran) ? b.ukuran : TEMA_AWAL.bawah.ukuran,
      posX: klamp(b.posX, 0, 100, TEMA_AWAL.bawah.posX),
      posY: klamp(b.posY, 0, 100, TEMA_AWAL.bawah.posY),
      zoom: klamp(b.zoom, 100, 180, TEMA_AWAL.bawah.zoom),
      gelap: klamp(b.gelap, 0, 65, TEMA_AWAL.bawah.gelap),
      pixelArt: !!b.pixelArt,
      caption: String(b.caption || '').trim().slice(0, 48),
    },
    hero: {
      zonaKedua: zonaValidHero(h.zonaKedua),
      formatJam: ['24', '12'].includes(h.formatJam) ? h.formatJam : '24',
      detik: ['on', 'off'].includes(h.detik) ? h.detik : 'on',
      hurufJam: ['auto', 'sans', 'serif', 'mono'].includes(h.hurufJam) ? h.hurufJam : 'auto',
      bobotJam: ['auto', '300', '500', '700'].includes(h.bobotJam) ? h.bobotJam : 'auto',
      spasiJam: ['auto', 'rapat', 'lebar'].includes(h.spasiJam) ? h.spasiJam : 'auto',
      posisiJam: ['auto', 'kiri', 'tengah', 'kanan'].includes(h.posisiJam) ? h.posisiJam : 'auto',
      warnaJam: ['auto', 'putih', 'aksen', 'emas', 'es'].includes(h.warnaJam) ? h.warnaJam : 'auto',
      efekJam: ['auto', 'bayang', 'cahaya', 'kaca'].includes(h.efekJam) ? h.efekJam : 'auto',
      tanggalHero: ['auto', 'pendek', 'panjang', 'angka'].includes(h.tanggalHero) ? h.tanggalHero : 'auto',
      layout: gayaHero(h.layout),
      jam: jamValid.includes(h.jam) ? h.jam : TEMA_AWAL.hero.jam,
      quoteKustom: String(h.quoteKustom || '').trim().slice(0, 120),
      font: fontValid.includes(h.font) ? h.font : TEMA_AWAL.hero.font,
      partikel: partikelValid.includes(h.partikel) ? h.partikel : TEMA_AWAL.hero.partikel,
      gerak: gerakValid.includes(h.gerak) ? h.gerak : TEMA_AWAL.hero.gerak,
    },
    kartu: {
      corak: corakValid(c.corak),
      opasitas: klamp(c.opasitas, 18, 82, TEMA_AWAL.kartu.opasitas),
      gaya: gayaKartuValid.includes(c.gaya) ? c.gaya : TEMA_AWAL.kartu.gaya,
      rim: c.rim !== false,
      frostTerang: c.frostTerang !== false,
      spotlight: tampil.spotlight,
      bento: tampil.bento,
      lanjut: tampil.lanjut,
    },
    dock: dockValid(raw?.dock),
    gayaDock: gayaDockValid(raw?.gayaDock),
    widget: { urutan, tampil, jarak, sambung, cerdas:cerdasValid(w.cerdas, sambung), kunci:kunciValid(w.kunci, urutan), lebar: lebarValid(w.lebar) },
    aksen: {
      mode: modeAksenValid.includes(k.mode) ? k.mode : TEMA_AWAL.aksen.mode,
      kunciWarna: ['aksen','warna1','warna2'].filter(id => Array.isArray(k.kunciWarna) && k.kunciWarna.includes(id)),
      warna: cekHex(k.warna, TEMA_AWAL.aksen.warna),
      autoWarna: cekHex(k.autoWarna, TEMA_AWAL.aksen.autoWarna),
    },
  };
}

export function terapkanPresetBeranda(presetId) {
  const preset = PRESET_GAYA_BERANDA.find(p => p.id === presetId);
  if (!preset) return null;
  return ubahTemaBeranda(cur => ({
    ...cur,
    latar: { ...cur.latar, ...(preset.patch.latar || {}) },
    hero: { ...cur.hero, ...(preset.patch.hero || {}) },
    kartu: {
      ...cur.kartu,
      ...(preset.patch.kartu || {}),
      spotlight: preset.patch.widget.tampil.spotlight,
      bento: preset.patch.widget.tampil.bento,
      lanjut: preset.patch.widget.tampil.lanjut,
    },
    widget: {
      cerdas: cur.widget.cerdas,
      sambung: cur.widget.sambung,
      kunci: cur.widget.kunci,
      lebar: cur.widget.lebar,
      jarak: cur.widget.jarak,
      urutan: [...preset.patch.widget.urutan],
      tampil: { ...cur.widget.tampil, ...preset.patch.widget.tampil },
    },
  }));
}

// Terapkan warna yang terlihat, bukan nilai cadangan dari preset sebelumnya.
export function paduVisual(tema,patch) {
  const baru = {...tema};
  for (const [k,v] of Object.entries(patch)) baru[k] = {...tema[k],...v};
  if (patch.kartu && patch.hero && patch.aksen && !patch.kartu.corak) baru.kartu.corak = '';
  const kunci = tema.aksen.kunciWarna;
  if (patch.aksen && kunci.includes('aksen')) {
    baru.aksen.mode = tema.aksen.mode;
    baru.aksen.warna = tema.aksen.warna;
  }
  if (patch.latar && kunci.some(id => id !== 'aksen')) {
    const lama = pasanganGradasiLatar(tema), target = pasanganGradasiLatar(baru);
    Object.assign(baru.latar,{preset:'kustom',
      warna1:kunci.includes('warna1') ? lama.c1 : target.c1,
      warna2:kunci.includes('warna2') ? lama.c2 : target.c2});
    if (patch.latar.mode) baru.latar.mode = 'gradasi';
  }
  return baru;
}

export function terapkanTemaKurasi(temaId) {
  const item = TEMA_KURASI_BERANDA.find(x => x.id === temaId);
  if (!item) return null;
  return ubahTemaBeranda(cur => paduVisual(cur,item.patch));
}

/**
 * Fase F: Pilih id tema kurasi terbaik untuk jam lokal (0..23):
 * Pagi (05-10) -> matcha | Siang (11-15) -> nordic | Senja (16-18) -> autumn | Malam (19-04) -> obsidian
 */
export function pilihTemaKurasiWaktu(jam = new Date().getHours()) {
  const j = ((Number(jam) || 0) % 24 + 24) % 24;
  if (j >= 5 && j < 11) return 'matcha';
  if (j >= 11 && j < 16) return 'nordic';
  if (j >= 16 && j < 19) return 'autumn';
  return 'obsidian';
}

/** Terapkan Auto-Tema Waktu Hari bila latar.autoTemaWaktu aktif (tetap menjaga flag autoTemaWaktu). */
export function terapkanAutoTemaWaktu(jam = new Date().getHours()) {
  const cur = ambilTemaBeranda();
  if (!cur.latar?.autoTemaWaktu) return cur;
  const target = pilihTemaKurasiWaktu(jam);
  const item = TEMA_KURASI_BERANDA.find(x => x.id === target);
  if (!item) return cur;
  return ubahTemaBeranda(cur => paduVisual(cur,item.patch));
}

export function pindahUrutanWidget(dariId, keId) {
  if (!dariId || !keId || dariId === keId) return ambilTemaBeranda();
  return ubahTemaBeranda(cur => {
    cur.widget.urutan = pindahkan(cur.widget.urutan, dariId, keId, cur.widget.kunci);
    return cur;
  });
}

/* ── Preset Pribadi Pengguna (maks 8 preset di localStorage) ── */
export function ambilPresetPribadi() {
  try {
    const raw = JSON.parse(localStorage.getItem(KUNCI_PRESET_PRIBADI) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter(x => x && typeof x.id === 'string' && typeof x.nama === 'string' && x.data).slice(0, 8);
  } catch {
    return [];
  }
}

function tulisPresetPribadi(daftar) {
  try { localStorage.setItem(KUNCI_PRESET_PRIBADI, JSON.stringify(daftar.slice(0, 8))); return true; } catch { return false; }
}

export function simpanPresetPribadi(nama, draf = null, sertakanDock = true) {
  const bersih = String(nama || '').trim().slice(0, 28);
  if (!bersih) return null;
  const t = ambilTemaBeranda();
  const snap = draf ? { widget: {
    urutan:draf.hasil(), tampil:draf.tampil, lebar:draf.lebar, kunci:draf.kunci,
    sambung:draf.sambung, cerdas:draf.cerdas,
  } } : {
    latar: { mode: t.latar.mode, preset: t.latar.preset, warna1: t.latar.warna1, warna2: t.latar.warna2, pola: t.latar.pola, nuansaWaktu: t.latar.nuansaWaktu },
    bawah: { gaya: t.bawah.gaya, ukuran: t.bawah.ukuran },
    hero:  { ...t.hero },
    kartu: { ...t.kartu },
    widget: { cerdas:t.widget.cerdas, sambung:t.widget.sambung, kunci:t.widget.kunci, lebar: t.widget.lebar, jarak: t.widget.jarak, urutan: [...t.widget.urutan], tampil: { ...t.widget.tampil } },
    aksen: { ...t.aksen },
  };
  if (sertakanDock) snap.navigasi = navigasiProfil(draf?.navigasi ?? t);
  const daftar = ambilPresetPribadi();
  if (daftar.length >= 8 || (draf && !draf.aktif.length)) return null;
  let id = 'usr-' + Date.now().toString(36);
  while (daftar.some(item => item.id === id)) id += '-';
  const item = { id, nama: bersih, warna: warnaAksenAktif(t), data: snap };
  daftar.unshift(item);
  return tulisPresetPribadi(daftar) ? item : null;
}

export function terapkanPresetPribadi(id) {
  const item = ambilPresetPribadi().find(x => x.id === id);
  if (!item) return null;
  const d = item.data || {};
  return ubahTemaBeranda(cur => ({
    ...denganNavigasi(cur, d.navigasi),
    latar:  { ...cur.latar,  ...(d.latar  || {}) },
    bawah:  { ...cur.bawah,  ...(d.bawah  || {}) },
    hero:   { ...cur.hero,   ...(d.hero   || {}) },
    kartu:  { ...cur.kartu,  ...(d.kartu  || {}) },
    widget: d.widget ? { cerdas:d.widget.cerdas ?? {}, sambung:d.widget.sambung ?? {}, kunci:d.widget.kunci ?? cur.widget.kunci, lebar: d.widget.lebar ?? cur.widget.lebar, jarak: d.widget.jarak ?? cur.widget.jarak, urutan: [...(Array.isArray(d.widget.urutan) ? d.widget.urutan : cur.widget.urutan)], tampil: { ...cur.widget.tampil, ...(d.widget.tampil || {}) } } : cur.widget,
    aksen:  { ...cur.aksen,  ...(d.aksen  || {}) },
  }));
}

export function hapusPresetPribadi(id) {
  const daftar = ambilPresetPribadi();
  const baru = daftar.filter(x => x.id !== id);
  if (baru.length === daftar.length) return false;
  return tulisPresetPribadi(baru);
}

/* ── Ekspor & Impor Setup Tema Beranda (.hara-home.json) ── */
export const FORMAT_SETUP_TEMA = 'hara-beranda-tema';
export const VERSI_SETUP_TEMA = 1;

export function eksporSetupTemaBeranda({ nama = 'Setup Beranda Hara', sertakanPresetPribadi = true } = {}) {
  const t = ambilTemaBeranda();
  const temaBersih = normalisasiTemaBeranda({
    ...t,
    atas: { ...t.atas, adaMedia: false },
    latar: {
      ...t.latar,
      adaMedia: false,
      mode: t.latar.mode === 'gambar' ? 'gradasi' : t.latar.mode,
    },
    bawah: { ...t.bawah, adaMedia: false },
  });
  delete temaBersih.profilStudio;
  const namaBersih = String(nama || 'Setup Beranda Hara').trim().slice(0, 48) || 'Setup Beranda Hara';
  return {
    format: FORMAT_SETUP_TEMA,
    versi: VERSI_SETUP_TEMA,
    nama: namaBersih,
    dibuat: new Date().toISOString(),
    tema: temaBersih,
    presetPribadi: sertakanPresetPribadi ? ambilPresetPribadi() : [],
  };
}

// Satu titik balik lokal. Tidak memindahkan berkas media atau izin perangkat.
const KUNCI_PULIH = 'hara.beranda.pemulihan.v1';
export function titikPulih() {
  try {
    const p = JSON.parse(localStorage.getItem(KUNCI_PULIH));
    if (p?.versi!==1 || !Number.isFinite(p.waktu) || !Array.isArray(p.tema?.widget?.urutan)) return null;
    return {waktu:p.waktu,tema:normalisasiTemaBeranda(p.tema)};
  } catch { return null; }
}
function denganTitikPulih(baru) {
  const kini = ambilTemaBeranda();
  if (JSON.stringify(kini)===JSON.stringify(baru)) return kini;
  let lama;
  try {
    lama = localStorage.getItem(KUNCI_PULIH);
    localStorage.setItem(KUNCI_PULIH,JSON.stringify({versi:1,waktu:Date.now(),tema:kini}));
  } catch { return null; }
  const hasil = simpanTemaBeranda(baru);
  if (!hasil) {
    try {
      if (lama===null) localStorage.removeItem(KUNCI_PULIH);
      else localStorage.setItem(KUNCI_PULIH,lama);
    } catch { /* Tema aktif belum berubah. */ }
  }
  return hasil;
}
export function pulihkanTampilan() {
  const p = titikPulih();
  if (!p) return null;
  const kini = ambilTemaBeranda();
  for (const k of ['atas','latar','bawah']) p.tema[k].adaMedia = kini[k].adaMedia;
  if (!kini.latar.adaMedia && p.tema.latar.mode==='gambar') p.tema.latar.mode = 'gradasi';
  return denganTitikPulih(p.tema);
}
export function tampilanKlasik() {
  const tema = ambilTemaBeranda();
  const awal = normalisasiTemaBeranda();
  tema.hero = {...awal.hero,quoteKustom:tema.hero.quoteKustom};
  tema.profilStudio = awal.profilStudio;
  tema.latar.autoTemaWaktu = false;
  tema.sahabat = awal.sahabat;
  for (const id of awal.widget.urutan) awal.widget.tampil[id] &&= tema.widget.tampil[id];
  // Jangan menampilkan widget tersembunyi jika hanya widget opsional yang aktif.
  if (!Object.values(awal.widget.tampil).some(Boolean)) awal.widget.tampil = tema.widget.tampil;
  tema.widget = awal.widget;
  return denganTitikPulih(normalisasiTemaBeranda(tema));
}

export const BATAS_SETUP = 512 * 1024;
export function imporSetupTemaBeranda(sumber) {
  if (typeof sumber==='string' && sumber.length>BATAS_SETUP) return {ok:false,galat:'Setup tidak didukung atau terlalu besar.'};
  let obj = sumber;
  if (typeof sumber === 'string') {
    try { obj = JSON.parse(sumber); } catch {
      return { ok: false, galat: 'Berkas JSON tidak valid atau rusak.' };
    }
  }
  if (!obj || typeof obj !== 'object' || obj.format !== FORMAT_SETUP_TEMA || !obj.tema || typeof obj.tema !== 'object') {
    return { ok: false, galat: 'Format berkas bukan setup tema Beranda Hara (.hara-home.json).' };
  }

  if ((obj.versi!==undefined && obj.versi!==VERSI_SETUP_TEMA) || Array.isArray(obj.tema) ||
      !Object.keys(obj.tema).some(k=>Object.hasOwn(TEMA_AWAL,k))) {
    return {ok:false,galat:'Setup tidak didukung atau terlalu besar.'};
  }
  const temaBaru = normalisasiTemaBeranda(obj.tema);
  const cur = ambilTemaBeranda();
  const diterapkan = denganTitikPulih(normalisasiTemaBeranda({
    ...temaBaru,
    profilStudio:cur.profilStudio,
    // Impor tema tidak boleh mengaktifkan penghitung pribadi.
    gayaDock: { ...temaBaru.gayaDock, indikator:cur.gayaDock.indikator },
    // Pertahankan status media lokal agar wallpaper/GIF perangkat saat ini tidak rusak
    atas: { ...temaBaru.atas, adaMedia: !!cur.atas?.adaMedia },
    latar: {
      ...temaBaru.latar,
      adaMedia: !!cur.latar?.adaMedia,
      mode: (temaBaru.latar.mode === 'gambar' && !cur.latar?.adaMedia) ? 'gradasi' : temaBaru.latar.mode,
    },
    bawah: { ...temaBaru.bawah, adaMedia: !!cur.bawah?.adaMedia },
  }));

  if (!diterapkan) return { ok:false, galat:'Pengaturan gagal disimpan' };
  let jumlahPresetDiimpor = 0;
  if (Array.isArray(obj.presetPribadi) && obj.presetPribadi.length) {
    const ada = ambilPresetPribadi();
    const namaSudah = new Set(ada.map(p => p.nama.toLowerCase()));
    const gabung = [...ada];
    for (const p of obj.presetPribadi) {
      if (!p || typeof p.nama !== 'string' || !p.data || typeof p.data !== 'object') continue;
      const nm = p.nama.trim().slice(0, 28);
      if (!nm || namaSudah.has(nm.toLowerCase())) continue;
      if (gabung.length >= 8) break;
      namaSudah.add(nm.toLowerCase());
      gabung.push({
        id: 'imp-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        nama: nm,
        warna: cekHex(p.warna, '#A9CFA6'),
        data: p.data,
      });
      jumlahPresetDiimpor++;
    }
    if (jumlahPresetDiimpor > 0 && !tulisPresetPribadi(gabung)) jumlahPresetDiimpor = 0;
  }

  return {
    ok: true,
    nama: String(obj.nama || 'Setup Beranda Hara').trim().slice(0, 48),
    tema: diterapkan,
    jumlahPresetDiimpor,
  };
}

export function warnaAksenAktif(tema = ambilTemaBeranda()) {
  if (tema.aksen.mode === 'auto') return cekHex(tema.aksen.autoWarna, '#A9CFA6');
  if (tema.aksen.mode === 'kustom') return cekHex(tema.aksen.warna, '#A9CFA6');
  return '#A9CFA6';
}

export function hexKeRgbTriplet(hex) {
  const h = cekHex(hex, '#A9CFA6').slice(1);
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

export function pasanganGradasiLatar(tema = ambilTemaBeranda()) {
  const l = tema.latar;
  if (l.mode === 'serasi') {
    const c1 = cekHex(l.serasiHex, TEMA_AWAL.latar.serasiHex);
    return { c1, c2: gelapkanHex(c1, 0.48) };
  }
  if (l.preset === 'kustom') {
    return { c1: cekHex(l.warna1, '#141923'), c2: cekHex(l.warna2, '#080A0F') };
  }
  const p = PALET_LATAR_BERANDA.find(x => x.id === l.preset) || PALET_LATAR_BERANDA[0];
  return { c1: p.c1, c2: p.c2 };
}

export function gelapkanHex(hex, faktor = 0.5) {
  const h = cekHex(hex, '#141923').slice(1);
  const r = Math.round(parseInt(h.slice(0, 2), 16) * faktor);
  const g = Math.round(parseInt(h.slice(2, 4), 16) * faktor);
  const b = Math.round(parseInt(h.slice(4, 6), 16) * faktor);
  const toH = n => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`.toUpperCase();
}

/* ── Pengelolaan state & listener (in-memory + CustomEvent lintas modul/dynamic import) ── */
const pendengar = new Set();
const EVENT_TEMA = 'hara:beranda-tema';
let eventTerpasang = false;

function pastikanEventGlobal() {
  if (eventTerpasang || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  eventTerpasang = true;
  window.addEventListener(EVENT_TEMA, e => {
    const tema = e?.detail || ambilTemaBeranda();
    for (const fn of pendengar) {
      try { fn(tema); } catch {}
    }
  });
}

export function onTemaBerandaUbah(fn) {
  pastikanEventGlobal();
  pendengar.add(fn);
  return () => pendengar.delete(fn);
}

function kabari(tema) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    pastikanEventGlobal();
    window.dispatchEvent(new CustomEvent(EVENT_TEMA, { detail: tema }));
    return;
  }
  for (const fn of pendengar) {
    try { fn(tema); } catch {}
  }
}

export function ambilTemaBeranda() {
  try {
    const raw = JSON.parse(localStorage.getItem(KUNCI_TEMA) || 'null');
    return normalisasiTemaBeranda(raw || {});
  } catch {
    return normalisasiTemaBeranda({});
  }
}

/* Editor tetap terbuka jika penyimpanan ditolak atau penuh. */
export function simpanUrutan(urutan, lebar, tampil, kunci, sambung, cerdas, navigasi) {
  const tema = denganNavigasi(ambilTemaBeranda(), navigasi);
  if (tampil) {
    for (const id of URUTAN_WIDGET_BAWAAN) {
      if (typeof tampil[id] === 'boolean') tema.widget.tampil[id] = tampil[id];
    }
    for (const id of ['spotlight','bento','lanjut']) tema.kartu[id] = tema.widget.tampil[id];
  }
  if (!Object.values(tema.widget.tampil).some(Boolean)) return false;
  if (kunci) tema.widget.kunci = kunciValid(kunci, URUTAN_WIDGET_BAWAAN);
  if (lebar) tema.widget.lebar = lebarValid(lebar);
  tema.widget.urutan = urutanValid(urutan, URUTAN_WIDGET_BAWAAN);
  tema.widget.sambung = sambunganValid(sambung ?? tema.widget.sambung, tema.widget.urutan, tema.widget.tampil);
  tema.widget.cerdas = cerdasValid(cerdas ?? tema.widget.cerdas, tema.widget.sambung);
  try { localStorage.setItem(KUNCI_TEMA, JSON.stringify(tema)); }
  catch { return false; }
  kabari(tema);
  return true;
}

export function simpanTemaBeranda(tema) {
  const rapi = normalisasiTemaBeranda(tema);
  try { localStorage.setItem(KUNCI_TEMA, JSON.stringify(rapi)); } catch { return null; }
  kabari(rapi);
  return rapi;
}

export function ubahTemaBeranda(mutator) {
  const cur = ambilTemaBeranda();
  const next = typeof mutator === 'function' ? (mutator(cur) || cur) : { ...cur, ...mutator };
  return simpanTemaBeranda(next);
}

/* ── IndexedDB untuk Blob Gambar / GIF (fallback memori di non-IDB) ── */
let dbPromise = null;
const memBlob = new Map();
const cacheUrl = new Map(); // slot -> { url, versi }
let versiCounter = 1;

function bukaDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise(res => {
    try {
      const req = indexedDB.open(DB_NAMA, DB_VERSI);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_MEDIA)) {
          db.createObjectStore(STORE_MEDIA);
        }
      };
      req.onsuccess = () => res(req.result);
      req.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
  return dbPromise;
}

function validSlot(slot) {
  return slot === 'atas' || slot === 'latar' || slot === 'bawah' ? slot : 'atas';
}

function buangUrlSlot(slot) {
  const lama = cacheUrl.get(slot);
  if (lama?.url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    try { URL.revokeObjectURL(lama.url); } catch {}
  }
  cacheUrl.delete(slot);
}

export function lepaskanUrlMediaBeranda() {
  buangUrlSlot('atas');
  buangUrlSlot('latar');
  buangUrlSlot('bawah');
}

export async function simpanMediaBeranda(slot, blob) {
  const s = validSlot(slot);
  if (!blob) throw new Error('Media kosong');
  if (typeof blob.size === 'number' && blob.size > BATAS_UKURAN_MEDIA) {
    throw new Error('Ukuran berkas melebihi 25 MB');
  }
  const db = await bukaDb();
  if (db) {
    const berhasil = await new Promise(res => {
      try {
        const tx = db.transaction(STORE_MEDIA, 'readwrite');
        tx.objectStore(STORE_MEDIA).put(blob, s);
        tx.oncomplete = () => res(true);
        tx.onabort = tx.onerror = () => res(false);
      } catch { res(false); }
    });
    if (!berhasil) return false;
  } else if (typeof indexedDB !== 'undefined') return false;
  // Jangan menggeser media aktif sebelum transaksi benar-benar berhasil.
  buangUrlSlot(s);
  memBlob.set(s, blob);
  return true;
}

export async function ambilMediaBeranda(slot) {
  const s = validSlot(slot);
  if (memBlob.has(s)) return memBlob.get(s);
  const db = await bukaDb();
  if (!db) return null;
  return new Promise(res => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readonly');
      const req = tx.objectStore(STORE_MEDIA).get(s);
      req.onsuccess = () => {
        const b = req.result || null;
        if (b) memBlob.set(s, b);
        res(b);
      };
      req.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
}

export async function hapusMediaBeranda(slot) {
  const s = validSlot(slot);
  buangUrlSlot(s);
  memBlob.delete(s);
  const db = await bukaDb();
  if (!db) return true;
  return new Promise(res => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      tx.objectStore(STORE_MEDIA).delete(s);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    } catch {
      res(false);
    }
  });
}

export async function muatUrlMediaBeranda(slot) {
  const s = validSlot(slot);
  const ada = cacheUrl.get(s);
  if (ada?.url) return ada.url;
  const blob = await ambilMediaBeranda(s);
  if (!blob) return '';
  if (cacheUrl.has(s)) return cacheUrl.get(s).url;
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const url = URL.createObjectURL(blob);
    cacheUrl.set(s, { url, versi: ++versiCounter });
    return url;
  }
  return '';
}

/* ── Ekstraksi warna aksen & warna gelap serasi dari gambar/GIF ── */
function rgbKeHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return [h, s, l];
}

function hslKeHex(h, s, l) {
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  let r, g, b;
  if (s === 0) { r = g = b = l; }
  else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  const toHex = x => Math.round(Math.min(255, Math.max(0, x * 255))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function ekstrakWarnaAksenDariRgba(rgba) {
  if (!rgba || rgba.length < 4) return '#A9CFA6';
  const bobot = new Float64Array(12);
  const sumR = new Float64Array(12);
  const sumG = new Float64Array(12);
  const sumB = new Float64Array(12);
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const [h, s, l] = rgbKeHsl(r, g, b);
    if (l < 0.08 || l > 0.94 || s < 0.12) continue;
    const bin = Math.min(11, Math.floor(h * 12));
    const w = s * (1 - Math.abs(l - 0.52));
    bobot[bin] += w;
    sumR[bin] += r * w;
    sumG[bin] += g * w;
    sumB[bin] += b * w;
  }
  let best = -1, bestW = 0;
  for (let i = 0; i < 12; i++) {
    if (bobot[i] > bestW) { bestW = bobot[i]; best = i; }
  }
  if (best < 0 || bestW <= 0) return '#A9CFA6';
  const [h, s] = rgbKeHsl(sumR[best] / bestW, sumG[best] / bestW, sumB[best] / bestW);
  return hslKeHex(h, Math.max(0.32, Math.min(0.62, s)), 0.74);
}

/* Ambil warna latar gelap mewah yang senada dengan bagian bawah gambar atas
   supaya transisi dari ujung bawah gambar atas ke background dasar menyambung halus. */
export function ekstrakWarnaLatarDariRgba(rgba) {
  if (!rgba || rgba.length < 4) return TEMA_AWAL.latar.serasiHex;
  const start = Math.floor((rgba.length / 4) * 0.6) * 4;
  let sr = 0, sg = 0, sb = 0, n = 0;
  for (let i = start; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    sr += rgba[i]; sg += rgba[i + 1]; sb += rgba[i + 2]; n++;
  }
  if (!n) return TEMA_AWAL.latar.serasiHex;
  const [h, s] = rgbKeHsl(sr / n, sg / n, sb / n);
  return hslKeHex(h, Math.max(0.14, Math.min(0.40, s * 0.85)), 0.11);
}

export async function ekstrakPaletDariBlob(blob) {
  const def = { aksen: '#A9CFA6', latar: TEMA_AWAL.latar.serasiHex };
  if (!blob || typeof document === 'undefined' || typeof Image === 'undefined' || typeof URL?.createObjectURL !== 'function') {
    return def;
  }
  return new Promise(res => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const cv = document.createElement('canvas');
        cv.width = 24;
        cv.height = 24;
        const ctx = cv.getContext('2d');
        if (!ctx) { URL.revokeObjectURL(url); res(def); return; }
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(0, 0, 24, 24).data;
        URL.revokeObjectURL(url);
        res({
          aksen: ekstrakWarnaAksenDariRgba(data),
          latar: ekstrakWarnaLatarDariRgba(data),
        });
      } catch {
        URL.revokeObjectURL(url);
        res(def);
      }
    };
    img.onerror = () => { URL.revokeObjectURL(url); res(def); };
    img.src = url;
  });
}

export async function ekstrakWarnaAksenDariBlob(blob) {
  const p = await ekstrakPaletDariBlob(blob);
  return p.aksen;
}

/* ── API universal: pasang gambar/GIF dari Sheet Atur, Studio Piksel, atau Studio Foto ── */
export async function pasangMediaKeBeranda(slot, blob, opsi = {}) {
  const s = validSlot(slot);
  if (!await simpanMediaBeranda(s, blob)) throw new Error('Media gagal disimpan');
  let palet = null;
  if (s === 'atas') {
    palet = await ekstrakPaletDariBlob(blob);
  }
  return ubahTemaBeranda(t => {
    if (s === 'atas') {
      t.atas.adaMedia = true;
      t.atas.posX = 50;
      t.atas.posY = 50;
      t.atas.zoom = 100;
      if (typeof opsi.pixelArt === 'boolean') t.atas.pixelArt = opsi.pixelArt;
      if (palet) {
        t.aksen.autoWarna = palet.aksen;
        t.latar.serasiHex = palet.latar;
        if (opsi.otomatisAksen) t.aksen.mode = 'auto';
      }
    } else if (s === 'latar') {
      t.latar.mode = 'gambar';
      t.latar.adaMedia = true;
      t.latar.posX = 50;
      t.latar.posY = 50;
      t.latar.zoom = 100;
      if (typeof opsi.pixelArt === 'boolean') t.latar.pixelArt = opsi.pixelArt;
    } else {
      t.bawah.tampil = true;
      t.bawah.adaMedia = true;
      t.bawah.posX = 50;
      t.bawah.posY = 50;
      t.bawah.zoom = 100;
      if (typeof opsi.pixelArt === 'boolean') t.bawah.pixelArt = opsi.pixelArt;
    }
    return t;
  });
}

export async function resetSlotBeranda(slot) {
  const s = validSlot(slot);
  await hapusMediaBeranda(s);
  return ubahTemaBeranda(t => {
    if (s === 'atas') {
      t.atas = { ...TEMA_AWAL.atas };
      t.aksen.autoWarna = '#A9CFA6';
      t.latar.serasiHex = TEMA_AWAL.latar.serasiHex;
    } else if (s === 'latar') {
      t.latar = { ...TEMA_AWAL.latar };
    } else {
      t.bawah = { ...TEMA_AWAL.bawah, tampil: t.bawah.tampil, gaya: t.bawah.gaya, ukuran: t.bawah.ukuran };
    }
    return t;
  });
}

// Katalog dan perubahan blob playlist harus berhasil dalam transaksi yang sama.
export async function mediaPlaylist(kunci, perubahan) {
  const db = await bukaDb();
  if (!db) throw new Error('IndexedDB');
  return new Promise((resolve,reject) => {
    const tx = db.transaction(STORE_MEDIA,perubahan ? 'readwrite' : 'readonly');
    const media = tx.objectStore(STORE_MEDIA);
    const req = media.get('playlist:'+kunci);
    tx.onabort = () => reject(tx.error || new Error('Playlist'));
    tx.oncomplete = () => resolve(req.result);
    if (perubahan) req.onsuccess = () => {
      try {
        const {katalog,berkas} = perubahan;
        if ((req.result?.versi || 0) !== katalog.versi-1) return tx.abort();
        for (const [id,blob] of berkas) {
          if (blob) media.put(blob,'playlist:'+id);
          else media.delete('playlist:'+id);
        }
        media.put(katalog,'playlist:'+kunci);
      } catch { tx.abort(); }
    };
  });
}
