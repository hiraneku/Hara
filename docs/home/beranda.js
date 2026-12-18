import { tutupDunia } from './dunia.js?v=20261216024527';
import { isiRutin, pasangRutin } from './widget-rutin.js?v=20261216024527';
import { isiTarget, pasangTarget } from './widget-target.js?v=20261216024527';
import { isiRuang, pasangRuang } from './widget-ruang.js?v=20261216024527';
import { segarBelajar } from './belajar.js?v=20261216024527';
import { kartuSambung, muatSambung } from './sambung.js?v=20261216024527';
import { kartuInbox, segarInbox, pasangInbox } from './inbox.js?v=20261216024527';
import { kartuRekam, segarRekam, pasangRekam } from './rekam-cepat.js?v=20261216024527';
import { tutupPalette } from '../core/palette.js?v=20261216024527';
import { pantauPrivat, daftarSamar, tutupSlot, privatWidget, privatAktif, aturPrivat, sinkronPrivat, pasangPrivat } from './privat.js?v=20261216024527';
import { kendaliAktivitas } from './aktivitas.js?v=20261216024527';
import { pasangKapsul, lepasKapsul } from './kapsul.js?v=20261216024527';
import { lepasGerakSahabat } from './gerak-sahabat.js?v=20261216024527';
import { pilihProfil } from './jadwal-studio.js?v=20261216024527';
import { visualProfil } from './profil-studio.js?v=20261216024527';
import { pasangVisual, lepasKontras } from './kedalaman.js?v=20261216024527';
import { opsiVisual, urlPlaylist, keluarPlaylist, cekRotasi } from './playlist.js?v=20261216024527';
import { waktuHero, gayaJam, tanggalHero, jamKedua } from './jam-hero.js?v=20261216024527';
import { kartuSematan, pasangSematan, sinkronSematan, tutupPemilihSematan } from './catatan-semat.js?v=20261216024527';
import { RUANG_CATATAN } from './ruang-catatan.js?v=20261216024527';
import { bukaTujuanDock, batalkanTujuanDock } from './tautan-catatan.js?v=20261216024527';
import { bukaFolder, tutupFolder } from './folder-dock.js?v=20261216024527';
import { state, onAfterSave } from '../core/store.js?v=20261216024527';
import { perbaruiIndikator } from './indikator-dock.js?v=20261216024527';
import { isiDock, tujuanDock } from './dock.js?v=20261216024527';
import { RUANG_CORETAN } from './ruang-coretan.js?v=20261216024527';
import { tampilTumpukan } from './tumpukan.js?v=20261216024527';
import { pasanganGrid } from './tata-letak.js?v=20261216024527';
import { tutupEditorLayout, pasangTahanLayout } from './editor-layout.js?v=20261216024527';
import { profilEfektif } from './performa.js?v=20261216024527';
import { buatRegistri } from './registri.js?v=20261216024527';
import { pantauMedia, selamaTerlihat } from './siklus.js?v=20261216024527';
import { ikutiDetak } from './detak.js?v=20261216024527';
/* Beranda Hara:
   - 3 Lapis Visual Kustom (100% Offline, IndexedDB Blob):
     1. Slot Atas (Hero Gambar/GIF) yang melebur halus ke bawah
     2. Latar Dasar (Bawaan, Serasi Otomatis, Gradasi, Lanjut Atas + Blur, Gambar/GIF + Pola/Tekstur)
     3. Slot Bawah (Gambar/GIF dengan gaya Kartu Estetik atau Menyatu Full-Bleed)
   - Sapaan & tanggal real-time, quote acak, cuaca (Open-Meteo), kartu musik terakhir diputar,
     ringkasan Agenda 1 baris, bilah 5 alat, transparansi kartu kaca, & warna aksen serasi. */

import { t as tr, bahasaSekarang } from '../core/i18n.js?v=20261216024527';
import { cur, go, onAfterRender, onBeforeLeave } from '../core/router.js?v=20261216024527';
import { bukaMenuFitur, pasangMenuFitur } from './menu-fitur.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { namaSekarang, setNama } from './nama.js?v=20261216024527';
import { kartuMusikHtml, sinkronAuraKartuMusik } from '../musik/kartu.js?v=20261216024527';
import { togglePutarMusik, prevLaguMusik, nextLaguMusik } from '../musik/index.js?v=20261216024527';
import { rangkumAgenda, kalenderRingkasHtml, bindKalenderRingkas, segarkanKalender } from './kalender-ringkas.js?v=20261216024527';
import {
  ambilTemaBeranda, onTemaBerandaUbah, muatUrlMediaBeranda, lepaskanUrlMediaBeranda,
  warnaAksenAktif, hexKeRgbTriplet, pasanganGradasiLatar, URUTAN_WIDGET_BAWAAN, DAFTAR_WIDGET_BERANDA,
  terapkanAutoTemaWaktu,
} from './beranda-tema.js?v=20261216024527';
import { modeSekarang } from '../core/theme.js?v=20261216024527';
import { bukaAturBeranda, tutupAturBeranda } from './beranda-atur.js?v=20261216024527';
import {
  spotlightPillHtml, pasangSpotlightBeranda, bukaSpotlight,
  mulaiRotasiHintSpotlight, hentikanRotasiHintSpotlight, tutupSpotlight,
} from './beranda-spotlight.js?v=20261216024527';
import {
  sinkronAtmosfer, hentikanAtmosfer, faseWaktuSekarang,
} from './beranda-atmosfer.js?v=20261216024527';
import {
  bentoDeckHtml, pasangBentoBeranda, segarkanPulse, cekPeriodeBento,
  ambilStatusFokus, mulaiTickBento, hentikanTickBento, tutupModalCountdown,
} from './beranda-bento.js?v=20261216024527';
import {
  lanjutDockHtml, pasangLanjutBeranda, segarkanLanjutDOM, muatUlangMediaLanjut,
} from './beranda-lanjut.js?v=20261216024527';
import {
  ambilRingkasanCuaca, ambilCuacaBeranda, onCuacaBerubah,
  bukaCuacaSheet, tutupCuacaSheet,
} from './beranda-cuaca.js?v=20261216024527';
import { bukaStandBy, bukaRuangFokus, tutupStandBy } from './beranda-standby.js?v=20261216024527';
import {
  coretanWidgetHtml, habitWidgetHtml, kilasBalikWidgetHtml,
  segarkanWidgetEkstraDOM, pasangWidgetEkstraBeranda,
} from './beranda-widget-ekstra.js?v=20261216024527';
import {
  tempatSahabat, sahabatWidgetHtml, segarkanSahabatDOM, pasangSahabatBeranda,
} from './beranda-sahabat.js?v=20261216024527';
import { sinkronWidgetAndroid } from '../core/android-bridge.js?v=20261216024527';
import { karakterAktif } from '../asisten/karakter.js?v=20261216024527';
import {
  fokusWidgetHtml, segarkanFokusDOM, pasangFokusBeranda,
  ambilSlotFokus, ringkasProgresFokus,
} from './beranda-fokus.js?v=20261216024527';
import {
  kenanganWidgetHtml, segarkanKenanganDOM, muatUlangMediaKenangan,
  lepaskanMediaKenangan, tutupLightboxKenangan, pasangKenanganBeranda,
} from './beranda-kenangan.js?v=20261216024527';
import {
  ringkasWidgetHtml, segarkanRingkasDOM, pasangRingkasBeranda,
} from './beranda-ringkas.js?v=20261216024527';

const escHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const WALLPAPER_BAWAAN = 'home/aset/wallpaper-hero.jpg';
const adalahAndroid = () => typeof window !== 'undefined' && window.Capacitor?.getPlatform?.() === 'android';
const SEGAR_MS = 15 * 60 * 1000;

const QUOTE = [
  'Hal-hal baik datang bagi mereka yang tetap melangkah.',
  'Setiap hari adalah kesempatan baru untuk menjadi versi terbaik dari diri sendiri.',
  'Jangan lupa istirahat juga penting.',
  'Pelan-pelan juga tetap sampai.',
  'Catat hari ini, ingat esok hari.',
  'Kecil tapi konsisten lebih berarti daripada besar tapi sesekali.',
  'Mulai dari yang kecil, selesaikan satu per satu.',
  'Tenang juga bagian dari produktif.',
  'Hari yang baik dimulai dari pikiran yang lapang.',
  'Yang penting bukan seberapa cepat, tapi tetap berjalan.',
];

const AWAN = 'M7 18h10.5a4 4 0 0 0 .4-8 6 6 0 0 0-11.6 1.8A3.4 3.4 0 0 0 7 18z';
const IKON = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  'cloud-sun': `<path d="${AWAN}"/><circle cx="8" cy="7" r="2.5"/><path d="M8 2v1M3.5 7H3M5 3.6l.6.6M11 3.6l-.6.6"/>`,
  cloud: `<path d="${AWAN}"/>`,
  fog: '<path d="M4 9h16M3 13h18M6 17h12"/>',
  rain: `<path d="${AWAN}"/><path d="M8 20l-1 2M12 20l-1 2M16 20l-1 2"/>`,
  snow: `<path d="${AWAN}"/><path d="M8 21v.01M12 21v.01M16 21v.01"/>`,
  storm: `<path d="${AWAN}"/><path d="M12 15l-2 4h3l-2 4"/>`,
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  task: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8 12l3 3 5-6"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  standby: '<rect x="3" y="5" width="18" height="12" rx="2.5"/><path d="M8 21h8M12 17v4"/><circle cx="12" cy="11" r="2.2"/>',
  play: '<path d="M7 5v14l12-7z"/>',
  pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  pin: '<path d="M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
  sliders: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.2"/><circle cx="15" cy="17" r="2.2"/>',
  img: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M21 15l-4.5-4.5L9 18"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
};
const ikon = (nama, kelas = '') =>
  `<svg class="bh-ico ${kelas}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IKON[nama] || ''}</svg>`;

/* ── keadaan ── */
let quoteIdx = 0;

function sapaan(d = new Date()) {
  const j = d.getHours();
  if (j >= 4 && j < 11) return tr('Selamat pagi');
  if (j >= 11 && j < 15) return tr('Selamat siang');
  if (j >= 15 && j < 18) return tr('Selamat sore');
  return tr('Selamat malam');
}

function tanggal(d = new Date()) {
  const lok = { id: 'id-ID', en: 'en-US', ja: 'ja-JP' }[bahasaSekarang()] || 'id-ID';
  const s = new Intl.DateTimeFormat(lok, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(d);
  return s.replace(/\./g, '');
}

const isiCuaca = () => ambilRingkasanCuaca();

function styleTemaRoot(t) {
  const aksen = warnaAksenAktif(t);
  const rgb = hexKeRgbTriplet(aksen);
  const grad = pasanganGradasiLatar(t);
  return [
    `--bh-aksen:${aksen}`,
    `--bh-aksen-rgb:${rgb}`,
    `--bh-kartu-op:${(t.kartu.opasitas / 100).toFixed(2)}`,
    `--bh-atas-x:${t.atas.posX}%`,
    `--bh-atas-y:${t.atas.posY}%`,
    `--bh-atas-zoom:${(t.atas.zoom / 100).toFixed(2)}`,
    `--bh-atas-gelap:${(t.atas.gelap / 100).toFixed(2)}`,
    `--bh-latar-c1:${grad.c1}`,
    `--bh-latar-c2:${grad.c2}`,
    `--bh-latar-x:${t.latar.posX}%`,
    `--bh-latar-y:${t.latar.posY}%`,
    `--bh-latar-zoom:${(t.latar.zoom / 100).toFixed(2)}`,
    `--bh-latar-blur:${t.latar.blur}px`,
    `--bh-latar-gelap:${(t.latar.gelap / 100).toFixed(2)}`,
    `--bh-bawah-x:${t.bawah.posX}%`,
    `--bh-bawah-y:${t.bawah.posY}%`,
    `--bh-bawah-zoom:${(t.bawah.zoom / 100).toFixed(2)}`,
    `--bh-bawah-gelap:${(t.bawah.gelap / 100).toFixed(2)}`,
  ].join(';');
}

function kelasLatar(t) {
  return `bh-bg-layer bh-bg-${t.latar.mode} bh-pola-${t.latar.pola}`;
}

function kelasGayaBawah(gaya) {
  if (gaya === 'menyatu') return 'bh-bawah-menyatu';
  if (gaya === 'polaroid') return 'bh-bawah-polaroid';
  if (gaya === 'film') return 'bh-bawah-film';
  return 'bh-bawah-kartu';
}

function slotBawahHtml(t) {
  const b = t.bawah;
  if (!b.tampil) return '';
  const gaya = kelasGayaBawah(b.gaya);
  const ukur = `bh-bawah-${b.ukuran || 'sedang'}`;
  const crisp = b.pixelArt ? ' bh-crisp' : '';
  if (!b.adaMedia) {
    return `<section class="bh-bawah ${gaya} ${ukur} bh-bawah-kosong" id="bh-slot-bawah" aria-label="${tr('Visual bawah Beranda')}">
      <button type="button" class="bh-bawah-ajakan" data-bh="atur-bawah">
        <span class="bh-bawah-ajakan-ico">${ikon('img')}</span>
        <span class="bh-bawah-ajakan-teks">
          <b>${tr('Pasang gambar atau GIF')}</b>
          <small>${tr('Ketuk untuk menghias ruang bawah Beranda')}</small>
        </span>
      </button>
    </section>`;
  }
  const adalahBingkai = b.gaya === 'polaroid' || b.gaya === 'film';
  return `<section class="bh-bawah ${gaya} ${ukur} bh-bawah-isi" id="bh-slot-bawah" aria-label="${tr('Visual bawah Beranda')}">
    <div class="bh-bawah-frame">
      ${b.gaya === 'film' ? '<div class="bh-film-perf" aria-hidden="true"></div>' : ''}
      <div class="bh-bawah-media">
        <img id="bh-img-bawah" class="bh-bawah-img${crisp}" alt="${escHtml(b.caption || tr('Visual bawah Beranda'))}" decoding="async">
        <div class="bh-bawah-scrim" aria-hidden="true"></div>
        ${!adalahBingkai && b.caption ? `<div class="bh-bawah-cap" id="bh-bawah-cap">${escHtml(b.caption)}</div>` : ''}
        <button type="button" class="bh-bawah-edit" data-bh="atur-bawah" title="${tr('Atur visual bawah')}" aria-label="${tr('Atur visual bawah')}">${ikon('edit')}</button>
      </div>
      ${b.gaya === 'polaroid' ? `<div class="bh-pol-foot"><span class="bh-pol-cap" id="bh-bawah-cap">${escHtml(b.caption || tanggal(new Date()))}</span></div>` : ''}
      ${b.gaya === 'film' ? `<div class="bh-film-foot"><span class="bh-film-stamp">HARA · 35MM</span><span class="bh-film-cap" id="bh-bawah-cap">${escHtml(b.caption || '')}</span></div><div class="bh-film-perf" aria-hidden="true"></div>` : ''}
    </div>
  </section>`;
}

/* ── jam live minimalis (Tipis · Mono · Analog · Flip) & quote kustom ── */
export function hitungSudutJarumJam(d = new Date()) {
  const j = d.getHours() % 12;
  const m = d.getMinutes();
  const s = d.getSeconds();
  return {
    jamDeg: Number((j * 30 + m * 0.5).toFixed(2)),
    menitDeg: Number((m * 6 + s * 0.1).toFixed(2)),
    detikDeg: s * 6,
  };
}

function formatJamHero(d = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  const jam = pad(d.getHours());
  const mnt = pad(d.getMinutes());
  return { jam, mnt, hm: `${jam}:${mnt}`, det: pad(d.getSeconds()) };
}

function dialAnalogSvg(d, cls = 'bh-jam-svg', idPrefix = 'bh-jam') {
  const { jamDeg, menitDeg, detikDeg } = hitungSudutJarumJam(d);
  const ticks = Array.from({ length: 60 }, (_, i) => {
    if (i % 5) return `<path d="M50 9v2" stroke="currentColor" opacity=".4" transform="rotate(${i * 6} 50 50)"/>`;
    const utama = i % 15 === 0;
    return `<line x1="50" y1="${utama ? 8 : 10}" x2="50" y2="${utama ? 16 : 14}" class="bh-an-tk${utama ? ' maj' : ''}" transform="rotate(${i * 6} 50 50)"/>`;
  }).join('');
  return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="46" class="bh-an-face"/>
    ${ticks}
    <line id="${idPrefix}-hj" x1="50" y1="53" x2="50" y2="27" class="bh-an-h" style="transform:rotate(${jamDeg}deg)"/>
    <line id="${idPrefix}-hm-arm" x1="50" y1="54" x2="50" y2="18" class="bh-an-m" style="transform:rotate(${menitDeg}deg)"/>
    <line id="${idPrefix}-hs" x1="50" y1="57" x2="50" y2="15" class="bh-an-s" style="transform:rotate(${detikDeg}deg)"/>
    <circle cx="50" cy="50" r="3.4" class="bh-an-pin"/>
  </svg>`;
}

function jamHeroHtml(tema, d = new Date()) {
  const h = tema.hero;
  if (h.jam === 'mati') return '';
  const waktu = waktuHero(d,h);
  return `<div class="bh-arloji ${gayaJam(h)}" data-format="${h.formatJam}" data-detik="${h.detik}">
    ${mukaJam(tema,d,waktu)}
    <small id="bh-periode">${waktu.periode}</small>
    ${h.zonaKedua ? `<span id="bh-zona" data-zona="${h.zonaKedua}">${escHtml(jamKedua(d,h.zonaKedua,h.formatJam,bahasaSekarang()))}</span>` : ''}
  </div>`;
}

function mukaJam(tema,d,waktu) {
  const mode = tema?.hero?.jam || 'mati';
  if (mode === 'mati') return '';
  const { jam, mnt, hm, det } = waktu;

  if (mode === 'analog') {
    return `<button type="button" class="bh-jam bh-jam-analog" id="bh-jam" data-jam-mode="analog" data-bh="standby" title="${tr('Buka Mode StandBy')}" aria-label="${tr('Buka Mode StandBy')}">
      ${dialAnalogSvg(d, 'bh-jam-svg', 'bh-jam')}
      <span class="bh-jam-an-meta">
        <span class="bh-jam-hm" id="bh-jam-hm">${hm}</span>
        <span class="bh-jam-det" id="bh-jam-det">${det}</span>
      </span>
    </button>`;
  }

  if (mode === 'flip') {
    return `<button type="button" class="bh-jam bh-jam-flip" id="bh-jam" data-jam-mode="flip" data-bh="standby" title="${tr('Buka Mode StandBy')}" aria-label="${tr('Buka Mode StandBy')}">
      <span class="bh-flip-card" id="bh-jam-fh">${jam}</span>
      <span class="bh-flip-sep" aria-hidden="true">:</span>
      <span class="bh-flip-card" id="bh-jam-fm">${mnt}</span>
      <span class="bh-flip-card sec" id="bh-jam-det">${det}</span>
      <span class="bh-jam-hm" id="bh-jam-hm" hidden>${hm}</span>
    </button>`;
  }

  return `<button type="button" class="bh-jam bh-jam-${mode}" id="bh-jam" data-jam-mode="${mode}" data-bh="standby" title="${tr('Buka Mode StandBy')}" aria-label="${tr('Buka Mode StandBy')}">
    <span class="bh-jam-hm" id="bh-jam-hm">${hm}</span><span class="bh-jam-det" id="bh-jam-det">${det}</span>
  </button>`;
}

function teksQuoteAktif(tema) {
  const kustom = String(tema?.hero?.quoteKustom || '').trim();
  return kustom || tr(QUOTE[quoteIdx]);
}

function alatNavHtml(tema) {
  return `<nav class="bh-kartu bh-alat" data-indikator="${tema.gayaDock.indikator}" aria-label="${tr('Pintasan favorit')}" data-dock-ids="${escHtml(JSON.stringify([tema.dock,tema.gayaDock]))}">${isiDock(tema.dock, tema.gayaDock)}</nav>`;
}

function perluDirektori(w) {
  return !w.tampil.alat || !!w.sambung.alat || Object.values(w.sambung).includes('alat');
}

const registri = buatRegistri(DAFTAR_WIDGET_BERANDA, {
  spotlight: {
    render: t => `<div id="bh-spot-wadah">${spotlightPillHtml(t)}</div>`,
  },
  sahabat: {
    render: t => `<div id="bh-sahabat-wadah">${sahabatWidgetHtml(t)}</div>`,
    sumber: ['agenda', 'waktu', 'musik'],
    update: () => segarkanSahabatDOM(),
  },
  ringkas: {
    render: t => `<div id="bh-ringkas-wadah">${ringkasWidgetHtml(t)}</div>`,
    sumber: ['agenda', 'waktu', 'cuaca'],
    update: () => segarkanRingkasDOM(),
  },
  fokus: {
    render: t => `<div id="bh-fokus-wadah">${fokusWidgetHtml(t)}</div>`,
    sumber: ['agenda', 'waktu'],
    update: () => segarkanFokusDOM(),
  },
  musik: {
    render: t => kartuMusikHtml(),
  },
  agenda: {
    render: t => kalenderRingkasHtml(),
    sumber: ['agenda'],
    update: () => segarkanKalender(),
  },
  bento: {
    render: t => `<div id="bh-bento-wadah">${bentoDeckHtml(t)}</div>`,
    sumber: ['agenda'],
    update: segarkanPulse,
  },
  lanjut: {
    render: t => `<div id="bh-lanjut-wadah">${lanjutDockHtml(t)}</div>`,
    sumber: ['agenda'],
    update: () => segarkanLanjutDOM(),
    muatMedia: muatUlangMediaLanjut,
  },
  kenangan: {
    render: t => `<div id="bh-kenangan-wadah">${kenanganWidgetHtml(t)}</div>`,
    muatMedia: muatUlangMediaKenangan,
  },
  ...Object.fromEntries(RUANG_CATATAN.map(id => [id, {
    render: t => `<div id="bh-${id}-wadah">${t.widget.tampil[id] ? kartuSematan(id) : ''}</div>`,
  }])),
  ...Object.fromEntries(RUANG_CORETAN.map(id => [id, {
    render: t => `<div id="bh-${id}-wadah">${coretanWidgetHtml(t,id)}</div>`,
  }])),
  rekam: { render:kartuRekam, update:segarRekam },
  inbox: { render:kartuInbox, sumber:['agenda'], update:segarInbox },
  sambung: { render:kartuSambung, muatMedia:muatSambung, update:muatSambung },
  belajar: { render:()=>'<section class="bh-kartu bh-belajar"></section>', muatMedia:segarBelajar, update:segarBelajar },
  ruang: { render:()=>'<section class="bh-kartu bh-mini bh-mini-ruang"></section>', muatMedia:isiRuang, update:isiRuang },
  target: { render:()=>'<section class="bh-kartu bh-mini bh-mini-target"></section>', muatMedia:isiTarget, update:isiTarget },
  rutin: { render:()=>'<section class="bh-kartu bh-mini bh-mini-rutin"></section>', muatMedia:isiRutin, update:isiRutin },
  habit: {
    render: t => `<div id="bh-habit-wadah">${habitWidgetHtml(t)}</div>`,
  },
  kilas: {
    render: t => `<div id="bh-kilas-wadah">${kilasBalikWidgetHtml(t)}</div>`,
  },
  alat: {
    render: alatNavHtml,
    sumber: ['agenda'],
    update: slot => perbaruiIndikator(slot.querySelector('.bh-alat'),state.notes),
  },
 });

function widgetSlotHtml(id, t, idx, kecil, privat) {
  const widget = registri.ambil(id);
  if (!widget) return '';
  const tampil = t.widget?.tampil?.[id] !== false;
  const nama = DAFTAR_WIDGET_BERANDA.find(x=>x.id===id).nama;
  const isi = widget.render(t)+`<div class="bh-selubung">
    <svg class="ico" aria-hidden="true"><use href="#i-eye-off"/></svg>
    <div><strong>${escHtml(tr(nama))}</strong><small>${tr('Widget privat')}</small></div>
  </div>`;
  return `<div class="bh-wslot" data-bh-widget="${id}" ${tutupSlot(id,privat)?'data-tertutup':''} data-span="${kecil.has(id) ? 2 : 4}" style="--bh-i:${idx}"${tampil ? '' : ' hidden'}>${isi}</div>`;
}

function kelasRootBeranda(t, d = new Date()) {
  const cls = [
    'beranda',
    `bh-jarak-${t.widget.jarak}`,
    `bh-surf-${t.kartu.gaya || 'kaca'}`,
    `bh-font-${t.hero?.font || 'sans'}`,
    `bh-gerak-${profilEfektif(t.hero?.gerak)}`,
  ];
  if (t.kartu.corak) cls.push(`bh-tema-${t.kartu.corak}`);
  if (t.kartu?.rim !== false) cls.push('bh-rim-on');
  if (t.kartu?.frostTerang !== false && modeSekarang() === 'light') cls.push('bh-light-frost');
  if (adalahAndroid()) cls.push('bh-android');
  if (t.latar?.nuansaWaktu) cls.push(`bh-waktu-${faseWaktuSekarang(d)}`);
  return cls.join(' ');
}

/* ── tampilan ── */
function dasborHero() {
  const {jumlah,total,selesai} = rangkumAgenda('hari');
  return `<button type="button" data-bh="kalender"><span>${tr('Agenda')}</span><b>${jumlah}</b></button>
    <button type="button" data-bh="hero-tugas"><span>${tr('Tugas hari ini')}</span><b>${selesai}/${total}</b></button>
    <button type="button" data-bh="sticky-cari"><span>${tr('Cari')}</span>${ikon('spark')}</button>`;
}

function segarkanDasbor() {
  const panel = el('bh-dasbor');
  if (!panel) return;
  if (el('bh-hero')?.dataset.layout !== 'dashboard') {
    if (panel.childElementCount) panel.replaceChildren();
    return;
  }
  const hasil = dasborHero();
  if (panel.innerHTML === hasil) return;
  const aksi = panel.contains(document.activeElement) && document.activeElement.dataset.bh;
  panel.innerHTML = hasil;
  if (aksi) panel.querySelector(`[data-bh="${aksi}"]`)?.focus({preventScroll:true});
}

let profilKini = 'dasar';
function profilSekarang(tema) {
  const f = ambilStatusFokus();
  return pilihProfil(tema.profilStudio,new Date(),f.berjalan && f.mode==='fokus' && f.sisaMs>0);
}
function denganProfil(tema) {
  profilKini = profilSekarang(tema);
  return visualProfil(tema,profilKini);
}
function cekProfil() {
  if (cur !== 'home') return;
  const tema = temaStudio || ambilTemaBeranda();
  if (profilSekarang(tema) !== profilKini) segarkanTemaDOM(tema);
}

export function berandaView() {
  if (ambilTemaBeranda().latar?.autoTemaWaktu) terapkanAutoTemaWaktu();
  const c = isiCuaca();
  const d = new Date();
  const t = denganProfil(ambilTemaBeranda());
  const nama = namaSekarang();
  const crispAtas = t.atas.pixelArt ? ' bh-crisp' : '';
  const crispLatar = (t.latar.mode === 'gambar' && t.latar.pixelArt) || (t.latar.mode === 'lanjut' && t.atas.pixelArt) ? ' bh-crisp' : '';
  const privat = privatWidget();
  const tinggiAtas = `bh-hero-${t.atas.tinggi || 'normal'}`;
  const pakaiBawaanAtas = !t.atas.adaMedia;
  const urutan = t.widget?.urutan || URUTAN_WIDGET_BAWAAN;
  const kecil = pasanganGrid(urutan.filter(id => t.widget.tampil[id]), t.widget.lebar);
  const { hm } = formatJamHero(d);

  return `<div class="${kelasRootBeranda(t, d)}" id="bh-root" data-samar="${daftarSamar(privat)}" ${privatAktif()?'data-privat':''} style="${styleTemaRoot(t)}">
  <section class="bh-tirai">
    <div>
      <svg class="ico" aria-hidden="true"><use href="#i-eye-off"/></svg>
      <h1>${tr('Beranda privat')}</h1>
      <p>${tr('Konten Beranda disembunyikan. Fitur ini tidak mengunci aplikasi.')}</p>
      <button type="button" data-bh="tampilkan">${tr('Tampilkan Beranda')}</button>
    </div>
  </section>
  <div class="${kelasLatar(t)}" id="bh-bg-layer" aria-hidden="true">
    <img id="bh-img-latar" class="bh-bg-img${crispLatar}" alt="" decoding="async" hidden>
    <div class="bh-bg-scrim"></div>
    <div class="bh-bg-pola"></div>
  </div>

  <div class="bh-sticky-bar" id="bh-sticky-bar" aria-hidden="true" inert>
    <span class="bh-sticky-jam" id="bh-sticky-jam">${hm}</span>
    <span class="bh-sticky-sapa">${escHtml(nama || 'Hara')}</span>
    <div class="bh-sticky-acts">
      <button type="button" class="bh-sticky-btn" data-go="asisten" title="${tr('Asisten Hara')}" aria-label="${tr('Asisten Hara')}">${ikon('spark')}</button>
      <button type="button" class="bh-sticky-btn" data-bh="sticky-cari" title="${tr('Spotlight & Tangkap Cepat')}" aria-label="${tr('Spotlight & Tangkap Cepat')}">${ikon('search')}</button>
      <button type="button" class="bh-sticky-btn" data-bh="atur" title="${tr('Atur Beranda')}" aria-label="${tr('Atur Beranda')}">${ikon('sliders')}</button>
    </div>
  </div>

  <div class="bh-hero ${tinggiAtas}${pakaiBawaanAtas ? ' bh-hero-bawaan' : ''}" id="bh-hero" data-layout="${t.hero.layout}">
    <div class="bh-hero-bg" aria-hidden="true">
      <img id="bh-img-atas" class="bh-hero-img${crispAtas}" src="${pakaiBawaanAtas ? WALLPAPER_BAWAAN : ''}" alt="" decoding="async">
      <canvas id="bh-partikel-canvas" class="bh-partikel" aria-hidden="true" hidden></canvas>
      <div class="bh-hero-scrim"></div>
      <div class="bh-hero-waktu" aria-hidden="true"></div>
    </div>

    <div class="bh-topbar">
      <button type="button" class="bh-tgl" data-bh="privat" title="${tr('Sembunyikan Beranda')}" aria-label="${tr('Sembunyikan Beranda')}"><svg class="ico" aria-hidden="true"><use href="#i-eye-off"/></svg><span id="bh-tgl">${tanggalHero(d,t.hero.tanggalHero,bahasaSekarang())}</span></button>
      <div class="bh-topbar-acts">
        <button type="button" class="bh-standby-btn ka-lonceng" aria-haspopup="dialog" aria-label="${tr('Pusat notifikasi')}"><svg class="ico" aria-hidden="true"><use href="#i-bell"/></svg></button>
        <button type="button" class="bh-standby-btn" data-go="asisten" title="${tr('Asisten Hara')}" aria-label="${tr('Asisten Hara')}">
          ${ikon('spark')}
        </button>
        <button type="button" class="bh-standby-btn" data-bh="standby" title="${tr('Mode StandBy')}" aria-label="${tr('Mode StandBy')}">
          ${ikon('standby')}
        </button>
        <button type="button" class="bh-atur-btn" data-bh="atur" title="${tr('Atur Beranda')}" aria-label="${tr('Atur Beranda')}">
          ${ikon('sliders')}<span>${tr('Atur')}</span>
        </button>
      </div>
    </div>

    <header class="bh-atas">
      <div class="bh-kiri">
        <div id="bh-jam-wadah">${jamHeroHtml(t, d)}</div>
        <h1 class="bh-sapa">
          <span id="bh-sapa">${sapaan(d)}${nama ? ',' : ''}</span>${nama ? `<br><button type="button" class="bh-nama-btn" data-bh="nama" title="${tr('Ubah nama')}"><span id="bh-nama">${escHtml(nama)}</span></button>` : `<span id="bh-nama" hidden></span>`}
        </h1>
        <button type="button" class="bh-quote" data-bh="quote" title="${tr('Ketuk untuk quote lain')}">
          <span id="bh-quote">${escHtml(teksQuoteAktif(t))}</span>
        </button>
      </div>
      <button type="button" class="bh-cuaca" data-bh="cuaca" title="${tr('Detail cuaca & ganti kota')}">
        <div class="bh-cuaca-utama">${ikon(c.ikon, 'bh-cuaca-ikon')}<span class="bh-suhu" id="bh-suhu">${c.suhu}</span></div>
        <div class="bh-cuaca-label" id="bh-cuaca-label">${c.label}</div>
        <div class="bh-cuaca-garis"></div>
        <div class="bh-lokasi">${ikon('pin')}<span id="bh-lokasi-nama">${escHtml(c.namaKota)}</span></div>
      </button>
    </header>
    <div id="bh-dasbor">${t.hero.layout === 'dashboard' ? dasborHero() : ''}</div>

    <button type="button" id="bh-direktori" data-bh="direktori" ${perluDirektori(t.widget) ? '' : 'hidden'}>${ikon('grid')}${tr('Semua fitur')}</button>
    <div class="bh-tumpuk" id="bh-tumpuk">
      ${urutan.map((id, idx) => widgetSlotHtml(id, t, idx, kecil, privat)).join('')}
    </div>
  </div>

  <div id="bh-bawah-wadah">${slotBawahHtml(t)}</div>
</div>`;
}

/* ── pembaruan elemen tanpa render ulang ── */
const el = id => document.getElementById(id);

function segarkanCuacaDOM() {
  const c = isiCuaca();
  const suhu = el('bh-suhu');
  if (!suhu) return;
  suhu.textContent = c.suhu;
  const lbl = el('bh-cuaca-label');
  if (lbl) lbl.textContent = c.label;
  const lokEl = el('bh-lokasi-nama');
  if (lokEl) lokEl.textContent = c.namaKota;
  const ikonEl = document.querySelector('.bh-cuaca-ikon');
  if (ikonEl) ikonEl.outerHTML = ikon(c.ikon, 'bh-cuaca-ikon');
  // Sinkronkan partikel mode 'auto' bila cuaca baru saja diperbarui
  if (cur === 'home') {
    const t = visualProfil(temaStudio || ambilTemaBeranda(),profilKini);
    if (t.hero?.partikel === 'auto') {
      sinkronAtmosfer(el('bh-partikel-canvas'), 'auto', {
        cuacaIkon: c.ikon,
        aksenRgb: hexKeRgbTriplet(warnaAksenAktif(t)),
        hemat: profilEfektif(t.hero?.gerak) === 'hemat',
      });
    }
  }
}

function segarkanSapaanDOM() {
  isiRutin();
  segarBelajar();
  const d = new Date();
  const nama = namaSekarang();
  const sapaEl = el('bh-sapa');
  if (sapaEl) sapaEl.textContent = sapaan(d) + (nama ? ',' : '');
  const namaEl = el('bh-nama');
  if (namaEl) {
    namaEl.textContent = nama;
    if (namaEl.hasAttribute('hidden') && nama) {
      if (cur === 'home') go('home', { segar: true });
      return;
    }
  }
  cekProfil();
  if (el('bh-tgl')) el('bh-tgl').textContent = tanggalHero(d,visualProfil(temaStudio || ambilTemaBeranda(),profilKini).hero.tanggalHero,bahasaSekarang());
  const sJam = el('bh-sticky-jam');
  if (sJam) sJam.textContent = formatJamHero(d).hm;
  cekPeriodeBento();
  cekRotasi();
  segarkanDasbor();
  segarkanKalender(undefined,true);
  registri.perbarui(el('bh-root'), 'waktu');
  const dock = el('bh-tumpuk')?.querySelector('.bh-alat');
  if (dock && dock.dataset.hari !== d.toDateString()) {
    dock.dataset.hari = d.toDateString();
    perbaruiIndikator(dock,state.notes);
  }
}

let lepasJamHero = null;
function pulseFlipTile(node, teksBaru) {
  if (!node || node.textContent === teksBaru) return;
  node.textContent = teksBaru;
  node.classList.remove('tick');
  void node.offsetWidth;
  node.classList.add('tick');
}

function segarkanJamHeroDOM() {
  const d = new Date();
  const muka = document.querySelector('#bh-jam-wadah .bh-arloji');
  const { jam, mnt, hm, det, periode } = waktuHero(d,{formatJam:muka?.dataset.format});
  const zona = el('bh-zona');
  if (zona) {
    const menit = String(Math.floor(d.getTime()/60000));
    if (zona.dataset.menit !== menit) {
      zona.textContent = jamKedua(d,zona.dataset.zona,muka.dataset.format,bahasaSekarang());
      zona.dataset.menit = menit;
    }
  }
  const label = el('bh-periode');
  if (label && label.textContent !== periode) label.textContent = periode;
  const baca = el('bh-jam');
  const nama = `${hm} ${periode} · ${tr('Buka Mode StandBy')}`;
  if (baca && baca.getAttribute('aria-label') !== nama) baca.setAttribute('aria-label',nama);
  const hmEl = el('bh-jam-hm');
  const detEl = muka?.dataset.detik === 'off' ? null : el('bh-jam-det');
  if (hmEl && hmEl.textContent !== hm) hmEl.textContent = hm;

  const jamBtn = el('bh-jam');
  const mode = jamBtn?.dataset?.jamMode || '';
  if (mode === 'analog') {
    const { jamDeg, menitDeg, detikDeg } = hitungSudutJarumJam(d);
    const hj = el('bh-jam-hj');
    const hma = el('bh-jam-hm-arm');
    const hs = el('bh-jam-hs');
    if (hj) hj.style.transform = `rotate(${jamDeg}deg)`;
    if (hma) hma.style.transform = `rotate(${menitDeg}deg)`;
    if (hs) hs.style.transform = `rotate(${detikDeg}deg)`;
    if (detEl && detEl.textContent !== det) detEl.textContent = det;
  } else if (mode === 'flip') {
    pulseFlipTile(el('bh-jam-fh'), jam);
    pulseFlipTile(el('bh-jam-fm'), mnt);
    if (detEl) pulseFlipTile(detEl, det);
  } else if (detEl && detEl.textContent !== det) {
    detEl.textContent = det;
  }

  const sJam = el('bh-sticky-jam');
  const lokal = formatJamHero(d).hm;
  if (sJam && sJam.textContent !== lokal) sJam.textContent = lokal;
}

/* ── Parallax Hero ringan + Sticky Glass Mini-Bar saat scroll (1 listener pasif, rAF-batched) ── */
let scrollRaf = 0;
let scrollTerpasang = false;
let stickyAktif = false;
let lastParY = -1;
let cacheHeroBg = null;
let cacheStickyBar = null;

function perbaruiEfekScroll() {
  scrollRaf = 0;
  if (cur !== 'home') return;
  const root = el('bh-root');
  if (!root) return;
  const y = Math.max(0, window.scrollY || document.documentElement?.scrollTop || 0);
  if (!cacheStickyBar || !cacheStickyBar.isConnected) cacheStickyBar = el('bh-sticky-bar');
  const bar = cacheStickyBar;
  const tampil = y > 165;
  if (bar && tampil !== stickyAktif) {
    stickyAktif = tampil;
    bar.dispatchEvent(new window.Event('ka-gulir'));
    bar.classList.toggle('tampil', tampil);
    bar.toggleAttribute('inert', !tampil);
    bar.setAttribute('aria-hidden', tampil ? 'false' : 'true');
  }
  if (!root.classList.contains('bh-gerak-hemat') && y <= 280) {
    if (!cacheHeroBg || !cacheHeroBg.isConnected) cacheHeroBg = root.querySelector('.bh-hero-bg');
    if (cacheHeroBg) {
      const py = Math.round(Math.min(y * 0.22, 54) * 2) / 2;
      if (py !== lastParY) {
        lastParY = py;
        cacheHeroBg.style.setProperty('--bh-par-y', `${py}px`);
      }
    }
  }
}

function onBerandaScroll() {
  if (cur !== 'home' || scrollRaf) return;
  scrollRaf = requestAnimationFrame(perbaruiEfekScroll);
}

function pasangEfekScroll() {
  if (scrollTerpasang) return;
  scrollTerpasang = true;
  window.addEventListener('scroll', onBerandaScroll, { passive: true });
}

function resetEfekScroll() {
  if (scrollRaf) { cancelAnimationFrame(scrollRaf); scrollRaf = 0; }
  stickyAktif = false;
  lastParY = -1;
  cacheHeroBg = null;
  cacheStickyBar = null;
  const bar = el('bh-sticky-bar');
  if (bar) {
    bar.classList.remove('tampil');
    bar.setAttribute('inert', '');
    bar.setAttribute('aria-hidden', 'true');
  }
}

function hentikanTickJamHero() {
  if (lepasJamHero) { lepasJamHero(); lepasJamHero = null; }
}

function sinkronTickJamHero(tema = ambilTemaBeranda()) {
  if (cur !== 'home' || (tema?.hero?.jam || 'mati') === 'mati') {
    hentikanTickJamHero();
    return;
  }
  segarkanJamHeroDOM();
  if (!lepasJamHero) {
    lepasJamHero = ikutiDetak(() => {
      if (cur !== 'home') { hentikanTickJamHero(); return; }
      segarkanJamHeroDOM();
    });
  }
}

let pemantau = [];
let lepasAktivitas;
function hentikanAktivitas() {
  lepasAktivitas?.();
  lepasAktivitas = null;
  pemantau.forEach(p => p.lepas());
  pemantau = [];
}

function mulaiAktivitas() {
  hentikanAktivitas();
  for (const { id, muatMedia: muat } of registri.semua()) {
    if (!muat) continue;
    const slot = document.querySelector(`[data-bh-widget="${id}"]`);
    if (slot) pemantau.push(pantauMedia(slot, muat));
  }
  let awal = true;
  lepasAktivitas = selamaTerlihat(document, () => {
    if (!awal) segarkanSapaanDOM();
    awal = false;
    mulaiRotasiHintSpotlight();
    ambilCuaca(false);
    const jam = setInterval(segarkanSapaanDOM, 30000);
    const segar = setInterval(() => ambilCuaca(false), SEGAR_MS);
    jam?.unref?.();
    segar?.unref?.();
    return () => {
      clearInterval(jam);
      clearInterval(segar);
      hentikanRotasiHintSpotlight();
    };
  });
}

function segarkanTumpukWidgetDOM(tema) {
  const tumpuk = el('bh-tumpuk');
  if (!tumpuk) return;
  const urutan = tema?.widget?.urutan || URUTAN_WIDGET_BAWAAN;
  const kecil = pasanganGrid(urutan.filter(id => tema.widget.tampil[id]), tema.widget.lebar);
  const anakSekarang = Array.from(tumpuk.children);
  const sudahSama = anakSekarang.length === urutan.length
    && urutan.every((id, i) => anakSekarang[i]?.dataset?.bhWidget === id);

  for (const id of urutan) {
    const slot = tumpuk.querySelector(`[data-bh-widget="${id}"]`);
    if (!slot) continue;
    slot.dataset.span = kecil.has(id) ? 2 : 4;
    const sembunyi = tema?.widget?.tampil?.[id] === false;
    if (slot.hidden !== sembunyi) {
      slot.hidden = sembunyi;
      if (!sembunyi) registri.ambil(id)?.update?.(slot);
    }
    if (!sudahSama) tumpuk.appendChild(slot);
  }
}

function sinkronOpsional(tema) {
  const akses = el('bh-direktori');
  if (akses) akses.hidden = !perluDirektori(tema.widget);
  const dock = document.querySelector('#bh-tumpuk .bh-alat');
  const tanda = JSON.stringify([tema.dock,tema.gayaDock]);
  if (dock && dock.dataset.dockIds !== tanda) {
    dock.innerHTML = isiDock(tema.dock, tema.gayaDock);
    dock.dataset.dockIds = tanda;
    dock.dataset.indikator = tema.gayaDock.indikator;
    delete dock.dataset.hari;
  }
  if (dock && !dock.dataset.hari) {
    dock.dataset.hari = new Date().toDateString();
    perbaruiIndikator(dock,state.notes);
  }
  const wadahSpot = el('bh-spot-wadah');
  if (wadahSpot) {
    const tampilSpot = tema.kartu.spotlight !== false;
    const adaSpot = !!wadahSpot.querySelector('#bh-spot-wrap');
    if (tampilSpot !== adaSpot) {
      wadahSpot.innerHTML = spotlightPillHtml(tema);
    }
  }

  const wadahBento = el('bh-bento-wadah');
  if (wadahBento) {
    const tampilBento = tema.kartu.bento !== false;
    const adaBento = !!wadahBento.querySelector('#bh-bento');
    if (tampilBento !== adaBento) {
      wadahBento.innerHTML = bentoDeckHtml(tema);
    }
  }

  const wadahLanjut = el('bh-lanjut-wadah');
  if (wadahLanjut) {
    const tampilLanjut = tema.kartu.lanjut !== false;
    const adaLanjut = !!wadahLanjut.querySelector('#bh-lanjut');
    if (tampilLanjut !== adaLanjut) {
      wadahLanjut.innerHTML = lanjutDockHtml(tema);
    }
  }

  sinkronSematan(tema);
  segarkanWidgetEkstraDOM(tema);
}

let temaStudio = null;
let tokenMedia = 0;
async function segarkanTemaDOM(tema = ambilTemaBeranda(), { dariRenderAwal = false } = {}) {
  const root = el('bh-root');
  if (!root) return;
  tema = denganProfil(temaStudio || tema);
  if (!dariRenderAwal) {
    root.setAttribute('style', styleTemaRoot(tema));
    root.className = kelasRootBeranda(tema);

    const bgLayer = el('bh-bg-layer');
    if (bgLayer) bgLayer.className = kelasLatar(tema);

    const hero = el('bh-hero');
    if (hero) {
      hero.dataset.layout = tema.hero.layout;
      segarkanDasbor();
      hero.classList.remove('bh-hero-ringkas', 'bh-hero-normal', 'bh-hero-tinggi');
      hero.classList.add(`bh-hero-${tema.atas.tinggi || 'normal'}`);
      hero.classList.toggle('bh-hero-bawaan', !tema.atas.adaMedia);
      if (profilEfektif(tema.hero?.gerak) === 'hemat') {
        hero.querySelector('.bh-hero-bg')?.style.setProperty('--bh-par-y', '0px');
      }
    }
  }

  // Partikel Atmosfer Hero (ringan, ~30fps, otomatis mati di mode hemat)
  sinkronAtmosfer(el('bh-partikel-canvas'), tema.hero?.partikel || 'mati', {
    cuacaIkon: isiCuaca().ikon,
    aksenRgb: hexKeRgbTriplet(warnaAksenAktif(tema)),
    hemat: profilEfektif(tema.hero?.gerak) === 'hemat',
  });

  // Jam live minimalis (Tipis / Mono / Analog / Flip) & Quote kustom di Hero
  if (el('bh-tgl')) el('bh-tgl').textContent = tanggalHero(new Date(),tema.hero.tanggalHero,bahasaSekarang());
  const jamWadah = el('bh-jam-wadah');
  if (jamWadah) {
    const modeJam = tema.hero?.jam || 'mati';
    const jamAda = jamWadah.querySelector('#bh-jam');
    const modeSekarang = jamAda ? (jamAda.dataset.jamMode || 'tipis') : 'mati';
    const jamLama = jamWadah.querySelector('.bh-arloji');
    if (jamLama) jamLama.className = `bh-arloji ${gayaJam(tema.hero)}`;
    const zonaLama = jamWadah.querySelector('#bh-zona')?.dataset.zona || '';
    if (modeJam !== modeSekarang || (jamLama && (
      zonaLama !== tema.hero.zonaKedua || jamLama.dataset.format !== tema.hero.formatJam ||
      jamLama.dataset.detik !== tema.hero.detik))) {
      jamWadah.innerHTML = jamHeroHtml(tema);
    }
  }
  sinkronTickJamHero(tema);

  const qEl = el('bh-quote');
  if (qEl) {
    const teksBaru = teksQuoteAktif(tema);
    if (qEl.textContent !== teksBaru) qEl.textContent = teksBaru;
  }

  // Urutan & visibilitas slot widget
  if (!temaStudio && !document.body.classList.contains('bh-menyusun')) {
    sinkronOpsional(tema);
    segarkanTumpukWidgetDOM(tema);
    const mode = tema.widget.tampil.sahabat ? tema.sahabat.mode : 'mati';
    const lama = el('bh-sahabat-wadah')?.dataset.mode;
    if (lama && lama!==mode) segarkanSahabatDOM(tema);
    else tempatSahabat(tema);
    tampilTumpukan(el('bh-tumpuk'), tema.widget);
  }
  pemantau.forEach(p => p.sinkron());

  const wadahBawah = el('bh-bawah-wadah');
  if (wadahBawah) {
    const slotAda = el('bh-slot-bawah');
    const kelasGayaBaru = kelasGayaBawah(tema.bawah.gaya);
    const perluGantiStruktur =
      (!tema.bawah.tampil && !!slotAda) ||
      (tema.bawah.tampil && !slotAda) ||
      (!!slotAda && slotAda.classList.contains('bh-bawah-kosong') === !!tema.bawah.adaMedia) ||
      (!!slotAda && !slotAda.classList.contains(kelasGayaBaru));
    if (perluGantiStruktur) {
      wadahBawah.innerHTML = slotBawahHtml(tema);
    } else if (slotAda) {
      slotAda.classList.remove('bh-bawah-kecil', 'bh-bawah-sedang', 'bh-bawah-besar');
      slotAda.classList.add(`bh-bawah-${tema.bawah.ukuran || 'sedang'}`);
      const cap = el('bh-bawah-cap');
      const adalahBingkai = tema.bawah.gaya === 'polaroid' || tema.bawah.gaya === 'film';
      if (adalahBingkai) {
        if (cap) cap.textContent = tema.bawah.caption || (tema.bawah.gaya === 'polaroid' ? tanggal(new Date()) : '');
      } else if (tema.bawah.caption) {
        if (cap) cap.textContent = tema.bawah.caption;
        else {
          const media = slotAda.querySelector('.bh-bawah-media');
          if (media) media.insertAdjacentHTML('beforeend', `<div class="bh-bawah-cap" id="bh-bawah-cap">${escHtml(tema.bawah.caption)}</div>`);
        }
      } else if (cap) {
        cap.remove();
      }
    }
  }

  const imgAtas = el('bh-img-atas');
  const imgLatar = el('bh-img-latar');
  const imgBawah = el('bh-img-bawah');
  if (imgAtas) imgAtas.classList.toggle('bh-crisp', !!tema.atas.pixelArt);
  if (imgBawah) imgBawah.classList.toggle('bh-crisp', !!tema.bawah.pixelArt);
  if (imgLatar) {
    const crispL = (tema.latar.mode === 'gambar' && tema.latar.pixelArt) || (tema.latar.mode === 'lanjut' && tema.atas.pixelArt);
    imgLatar.classList.toggle('bh-crisp', !!crispL);
  }

  const tok = ++tokenMedia;
  let urlAtasAktif = WALLPAPER_BAWAAN;
  if (imgAtas) {
    const pilihan = await urlPlaylist();
    if (tok !== tokenMedia) return;
    const url = pilihan || (tema.atas.adaMedia && await muatUrlMediaBeranda('atas'));
    if (tok !== tokenMedia) return;
    urlAtasAktif = url || WALLPAPER_BAWAAN;
    el('bh-hero')?.classList.toggle('bh-hero-bawaan', !url);
    const valid = () => tok === tokenMedia && imgAtas.isConnected;
    try {
      await pasangVisual(imgAtas,urlAtasAktif,tema.atas,opsiVisual(),valid);
    } catch {
      if (!valid()) return;
      urlAtasAktif = WALLPAPER_BAWAAN;
      imgAtas.src = urlAtasAktif;
      lepasKontras();
      const bg = imgAtas.parentElement;
      bg.querySelector('.bh-depan')?.remove();
      bg.querySelector('.bh-pudar')?.remove();
      const scrim = bg.querySelector('.bh-hero-scrim');
      if (scrim) {
        delete scrim.dataset.sampel;
        scrim.style.removeProperty('--pl-kontras');
      }
      el('bh-hero')?.classList.add('bh-hero-bawaan');
    }
    if (tok !== tokenMedia) return;
  }

  if (imgLatar) {
    if (tema.latar.mode === 'lanjut') {
      if (imgLatar.getAttribute('src') !== urlAtasAktif) imgLatar.src = urlAtasAktif;
      imgLatar.hidden = false;
    } else if (tema.latar.mode === 'gambar' && tema.latar.adaMedia) {
      const urlL = await muatUrlMediaBeranda('latar');
      if (tok !== tokenMedia) return;
      if (urlL) {
        if (imgLatar.getAttribute('src') !== urlL) imgLatar.src = urlL;
        imgLatar.hidden = false;
      } else {
        imgLatar.hidden = true;
      }
    } else {
      imgLatar.hidden = true;
      imgLatar.removeAttribute('src');
    }
  }

  if (imgBawah && tema.bawah.tampil && tema.bawah.adaMedia) {
    const urlB = await muatUrlMediaBeranda('bawah');
    if (tok !== tokenMedia) return;
    if (urlB && imgBawah.getAttribute('src') !== urlB) imgBawah.src = urlB;
  }
}

const ambilCuaca = (paksa = false) => ambilCuacaBeranda(paksa);

function gantiQuote() {
  const t = ambilTemaBeranda();
  if (t.hero?.quoteKustom) {
    bukaAturBeranda({ tab: 'aksen', onSapaanUbah: segarkanSapaanDOM });
    return;
  }
  let baru = quoteIdx;
  while (baru === quoteIdx && QUOTE.length > 1) baru = Math.floor(Math.random() * QUOTE.length);
  quoteIdx = baru;
  const q = el('bh-quote');
  if (q) {
    q.textContent = tr(QUOTE[quoteIdx]);
    q.classList.remove('bh-quote-ganti');
    void q.offsetWidth;
    q.classList.add('bh-quote-ganti');
  }
}

/* ── pemasangan (sekali, dari app.js) ── */
let sudahPasang = false;

function dorongSnapshotWidgetAndroid() {
  try {
    const slot = ambilSlotFokus();
    const prog = ringkasProgresFokus(slot);
    const kar = karakterAktif();
    const jam = new Date().getHours();
    const fase = jam >= 17 || jam < 4 ? tr('Rekap Malam') : tr('Briefing Pagi');
    const teksAgenda = document.querySelector('#bh-root .bh-kal-item-judul')?.textContent?.trim()
      || tr('Jadwal lengang hari ini');
    const sapa = document.querySelector('#bh-root .bh-shb-sapa')?.textContent?.trim()
      || `${sapaan(new Date())}! ${tr('Fokus pada 3 hal paling bermakna')}`;
    sinkronWidgetAndroid({
      fokusBadge: prog.terisi > 0 ? `${prog.selesai}/${prog.terisi}` : '0/3',
      fokus: slot,
      agendaTeks: teksAgenda,
      sahabatNama: kar?.nama || 'Hara',
      ringkasFase: fase,
      sahabatSapa: sapa,
    });
  } catch {}
}

function segarkanAgendaBeranda() {
  registri.perbarui(el('bh-root'), 'agenda');
  dorongSnapshotWidgetAndroid();
}

export function mulaiBeranda() {
  if (sudahPasang) return;
  sudahPasang = true;
  function lindungiPanel() {
    if (cur!=='home' || !el('bh-root')) return;
    document.querySelector('#bh-root .ka-kabar[open]')?.close();
    tutupPalette();
    tutupPanelBeranda();
    el('bh-root')?.querySelector('[data-bh=tampilkan]')?.focus({preventScroll:true});
  }
  document.addEventListener('bh-privasi-slot',muatSambung);
  document.addEventListener('hara-kunci-catatan',muatSambung);
  document.addEventListener('bh-privasi-slot',segarBelajar);
  document.addEventListener('hara-kunci-catatan',segarBelajar);
  onAfterSave(segarBelajar);
  pasangInbox(segarkanAgendaBeranda);
  document.addEventListener('hara-kunci-catatan',()=>segarkanWidgetEkstraDOM(ambilTemaBeranda()));
  pasangRuang();
  pasangTarget();
  pasangRutin();
  pasangRekam();
  pasangPrivat(lindungiPanel);
  pantauPrivat(document,lindungiPanel);
  document.addEventListener('bh-samar',()=>{
    if (cur!=='home') return;
    tutupSpotlight();
    tutupLightboxKenangan();
    segarkanKalender();
    segarkanSahabatDOM();
    document.dispatchEvent(new CustomEvent('bh-dompet-privasi'));
  });
  onAfterSave(segarkanDasbor);
  document.addEventListener('hara-kunci-catatan',segarkanDasbor);
  pasangSematan(ambilTemaBeranda, segarkanAgendaBeranda);
  pasangMenuFitur();
  bindKalenderRingkas(segarkanAgendaBeranda);
  pasangSpotlightBeranda({ onBerandaBerubah: segarkanAgendaBeranda });
  pasangBentoBeranda(segarkanAgendaBeranda);
  pasangLanjutBeranda();
  pasangWidgetEkstraBeranda({ ambilTema: ambilTemaBeranda });
  pasangSahabatBeranda();
  document.addEventListener('bh-izin-sahabat',()=>segarkanSahabatDOM());
  document.addEventListener('bh-jam-tenang',()=>segarkanSahabatDOM());
  pasangRingkasBeranda({ onBerandaBerubah: segarkanAgendaBeranda });
  pasangFokusBeranda({
    onBerandaBerubah: segarkanAgendaBeranda,
    onBukaRuangFokus: idx => bukaRuangFokus(idx, {
      quoteFallback: tr(QUOTE[quoteIdx]),
      onFokusBerubah: segarkanAgendaBeranda,
    }),
  });
  pasangKenanganBeranda();
  pasangEfekScroll();
  pasangTahanLayout();
  document.addEventListener('bh-ritme-mood', () => segarkanRingkasDOM());
  document.addEventListener('bh-ritme-kunci', () => segarkanRingkasDOM());
  document.addEventListener('bh-editor-selesai', () => {
    segarkanSahabatDOM();
    sinkronOpsional(ambilTemaBeranda());
    pemantau.forEach(p => p.sinkron());
  });
  // Isi slot opsional kosong tanpa menulis preferensi atau mengganti kontrol editor.
  document.addEventListener('bh-pratinjau', e => {
    const item = e.target;
    const id = item.dataset.bhWidget;
    const widget = registri.ambil(id);
    const wadah = item.querySelector(':scope > [inert]:empty');
    if (!widget || !wadah) return;
    const tema = ambilTemaBeranda();
    tema.widget.tampil[id] = true;
    if (id in tema.kartu) tema.kartu[id] = true;
    const tpl = document.createElement('template');
    tpl.innerHTML = widget.render(tema);
    const isi = tpl.content.firstElementChild;
    if (isi && isi.id === wadah.id) wadah.replaceChildren(...isi.childNodes);
  });
  const sinkronPerforma = () => {
    if (cur === 'home') segarkanTemaDOM(ambilTemaBeranda());
  };
  window.matchMedia?.('(prefers-reduced-motion: reduce)')?.addEventListener?.('change', sinkronPerforma);
  window.navigator.connection?.addEventListener?.('change', sinkronPerforma);

  document.addEventListener('bh-studio-pratinjau',e => {
    temaStudio = e.detail;
    if (cur === 'home') segarkanTemaDOM(temaStudio || ambilTemaBeranda());
  });
  document.addEventListener('bh-profil-fokus',()=>{
    cekProfil();
    if (cur==='home') segarkanSahabatDOM();
  });
  document.addEventListener('bh-playlist',sinkronPerforma);
  onTemaBerandaUbah(tema => {
    if (cur === 'home') { segarkanTemaDOM(tema); cekRotasi(); }
  });
  onCuacaBerubah(() => {
    if (cur === 'home') {
      segarkanCuacaDOM();
      cekRotasi();
      registri.perbarui(el('bh-root'), 'cuaca');
    }
  });

  /* Nama di Pengaturan: simpan saat selesai diketik, sapaan langsung ikut berubah. */
  document.addEventListener('change', e => {
    if (!e.target.matches || !e.target.matches('[data-nama]')) return;
    setNama(e.target.value);
    segarkanSapaanDOM();
  });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-bh]');
    if (!b || cur !== 'home') return;
    const a = b.dataset.bh;
    batalkanTujuanDock();
    if (a === 'privat' || a === 'tampilkan') {
      const tersimpan = aturPrivat(a==='privat');
      sinkronPrivat(el('bh-root'),true);
      if (!tersimpan) toast(tr('Preferensi hanya berlaku untuk sesi ini'));
    }
    else if (a === 'quote') gantiQuote();
    else if (a === 'cuaca') bukaCuacaSheet();
    else if (a === 'standby') bukaStandBy({ quoteFallback: tr(QUOTE[quoteIdx]) });
    else if (a === 'sticky-cari') bukaSpotlight({ mode: 'cari', onBerandaBerubah: segarkanAgendaBeranda });
    else if (a === 'atur') bukaAturBeranda({ tab: 'latar', onSapaanUbah: segarkanSapaanDOM });
    else if (a === 'atur-sahabat') bukaAturBeranda({ tab: 'widget', onSapaanUbah: segarkanSapaanDOM });
    else if (a === 'atur-bawah') bukaAturBeranda({ tab: 'bawah', onSapaanUbah: segarkanSapaanDOM });
    else if (a === 'nama') bukaAturBeranda({ tab: 'aksen', onSapaanUbah: segarkanSapaanDOM });
    else if (a === 'hero-tugas') go('task');
    else if (a==='buat-agenda' || a==='buat-catatan') {
      bukaSpotlight({mode:'tangkap',jenisAwal:a==='buat-agenda'?'agenda':'catatan',onBerandaBerubah:segarkanAgendaBeranda});
    }
    else if (a === 'kalender') {
      go('task');
      setTimeout(() => {
        const kb = document.getElementById('kal-bagian');
        if (kb && kb.scrollIntoView) { try { kb.scrollIntoView({ behavior: 'smooth' }); } catch (err) {} }
      }, 60);
    }
    else if (a === 'folder') bukaFolder(b.dataset.folder, ambilTemaBeranda().gayaDock, state.notes);
    else if (a === 'favorit') {
      const fitur = tujuanDock().get(b.dataset.favorit);
      if (fitur) bukaTujuanDock(fitur);
      else bukaMenuFitur();
    }
    else if (a === 'lainnya' || a === 'direktori') bukaMenuFitur();
    else if (a === 'belum') toast(tr('Segera hadir'));
    else if (a === 'musik-buka') go('musik');
    else if (a === 'musik-putar') togglePutarMusik(b.closest('[data-mk-id]')?.dataset.mkId);
    else if (a === 'musik-prev') prevLaguMusik();
    else if (a === 'musik-next') nextLaguMusik();
  });

  function tutupPanelBeranda() {
    batalkanTujuanDock();
    tutupPemilihSematan();
    tutupFolder();
    tutupEditorLayout();
    tutupAturBeranda();
    tutupCuacaSheet();
    tutupDunia();
    tutupStandBy();
    tutupSpotlight();
    tutupModalCountdown();
    tutupLightboxKenangan();
  }
  onBeforeLeave(from => {
    if (from === 'home') {
      lepasKapsul();
      lepasGerakSahabat();
      tutupPanelBeranda();
      hentikanAktivitas();
      hentikanTickBento();
      hentikanTickJamHero();
      hentikanAtmosfer();
      resetEfekScroll();
      tokenMedia++;
      lepasKontras();
      keluarPlaylist();
      lepaskanUrlMediaBeranda();
      lepaskanMediaKenangan();
    }
  });

  /* Setiap render: sembunyikan judul bar atas di beranda dan segarkan data & media tanpa forced-reflow berlebih. */
  onAfterRender(() => {
    tutupEditorLayout();
    document.body.classList.toggle('layar-beranda', cur === 'home');
    if (cur === 'home') {
      resetEfekScroll();
      pasangKapsul(el('bh-root'), kendaliAktivitas);
      cekRotasi();
      segarkanTemaDOM(ambilTemaBeranda(), { dariRenderAwal: true });
      sinkronAuraKartuMusik();
      mulaiAktivitas();
      mulaiTickBento();
    }
  });
}
