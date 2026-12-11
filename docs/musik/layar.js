/* Layar Musik: pemutar penuh dengan sampul asli, seek bar (garis atau gelombang
   sesuai Pengaturan Musik), transport, loop A-B, kontrol tempo & nada, dan
   pustaka lagu. Keadaan audio ada di mesin.js; layar ini hanya menampilkan dan
   meneruskan aksi. */

import { cur, go, onAfterRender } from '../core/router.js?v=20261211222522';
import { esc } from '../core/dom.js?v=20261211222522';
import { t as tr } from '../core/i18n.js?v=20261211222522';
import { toast } from '../core/toast.js?v=20261211222522';
import * as M from './mesin.js?v=20261211222522';
import * as S from './simpan.js?v=20261211222522';
import * as L from './logika.js?v=20261211222522';
import * as A from './aksi.js?v=20261211222522';
import { ikon } from './ikon.js?v=20261211222522';
import { bukaDaftarSemua } from './daftar-layar.js?v=20261211222522';
import { segarSampul, terapkanAtmosfer, lupakanWarnaAtmosfer } from './sampul-dom.js?v=20261211222522';
import { ambilSet } from './set.js?v=20261211222522';
import * as T from './tidur.js?v=20261211222522';
import { parseLrc, barisLirikPolos, lirikAktif } from './lirik.js?v=20261211222522';
import { bukaLirikPenuh } from './lirik-penuh.js?v=20261211222522';

/* Label tombol mode pemutar (urutan siklus sama dengan logika.js). */
const LABEL_ACAK = {
  mati: 'Shuffle: mati', acak: 'Shuffle', random: 'Random play',
  daftarAcak: 'Randomized playlist', pintar: 'Smart shuffle', acakUlang: 'Shuffle repeat',
};
/* Ikon tiap mode. Tombol hanya berupa ikon; nama mode muncul sebagai pop-up sementara saat diganti. */
const IKON_ACAK = { mati: 'acakOff', acak: 'acak', random: 'random', daftarAcak: 'daftarAcak', pintar: 'pintar', acakUlang: 'acakUlang' };
const IKON_ULANG = { urut: 'urut', satu: 'satu', semua: 'semua', antrean: 'antrean' };
const LABEL_ULANG = { urut: 'Play in order', satu: 'Repeat one', semua: 'Repeat all', antrean: 'Queue' };

const JUMLAH_BAR = 160;
const WARNA_MAIN_CADANGAN = '#4D775C';
const WARNA_REDUP_TERANG = 'rgba(24, 24, 21, .22)';
const WARNA_REDUP_GELAP = 'rgba(243, 242, 236, .22)';

export function warnaGelombang(root = document.documentElement) {
  const tema = root?.getAttribute?.('data-theme') === 'dark' ? 'dark' : 'light';
  let main = tema === 'dark' ? '#A9CFA6' : WARNA_MAIN_CADANGAN;
  let redup = tema === 'dark' ? WARNA_REDUP_GELAP : WARNA_REDUP_TERANG;
  if (typeof getComputedStyle === 'function' && root) {
    try {
      const cs = getComputedStyle(root);
      const a = cs.getPropertyValue('--mus-aksen').trim();
      const r = cs.getPropertyValue('--mus-gel-redup').trim();
      if (a) main = a;
      if (r) redup = r;
    } catch {}
  }
  return { tema, main, redup };
}

let hapusSiap = null;
let hapusTimer = null;
let seretGel = false;
let seretTerakhir = 0;
let seretPosisi = null;
let ro = null;
let kunciPustaka = '';
let gelUkuran = { w: 0, h: 0 };
let gelRenderKunci = '';
let lrcCache = { id: '', raw: '', baris: [] };
let tabAktif = 'lirik';      /* Tab alat sekunder (B2): 'lirik' | 'penanda' | 'detail' */
let editLirikAktif = false;  /* Editor lirik langsung (B3) */
let lirikIndeksTerakhir = -2;
let panelTidurTerbuka = false; /* C3: Panel akses cepat sleep timer di pemutar utama */
let tidurTickTimer = null;
let swipeSampul = null;      /* C2: Gestur swipe kiri/kanan pada sampul album */

/* Cache hasil parseLrc per lagu agar tick 200 ms tidak mem-parse ulang 5×/detik. */
export function ambilBarisLrc(id, raw) {
  const teks = String(raw || '');
  if (lrcCache.id === id && lrcCache.raw === teks) return lrcCache.baris;
  const baris = teks ? parseLrc(teks) : [];
  lrcCache = { id: id || '', raw: teks, baris };
  return baris;
}

/* Lagu yang ditampilkan + nilai kontrolnya. Kalau lagu belum dimuat di mesin,
   nilai diambil dari pengaturan tersimpan. */
function tampilan() {
  const k = M.keadaan();
  const daftar = S.daftarLagu();
  let sel = k.id ? S.laguById(k.id) : null;
  if (!sel) {
    const tid = S.terakhirId();
    sel = (tid && S.laguById(tid)) || daftar[0] || null;
  }
  if (!sel) {
    return {
      sel: null, daftar, terpasang: false, status: 'kosong', durasi: 0,
      tempo: L.TEMPO_RESET, pitch: 0, loop: { ...L.LOOP_KOSONG }, posisi: 0, limiterDb: 0, levelNormalisasiDb: 0,
    };
  }
  const terpasang = k.id === sel.id && k.status !== 'kosong';
  if (terpasang) {
    return {
      sel, daftar, terpasang, status: k.status, durasi: k.durasi || sel.durasi || 0,
      tempo: k.tempo, pitch: k.pitch, loop: k.loop, posisi: k.posisi, limiterDb: k.limiterDb || 0, levelNormalisasiDb: k.levelNormalisasiDb || 0,
    };
  }
  const a = S.aturLagu(sel.id);
  return {
    sel, daftar, terpasang, status: 'jeda', durasi: sel.durasi || 0,
    tempo: a.tempo, pitch: a.pitch, loop: a.loop, posisi: a.posisi, limiterDb: 0, levelNormalisasiDb: 0,
  };
}

/* Posisi thumb slider dalam persen, untuk warna isian (--p). */
const pRange = (min, max, nilai) => `${Math.max(0, Math.min(100, ((nilai - min) / (max - min)) * 100)).toFixed(2)}%`;

const persenTeks = t => `${Math.round(L.klampTempo(t) * 100)}%`;
const ukuranTeks = b => L.formatUkuran(b);
const eqHtml = '<span class="mus-eq" aria-hidden="true"><i></i><i></i><i></i></span>';
const subLagu = v => (v.status === 'memuat'
  ? tr('Memuat…')
  : `${tr('Tempo')} ${persenTeks(v.tempo)} · ${tr('Nada')} ${L.labelPitch(v.pitch)}`);

/* ── tampilan ── */

/* Seek bar: waveform di atas (seperti pemutar musik pada umumnya) dan bar garis
   dengan knob di bawahnya. Keduanya bisa diketuk dan digeser. */
function gelHtml(v) {
  return `<div class="mus-gel" data-mus-gel role="slider" tabindex="0" aria-keyshortcuts="ArrowLeft ArrowRight" aria-label="${tr('Posisi lagu')}"
      aria-valuemin="0" aria-valuemax="${Math.round(v.durasi)}" aria-valuenow="${Math.round(v.posisi)}"
      aria-valuetext="${L.formatWaktu(v.posisi)}">
      <canvas aria-hidden="true"></canvas>
      <span class="mus-band" data-mus-band hidden></span>
      <span class="mus-knob" data-mus-knob aria-hidden="true"></span>
      <span class="mus-tanda" data-mus-tanda="a" hidden><b>A</b></span>
      <span class="mus-tanda" data-mus-tanda="b" hidden><b>B</b></span>
      ${(v.durasi > 0 && Array.isArray(v.sel?.penandaPosisi) ? v.sel.penandaPosisi : []).map((p, i) => {
        const pct = Math.max(0, Math.min(100, (Number(p.detik) / v.durasi) * 100));
        return `<button type="button" class="mus-pin-markah" data-mus="penanda-main" data-waktu="${Number(p.detik)}" style="left:${pct.toFixed(3)}%" title="${esc(p.nama || tr('Penanda'))} · ${L.formatWaktu(p.detik)}" aria-label="${tr('Lompat ke penanda')} ${i + 1}: ${esc(p.nama || tr('Penanda'))} (${L.formatWaktu(p.detik)})"></button>`;
      }).join('')}
      <span class="mus-jalur" aria-hidden="true"><span class="mus-isi" data-mus-isi></span></span>
      <span class="mus-knob-bulat" data-mus-knob2 aria-hidden="true"></span>
    </div>`;
}

function penandaHtml(lagu) {
  const items = (Array.isArray(lagu.penandaPosisi) ? lagu.penandaPosisi : []).map((p, i) => ({ p, i })).sort((a, b) => a.p.detik - b.p.detik);
  const segmen = L.normalisasiSegmenLoop(lagu.segmenLoop, lagu.durasi);
  const segmenHtml = `<div class="mus-segmen-blok" data-mus-segmen>
    <h4 class="mus-eq-sub">${tr('Segmen latihan A–B')}</h4>
    ${segmen.length
      ? `<ul class="mus-daftar">${segmen.map(s => `<li class="mus-item"><button type="button" class="mus-item-buka" data-mus="segmen-muat" data-segmen-id="${esc(s.id)}"><span class="mus-item-teks"><span class="mus-item-judul">${esc(s.nama)}</span><span class="mus-item-sub">${L.formatWaktu(s.a)}–${L.formatWaktu(s.b)} · ${Math.round(s.tempo * 100)}%${s.pitch ? ` · ${L.labelPitch(s.pitch)}` : ''}</span></span></button><button type="button" class="mus-ikon-btn mus-ikon-kecil" data-mus="segmen-hapus" data-segmen-id="${esc(s.id)}" aria-label="${tr('Hapus segmen')} ${esc(s.nama)}">${ikon('x')}</button></li>`).join('')}</ul>`
      : `<p class="mus-kosong-kecil">${tr('Tandai A dan B di atas lalu tekan Simpan segmen untuk latihan berulang.')}</p>`}
  </div>`;
  return `<section class="mus-kartu mus-markah" aria-labelledby="mus-h-markah"><header class="mus-kartu-kepala"><div><h3 id="mus-h-markah">${tr('Penanda posisi')}</h3><p class="mus-catatan">${tr('Simpan bagian penting untuk dibuka lagi nanti.')}</p></div><div class="mus-pg-inline"><button type="button" class="mus-chip mus-chip-kecil" data-mus="catat-momen" title="${tr('Catat momen lagu ke Catatan')}">${ikon('catatan')}<span>${tr('Catat momen')}</span></button><button type="button" class="mus-ikon-btn mus-ikon-kecil" data-mus="penanda-tambah" aria-label="${tr('Tandai posisi saat ini')}" title="${tr('Tandai posisi saat ini')}">${ikon('plus')}</button></div></header>${items.length ? `<ul class="mus-daftar">${items.map(({p, i}, urut) => `<li class="mus-item"><button type="button" class="mus-item-buka" data-mus="penanda-main" data-waktu="${Number(p.detik)}"><span class="mus-item-teks"><span class="mus-item-judul">${esc(p.nama || tr('Penanda'))}</span><span class="mus-item-sub">${L.formatWaktu(p.detik)}</span></span></button><button type="button" class="mus-ikon-btn mus-ikon-kecil" data-mus="penanda-hapus" data-indeks="${i}" aria-label="${tr('Hapus penanda')} ${urut+1}">${ikon('x')}</button></li>`).join('')}</ul>` : `<p class="mus-kosong-kecil">${tr('Belum ada penanda posisi.')}</p>`}${segmenHtml}</section>`;
}

function metadataHtml(lagu) {
  return `<section class="mus-kartu mus-metadata" aria-label="${tr('Detail lagu & sampul')}"><h3 class="mus-set-judul-bagian">${tr('Detail lagu & sampul')}</h3><div class="mus-metadata-form"><label>${tr('Judul')}<input class="mus-teks" data-mus-meta="nama" maxlength="180" value="${esc(lagu.nama || '')}"></label><label>${tr('Artis')}<input class="mus-teks" data-mus-meta="artis" maxlength="180" value="${esc(lagu.artis || '')}"></label><label>${tr('Album')}<input class="mus-teks" data-mus-meta="album" maxlength="180" value="${esc(lagu.album || '')}"></label><div class="mus-aksi-baris"><button type="button" class="mus-tombol" data-mus="metadata-simpan">${ikon('check')}<span>${tr('Simpan detail')}</span></button><button type="button" class="mus-chip" data-mus="sampul-pilih">${ikon('sampul')}<span>${tr(lagu.sampulKustom ? 'Ganti sampul pilihan' : 'Pilih sampul dari perangkat')}</span></button></div><p class="mus-catatan">${tr('Perubahan hanya berlaku di pustaka Hara; berkas audio asli tidak diubah.')}</p></div></section>`;
}

/* B3 & C5: Lirik LRC multi-baris tersinkronisasi & interaktif + offset ±0,2s + editor langsung. */
function formatOffsetLirik(offset) {
  const n = L.klampOffsetLirik(offset);
  if (n === 0) return '0.0s';
  return `${n > 0 ? '+' : '−'}${Math.abs(n).toFixed(1)}s`;
}

function lirikHtml(v) {
  const raw = String(v.sel.lirikLrc || '');
  const baris = ambilBarisLrc(v.sel.id, raw);
  const offset = L.klampOffsetLirik(v.sel.lirikOffset);
  const aktif = lirikAktif(baris, v.posisi + offset);
  const indeksAktif = aktif ? aktif.indeks : -1;
  const polos = !baris.length && raw.trim() ? barisLirikPolos(raw) : [];

  let isi = '';
  if (editLirikAktif) {
    isi = `<div class="mus-lirik-editor">
      <textarea class="mus-teks mus-lirik-area" data-mus-lirik-teks rows="7" placeholder="${tr('Tempel lirik LRC ([00:12.34] Baris lirik) atau teks biasa…')}" aria-label="${tr('Editor lirik')}">${esc(raw)}</textarea>
      <div class="mus-aksi-baris">
        <button type="button" class="mus-tombol" data-mus="lirik-simpan">${ikon('check')}<span>${tr('Simpan lirik')}</span></button>
        <button type="button" class="mus-chip mus-chip-hantu" data-mus="lirik-batal">${tr('Batal')}</button>
      </div>
    </div>`;
  } else if (baris.length) {
    isi = `<p class="mus-lirik-kini" data-mus-lirik aria-live="polite">${esc(aktif?.teks || tr('Lirik akan muncul saat diputar.'))}</p>
      <ol class="mus-lirik-daftar" data-mus-lirik-daftar>${baris.map((b, i) => `<li class="mus-lirik-item"><button type="button" class="mus-lirik-baris${i === indeksAktif ? ' aktif' : ''}" data-mus="lirik-seek" data-waktu="${b.waktu}" data-lirik-i="${i}" aria-current="${i === indeksAktif ? 'true' : 'false'}"><span class="mus-lirik-cap">${L.formatWaktu(b.waktu)}</span><span class="mus-lirik-teks">${esc(b.teks)}</span></button></li>`).join('')}</ol>
      <div class="mus-lirik-offset" role="group" aria-label="${tr('Sinkronisasi waktu lirik')}">
        <span class="mus-lirik-offset-label">${tr('Sinkron LRC')}</span>
        <button type="button" class="mus-chip mus-chip-kecil" data-mus="lirik-offset" data-delta="-0.2" aria-label="${tr('Percepat lirik 0,2 detik')}">−0.2s</button>
        <button type="button" class="mus-chip mus-chip-kecil${offset !== 0 ? ' on' : ''}" data-mus="lirik-offset" data-delta="0" data-mus-out="lirikOffset" title="${tr('Reset offset lirik ke 0')}">${formatOffsetLirik(offset)}</button>
        <button type="button" class="mus-chip mus-chip-kecil" data-mus="lirik-offset" data-delta="0.2" aria-label="${tr('Perlambat lirik 0,2 detik')}">+0.2s</button>
      </div>`;
  } else if (polos.length) {
    isi = `<p class="mus-sr-only" data-mus-lirik>${esc(polos[0])}</p>
      <div class="mus-lirik-polos">${polos.map(p => `<p>${esc(p)}</p>`).join('')}</div>`;
  } else {
    isi = `<p class="mus-lirik-kosong" data-mus-lirik>${tr('Lirik lokal belum ditambahkan.')}</p>`;
  }

  return `<section class="mus-lirik" aria-label="${tr('Lirik lokal')}">
    ${isi}
    <div class="mus-lirik-aksi">
      ${raw ? `<button type="button" class="mus-chip mus-chip-hantu" data-mus="lirik-penuh">${ikon('penuh')}<span>${tr('Layar penuh')}</span></button>` : ''}
      <button type="button" class="mus-chip mus-chip-hantu" data-mus="lirik-edit">${ikon('plus')}<span>${tr(raw ? 'Edit lirik' : 'Tempel lirik')}</span></button>
      <button type="button" class="mus-chip mus-chip-hantu" data-mus="lirik-impor">${ikon('impor')}<span>${tr(raw ? 'Ganti berkas LRC' : 'Muat berkas LRC')}</span></button>
      ${raw ? `<button type="button" class="mus-chip mus-chip-hantu" data-mus="lirik-hapus">${tr('Hapus lirik')}</button>` : ''}
    </div>
  </section>`;
}

/* B2: Laci tab alat sekunder agar layar pemutar utama rapi di 1 layar HP. */
function alatSekunderHtml(v) {
  const jmlPenanda = Array.isArray(v.sel.penandaPosisi) ? v.sel.penandaPosisi.length : 0;
  const adaLirik = !!(v.sel.lirikLrc && v.sel.lirikLrc.trim());
  const tabs = [
    { id: 'lirik', label: tr('Lirik lokal'), badge: adaLirik ? '•' : '' },
    { id: 'penanda', label: tr('Penanda'), badge: jmlPenanda ? String(jmlPenanda) : '' },
    { id: 'detail', label: tr('Detail'), badge: '' },
  ];
  return `<div class="mus-alat-sekunder" data-mus-alat>
    <div class="mus-tab-bar" role="tablist" aria-label="${tr('Alat lagu')}">
      ${tabs.map(t => `<button type="button" class="mus-tab${tabAktif === t.id ? ' on' : ''}" role="tab" aria-selected="${tabAktif === t.id}" data-mus="tab" data-tab="${t.id}"><span>${t.label}</span>${t.badge ? `<b class="mus-tab-badge">${t.badge}</b>` : ''}</button>`).join('')}
    </div>
    <div class="mus-tab-panel" role="tabpanel" data-tab-panel="lirik"${tabAktif === 'lirik' ? '' : ' hidden'}>${lirikHtml(v)}</div>
    <div class="mus-tab-panel" role="tabpanel" data-tab-panel="penanda"${tabAktif === 'penanda' ? '' : ' hidden'}>${penandaHtml(v.sel)}</div>
    <div class="mus-tab-panel" role="tabpanel" data-tab-panel="detail"${tabAktif === 'detail' ? '' : ' hidden'}>${metadataHtml(v.sel)}</div>
  </div>`;
}

function pemutarHtml(v) {
  if (!v.sel) {
    return `<article class="mus-pemutar mus-pemutar-kosong">
      <div class="mus-sampul-besar mus-sampul-kosong" aria-hidden="true">${ikon('nota')}</div>
      <div class="mus-judul-blok">
        <h2 class="mus-judul">${tr('Belum ada lagu')}</h2>
        <p class="mus-sub">${tr(A.bisaPindaiPustakaPerangkat() ? 'Lagu dari penyimpanan akan muncul otomatis.' : 'Impor lagu dari perangkat untuk mulai. Lagu tetap tersimpan di aplikasi.')}</p>
      </div>
      <button type="button" class="mus-tombol-utama" data-mus="impor">${ikon(A.bisaPindaiPustakaPerangkat() ? 'repeat' : 'impor')}<span>${tr(A.bisaPindaiPustakaPerangkat() ? 'Pindai ulang penyimpanan' : 'Impor lagu')}</span></button>
    </article>`;
  }
  const putar = v.status === 'putar';
  const memuat = v.status === 'memuat';
  const pa = v.loop.a !== null && v.loop.a !== undefined;
  const pb = v.loop.b !== null && v.loop.b !== undefined;
  return `<article class="mus-pemutar${putar ? ' mus-main' : ''} mus-ambient-aktif" data-ambient-id="${esc(v.sel.id)}" style="--mus-ambient-hue:${L.hueDariId(v.sel.id)}">
    <div class="mus-sampul-besar" data-sampul-id="${esc(v.sel.id)}" aria-hidden="true"></div>
    <div class="mus-judul-blok">
      <h2 class="mus-judul" data-mus-out="judul">${esc(v.sel.nama)}</h2>
      ${v.sel.artis || v.sel.album ? `<p class="mus-artis-baris" data-mus-out="artis">${esc([v.sel.artis, v.sel.album].filter(Boolean).join(' · '))}</p>` : ''}
      <p class="mus-sub" data-mus-out="sub">${subLagu(v)}</p>
      <div class="mus-status-audio">
        <span class="mus-limiter" role="status" aria-live="polite" data-mus-out="limiter">${v.limiterDb < -1 ? `${tr('Pembatas puncak bekerja')} · ${Math.abs(v.limiterDb).toFixed(1)} dB` : tr('Pembatas puncak siaga')}</span>
        <span class="mus-status-sep" aria-hidden="true">·</span>
        <span class="mus-limiter" data-mus-out="normalisasi">${ambilSet().normalisasiKenyaringan ? `${tr('Normalisasi')} ${v.levelNormalisasiDb > 0 ? '+' : ''}${v.levelNormalisasiDb.toFixed(1)} dB` : tr('Normalisasi mati')}</span>
      </div>
    </div>
    <div class="mus-gel-blok">
      ${gelHtml(v)}
      <div class="mus-waktu"><span data-mus-out="posisi">${L.formatWaktu(v.posisi)}</span><span data-mus-out="sisa">−${L.formatWaktu(Math.max(0, v.durasi - v.posisi))}</span></div>
    </div>
    <div class="mus-transport" role="group" aria-label="${tr('Kontrol pemutaran')}" aria-describedby="mus-pintasan">
      <button type="button" class="mus-btn" data-mus="sebelumnya" aria-keyshortcuts="P" aria-label="${tr('Sebelumnya')}">${ikon('prev')}</button>
      <button type="button" class="mus-btn" data-mus="mundur" aria-label="${tr('Mundur 10 detik')}">${ikon('mundur')}</button>
      <button type="button" class="mus-play" data-mus="putar" data-mus-out="putar" aria-keyshortcuts="Space" aria-label="${putar ? tr('Jeda') : tr('Putar')}">${ikon(putar ? 'pause' : 'play')}</button>
      <button type="button" class="mus-btn" data-mus="maju" aria-label="${tr('Maju 10 detik')}">${ikon('maju')}</button>
      <button type="button" class="mus-btn" data-mus="berikutnya" aria-keyshortcuts="N" aria-label="${tr('Berikutnya')}">${ikon('next')}</button>
    </div>
    <p id="mus-pintasan" class="mus-sr-only">${tr('Pintasan keyboard: Spasi putar atau jeda, panah kiri dan kanan mundur atau maju 5 detik, N lagu berikutnya, P lagu sebelumnya.')}</p>
    ${modeHtml(v.sel)}
    <div class="mus-loop" role="group" aria-label="${tr('Loop A-B')}">
      <button type="button" class="mus-chip" data-mus="loop-a">A <span data-mus-out="a">${pa ? L.formatWaktu(v.loop.a) : '–'}</span></button>
      <button type="button" class="mus-chip" data-mus="loop-b">B <span data-mus-out="b">${pb ? L.formatWaktu(v.loop.b) : '–'}</span></button>
      <button type="button" class="mus-chip${pa && pb && v.loop.aktif ? ' on' : ''}" data-mus="loop-on" data-mus-out="loopOn"
        aria-pressed="${!!(pa && pb && v.loop.aktif)}"${pa && pb ? '' : ' disabled'}>${ikon('loop')}<span>${tr('Ulangi A–B')}</span></button>
      <button type="button" class="mus-chip mus-chip-hantu" data-mus="loop-reset" data-mus-out="loopReset"${pa || pb ? '' : ' disabled'}>${tr('Hapus A–B')}</button>
    </div>
    <div class="mus-loop-halus" data-mus-out="loopHalus" role="group" aria-label="${tr('Geser halus A–B')}"${pa || pb ? '' : ' hidden'}>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="loop-geser" data-titik="a" data-delta="-0.5" data-mus-out="loopAMin"${pa ? '' : ' disabled'}>A −0.5s</button>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="loop-geser" data-titik="a" data-delta="0.5" data-mus-out="loopAPlus"${pa ? '' : ' disabled'}>A +0.5s</button>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="loop-geser" data-titik="b" data-delta="-0.5" data-mus-out="loopBMin"${pb ? '' : ' disabled'}>B −0.5s</button>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="loop-geser" data-titik="b" data-delta="0.5" data-mus-out="loopBPlus"${pb ? '' : ' disabled'}>B +0.5s</button>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="loop-simpan" data-mus-out="loopSimpan"${pa && pb ? '' : ' disabled'}>${ikon('plus')}<span>${tr('Simpan segmen')}</span></button>
    </div>
    ${alatSekunderHtml(v)}
  </article>`;
}

/* C3: Label & panel akses cepat Sleep Timer di layar pemutar utama. */
function labelTidurCepat() {
  const info = T.tidurInfo();
  if (!info.aktif) return '';
  if (info.mode === 'waktu') return L.formatWaktu(T.sisaTidurDetik());
  if (info.mode === 'lagu') return tr('Akhir lagu');
  return tr('Akhir daftar');
}

function panelTidurCepatHtml() {
  if (!panelTidurTerbuka) return '';
  const info = T.tidurInfo();
  const menit = [15, 30, 45, 60];
  return `<div class="mus-tidur-cepat" data-mus-tidur-panel role="region" aria-label="${tr('Sleep timer cepat')}">
    ${menit.map(m => `<button type="button" class="mus-chip mus-chip-kecil" data-mus="tidur-set" data-mode="waktu" data-menit="${m}">${m} ${tr('mnt')}</button>`).join('')}
    <button type="button" class="mus-chip mus-chip-kecil${info.aktif && info.mode === 'lagu' ? ' on' : ''}" data-mus="tidur-set" data-mode="lagu">${tr('Akhir lagu')}</button>
    ${info.aktif ? `<button type="button" class="mus-chip mus-chip-kecil mus-chip-hantu" data-mus="tidur-batal">${tr('Batalkan')}</button>` : ''}
  </div>`;
}

/* Tombol mode: acak, favorit 1-ketuk (B5), sleep timer cepat (C3), dan ulang. */
function modeHtml(lagu) {
  const set = ambilSet();
  const antre = A.antreanLagu().length;
  const lencana = set.ulang === 'antrean' && antre > 0 ? `<b>${antre}</b>` : '';
  const fav = !!(lagu && lagu.favorit);
  const infoTidur = T.tidurInfo();
  const lblTidur = labelTidurCepat();
  return `<div class="mus-mode" role="group" aria-label="${tr('Mode pemutaran')}">
      <button type="button" class="mus-modebtn${set.acak !== 'mati' ? ' on' : ''}" data-mus="acak" aria-label="${tr(LABEL_ACAK[set.acak])}">${ikon(IKON_ACAK[set.acak])}</button>
      <button type="button" class="mus-modebtn mus-fav-btn${fav ? ' on' : ''}" data-mus="favorit" aria-pressed="${fav}" aria-label="${tr(fav ? 'Hapus favorit' : 'Tambah favorit')}">${ikon('bintang')}</button>
      <button type="button" class="mus-modebtn mus-tidur-btn${infoTidur.aktif || panelTidurTerbuka ? ' on' : ''}" data-mus="tidur-panel" aria-expanded="${panelTidurTerbuka}" aria-label="${tr('Sleep timer cepat')}">${ikon('jam')}<span class="mus-tidur-lencana" data-mus-out="tidurLabel"${lblTidur ? '' : ' hidden'}>${esc(lblTidur)}</span></button>
      <button type="button" class="mus-modebtn${set.ulang !== 'urut' ? ' on' : ''}" data-mus="ulang" aria-label="${tr(LABEL_ULANG[set.ulang])}">${ikon(IKON_ULANG[set.ulang])}${lencana}</button>
    </div>${panelTidurCepatHtml()}`;
}

/* C7: Speed Trainer bertahap pada Loop A–B (otomatis menaikkan tempo tiap N putaran). */
function speedTrainerHtml(v, dis) {
  const st = M.infoSpeedTrainer();
  const mulaiOpsi = [0.6, 0.7, 0.75, 0.8];
  const targetOpsi = [1.0, 1.1, 1.2];
  const langkahOpsi = [0.05, 0.1];
  const tiapOpsi = [1, 2, 4];
  return `<div class="mus-trainer" data-mus-trainer>
    <div class="mus-baris-saklar">
      <div>
        <strong class="mus-trainer-judul">${tr('Speed Trainer (Loop A–B)')}</strong>
        <p class="mus-catatan">${st.aktif ? `${tr('Putaran')} ${st.putaran} · ${Math.round(st.mulai * 100)}% → ${Math.round(st.target * 100)}% (+${Math.round(st.langkah * 100)}% / ${st.setiapPutaran}×)` : tr('Naikkan tempo otomatis tiap beberapa putaran loop A–B.')}</p>
      </div>
      <button type="button" class="mus-saklar${st.aktif ? ' on' : ''}" role="switch" aria-checked="${st.aktif}" aria-label="${tr('Speed Trainer (Loop A–B)')}" data-mus="trainer-toggle"${dis}><span></span></button>
    </div>
    <div class="mus-trainer-opsi"${st.aktif ? '' : ' hidden'}>
      <div class="mus-trainer-baris"><span>${tr('Mulai')}</span><div class="mus-pg-inline">${mulaiOpsi.map(x => `<button type="button" class="mus-chip mus-chip-kecil${Math.abs(st.mulai - x) < 0.005 ? ' on' : ''}" data-mus="trainer-opsi" data-kunci="mulai" data-nilai="${x}">${Math.round(x * 100)}%</button>`).join('')}</div></div>
      <div class="mus-trainer-baris"><span>${tr('Target')}</span><div class="mus-pg-inline">${targetOpsi.map(x => `<button type="button" class="mus-chip mus-chip-kecil${Math.abs(st.target - x) < 0.005 ? ' on' : ''}" data-mus="trainer-opsi" data-kunci="target" data-nilai="${x}">${Math.round(x * 100)}%</button>`).join('')}</div></div>
      <div class="mus-trainer-baris"><span>${tr('Naik')}</span><div class="mus-pg-inline">${langkahOpsi.map(x => `<button type="button" class="mus-chip mus-chip-kecil${Math.abs(st.langkah - x) < 0.005 ? ' on' : ''}" data-mus="trainer-opsi" data-kunci="langkah" data-nilai="${x}">+${Math.round(x * 100)}%</button>`).join('')}</div></div>
      <div class="mus-trainer-baris"><span>${tr('Tiap')}</span><div class="mus-pg-inline">${tiapOpsi.map(x => `<button type="button" class="mus-chip mus-chip-kecil${st.setiapPutaran === x ? ' on' : ''}" data-mus="trainer-opsi" data-kunci="setiapPutaran" data-nilai="${x}">${x}×</button>`).join('')}</div></div>
    </div>
  </div>`;
}

function kontrolHtml(v) {
  const dis = v.sel ? '' : ' disabled';
  const tp = Math.round(L.klampTempo(v.tempo) * 100);
  const pTempo = pRange(50, 200, tp);
  const pPitch = pRange(L.PITCH_MIN, L.PITCH_MAX, v.pitch);
  const preset = L.PRESET_TEMPO.map(x => {
    const on = Math.abs(v.tempo - x) < 0.001;
    return `<button type="button" class="mus-chip${on ? ' on' : ''}" data-mus="tempo-preset" data-nilai="${x}" aria-pressed="${on}"${dis}>${Math.round(x * 100)}%</button>`;
  }).join('');
  return `<section class="mus-kartu" aria-labelledby="mus-h-tempo">
    <header class="mus-kartu-kepala">
      <div><h3 id="mus-h-tempo">${tr('Tempo')}</h3><p class="mus-catatan">${tr('Lebih cepat atau lambat, nada tidak berubah')}</p></div>
      <output class="mus-nilai" data-mus-out="tempoNilai">${tp}%</output>
    </header>
    <input type="range" class="mus-range" style="--p:${pTempo}" min="50" max="200" step="1" value="${tp}" data-mus-range="tempo" aria-label="${tr('Tempo')}"${dis}>
    <div class="mus-skala" aria-hidden="true"><span>50%</span><span>100%</span><span>200%</span></div>
    <div class="mus-preset">${preset}</div>
    <button type="button" class="mus-chip mus-chip-hantu mus-chip-lebar" data-mus="tempo-reset"${dis}>${ikon('reset')}<span>${tr('Atur ulang')}</span></button>
    ${speedTrainerHtml(v, dis)}
  </section>
  <section class="mus-kartu" aria-labelledby="mus-h-nada">
    <header class="mus-kartu-kepala">
      <div><h3 id="mus-h-nada">${tr('Nada')}</h3><p class="mus-catatan">${tr('Naik atau turun semitone, kecepatan tidak berubah')}</p></div>
      <output class="mus-nilai" data-mus-out="pitchNilai">${L.labelPitch(v.pitch)}</output>
    </header>
    <input type="range" class="mus-range" style="--p:${pPitch}" min="${L.PITCH_MIN}" max="${L.PITCH_MAX}" step="${L.PITCH_LANGKAH}" value="${L.angkaPitch(v.pitch)}" data-mus-range="pitch" aria-label="${tr('Nada')}"${dis}>
    <div class="mus-skala" aria-hidden="true"><span>−12</span><span>0</span><span>+12</span></div>
    <div class="mus-nada-baris">
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="pitch-step" data-nilai="-1"${dis} aria-label="${tr('Turun 1 semitone')}">−1</button>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="pitch-step" data-nilai="-0.01"${dis} aria-label="${tr('Turun 0,01 semitone')}">−0.01</button>
      <input type="text" class="mus-angka" inputmode="decimal" autocomplete="off"
        value="${L.angkaPitch(v.pitch)}" data-mus-num="pitch" aria-label="${tr('Nada (semitone)')}"${dis}>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="pitch-step" data-nilai="0.01"${dis} aria-label="${tr('Naik 0,01 semitone')}">+0.01</button>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="pitch-step" data-nilai="1"${dis} aria-label="${tr('Naik 1 semitone')}">+1</button>
    </div>
    <button type="button" class="mus-chip mus-chip-hantu mus-chip-lebar" data-mus="pitch-reset"${dis}>${ikon('reset')}<span>${tr('Atur ulang')}</span></button>
  </section>`;
}

function pustakaHtml(v) {
  const antre = A.antreanLagu();
  const langsung = A.bisaPindaiPustakaPerangkat();
  const itemRingkas = v.daftar.slice(0, 5);
  const items = itemRingkas.map(x => {
    const aktif = v.sel && x.id === v.sel.id;
    const sedang = aktif && v.status === 'putar';
    const dalamAntre = antre.includes(x.id);
    const asal = x.sumber === 'perangkat' && x.lokasi ? ` · ${x.lokasi}` : '';
    return `<li class="mus-item${aktif ? ' aktif' : ''}">
      <button type="button" class="mus-item-buka" data-mus="pilih" data-id="${esc(x.id)}" aria-current="${aktif ? 'true' : 'false'}">
        <span class="mus-thumb-wrap"><span class="mus-thumb" data-sampul-id="${esc(x.id)}"></span>${sedang ? eqHtml : ''}</span>
        <span class="mus-item-teks">
          <span class="mus-item-judul">${esc(x.nama)}</span>
          <span class="mus-item-sub">${L.formatWaktu(x.durasi)}${x.ukuran ? ` · ${ukuranTeks(x.ukuran)}` : ''}${esc(asal)}</span>
        </span>
      </button>
      <button type="button" class="mus-item-antre${dalamAntre ? ' on' : ''}" data-mus="antre" data-id="${esc(x.id)}" aria-pressed="${dalamAntre}" aria-label="${tr(dalamAntre ? 'Keluarkan dari antrean' : 'Tambahkan ke antrean')}">
        ${ikon(dalamAntre ? 'check' : 'plus')}
      </button>
      ${x.sumber === 'perangkat' ? '' : `<button type="button" class="mus-item-hapus" data-mus="hapus" data-id="${esc(x.id)}" aria-label="${tr('Hapus lagu')}">
        ${ikon('trash')}<span class="mus-hapus-teks">${tr('Ketuk lagi')}</span>
      </button>`}
    </li>`;
  }).join('');
  const statusPindai = A.statusPindaiPustakaPerangkat();
  const kosong = langsung
    ? statusPindai === 'izin'
      ? tr('Izinkan akses audio agar semua lagu di penyimpanan muncul di sini.')
      : statusPindai === 'siap'
        ? tr('Tidak ditemukan audio di penyimpanan perangkat.')
        : statusPindai === 'gagal'
          ? tr('Gagal membaca lagu di penyimpanan. Ketuk Pindai ulang.')
          : tr('Pustaka perangkat sedang dipindai; lagu akan muncul otomatis di sini.')
    : tr('Belum ada lagu. Lagu yang sudah diunduh di perangkat juga bisa diimpor.');
  return `<section class="mus-kartu mus-pustaka" aria-labelledby="mus-h-pustaka">
    <header class="mus-kartu-kepala">
      <div><h3 id="mus-h-pustaka">${tr('Pustaka')}</h3><p class="mus-catatan">${v.daftar.length} ${tr('lagu')}</p></div>
      <button type="button" class="mus-tombol" data-mus="impor">${ikon(langsung ? 'repeat' : 'plus')}<span>${tr(langsung ? 'Pindai ulang' : 'Impor')}</span></button>
    </header>
    ${!langsung ? `<button type="button" class="mus-chip mus-chip-hantu" data-mus="folder-impor">${ikon('list')}<span>${tr('Impor folder musik')}</span></button>` : ''}
    ${langsung ? `<p class="mus-pustaka-batas">${tr('Audio yang diindeks Android muncul otomatis. Berkas privat atau belum diindeks tidak dapat dipindai Hara; WebM di koleksi video memerlukan izin video.')}</p>` : ''}
    ${items
      ? `<ul class="mus-daftar">${items}</ul>`
      : `<p class="mus-kosong-kecil">${kosong}</p>`}
    ${v.daftar.length > 5 ? `<button type="button" class="mus-tombol mus-pustaka-lebih" data-mus="pustaka">${ikon('list')}<span>${tr('Lihat semua lagu')} (${v.daftar.length})</span>${ikon('chev')}</button>` : ''}
  </section>`;
}

export function musikView() {
  const v = tampilan();
  const bisa = M.didukung();
  const peringatan = bisa ? '' : `<p class="mus-peringatan">${tr('Peramban ini tidak mendukung pemutar audio.')}</p>`;
  const latar = v.sel ? `<div class="mus-latar" data-sampul-id="${esc(v.sel.id)}" aria-hidden="true"></div>` : '';
  return `<div class="mus mus-pemutar-halaman" data-mus-root>
    ${latar}
    <header class="mus-atas">
      <p class="mus-atas-teks">${v.daftar.length} ${tr('lagu di perangkat')}</p>
      <div class="mus-atas-aksi">
        <button type="button" class="mus-ikon-btn" data-mus="impor" aria-label="${tr(A.bisaPindaiPustakaPerangkat() ? 'Pindai ulang penyimpanan' : 'Impor lagu')}">${ikon(A.bisaPindaiPustakaPerangkat() ? 'repeat' : 'impor')}</button>
        <button type="button" class="mus-ikon-btn" data-mus="buka-pustaka" aria-label="${tr('Pustaka lagu')}">${ikon('cari')}</button>
        <button type="button" class="mus-ikon-btn" data-mus="antrean" aria-label="${tr('Antrean')} (${A.antreanLagu().length})">${ikon('antrean')}<b class="mus-lencana-antrean">${A.antreanLagu().length}</b></button>
        <button type="button" class="mus-ikon-btn" data-mus="daftar" aria-label="${tr('Daftar putar')}">${ikon('list')}</button>
        <button type="button" class="mus-ikon-btn" data-mus="eq" aria-label="${tr('Efek & Visual')}">${ikon('eq')}</button>
        <button type="button" class="mus-ikon-btn" data-mus="pengaturan" aria-label="${tr('Pengaturan Musik')}">${ikon('sliders')}</button>
      </div>
    </header>
    ${peringatan}
    <div class="mus-kolom mus-kiri">${pemutarHtml(v)}</div>
    <div class="mus-kolom mus-kanan">${kontrolHtml(v)}${pustakaHtml(v)}</div>
    <input type="file" accept=".lrc,text/plain" class="mus-berkas" data-mus-lrc hidden>
    <input type="file" accept="image/*" class="mus-berkas" data-mus-cover hidden>
    <input type="file" accept="audio/*,video/webm,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus,.flac,.webm,.aif,.aiff,.caf,.3gp" multiple class="mus-berkas" data-mus-berkas hidden>
    <input type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac,.webm,.aif,.aiff" multiple webkitdirectory directory class="mus-berkas" data-mus-folder hidden>
  </div>`;
}

/* ── pembaruan DOM tanpa render ulang ── */

function set(sel, teks) {
  const el = document.querySelector(sel);
  if (el && el.textContent !== teks) el.textContent = teks;
}

function render() {
  if (cur === 'musik') go('musik', { segar: true });
}

function perbaruiSorotLirik(baris, posisiTampil, raw) {
  const aktifLirik = lirikAktif(baris, posisiTampil);
  if (baris.length) {
    set('[data-mus-lirik]', aktifLirik?.teks || tr('Lirik akan muncul saat diputar.'));
    const indeks = aktifLirik ? aktifLirik.indeks : -1;
    if (indeks !== lirikIndeksTerakhir) {
      lirikIndeksTerakhir = indeks;
      const daftarEl = document.querySelector('[data-mus-lirik-daftar]');
      if (daftarEl) {
        daftarEl.querySelectorAll('.mus-lirik-baris.aktif').forEach(el => {
          el.classList.remove('aktif');
          el.setAttribute('aria-current', 'false');
        });
        if (indeks >= 0) {
          const elAktif = daftarEl.querySelector(`[data-lirik-i="${indeks}"]`);
          if (elAktif) {
            elAktif.classList.add('aktif');
            elAktif.setAttribute('aria-current', 'true');
            const panel = daftarEl.closest('[data-tab-panel]');
            if ((!panel || !panel.hidden) && typeof elAktif.scrollIntoView === 'function') {
              try { elAktif.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch {}
            }
          }
        }
      }
    }
  } else if (!raw) {
    set('[data-mus-lirik]', tr('Lirik lokal belum ditambahkan.'));
  }
}

/* Dipanggil dari onMesin: lagu baru → render penuh; tick waktu → jalur cepat
   ringan (tanpa menyentuh slider tempo/pitch/loop/pustaka 5×/detik). */
export function segarkanLayar(jenis) {
  if (cur !== 'musik') return;
  const adaDOM = !!document.querySelector('.mus-pemutar:not(.mus-pemutar-kosong)');
  const v = tampilan();
  if (jenis === 'lagu' || adaDOM !== !!v.sel) { editLirikAktif = false; lirikIndeksTerakhir = -2; render(); return; }
  if (!v.sel) return;

  const posisiTampil = seretGel && seretPosisi !== null ? seretPosisi : v.posisi;
  set('[data-mus-out="posisi"]', L.formatWaktu(posisiTampil));
  set('[data-mus-out="sisa"]', `−${L.formatWaktu(Math.max(0, v.durasi - posisiTampil))}`);
  set('[data-mus-out="limiter"]', v.limiterDb < -1 ? `${tr('Pembatas puncak bekerja')} · ${Math.abs(v.limiterDb).toFixed(1)} dB` : tr('Pembatas puncak siaga'));

  const offsetLirik = L.klampOffsetLirik(v.sel.lirikOffset);
  perbaruiSorotLirik(ambilBarisLrc(v.sel.id, v.sel.lirikLrc), posisiTampil + offsetLirik, v.sel.lirikLrc);

  if (jenis === 'waktu') {
    gambarGel({ ...v, posisi: posisiTampil });
    return;
  }

  set('[data-mus-out="judul"]', v.sel.nama);
  set('[data-mus-out="sub"]', subLagu(v));
  set('[data-mus-out="normalisasi"]', ambilSet().normalisasiKenyaringan ? `${tr('Normalisasi')} ${v.levelNormalisasiDb > 0 ? '+' : ''}${v.levelNormalisasiDb.toFixed(1)} dB` : tr('Normalisasi mati'));
  set('[data-mus-out="tempoNilai"]', persenTeks(v.tempo));
  set('[data-mus-out="pitchNilai"]', L.labelPitch(v.pitch));

  const rentang = document.querySelector('[data-mus-range="tempo"]');
  if (rentang && document.activeElement !== rentang) rentang.value = String(Math.round(L.klampTempo(v.tempo) * 100));
  if (rentang) rentang.style.setProperty('--p', pRange(50, 200, Math.round(L.klampTempo(v.tempo) * 100)));
  const rPitch = document.querySelector('[data-mus-range="pitch"]');
  if (rPitch && document.activeElement !== rPitch) rPitch.value = L.angkaPitch(v.pitch);
  if (rPitch) rPitch.style.setProperty('--p', pRange(L.PITCH_MIN, L.PITCH_MAX, v.pitch));
  const angka = document.querySelector('[data-mus-num="pitch"]');
  if (angka && document.activeElement !== angka) angka.value = L.angkaPitch(v.pitch);

  document.querySelectorAll('[data-mus="tempo-preset"]').forEach(b => {
    const on = Math.abs(v.tempo - Number(b.dataset.nilai)) < 0.001;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });

  const putar = v.status === 'putar';
  const btn = document.querySelector('[data-mus-out="putar"]');
  if (btn) {
    const ikonBaru = putar ? 'pause' : 'play';
    if (btn.dataset.ikon !== ikonBaru) {
      btn.dataset.ikon = ikonBaru;
      btn.innerHTML = ikon(ikonBaru);
      btn.setAttribute('aria-label', putar ? tr('Jeda') : tr('Putar'));
    }
  }
  document.querySelector('.mus-pemutar')?.classList.toggle('mus-main', putar);

  const pa = v.loop.a !== null && v.loop.a !== undefined;
  const pb = v.loop.b !== null && v.loop.b !== undefined;
  set('[data-mus-out="a"]', pa ? L.formatWaktu(v.loop.a) : '–');
  set('[data-mus-out="b"]', pb ? L.formatWaktu(v.loop.b) : '–');
  const on = document.querySelector('[data-mus-out="loopOn"]');
  if (on) {
    on.disabled = !(pa && pb);
    on.setAttribute('aria-pressed', String(!!(pa && pb && v.loop.aktif)));
    on.classList.toggle('on', !!(pa && pb && v.loop.aktif));
  }
  const reset = document.querySelector('[data-mus-out="loopReset"]');
  if (reset) reset.disabled = !(pa || pb);
  const halus = document.querySelector('[data-mus-out="loopHalus"]');
  if (halus) {
    halus.hidden = !(pa || pb);
    const aMin = halus.querySelector('[data-mus-out="loopAMin"]');
    const aPlus = halus.querySelector('[data-mus-out="loopAPlus"]');
    const bMin = halus.querySelector('[data-mus-out="loopBMin"]');
    const bPlus = halus.querySelector('[data-mus-out="loopBPlus"]');
    const simpan = halus.querySelector('[data-mus-out="loopSimpan"]');
    if (aMin) aMin.disabled = !pa;
    if (aPlus) aPlus.disabled = !pa;
    if (bMin) bMin.disabled = !pb;
    if (bPlus) bPlus.disabled = !pb;
    if (simpan) simpan.disabled = !(pa && pb);
  }

  const kunci = `${v.sel.id}|${v.status}|${v.daftar.length}`;
  if (kunci !== kunciPustaka) {
    kunciPustaka = kunci;
    const kartu = document.querySelector('.mus-pustaka');
    if (kartu) {
      kartu.outerHTML = pustakaHtml(v);
      segarSampul(document.querySelector('.mus-pustaka'));
    }
  }

  gambarGel({ ...v, posisi: posisiTampil });
}

/* Seek bar: posisi, isian, rentang loop, dan penanda A/B. Waveform digambar
   hanya bila gayanya 'gelombang'. */
function gambarGel(v) {
  const g = document.querySelector('[data-mus-gel]');
  if (!g) return;
  const d = v.durasi > 0 ? v.durasi : 0;
  const kemajuan = d > 0 ? Math.min(1, v.posisi / d) : 0;
  const pct = x => `${(x * 100).toFixed(3)}%`;

  const knob = g.querySelector('[data-mus-knob]');
  if (knob) knob.style.left = pct(kemajuan);
  const knob2 = g.querySelector('[data-mus-knob2]');
  if (knob2) knob2.style.left = pct(kemajuan);
  const isi = g.querySelector('[data-mus-isi]');
  if (isi) isi.style.width = pct(kemajuan);

  const adaLoop = v.loop && v.loop.a !== null && v.loop.b !== null && d > 0;
  const band = g.querySelector('[data-mus-band]');
  if (band) {
    band.hidden = !adaLoop;
    if (adaLoop) {
      band.style.left = pct(v.loop.a / d);
      band.style.width = pct((v.loop.b - v.loop.a) / d);
    }
  }
  const tA = g.querySelector('[data-mus-tanda="a"]');
  const tB = g.querySelector('[data-mus-tanda="b"]');
  const adaA = v.loop && v.loop.a !== null && d > 0;
  const adaB = v.loop && v.loop.b !== null && d > 0;
  if (tA) { tA.hidden = !adaA; if (adaA) tA.style.left = pct(v.loop.a / d); }
  if (tB) { tB.hidden = !adaB; if (adaB) tB.style.left = pct(v.loop.b / d); }

  const cv = g.querySelector('canvas');
  if (cv) gambarWaveform(cv, v, kemajuan);

  g.setAttribute('aria-valuenow', String(Math.round(v.posisi)));
  g.setAttribute('aria-valuetext', L.formatWaktu(v.posisi));
}

function ukurKanvasGel(cv) {
  const r = cv.getBoundingClientRect();
  gelUkuran = { w: Math.max(1, Math.floor(r.width)), h: Math.max(1, Math.floor(r.height)) };
  gelRenderKunci = '';
}

function gambarWaveform(cv, v, kemajuan) {
  if (!gelUkuran.w || !gelUkuran.h) ukurKanvasGel(cv);
  const w = gelUkuran.w || 1;
  const h = gelUkuran.h || 1;
  const dpr = self.devicePixelRatio || 1;
  const puncak = (v.terpasang ? M.puncakAktif(JUMLAH_BAR) : null) || (v.sel ? S.ambilGelombang(v.sel.id) : null);
  const barAktif = Math.floor(kemajuan * JUMLAH_BAR);
  const warna = warnaGelombang();
  const kunciBaru = `${v.sel?.id || ''}|${warna.tema}|${w}x${h}@${dpr}|${puncak ? 1 : 0}|${barAktif}`;
  if (kunciBaru === gelRenderKunci) return;
  gelRenderKunci = kunciBaru;

  if (cv.width !== Math.floor(w * dpr) || cv.height !== Math.floor(h * dpr)) {
    cv.width = Math.floor(w * dpr);
    cv.height = Math.floor(h * dpr);
  }
  const c = cv.getContext('2d');
  if (!c) return;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const bw = w / JUMLAH_BAR;
  for (let i = 0; i < JUMLAH_BAR; i++) {
    const nilai = puncak ? puncak[i] : 0.18;
    const tinggi = Math.max(2, nilai * h * 0.9);
    c.fillStyle = (i + 0.5) / JUMLAH_BAR <= kemajuan ? warna.main : warna.redup;
    c.fillRect(i * bw + bw * 0.22, (h - tinggi) / 2, Math.max(1, bw * 0.56), tinggi);
  }
}

/* ── aksi dari pengguna ── */

/* Pastikan lagu terpilih sudah dimuat di mesin (dijeda), lalu jalankan fn. */
async function siapkanLalu(fn) {
  const v = tampilan();
  if (!v.sel) return;
  const k = M.keadaan();
  /* Lagu ini sedang didekode: tunda aksi sampai siap, jangan dibuang. */
  if (k.id === v.sel.id && k.status === 'memuat') { A.antrikan(v.sel.id, fn); return; }
  if (!v.terpasang) {
    await A.mainkanLagu(v.sel.id, { putar: false });
    if (M.keadaan().id !== v.sel.id) return;   /* sudah pindah lagu */
  }
  if (!M.keadaan().durasi) return;
  fn();
}

async function putarSel() {
  const v = tampilan();
  if (!v.sel) { toast(tr('Belum ada lagu')); return; }
  if (!v.terpasang) { await A.mainkanLagu(v.sel.id); return; }
  await A.togglePutarUtama();
}

function seekDenganMuat(detik) {
  siapkanLalu(() => M.seek(detik));
}

function aturNada(nilai) {
  siapkanLalu(() => M.setPitch(nilai));
}

function hapusDenganDuaKetuk(btn) {
  const id = btn.dataset.id;
  if (hapusSiap !== id) {
    clearTimeout(hapusTimer);
    document.querySelectorAll('.mus-item-hapus.siap').forEach(b => b.classList.remove('siap'));
    hapusSiap = id;
    btn.classList.add('siap');
    hapusTimer = setTimeout(() => {
      hapusSiap = null;
      btn.classList.remove('siap');
    }, 3000);
    return;
  }
  clearTimeout(hapusTimer);
  hapusSiap = null;
  A.hapusLagu(id).then(render);
}

function segarLabelTidur() {
  const lbl = labelTidurCepat();
  const el = document.querySelector('[data-mus-out="tidurLabel"]');
  if (el) {
    el.textContent = lbl;
    el.hidden = !lbl;
  }
}

function aturTickTidur() {
  if (tidurTickTimer) { clearInterval(tidurTickTimer); tidurTickTimer = null; }
  const info = T.tidurInfo();
  if (cur !== 'musik' || !info.aktif || info.mode !== 'waktu') return;
  tidurTickTimer = setInterval(() => {
    if (cur !== 'musik' || !T.tidurInfo().aktif) { aturTickTidur(); return; }
    segarLabelTidur();
  }, 1000);
  if (typeof tidurTickTimer.unref === 'function') tidurTickTimer.unref();
}

/* C2: Gestur swipe kiri/kanan pada sampul album untuk ganti lagu cepat. */
function resetSwipeSampul() {
  if (!swipeSampul) return;
  swipeSampul.el.classList.remove('mus-sampul-seret');
  swipeSampul.el.style.transform = '';
  swipeSampul = null;
}

function onSampulDown(e) {
  if (cur !== 'musik') return;
  if (typeof e.button === 'number' && e.button !== 0) return;
  const art = e.target.closest?.('.mus-sampul-besar:not(.mus-sampul-kosong)');
  if (!art) return;
  swipeSampul = { id: e.pointerId, el: art, x0: Number(e.clientX) || 0, y0: Number(e.clientY) || 0, dx: 0, dy: 0, gerak: false };
}

function onSampulMove(e) {
  if (!swipeSampul) return;
  if (swipeSampul.id !== undefined && e.pointerId !== undefined && e.pointerId !== swipeSampul.id) return;
  const dx = (Number(e.clientX) || 0) - swipeSampul.x0;
  const dy = (Number(e.clientY) || 0) - swipeSampul.y0;
  swipeSampul.dx = dx;
  swipeSampul.dy = dy;
  if (!swipeSampul.gerak) {
    if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { resetSwipeSampul(); return; }
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      swipeSampul.gerak = true;
      swipeSampul.el.classList.add('mus-sampul-seret');
    }
  }
  if (!swipeSampul.gerak) return;
  const geser = Math.max(-76, Math.min(76, Math.round(dx * 0.65)));
  swipeSampul.el.style.transform = `translateX(${geser}px)`;
}

function onSampulUp(e) {
  if (!swipeSampul) return;
  if (swipeSampul.id !== undefined && e.pointerId !== undefined && e.pointerId !== swipeSampul.id) return;
  const { dx, dy, gerak } = swipeSampul;
  resetSwipeSampul();
  if (gerak && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy)) {
    A.gantiLagu(dx < 0 ? 1 : -1);
  }
}

export function pasangLayar() {
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  document.addEventListener('pointerdown', onGelDown);
  document.addEventListener('pointermove', onGelMove);
  document.addEventListener('pointerup', onGelUp);
  document.addEventListener('pointercancel', onGelUp);
  document.addEventListener('pointerdown', onSampulDown);
  document.addEventListener('pointermove', onSampulMove);
  document.addEventListener('pointerup', onSampulUp);
  document.addEventListener('pointercancel', resetSwipeSampul);
  document.addEventListener('keydown', onKey);
  T.dengarTidur(() => {
    if (cur === 'musik') { render(); aturTickTidur(); }
  });
  onAfterRender(v => {
    if (v === 'musik') sesudahRender();
    else aturTickTidur();
  });
}

function sesudahRender() {
  const g = document.querySelector('[data-mus-gel]');
  const cv = g && g.querySelector('canvas');
  if (ro) ro.disconnect();
  gelUkuran = { w: 0, h: 0 };
  gelRenderKunci = '';
  if (cv) ukurKanvasGel(cv);
  if (g && typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => {
      const c = g.querySelector('canvas');
      if (c) ukurKanvasGel(c);
      gambarGel(tampilan());
    });
    ro.observe(g);
  }
  kunciPustaka = '';
  lirikIndeksTerakhir = -2;
  const v = tampilan();
  const pemutar = document.querySelector('.mus-pemutar[data-ambient-id]');
  if (pemutar && v.sel) terapkanAtmosfer(pemutar, v.sel.id);
  gambarGel(v);
  aturTickTidur();
}

function onClick(e) {
  if (cur !== 'musik') return;
  const b = e.target.closest('[data-mus]');
  if (!b || b.disabled) return;
  const aksi = b.dataset.mus;
  switch (aksi) {
    case 'tab': {
      const target = b.dataset.tab;
      if (!['lirik', 'penanda', 'detail'].includes(target)) return;
      tabAktif = target;
      document.querySelectorAll('[data-mus="tab"]').forEach(btn => {
        const on = btn.dataset.tab === tabAktif;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-selected', String(on));
      });
      document.querySelectorAll('[data-tab-panel]').forEach(panel => {
        panel.hidden = panel.dataset.tabPanel !== tabAktif;
      });
      return;
    }
    case 'favorit': {
      const v = tampilan(); if (!v.sel) return;
      const baru = !v.sel.favorit;
      S.perbaruiLagu(v.sel.id, { favorit: baru });
      b.classList.toggle('on', baru);
      b.setAttribute('aria-pressed', String(baru));
      b.setAttribute('aria-label', tr(baru ? 'Hapus favorit' : 'Tambah favorit'));
      toast(tr(baru ? 'Ditambahkan ke favorit' : 'Dihapus dari favorit'));
      return;
    }
    case 'lirik-edit':
      editLirikAktif = true;
      tabAktif = 'lirik';
      render();
      return;
    case 'lirik-batal':
      editLirikAktif = false;
      render();
      return;
    case 'lirik-simpan': {
      const v = tampilan(); if (!v.sel) return;
      const area = document.querySelector('[data-mus-lirik-teks]');
      const teks = String(area?.value || '').slice(0, 512 * 1024);
      S.perbaruiLagu(v.sel.id, { lirikLrc: teks });
      editLirikAktif = false;
      lirikIndeksTerakhir = -2;
      toast(tr('Lirik disimpan'));
      render();
      return;
    }
    case 'lirik-penuh':
      bukaLirikPenuh();
      return;
    case 'lirik-seek': {
      const v = tampilan();
      const detik = Number(b.dataset.waktu);
      const offset = L.klampOffsetLirik(v.sel?.lirikOffset);
      if (Number.isFinite(detik)) seekDenganMuat(Math.max(0, detik - offset));
      return;
    }
    case 'lirik-offset': {
      const v = tampilan(); if (!v.sel) return;
      const delta = Number(b.dataset.delta);
      const baru = delta === 0 ? 0 : L.klampOffsetLirik((Number(v.sel.lirikOffset) || 0) + delta);
      S.perbaruiLagu(v.sel.id, { lirikOffset: baru });
      lirikIndeksTerakhir = -2;
      render();
      return;
    }
    case 'tidur-panel':
      panelTidurTerbuka = !panelTidurTerbuka;
      render();
      return;
    case 'tidur-set': {
      const mode = b.dataset.mode || 'waktu';
      const menit = Number(b.dataset.menit) || 30;
      const set = ambilSet();
      const ok = T.mulaiTidur({ mode, menit, panjang: A.jumlahDaftarAktif(), fadeDetik: set.tidurFadeDetik });
      if (ok) {
        panelTidurTerbuka = false;
        toast(mode === 'waktu' ? `${tr('Sleep timer')}: ${menit} ${tr('mnt')}` : `${tr('Sleep timer')}: ${tr('Akhir lagu')}`);
      }
      render();
      return;
    }
    case 'tidur-batal':
      T.batalTidur();
      panelTidurTerbuka = false;
      toast(tr('Sleep timer dibatalkan'));
      render();
      return;
    case 'lirik-impor':
      document.querySelector('[data-mus-lrc]')?.click();
      return;
    case 'lirik-hapus': { const v = tampilan(); if (v.sel) { S.perbaruiLagu(v.sel.id, { lirikLrc: '' }); editLirikAktif = false; lirikIndeksTerakhir = -2; render(); } return; }
    case 'penanda-tambah': {
      const v = tampilan(); if (!v.sel) return;
      const detik = Math.max(0, Math.min(v.durasi || v.sel.durasi || 0, v.posisi || 0));
      const list = Array.isArray(v.sel.penandaPosisi) ? v.sel.penandaPosisi.slice() : [];
      if (list.some(p => Math.abs(p.detik - detik) < 2)) { toast(tr('Sudah ada penanda di dekat posisi ini')); return; }
      if (list.length >= 30) { toast(tr('Maksimal 30 penanda per lagu')); return; }
      list.push({ detik, nama: `${tr('Penanda')} ${L.formatWaktu(detik)}` });
      S.perbaruiLagu(v.sel.id, { penandaPosisi: list }); render(); return;
    }
    case 'penanda-main': {
      const v = tampilan(), detik = Number(b.dataset.waktu) || 0;
      if (!v.sel) return;
      if (M.keadaan().id === v.sel.id && M.keadaan().status !== 'kosong') M.seek(detik);
      else { S.simpanAtur(v.sel.id, { ...S.aturLagu(v.sel.id), posisi: detik }); A.mainkanLagu(v.sel.id); }
      return;
    }
    case 'penanda-hapus': {
      const v = tampilan(); if (!v.sel) return;
      const list = Array.isArray(v.sel.penandaPosisi) ? v.sel.penandaPosisi.slice() : [];
      list.splice(Number(b.dataset.indeks), 1); S.perbaruiLagu(v.sel.id, { penandaPosisi: list }); render(); return;
    }
    case 'catat-momen': {
      const v = tampilan(); if (!v.sel) return;
      import('./momen-catatan.js?v=20261211222522')
        .then(mod => mod.catatMomenLagu(v.sel, v.posisi))
        .catch(() => toast(tr('Gagal mencatat momen lagu')));
      return;
    }
    case 'metadata-simpan': {
      const v = tampilan(); if (!v.sel) return;
      const nilai = key => document.querySelector(`[data-mus-meta="${key}"]`)?.value.trim() || '';
      const nama = nilai('nama'); if (!nama) { toast(tr('Judul lagu tidak boleh kosong')); return; }
      S.perbaruiLagu(v.sel.id, { nama, artis: nilai('artis'), album: nilai('album'), metaKustom: true }); M.beritahu('metadata');
      toast(tr('Detail lagu disimpan')); render(); return;
    }
    case 'sampul-pilih': document.querySelector('[data-mus-cover]')?.click(); return;
    case 'folder-impor': document.querySelector('[data-mus-folder]')?.click(); return;
    case 'impor':
      if (A.bisaPindaiPustakaPerangkat()) {
        A.pindaiPustakaPerangkat({ pesan: true }).then(render);
      } else {
        document.querySelector('[data-mus-berkas]')?.click();
      }
      return;
    case 'antrean':
      go('musik-antrean');
      return;
    case 'pengaturan':
      go('musik-set');
      return;
    case 'daftar':
      bukaDaftarSemua();
      go('musik-daftar');
      return;
    case 'eq':
      go('musik-efek');
      return;
    case 'buka-pustaka':
    case 'pustaka':
      go('musik-pustaka');
      return;
    case 'putar':
      putarSel();
      return;
    case 'sebelumnya':
      A.gantiLagu(-1);
      return;
    case 'berikutnya':
      A.gantiLagu(1);
      return;
    case 'mundur':
      seekDenganMuat(Math.max(0, tampilan().posisi - 10));
      return;
    case 'maju':
      seekDenganMuat(tampilan().posisi + 10);
      return;
    case 'pilih':
      A.aturAntrean(null);
      A.mainkanLagu(b.dataset.id);
      return;
    case 'acak': {
      const set = ambilSet();
      const nanti = L.berikutnyaDalam(L.MODE_ACAK, set.acak);
      A.aturMode({ acak: nanti });
      toast(tr(LABEL_ACAK[nanti]));
      render();
      return;
    }
    case 'ulang': {
      const set = ambilSet();
      const nanti = L.berikutnyaDalam(L.MODE_ULANG, set.ulang);
      A.aturMode({ ulang: nanti });
      toast(tr(LABEL_ULANG[nanti]));
      render();
      return;
    }
    case 'antre': {
      const masuk = A.toggleAntrean(b.dataset.id);
      toast(tr(masuk ? 'Ditambahkan ke antrean' : 'Dikeluarkan dari antrean'));
      render();
      return;
    }
    case 'hapus':
      hapusDenganDuaKetuk(b);
      return;
    case 'tempo-preset':
      siapkanLalu(() => M.setTempo(Number(b.dataset.nilai)));
      return;
    case 'tempo-reset':
      siapkanLalu(() => M.setTempo(L.TEMPO_RESET));
      return;
    case 'pitch-reset':
      aturNada(0);
      return;
    case 'pitch-step':
      aturNada(L.klampPitch(tampilan().pitch + Number(b.dataset.nilai)));
      return;
    case 'loop-a':
      siapkanLalu(() => M.tandai('a'));
      return;
    case 'loop-b':
      siapkanLalu(() => M.tandai('b'));
      return;
    case 'loop-geser':
      siapkanLalu(() => M.geserTitikLoop(b.dataset.titik, Number(b.dataset.delta)));
      return;
    case 'loop-simpan': {
      const v = tampilan();
      if (!v.sel || v.loop.a === null || v.loop.b === null) return;
      const daftar = L.normalisasiSegmenLoop(v.sel.segmenLoop, v.durasi);
      if (daftar.length >= L.SEGMEN_LOOP_MAKS) { toast(tr('Maksimal 20 segmen per lagu')); return; }
      const seg = L.buatSegmenLoop({
        nama: `${tr('Segmen')} ${daftar.length + 1}`,
        a: v.loop.a,
        b: v.loop.b,
        tempo: v.tempo,
        pitch: v.pitch,
        durasi: v.durasi,
      });
      if (!seg) return;
      daftar.push(seg);
      S.perbaruiLagu(v.sel.id, { segmenLoop: daftar });
      tabAktif = 'penanda';
      toast(tr('Segmen latihan disimpan'));
      render();
      return;
    }
    case 'segmen-muat': {
      const v = tampilan(); if (!v.sel) return;
      const seg = L.normalisasiSegmenLoop(v.sel.segmenLoop, v.durasi).find(s => s.id === b.dataset.segmenId);
      if (!seg) return;
      S.simpanAtur(v.sel.id, { tempo: seg.tempo, pitch: seg.pitch, loop: { a: seg.a, b: seg.b, aktif: true }, posisi: seg.a });
      siapkanLalu(() => M.terapkanSegmenLoop(seg));
      toast(`${tr('Memuat segmen')}: ${seg.nama}`);
      render();
      return;
    }
    case 'segmen-hapus': {
      const v = tampilan(); if (!v.sel) return;
      const daftar = L.normalisasiSegmenLoop(v.sel.segmenLoop, v.durasi).filter(s => s.id !== b.dataset.segmenId);
      S.perbaruiLagu(v.sel.id, { segmenLoop: daftar });
      render();
      return;
    }
    case 'trainer-toggle': {
      const st = M.infoSpeedTrainer();
      M.aturSpeedTrainer({ aktif: !st.aktif });
      render();
      return;
    }
    case 'trainer-opsi': {
      const kunci = b.dataset.kunci;
      const nilai = Number(b.dataset.nilai);
      if (!['mulai', 'target', 'langkah', 'setiapPutaran'].includes(kunci) || !Number.isFinite(nilai)) return;
      M.aturSpeedTrainer({ [kunci]: nilai });
      render();
      return;
    }
    case 'loop-on': {
      const v = tampilan();
      if (v.loop && v.loop.a !== null && v.loop.b !== null) M.setLoopAktif(!v.loop.aktif);
      return;
    }
    case 'loop-reset':
      siapkanLalu(() => M.resetLoop());
      return;
    default:
  }
}

function onChange(e) {
  const t = e.target;
  if (!t || !t.matches) return;
  if (t.matches('[data-mus-lrc]')) {
    const file = t.files?.[0]; t.value = '';
    if (!file) return;
    if (file.size > 512 * 1024) { toast(tr('Berkas LRC terlalu besar')); return; }
    const v = tampilan();
    file.text().then(teks => {
      if (!v.sel || !parseLrc(teks).length) { toast(tr('Format LRC tidak dikenali')); return; }
      S.perbaruiLagu(v.sel.id, { lirikLrc: teks.slice(0, 512 * 1024) }); render();
    }).catch(() => toast(tr('Berkas LRC tidak dapat dibaca')));
    return;
  }
  if (t.matches('[data-mus-cover]')) {
    const file = t.files?.[0]; t.value = '';
    const v = tampilan();
    if (!file || !v.sel) return;
    if (!/^image\/(jpeg|png|webp|gif)$/i.test(file.type) || file.size > 8 * 1024 * 1024) { toast(tr('Sampul harus JPEG, PNG, WebP, atau GIF di bawah 8 MB')); return; }
    S.simpanSampul(v.sel.id, file).then(() => { lupakanWarnaAtmosfer(v.sel.id); S.perbaruiLagu(v.sel.id, { sampulAda: true, sampulDiperiksa: true, sampulKustom: true }); M.beritahu('sampul'); render(); }).catch(() => toast(tr('Sampul tidak dapat disimpan')));
    return;
  }
  if (t.matches('[data-mus-berkas], [data-mus-folder]')) {
    const berkas = Array.from(t.files || []);
    t.value = '';
    A.imporBerkas(berkas).then(render);
    return;
  }
  if (t.matches('[data-mus-num="pitch"]')) {
    const n = parseFloat(String(t.value).replace(',', '.'));
    if (Number.isFinite(n)) aturNada(L.klampPitch(n));
    else t.value = L.angkaPitch(tampilan().pitch);
  }
}

function onInput(e) {
  const t = e.target;
  if (!t || !t.matches || !t.matches('[data-mus-range]')) return;
  const nilai = Number(t.value);
  if (t.dataset.musRange === 'tempo') {
    t.style.setProperty('--p', pRange(50, 200, nilai));
    siapkanLalu(() => M.setTempo(nilai / 100));
  } else {
    t.style.setProperty('--p', pRange(L.PITCH_MIN, L.PITCH_MAX, nilai));
    /* Slider nada: ikut tampilkan angka dua desimal sambil digeser. */
    const k = L.klampPitch(nilai);
    set('[data-mus-out="pitchNilai"]', L.labelPitch(k));
    const angka = document.querySelector('[data-mus-num="pitch"]');
    if (angka && document.activeElement !== angka) angka.value = L.angkaPitch(k);
    aturNada(k);
  }
}

function posisiDariKlik(clientX, g) {
  const r = g.getBoundingClientRect();
  const x = Math.min(1, Math.max(0, (clientX - r.left) / Math.max(1, r.width)));
  const d = tampilan().durasi;
  return x * d;
}

function pratinjauPosisiSeek(pos) {
  const v = tampilan();
  if (!v.sel || !(v.durasi > 0)) return;
  const p = L.klampPosisi(pos, v.durasi);
  set('[data-mus-out="posisi"]', L.formatWaktu(p));
  set('[data-mus-out="sisa"]', `−${L.formatWaktu(Math.max(0, v.durasi - p))}`);
  gambarGel({ ...v, posisi: p });
}

function onGelDown(e) {
  if (cur !== 'musik') return;
  if (e.target.closest && e.target.closest('.mus-pin-markah')) return;
  const g = e.target.closest && e.target.closest('[data-mus-gel]');
  if (!g) return;
  seretGel = true;
  try { g.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
  const pos = posisiDariKlik(e.clientX, g);
  seretPosisi = pos;
  pratinjauPosisiSeek(pos);
  seekDenganMuat(pos);
  seretTerakhir = Date.now();
}

function onGelMove(e) {
  if (!seretGel) return;
  const g = document.querySelector('[data-mus-gel]');
  if (!g) return;
  const pos = posisiDariKlik(e.clientX, g);
  seretPosisi = pos;
  pratinjauPosisiSeek(pos);
  const kini = Date.now();
  if (kini - seretTerakhir < 60) return;   /* batasi seek audio saat menyeret */
  seretTerakhir = kini;
  if (M.keadaan().durasi) M.seek(pos);
}

function onGelUp(e) {
  if (!seretGel) return;
  seretGel = false;
  const g = document.querySelector('[data-mus-gel]');
  const target = g && typeof e.clientX === 'number' && Number.isFinite(e.clientX) && e.clientX > 0
    ? posisiDariKlik(e.clientX, g)
    : seretPosisi;
  seretPosisi = null;
  if (target !== null && target !== undefined) {
    if (M.keadaan().durasi) M.seek(target);
    else seekDenganMuat(target);
  }
}

function onKey(e) {
  if (cur !== 'musik') return;
  const t = e.target;
  if (t && t.closest && t.closest('[data-mus-gel]') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault();
    const arah = e.key === 'ArrowLeft' ? -5 : 5;
    seekDenganMuat(tampilan().posisi + arah);
    return;
  }
  if (t && t.closest && t.closest('input, textarea, button, select, [contenteditable]')) return;
  if (e.key === ' ' ) { e.preventDefault(); putarSel(); return; }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); seekDenganMuat(tampilan().posisi + (e.key === 'ArrowLeft' ? -5 : 5)); return; }
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  if (e.key.toLowerCase() === 'n') { e.preventDefault(); A.gantiLagu(1); }
  if (e.key.toLowerCase() === 'p') { e.preventDefault(); A.gantiLagu(-1); }
}
