import { kartuBukti } from './bukti.js?v=20261216024527';
/* Layar Utama Asisten Karakter Hara (Fase 1–3 — Desain Visual Editorial Glass):
   - Chat multi-sesi dengan riwayat & pencarian sesi + ringkasan otomatis Memori Episodik.
   - Living Context adaptif + Welcome Hero modern + saran cepat kontekstual.
   - Kartu aksi interaktif & konfirmasi destruktif 1-ketuk.
   - Correct & Teach langsung di balasan AI (👍 / Ajari → Exemplar Bank).
   - Progressive disclosure: Character Studio Pro (Fase 2) & Lab Latihan/Memori (Fase 3)
     tersedia secara opsional tanpa memenuhi layar chat utama. */

import { kartuBeda, sinkronPilihan } from './diff-catatan.js?v=20261216024527';
import { lihatDraf, pilihBlok, pilihTujuanEdit } from './edit-presisi.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { bukaSumberCatatan } from './sumber-catatan.js?v=20261216024527';
import { openNote } from '../notes/model.js?v=20261216024527';
import * as A from '../musik/aksi.js?v=20261216024527';
import {
  pintasanSesi, aturPintasanSesi, sesiAktif, sesiById, daftarSesi, buatSesiBaru, pilihSesi, pilihSesiUntukKarakter, hapusSesi,
  pastikanSesiGrup,
  tambahPesan, perbaruiPesan, cariRiwayatSesi,
  tambahVarianPesan, pilihVarianPesan, lanjutkanIsiPesan,
  editPesanDanPotongSetelah, hapusPesan, ubahPengaturanSesi,
  ambilPrefAsisten, ubahPrefAsisten,
} from './simpan.js?v=20261216024527';
import { resetJiwaSesi } from './maou-jiwa.js?v=20261216024527';
import {
  karakterAktif, karakterById, daftarKarakter, pilihKarakter, simpanKarakter,
  adalahKarakterKhusus,
} from './karakter.js?v=20261216024527';
import {
  pembicaraAktifSekarang, catatInteraksiFamiliarity, saringPanggilanUser, ambilFamiliarity,
} from './owner-bond.js?v=20261216024527';
import { chipRecall, kartuArcHubungan } from './soul-ui.js?v=20261216024527';
import { bukaArena } from './arena-layar.js?v=20261216024527';
import { htmlAvatarKarakter, hidrasiAvatarMediaDom } from './karakter-layar.js?v=20261216024527';
import {
  PRESET_BG_CHAT, ambilSetelanBgChat, simpanSetelanBgChat,
  simpanMediaBgChat, ambilUrlBgTerCache, muatUrlBgChat, hapusMediaBgChat,
  simpanAvatarMediaKarakter, hapusAvatarMediaKarakter,
} from './media-chat.js?v=20261216024527';
import { kumpulkanLivingContext, teksCatatan } from './rag-lokal.js?v=20261216024527';
import {
  buatSapaanKonteks, saranCepatKontekstual,
} from './otak-instan.js?v=20261216024527';
import { prosesPesanHybrid, hentikanGenerasiAktif } from './router-otak.js?v=20261216024527';
import { statusMesinLlm, ambilSetelanLlm, bersihkanKvCacheLokal } from './mesin-llm.js?v=20261216024527';
import { aktifBlok, batalKonfirmasiCatatan, pulihPresisi, dapatPulihPresisi, jalankanTool, adaUndoAgen, batalkanAksiAgenTerakhir } from './tools.js?v=20261216024527';
import { daftarRutinitas } from './rutinitas.js?v=20261216024527';
import { tambahExemplar, daftarExemplar, daftarLorebook } from './latihan.js?v=20261216024527';
import {
  simpanRingkasanSesi, daftarProfilUser, daftarEpisodik, KATEGORI_MEMORI,
  ekstrakKandidatMemoriDariSesi, terapkanKandidatMemori,
} from './memori.js?v=20261216024527';
import { muatSemuaMemoriDalam, migrasiDariMemoriLokal } from './memori-idb.js?v=20261216024527';
import { ambilSetelanWeb, simpanSetelanWeb } from './cari-web.js?v=20261216024527';
import { tentukanEkspresiKarakter, htmlBadgeEkspresi } from './ekspresi.js?v=20261216024527';
import {
  ambilSetelanSuara, simpanSetelanSuara, bacakanTeks, hentikanBicara,
  idPesanDibaca, mulaiDikteSuara, hentikanDikteSuara, sedangDikteSuara,
} from './suara.js?v=20261216024527';
import { bukaModeSuaraCompanion } from './suara-mode.js?v=20261216024527';
import { ekstrakTeksGambarOffline, susunPromptDariOcr } from './gambar-ocr.js?v=20261216024527';
import {
  ambilStateMultiKarakter, simpanStateMultiKarakter, eksekusiBalasanMultiKarakter,
  susunKonteksGrup, idGrupUntukPeserta, MODE_GRUP_MULTI,
  MIN_PESERTA_MULTI, MAKS_PESERTA_MULTI,
} from './multi-karakter.js?v=20261216024527';
import { renderMarkdownAsisten } from './markdown.js?v=20261216024527';
import {
  buatPengontrolReveal, apakahKurangiAnimasiGerak, normalisasiModeAnimasi,
  pecahGrafemSederhana,
} from './animasi-teks.js?v=20261216024527';
import { deteksiSinyalKrisis } from './pendamping-adaptif.js?v=20261216024527';
import { stripBarisEkspresi } from './persona-runtime.js?v=20261216024527';
import {
  simpanBalasanKeCatatan, saranJudulDariBalasan, daftarCatatanTujuan,
} from './simpan-catatan.js?v=20261216024527';

/* Kumpulan ikon SVG vektor tajam (1.8px stroke) untuk tampilan chat flagship */
const ICO = Object.freeze({
  baru:    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
  riwayat: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
  menu:    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/><circle cx="5" cy="12" r="1.5"/></svg>',
  studio:  '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/></svg>',
  lab:     '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v6.5L5.2 18a2 2 0 0 0 1.7 3h10.2a2 2 0 0 0 1.7-3L14 9.5V3"/><path d="M8.5 14h7"/></svg>',
  mesin:   '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>',
  kirim:   '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>',
  stop:    '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>',
  salin:   '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  suka:    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v12"/><path d="M15 5.88L14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88z"/></svg>',
  ajari:   '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
  hapus:   '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
  tutup:   '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  panah:   '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
  kilau:   '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.4L18.2 9.2l-4.4 1.8L12 15.4l-1.8-4.4L5.8 9.2l4.4-1.8L12 3z"/></svg>',
  web:     '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  mic:     '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 19v3"/></svg>',
  suara:   '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/></svg>',
  tautan:  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
  ulang:   '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
  lanjut:  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>',
  catatan: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>',
  suaraMode: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v1M8 9v7M12 5v14M16 9v7M20 12v1"/></svg>',
  grup:    '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  gambar:  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.5"/><path d="M21 15l-4.5-4.5L9 18"/></svg>',
  slash:   '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 20L17 4"/></svg>',
  musik:   '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  rutin:   '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  arena:   '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="10" height="14" rx="2" transform="rotate(-8 8 13)"/><rect x="11" y="4" width="10" height="14" rx="2" transform="rotate(8 16 11)"/></svg>',
  fokus:   '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/></svg>',
  desain:  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-4.96-4.49-9-10-9z"/></svg>',
  undo:    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>',
  lainnya: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/></svg>',
});

/* Slash Command Palette (`/`) — akses instan ke seluruh kemampuan AI Hara v2 */
export const SLASH_COMMANDS = Object.freeze([
  { cmd: '/pagi',      kat: 'rutin',   label: 'Ritual Pagi',         desc: 'Ringkas hari + Auto Time-Blocking Top 3 Fokus',   tool: 'rutinitas_kelola', args: { aksi: 'jalankan', nama: 'ritual_pagi' } },
  { cmd: '/belajar',   kat: 'fokus',   label: 'Mode Belajar',        desc: 'Deep Work 45 menit + efek audio Lo-Fi Hangat',    tool: 'rutinitas_kelola', args: { aksi: 'jalankan', nama: 'mode_belajar' } },
  { cmd: '/tutup',     kat: 'rutin',   label: 'Tutup Hari',          desc: 'Triage Inbox Cerdas + Sleep Timer 25 menit',      tool: 'rutinitas_kelola', args: { aksi: 'jalankan', nama: 'tutup_hari' } },
  { cmd: '/slowed',    kat: 'musik',   label: 'Slowed + Reverb',     desc: 'Tempo 85%, nada -2 semitone, Reverb luas',        tool: 'musik_atur_efek',  args: { resep: 'slowed_reverb' } },
  { cmd: '/nightcore', kat: 'musik',   label: 'Nightcore',           desc: 'Tempo 125%, nada +3 semitone, Stereo 135%',       tool: 'musik_atur_efek',  args: { resep: 'nightcore' } },
  { cmd: '/8d',        kat: 'musik',   label: '8D / Ruang 3D',       desc: 'Spatial Audio berputar 3D + Stereo lebar',        tool: 'musik_atur_efek',  args: { resep: '8d' } },
  { cmd: '/resetdsp',  kat: 'musik',   label: 'Reset Audio DSP',     desc: 'Kembalikan tempo 100%, nada 0, & matikan efek',   tool: 'musik_atur_efek',  args: { resep: 'reset' } },
  { cmd: '/rapikan',   kat: 'catatan', label: 'Rapikan Catatan',     desc: 'Baca struktur blok & rapikan to-do (Media Guard)', prompt: 'Baca struktur blok catatan aktifku lalu rapikan to-do tanpa menghapus gambar atau tabel.' },
  { cmd: '/timeblock', kat: 'fokus',   label: 'Auto Time-Blocking',  desc: 'Jadwalkan blok kerja otomatis di slot kosong',    tool: 'kalender_time_block', args: { durasiMenit: 60, maksBlok: 3 } },
  { cmd: '/standby',   kat: 'desain',  label: 'Buka Mode StandBy',   desc: 'Tampilkan jam meja fokus layar penuh',            tool: 'beranda_desain_atur', args: { bukaStandby: true } },
  { cmd: '/fitur',     kat: 'sistem',  label: 'Peta Fitur Hara',     desc: 'Lihat daftar lengkap kemampuan nyata AI Hara',    tool: 'hara_bantuan_fitur', args: { topik: 'semua' } },
]);

let drawerTerbuka = false;
let setelanTerbuka = false;
let pemilihKarTerbuka = false;
let multiModalTerbuka = false;
let multiSedangBicara = null; /* { id, nama, ronde, menanggapiNama } */
let multiStopDiminta = false;
let slashTerbuka = false;
let slashFilter = '';
let lampiranOcrAktif = null; /* { namaBerkas, teks, jumlahKata, pratinjauUrl, sedangBaca } */
let anModalTerbuka = false;

function kompartemenAktif(karakter = karakterAktif()) {
  return karakter?.ownerBond?.aktif ? pembicaraAktifSekarang(karakter) : 'ordinary';
}

function sesiAktifKomp(karakter = karakterAktif(), stMulti = null) {
  const st = stMulti || ambilStateMultiKarakter(daftarKarakter());
  if (st.aktif && st.sesiId) {
    const grup = sesiById(st.sesiId);
    if (grup?.grup) return grup;
  }
  return sesiAktif({ karakterId: '', kompartemen: kompartemenAktif(karakter) });
}

function karakterUntukKompartemenGrup(stMulti) {
  const aktif = karakterAktif();
  if (stMulti?.peserta?.includes(aktif.id)) return aktif;
  return karakterById(stMulti?.peserta?.[0]) || aktif;
}

function pastikanSesiGrupAktif(stMulti, { baru = false } = {}) {
  if (!stMulti?.aktif || !stMulti.peserta?.length) return null;
  const semua = daftarKarakter();
  const pesertaKar = stMulti.peserta.map(id => semua.find(k => k.id === id)).filter(Boolean);
  if (pesertaKar.length < MIN_PESERTA_MULTI) return null;
  const karKomp = karakterUntukKompartemenGrup(stMulti);
  const komp = kompartemenAktif(karKomp);
  const nama = pesertaKar.map(k => k.nama).join(' · ');
  const sesi = pastikanSesiGrup({
    grupId: idGrupUntukPeserta(stMulti.peserta, komp),
    nama,
    peserta: stMulti.peserta,
    karakterId: stMulti.peserta[0],
    kompartemen: komp,
    mode: stMulti.mode,
    sesiId: stMulti.sesiId,
    baru,
  });
  if (sesi.id !== stMulti.sesiId) simpanStateMultiKarakter({ sesiId: sesi.id }, semua);
  return sesi;
}

function panggilanUserAmanUi(karakter, pref) {
  const mentah = karakter?.panggilanUser || pref?.panggilanUser || '';
  if (!karakter?.ownerBond?.aktif) return mentah;
  return saringPanggilanUser(mentah, {
    pembicara: kompartemenAktif(karakter),
    ownerNama: karakter.ownerBond.ownerNama,
  });
}
let autoMemKandidat = null; /* { fakta: [...], episodik: {...} | null } */
let simpanCatatanMsgId = '';
let ajariMsgId = '';
let editMsgId = '';
let filterSesiKar = 'aktif'; /* 'aktif' | 'semua' */
let cariSesiQ = '';
let sedangProses = false;
let drafStream = null; /* { teks, pemikiran, sedangBerpikir, fase } */
let rafStreamId = 0;
let revealStreamCtrl = null;
let revealFinalCtrl = null;
let pendingRevealMsg = null; /* { id, teks, sudahTampil } */
let userEnterMsgId = '';
let autoScrollLengket = true;
let kunciAvatarHeaderTerakhir = '';
let paksaWebAktif = false;
let catatanKonteksAktif = null; /* { id, judul, isi } dari tombol "Tanya [Karakter]" di Editor Catatan */

/* 19K.19 — Snapshot konteks tidak boleh bertahan setelah catatan dikunci:
   bersihkan variabel dan pil miliknya segera (router tetap menjadi penegak
   terakhir untuk pemanggil mana pun). */
if (typeof document !== 'undefined') {
  document.addEventListener('hara-kunci-catatan', () => {
    if (!catatanKonteksAktif) return;
    catatanKonteksAktif = null;
    document.querySelector('[data-as="lepas-catatan-konteks"]')?.closest('.as-ctx-pill')?.remove();
  });
}
let timerPesanLuar;
let pesanTertundaDariLuar = ''; /* pesan dari widget Sahabat Hara di Beranda */

export function bukaAsistenDenganCatatan(note) {
  hentikanSemuaReveal({ selesaikan: true });
  autoScrollLengket = true;
  if (note && note.id) {
    catatanKonteksAktif = {
      id: note.id,
      judul: String(note.title || tr('Tanpa judul')).slice(0, 80),
      isi: teksCatatan(note).slice(0, 2400),
    };
  } else {
    catatanKonteksAktif = null;
  }
  go('asisten');
}

export function bukaAsistenDenganPesan(teks = '', { karakterId = '' } = {}) {
  hentikanSemuaReveal({ selesaikan: true });
  autoScrollLengket = true;
  const bersih = String(teks || '').trim();
  if (karakterId && karakterId !== karakterAktif().id) {
    const baru = pilihKarakter(karakterId);
    pilihSesiUntukKarakter(baru.id, { kompartemen: kompartemenAktif(baru) });
    resetJiwaSesi();
    bersihkanKvCacheLokal();
  }
  pesanTertundaDariLuar = bersih;
  go('asisten');
}

export function tutupOverlayAsisten() {
  if (simpanCatatanMsgId) {
    simpanCatatanMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (autoMemKandidat) {
    autoMemKandidat = null;
    segarLayarAsisten();
    return true;
  }
  if (anModalTerbuka) {
    anModalTerbuka = false;
    segarLayarAsisten();
    return true;
  }
  if (ajariMsgId) {
    ajariMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (pemilihKarTerbuka) {
    pemilihKarTerbuka = false;
    segarLayarAsisten();
    return true;
  }
  if (setelanTerbuka) {
    setelanTerbuka = false;
    segarLayarAsisten();
    return true;
  }
  if (drawerTerbuka) {
    drawerTerbuka = false;
    segarLayarAsisten();
    return true;
  }
  return false;
}

/* Render Markdown kaya + blok kode + gaya dialog vs narasi (100% anti-XSS, Fase 6.7). */
export function renderTeksAman(teks, { gayaRoleplay = true } = {}) {
  return renderMarkdownAsisten(teks, { gayaRoleplay });
}

function formatJamPesan(ts) {
  try {
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

function labelSumber(s) {
  if (s === 'aksi') return tr('Aksi Hara');
  if (s === 'rag') return tr('Vault Lokal');
  if (s === 'konteks') return tr('Konteks Hidup');
  if (s === 'persona') return tr('Suara Karakter');
  if (s === 'memori') return tr('Memori');
  if (s === 'lorebook') return tr('Lorebook');
  if (s === 'kurikulum') return tr('Kurikulum');
  if (s === 'playbook') return tr('Playbook');
  if (s === 'latihan') return tr('Terlatih');
  if (s === 'llm') return tr('LLM Lokal');
  if (s === 'web') return tr('Pencarian Web');
  return tr('Otak Instan');
}

function cariPertanyaanSebelum(sesi, msgId) {
  const idx = sesi.pesan.findIndex(m => m.id === msgId);
  if (idx <= 0) return '';
  for (let i = idx - 1; i >= 0; i--) {
    if (sesi.pesan[i].peran === 'user') return sesi.pesan[i].teks;
  }
  return '';
}

function htmlKonfirmasi(msg) {
  const k = msg.konfirmasi;
  if (!k) return '';
  if (k.status === 'gagal') {
    return `<div class="as-konf as-konf-cancel"><span>✕ ${esc(tr('Aksi gagal'))}</span></div>`;
  }
  if (k.status === 'disetujui') {
    return `<div class="as-konf as-konf-done"><span>✓ ${esc(tr('Disetujui dan dijalankan'))}</span></div>`;
  }
  if (k.status === 'dibatalkan') {
    return `<div class="as-konf as-konf-cancel"><span>✕ ${esc(tr('Dibatalkan'))}</span></div>`;
  }
  const presisi=k.tool==='catatan_presisi';
  const draf=presisi && lihatDraf(k.args?.token);
  if ((presisi && !draf) || (k.tool==='catatan_edit_blok' && !aktifBlok(k.args?.token))) return `<div class="as-konf as-konf-cancel">${esc(tr('Pratinjau tidak aktif. Buat ulang permintaannya.'))}</div>`;
  return `<div class="as-konf" data-catatan="${(presisi && !draf.hapus) || k.tool==='catatan_buat_terstruktur'}" data-konf-msg="${esc(msg.id)}">
    ${kartuBeda(draf)}
    ${k.tool==='catatan_edit_blok'?`<strong>${esc(k.ringkasan)}</strong>`:''}
    <div class="as-konf-judul" role="status">${esc(tr('Konfirmasi Aksi'))}</div>
    <div class="as-konf-btns">
      <button type="button" class="as-btn-ok" ${draf?.pilih && draf.lewati.size===draf.beda.length?'disabled':''} data-as="konf-ya" data-msg="${esc(msg.id)}">${esc(tr(draf?.hapus?'Hapus duplikat':presisi?'Terapkan perubahan':'Ya, lanjutkan'))}</button>
      <button type="button" class="as-btn-batal" data-as="konf-batal" data-msg="${esc(msg.id)}">${esc(tr('Batal'))}</button>
    </div>
  </div>`;
}

function htmlAksi(aksi = []) {
  aksi=aksi.filter(a=>a.jenis!=='undo-presisi'||dapatPulihPresisi(a.target));
  if (!aksi.length) return '';
  return `<div class="as-aksi-bar">${aksi.map((a, idx) =>
    `<button type="button" class="as-aksi-chip" data-as="aksi-kartu" data-jenis="${esc(a.jenis)}" data-target="${esc(a.target)}" data-sub="${esc(a.sub||'')}" data-idx="${idx}">${esc(a.label)}</button>`
  ).join('')}</div>`;
}

function htmlSumberWeb(sumberWeb = []) {
  if (!Array.isArray(sumberWeb) || !sumberWeb.length) return '';
  return `<div class="as-web-sources" aria-label="${esc(tr('Sumber Web'))}">
    <div class="as-web-sources-lbl">${ICO.web}<span>${esc(tr('Sumber Web'))}</span></div>
    <div class="as-web-sources-list">
      ${sumberWeb.slice(0, 6).map((s, idx) => `<a class="as-web-card" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">
        <span class="as-web-num">${idx + 1}</span>
        <span class="as-web-info">
          <strong>${esc(s.judul || s.domain || s.url)}</strong>
          <small>${esc(s.domain || '')}</small>
        </span>
        <span class="as-web-ext" aria-hidden="true">${ICO.tautan}</span>
      </a>`).join('')}
    </div>
  </div>`;
}

function htmlPesan(msg, karakter, { isTerakhirAi = false, ekspresi = null } = {}) {
  const isUser = msg.peran === 'user';
  const sedangEdit = isUser && editMsgId === msg.id;
  const karPesan = (!isUser && msg.karakterId && karakterById(msg.karakterId)) || karakter;
  const avatar = isUser ? '' : htmlAvatarKarakter(karPesan, 'as-av-mini', isTerakhirAi ? ekspresi : null);
  const labelSpk = !isUser && msg.karakterNama
    ? `<div class="as-multi-spk" style="color:${esc(karPesan.aksen || '#9ec5ff')}">${esc(msg.karakterNama)}${msg.menanggapiNama ? `<span class="as-multi-reply">${esc(tr('menanggapi {nama}', { nama: msg.menanggapiNama }))}</span>` : ''}</div>`
    : '';
  const badge = !isUser && msg.sumber
    ? `<span class="as-badge-src">${esc(labelSumber(msg.sumber))}${msg.tokensPerSec ? ` · ${msg.tokensPerSec} tok/s` : ''}</span>`
    : '';
  const sudahSuka = msg.umpanBalik === 'bagus';
  const sudahAjari = msg.umpanBalik === 'diajarkan';
  const sedangDibaca = !isUser && idPesanDibaca() === msg.id;
  const jmlVar = !isUser && Array.isArray(msg.varians) ? msg.varians.length : 0;
  const idxVar = jmlVar > 1 ? Math.max(0, Math.min(jmlVar - 1, Number(msg.varianAktif) || 0)) : 0;
  const swipeHtml = jmlVar > 1
    ? `<div class="as-swipe" role="group" aria-label="${esc(tr('Varian jawaban'))}">
        <button type="button" class="as-swipe-btn" data-as="swipe-prev" data-msg="${esc(msg.id)}" aria-label="${esc(tr('Varian sebelumnya'))}">‹</button>
        <span class="as-swipe-num">${idxVar + 1}/${jmlVar}</span>
        <button type="button" class="as-swipe-btn" data-as="swipe-next" data-msg="${esc(msg.id)}" aria-label="${esc(tr('Varian berikutnya'))}">›</button>
      </div>`
    : '';
  const blokPikir = !isUser && msg.pemikiran
    ? `<details class="as-think-box"><summary>${esc(tr('Proses Berpikir'))}</summary><div class="as-think-isi">${renderTeksAman(msg.pemikiran)}</div></details>`
    : '';
  /* 20.4 — Pelaporan jejak agen: status tiap langkah (termasuk verifikasi
     baca-ulang 20.2) tampil sebagai penanda + title sebab, dan lencana
     kejujuran menandai hasil parsial (20.1), keluaran terpotong (20.1), dan
     klaim tanpa bukti (20.3). Teks galat mentah tidak ditampilkan — hanya
     ringkasan sebab yang diterjemahkan. */
  const judulLangkahTrace = (j) => {
    const bagian = [String(j?.tool || '')];
    if (j?.ok) bagian.push(tr('berhasil'));
    else if (j?.galat === 'loop') bagian.push(tr('dihentikan: loop'));
    else if (j?.galat === 'alat-tidak-dikenal') bagian.push(tr('alat tidak dikenal'));
    else bagian.push(tr('gagal'));
    if (j?.verifikasi === 'ok') bagian.push(tr('terverifikasi saat dibaca ulang'));
    else if (j?.verifikasi === 'gagal') bagian.push(tr('verifikasi baca-ulang gagal'));
    return bagian.filter(Boolean).join(' · ');
  };
  const kelasLangkahTrace = (j) => {
    if (j?.verifikasi === 'gagal') return ' verif-gagal';
    if (!j?.ok && j?.galat === 'loop') return ' loop';
    if (!j?.ok) return ' gagal';
    return '';
  };
  const penandaLangkahTrace = (j) => {
    if (j?.verifikasi === 'gagal') return '<span class="as-trace-mark" aria-hidden="true">⚠</span>';
    if (j?.ok) return '<span class="as-trace-mark" aria-hidden="true">✓</span>';
    if (j?.galat === 'loop') return '<span class="as-trace-mark" aria-hidden="true">↺</span>';
    return '<span class="as-trace-mark" aria-hidden="true">✕</span>';
  };
  const labelAlasanBerhenti = (a) => (a === 'loop' ? tr('pemanggilan alat berulang')
    : a === 'langkah-habis' ? tr('langkah agen habis') : '');
  const lencanaTrace = [];
  if (msg.hasilParsial || msg.alasanBerhenti === 'loop' || msg.alasanBerhenti === 'langkah-habis') {
    lencanaTrace.push(`<span class="as-trace-badge parsial" title="${esc(labelAlasanBerhenti(msg.alasanBerhenti))}">${esc(tr('hasil parsial'))}</span>`);
  }
  if (msg.alasanBerhenti === 'terpotong') {
    lencanaTrace.push(`<span class="as-trace-badge terpotong">${esc(tr('keluaran terpotong'))}</span>`);
  }
  if (msg.klaimTanpaBukti) {
    const sebabKlaimTrace = msg.klaimTanpaBukti === 'verifikasi-gagal'
      ? tr('verifikasi baca-ulang gagal') : tr('tidak ada eksekusi tulis berhasil');
    lencanaTrace.push(`<span class="as-trace-badge klaim" title="${esc(sebabKlaimTrace)}">${esc(tr('klaim tanpa bukti'))}</span>`);
  }
  const adaLangkahTrace = Array.isArray(msg.jejakLangkah) && msg.jejakLangkah.length > 0;
  const blokTrace = !isUser && (adaLangkahTrace || lencanaTrace.length)
    ? `<div class="as-agen-trace">
        <div class="as-trace-hd">
          <span class="as-trace-dot" aria-hidden="true">✓</span>
          <span class="as-trace-lbl">${esc(adaLangkahTrace ? tr('{n} langkah agen:', { n: msg.jejakLangkah.length }) : tr('proses agen:'))}</span>
          ${lencanaTrace.join('')}
          ${isTerakhirAi && adaUndoAgen() ? `<button type="button" class="as-trace-undo" data-as="undo-agen">${ICO.undo}<span>${esc(tr('Batalkan (Undo)'))}</span></button>` : ''}
        </div>
        ${adaLangkahTrace ? `<div class="as-trace-steps">
          ${msg.jejakLangkah.map((j, i) => `<span class="as-trace-step${kelasLangkahTrace(j)}" title="${esc(judulLangkahTrace(j))}"><i>${i + 1}</i>${esc(j.tool || '')}${penandaLangkahTrace(j)}</span>`).join('<span class="as-trace-sep" aria-hidden="true">→</span>')}
        </div>` : ''}
      </div>`
    : '';

  if (sedangEdit) {
    return `<article class="as-row as-row-user" data-msg-id="${esc(msg.id)}">
      <div class="as-bubble as-bubble-user as-bubble-editing">
        <form id="as-edit-form" data-msg="${esc(msg.id)}">
          <textarea class="as-edit-ta" id="as-edit-ta" rows="3" maxlength="12000">${esc(msg.teks)}</textarea>
          <div class="as-edit-acts">
            <button type="button" class="as-btn-batal" data-as="batal-edit-user">${esc(tr('Batal'))}</button>
            <button type="submit" class="as-btn-ok">${esc(tr('Simpan & Kirim Ulang'))}</button>
          </div>
        </form>
      </div>
    </article>`;
  }

  const isRevealMsg = !isUser && !msg.konfirmasi && !msg.bukti && pendingRevealMsg && pendingRevealMsg.id === msg.id;
  const isUserEnter = isUser && userEnterMsgId && userEnterMsgId === msg.id;
  const rowCls = [
    'as-row',
    isUser ? 'as-row-user' : 'as-row-ai',
    isRevealMsg ? 'as-msg-revealing' : '',
    isUserEnter ? 'as-row-enter' : '',
  ].filter(Boolean).join(' ');

  return `<article class="${rowCls}" data-msg-id="${esc(msg.id)}"${!isUser && msg.aura ? ` data-maou-aura="${esc(msg.aura)}"` : ''}>
    ${avatar}
    <div class="as-bubble ${isUser ? 'as-bubble-user' : 'as-bubble-ai'}">
      ${labelSpk}
      ${blokPikir}
      <div class="as-bubble-body"${isRevealMsg ? ` id="as-reveal-body-${esc(msg.id)}"` : ''}>${isRevealMsg ? '' : renderTeksAman(msg.teks)}</div>
      ${!isUser ? htmlSumberWeb(msg.sumberWeb) : ''}
      ${!isUser ? kartuBukti(msg) : ''}
      ${!isUser ? chipRecall(msg) : ''}
      ${!isUser ? htmlKonfirmasi(msg) : ''}
      ${!isUser ? htmlAksi(msg.aksi) : ''}
      ${blokTrace}
      <footer class="as-bubble-meta ${isUser ? 'as-bubble-meta-user' : 'as-bubble-meta-ai'}">
        ${!isUser ? `
          <div class="as-meta-info">
            ${badge}
            ${swipeHtml}
            <time class="as-jam">${esc(formatJamPesan(msg.waktu))}</time>
          </div>
          <div class="as-msg-tools">
            <button type="button" class="as-tool-btn" data-as="salin" data-msg="${esc(msg.id)}" title="${esc(tr('Salin balasan'))}" aria-label="${esc(tr('Salin balasan'))}">${ICO.salin}</button>
            <button type="button" class="as-tool-btn" data-as="regen-pesan" data-msg="${esc(msg.id)}" title="${esc(tr('Buat ulang jawaban'))}" aria-label="${esc(tr('Buat ulang jawaban'))}">${ICO.ulang}</button>
            <button type="button" class="as-tool-btn ${sedangDibaca ? 'aktif' : ''}" data-as="baca-tts" data-msg="${esc(msg.id)}" title="${esc(sedangDibaca ? tr('Hentikan suara') : tr('Bacakan balasan'))}" aria-label="${esc(sedangDibaca ? tr('Hentikan suara') : tr('Bacakan balasan'))}">${ICO.suara}</button>
            <details class="as-msg-more">
              <summary class="as-tool-btn as-more-btn" title="${esc(tr('Aksi lainnya'))}" aria-label="${esc(tr('Aksi lainnya'))}">${ICO.lainnya}</summary>
              <div class="as-msg-more-pop" role="menu">
                ${isTerakhirAi ? `<button type="button" class="as-more-item" role="menuitem" data-as="lanjut-pesan" data-msg="${esc(msg.id)}">${ICO.lanjut}<span>${esc(tr('Lanjutkan jawaban'))}</span></button>` : ''}
                ${msg.karakterId && msg.sumber !== 'keselamatan' ? `<button type="button" class="as-more-item" role="menuitem" data-as="minta-tanggapan" data-msg="${esc(msg.id)}">${ICO.grup}<span>${esc(tr('Minta rekan menanggapi'))}</span></button>` : ''}
                <button type="button" class="as-more-item ${sudahSuka ? 'aktif' : ''}" role="menuitem" data-as="nilai-bagus" data-msg="${esc(msg.id)}">${ICO.suka}<span>${esc(tr('Tandai jawaban bagus'))}</span></button>
                <button type="button" class="as-more-item ${sudahAjari ? 'aktif' : ''}" role="menuitem" data-as="buka-ajari" data-msg="${esc(msg.id)}">${ICO.ajari}<span>${esc(sudahAjari ? tr('Terlatih') : tr('Perbaiki & Ajari'))}</span></button>
                <button type="button" class="as-more-item" role="menuitem" data-as="buka-simpan-catatan" data-msg="${esc(msg.id)}">${ICO.catatan}<span>${esc(tr('Simpan ke Catatan'))}</span></button>
                <button type="button" class="as-more-item as-more-del" role="menuitem" data-as="hapus-pesan" data-msg="${esc(msg.id)}">${ICO.hapus}<span>${esc(tr('Hapus pesan'))}</span></button>
              </div>
            </details>
          </div>
        ` : `
          <time class="as-jam">${esc(formatJamPesan(msg.waktu))}</time>
          <div class="as-msg-tools as-msg-tools-user">
            <button type="button" class="as-tool-btn" data-as="edit-user" data-msg="${esc(msg.id)}" title="${esc(tr('Edit & cabang ulang'))}" aria-label="${esc(tr('Edit & cabang ulang'))}">${ICO.ajari}</button>
            <button type="button" class="as-tool-btn" data-as="hapus-pesan" data-msg="${esc(msg.id)}" title="${esc(tr('Hapus pesan'))}" aria-label="${esc(tr('Hapus pesan'))}">${ICO.hapus}</button>
          </div>
        `}
      </footer>
    </div>
  </article>`;
}

function htmlStreamRow(karakter) {
  if (!sedangProses) return '';
  const karStream = multiSedangBicara ? (karakterById(multiSedangBicara.id) || karakter) : karakter;
  const teks = drafStream?.teks || '';
  const pemikiran = drafStream?.pemikiran || '';
  const sedangBerpikir = !!drafStream?.sedangBerpikir;
  const fase = drafStream?.fase || '';
  const labelFase = fase === 'memuat'
    ? tr('Memuat model...')
    : (fase === 'memproses' ? tr('Membaca konteks...') : '');
  const placeholder = labelFase
    ? `<span class="as-stream-fase"><span class="as-typing-dots"><i></i><i></i><i></i></span> <span>${esc(labelFase)}</span></span>`
    : `<span class="as-typing-dots"><i></i><i></i><i></i></span>`;
  return `<article class="as-row as-row-ai" id="as-stream-row">
    ${htmlAvatarKarakter(karStream, 'as-av-mini', 'berpikir')}
    <div class="as-bubble as-bubble-ai as-bubble-stream">
      ${multiSedangBicara ? `<div class="as-multi-spk" style="color:${esc(karStream.aksen || '#9ec5ff')}">${esc(multiSedangBicara.nama)}${multiSedangBicara.menanggapiNama ? `<span class="as-multi-reply">${esc(tr('menanggapi {nama}', { nama: multiSedangBicara.menanggapiNama }))}</span>` : ''}</div>` : ''}
      ${pemikiran ? `<details class="as-think-box" ${sedangBerpikir ? 'open' : ''}><summary>${esc(sedangBerpikir ? tr('Sedang berpikir...') : tr('Proses Berpikir'))}</summary><div class="as-think-isi" id="as-stream-think">${renderTeksAman(pemikiran)}</div></details>` : ''}
      <div class="as-bubble-body" id="as-stream-body">${teks ? renderTeksAman(teks) : placeholder}</div>
    </div>
  </article>`;
}

function htmlSlashPalette() {
  if (!slashTerbuka) return '';
  const q = String(slashFilter || '').toLowerCase().replace(/^\/+/, '').trim();
  const cocok = SLASH_COMMANDS.filter(c => (
    !q
    || c.cmd.toLowerCase().includes(q)
    || c.label.toLowerCase().includes(q)
    || c.desc.toLowerCase().includes(q)
    || c.kat.toLowerCase().includes(q)
  )).slice(0, 7);
  if (!cocok.length) return '';
  return `<div class="as-slash-pop" id="as-slash-pop" role="listbox" aria-label="${esc(tr('Perintah Cepat AI'))}">
    <div class="as-slash-hd">
      <span>${esc(tr('Perintah Cepat AI (/)'))}</span>
      <button type="button" class="as-slash-x" data-as="tutup-slash" aria-label="${esc(tr('Tutup'))}">×</button>
    </div>
    <div class="as-slash-list">
      ${cocok.map(c => `<button type="button" class="as-slash-item" data-as="pilih-slash" data-cmd="${esc(c.cmd)}" role="option">
        <span class="as-slash-cmd">${esc(c.cmd)}</span>
        <span class="as-slash-meta">
          <b>${esc(tr(c.label))}</b>
          <small>${esc(tr(c.desc))}</small>
        </span>
      </button>`).join('')}
    </div>
  </div>`;
}

function htmlKosong(lc, pref, karakter, ekspresi) {
  const sapa = buatSapaanKonteks(lc, pref, karakter);
  const saran = saranCepatKontekstual(lc);
  const stWeb = ambilSetelanWeb();
  const stMesin = statusMesinLlm();
  const stLlm = ambilSetelanLlm();
  const labelPill = stMesin.jenis === 'endpoint'
    ? `${stMesin.label}${stLlm.modeAgen !== 'cepat' ? ` · ${tr('Mode Agen')}` : ''}`
    : (stMesin.jenis === 'native'
      ? `${stMesin.label} · ${tr('Offline Lokal')}`
      : (stWeb.modeWeb === 'offline'
        ? tr('100% Offline · Otak Instan 0 MB')
        : tr('Hybrid · Cari Web Opsional Aktif')));

  const altList = Array.isArray(karakter?.sapaanAlternatif) ? karakter.sapaanAlternatif : [];
  const rutinitasList = daftarRutinitas().slice(0, 4);

  /* Live App Pulse Strip — kesadaran ekosistem Hara (100% hormati privasi) */
  const pulseItems = [];
  const jmlFokus = Array.isArray(lc?.top3Fokus) ? lc.top3Fokus.length : 0;
  const selesaiFokus = jmlFokus ? lc.top3Fokus.filter(f => f.selesai).length : 0;
  if (jmlFokus) {
    pulseItems.push({ ico: ICO.fokus, teks: tr('Fokus {s}/{n}', { s: selesaiFokus, n: jmlFokus }), cmd: '/timeblock' });
  }
  if (lc?.musikAktif?.judul) {
    const dsp = Array.isArray(lc.audioEfekAktif) && lc.audioEfekAktif.length ? ` · ${lc.audioEfekAktif[0]}` : '';
    pulseItems.push({ ico: ICO.musik, teks: `${lc.musikAktif.judul.slice(0, 20)}${dsp}`, cmd: '/slowed' });
  }
  const jmlAgenda = Array.isArray(lc?.agendaHariIni) ? lc.agendaHariIni.length : 0;
  pulseItems.push({
    ico: ICO.catatan,
    teks: tr('{c} catatan · {a} agenda', { c: lc?.statistik?.catatan || 0, a: jmlAgenda }),
    cmd: '/fitur',
  });

  /* 4 Kartu Capability Showcase v2 */
  const kartuV2 = [
    {
      ico: ICO.catatan,
      kat: tr('Arsitek Catatan'),
      judul: tr('Rapikan & Edit Blok Aman'),
      desc: tr('Media Guard jaga gambar/tabel tetap utuh'),
      prompt: tr('Baca struktur blok catatan terakhirku dan rapikan daftar tugasnya dengan aman.'),
    },
    {
      ico: ICO.musik,
      kat: tr('DJ & Audio DSP Pro'),
      judul: tr('Slowed + Reverb / 8D / EQ'),
      desc: tr('Tempo, pitch, 7 efek DSP, & EQ 10-band'),
      cmd: '/slowed',
    },
    {
      ico: ICO.fokus,
      kat: tr('Life & Focus Director'),
      judul: tr('Auto Time-Blocking'),
      desc: tr('Susun blok fokus di slot kosong kalender'),
      cmd: '/timeblock',
    },
    {
      ico: ICO.desain,
      kat: tr('Desainer Beranda'),
      judul: tr('Gaya Jam & Partikel'),
      desc: tr('Tema kurasi, Flip Clock, Sakura, & StandBy'),
      prompt: tr('Ubah jam Beranda menjadi gaya flip dengan partikel sakura dan Liquid Glass Rim aktif.'),
    },
  ];

  return `<section class="as-welcome">
    <div class="as-welcome-hero">
      <div class="as-welcome-aura as-expr-${esc(ekspresi.id)}">
        ${htmlAvatarKarakter(karakter, 'as-welcome-av', ekspresi)}
        ${htmlBadgeEkspresi(ekspresi)}
      </div>
      <h2 class="as-welcome-title">${esc(sapa.judul)}</h2>
      <p class="as-welcome-sub">${esc(sapa.sub)}</p>
      <div class="as-welcome-pills">
        <button type="button" class="as-welcome-pill as-welcome-pill-btn" data-as="buka-mesin-cepat" title="${esc(tr('Atur Mesin AI & API'))}">
          <span class="as-dot-live ${stWeb.modeWeb !== 'offline' ? 'as-dot-web' : ''}" aria-hidden="true"></span>
          <span>${esc(labelPill)}</span>
        </button>
        <button type="button" class="as-welcome-pill as-welcome-pill-btn" data-as="toggle-slash" title="${esc(tr('Buka Perintah Cepat (/)'))}">
          <span>${esc(tr('Ketik / untuk Perintah Cepat'))}</span>
        </button>
      </div>
      <div class="as-pulse-strip" role="list" aria-label="${esc(tr('Status Langsung Hara'))}">
        ${pulseItems.map(p => `<button type="button" class="as-pulse-chip" data-as="pilih-slash" data-cmd="${esc(p.cmd)}">${p.ico}<span>${esc(p.teks)}</span></button>`).join('')}
      </div>
    </div>

    ${rutinitasList.length ? `<div class="as-sec-block">
      <div class="as-sec-hd">
        <span class="as-sec-ico">${ICO.rutin}</span>
        <span>${esc(tr('Rutinitas AI 1-Ketuk'))}</span>
      </div>
      <div class="as-rutin-strip">
        ${rutinitasList.map(r => `<button type="button" class="as-rutin-chip" data-as="jalankan-rutinitas" data-id="${esc(r.id)}">
          <span class="as-rutin-ico" aria-hidden="true">${ICO.rutin}</span>
          <span class="as-rutin-txt">
            <b>${esc(r.nama)}</b>
            <small>${esc(r.deskripsi || `${r.langkah.length} langkah`)}</small>
          </span>
        </button>`).join('')}
      </div>
    </div>` : ''}

    <div class="as-sec-block">
      <div class="as-sec-hd">
        <span class="as-sec-ico">${ICO.studio}</span>
        <span>${esc(tr('Pusat Kendali Hara AI v2'))}</span>
      </div>
      <div class="as-bento-v2">
        ${kartuV2.map(k => `<button type="button" class="as-v2-card" data-as="${k.cmd ? 'pilih-slash' : 'kirim-cepat'}" ${k.cmd ? `data-cmd="${esc(k.cmd)}"` : `data-teks="${esc(k.prompt)}"`}>
          <div class="as-v2-card-top">
            <span class="as-v2-ico">${k.ico}</span>
            <span class="as-v2-kat">${esc(k.kat)}</span>
          </div>
          <strong class="as-v2-judul">${esc(k.judul)}</strong>
          <small class="as-v2-desc">${esc(k.desc)}</small>
        </button>`).join('')}
      </div>
    </div>

    ${altList.length ? `<div class="as-alt-wrap">
      <div class="as-alt-hd">${esc(tr('Pilih Skenario Pembuka'))}</div>
      <div class="as-alt-list">
        ${altList.map((al, idx) => `<button type="button" class="as-alt-chip" data-as="pakai-skenario" data-idx="${idx}">
          <strong>${esc(al.judul || tr('Skenario #{n}', { n: idx + 1 }))}</strong>
          <span>${esc(al.teks.slice(0, 72))}${al.teks.length > 72 ? '…' : ''}</span>
        </button>`).join('')}
      </div>
    </div>` : ''}

    <div class="as-welcome-grid">
      ${saran.slice(0, 4).map(s => `<button type="button" class="as-card-saran" data-as="${s.isiSaja ? 'isi-input' : 'kirim-cepat'}" data-teks="${esc(s.teks)}">
        <span class="as-card-saran-top">
          <span class="as-card-saran-ico" aria-hidden="true">${ICO.kilau}</span>
          <span class="as-card-saran-lbl">${esc(s.label)}</span>
        </span>
      </button>`).join('')}
    </div>
  </section>`;
}

function htmlPemilihKarakter(aktif) {
  if (!pemilihKarTerbuka) return '';
  const semua = daftarKarakter();
  return `<div class="as-overlay" data-as="tutup-overlay">
    <section class="as-sheet" role="dialog" aria-label="${esc(tr('Pilih Karakter'))}">
      <header class="as-drawer-hd">
        <h3>${esc(tr('Pilih Karakter'))}</h3>
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">${ICO.tutup}</button>
      </header>
      <div class="as-kar-list">
        ${semua.map(k => `<button type="button" class="as-kar-row ${k.id === aktif.id ? 'on' : ''}" data-as="ganti-kar" data-id="${esc(k.id)}" style="--as-ak:${esc(k.aksen)}">
          ${htmlAvatarKarakter(k, 'as-av')}
          <span class="as-kar-info">
            <strong>${esc(k.nama)}</strong>
            <small>${esc(k.tagline || k.peran || '')}</small>
          </span>
          ${k.id === aktif.id ? `<span class="as-kar-cek">✓</span>` : ''}
        </button>`).join('')}
      </div>
      <div class="as-kar-foot as-kar-foot-grid">
        <button type="button" class="as-btn-sek-pill" data-as="buka-studio">${ICO.studio}<span>${esc(tr('Studio Pro'))}</span></button>
        <button type="button" class="as-btn-sek-pill" data-as="buka-lab">${ICO.lab}<span>${esc(tr('Lab Latihan'))}</span></button>
        <button type="button" class="as-btn-sek-pill" data-as="buka-buku">${ICO.catatan}<span>${esc(tr('Buku Catatan'))}</span></button>
        <button type="button" class="as-btn-sek-pill" data-as="buka-arena">${ICO.arena}<span>${esc(tr('Arena'))}</span></button>
      </div>
    </section>
  </div>`;
}

function htmlDaftarSesiDrawer(sesiSekarang, karakter) {
  const stMulti = ambilStateMultiKarakter(daftarKarakter());
  const kidFilter = filterSesiKar === 'aktif' && !stMulti.aktif ? karakter.id : '';
  let daftar = cariRiwayatSesi(cariSesiQ, kidFilter, { kompartemen: sesiSekarang.kompartemen || kompartemenAktif(karakter) });
  if (stMulti.aktif && filterSesiKar === 'aktif' && sesiSekarang.grup) {
    daftar = daftar.filter(s => s.grup?.id === sesiSekarang.grup.id);
  }
  if (!daftar.length) return `<p class="as-drawer-kosong">${esc(tr('Belum ada riwayat yang cocok.'))}</p>`;
  const pin = pintasanSesi(kompartemenAktif(karakter));
  return daftar.map(s => {
    const namaKar = s.grup ? s.grup.nama : (filterSesiKar === 'semua' ? (karakterById(s.karakterId)?.nama || '') : '');
    return `<div class="as-sesi-item ${s.id === sesiSekarang.id ? 'on' : ''}">
      <button type="button" class="as-sesi-pilih" data-as="pilih-sesi" data-id="${esc(s.id)}">
        <span class="as-sesi-judul">${s.grup ? '<span class="as-sesi-grup-ico" aria-hidden="true">◎</span>' : ''}${esc(s.judul)}</span>
        <span class="as-sesi-meta">${namaKar ? `${esc(namaKar)} · ` : ''}${esc(tr('{n} pesan', { n: s.pesan.length }))}</span>
      </button>
      <button type="button" class="as-sesi-pin" data-as="pin-sesi" data-id="${esc(s.id)}" aria-pressed="${pin?.id === s.id}" title="${esc(tr('Pintasan Beranda'))}" aria-label="${esc(tr('Pintasan Beranda'))}: ${esc(s.judul)}">
        <svg class="ico" aria-hidden="true"><use href="#i-home"/></svg>
      </button>
      <button type="button" class="as-sesi-hapus" data-as="hapus-sesi" data-id="${esc(s.id)}" title="${esc(tr('Hapus obrolan'))}" aria-label="${esc(tr('Hapus obrolan'))}">${ICO.hapus}</button>
    </div>`;
  }).join('');
}

function htmlDrawer(sesiSekarang, karakter) {
  if (!drawerTerbuka) return '';
  return `<div class="as-overlay" data-as="tutup-overlay">
    <aside class="as-drawer" role="dialog" aria-label="${esc(tr('Riwayat Obrolan'))}">
      <header class="as-drawer-hd">
        <h3>${esc(tr('Riwayat Obrolan'))}</h3>
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">${ICO.tutup}</button>
      </header>
      <div class="as-drawer-tabs" role="tablist">
        <button type="button" class="as-drawer-tab ${filterSesiKar === 'aktif' ? 'on' : ''}" data-as="filter-sesi" data-mode="aktif">${esc(ambilStateMultiKarakter(daftarKarakter()).aktif ? tr('Grup ini') : karakter.nama)}</button>
        <button type="button" class="as-drawer-tab ${filterSesiKar === 'semua' ? 'on' : ''}" data-as="filter-sesi" data-mode="semua">${esc(tr('Semua Karakter'))}</button>
      </div>
      <div class="as-drawer-tools">
        <input type="search" class="as-drawer-cari" id="as-cari-sesi" value="${esc(cariSesiQ)}" placeholder="${esc(tr('Cari riwayat percakapan…'))}" autocomplete="off">
        <button type="button" class="as-btn-baru" data-as="sesi-baru">${ICO.baru}<span>${esc(tr('Obrolan Baru'))}</span></button>
      </div>
      <p class="as-pin-info">${esc(tr('Ketuk ikon rumah untuk memilih atau melepas pintasan obrolan.'))}</p>
      <div class="as-drawer-list">
        ${htmlDaftarSesiDrawer(sesiSekarang, karakter)}
      </div>
    </aside>
  </div>`;
}

function htmlSetelan(pref, karakter) {
  if (!setelanTerbuka) return '';
  const jmlEx = daftarExemplar(karakter.id).length;
  const jmlLore = daftarLorebook(karakter.id).length;
  const jmlMem = daftarProfilUser().length;
  const stWeb = ambilSetelanWeb();
  const stSuara = ambilSetelanSuara(karakter.id);
  const stBg = ambilSetelanBgChat();

  return `<div class="as-overlay" data-as="tutup-overlay">
    <section class="as-sheet" role="dialog" aria-label="${esc(tr('Karakter & Privasi'))}">
      <header class="as-drawer-hd">
        <h3>${esc(tr('Karakter & Privasi'))}</h3>
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">${ICO.tutup}</button>
      </header>
      <div class="as-sheet-scroll">
      ${kartuArcHubungan(ambilFamiliarity(karakter.id))}
      <div class="as-opt-group">
        <div class="as-opt-label">${esc(tr('Kustomisasi Opsional'))}</div>
        <button type="button" class="as-opt-card" data-as="buka-studio">
          <span class="as-opt-ico">${ICO.studio}</span>
          <span class="as-opt-txt">
            <strong>${esc(tr('Character Studio Pro'))}</strong>
            <small>${esc(karakter.nama)} · ${esc(tr('Kepribadian, gaya bicara, & contoh dialog'))}</small>
          </span>
          <span class="as-opt-arrow">${ICO.panah}</span>
        </button>
        <button type="button" class="as-opt-card" data-as="buka-lab">
          <span class="as-opt-ico">${ICO.lab}</span>
          <span class="as-opt-txt">
            <strong>${esc(tr('Lab Latihan & Memori'))}</strong>
            <small>${esc(tr('{ex} pelajaran · {lore} lorebook · {mem} memori', { ex: jmlEx, lore: jmlLore, mem: jmlMem }))}</small>
          </span>
          <span class="as-opt-arrow">${ICO.panah}</span>
        </button>
        <button type="button" class="as-opt-card" data-as="buka-mesin">
          <span class="as-opt-ico">${ICO.mesin}</span>
          <span class="as-opt-txt">
            <strong>${esc(tr('Mesin AI & API'))}</strong>
            <small>${esc(statusMesinLlm().label)}</small>
          </span>
          <span class="as-opt-arrow">${ICO.panah}</span>
        </button>
        <button type="button" class="as-opt-card" data-as="buka-buku">
          <span class="as-opt-ico">${ICO.catatan}</span>
          <span class="as-opt-txt">
            <strong>${esc(tr('Buku Catatan Maou'))}</strong>
            <small>${esc(tr('Catatan harian Maou — hanya tersimpan di perangkat ini'))}</small>
          </span>
          <span class="as-opt-arrow">${ICO.panah}</span>
        </button>
        <button type="button" class="as-opt-card" data-as="buka-arena">
          <span class="as-opt-ico">${ICO.arena}</span>
          <span class="as-opt-txt">
            <strong>${esc(tr('Persona Arena'))}</strong>
            <small>${esc(tr('Main kartu melawan karaktermu sendiri — duel, tim 2v2, meja 3–4'))}</small>
          </span>
          <span class="as-opt-arrow">${ICO.panah}</span>
        </button>
        <button type="button" class="as-opt-card" data-as="buka-an-sesi">
          <span class="as-opt-ico">${ICO.ajari}</span>
          <span class="as-opt-txt">
            <strong>${esc(tr("Author's Note & Mood Sesi"))}</strong>
            <small>${esc(tr('Arahkan suasana, narasi, atau mood obrolan ini'))}</small>
          </span>
          <span class="as-opt-arrow">${ICO.panah}</span>
        </button>
        <button type="button" class="as-opt-card" data-as="buka-automem">
          <span class="as-opt-ico">${ICO.kilau}</span>
          <span class="as-opt-txt">
            <strong>${esc(tr('Ekstrak Memori Sesi (1-Ketuk)'))}</strong>
            <small>${esc(tr('Tinjau fakta profil & ringkasan sebelum disimpan'))}</small>
          </span>
          <span class="as-opt-arrow">${ICO.panah}</span>
        </button>
      </div>
      <form class="as-form" id="as-form-pref">
        <label class="as-field">
          <span>${esc(tr('Panggilan untukmu'))}</span>
          <input type="text" name="panggilanUser" maxlength="32" value="${esc(panggilanUserAmanUi(karakter, pref))}" placeholder="${esc(tr('Opsional, misal namamu'))}">
        </label>

        <div class="as-pref-sec">
          <div class="as-opt-label">${esc(tr('Mode Online Opsional (Web Search)'))}</div>
          <div class="as-seg-3" role="radiogroup" aria-label="${esc(tr('Mode Pencarian Web'))}">
            <label class="as-seg-opt ${stWeb.modeWeb === 'offline' ? 'on' : ''}">
              <input type="radio" name="modeWeb" value="offline" ${stWeb.modeWeb === 'offline' ? 'checked' : ''}>
              <span>${esc(tr('Offline Murni'))}</span>
            </label>
            <label class="as-seg-opt ${stWeb.modeWeb === 'minta' ? 'on' : ''}">
              <input type="radio" name="modeWeb" value="minta" ${stWeb.modeWeb === 'minta' ? 'checked' : ''}>
              <span>${esc(tr('Saat Diminta'))}</span>
            </label>
            <label class="as-seg-opt ${stWeb.modeWeb === 'otomatis' ? 'on' : ''}">
              <input type="radio" name="modeWeb" value="otomatis" ${stWeb.modeWeb === 'otomatis' ? 'checked' : ''}>
              <span>${esc(tr('Otomatis'))}</span>
            </label>
          </div>
          <p class="as-sheet-note">${esc(tr('Hanya kueri publik yang dikirim saat mencari di web; catatan, jadwal, & profil pribadimu tetap 100% di perangkat.'))}</p>
        </div>

        <div class="as-pref-sec">
          <div class="as-opt-label">${esc(tr('Animasi Teks'))}</div>
          <div class="as-seg-3" role="radiogroup" aria-label="${esc(tr('Animasi Teks'))}">
            <label class="as-seg-opt ${normalisasiModeAnimasi(pref.animasiTeks) === 'halus' ? 'on' : ''}">
              <input type="radio" name="animasiTeks" value="halus" ${normalisasiModeAnimasi(pref.animasiTeks) === 'halus' ? 'checked' : ''}>
              <span>${esc(tr('Halus'))}</span>
            </label>
            <label class="as-seg-opt ${normalisasiModeAnimasi(pref.animasiTeks) === 'cepat' ? 'on' : ''}">
              <input type="radio" name="animasiTeks" value="cepat" ${normalisasiModeAnimasi(pref.animasiTeks) === 'cepat' ? 'checked' : ''}>
              <span>${esc(tr('Cepat'))}</span>
            </label>
            <label class="as-seg-opt ${normalisasiModeAnimasi(pref.animasiTeks) === 'instan' ? 'on' : ''}">
              <input type="radio" name="animasiTeks" value="instan" ${normalisasiModeAnimasi(pref.animasiTeks) === 'instan' ? 'checked' : ''}>
              <span>${esc(tr('Instan'))}</span>
            </label>
          </div>
          <p class="as-sheet-note">${esc(tr('Kecepatan muncul per huruf saat AI membalas. Otomatis instan jika mode kurangi animasi perangkat aktif.'))}</p>
        </div>

        <div class="as-pref-sec">
          <div class="as-opt-label">${esc(tr('Gaya Respons'))}</div>
          <div class="as-seg-3 as-seg-4" role="radiogroup" aria-label="${esc(tr('Gaya Respons'))}">
            ${[
              ['hangat', tr('Hangat')],
              ['santai', tr('Santai')],
              ['ringkas', tr('Ringkas')],
              ['profesional', tr('Profesional')],
            ].map(([id, label]) => `<label class="as-seg-opt ${pref.gaya === id ? 'on' : ''}">
              <input type="radio" name="gayaRespons" value="${id}" ${pref.gaya === id ? 'checked' : ''}>
              <span>${esc(label)}</span>
            </label>`).join('')}
          </div>
          <p class="as-sheet-note">${esc(tr('Hangat menyesuaikan situasi; Profesional selalu jernih. Konteks teknis dan krisis tetap menyesuaikan otomatis demi kejelasan dan keselamatan.'))}</p>
        </div>

        <div class="as-pref-sec">
          <div class="as-opt-label">${esc(tr('Privasi Konteks Hidup'))}</div>
          <label class="as-toggle">
            <input type="checkbox" name="izinKonteksHidup" ${pref.izinKonteksHidup ? 'checked' : ''}>
            <span>${esc(tr('Izinkan Konteks Hidup (sapaan adaptif)'))}</span>
          </label>
          <div class="as-sub-toggles">
            <label class="as-toggle">
              <input type="checkbox" name="izinMusik" ${pref.izinMusik !== false ? 'checked' : ''}>
              <span>${esc(tr('Bagikan lagu yang sedang diputar'))}</span>
            </label>
            <label class="as-toggle">
              <input type="checkbox" name="izinKalender" ${pref.izinKalender !== false ? 'checked' : ''}>
              <span>${esc(tr('Bagikan agenda & tugas hari ini'))}</span>
            </label>
            <label class="as-toggle">
              <input type="checkbox" name="izinMood" ${pref.izinMood !== false ? 'checked' : ''}>
              <span>${esc(tr('Bagikan mood & kebiasaan Beranda'))}</span>
            </label>
          </div>
          <label class="as-toggle">
            <input type="checkbox" name="memoriAktif" ${pref.memoriAktif !== false ? 'checked' : ''}>
            <span>${esc(tr('Gunakan & simpan memori jangka panjang'))}</span>
          </label>
          <p class="as-sheet-note">${esc(tr('Jika dimatikan, Maou tidak memakai atau menambah memori. Data lama tetap bisa dilihat, diedit, dan dihapus lewat Lab Latihan & Memori.'))}</p>
          <label class="as-toggle">
            <input type="checkbox" name="semantikLokalAktif" ${pref.semantikLokalAktif !== false ? 'checked' : ''}>
            <span>${esc(tr('Peringkat semantik lokal saat mencari catatan'))}</span>
          </label>
          <p class="as-sheet-note">${esc(tr('Memakai bobot statistik lokal untuk menajamkan urutan hasil pencarian catatan. Jika dimatikan, urutan kembali seperti sebelumnya dan pencarian tetap berjalan.'))}</p>
          <label class="as-toggle">
            <input type="checkbox" name="konfirmasiDestruktif" ${pref.konfirmasiDestruktif ? 'checked' : ''}>
            <span>${esc(tr('Konfirmasi 1-ketuk sebelum aksi hapus'))}</span>
          </label>
        </div>

        <div class="as-pref-sec">
          <div class="as-opt-label">${esc(tr('Suara Lokal ({nama})', { nama: karakter.nama }))}</div>
          <label class="as-toggle">
            <input type="checkbox" name="autoBacakan" ${stSuara.autoBacakan ? 'checked' : ''}>
            <span>${esc(tr('Bacakan balasan AI otomatis'))}</span>
          </label>
          <label class="as-slider-field">
            <span>${esc(tr('Kecepatan bicara'))}: <strong id="as-val-rate">${stSuara.rate.toFixed(2)}×</strong></span>
            <input type="range" name="suaraRate" min="0.6" max="1.6" step="0.05" value="${stSuara.rate}">
          </label>
          <label class="as-slider-field">
            <span>${esc(tr('Nada suara'))}: <strong id="as-val-pitch">${stSuara.pitch.toFixed(2)}</strong></span>
            <input type="range" name="suaraPitch" min="0.6" max="1.5" step="0.05" value="${stSuara.pitch}">
          </label>
          <button type="button" class="as-btn-sek-pill as-btn-tes-suara" data-as="tes-suara">${ICO.suara}<span>${esc(tr('Tes Suara Karakter'))}</span></button>
        </div>

        <div class="as-pref-sec">
          <div class="as-opt-label">${esc(tr('Foto Profil AI & Latar Chat (Foto / GIF)'))}</div>
          <div class="as-media-row">
            ${htmlAvatarKarakter(karakter, 'as-av')}
            <div class="as-media-acts">
              ${adalahKarakterKhusus(karakter)
                ? `<span class="as-st-bantuan">${esc(tr('Avatar karakter khusus tidak dapat diubah.'))}</span>`
                : `<button type="button" class="as-btn-sek-pill" data-as="pilih-avatar-cepat">${esc(tr('Ganti Foto / GIF AI'))}</button>
                   ${karakter.avatar?.dataUrl ? `<button type="button" class="as-btn-sek-pill" data-as="reset-avatar-cepat">${esc(tr('Reset'))}</button>` : ''}`}
            </div>
            ${adalahKarakterKhusus(karakter) ? '' : '<input type="file" id="as-avatar-file" class="as-sr-file" accept="image/*,.gif">'}
          </div>
          ${(() => {
            const prObj = PRESET_BG_CHAT.find(p => p.id === stBg.presetId);
            const latarKarPrev = stBg.mode === 'bawaan' ? String(karakter.latarBawaan || '') : '';
            const urlBgCache = stBg.mode === 'media' ? ambilUrlBgTerCache() : '';
            const adaPrev = Boolean(latarKarPrev || (stBg.mode === 'media' && stBg.adaMedia) || (stBg.mode === 'preset' && prObj?.grad));
            if (!adaPrev) return '';
            return `<div class="as-bg-preview" style="${latarKarPrev ? '--as-bg-blur:0px' : `--as-bg-blur:${stBg.blur}px;--as-bg-scrim:${(stBg.gelap / 100).toFixed(2)}`}">
              ${latarKarPrev
                ? `<img class="as-bg-prev-img as-bg-kar" src="${esc(latarKarPrev)}" alt="">`
                : (stBg.mode === 'media'
                  ? `<img class="as-bg-prev-img" data-as-bg-img="1" data-bg-loaded="${urlBgCache ? '1' : '0'}"${urlBgCache ? ` src="${esc(urlBgCache)}"` : ' style="opacity:0"'} alt="">`
                  : `<div class="as-bg-prev-grad" style="background:${esc(prObj.grad)}"></div>`)}
              <div class="as-bg-prev-scrim${latarKarPrev ? ' as-bg-scrim-kar' : ''}"></div>
              <span class="as-bg-prev-bub">${esc(karakter.nama)}</span>
            </div>`;
          })()}
          <div class="as-bg-presets" role="group" aria-label="${esc(tr('Preset latar chat'))}">
            ${PRESET_BG_CHAT.map(p => {
              const aktif = (stBg.mode === 'bawaan' && p.id === 'bawaan') || (stBg.mode === 'preset' && stBg.presetId === p.id);
              return `<button type="button" class="as-api-chip ${aktif ? 'aktif' : ''}" data-as="pilih-bg-preset" data-preset="${esc(p.id)}">${esc(tr(p.nama))}</button>`;
            }).join('')}
          </div>
          <div class="as-media-acts" style="margin-top:6px">
            <button type="button" class="as-btn-sek-pill" data-as="pilih-bg-file">${esc(tr('Pilih Foto / GIF Latar'))}</button>
            ${stBg.adaMedia ? `<button type="button" class="as-btn-sek-pill" data-as="hapus-bg-file">${esc(tr('Hapus Latar Chat'))}</button>` : ''}
            <input type="file" id="as-bg-file" class="as-sr-file" accept="image/*,.gif">
          </div>
          ${stBg.mode !== 'bawaan' ? `
            <label class="as-slider-field">
              <span>${esc(tr('Blur latar'))}: <strong id="as-val-bgblur">${stBg.blur}px</strong></span>
              <input type="range" id="as-bg-blur" min="0" max="20" step="1" value="${stBg.blur}">
            </label>
            <label class="as-slider-field">
              <span>${esc(tr('Kegelapan latar'))}: <strong id="as-val-bggelap">${stBg.gelap}%</strong></span>
              <input type="range" id="as-bg-gelap" min="0" max="80" step="2" value="${stBg.gelap}">
            </label>
            <label class="as-toggle">
              <input type="checkbox" id="as-bg-kaca" ${stBg.gelembungKaca ? 'checked' : ''}>
              <span>${esc(tr('Gelembung chat kaca transparan'))}</span>
            </label>
          ` : ''}
        </div>

        <p class="as-sheet-note">${esc(tr('Catatan terkunci dan Sampah tidak pernah dibaca oleh asisten.'))}</p>
        <div class="as-sheet-foot">
          <button type="button" class="as-btn-batal" data-as="ringkas-sesi">${esc(tr('Simpan ke Memori'))}</button>
          <button type="submit" class="as-btn-ok">${esc(tr('Simpan'))}</button>
        </div>
      </form>
      </div>
    </section>
  </div>`;
}

/* Modal Correct & Teach (Fase 3.1) langsung dari pesan balasan AI */
function htmlModalAjari(sesi) {
  if (!ajariMsgId) return '';
  const msg = sesi.pesan.find(m => m.id === ajariMsgId);
  if (!msg) return '';
  const pertanyaan = cariPertanyaanSebelum(sesi, ajariMsgId);
  return `<div class="as-overlay" data-as="tutup-overlay">
    <section class="as-sheet" role="dialog" aria-label="${esc(tr('Perbaiki & Ajari'))}">
      <header class="as-drawer-hd">
        <h3>${esc(tr('Perbaiki & Ajari'))}</h3>
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">${ICO.tutup}</button>
      </header>
      <form class="as-form" id="as-form-ajari">
        <p class="as-sheet-note">${esc(tr('Tulis jawaban yang lebih pas agar karakter mengingat gaya yang kamu sukai di kesempatan berikutnya.'))}</p>
        ${pertanyaan ? `<div class="as-ajari-prev"><span>${esc(tr('Situasi'))}</span><p>${esc(pertanyaan)}</p></div>` : ''}
        <label class="as-field">
          <span>${esc(tr('Jawaban ideal'))}</span>
          <textarea name="jawabanIdeal" rows="3" maxlength="600" placeholder="${esc(tr('Bagaimana seharusnya karakter menjawab...'))}">${esc(msg.teks)}</textarea>
        </label>
        <label class="as-field">
          <span>${esc(tr('Aturan singkat (opsional)'))}</span>
          <input type="text" name="aturan" maxlength="200" placeholder="${esc(tr('Mis: jawab lebih ringkas dan langsung ke inti'))}">
        </label>
        <div class="as-sheet-foot">
          <button type="button" class="as-btn-batal" data-as="tutup-overlay">${esc(tr('Batal'))}</button>
          <button type="submit" class="as-btn-ok">${esc(tr('Simpan Pelajaran'))}</button>
        </div>
      </form>
    </section>
  </div>`;
}

function htmlModalAuthorsNoteSesi(sesi, karakter) {
  if (!anModalTerbuka) return '';
  const anAktif = sesi.authorsNoteSesi || karakter.authorsNote || { aktif: false, teks: '', kedalaman: 2 };
  const mood = sesi.moodSesi || '';
  const pakaiOverride = Boolean(sesi.authorsNoteSesi);
  return `<div class="as-overlay" data-as="tutup-overlay">
    <section class="as-sheet" id="as-an-modal" role="dialog" aria-label="${esc(tr("Author's Note & Mood Sesi"))}">
      <header class="as-drawer-hd">
        <h3>${esc(tr("Author's Note & Mood Sesi"))}</h3>
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">${ICO.tutup}</button>
      </header>
      <form class="as-form" id="as-form-an-sesi">
        <p class="as-sheet-note">${esc(tr('Atur arah cerita, suasana, atau mood khusus sesi obrolan ini tanpa mengubah setelan bawaan karakter.'))}</p>
        <label class="as-toggle">
          <input type="checkbox" name="aktif" ${anAktif.aktif ? 'checked' : ''}>
          <span>${esc(tr("Aktifkan Author's Note pada sesi ini"))}</span>
        </label>
        <label class="as-field">
          <span>${esc(tr('Kedalaman sisipan (1–6 pesan sebelum akhir)'))}</span>
          <input type="number" name="kedalaman" min="1" max="6" value="${esc(anAktif.kedalaman || 2)}">
        </label>
        <label class="as-field">
          <span>${esc(tr("Isi Author's Note sesi"))}</span>
          <textarea name="teks" rows="3" maxlength="500" placeholder="${esc(tr('Mis. Latar kafe hujan yang tenang, jawab dengan gaya narasi *miring* dan dialog hangat.'))}">${esc(anAktif.teks || '')}</textarea>
        </label>
        <label class="as-field">
          <span>${esc(tr('Mood / suasana khusus sesi ini (opsional)'))}</span>
          <input type="text" name="moodSesi" maxlength="60" value="${esc(mood)}" placeholder="${esc(tr('Mis. Santai, Fokus mendalam, Nostalgia'))}">
        </label>
        <div class="as-sheet-foot">
          ${pakaiOverride ? `<button type="button" class="as-btn-batal" data-as="reset-an-sesi">${esc(tr('Ikuti Bawaan'))}</button>` : `<button type="button" class="as-btn-batal" data-as="tutup-overlay">${esc(tr('Batal'))}</button>`}
          <button type="submit" class="as-btn-ok">${esc(tr('Terapkan ke Sesi'))}</button>
        </div>
      </form>
    </section>
  </div>`;
}

function htmlModalAutoMemory() {
  if (!autoMemKandidat) return '';
  const { fakta = [], episodik = null } = autoMemKandidat;
  const kosong = !fakta.length && !episodik;
  return `<div class="as-overlay" data-as="tutup-overlay">
    <section class="as-sheet" id="as-automem-modal" role="dialog" aria-label="${esc(tr('Ekstraksi Memori Otomatis'))}">
      <header class="as-drawer-hd">
        <h3>${esc(tr('Tinjau Kandidat Memori'))}</h3>
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">${ICO.tutup}</button>
      </header>
      <form class="as-form" id="as-form-automem">
        <p class="as-sheet-note">${esc(tr('Periksa, edit, atau hapus centang sebelum disimpan. Tidak ada memori yang disimpan tanpa persetujuanmu.'))}</p>
        ${kosong ? `<p class="as-drawer-kosong">${esc(tr('Belum cukup percakapan pada sesi ini untuk mengekstrak kandidat memori.'))}</p>` : ''}
        ${fakta.length ? `<div class="as-automem-sec">
          <div class="as-opt-label">${esc(tr('Kandidat Fakta Profil ({n})', { n: fakta.length }))}</div>
          ${fakta.map((f, idx) => `<div class="as-automem-row">
            <label class="as-automem-chk">
              <input type="checkbox" name="fakta_on_${idx}" ${f.dipilih ? 'checked' : ''}>
              <select name="fakta_kat_${idx}" aria-label="${esc(tr('Kategori'))}">
                ${KATEGORI_MEMORI.map(km => `<option value="${km.id}" ${km.id === f.kategori ? 'selected' : ''}>${esc(tr(km.label))}</option>`).join('')}
              </select>
              ${f.sudahAda ? `<span class="as-automem-dup">${esc(tr('Sudah ada'))}</span>` : ''}
            </label>
            <input type="text" name="fakta_isi_${idx}" maxlength="220" value="${esc(f.isi)}">
          </div>`).join('')}
        </div>` : ''}
        ${episodik ? `<div class="as-automem-sec">
          <div class="as-opt-label">${esc(tr('Kandidat Ringkasan Episodik'))}</div>
          <label class="as-toggle">
            <input type="checkbox" name="epi_on" ${episodik.dipilih ? 'checked' : ''}>
            <span>${esc(tr('Simpan ringkasan sesi ini ke Memori Episodik'))}</span>
          </label>
          <input type="text" name="epi_judul" maxlength="72" value="${esc(episodik.judul)}" placeholder="${esc(tr('Judul ringkasan'))}">
          <textarea name="epi_ringkasan" rows="3" maxlength="420">${esc(episodik.ringkasan)}</textarea>
        </div>` : ''}
        <div class="as-sheet-foot">
          <button type="button" class="as-btn-batal" data-as="tutup-overlay">${esc(tr('Batal'))}</button>
          ${!kosong ? `<button type="submit" class="as-btn-ok">${esc(tr('Simpan yang Dipilih'))}</button>` : ''}
        </div>
      </form>
    </section>
  </div>`;
}

function htmlModalSimpanCatatan(sesi, karakter) {
  if (!simpanCatatanMsgId) return '';
  const msg = sesi.pesan.find(m => m.id === simpanCatatanMsgId);
  if (!msg) return '';
  const pertanyaan = cariPertanyaanSebelum(sesi, simpanCatatanMsgId);
  const judulDefault = saranJudulDariBalasan(msg.teks, { pertanyaan, namaKarakter: karakter.nama });
  const catatanList = daftarCatatanTujuan(12);
  const targetDefault = catatanKonteksAktif?.id || (catatanList[0]?.id || '');

  return `<div class="as-overlay" data-as="tutup-overlay">
    <section class="as-sheet" id="as-save-note-modal" role="dialog" aria-label="${esc(tr('Simpan ke Catatan'))}">
      <header class="as-drawer-hd">
        <h3>${esc(tr('Simpan Balasan ke Catatan'))}</h3>
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">${ICO.tutup}</button>
      </header>
      <form class="as-form" id="as-form-simpan-catatan">
        <p class="as-sheet-note">${esc(tr('Struktur judul, daftar, blok kode, dan kutipan otomatis dikonversi menjadi blok Catatan Hara.'))}</p>
        ${catatanKonteksAktif ? `
          <button type="button" class="as-opt-card" data-as="tempel-catatan-konteks" data-msg="${esc(msg.id)}">
            <span class="as-opt-ico">${ICO.catatan}</span>
            <span class="as-opt-txt">
              <strong>${esc(tr('Tempel ke Catatan yang Dibahas'))}</strong>
              <small>${esc(catatanKonteksAktif.judul)}</small>
            </span>
            <span class="as-opt-arrow">${ICO.panah}</span>
          </button>
        ` : ''}
        <label class="as-field">
          <span>${esc(tr('Judul catatan baru'))}</span>
          <input type="text" name="judul" maxlength="90" value="${esc(judulDefault)}" placeholder="${esc(tr('Judul catatan…'))}">
        </label>
        ${catatanList.length ? `
          <label class="as-field">
            <span>${esc(tr('Atau tempel ke catatan yang ada'))}</span>
            <select name="noteId" id="as-simpan-target">
              ${catatanList.map(n => `<option value="${esc(n.id)}" ${n.id === targetDefault ? 'selected' : ''}>${esc(n.judul)}</option>`).join('')}
            </select>
          </label>
        ` : ''}
        <label class="as-toggle">
          <input type="checkbox" name="bukaSetelah" checked>
          <span>${esc(tr('Buka catatan setelah disimpan'))}</span>
        </label>
        <div class="as-sheet-foot">
          ${catatanList.length ? `<button type="button" class="as-btn-batal" data-as="simpan-tempel-pilih">${esc(tr('Tempel ke Pilihan'))}</button>` : `<button type="button" class="as-btn-batal" data-as="tutup-overlay">${esc(tr('Batal'))}</button>`}
          <button type="submit" class="as-btn-ok">${esc(tr('Simpan Catatan Baru'))}</button>
        </div>
      </form>
    </section>
  </div>`;
}

function infoModeGrup(mode) {
  if (mode === MODE_GRUP_MULTI.MEJA_BUNDAR) {
    return {
      label: tr('Meja Bundar'),
      desc: tr('Semua memberi sudut pandang sekali, tanpa harus saling membalas.'),
    };
  }
  if (mode === MODE_GRUP_MULTI.DEBAT) {
    return {
      label: tr('Debat Sehat'),
      desc: tr('Dua argumen berbeda, lalu satu tanggapan silang yang relevan.'),
    };
  }
  if (mode === MODE_GRUP_MULTI.TIM_AHLI) {
    return {
      label: tr('Tim Ahli'),
      desc: tr('Dua karakter paling relevan membaca masalah dari lensa masing-masing.'),
    };
  }
  return {
    label: tr('Ngobrol'),
    desc: tr('Sutradara memilih 1–2 suara yang paling relevan, tidak semua bicara.'),
  };
}

function htmlModalMultiKarakter(semuaKar, stMulti) {
  const modeAktif = infoModeGrup(stMulti.mode);
  return `<div class="as-overlay" data-as="tutup-overlay">
    <section class="as-sheet as-sheet-grup" role="dialog" aria-modal="true" aria-label="${esc(tr('Ruang Multi-Karakter'))}">
      <header class="as-sheet-head">
        <h3>${esc(tr('Ruang Multi-Karakter'))}</h3>
        <button type="button" class="as-ico-btn" data-as="tutup-overlay" aria-label="${esc(tr('Tutup'))}">${ICO.tutup}</button>
      </header>
      <div class="as-sheet-body">
        <p class="as-sheet-desc">${esc(tr('Satu grup, banyak sudut pandang. Panggil cukup dengan nama — tanpa @. Karakter saling membaca dan bisa menanggapi satu sama lain.'))}</p>
        <label class="as-toggle">
          <input type="checkbox" data-as="toggle-multi-aktif" ${stMulti.aktif ? 'checked' : ''}>
          <span><b>${esc(tr('Aktifkan Ruang Multi-Karakter'))}</b></span>
        </label>

        <div class="as-opt-label">${esc(tr('Pilih peserta'))} <span class="as-opt-hint">${esc(tr('{n}/{max} aktif', { n: stMulti.peserta.length, max: MAKS_PESERTA_MULTI }))}</span></div>
        <div class="as-multi-list">
          ${semuaKar.map(k => {
            const on = stMulti.peserta.includes(k.id);
            return `<button type="button" class="as-multi-item${on ? ' on' : ''}" data-as="toggle-multi-kar" data-id="${esc(k.id)}" aria-pressed="${on ? 'true' : 'false'}">
              ${htmlAvatarKarakter(k, 'as-av-mini')}
              <span class="as-multi-meta"><b>${esc(k.nama)}</b><small>${esc(k.peran || k.sifat || '')}</small></span>
              <span class="as-multi-chk">${on ? '✓' : '+'}</span>
            </button>`;
          }).join('')}
        </div>

        <div class="as-opt-label">${esc(tr('Cara grup berbicara'))}</div>
        <div class="as-multi-mode-grid" role="group" aria-label="${esc(tr('Cara grup berbicara'))}">
          ${Object.values(MODE_GRUP_MULTI).map(mode => {
            const info = infoModeGrup(mode);
            return `<button type="button" class="as-multi-mode${stMulti.mode === mode ? ' on' : ''}" data-as="set-mode-multi" data-mode="${esc(mode)}" aria-pressed="${stMulti.mode === mode ? 'true' : 'false'}">
              <b>${esc(info.label)}</b><small>${esc(info.desc)}</small>
            </button>`;
          }).join('')}
        </div>

        <div class="as-multi-pref">
          <div class="as-multi-pref-row">
            <div><b>${esc(tr('Pembicara awal'))}</b><small>${esc(tr('Berlaku saat obrolan biasa'))}</small></div>
            <div class="as-seg-3" role="group" aria-label="${esc(tr('Pembicara awal'))}">
              ${[1, 2].map(n => `<button type="button" class="as-seg-opt${stMulti.maksGiliran === n ? ' on' : ''}" data-as="set-maks-multi" data-nilai="${n}" aria-pressed="${stMulti.maksGiliran === n ? 'true' : 'false'}">${n === 1 ? esc(tr('Fokus')) : esc(tr('Dua suara'))}</button>`).join('')}
            </div>
          </div>
          <label class="as-multi-pref-row as-multi-pref-toggle">
            <div><b>${esc(tr('Tanggapan antar-karakter'))}</b><small>${esc(tr('Otomatis saat dipanggil atau ada sudut pandang baru'))}</small></div>
            <input type="checkbox" data-as="toggle-silang-multi" ${stMulti.tanggapanSilang ? 'checked' : ''}>
          </label>
        </div>
        <p class="as-sheet-note as-grup-privasi">${esc(tr('Transkrip grup dibagikan ke peserta. Memori pribadi dan riwayat kompartemen Hira/tamu tetap terpisah.'))}</p>
      </div>
      <div class="as-sheet-foot">
        <span class="as-multi-mode-aktif">${esc(modeAktif.label)}</span>
        <button type="button" class="as-btn-ok" data-as="tutup-overlay">${esc(tr('Selesai'))}</button>
      </div>
    </section>
  </div>`;
}

function htmlAvatarGrup(pesertaKar = []) {
  return `<span class="as-group-avatars" aria-hidden="true">${pesertaKar.slice(0, 3).map(k =>
    `<span class="as-group-av" style="--as-ak:${esc(k.aksen || '#7EB8A4')}">${htmlAvatarKarakter(k, 'as-av-mini')}</span>`
  ).join('')}</span>`;
}

function htmlPanggungGrup(stMulti, semuaKar) {
  if (!stMulti.aktif) return '';
  const peserta = stMulti.peserta.map(id => semuaKar.find(k => k.id === id)).filter(Boolean);
  const info = infoModeGrup(stMulti.mode);
  return `<section class="as-group-stage" aria-label="${esc(tr('Peserta ruang grup'))}">
    <div class="as-group-stage-main">
      ${htmlAvatarGrup(peserta)}
      <div class="as-group-stage-txt">
        <b>${esc(info.label)} · ${esc(tr('{n} karakter', { n: peserta.length }))}</b>
        <small>${esc(tr('Saling membaca · satu percakapan'))}</small>
      </div>
    </div>
    <div class="as-group-members">
      ${peserta.map(k => `<button type="button" class="as-group-member" data-as="panggil-peserta" data-id="${esc(k.id)}" style="--as-ak:${esc(k.aksen || '#7EB8A4')}" title="${esc(tr('Panggil {nama}', { nama: k.nama }))}">
        <span class="as-group-dot"></span>${esc(k.nama)}
      </button>`).join('')}
      <button type="button" class="as-group-member as-group-all" data-as="panggil-semua">${esc(tr('Semua'))}</button>
    </div>
  </section>`;
}

function htmlKosongGrup(stMulti, semuaKar) {
  const peserta = stMulti.peserta.map(id => semuaKar.find(k => k.id === id)).filter(Boolean);
  const info = infoModeGrup(stMulti.mode);
  const saranGrup = [
    tr('Menurut kalian, kebiasaan kecil apa yang paling mengubah hari?'),
    tr('Diskusikan cara memulai proyek kreatif tanpa menunggu sempurna.'),
    tr('Aku sedang menimbang dua pilihan. Bantu lihat dari sisi berbeda.'),
  ];
  return `<section class="as-group-welcome">
    ${htmlAvatarGrup(peserta)}
    <div class="as-group-welcome-kicker">${esc(info.label)}</div>
    <h2>${esc(tr('Satu ruang, banyak cara berpikir.'))}</h2>
    <p>${esc(tr('Panggil nama siapa pun tanpa @, atau biarkan sutradara memilih suara yang paling relevan. Mereka membaca konteks yang sama dan dapat menanggapi satu sama lain.'))}</p>
    <div class="as-group-prompts">
      ${saranGrup.map(s => `<button type="button" data-as="kirim-cepat" data-teks="${esc(s)}">${esc(s)}</button>`).join('')}
    </div>
  </section>`;
}

export function renderAsisten() {
  const karakter = karakterAktif();
  const semuaKar = daftarKarakter();
  let stMulti = ambilStateMultiKarakter(semuaKar);
  if (stMulti.aktif) {
    pastikanSesiGrupAktif(stMulti);
    stMulti = ambilStateMultiKarakter(semuaKar);
  }
  const sesi = sesiAktifKomp(karakter, stMulti);
  const pref = ambilPrefAsisten();
  const stMesin = statusMesinLlm();
  const stWeb = ambilSetelanWeb();
  const lc = kumpulkanLivingContext(new Date(), {
    ...pref,
    panggilanUser: panggilanUserAmanUi(karakter, pref),
    pembicara: kompartemenAktif(karakter),
    ownerNama: karakter?.ownerBond?.aktif ? karakter.ownerBond.ownerNama : '',
  });
  const saran = saranCepatKontekstual(lc);
  const ekspresi = tentukanEkspresiKarakter({
    sedangProses,
    lc,
    pesanTerakhir: sesi.pesan[sesi.pesan.length - 1] || null,
  });
  const dikteAktif = sedangDikteSuara();
  const pesertaMulti = stMulti.aktif
    ? stMulti.peserta.map(id => karakterById(id)).filter(Boolean)
    : [];
  const namaPesertaMulti = pesertaMulti.map(k => k.nama).join(' · ');
  const infoModeAktif = infoModeGrup(stMulti.mode);
  const stBg = ambilSetelanBgChat();
  const bgPresetObj = PRESET_BG_CHAT.find(p => p.id === stBg.presetId);
  const latarKarBawaan = stBg.mode === 'bawaan' ? String(karakter.latarBawaan || '') : '';
  const urlBgCache = stBg.mode === 'media' ? ambilUrlBgTerCache() : '';
  const adaLatar = Boolean(
    latarKarBawaan
    || (stBg.mode === 'media' && stBg.adaMedia)
    || (stBg.mode === 'preset' && bgPresetObj?.grad),
  );
  const clsPage = ['as-page'];
  if (adaLatar) clsPage.push('as-has-bg');
  if (latarKarBawaan) clsPage.push('as-has-kar-bg');
  if (adaLatar && (latarKarBawaan || stBg.gelembungKaca)) clsPage.push('as-bg-kaca');
  const styleLatar = latarKarBawaan
    ? `--as-ak:${esc(karakter.aksen)};--as-bg-blur:0px`
    : `--as-ak:${esc(karakter.aksen)};--as-bg-blur:${stBg.blur}px;--as-bg-scrim:${(stBg.gelap / 100).toFixed(2)}`;

  return `<div class="${clsPage.join(' ')}" id="as-page" style="${styleLatar}">
    ${adaLatar ? `
      <div class="as-bg-layer" aria-hidden="true">
        ${latarKarBawaan
          ? `<img id="as-bg-img" class="as-bg-img as-bg-kar" src="${esc(latarKarBawaan)}" alt="" decoding="async">`
          : (stBg.mode === 'media'
            ? `<img id="as-bg-img" class="as-bg-img" data-as-bg-img="1" data-bg-loaded="${urlBgCache ? '1' : '0'}"${urlBgCache ? ` src="${esc(urlBgCache)}"` : ' style="opacity:0"'} alt="">`
            : `<div class="as-bg-grad" style="background:${esc(bgPresetObj.grad)}"></div>`)}
        <div class="as-bg-scrim${latarKarBawaan ? ' as-bg-scrim-kar' : ''}"></div>
      </div>
    ` : ''}
    <div class="as-ambient" aria-hidden="true"></div>
    <header class="as-topbar">
      <button type="button" class="as-id as-id-btn" data-as="${stMulti.aktif ? 'buka-multi-kar' : 'buka-pemilih-kar'}" title="${esc(stMulti.aktif ? tr('Atur ruang grup') : tr('Pilih atau ganti karakter'))}">
        ${stMulti.aktif ? htmlAvatarGrup(pesertaMulti) : `<span class="as-av-expr-wrap as-expr-${esc(ekspresi.id)}">
          ${htmlAvatarKarakter(karakter, 'as-av', ekspresi)}
          ${htmlBadgeEkspresi(ekspresi)}
        </span>`}
        <div class="as-id-txt">
          <div class="as-nama">${esc(stMulti.aktif ? tr('Grup: {nama}', { nama: namaPesertaMulti }) : karakter.nama)} <span class="as-caret" aria-hidden="true">▾</span></div>
          <div class="as-status">
            <span class="as-dot-live ${stWeb.modeWeb !== 'offline' ? 'as-dot-web' : ''}" aria-hidden="true"></span>
            <span>${esc(multiSedangBicara
              ? tr('{nama} sedang berbicara…', { nama: multiSedangBicara.nama })
              : (stMulti.aktif
                ? `${infoModeAktif.label} · ${tr('{n} di ruangan', { n: stMulti.peserta.length })}`
                : (sedangProses ? tr('Sedang berpikir...') : (stMesin.jenis === 'instan' ? tr('Offline Instan · 0 MB') : stMesin.label))))}</span>
          </div>
        </div>
      </button>
      <div class="as-top-acts">
        <button type="button" class="as-brain-pill ${stMesin.jenis === 'endpoint' ? 'cloud' : (stMesin.jenis === 'native' ? 'lokal' : '')}" data-as="buka-mesin-cepat" title="${esc(tr('Mesin AI & API'))}" aria-label="${esc(tr('Mesin AI & API'))}">
          ${ICO.mesin}
          <span>${esc(stMesin.jenis === 'endpoint' ? tr('Cloud') : (stMesin.jenis === 'native' ? tr('Lokal') : '0 MB'))}</span>
        </button>
        <button type="button" class="as-ico-btn" data-as="sesi-baru" title="${esc(tr('Obrolan Baru'))}" aria-label="${esc(tr('Obrolan Baru'))}">${ICO.baru}</button>
        <button type="button" class="as-ico-btn" data-as="buka-drawer" title="${esc(tr('Riwayat Obrolan'))}" aria-label="${esc(tr('Riwayat Obrolan'))}">${ICO.riwayat}</button>
        <button type="button" class="as-ico-btn" data-as="buka-setelan" title="${esc(tr('Karakter & Privasi'))}" aria-label="${esc(tr('Karakter & Privasi'))}">${ICO.menu}</button>
      </div>
    </header>

    ${stMulti.aktif ? htmlPanggungGrup(stMulti, semuaKar) : ''}
    <main class="as-feed" id="as-feed" aria-live="polite">
      ${(() => {
        if (!sesi.pesan.length) return stMulti.aktif ? htmlKosongGrup(stMulti, semuaKar) : htmlKosong(lc, pref, karakter, ekspresi);
        let idxAiAkhir = -1;
        for (let i = sesi.pesan.length - 1; i >= 0; i--) {
          if (sesi.pesan[i].peran !== 'user') { idxAiAkhir = i; break; }
        }
        return sesi.pesan.map((m, idx) => htmlPesan(m, karakter, { isTerakhirAi: idx === idxAiAkhir, ekspresi })).join('') + htmlStreamRow(karakter);
      })()}
    </main>

    <footer class="as-composer-wrap">
      ${htmlSlashPalette()}
      ${lampiranOcrAktif ? `
        <div class="as-ocr-pill" role="region" aria-label="${esc(tr('Lampiran Gambar OCR'))}">
          ${lampiranOcrAktif.pratinjauUrl ? `<img class="as-ocr-thumb" src="${esc(lampiranOcrAktif.pratinjauUrl)}" alt="">` : ''}
          <div class="as-ocr-info">
            <b>${esc(lampiranOcrAktif.namaBerkas)}</b>
            <small>${esc(lampiranOcrAktif.sedangBaca
              ? tr('Membaca teks gambar secara offline…')
              : tr('{n} kata terbaca (OCR lokal)', { n: lampiranOcrAktif.jumlahKata }))}</small>
          </div>
          ${!lampiranOcrAktif.sedangBaca ? `
            <div class="as-ocr-acts">
              ${stMesin.jenis === 'endpoint' && lampiranOcrAktif.pratinjauUrl ? `<button type="button" class="as-ocr-qbtn as-ocr-qbtn-vis" data-as="kirim-vision">${esc(tr('Analisa Vision'))}</button>` : ''}
              <button type="button" class="as-ocr-qbtn" data-as="kirim-ocr" data-mode="catatan">${esc(tr('Jadi Catatan'))}</button>
              <button type="button" class="as-ocr-qbtn" data-as="kirim-ocr" data-mode="tugas">${esc(tr('Ekstrak Tugas'))}</button>
            </div>
          ` : ''}
          <button type="button" class="as-ctx-pill-x" data-as="lepas-ocr" aria-label="${esc(tr('Hapus lampiran gambar'))}">×</button>
        </div>
      ` : ''}
      ${catatanKonteksAktif ? `
        <div class="as-ctx-pill" role="status">
          <span class="as-ctx-pill-txt">${esc(tr('Membahas catatan: {judul}', { judul: catatanKonteksAktif.judul }))}</span>
          <button type="button" class="as-ctx-pill-x" data-as="lepas-catatan-konteks" aria-label="${esc(tr('Lepas konteks catatan'))}">×</button>
        </div>
      ` : ''}
      ${sesi.pesan.length ? `
        <div class="as-chips-strip" role="list">
          ${(stMulti.aktif ? [
            { label: tr('Minta semua'), teks: 'Menurut kalian, ', isiSaja: true },
            { label: tr('Lanjutkan diskusi'), teks: tr('Lanjutkan diskusi kalian dari poin terakhir, saling menanggapi.'), isiSaja: false },
            { label: tr('Ringkas perbedaan'), teks: tr('Ringkas sudut pandang dan perbedaan pendapat kalian sejauh ini.'), isiSaja: false },
          ] : saran).map(s => `<button type="button" class="as-chip-mini" data-as="${s.isiSaja ? 'isi-input' : 'kirim-cepat'}" data-teks="${esc(s.teks)}">${esc(s.label)}</button>`).join('')}
        </div>
      ` : ''}
      <div class="as-composer ${paksaWebAktif ? 'as-composer-web' : ''}">
        <textarea id="as-input" class="as-input" rows="1" placeholder="${esc(paksaWebAktif ? tr('Cari di web…') : (stMulti.aktif ? tr('Kirim ke grup — panggil nama tanpa @…') : tr('Kirim pesan ke {nama} atau ketik / …', { nama: karakter.nama })))}" aria-label="${esc(tr('Tulis pesan untuk Asisten Hara'))}"></textarea>
        <div class="as-comp-bar">
          <div class="as-comp-left">
            <button type="button" class="as-comp-btn ${slashTerbuka ? 'on' : ''}" id="as-btn-slash" data-as="toggle-slash" title="${esc(tr('Perintah Cepat AI (/)'))}" aria-label="${esc(tr('Perintah Cepat AI (/)'))}" aria-pressed="${slashTerbuka ? 'true' : 'false'}">${ICO.slash}</button>
            <button type="button" class="as-comp-btn ${paksaWebAktif ? 'on' : (stWeb.modeWeb !== 'offline' ? 'siap' : '')}" id="as-btn-web" data-as="toggle-web" title="${esc(paksaWebAktif ? tr('Cari Web aktif untuk pesan ini') : tr('Cari Web (Mode Online Opsional)'))}" aria-label="${esc(tr('Cari Web'))}" aria-pressed="${paksaWebAktif ? 'true' : 'false'}">${ICO.web}</button>
            <button type="button" class="as-comp-btn ${lampiranOcrAktif ? 'on' : ''}" id="as-btn-ocr" data-as="pilih-gambar-ocr" title="${esc(tr('Lampirkan gambar & baca teks (OCR offline)'))}" aria-label="${esc(tr('Lampirkan gambar & baca teks'))}">${ICO.gambar}</button>
            <button type="button" class="as-comp-btn ${stMulti.aktif ? 'on' : ''}" id="as-btn-multi" data-as="buka-multi-kar" title="${esc(tr('Ruang Multi-Karakter'))}" aria-label="${esc(tr('Ruang Multi-Karakter'))}" aria-pressed="${stMulti.aktif ? 'true' : 'false'}">${ICO.grup}</button>
            <input type="file" accept="image/*" id="as-ocr-file" class="as-sr-file">
          </div>
          <div class="as-comp-right">
            <button type="button" class="as-comp-btn" id="as-btn-voice-mode" data-as="buka-mode-suara" title="${esc(tr('Mode Obrolan Suara'))}" aria-label="${esc(tr('Mode Obrolan Suara'))}">${ICO.suaraMode}</button>
            <button type="button" class="as-comp-btn ${dikteAktif ? 'rec' : ''}" id="as-btn-mic" data-as="dikte-suara" title="${esc(dikteAktif ? tr('Hentikan rekaman suara') : tr('Dikte pesan dengan suara'))}" aria-label="${esc(tr('Dikte pesan dengan suara'))}" aria-pressed="${dikteAktif ? 'true' : 'false'}">${ICO.mic}</button>
            ${sedangProses
              ? `<button type="button" class="as-send as-send-stop" id="as-stop" data-as="stop-generasi" title="${esc(tr('Hentikan generasi'))}" aria-label="${esc(tr('Hentikan generasi'))}">${ICO.stop}</button>`
              : `<button type="button" class="as-send" id="as-send" data-as="kirim" aria-label="${esc(tr('Kirim pesan'))}">${ICO.kirim}</button>`}
          </div>
        </div>
      </div>
    </footer>

    ${htmlDrawer(sesi, karakter)}
    ${htmlSetelan(pref, karakter)}
    ${htmlPemilihKarakter(karakter)}
    ${multiModalTerbuka ? htmlModalMultiKarakter(semuaKar, stMulti) : ''}
    ${htmlModalAjari(sesi)}
    ${htmlModalAuthorsNoteSesi(sesi, karakter)}
    ${htmlModalAutoMemory()}
    ${htmlModalSimpanCatatan(sesi, karakter)}
  </div>`;
}

function apakahSilkAktif(pref = null) {
  const p = pref || ambilPrefAsisten();
  return typeof requestAnimationFrame === 'function'
    && normalisasiModeAnimasi(p.animasiTeks) !== 'instan'
    && !apakahKurangiAnimasiGerak();
}

function hentikanSemuaReveal({ selesaikan = false } = {}) {
  if (revealStreamCtrl) {
    if (selesaikan) revealStreamCtrl.selesaikanSekarang();
    else revealStreamCtrl.batalkan();
    revealStreamCtrl = null;
  }
  if (revealFinalCtrl) {
    if (selesaikan) revealFinalCtrl.selesaikanSekarang();
    else revealFinalCtrl.batalkan();
    revealFinalCtrl = null;
  }
  pendingRevealMsg = null;
}

function gulirKeBawah({ paksa = false, halus = false } = {}) {
  if (!paksa && !autoScrollLengket) return;
  const feed = document.getElementById('as-feed');
  if (!feed) return;
  const target = feed.scrollHeight;
  if (halus && typeof feed.scrollTo === 'function') {
    try { feed.scrollTo({ top: target, behavior: 'smooth' }); return; } catch {}
  }
  feed.scrollTop = target;
}

function hidrasiMediaChatDom() {
  const page = document.getElementById('as-page');
  if (!page) return;
  hidrasiAvatarMediaDom(page);
  const bgImgs = page.querySelectorAll('img[data-as-bg-img="1"]');
  if (!bgImgs.length) return;
  const perluMuat = Array.from(bgImgs).some(im => im.dataset.bgLoaded !== '1');
  if (!perluMuat) return;
  muatUrlBgChat().then(url => {
    if (!url) return;
    document.querySelectorAll('#as-page img[data-as-bg-img="1"]').forEach(im => {
      im.src = url;
      im.dataset.bgLoaded = '1';
      im.style.opacity = '';
    });
  }).catch(() => {});
}

export function segarLayarAsisten({ fokusInput = false } = {}) {
  const w = document.getElementById('wrap');
  if (!w || !document.getElementById('as-page')) return;
  const inputLama = document.getElementById('as-input');
  const draf = inputLama ? inputLama.value : '';
  const sheetBodyLama = document.querySelector('#as-page .as-sheet-body');
  const scrollSheet = sheetBodyLama ? sheetBodyLama.scrollTop : 0;
  /* Rekam posisi gulir #as-feed sebelum DOM dibangun ulang agar tidak melompat ke atas (0) lalu turun lagi */
  const feedLama = document.getElementById('as-feed');
  const scrollFeedLama = feedLama ? feedLama.scrollTop : 0;
  const sedangDiBawah = feedLama
    ? (feedLama.scrollHeight - feedLama.scrollTop - feedLama.clientHeight) < 84
    : autoScrollLengket;
  if (feedLama && !sedangProses) autoScrollLengket = sedangDiBawah;

  w.innerHTML = renderAsisten();
  userEnterMsgId = '';
  const inputBaru = document.getElementById('as-input');
  if (inputBaru && draf) {
    inputBaru.value = draf;
    sesuaikanTinggiInput(inputBaru);
  }
  const sheetBodyBaru = document.querySelector('#as-page .as-sheet-body');
  if (sheetBodyBaru && scrollSheet > 0) sheetBodyBaru.scrollTop = scrollSheet;

  /* Pulihkan posisi gulir secara instan SEBELUM frame pertama dicat (tanpa lompat ke atas) */
  const feedBaru = document.getElementById('as-feed');
  if (feedBaru) {
    feedBaru.scrollTop = autoScrollLengket ? feedBaru.scrollHeight : scrollFeedLama;
  }

  /* Transisi crossfade halus pada avatar header saat karakter / ekspresi berganti */
  const avHdr = document.querySelector('#as-page .as-hd .as-av-expr-wrap');
  const kHdr = karakterAktif();
  const kunciAvBaru = `${kHdr?.id || ''}:${avHdr?.className || ''}`;
  if (avHdr && kunciAvatarHeaderTerakhir && kunciAvatarHeaderTerakhir !== kunciAvBaru) {
    avHdr.classList.add('as-av-swap');
  }
  kunciAvatarHeaderTerakhir = kunciAvBaru;

  /* Hidupkan kembali reveal streaming atau mulai reveal pesan AI terbaru secara mulus */
  const prefAktif = ambilPrefAsisten();
  if (sedangProses && drafStream && apakahSilkAktif(prefAktif)) {
    const streamEl = document.getElementById('as-stream-body');
    if (streamEl) {
      if (revealStreamCtrl) revealStreamCtrl.batalkan();
      revealStreamCtrl = buatPengontrolReveal({
        elemen: streamEl,
        renderMarkdown: t => renderTeksAman(t),
        mode: prefAktif.animasiTeks,
        labelFaseAwal: drafStream.fase === 'memuat'
          ? tr('Memuat model...')
          : (drafStream.fase === 'memproses' ? tr('Membaca konteks...') : (drafStream.fase || '')),
        onTickScroll: () => gulirKeBawah(),
      });
      if (drafStream.teks) {
        revealStreamCtrl.dorongTarget(drafStream.teks, { selesai: false });
      }
    }
  } else if (pendingRevealMsg) {
    const infoRev = pendingRevealMsg;
    pendingRevealMsg = null;
    const revEl = document.getElementById(`as-reveal-body-${infoRev.id}`);
    if (revEl && apakahSilkAktif(prefAktif)) {
      if (revealFinalCtrl) revealFinalCtrl.batalkan();
      revealFinalCtrl = buatPengontrolReveal({
        elemen: revEl,
        renderMarkdown: t => renderTeksAman(t),
        mode: prefAktif.animasiTeks,
        onTickScroll: () => gulirKeBawah(),
        onSelesai: () => {
          revealFinalCtrl = null;
          gulirKeBawah();
        },
      });
      revealFinalCtrl.lanjutkanDari(revEl, infoRev.teks, infoRev.sudahTampil || 0);
    } else if (revEl) {
      revEl.innerHTML = renderTeksAman(infoRev.teks);
      revEl.closest('.as-row')?.classList.remove('as-msg-revealing');
    }
  }

  gulirKeBawah();
  pasangEventInput();
  hidrasiMediaChatDom();
  if (fokusInput && inputBaru) inputBaru.focus();
}

function sesuaikanTinggiInput(el) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = Math.min(132, Math.max(40, el.scrollHeight)) + 'px';
}

function jadwalkanPerbaruiStreamDom() {
  if (typeof requestAnimationFrame !== 'function') {
    perbaruiStreamDom();
    return;
  }
  if (rafStreamId) return;
  rafStreamId = requestAnimationFrame(() => {
    rafStreamId = 0;
    perbaruiStreamDom();
  });
}

function perbaruiStreamDom() {
  const row = document.getElementById('as-stream-row');
  if (!row || !drafStream) return;
  const bubble = row.querySelector('.as-bubble-stream');
  if (!bubble) return;
  const pem = drafStream.pemikiran || '';
  const txt = drafStream.teks || '';
  const bp = !!drafStream.sedangBerpikir;
  let thinkEl = document.getElementById('as-stream-think');
  if (pem && !thinkEl) {
    bubble.insertAdjacentHTML(
      'afterbegin',
      `<details class="as-think-box" ${bp ? 'open' : ''}><summary>${esc(bp ? tr('Sedang berpikir...') : tr('Proses Berpikir'))}</summary><div class="as-think-isi" id="as-stream-think"></div></details>`,
    );
    thinkEl = document.getElementById('as-stream-think');
  }
  if (thinkEl) {
    thinkEl.innerHTML = renderTeksAman(pem);
    const sum = thinkEl.parentElement?.querySelector('summary');
    if (sum) sum.textContent = bp ? tr('Sedang berpikir...') : tr('Proses Berpikir');
  }
  const bodyEl = document.getElementById('as-stream-body');
  if (bodyEl) {
    const fase = drafStream.fase || '';
    const labelFase = fase === 'memuat'
      ? tr('Memuat model...')
      : (fase === 'memproses' ? tr('Membaca konteks...') : fase);
    const prefAktif = ambilPrefAsisten();
    if (apakahSilkAktif(prefAktif)) {
      if (!revealStreamCtrl) {
        revealStreamCtrl = buatPengontrolReveal({
          elemen: bodyEl,
          renderMarkdown: t => renderTeksAman(t),
          mode: prefAktif.animasiTeks,
          labelFaseAwal: labelFase,
          onTickScroll: () => gulirKeBawah(),
        });
      }
      revealStreamCtrl.dorongTarget(txt, { selesai: false, faseBaru: labelFase });
      return;
    }
    const placeholder = labelFase
      ? `<span class="as-stream-fase"><span class="as-typing-dots"><i></i><i></i><i></i></span> <span>${esc(labelFase)}</span></span>`
      : `<span class="as-typing-dots"><i></i><i></i><i></i></span>`;
    bodyEl.innerHTML = txt ? renderTeksAman(txt) : placeholder;
  }
  gulirKeBawah();
}

async function eksekusiSlashCommand(cmdObj) {
  if (!cmdObj || sedangProses) return '';
  slashTerbuka = false;
  slashFilter = '';
  if (cmdObj.prompt) {
    return kirimPesanPengguna(cmdObj.prompt);
  }
  const sesi = sesiAktifKomp();
  hentikanSemuaReveal({ selesaikan: true });
  autoScrollLengket = true;
  const msgUserCmd = tambahPesan(sesi.id, { peran: 'user', teks: `${cmdObj.cmd} — ${tr(cmdObj.label)}` });
  userEnterMsgId = msgUserCmd?.id || '';
  const inputEl = document.getElementById('as-input');
  if (inputEl) inputEl.value = '';
  const res = await jalankanTool(cmdObj.tool, cmdObj.args || {}, {
    konfirmasiDestruktif: ambilPrefAsisten().konfirmasiDestruktif !== false,
    ctx: { pembicara: kompartemenAktif() },
  });
  const msgAiCmd = tambahPesan(sesi.id, {
    peran: 'assistant',
    teks: res?.teks || tr('Selesai dijalankan.'),
    sumber: 'aksi',
    toolDipakai: cmdObj.tool,
    jejakLangkah: [{ tool: cmdObj.tool, ok: !!res?.ok }],
    aksi: res?.aksi || [],
    konfirmasi: res?.konfirmasi || null,
  });
  if (msgAiCmd && msgAiCmd.teks && apakahSilkAktif(ambilPrefAsisten())) {
    pendingRevealMsg = { id: msgAiCmd.id, teks: msgAiCmd.teks, sudahTampil: 0 };
  }
  segarLayarAsisten();
  return res?.teks || '';
}

/* Satu penjawab untuk seluruh mode grup: selalu memakai persona karakter yang
   bersangkutan, tetapi membaca transkrip dan konteks grup yang sama. */
function buatPenjawabGrup({
  teksUser,
  sesi,
  riwayatSebelum,
  pakaiWeb = false,
  ctxCatatan = null,
  lampiranVision = null,
  modeVoice = false,
  onPesan = null,
}) {
  return async (kar, konteksGrup, _balasanSebelumnya, meta = {}) => {
    const h = await prosesPesanHybrid(teksUser, {
      riwayatPesan: (riwayatSebelum || []).slice(-8),
      karakter: kar,
      konteksGrup,
      izinkanAksi: meta.bolehTool !== false,
      paksaWeb: pakaiWeb,
      catatanKonteks: ctxCatatan,
      authorsNoteSesi: sesi.authorsNoteSesi || null,
      moodSesi: sesi.moodSesi || '',
      gambarUrls: lampiranVision,
      pembicara: kompartemenAktif(kar),
      modeVoice,
      onStatus: (fase, info) => {
        const labelFase = fase === 'agen' && info?.tool
          ? tr('Langkah {n} · Menjalankan {tool}…', { n: info.langkah || 1, tool: info.tool })
          : fase;
        if (!drafStream) drafStream = { teks: '', pemikiran: '', sedangBerpikir: false, fase: labelFase };
        else drafStream.fase = labelFase;
        jadwalkanPerbaruiStreamDom();
      },
      onStream: ev => {
        drafStream = { ...ev, fase: '' };
        jadwalkanPerbaruiStreamDom();
      },
    });
    if (!h.teks) return '';
    const msg = tambahPesan(sesi.id, {
      peran: 'assistant',
      teks: h.teks,
      pemikiran: h.pemikiran || '',
      sumber: h.sumber || 'instan',
      toolDipakai: h.toolDipakai || '',
      jejakLangkah: h.jejakLangkah || [],
      alasanBerhenti: h.alasanBerhenti || '',
      hasilParsial: !!h.hasilParsial,
      klaimTanpaBukti: h.klaimTanpaBukti || '',
      aura: h.aura || '',
      bukti: h.bukti, recall: h.recall, aksi: h.aksi || [],
      sumberWeb: h.sumberWeb || [],
      konfirmasi: h.konfirmasi || null,
      ok: h.ok,
      konteksSumber: h.konteksSumber || null,
      tokensPerSec: h.tokensPerSec || 0,
      karakterId: kar.id,
      karakterNama: kar.nama,
      menanggapiId: meta.menanggapiId || '',
      menanggapiNama: meta.menanggapiNama || '',
      modeGrup: meta.mode || '',
    });
    if (typeof onPesan === 'function') onPesan(msg, kar, meta);
    segarLayarAsisten();
    return h.teks;
  };
}

export async function kirimPesanPengguna(teksMasuk, { paksaWeb = false, gambarUrls = null, modeVoice = false } = {}) {
  let teks = String(teksMasuk || '').trim();
  slashTerbuka = false;
  slashFilter = '';

  const karAktif = karakterAktif();

  /* Deteksi Slash Command (/pagi, /slowed, /8d, /timeblock, dll.) */
  if (teks.startsWith('/')) {
    const tokenCmd = teks.split(/\s+/)[0].toLowerCase();
    const cocokCmd = SLASH_COMMANDS.find(c => c.cmd === tokenCmd);
    if (cocokCmd) {
      return eksekusiSlashCommand(cocokCmd);
    }
  }

  let lampiranVision = gambarUrls;
  if (!lampiranVision && lampiranOcrAktif && !lampiranOcrAktif.sedangBaca) {
    if (!teks) teks = susunPromptDariOcr(lampiranOcrAktif, { mode: 'diskusi' });
    else teks = susunPromptDariOcr(lampiranOcrAktif, { instruksi: teks, mode: 'diskusi' });
  }
  if (!teks || sedangProses) return;
  lampiranOcrAktif = null;
  if (sedangDikteSuara()) hentikanDikteSuara();
  const pakaiWeb = Boolean(paksaWeb || paksaWebAktif);
  const ctxCatatan = catatanKonteksAktif ? { ...catatanKonteksAktif } : null;
  paksaWebAktif = false;

  const semuaKar = daftarKarakter();
  let stMulti = ambilStateMultiKarakter(semuaKar);
  let sesiGrup = null;
  if (stMulti.aktif) {
    sesiGrup = pastikanSesiGrupAktif(stMulti);
    stMulti = ambilStateMultiKarakter(semuaKar);
  }
  const sesi = sesiGrup || sesiAktifKomp(karAktif, stMulti);
  const komp = sesi.kompartemen || kompartemenAktif(karAktif);
  if (karAktif.ownerBond?.aktif && komp === 'ordinary') {
    catatInteraksiFamiliarity(karAktif.id);
  }

  hentikanSemuaReveal({ selesaikan: true });
  autoScrollLengket = true;
  sedangProses = true;
  multiStopDiminta = false;
  drafStream = { teks: '', pemikiran: '', sedangBerpikir: false, fase: '' };
  const riwayatSebelum = sesi.pesan.slice();
  const msgUser = tambahPesan(sesi.id, { peran: 'user', teks });
  userEnterMsgId = msgUser?.id || '';
  const inputEl = document.getElementById('as-input');
  if (inputEl) inputEl.value = '';
  segarLayarAsisten();

  let pesanBaru = null;
  try {
    if (stMulti.aktif && stMulti.peserta.length >= MIN_PESERTA_MULTI) {
      const pesertaKar = stMulti.peserta.map(id => karakterById(id)).filter(Boolean);
      await eksekusiBalasanMultiKarakter(teks, {
        pesertaKarakter: pesertaKar,
        riwayat: riwayatSebelum,
        maksGiliran: stMulti.maksGiliran,
        mode: stMulti.mode,
        tanggapanSilang: stMulti.tanggapanSilang,
        jawabSatuKarakter: buatPenjawabGrup({
          teksUser: teks,
          sesi,
          riwayatSebelum,
          pakaiWeb,
          ctxCatatan,
          lampiranVision,
          modeVoice,
          onPesan: msg => { pesanBaru = msg; },
        }),
        onMulaiBicara: (kar, meta) => {
          multiSedangBicara = {
            id: kar.id,
            nama: kar.nama,
            ronde: meta.ronde,
            menanggapiNama: meta.menanggapiNama,
          };
          drafStream = { teks: '', pemikiran: '', sedangBerpikir: false, fase: 'memproses' };
          segarLayarAsisten();
        },
        onSelesaiBicara: () => {
          multiSedangBicara = null;
          drafStream = null;
        },
        onGalatBicara: (kar, err) => {
          multiSedangBicara = null;
          drafStream = null;
          toast(tr('Gagal menyiapkan respons {nama}.', { nama: kar.nama }));
        },
        harusBerhenti: () => multiStopDiminta,
      });
      return pesanBaru?.teks || '';
    }

    const hasil = await prosesPesanHybrid(teks, {
      riwayatPesan: riwayatSebelum,
      paksaWeb: pakaiWeb,
      catatanKonteks: ctxCatatan,
      authorsNoteSesi: sesi.authorsNoteSesi || null,
      moodSesi: sesi.moodSesi || '',
      gambarUrls: lampiranVision,
      pembicara: komp,
      modeVoice,
      onStatus: (fase, info) => {
        const labelFase = fase === 'agen' && info?.tool
          ? tr('Langkah {n} · Menjalankan {tool}…', { n: info.langkah || 1, tool: info.tool })
          : fase;
        if (!drafStream) drafStream = { teks: '', pemikiran: '', sedangBerpikir: false, fase: labelFase };
        else drafStream.fase = labelFase;
        jadwalkanPerbaruiStreamDom();
      },
      onStream: ev => {
        drafStream = { ...ev, fase: '' };
        jadwalkanPerbaruiStreamDom();
      },
    });
    if (hasil.catatanFallback) {
      toast(`${tr('LLM beralih ke 0 MB')}: ${hasil.catatanFallback}`);
    }
    if (hasil.teks) {
      pesanBaru = tambahPesan(sesi.id, {
        peran: 'assistant',
        teks: hasil.teks,
        pemikiran: hasil.pemikiran || '',
        sumber: hasil.sumber || 'instan',
        toolDipakai: hasil.toolDipakai || '',
        jejakLangkah: hasil.jejakLangkah || [],
        alasanBerhenti: hasil.alasanBerhenti || '',
        hasilParsial: !!hasil.hasilParsial,
        klaimTanpaBukti: hasil.klaimTanpaBukti || '',
        aura: hasil.aura || '',
        bukti: hasil.bukti, recall: hasil.recall, aksi: hasil.aksi || [],
        sumberWeb: hasil.sumberWeb || [],
        konfirmasi: hasil.konfirmasi || null,
        ok: hasil.ok,
        konteksSumber: hasil.konteksSumber || null,
        tokensPerSec: hasil.tokensPerSec || 0,
      });
    }
    if (hasil.segarLayar) {
      sedangProses = false;
      drafStream = null;
      hentikanSemuaReveal();
      go('asisten', { segar: true });
      return hasil.teks || '';
    }
  } finally {
    const sudahTampilStream = revealStreamCtrl ? revealStreamCtrl.status().panjangTampil : 0;
    const teksStream = drafStream?.teks || '';
    if (revealStreamCtrl) {
      revealStreamCtrl.batalkan();
      revealStreamCtrl = null;
    }
    if (pesanBaru && pesanBaru.teks && apakahSilkAktif(ambilPrefAsisten())) {
      const cocokPrefix = teksStream && pesanBaru.teks.startsWith(teksStream.slice(0, 16));
      pendingRevealMsg = {
        id: pesanBaru.id,
        teks: pesanBaru.teks,
        sudahTampil: cocokPrefix ? sudahTampilStream : 0,
      };
    }
    sedangProses = false;
    drafStream = null;
    multiSedangBicara = null;
    multiStopDiminta = false;
    segarLayarAsisten();
  }

  /* Auto-bacakan suara lokal bila diaktifkan untuk karakter ini — perbarui ikon tombol
     bicara tanpa me-render ulang seluruh DOM agar animasi reveal pesan terbaru tidak terputus */
  if (pesanBaru && pesanBaru.teks) {
    const kar = karakterById(pesanBaru.karakterId) || karakterAktif();
    const stSuara = ambilSetelanSuara(kar.id);
    if (stSuara.autoBacakan) {
      const tandaiTombolSuara = aktif => {
        document.querySelectorAll(`[data-as="baca-tts"][data-msg="${pesanBaru.id}"]`).forEach(btn => {
          btn.classList.toggle('aktif', !!aktif);
          btn.setAttribute('aria-pressed', aktif ? 'true' : 'false');
        });
      };
      tandaiTombolSuara(true);
      bacakanTeks(pesanBaru.teks, {
        karakterId: kar.id,
        msgId: pesanBaru.id,
        onSelesai: () => tandaiTombolSuara(false),
      }).catch(() => tandaiTombolSuara(false));
    }
  }
  return pesanBaru?.teks || '';
}

/* Minta satu rekan menanggapi pesan tertentu tanpa membuat pesan pengguna palsu. */
async function mintaTanggapanUntukPesan(msgId) {
  if (sedangProses) return;
  const stMulti = ambilStateMultiKarakter(daftarKarakter());
  if (!stMulti.aktif) return;
  const sesi = sesiAktifKomp(karakterAktif(), stMulti);
  const idx = sesi.pesan.findIndex(m => m.id === msgId);
  if (idx < 0) return;
  const sumber = sesi.pesan[idx];
  if (!sumber?.karakterId) return;
  const pertanyaanAsal = cariPertanyaanSebelum(sesi, msgId);
  if (deteksiSinyalKrisis(pertanyaanAsal || sumber.teks).aktif || sumber.sumber === 'keselamatan') return;
  const pesertaKar = stMulti.peserta.map(id => karakterById(id)).filter(Boolean);
  const target = pesertaKar.find(k => k.id !== sumber.karakterId && k.id !== karakterAktif().id)
    || pesertaKar.find(k => k.id !== sumber.karakterId);
  if (!target) return;

  const riwayatSebelum = sesi.pesan.slice(0, idx + 1);
  const arah = `Tanggapi langsung pesan ${sumber.karakterNama || 'rekan'} berikut dengan sudut pandangmu: "${String(sumber.teks || '').slice(0, 800)}"`;
  hentikanSemuaReveal({ selesaikan: true });
  autoScrollLengket = true;
  sedangProses = true;
  multiStopDiminta = false;
  drafStream = { teks: '', pemikiran: '', sedangBerpikir: false, fase: '' };
  let pesanBaru = null;
  segarLayarAsisten();

  try {
    await eksekusiBalasanMultiKarakter('', {
      pesertaKarakter: pesertaKar,
      riwayat: riwayatSebelum,
      maksGiliran: 1,
      mode: stMulti.mode,
      tanggapanSilang: false,
      arah,
      pembicaraPaksa: [target],
      menanggapiAwal: { karakterId: sumber.karakterId, nama: sumber.karakterNama || '' },
      bolehToolAwal: false,
      jawabSatuKarakter: buatPenjawabGrup({
        teksUser: `Minta ${target.nama} menanggapi pesan ${sumber.karakterNama || 'rekan'} di grup.`,
        sesi,
        riwayatSebelum,
        onPesan: msg => { pesanBaru = msg; },
      }),
      onMulaiBicara: (kar, meta) => {
        multiSedangBicara = { id: kar.id, nama: kar.nama, ronde: meta.ronde, menanggapiNama: meta.menanggapiNama };
        drafStream = { teks: '', pemikiran: '', sedangBerpikir: false, fase: 'memproses' };
        segarLayarAsisten();
      },
      onSelesaiBicara: () => { multiSedangBicara = null; drafStream = null; },
      onGalatBicara: kar => {
        multiSedangBicara = null;
        drafStream = null;
        toast(tr('Gagal menyiapkan respons {nama}.', { nama: kar.nama }));
      },
      harusBerhenti: () => multiStopDiminta,
    });
  } finally {
    if (revealStreamCtrl) { revealStreamCtrl.batalkan(); revealStreamCtrl = null; }
    sedangProses = false;
    drafStream = null;
    multiSedangBicara = null;
    multiStopDiminta = false;
    segarLayarAsisten();
  }
  if (pesanBaru?.teks && apakahSilkAktif(ambilPrefAsisten())) {
    pendingRevealMsg = { id: pesanBaru.id, teks: pesanBaru.teks, sudahTampil: 0 };
    segarLayarAsisten();
  }
}

/* Fase 6.2 — Regenerate jawaban AI menjadi varian baru (Swipe ◀ 1/N ▶) */
export async function regenerasiPesanAi(msgId) {
  if (sedangProses) return;
  const karAktif = karakterAktif();
  const stMulti = ambilStateMultiKarakter(daftarKarakter());
  const sesi = sesiAktifKomp(karAktif, stMulti);
  const idx = sesi.pesan.findIndex(m => m.id === msgId);
  if (idx < 0) return;
  const msg = sesi.pesan[idx];
  if (msg.peran === 'user') return;

  let idxUser = -1;
  for (let i = idx - 1; i >= 0; i--) {
    if (sesi.pesan[i].peran === 'user') { idxUser = i; break; }
  }
  const pertanyaan = idxUser >= 0 ? sesi.pesan[idxUser].teks : '';
  if (!pertanyaan) return;

  const karPesan = karakterById(msg.karakterId) || karAktif;
  const komp = kompartemenAktif(karPesan);
  const riwayatSebelum = idxUser >= 0 ? sesi.pesan.slice(0, idxUser) : sesi.pesan.slice(0, idx);
  const variasiKe = Array.isArray(msg.varians) ? msg.varians.length : 1;
  const pesertaIds = sesi.grup?.peserta || (stMulti.aktif ? stMulti.peserta : []);
  const pesertaKar = pesertaIds.map(id => karakterById(id)).filter(Boolean);
  const konteksGrup = pesertaKar.length >= MIN_PESERTA_MULTI
    ? susunKonteksGrup(karPesan, pesertaKar, [], {
      riwayat: riwayatSebelum,
      teksUser: pertanyaan,
      mode: sesi.grup?.mode || stMulti.mode,
      arah: 'Tulis ulang jawabanmu dengan sudut pandang yang sama kuat tetapi tidak menyalin kalimat sebelumnya.',
    })
    : '';

  hentikanSemuaReveal({ selesaikan: true });
  autoScrollLengket = true;
  sedangProses = true;
  drafStream = { teks: '', pemikiran: '', sedangBerpikir: false };
  if (pesertaKar.length >= MIN_PESERTA_MULTI) {
    multiSedangBicara = { id: karPesan.id, nama: karPesan.nama, ronde: 1, menanggapiNama: '' };
  }
  segarLayarAsisten();

  try {
    const hasil = await prosesPesanHybrid(pertanyaan, {
      riwayatPesan: riwayatSebelum,
      karakter: karPesan,
      konteksGrup,
      izinkanAksi: !konteksGrup,
      catatanKonteks: catatanKonteksAktif ? { ...catatanKonteksAktif } : null,
      authorsNoteSesi: sesi.authorsNoteSesi || null,
      moodSesi: sesi.moodSesi || '',
      mode: 'regenerate',
      variasiKe,
      pembicara: komp,
      onStream: ev => {
        drafStream = ev;
        jadwalkanPerbaruiStreamDom();
      },
    });
    if (hasil.teks) {
      tambahVarianPesan(sesi.id, msg.id, {
        teks: hasil.teks,
        pemikiran: hasil.pemikiran || '',
        sumber: hasil.sumber || 'instan',
        toolDipakai: hasil.toolDipakai || '',
        jejakLangkah: hasil.jejakLangkah || [],
        alasanBerhenti: hasil.alasanBerhenti || '',
        hasilParsial: !!hasil.hasilParsial,
        klaimTanpaBukti: hasil.klaimTanpaBukti || '',
        aura: hasil.aura || '',
        bukti: hasil.bukti, recall: hasil.recall, aksi: hasil.aksi || [],
        sumberWeb: hasil.sumberWeb || [],
        konfirmasi: hasil.konfirmasi || null,
        ok: hasil.ok,
        konteksSumber: hasil.konteksSumber || null,
        tokensPerSec: hasil.tokensPerSec || 0,
      });
      if (apakahSilkAktif(ambilPrefAsisten())) {
        const sudahTampil = revealStreamCtrl ? revealStreamCtrl.status().panjangTampil : 0;
        const cocokPrefix = (drafStream?.teks || '') && hasil.teks.startsWith((drafStream?.teks || '').slice(0, 16));
        pendingRevealMsg = { id: msg.id, teks: hasil.teks, sudahTampil: cocokPrefix ? sudahTampil : 0 };
      }
    }
  } finally {
    if (revealStreamCtrl) { revealStreamCtrl.batalkan(); revealStreamCtrl = null; }
    sedangProses = false;
    drafStream = null;
    multiSedangBicara = null;
    segarLayarAsisten();
  }
}

/* Fase 6.2 — Continue (Lanjutkan jawaban AI terakhir) */
export async function lanjutkanPesanAi(msgId) {
  if (sedangProses) return;
  const karAktif = karakterAktif();
  const stMulti = ambilStateMultiKarakter(daftarKarakter());
  const sesi = sesiAktifKomp(karAktif, stMulti);
  const idx = sesi.pesan.findIndex(m => m.id === msgId);
  if (idx < 0) return;
  const msg = sesi.pesan[idx];
  if (msg.peran === 'user') return;
  const karPesan = karakterById(msg.karakterId) || karAktif;
  const komp = kompartemenAktif(karPesan);

  let idxUser = -1;
  for (let i = idx - 1; i >= 0; i--) {
    if (sesi.pesan[i].peran === 'user') { idxUser = i; break; }
  }
  const pertanyaan = idxUser >= 0 ? sesi.pesan[idxUser].teks : '';
  const riwayatSebelum = idxUser >= 0 ? sesi.pesan.slice(0, idxUser) : sesi.pesan.slice(0, idx);
  const pesertaIds = sesi.grup?.peserta || (stMulti.aktif ? stMulti.peserta : []);
  const pesertaKar = pesertaIds.map(id => karakterById(id)).filter(Boolean);
  const konteksGrup = pesertaKar.length >= MIN_PESERTA_MULTI
    ? susunKonteksGrup(karPesan, pesertaKar, [], {
      riwayat: riwayatSebelum,
      teksUser: pertanyaan,
      mode: sesi.grup?.mode || stMulti.mode,
      arah: 'Lanjutkan jawabanmu sendiri tanpa mengambil alih suara rekan.',
    })
    : '';

  hentikanSemuaReveal({ selesaikan: true });
  autoScrollLengket = true;
  sedangProses = true;
  drafStream = { teks: '', pemikiran: '', sedangBerpikir: false };
  if (pesertaKar.length >= MIN_PESERTA_MULTI) {
    multiSedangBicara = { id: karPesan.id, nama: karPesan.nama, ronde: 1, menanggapiNama: '' };
  }
  segarLayarAsisten();

  try {
    const hasil = await prosesPesanHybrid(pertanyaan, {
      riwayatPesan: riwayatSebelum,
      karakter: karPesan,
      konteksGrup,
      izinkanAksi: !konteksGrup,
      authorsNoteSesi: sesi.authorsNoteSesi || null,
      moodSesi: sesi.moodSesi || '',
      mode: 'continue',
      teksSebelum: msg.teks,
      pembicara: komp,
      onStream: ev => {
        drafStream = ev;
        jadwalkanPerbaruiStreamDom();
      },
    });
    if (hasil.teks) {
      const pAwal = pecahGrafemSederhana(msg.teks).length;
      const lanjut = lanjutkanIsiPesan(sesi.id, msg.id, hasil.teks, { tokensPerSec: hasil.tokensPerSec || 0 });
      if (lanjut && apakahSilkAktif(ambilPrefAsisten())) {
        pendingRevealMsg = { id: msg.id, teks: lanjut.teks || `${msg.teks}${hasil.teks}`, sudahTampil: pAwal };
      }
    }
  } finally {
    if (revealStreamCtrl) { revealStreamCtrl.batalkan(); revealStreamCtrl = null; }
    sedangProses = false;
    drafStream = null;
    multiSedangBicara = null;
    segarLayarAsisten();
  }
}

/* Fase 6.2 — Edit pesan user & cabang ulang (potong balasan setelahnya lalu kirim ulang) */
export async function simpanEditPesanUser(msgId, teksBaru) {
  if (sedangProses) return;
  const bersih = String(teksBaru || '').trim();
  if (!bersih) return;
  const karAktif = karakterAktif();
  const komp = kompartemenAktif(karAktif);
  const sesi = sesiAktifKomp(karAktif);
  const edited = editPesanDanPotongSetelah(sesi.id, msgId, bersih);
  editMsgId = '';
  if (!edited) {
    segarLayarAsisten();
    return;
  }

  sedangProses = true;
  drafStream = { teks: '', pemikiran: '', sedangBerpikir: false };
  const riwayatSebelum = sesi.pesan.slice(0, -1);
  segarLayarAsisten();

  try {
    const hasil = await prosesPesanHybrid(bersih, {
      riwayatPesan: riwayatSebelum,
      catatanKonteks: catatanKonteksAktif ? { ...catatanKonteksAktif } : null,
      authorsNoteSesi: sesi.authorsNoteSesi || null,
      moodSesi: sesi.moodSesi || '',
      pembicara: komp,
      onStream: ev => {
        drafStream = ev;
        jadwalkanPerbaruiStreamDom();
      },
    });
    if (hasil.teks) {
      tambahPesan(sesi.id, {
        peran: 'assistant',
        teks: hasil.teks,
        pemikiran: hasil.pemikiran || '',
        sumber: hasil.sumber || 'instan',
        toolDipakai: hasil.toolDipakai || '',
        bukti: hasil.bukti, recall: hasil.recall, aksi: hasil.aksi || [],
        sumberWeb: hasil.sumberWeb || [],
        konfirmasi: hasil.konfirmasi || null,
        ok: hasil.ok,
        konteksSumber: hasil.konteksSumber || null,
        tokensPerSec: hasil.tokensPerSec || 0,
      });
    }
  } finally {
    sedangProses = false;
    drafStream = null;
    segarLayarAsisten();
  }
}

const konfirmasiAktif = new Set();
async function tanganiKonfirmasi(msgId, setuju) {
  if (konfirmasiAktif.has(msgId)) return;
  konfirmasiAktif.add(msgId);
  try { await prosesKonfirmasi(msgId,setuju); }
  finally { konfirmasiAktif.delete(msgId); }
}

async function prosesKonfirmasi(msgId, setuju) {
  const sesi = sesiAktifKomp();
  const msg = sesi.pesan.find(m => m.id === msgId);
  if (!msg || !msg.konfirmasi || msg.konfirmasi.status !== 'menunggu') return;

  if (!setuju) {
    batalKonfirmasiCatatan(msg.konfirmasi);
    perbaruiPesan(sesi.id, msgId, {
      konfirmasi: { ...msg.konfirmasi, status: 'dibatalkan' },
    });
    tambahPesan(sesi.id, {
      peran: 'assistant',
      teks: tr('Baik, aksi dibatalkan. Tidak ada data yang diubah.'),
      sumber: 'instan',
    });
    segarLayarAsisten();
    return;
  }

  hentikanSemuaReveal({ selesaikan: true });
  autoScrollLengket = true;
  const panel=Array.from(document.querySelectorAll('[data-konf-msg]')).find(x=>x.dataset.konfMsg===msgId);
  if (panel) {
    panel.querySelectorAll('input,button').forEach(el=>el.disabled=true);
    panel.querySelector('.as-konf-judul').textContent=tr('Memproses perubahan…');
  }
  let res;
  try {
    res = await jalankanTool(msg.konfirmasi.tool, msg.konfirmasi.args, {
      sudahKonfirmasi: true,
      ctx: { pembicara: kompartemenAktif() },
    });
  } catch { res={ok:false,teks:tr('Aksi gagal')}; }
  perbaruiPesan(sesi.id, msgId, {
    konfirmasi: { ...msg.konfirmasi, status: res.ok ? 'disetujui' : 'gagal' },
  });
  const msgAiKonf = tambahPesan(sesi.id, {
    peran: 'assistant',
    teks: res.teks,
    sumber: 'aksi',
    toolDipakai: msg.konfirmasi.tool,
    bukti: res.bukti, recall: res.recall, aksi: res.aksi || [],
  });
  if (msgAiKonf && msgAiKonf.teks && apakahSilkAktif(ambilPrefAsisten())) {
    pendingRevealMsg = { id: msgAiKonf.id, teks: msgAiKonf.teks, sudahTampil: 0 };
  }
  segarLayarAsisten();
}

async function tanganiAksiKartu(jenis, target, sub) {
  if (jenis==='undo-presisi') {
    const sesi=sesiAktifKomp();
    const ok=await pulihPresisi(target);
    tambahPesan(sesi.id,{peran:'assistant',sumber:'aksi',teks:ok?tr('Perubahan diurungkan dan hasilnya tersimpan.'):tr('Gagal membatalkan aksi agen.')});
    segarLayarAsisten();
    return;
  }
  if (jenis==='lokasi-catatan' || jenis==='buka-catatan') {
    bukaSumberCatatan(jenis,target,sub);
    return;
  }
  if (jenis === 'pilih-catatan-edit') {
    const sesi=sesiAktifKomp();
    const hasil=pilihTujuanEdit(target);
    tambahPesan(sesi.id,{peran:'assistant',teks:hasil.teks,sumber:hasil.sumber,bukti:hasil.bukti,
      aksi:hasil.aksi||[],konfirmasi:hasil.konfirmasi||null});
    segarLayarAsisten();
    return;
  }
  if (jenis === 'buka-layar' && target) {
    go(target);
    return;
  }
  if (jenis === 'putar-lagu' && target) {
    await A.mainkanLagu(target, { putar: true });
    toast(tr('Memutar lagu pilihan…'));
    return;
  }
  if (jenis === 'aktifkan-web') {
    simpanSetelanWeb({ modeWeb: 'minta' });
    toast(tr('Pencarian Web aktif (Saat Diminta)'));
    segarLayarAsisten();
    if (target) await kirimPesanPengguna(target, { paksaWeb: true });
    return;
  }
  if (jenis === 'kirim-teks' && target) {
    await kirimPesanPengguna(target);
  }
}

function perbaruiSlashDom() {
  const wrap = document.querySelector('.as-composer-wrap');
  if (!wrap) return;
  const lama = document.getElementById('as-slash-pop');
  if (lama) lama.remove();
  if (!slashTerbuka) return;
  const html = htmlSlashPalette();
  if (html) wrap.insertAdjacentHTML('afterbegin', html);
}

function pasangEventInput() {
  for (const cek of document.querySelectorAll('#as-page [data-ma-blok]')) {
    cek.onchange=()=>{
      const panel=cek.closest('[data-konf-msg]');
      const msg=sesiAktifKomp().pesan.find(x=>x.id===panel.dataset.konfMsg);
      const valid=pilihBlok(msg?.konfirmasi?.args?.token,Number(cek.dataset.maBlok),cek.checked);
      sinkronPilihan(cek,panel.querySelector('.as-btn-ok'),valid);
    };
  }
  const feed = document.getElementById('as-feed');
  if (feed && !feed.dataset.scrollBound) {
    feed.dataset.scrollBound = '1';
    feed.addEventListener('scroll', () => {
      const sisaBawah = feed.scrollHeight - feed.scrollTop - feed.clientHeight;
      autoScrollLengket = sisaBawah < 84;
    }, { passive: true });
  }
  const input = document.getElementById('as-input');
  if (input && !input.dataset.bound) {
    input.dataset.bound = '1';
    input.addEventListener('input', () => {
      sesuaikanTinggiInput(input);
      const val = input.value || '';
      if (val.startsWith('/') && !val.includes(' ')) {
        slashTerbuka = true;
        slashFilter = val;
        perbaruiSlashDom();
      } else if (slashTerbuka) {
        slashTerbuka = false;
        slashFilter = '';
        perbaruiSlashDom();
      }
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Escape' && slashTerbuka) {
        e.preventDefault();
        slashTerbuka = false;
        slashFilter = '';
        perbaruiSlashDom();
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        kirimPesanPengguna(input.value);
      }
    });
  }
  const cari = document.getElementById('as-cari-sesi');
  if (cari && !cari.dataset.bound) {
    cari.dataset.bound = '1';
    cari.addEventListener('input', () => {
      cariSesiQ = cari.value;
      const listEl = document.querySelector('.as-drawer-list');
      if (listEl) {
        const kar = karakterAktif();
        listEl.innerHTML = htmlDaftarSesiDrawer(sesiAktifKomp(kar), kar);
      }
    });
  }
  const formEdit = document.getElementById('as-edit-form');
  if (formEdit && !formEdit.dataset.bound) {
    formEdit.dataset.bound = '1';
    const ta = document.getElementById('as-edit-ta');
    if (ta) ta.focus();
    formEdit.addEventListener('submit', e => {
      e.preventDefault();
      const id = formEdit.dataset.msg;
      const val = document.getElementById('as-edit-ta')?.value || '';
      simpanEditPesanUser(id, val);
    });
  }
  const ocrInp = document.getElementById('as-ocr-file');
  if (ocrInp && !ocrInp.dataset.bound) {
    ocrInp.dataset.bound = '1';
    ocrInp.addEventListener('change', async () => {
      const file = ocrInp.files?.[0];
      ocrInp.value = '';
      if (!file) return;
      lampiranOcrAktif = { namaBerkas: file.name || 'gambar.png', teks: '', jumlahKata: 0, pratinjauUrl: '', sedangBaca: true };
      segarLayarAsisten();
      const res = await ekstrakTeksGambarOffline(file);
      if (res.ok) {
        lampiranOcrAktif = { ...res, sedangBaca: false };
        toast(tr('{n} kata terbaca (OCR lokal)', { n: res.jumlahKata }));
      } else {
        lampiranOcrAktif = null;
        toast(res.galat || tr('Gagal membaca teks dari gambar'));
      }
      segarLayarAsisten();
    });
  }
  const form = document.getElementById('as-form-pref');
  if (form && !form.dataset.bound) {
    form.dataset.bound = '1';
    /* Perbarui label nilai slider & kelas segmented mode web secara langsung */
    form.addEventListener('input', e => {
      if (e.target.name === 'suaraRate') {
        const el = document.getElementById('as-val-rate');
        if (el) el.textContent = Number(e.target.value).toFixed(2) + '×';
      }
      if (e.target.name === 'suaraPitch') {
        const el = document.getElementById('as-val-pitch');
        if (el) el.textContent = Number(e.target.value).toFixed(2);
      }
      if (e.target.id === 'as-bg-blur') {
        const v = Number(e.target.value);
        const el = document.getElementById('as-val-bgblur');
        if (el) el.textContent = `${v}px`;
        simpanSetelanBgChat({ blur: v });
        document.getElementById('as-page')?.style.setProperty('--as-bg-blur', `${v}px`);
        document.querySelector('#as-page .as-bg-preview')?.style.setProperty('--as-bg-blur', `${v}px`);
      }
      if (e.target.id === 'as-bg-gelap') {
        const v = Number(e.target.value);
        const el = document.getElementById('as-val-bggelap');
        if (el) el.textContent = `${v}%`;
        simpanSetelanBgChat({ gelap: v });
        document.getElementById('as-page')?.style.setProperty('--as-bg-scrim', (v / 100).toFixed(2));
        document.querySelector('#as-page .as-bg-preview')?.style.setProperty('--as-bg-scrim', (v / 100).toFixed(2));
      }
    });
    form.addEventListener('change', e => {
      if (e.target.name === 'modeWeb' || e.target.name === 'animasiTeks') {
        const grup = e.target.closest('.as-seg-3');
        if (grup) {
          grup.querySelectorAll('.as-seg-opt').forEach(lbl => {
            const inp = lbl.querySelector('input');
            lbl.classList.toggle('on', !!inp?.checked);
          });
        }
      }
      if (e.target.id === 'as-bg-kaca') {
        simpanSetelanBgChat({ gelembungKaca: !!e.target.checked });
        document.getElementById('as-page')?.classList.toggle('as-bg-kaca', !!e.target.checked);
      }
    });
    const avInp = document.getElementById('as-avatar-file');
    if (avInp) {
      avInp.addEventListener('change', async () => {
        const file = avInp.files?.[0];
        avInp.value = '';
        if (!file) return;
        try {
          const kar = karakterAktif();
          if (adalahKarakterKhusus(kar)) {
            toast(tr('Avatar karakter khusus tidak dapat diubah.'));
            return;
          }
          const res = await simpanAvatarMediaKarakter(kar.id, file);
          if (!res.ok) {
            toast(res.galat || tr('Gagal menyimpan foto profil AI'));
            return;
          }
          simpanKarakter(kar.id, { avatar: { jenis: 'gambar', dataUrl: res.ref } });
          toast(tr('Foto profil AI diperbarui'));
          segarLayarAsisten();
        } catch {
          toast(tr('Gagal menyimpan foto profil AI'));
        }
      });
    }
    const bgInp = document.getElementById('as-bg-file');
    if (bgInp) {
      bgInp.addEventListener('change', async () => {
        const file = bgInp.files?.[0];
        bgInp.value = '';
        if (!file) return;
        try {
          const res = await simpanMediaBgChat(file);
          if (!res.ok) {
            toast(res.galat || tr('Gagal menyimpan latar chat'));
            return;
          }
          toast(tr('Latar chat AI diperbarui'));
          segarLayarAsisten();
        } catch {
          toast(tr('Gagal menyimpan latar chat'));
        }
      });
    }
    form.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(form);
      const panggilan = String(fd.get('panggilanUser') || '').trim();
      const modeWeb = String(fd.get('modeWeb') || 'offline');
      const animasiTeks = normalisasiModeAnimasi(fd.get('animasiTeks'));
      const gayaRespons = String(fd.get('gayaRespons') || 'hangat');
      const k = karakterAktif();
      ubahPrefAsisten({
        panggilanUser: panggilan,
        animasiTeks,
        gayaRespons,
        izinKonteksHidup: form.querySelector('[name="izinKonteksHidup"]')?.checked !== false,
        izinMusik: form.querySelector('[name="izinMusik"]')?.checked !== false,
        izinKalender: form.querySelector('[name="izinKalender"]')?.checked !== false,
        izinMood: form.querySelector('[name="izinMood"]')?.checked !== false,
        memoriAktif: form.querySelector('[name="memoriAktif"]')?.checked !== false,
        semantikLokalAktif: form.querySelector('[name="semantikLokalAktif"]')?.checked !== false,
        konfirmasiDestruktif: form.querySelector('[name="konfirmasiDestruktif"]')?.checked !== false,
      });
      simpanSetelanWeb({ modeWeb });
      if (modeWeb === 'offline') paksaWebAktif = false;
      simpanSetelanSuara(k.id, {
        autoBacakan: Boolean(form.querySelector('[name="autoBacakan"]')?.checked),
        rate: Number(fd.get('suaraRate') || 1),
        pitch: Number(fd.get('suaraPitch') || 1),
      });
      if (!adalahKarakterKhusus(k)) {
        simpanKarakter(k.id, { panggilanUser: panggilan });
      }
      setelanTerbuka = false;
      toast(tr('Pengaturan karakter & privasi disimpan'));
      segarLayarAsisten();
    });
  }
  const formAjari = document.getElementById('as-form-ajari');
  if (formAjari && !formAjari.dataset.bound) {
    formAjari.dataset.bound = '1';
    formAjari.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(formAjari);
      const jawabanIdeal = String(fd.get('jawabanIdeal') || '').trim();
      const aturan = String(fd.get('aturan') || '').trim();
      if (!jawabanIdeal && !aturan) {
        toast(tr('Isi jawaban ideal atau aturan singkat terlebih dahulu'));
        return;
      }
      const sesi = sesiAktifKomp();
      const msg = sesi.pesan.find(m => m.id === ajariMsgId);
      const pertanyaan = cariPertanyaanSebelum(sesi, ajariMsgId);
      tambahExemplar(karakterAktif().id, {
        pertanyaan,
        jawabanLama: msg?.teks || '',
        jawabanIdeal,
        aturan,
        penilaian: -1,
      });
      if (msg) perbaruiPesan(sesi.id, msg.id, { umpanBalik: 'diajarkan' });
      ajariMsgId = '';
      toast(tr('Pelajaran disimpan ke Exemplar Bank'));
      segarLayarAsisten();
    });
  }

  const formAnSesi = document.getElementById('as-form-an-sesi');
  if (formAnSesi && !formAnSesi.dataset.bound) {
    formAnSesi.dataset.bound = '1';
    formAnSesi.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(formAnSesi);
      const sesi = sesiAktifKomp();
      ubahPengaturanSesi(sesi.id, {
        authorsNoteSesi: {
          aktif: !!fd.get('aktif'),
          kedalaman: Number(fd.get('kedalaman')) || 2,
          teks: String(fd.get('teks') || '').trim(),
        },
        moodSesi: String(fd.get('moodSesi') || '').trim(),
      });
      anModalTerbuka = false;
      toast(tr("Author's Note & Mood sesi disimpan"));
      segarLayarAsisten();
    });
  }

  const formAutoMem = document.getElementById('as-form-automem');
  if (formAutoMem && !formAutoMem.dataset.bound) {
    formAutoMem.dataset.bound = '1';
    formAutoMem.addEventListener('submit', e => {
      e.preventDefault();
      if (!autoMemKandidat) return;
      const fd = new FormData(formAutoMem);
      const fakta = (autoMemKandidat.fakta || []).map((f, idx) => ({
        dipilih: !!fd.get(`fakta_on_${idx}`),
        kategori: String(fd.get(`fakta_kat_${idx}`) || f.kategori || 'preferensi'),
        isi: String(fd.get(`fakta_isi_${idx}`) || '').trim(),
      }));
      const episodik = autoMemKandidat.episodik ? {
        ...autoMemKandidat.episodik,
        dipilih: !!fd.get('epi_on'),
        judul: String(fd.get('epi_judul') || '').trim(),
        ringkasan: String(fd.get('epi_ringkasan') || '').trim(),
      } : null;
      const kar = karakterAktif();
      const komp = kompartemenAktif(kar);
      const sesi = sesiAktifKomp(kar);
      const res = terapkanKandidatMemori({
        fakta,
        episodik,
        karakterId: kar.id,
        sesiId: sesi.id,
        kompartemen: komp,
      });
      autoMemKandidat = null;
      if (res.dinonaktifkan) {
        toast(tr('Memori jangka panjang sedang dimatikan, jadi tidak ada yang disimpan'));
      } else if (res.tersimpanProfil || res.tersimpanEpisodik) {
        toast(tr('Memori tersimpan: {p} fakta · {e} ringkasan', { p: res.tersimpanProfil, e: res.tersimpanEpisodik }));
      } else {
        toast(tr('Tidak ada kandidat memori yang dipilih'));
      }
      segarLayarAsisten();
    });
  }

  const formSimpanCatatan = document.getElementById('as-form-simpan-catatan');
  if (formSimpanCatatan && !formSimpanCatatan.dataset.bound) {
    formSimpanCatatan.dataset.bound = '1';
    formSimpanCatatan.addEventListener('submit', e => {
      e.preventDefault();
      const sesi = sesiAktifKomp();
      const msg = sesi.pesan.find(m => m.id === simpanCatatanMsgId);
      if (!msg) return;
      const fd = new FormData(formSimpanCatatan);
      const judul = String(fd.get('judul') || '').trim();
      const bukaSetelah = !!fd.get('bukaSetelah');
      const res = simpanBalasanKeCatatan({
        teks: msg.teks,
        judul,
        mode: 'baru',
        namaKarakter: karakterAktif().nama,
      });
      simpanCatatanMsgId = '';
      if (res.ok) {
        toast(tr('Disimpan ke catatan baru: "{judul}"', { judul: res.judul }));
        if (bukaSetelah) {
          openNote(res.noteId);
          return;
        }
      } else {
        toast(res.galat || tr('Gagal menyimpan ke catatan'));
      }
      segarLayarAsisten();
    });
  }

  }

let memoriDalamSudahHidrasi = false;
function hidrasiMemoriDalamSekali() {
  if (memoriDalamSudahHidrasi) return;
  memoriDalamSudahHidrasi = true;
  muatSemuaMemoriDalam()
    .then(() => migrasiDariMemoriLokal({
      profil: daftarProfilUser({ semua: true }),
      episodik: daftarEpisodik('', { semua: true }),
    }))
    .catch(() => { memoriDalamSudahHidrasi = false; });
}

export function pasangAsistenSetelahRender() {
  gulirKeBawah();
  pasangEventInput();
  hidrasiMediaChatDom();
  hidrasiMemoriDalamSekali();
  if (pesanTertundaDariLuar && !sedangProses) {
    const q = pesanTertundaDariLuar;
    pesanTertundaDariLuar = '';
    timerPesanLuar = setTimeout(() => { kirimPesanPengguna(q); }, 40);
  }
}

function aktifkanRiwayat(target) {
  const semua = daftarKarakter();
  const s = pilihSesi(target.id, { kompartemen:target.kompartemen });
  /* Jika sesi yang dibuka berasal dari karakter lain, sinkronkan karakter aktif otomatis */
  if (s?.grup) {
    simpanStateMultiKarakter({
      aktif: true,
      peserta: s.grup.peserta,
      mode: s.grup.mode,
      sesiId: s.id,
    }, semua);
    if (s.karakterId) pilihKarakter(s.karakterId);
  } else {
    if (ambilStateMultiKarakter(semua).aktif) simpanStateMultiKarakter({ aktif: false }, semua);
    if (s && s.karakterId && s.karakterId !== karakterAktif().id) {
      pilihKarakter(s.karakterId);
    }
  }
  resetJiwaSesi();
  bersihkanKvCacheLokal();
  drawerTerbuka = false;
  editMsgId = '';
}

export function bukaPintasanAsisten() {
  clearTimeout(timerPesanLuar);
  pesanTertundaDariLuar = '';
  const komp = kompartemenAktif();
  const target = pintasanSesi(komp);
  if (target && !sedangProses) {
    const kar = karakterById(target.karakterId);
    const g = target.grup;
    const grupValid = !g || (g.peserta.length >= MIN_PESERTA_MULTI &&
      g.peserta.length <= MAKS_PESERTA_MULTI && g.peserta.includes(target.karakterId) &&
      g.peserta.every(id => karakterById(id)) && g.id === idGrupUntukPeserta(g.peserta, komp));
    if (kar && kompartemenAktif(kar) === komp && grupValid) {
      hentikanSemuaReveal({ selesaikan:true });
      catatanKonteksAktif = null;
      autoScrollLengket = true;
      aktifkanRiwayat(target);
    } else toast(tr('Obrolan tidak tersedia'));
  }
  go('asisten');
}

export function tanganiKlikAsisten(e) {
  /* Tutup popover aksi pesan (⋯) bila user mengetuk di luar details-nya */
  const insideMore = e.target.closest?.('.as-msg-more');
  document.querySelectorAll('#as-page details.as-msg-more[open]').forEach(d => {
    if (d !== insideMore) d.open = false;
  });

  /* Ketuk bubble yang sedang mengalir (bukan tombol/tautan/seleksi teks) -> langsung tampil utuh */
  if (revealFinalCtrl && !e.target.closest?.('button, a, summary, input, textarea, [data-as]')) {
    const revRow = e.target.closest?.('.as-row.as-msg-revealing');
    const seleksi = String(window.getSelection?.()?.toString() || '');
    if (revRow && !seleksi) {
      revealFinalCtrl.selesaikanSekarang();
      return true;
    }
  }

  const el = e.target.closest('[data-as]');
  if (!el) return false;
  if (insideMore && el.classList.contains('as-more-item')) insideMore.open = false;
  const aksi = el.dataset.as;

  if (aksi === 'tutup-overlay') {
    if (el.classList.contains('as-overlay') && e.target !== el) return false;
    drawerTerbuka = false;
    setelanTerbuka = false;
    pemilihKarTerbuka = false;
    multiModalTerbuka = false;
    anModalTerbuka = false;
    autoMemKandidat = null;
    simpanCatatanMsgId = '';
    ajariMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'buka-mode-suara') {
    bukaModeSuaraCompanion({
      karakter: karakterAktif(),
      onKirimPesan: (teks, o) => kirimPesanPengguna(teks, { modeVoice: !!o?.modeVoice }),
      onTutup: () => segarLayarAsisten(),
    });
    return true;
  }
  if (aksi === 'buka-multi-kar') {
    multiModalTerbuka = true;
    drawerTerbuka = false;
    setelanTerbuka = false;
    pemilihKarTerbuka = false;
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'set-mode-multi') {
    const st = simpanStateMultiKarakter({ mode: el.dataset.mode }, daftarKarakter());
    if (st.aktif) pastikanSesiGrupAktif(st);
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'set-maks-multi') {
    const n = Number(el.dataset.nilai) === 1 ? 1 : 2;
    simpanStateMultiKarakter({ maksGiliran: n }, daftarKarakter());
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'toggle-silang-multi') {
    const st = ambilStateMultiKarakter(daftarKarakter());
    simpanStateMultiKarakter({ tanggapanSilang: !st.tanggapanSilang }, daftarKarakter());
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'toggle-multi-aktif') {
    const semua = daftarKarakter();
    const st = ambilStateMultiKarakter(semua);
    if (st.aktif) {
      simpanStateMultiKarakter({ aktif: false }, semua);
      const kar = karakterAktif();
      pilihSesiUntukKarakter(kar.id, { kompartemen: kompartemenAktif(kar) });
    } else {
      const baru = simpanStateMultiKarakter({ aktif: true, peserta: st.peserta }, semua);
      const sesi = pastikanSesiGrupAktif(baru);
      if (sesi) pilihSesi(sesi.id, { kompartemen: sesi.kompartemen });
    }
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'toggle-multi-kar') {
    const id = el.dataset.id;
    const semua = daftarKarakter();
    const st = ambilStateMultiKarakter(semua);
    let daftar = [...st.peserta];
    if (daftar.includes(id)) {
      if (daftar.length <= MIN_PESERTA_MULTI && st.aktif) {
        toast(tr('Minimal {n} karakter untuk ruang multi-karakter', { n: MIN_PESERTA_MULTI }));
        return true;
      }
      daftar = daftar.filter(x => x !== id);
    } else {
      if (daftar.length >= MAKS_PESERTA_MULTI) {
        toast(tr('Maksimal {n} karakter sekaligus', { n: MAKS_PESERTA_MULTI }));
        return true;
      }
      daftar.push(id);
    }
    const baru = simpanStateMultiKarakter({
      peserta: daftar,
      aktif: daftar.length >= MIN_PESERTA_MULTI ? st.aktif : false,
      sesiId: '',
    }, semua);
    if (baru.aktif) {
      const sesi = pastikanSesiGrupAktif(baru);
      if (sesi) pilihSesi(sesi.id, { kompartemen: sesi.kompartemen });
    }
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'pilih-gambar-ocr') {
    const fi = document.getElementById('as-ocr-file');
    if (fi) { fi.value = ''; fi.click(); }
    return true;
  }
  if (aksi === 'lepas-ocr') {
    lampiranOcrAktif = null;
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'buka-mesin-cepat') {
    go('asisten-mesin');
    return true;
  }
  if (aksi === 'toggle-slash') {
    slashTerbuka = !slashTerbuka;
    slashFilter = '';
    perbaruiSlashDom();
    const btnS = document.getElementById('as-btn-slash');
    if (btnS) {
      btnS.classList.toggle('on', slashTerbuka);
      btnS.setAttribute('aria-pressed', slashTerbuka ? 'true' : 'false');
    }
    return true;
  }
  if (aksi === 'tutup-slash') {
    slashTerbuka = false;
    slashFilter = '';
    perbaruiSlashDom();
    const btnS = document.getElementById('as-btn-slash');
    if (btnS) {
      btnS.classList.remove('on');
      btnS.setAttribute('aria-pressed', 'false');
    }
    return true;
  }
  if (aksi === 'pilih-slash') {
    const cmdStr = el.dataset.cmd || '';
    const cmdObj = SLASH_COMMANDS.find(c => c.cmd === cmdStr);
    if (cmdObj) eksekusiSlashCommand(cmdObj);
    return true;
  }
  if (aksi === 'jalankan-rutinitas') {
    const idRut = el.dataset.id || '';
    if (idRut) {
      eksekusiSlashCommand({
        cmd: `/${idRut}`,
        label: idRut,
        tool: 'rutinitas_kelola',
        args: { aksi: 'jalankan', nama: idRut },
      });
    }
    return true;
  }
  if (aksi === 'kirim-vision') {
    if (!lampiranOcrAktif || lampiranOcrAktif.sedangBaca || !lampiranOcrAktif.pratinjauUrl) return true;
    const url = lampiranOcrAktif.pratinjauUrl;
    const inputEl = document.getElementById('as-input');
    const tanya = String(inputEl?.value || '').trim() || tr('Analisa gambar ini secara rinci dan bantu aku menindaklanjutinya.');
    lampiranOcrAktif = null;
    kirimPesanPengguna(tanya, { gambarUrls: [url] });
    return true;
  }
  if (aksi === 'kirim-ocr') {
    if (!lampiranOcrAktif || lampiranOcrAktif.sedangBaca) return true;
    const mode = el.dataset.mode || 'diskusi';
    const prompt = susunPromptDariOcr(lampiranOcrAktif, { mode });
    lampiranOcrAktif = null;
    kirimPesanPengguna(prompt);
    return true;
  }
  if (aksi === 'buka-simpan-catatan') {
    simpanCatatanMsgId = el.dataset.msg || '';
    drawerTerbuka = false;
    setelanTerbuka = false;
    pemilihKarTerbuka = false;
    anModalTerbuka = false;
    autoMemKandidat = null;
    ajariMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'tempel-catatan-konteks' || aksi === 'simpan-tempel-pilih') {
    const sesi = sesiAktifKomp();
    const msgId = aksi === 'tempel-catatan-konteks' ? (el.dataset.msg || simpanCatatanMsgId) : simpanCatatanMsgId;
    const msg = sesi.pesan.find(m => m.id === msgId);
    const noteId = aksi === 'tempel-catatan-konteks'
      ? (catatanKonteksAktif?.id || '')
      : (document.getElementById('as-simpan-target')?.value || '');
    const formEl = document.getElementById('as-form-simpan-catatan');
    const bukaSetelah = formEl ? !!new FormData(formEl).get('bukaSetelah') : false;
    if (msg && noteId) {
      const res = simpanBalasanKeCatatan({
        teks: msg.teks,
        mode: 'tempel',
        noteId,
        namaKarakter: karakterAktif().nama,
      });
      simpanCatatanMsgId = '';
      if (res.ok) {
        toast(tr('Ditempel ke catatan: "{judul}"', { judul: res.judul }));
        if (bukaSetelah) {
          openNote(res.noteId);
          return true;
        }
      } else {
        toast(res.galat || tr('Gagal menempel ke catatan'));
      }
      segarLayarAsisten();
    }
    return true;
  }
  if (aksi === 'buka-an-sesi') {
    anModalTerbuka = true;
    setelanTerbuka = false;
    drawerTerbuka = false;
    pemilihKarTerbuka = false;
    autoMemKandidat = null;
    ajariMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'reset-an-sesi') {
    const sesi = sesiAktifKomp();
    ubahPengaturanSesi(sesi.id, { authorsNoteSesi: null, moodSesi: '' });
    anModalTerbuka = false;
    toast(tr('Mengikuti setelan bawaan karakter'));
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'buka-automem') {
    const kar = karakterAktif();
    const komp = kompartemenAktif(kar);
    const sesi = sesiAktifKomp(kar);
    autoMemKandidat = ekstrakKandidatMemoriDariSesi(sesi, { karakterId: kar.id, kompartemen: komp });
    setelanTerbuka = false;
    drawerTerbuka = false;
    pemilihKarTerbuka = false;
    anModalTerbuka = false;
    ajariMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'pakai-skenario') {
    const idx = Number(el.dataset.idx);
    const kar = karakterAktif();
    const alt = kar.sapaanAlternatif?.[idx];
    if (alt && alt.teks) {
      const sesi = sesiAktifKomp(kar);
      const panggilan = panggilanUserAmanUi(kar, ambilPrefAsisten());
      const teksSapa = alt.teks.replace(/\{user\}/gi, panggilan);
      tambahPesan(sesi.id, {
        peran: 'assistant',
        teks: teksSapa,
        sumber: 'persona',
      });
      toast(tr('Skenario dimulai: {judul}', { judul: alt.judul }));
      segarLayarAsisten({ fokusInput: true });
    }
    return true;
  }
  if (aksi === 'salin-kode') {
    const blok = el.closest('.as-codeblock');
    const kode = blok?.querySelector('code')?.textContent || '';
    if (kode && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(kode).then(() => toast(tr('Kode disalin'))).catch(() => toast(tr('Gagal menyalin')));
    } else if (kode) {
      toast(tr('Kode disalin'));
    }
    return true;
  }
  if (aksi === 'buka-pemilih-kar') {
    pemilihKarTerbuka = true;
    drawerTerbuka = false;
    setelanTerbuka = false;
    ajariMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'ganti-kar') {
    const baru = pilihKarakter(el.dataset.id);
    pilihSesiUntukKarakter(baru.id, { kompartemen: kompartemenAktif(baru) });
    resetJiwaSesi();
    bersihkanKvCacheLokal();
    pemilihKarTerbuka = false;
    editMsgId = '';
    toast(tr('Karakter aktif: {nama}', { nama: baru.nama }));
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'buka-studio') {
    pemilihKarTerbuka = false;
    setelanTerbuka = false;
    drawerTerbuka = false;
    ajariMsgId = '';
    go('asisten-studio');
    return true;
  }
  if (aksi === 'buka-lab') {
    pemilihKarTerbuka = false;
    setelanTerbuka = false;
    drawerTerbuka = false;
    ajariMsgId = '';
    go('asisten-lab');
    return true;
  }
  if (aksi === 'buka-mesin') {
    pemilihKarTerbuka = false;
    setelanTerbuka = false;
    drawerTerbuka = false;
    ajariMsgId = '';
    go('asisten-mesin');
    return true;
  }
  if (aksi === 'buka-buku') {
    pemilihKarTerbuka = false;
    setelanTerbuka = false;
    drawerTerbuka = false;
    ajariMsgId = '';
    go('asisten-buku');
    return true;
  }
  if (aksi === 'buka-arena') {
    pemilihKarTerbuka = false;
    setelanTerbuka = false;
    drawerTerbuka = false;
    ajariMsgId = '';
    bukaArena();
    return true;
  }
  if (aksi === 'stop-generasi') {
    multiStopDiminta = true;
    hentikanSemuaReveal({ selesaikan: true });
    hentikanGenerasiAktif();
    toast(tr('Menghentikan generasi...'));
    return true;
  }
  if (aksi === 'buka-drawer') {
    drawerTerbuka = true;
    setelanTerbuka = false;
    pemilihKarTerbuka = false;
    ajariMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'buka-setelan') {
    setelanTerbuka = true;
    drawerTerbuka = false;
    pemilihKarTerbuka = false;
    ajariMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'sesi-baru') {
    /* Simpan otomatis ringkasan sesi sebelumnya ke Memori Episodik bila cukup panjang */
    const kar = karakterAktif();
    const stMulti = ambilStateMultiKarakter(daftarKarakter());
    const lama = sesiAktifKomp(kar, stMulti);
    const komp = lama.kompartemen || kompartemenAktif(kar);
    /* Ringkasan grup tidak otomatis masuk ke memori pribadi salah satu
       karakter. Transkrip bersama boleh dibaca di grup, tetapi tidak boleh
       diam-diam menjadi ingatan privat salah satu peserta. */
    if (lama && !lama.grup && lama.pesan.length >= 6) {
      simpanRingkasanSesi(lama, kar.id, { kompartemen: komp });
    }
    if (stMulti.aktif) {
      pastikanSesiGrupAktif(stMulti, { baru: true });
    } else {
      buatSesiBaru({ karakterId: kar.id, kompartemen: komp });
    }
    resetJiwaSesi();
    bersihkanKvCacheLokal();
    drawerTerbuka = false;
    editMsgId = '';
    segarLayarAsisten({ fokusInput: true });
    return true;
  }
  if (aksi === 'filter-sesi') {
    filterSesiKar = el.dataset.mode === 'semua' ? 'semua' : 'aktif';
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'ringkas-sesi') {
    const kar = karakterAktif();
    const komp = kompartemenAktif(kar);
    const sesiRingkas = sesiAktifKomp(kar);
    if (sesiRingkas?.grup) {
      toast(tr('Ringkasan grup tidak disimpan ke memori pribadi'));
      return true;
    }
    const res = simpanRingkasanSesi(sesiRingkas, kar.id, { kompartemen: komp });
    toast(res
      ? tr('Ringkasan sesi disimpan ke Memori Episodik')
      : tr('Ringkasan tidak disimpan: memori nonaktif atau percakapan belum cukup'));
    return true;
  }
  if (aksi === 'pin-sesi') {
    const komp = kompartemenAktif();
    const id = el.dataset.id;
    const lepas = pintasanSesi(komp)?.id === id;
    if (!aturPintasanSesi(komp, lepas ? null : id)) {
      toast(tr('Pengaturan gagal disimpan'));
      return true;
    }
    document.querySelectorAll('.as-sesi-pin').forEach(btn => {
      btn.setAttribute('aria-pressed', String(!lepas && btn.dataset.id === id));
    });
    toast(tr(lepas ? 'Pintasan obrolan dilepas' : 'Pintasan diperbarui'));
    return true;
  }
  if (aksi === 'pilih-sesi') {
    const target = sesiById(el.dataset.id);
    if (!target) return true;
    aktifkanRiwayat(target);
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'hapus-sesi') {
    const kar = karakterAktif();
    const komp = kompartemenAktif(kar);
    const id = el.dataset.id;
    hapusSesi(id);
    if (!daftarSesi('', { kompartemen: komp }).length) {
      buatSesiBaru({ karakterId: kar.id, kompartemen: komp });
      resetJiwaSesi();
    }
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'pilih-gaya') {
    ubahPrefAsisten({ gaya: el.dataset.gaya });
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'kirim') {
    const input = document.getElementById('as-input');
    if (input) kirimPesanPengguna(input.value);
    return true;
  }
  if (aksi === 'kirim-cepat') {
    kirimPesanPengguna(el.dataset.teks || '');
    return true;
  }
  if (aksi === 'isi-input') {
    const input = document.getElementById('as-input');
    if (input) {
      input.value = el.dataset.teks || '';
      sesuaikanTinggiInput(input);
      input.focus();
    }
    return true;
  }
  if (aksi === 'panggil-peserta') {
    const kar = karakterById(el.dataset.id);
    const input = document.getElementById('as-input');
    if (kar && input) {
      let sisa = String(input.value || '').replace(/^\s*@[^\s,]+\s*,?\s*/, '');
      for (const p of daftarKarakter()) {
        if (sisa.toLowerCase().startsWith(`${p.nama.toLowerCase()},`)) {
          sisa = sisa.slice(p.nama.length + 1).trimStart();
          break;
        }
      }
      input.value = `${kar.nama}, ${sisa}`;
      sesuaikanTinggiInput(input);
      input.focus();
    }
    return true;
  }
  if (aksi === 'panggil-semua') {
    const input = document.getElementById('as-input');
    if (input) {
      const sisa = input.value.replace(/^\s*(?:menurut\s+kalian|semua),?\s*/i, '').trimStart();
      input.value = `Menurut kalian, ${sisa}`;
      sesuaikanTinggiInput(input);
      input.focus();
    }
    return true;
  }
  if (aksi === 'konf-ya') {
    tanganiKonfirmasi(el.dataset.msg, true);
    return true;
  }
  if (aksi === 'konf-batal') {
    tanganiKonfirmasi(el.dataset.msg, false);
    return true;
  }
  if (aksi === 'aksi-kartu') {
    tanganiAksiKartu(el.dataset.jenis, el.dataset.target, el.dataset.sub);
    return true;
  }
  if (aksi === 'nilai-bagus') {
    const sesi = sesiAktifKomp();
    const msg = sesi.pesan.find(m => m.id === el.dataset.msg);
    if (msg) {
      const pertanyaan = cariPertanyaanSebelum(sesi, msg.id);
      tambahExemplar(karakterAktif().id, {
        pertanyaan,
        jawabanIdeal: msg.teks,
        penilaian: 1,
      });
      perbaruiPesan(sesi.id, msg.id, { umpanBalik: 'bagus' });
      toast(tr('Ditandai sebagai contoh jawaban bagus'));
      segarLayarAsisten();
    }
    return true;
  }
  if (aksi === 'buka-ajari') {
    ajariMsgId = el.dataset.msg || '';
    drawerTerbuka = false;
    setelanTerbuka = false;
    pemilihKarTerbuka = false;
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'salin') {
    const msg = sesiAktifKomp().pesan.find(m => m.id === el.dataset.msg);
    if (msg && navigator.clipboard?.writeText) {
      const bersihSalin = stripBarisEkspresi(msg.teks) || msg.teks;
      navigator.clipboard.writeText(bersihSalin).then(() => toast(tr('Disalin ke papan klip'))).catch(() => {});
    }
    return true;
  }
  if (aksi === 'toggle-web') {
    const stWeb = ambilSetelanWeb();
    if (stWeb.modeWeb === 'offline' && !paksaWebAktif) {
      /* Biarkan user toggle Cari Web — saat dikirim, router akan meminta izin 1-ketuk atau mengaktifkan bila diinginkan */
      paksaWebAktif = true;
      toast(tr('Mode Cari Web dipilih untuk pesan ini (izin diminta jika masih Offline)'));
    } else {
      paksaWebAktif = !paksaWebAktif;
      toast(paksaWebAktif ? tr('Cari Web aktif untuk pesan ini') : tr('Kembali ke mode lokal'));
    }
    segarLayarAsisten({ fokusInput: true });
    return true;
  }
  if (aksi === 'dikte-suara') {
    if (sedangDikteSuara()) {
      hentikanDikteSuara();
      segarLayarAsisten();
      return true;
    }
    const mulai = mulaiDikteSuara({
      onHasil: (hasil) => {
        const inp = document.getElementById('as-input');
        if (inp) {
          inp.value = hasil;
          sesuaikanTinggiInput(inp);
        }
      },
      onSelesai: () => segarLayarAsisten({ fokusInput: true }),
      onGalat: () => {
        toast(tr('Input suara tidak tersedia atau izin mikrofon ditolak'));
        segarLayarAsisten();
      },
    });
    if (!mulai?.ok) {
      toast(tr('Browser/perangkat ini belum mendukung dikte suara langsung'));
    } else {
      toast(tr('Mendengarkan suara…'));
      segarLayarAsisten();
    }
    return true;
  }
  if (aksi === 'baca-tts') {
    const msgId = el.dataset.msg;
    if (idPesanDibaca() === msgId) {
      hentikanBicara().finally(() => segarLayarAsisten());
      return true;
    }
    const msg = sesiAktifKomp().pesan.find(m => m.id === msgId);
    if (msg) {
      bacakanTeks(msg.teks, {
        karakterId: karakterAktif().id,
        msgId: msg.id,
        onSelesai: () => segarLayarAsisten(),
      }).then(res => {
        if (!res.ok) toast(tr('Suara lokal (TTS) tidak tersedia di perangkat ini'));
        segarLayarAsisten();
      });
      segarLayarAsisten();
    }
    return true;
  }
  if (aksi === 'tes-suara') {
    const form = document.getElementById('as-form-pref');
    const kar = karakterAktif();
    const rate = Number(form?.querySelector('[name="suaraRate"]')?.value || 1);
    const pitch = Number(form?.querySelector('[name="suaraPitch"]')?.value || 1);
    simpanSetelanSuara(kar.id, { rate, pitch });
    bacakanTeks(tr('Halo, aku {nama}. Suara lokal siap menemanimu di Hara.', { nama: kar.nama }), {
      karakterId: kar.id,
      msgId: 'tes',
    }).then(res => {
      if (!res.ok) toast(tr('Suara lokal (TTS) tidak tersedia di perangkat ini'));
    });
    return true;
  }
  if (aksi === 'lepas-catatan-konteks') {
    catatanKonteksAktif = null;
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'regen-pesan') {
    regenerasiPesanAi(el.dataset.msg);
    return true;
  }
  if (aksi === 'minta-tanggapan') {
    mintaTanggapanUntukPesan(el.dataset.msg);
    return true;
  }
  if (aksi === 'lanjut-pesan') {
    lanjutkanPesanAi(el.dataset.msg);
    return true;
  }
  if (aksi === 'swipe-prev' || aksi === 'swipe-next') {
    const sesi = sesiAktifKomp();
    const msg = sesi.pesan.find(m => m.id === el.dataset.msg);
    if (msg && Array.isArray(msg.varians) && msg.varians.length > 1) {
      const curIdx = Number(msg.varianAktif) || 0;
      const delta = aksi === 'swipe-next' ? 1 : -1;
      pilihVarianPesan(sesi.id, msg.id, curIdx + delta);
      segarLayarAsisten();
    }
    return true;
  }
  if (aksi === 'edit-user') {
    if (sedangProses) return true;
    editMsgId = el.dataset.msg || '';
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'batal-edit-user') {
    editMsgId = '';
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'pilih-avatar-cepat') {
    if (adalahKarakterKhusus(karakterAktif())) {
      toast(tr('Avatar karakter khusus tidak dapat diubah.'));
      return true;
    }
    document.getElementById('as-avatar-file')?.click();
    return true;
  }
  if (aksi === 'reset-avatar-cepat') {
    const kar = karakterAktif();
    if (adalahKarakterKhusus(kar)) {
      toast(tr('Avatar karakter khusus tidak dapat diubah.'));
      return true;
    }
    hapusAvatarMediaKarakter(kar.avatar?.dataUrl || kar.id);
    simpanKarakter(kar.id, { avatar: { jenis: 'ikon', ikon: kar.avatar?.ikon || 'hara', dataUrl: '' } });
    toast(tr('Foto profil AI dikembalikan ke bawaan'));
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'pilih-bg-preset') {
    const pid = el.dataset.preset || 'bawaan';
    simpanSetelanBgChat({ mode: pid === 'bawaan' ? 'bawaan' : 'preset', presetId: pid });
    segarLayarAsisten();
    return true;
  }
  if (aksi === 'pilih-bg-file') {
    document.getElementById('as-bg-file')?.click();
    return true;
  }
  if (aksi === 'hapus-bg-file') {
    hapusMediaBgChat().then(() => {
      toast(tr('Latar chat AI dihapus'));
      segarLayarAsisten();
    });
    return true;
  }
  if (aksi === 'undo-agen') {
    void batalkanAksiAgenTerakhir().then(res => {
      toast(res.teks);
      segarLayarAsisten();
    });
    return true;
  }
  if (aksi === 'hapus-pesan') {
    if (sedangProses) return true;
    const sesi = sesiAktifKomp();
    if (hapusPesan(sesi.id, el.dataset.msg)) {
      if (editMsgId === el.dataset.msg) editMsgId = '';
      toast(tr('Pesan dihapus'));
      segarLayarAsisten();
    }
    return true;
  }
  return false;
}
