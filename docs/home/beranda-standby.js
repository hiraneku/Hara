import { daftarkanPenanganKembali } from '../core/router.js?v=20261216024527';
import { kelolaDaya } from './daya-meja.js?v=20261216024527';
import { opsiLayar, panelLayar, pasangLayar } from './layar-meja.js?v=20261216024527';
import { rangkumAgenda } from './kalender-ringkas.js?v=20261216024527';
import { modeMeja, pasangMeja } from './meja.js?v=20261216024527';
import { ikutiDetak } from './detak.js?v=20261216024527';
import { samar, privatAktif, privatWidget } from './privat.js?v=20261216024527';
/**
 * Mode "StandBy / Meja Kerja" (Ambient Fullscreen Desk Clock)
 * - Wallpaper/GIF pilihan pengguna + Jam raksasa (3 gaya: Tipis · Editorial · Mono)
 * - Tanggal, badge cuaca ringkas, & Quote / Mantra pribadi
 * - Kontrol Musik mini (Prev · Play/Pause · Next) & Pomodoro + Ambience real-time
 * - Mode Redup Malam (AMOLED Dim), auto-hide top bar, Wake Lock API opsional, & Android Back
 */

import { t as tr, bahasaSekarang } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { ambilTemaBeranda, warnaAksenAktif, hexKeRgbTriplet, muatUrlMediaBeranda } from './beranda-tema.js?v=20261216024527';
import { ambilRingkasanCuaca } from './beranda-cuaca.js?v=20261216024527';
import { ambilStatusFokus, toggleMulaiFokus, aturPresetFokus, resetFokus, toggleModeFokus } from './beranda-bento.js?v=20261216024527';
import { ambilSlotFokus, toggleSlotFokus, segarkanFokusDOM } from './beranda-fokus.js?v=20261216024527';
import { ambienceKeadaan, toggleAmbienceJenis } from '../notes/ambience-jembatan.js?v=20261216024527';
import * as M from '../musik/mesin.js?v=20261216024527';
import * as S from '../musik/simpan.js?v=20261216024527';
import { laguTerakhir } from '../musik/logika.js?v=20261216024527';
import { togglePutarMusik, prevLaguMusik, nextLaguMusik } from '../musik/index.js?v=20261216024527';

const KUNCI_STANDBY = 'hara.beranda.standby.v1';
const WALLPAPER_BAWAAN = 'home/aset/wallpaper-hero.jpg';
export const GAYA_JAM_STANDBY = Object.freeze(['tipis', 'editorial', 'mono', 'analog', 'flip', 'minimal', 'orbital', 'stacked', 'neon', 'oled']);

const LABEL_GAYA_STANDBY = {
  tipis: 'Signature',
  editorial: 'Editorial',
  mono: 'Mono',
  analog: 'Analog',
  flip: 'Flip', minimal:'Minimal', orbital:'Orbital', stacked:'Stacked', neon:'Neon', oled:'OLED',
};

function galeriJam(aktif) {
  return `<dialog class="sb-galeri" aria-labelledby="sb-galeri-judul">
    <header><h2 id="sb-galeri-judul">${esc(tr('Gaya jam'))}</h2>
      <button type="button" data-sb="kembali" aria-label="${esc(tr('Tutup'))}">${svg('x')}</button></header>
    <div class="sb-koleksi">${GAYA_JAM_STANDBY.map(id=>`<button type="button" data-sb="pilih" data-jam="${id}" aria-pressed="${id===aktif}">
      <span aria-hidden="true"><b>10</b><i>:</i><b>08</b></span>${esc(tr(LABEL_GAYA_STANDBY[id]))}
    </button>`).join('')}</div>
  </dialog>`;
}

function sudutJamStandby(d = new Date()) {
  const j = d.getHours() % 12;
  const m = d.getMinutes();
  const s = d.getSeconds();
  return {
    jamDeg: Number((j * 30 + m * 0.5).toFixed(2)),
    menitDeg: Number((m * 6 + s * 0.1).toFixed(2)),
    detikDeg: s * 6,
  };
}

function dialAnalogStandbyHtml(d = new Date()) {
  const { jamDeg, menitDeg, detikDeg } = sudutJamStandby(d);
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const utama = i % 3 === 0;
    return `<line x1="50" y1="${utama ? 7 : 9}" x2="50" y2="${utama ? 16 : 13.5}" class="bh-an-tk${utama ? ' maj' : ''}" transform="rotate(${i * 30} 50 50)"/>`;
  }).join('');
  return `<svg class="bh-sb-analog-svg" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="46" class="bh-an-face"/>
    ${ticks}
    <line id="bh-sb-hj" x1="50" y1="53" x2="50" y2="26" class="bh-an-h" style="transform:rotate(${jamDeg}deg)"/>
    <line id="bh-sb-hm-arm" x1="50" y1="54" x2="50" y2="17" class="bh-an-m" style="transform:rotate(${menitDeg}deg)"/>
    <line id="bh-sb-hs" x1="50" y1="58" x2="50" y2="14" class="bh-an-s" style="transform:rotate(${detikDeg}deg)"/>
    <circle cx="50" cy="50" r="3.4" class="bh-an-pin"/>
  </svg>`;
}

const ICO = {
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  play: '<path d="M7 5v14l12-7z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>',
  prev: '<path d="M6 6v12"/><path d="M18 6.5v11l-8-5.5z" fill="currentColor"/>',
  next: '<path d="M18 6v12"/><path d="M6 6.5v11l8-5.5z" fill="currentColor"/>',
  flame: '<path d="M12 3c2 3.2 5 5.6 5 9.5a5 5 0 0 1-10 0c0-2 .9-3.8 2-5 .3 1.4 1.3 2.2 2.2 2.2C10.5 7.6 11 5.2 12 3z"/>',
  wave: '<path d="M3 12h2l2-5 3 10 3-8 2 3h6"/>',
  font: '<path d="M4 20h16M7 16l5-12 5 12M9 12h6"/>',
  check: '<path d="M5 13l4 4L19 7"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  swap: '<path d="M7 16V4m0 0L3 8m4-4 4 4M17 8v12m0 0 4-4m-4 4-4-4"/>',
};
const SUARA_AMBIENCE_CEPAT = Object.freeze([
  { id: 'hujan', label: 'Hujan' },
  { id: 'kafe', label: 'Kafe' },
  { id: 'api', label: 'Api' },
  { id: 'malam', label: 'Malam' },
]);
const svg = k => `<svg class="bh-sb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k] || ''}</svg>`;

function muatPref() {
  try {
    const raw = JSON.parse(localStorage.getItem(KUNCI_STANDBY) || 'null');
    return {
      gaya: GAYA_JAM_STANDBY.includes(raw?.gaya) ? raw.gaya : 'tipis',
      ...opsiLayar(raw),
      dim: !!raw?.dim,
      bersih: raw?.bersih===true,
    };
  } catch {
    return { gaya: 'tipis', dim: false, ...opsiLayar() };
  }
}

function simpanPref(pref) {
  try { localStorage.setItem(KUNCI_STANDBY, JSON.stringify(pref)); } catch {}
}

function formatJam(d = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  const jam = pad(d.getHours());
  const mnt = pad(d.getMinutes());
  return {
    jam,
    mnt,
    hm: `${jam}:${mnt}`,
    det: pad(d.getSeconds()),
  };
}

function formatTanggal(d = new Date()) {
  const lok = { id: 'id-ID', en: 'en-US', ja: 'ja-JP' }[bahasaSekarang()] || 'id-ID';
  return new Intl.DateTimeFormat(lok, { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
}

function infoMusikSekarang() {
  const k = M.keadaan();
  const lagu = (k.id && S.laguById(k.id)) || (S.terakhirId() && S.laguById(S.terakhirId())) || laguTerakhir(S.daftarLagu());
  if (!lagu) return null;
  const putar = k.id === lagu.id && k.status === 'putar';
  const pos = k.id === lagu.id ? (k.posisi || 0) : (S.aturLagu(lagu.id).posisi || 0);
  const siap = k.id===lagu.id && ['putar','jeda'].includes(k.status);
  const dur = (siap && k.durasi) || lagu.durasi || 0;
  const pct = dur > 0 ? Math.min(100, (pos / dur) * 100) : 0;
  return { id: lagu.id, nama: lagu.nama, artis:lagu.artis, siap, pos, dur, putar, pct, bisaGanti: S.daftarLagu().length > 1 };
}

let overlayEl = null;
let lepasDetak = null;
let idleTimer = null;

let onKeyGlobal = null;

function preferensiTab(e) {
  if (e.key!==KUNCI_STANDBY && e.key!==null) return;
  const baru = muatPref();
  if (overlayEl && (overlayEl.pref.privat!==baru.privat || overlayEl.pref.daya!==baru.daya)) tutupStandBy();
}

export function standbyTerbuka() {
  return !!overlayEl;
}

export function tutupStandBy() {
  lepasDetak?.(); lepasDetak = null;
  if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
  if (onKeyGlobal) {
    document.removeEventListener('keydown', onKeyGlobal,true);
    onKeyGlobal = null;
  }
  overlayEl?.daya?.lepas();
  if (overlayEl) {
    const lama = overlayEl;
    overlayEl = null;
    lama.lepasKembali?.();
    lama.lepasMeja?.();
    window.removeEventListener('storage',preferensiTab);
    window.removeEventListener('pagehide',tutupStandBy);
    window.removeEventListener("bh-privat-widget-ubah", tutupStandBy);
    lama.close?.();
    lama.remove();
    if (lama.pemicu?.isConnected) lama.pemicu.focus({preventScroll:true});
  }
}

export function bukaRuangFokus(fokusIdx = 0, opsi = {}) {
  return bukaStandBy({ ...opsi, fokusIdx, autoMulai: opsi.autoMulai !== false });
}

export function bukaStandBy({ quoteFallback = '', fokusIdx = -1, autoMulai = false, onFokusBerubah = null } = {}) {
  tutupStandBy();

  if (privatAktif()) return;
  const privat = privatWidget();
  const pref = muatPref();
  const tanpaFoto = pref.privat || samar('foto');
  const tema = ambilTemaBeranda();
  const aksen = warnaAksenAktif(tema);
  const rgb = hexKeRgbTriplet(aksen);
  const d = new Date();
  const { jam, mnt, hm, det } = formatJam(d);
  const teksCuaca = ()=>{
    if (pref.privat) return '';
    const c = ambilRingkasanCuaca();
    return c.detail ? `${c.suhu} · ${c.label} · ${c.namaKota}` : c.namaKota;
  };
  const mantra = pref.privat || samar('catatan','saran') ? '' : String(tema.hero?.quoteKustom || '').trim() || quoteFallback;

  let idxFokusAktif = Number.isInteger(fokusIdx) && fokusIdx >= 0 && fokusIdx <= 2 ? fokusIdx : -1;
  const ambilItemAktif = () => {
    if (pref.privat || idxFokusAktif < 0 || privat.has('fokus') || samar('agenda','catatan')) return null;
    const slot = ambilSlotFokus();
    return slot[idxFokusAktif] ? { idx: idxFokusAktif, item: slot[idxFokusAktif], slot } : null;
  };
  let infoFokus = ambilItemAktif();
  if (idxFokusAktif >= 0 && !infoFokus) idxFokusAktif = -1;

  const modeRuangFokus = idxFokusAktif >= 0;
  if (modeRuangFokus && autoMulai && !ambilStatusFokus().berjalan) {
    toggleMulaiFokus();
  }

  const bg = document.createElement('dialog');
  bg.pemicu = document.activeElement;
  bg.toggleAttribute('data-bersih',!modeRuangFokus && !!pref.bersih);
  bg.addEventListener('cancel',e=>{ e.preventDefault(); tutupStandBy(); });
  bg.id = 'bh-standby-bg';
  bg.className = `bh-sb-bg bh-sb-${pref.gaya}${pref.dim ? ' bh-sb-dim' : ''}${modeRuangFokus ? ' bh-sb-focus-mode' : ''}`;
  bg.setAttribute('role', 'dialog');
  bg.setAttribute('aria-modal', 'true');
  bg.setAttribute('aria-label', modeRuangFokus ? tr('Ruang Fokus Imersif') : tr('Mode StandBy'));
  bg.setAttribute('style', `--bh-aksen:${aksen};--bh-aksen-rgb:${rgb}`);
  bg.pref = pref;
  overlayEl = bg;
  window.addEventListener('storage',preferensiTab);
  window.addEventListener('pagehide',tutupStandBy);

  const imgHeroAktif = tanpaFoto ? WALLPAPER_BAWAAN : document.getElementById('bh-img-atas')?.getAttribute('src') || WALLPAPER_BAWAAN;
  const musik = pref.privat || privat.has('musik') ? null : infoMusikSekarang();
  const fokus = ambilStatusFokus();
  const amb = ambienceKeadaan();
  const persenTimer = Math.max(0, Math.min(100, Math.round((1 - (fokus.sisaMs / Math.max(1000, fokus.totalMs))) * 100)));

  const renderPanelTargetFokus = () => {
    const info = ambilItemAktif();
    if (!info) return '';
    const { idx, item, slot } = info;
    const jumlahTerisi = slot.filter(Boolean).length;
    const stF = ambilStatusFokus();
    const pct = Math.max(0, Math.min(100, Math.round((1 - (stF.sisaMs / Math.max(1000, stF.totalMs))) * 100)));
    const stAmb = ambienceKeadaan();
    return `
      <section class="bh-sb-ftarget${item.selesai ? ' is-done' : ''}" id="bh-sb-ftarget" aria-label="${esc(tr('Target Fokus Aktif'))}">
        <div class="bh-sb-ft-head">
          <span class="bh-sb-ft-badge">${svg('target')}<span>${esc(tr('Fokus #{n}').replace('{n}', String(idx + 1)))}</span></span>
          <div class="bh-sb-ft-presets" role="group" aria-label="${esc(tr('Durasi fokus'))}">
            ${[15, 25, 45].map(m => `<button type="button" class="bh-sb-fpbtn" data-sb="fok-preset" data-menit="${m}">${m}m</button>`).join('')}
            <button type="button" class="bh-sb-fpbtn" data-sb="fok-mode" title="${esc(tr('Tukar Fokus / Istirahat'))}">${esc(stF.mode === 'istirahat' ? tr('Istirahat') : tr('Fokus'))}</button>
            <button type="button" class="bh-sb-fpbtn" data-sb="fok-reset" aria-label="${esc(tr('Ulang timer'))}">${svg('reset')}</button>
          </div>
        </div>
        <h2 class="bh-sb-ft-txt" id="bh-sb-ft-txt">${esc(item.teks)}</h2>
        <div class="bh-sb-ft-pbar" aria-hidden="true"><i id="bh-sb-ft-prog" style="width:${pct}%"></i></div>
        <div class="bh-sb-ft-acts">
          <button type="button" class="bh-sb-ft-done${item.selesai ? ' on' : ''}" data-sb="fok-tuntas" id="bh-sb-ft-done">
            ${svg('check')}<span>${esc(item.selesai ? tr('Fokus Tuntas!') : tr('Tuntaskan Fokus'))}</span>
          </button>
          ${jumlahTerisi > 1 ? `<button type="button" class="bh-sb-ft-swap" data-sb="fok-ganti" title="${esc(tr('Pindah ke fokus lain'))}">${svg('swap')}<span>${esc(tr('Ganti'))}</span></button>` : ''}
        </div>
        <div class="bh-sb-amb-row" role="group" aria-label="${esc(tr('Suara latar'))}">
          ${SUARA_AMBIENCE_CEPAT.map(s => {
            const on = stAmb.status === 'putar' && stAmb.suara === s.id;
            return `<button type="button" class="bh-sb-achip${on ? ' on' : ''}" data-sb="amb-pilih" data-suara="${s.id}">${esc(tr(s.label))}</button>`;
          }).join('')}
        </div>
      </section>
    `;
  };

  bg.innerHTML = `
    <div class="bh-sb-wall" aria-hidden="true">
      <img id="bh-sb-img" class="bh-sb-img${tema.atas.pixelArt ? ' bh-crisp' : ''}" src="${esc(imgHeroAktif)}" alt="" decoding="async">
      <div class="bh-sb-scrim"></div>
    </div>

    <header class="bh-sb-top" id="bh-sb-top">
      ${modeRuangFokus?`<div class="bh-sb-badge">${esc(tr('Ruang Fokus'))}</div>`:modeMeja(pref.privat)}
      <div class="bh-sb-acts">
        ${modeRuangFokus?'':`<button type="button" class="bh-sb-btn" data-sb="bersih" aria-pressed="${!!pref.bersih}" title="${esc(tr('Hanya jam'))}" aria-label="${esc(tr('Hanya jam'))}"><svg class="bh-sb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg></button>`}
        <button type="button" class="bh-sb-btn" data-sb="gaya" aria-haspopup="dialog" title="${esc(tr('Ganti gaya jam'))}" aria-label="${esc(tr('Ganti gaya jam'))}">${svg('font')}<span data-sb-gaya-lbl>${esc(tr(LABEL_GAYA_STANDBY[pref.gaya] || 'Tipis'))}</span></button>
        <button type="button" class="bh-sb-btn${pref.dim ? ' on' : ''}" data-sb="dim" aria-pressed="${pref.dim}" title="${esc(tr('Mode redup malam'))}" aria-label="${esc(tr('Mode redup malam'))}">${svg('moon')}</button>
        <button type="button" class="bh-sb-btn" data-sb="layar" aria-haspopup="dialog" aria-label="${esc(tr('Layar StandBy'))}" title="${esc(tr('Layar StandBy'))}"><svg class="bh-sb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/></svg></button>
        <button type="button" class="bh-sb-btn bh-sb-close" data-sb="tutup" data-tutup aria-label="${esc(tr('Tutup'))}">${svg('x')}</button>
      </div>
    </header>

    <div class="sb-meja"></div>
    <main class="bh-sb-mid">
      <div class="bh-sb-date" id="bh-sb-date">${esc(formatTanggal(d))}</div>
      <div class="bh-sb-clock" role="timer" aria-label="${hm}" aria-live="off">
        <div class="sb-tumpuk" aria-hidden="true"><b>${jam}</b><b>${mnt}</b></div>
        ${dialAnalogStandbyHtml(d)}
        <div class="bh-sb-flip-wrap" aria-hidden="true">
          <span class="bh-sb-ftile" id="bh-sb-fh">${jam}</span>
          <span class="bh-sb-fsep">:</span>
          <span class="bh-sb-ftile" id="bh-sb-fm">${mnt}</span>
          <span class="bh-sb-ftile sec" id="bh-sb-fs">${det}</span>
        </div>
        <span class="bh-sb-hm" id="bh-sb-hm">${hm}</span><span class="bh-sb-det" id="bh-sb-det">${det}</span>
      </div>
      <div class="sb-menit" aria-hidden="true"><i style="transform:scaleX(${Number(det)/60})"></i></div>
      <div class="bh-sb-meta" id="bh-sb-meta" ${pref.privat?'hidden':''}>${esc(teksCuaca())}</div>
      <div id="bh-sb-ftarget-wadah">${renderPanelTargetFokus()}</div>
      ${(!modeRuangFokus && mantra) ? `<p class="bh-sb-mantra">${esc(mantra)}</p>` : ''}
    </main>

    <footer class="bh-sb-dock">
      ${musik ? `
        <div class="bh-sb-pill bh-sb-mus" id="bh-sb-mus">
          <div class="bh-sb-mus-info">
            <b id="bh-sb-mus-judul">${esc(musik.nama)}</b>
            <span class="bh-sb-mus-bar"><i id="bh-sb-mus-prog" style="width:${musik.pct.toFixed(1)}%"></i></span>
          </div>
          <div class="bh-sb-mus-ctrl">
            ${musik.bisaGanti ? `<button type="button" class="bh-sb-cbtn" data-sb="mus-prev" aria-label="${esc(tr('Lagu sebelumnya'))}">${svg('prev')}</button>` : ''}
            <button type="button" class="bh-sb-cbtn pri" data-sb="mus-play" id="bh-sb-mus-play" aria-label="${esc(musik.putar ? tr('Jeda') : tr('Putar'))}">${svg(musik.putar ? 'pause' : 'play')}</button>
            ${musik.bisaGanti ? `<button type="button" class="bh-sb-cbtn" data-sb="mus-next" aria-label="${esc(tr('Lagu berikutnya'))}">${svg('next')}</button>` : ''}
          </div>
        </div>
      ` : ''}

      <div class="bh-sb-pill bh-sb-fok" id="bh-sb-fok" ${privat.has("bento") && !modeRuangFokus ? "hidden" : ""}>
        <span class="bh-sb-fok-ico">${svg('flame')}</span>
        <div class="bh-sb-fok-info">
          <small id="bh-sb-fok-mode">${esc(fokus.mode === 'istirahat' ? tr('Istirahat') : tr('Fokus'))}</small>
          <b id="bh-sb-fok-time">${fokus.teks}</b>
        </div>
        <button type="button" class="bh-sb-cbtn pri" data-sb="fok-play" id="bh-sb-fok-play" aria-label="${esc(fokus.berjalan ? tr('Jeda fokus') : tr('Mulai fokus'))}">${svg(fokus.berjalan ? 'pause' : 'play')}</button>
        <button type="button" class="bh-sb-cbtn${amb.status === 'putar' ? ' on' : ''}" data-sb="amb-toggle" id="bh-sb-amb" title="${esc(tr('Suara latar'))}" aria-label="${esc(tr('Suara latar'))}">${svg('wave')}</button>
      </div>
    </footer>
    ${panelLayar(pref)}
    ${galeriJam(pref.gaya)}
  `;
  bg.daya = kelolaDaya(document,window.navigator,pesan=>{
    bg.querySelector('[data-status-daya]').textContent = pesan?tr(pesan):'';
  });
  const layar = pasangLayar(bg,pref,simpanPref,k=>{
    if (k==='daya') bg.daya.atur(pref.daya);
    if (k==='privat') {
      // Bangun ulang tanpa menyisakan konten pribadi di balik dialog.
      if (muatPref().privat!==pref.privat) {
        tutupStandBy();
        toast(tr('Pengaturan gagal disimpan'));
        return;
      }
      bukaStandBy({quoteFallback});
      overlayEl?.querySelector('[data-sb=layar]').click();
      overlayEl?.querySelector('[data-layar=privat]').focus();
    }
  });
  const segarMeja = pasangMeja(bg,{rahasia:pref.privat,agenda:rangkumAgenda,cuaca:ambilRingkasanCuaca,tanggal:formatTanggal,musik:infoMusikSekarang,svg,seek:M.seek,timer:ambilStatusFokus,suara:SUARA_AMBIENCE_CEPAT});
  const galeri = bg.querySelector('.sb-galeri');
  const jamUtama = bg.querySelector('.bh-sb-clock');
  function orbit(waktu) {
    const sudut = sudutJamStandby(waktu);
    for (const [k,v] of Object.entries(sudut)) jamUtama.style.setProperty('--'+k,v+'deg');
  }
  orbit(d);
  function kembali() {
    galeri.close?.();
    galeri.removeAttribute('open');
    bg.querySelector('[data-sb=gaya]').focus({preventScroll:true});
  }
  galeri.addEventListener('cancel',e=>{e.preventDefault(); kembali();});
  void persenTimer;

  const resetIdle = () => {
    layar.bangun();
    bg.classList.remove('bh-sb-idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (overlayEl === bg) bg.classList.add('bh-sb-idle');
    }, 4200);
    idleTimer?.unref?.();
  };

  let hari = d.toDateString();
  let menit = d.getMinutes();
  const perbaruiInPlace = () => {
    if (overlayEl !== bg || !bg.isConnected) return;
    layar.segar();
    const now = new Date();
    const { jam: j2, mnt: m2, hm: h2, det: s2 } = formatJam(now);
    if (menit!==now.getMinutes()) {
      menit = now.getMinutes();
      bg.querySelector('#bh-sb-meta').textContent = teksCuaca();
    }
    if (hari!==now.toDateString()) {
      hari = now.toDateString();
      bg.querySelector('#bh-sb-date').textContent = formatTanggal(now);
    }
    bg.querySelector('.sb-menit i').style.transform = `scaleX(${now.getSeconds()/60})`;
    const hmEl = bg.querySelector('#bh-sb-hm');
    const detEl = bg.querySelector('#bh-sb-det');
    if (hmEl && hmEl.textContent !== h2) {
      hmEl.textContent = h2;
      jamUtama.setAttribute('aria-label',h2);
      const baris = jamUtama.querySelector('.sb-tumpuk');
      baris.firstElementChild.textContent = j2;
      baris.lastElementChild.textContent = m2;
    }
    if (pref.gaya==='orbital') orbit(now);
    if (detEl && detEl.textContent !== s2) detEl.textContent = s2;
    const flH = bg.querySelector('#bh-sb-fh');
    const flM = bg.querySelector('#bh-sb-fm');
    const flS = bg.querySelector('#bh-sb-fs');
    for (const [tile,value] of [[flH,j2],[flM,m2],[flS,s2]]) {
      if (tile.textContent===value) continue;
      tile.textContent = value;
      if (pref.gaya==='flip' && bg.dataset.redup==='0' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        tile.animate?.([{transform:'perspective(360px) rotateX(-62deg)',opacity:.55},{transform:'none',opacity:1}],{duration:280,easing:'ease-out'});
      }
    }
    const { jamDeg, menitDeg, detikDeg } = sudutJamStandby(now);
    const hj = bg.querySelector('#bh-sb-hj');
    const hma = bg.querySelector('#bh-sb-hm-arm');
    const hs = bg.querySelector('#bh-sb-hs');
    if (hj) hj.style.transform = `rotate(${jamDeg}deg)`;
    if (hma) hma.style.transform = `rotate(${menitDeg}deg)`;
    if (hs) hs.style.transform = `rotate(${detikDeg}deg)`;

    const f = ambilStatusFokus();
    const ft = bg.querySelector('#bh-sb-fok-time');
    if (ft && ft.textContent !== f.teks) ft.textContent = f.teks;
    const fm = bg.querySelector('#bh-sb-fok-mode');
    const fmTeks = f.mode === 'istirahat' ? tr('Istirahat') : tr('Fokus');
    if (fm && fm.textContent !== fmTeks) fm.textContent = fmTeks;
    const ftProg = bg.querySelector('#bh-sb-ft-prog');
    if (ftProg) {
      const pct = Math.max(0, Math.min(100, Math.round((1 - (f.sisaMs / Math.max(1000, f.totalMs))) * 100)));
      ftProg.style.width = `${pct}%`;
    }
    const fp = bg.querySelector('#bh-sb-fok-play');
    if (fp) {
      const inginIkon = f.berjalan ? 'pause' : 'play';
      if (fp.dataset.ico !== inginIkon) {
        fp.setAttribute('aria-label',tr(f.berjalan?'Jeda fokus':'Mulai fokus'));
        fp.dataset.ico = inginIkon;
        fp.innerHTML = svg(inginIkon);
      }
    }

    const ambSt = ambienceKeadaan();
    const ambBtn = bg.querySelector('#bh-sb-amb');
    if (ambBtn) ambBtn.classList.toggle('on', ambSt.status === 'putar');
    for (const chip of bg.querySelectorAll('[data-sb="amb-pilih"]')) {
      chip.setAttribute('aria-pressed',String(ambSt.status==='putar' && ambSt.suara===chip.dataset.suara));
      chip.classList.toggle('on', ambSt.status === 'putar' && ambSt.suara === chip.dataset.suara);
    }

    segarMeja();
    const m = musik && infoMusikSekarang();
    if (m) {
      const mj = bg.querySelector('#bh-sb-mus-judul');
      if (mj && mj.textContent !== m.nama) mj.textContent = m.nama;
      const mp = bg.querySelector('#bh-sb-mus-prog');
      if (mp) mp.style.width = `${m.pct.toFixed(1)}%`;
      const mBtn = bg.querySelector('#bh-sb-mus-play');
      if (mBtn) {
        const ingin = m.putar ? 'pause' : 'play';
        if (mBtn.dataset.ico !== ingin) {
          mBtn.setAttribute('aria-label',tr(m.putar?'Jeda':'Putar'));
          mBtn.dataset.ico = ingin;
          mBtn.innerHTML = svg(ingin);
        }
      }
    }
  };

  bg.querySelector('.sb-mode')?.addEventListener('change',resetIdle);
  bg.addEventListener('pointerdown', resetIdle, { passive: true });
  bg.addEventListener('click', async e => {
    resetIdle();
    const btn = e.target.closest('[data-sb]');
    if (!btn) return;
    const cmd = btn.dataset.sb;
    if (cmd === 'tutup') { tutupStandBy(); return; }
    if (cmd==='layar') return layar.buka();
    if (cmd==='selesai-layar') return layar.tutup();
    if (cmd === 'gaya') {
      if (galeri.showModal) galeri.showModal(); else galeri.setAttribute('open','');
      galeri.querySelector('[aria-pressed=true]').focus();
      return;
    }
    if (cmd==='kembali') return kembali();
    if (cmd==='pilih' && GAYA_JAM_STANDBY.includes(btn.dataset.jam)) {
      pref.gaya = btn.dataset.jam;
      for (const item of galeri.querySelectorAll('[data-jam]')) item.setAttribute('aria-pressed',String(item===btn));
      kembali();
      orbit(new Date());
      simpanPref(pref);
      bg.classList.remove(...GAYA_JAM_STANDBY.map(id=>'bh-sb-'+id));
      bg.classList.add(`bh-sb-${pref.gaya}`);
      const lbl = bg.querySelector('[data-sb-gaya-lbl]');
      if (lbl) lbl.textContent = tr(LABEL_GAYA_STANDBY[pref.gaya] || 'Tipis');
      return;
    }
    if (cmd === 'bersih') {
      pref.bersih = !pref.bersih;
      bg.toggleAttribute('data-bersih',pref.bersih);
      btn.setAttribute('aria-pressed',String(pref.bersih));
      simpanPref(pref);
      return;
    }
    if (cmd === 'dim') {
      pref.dim = !pref.dim;
      simpanPref(pref);
      bg.classList.toggle('bh-sb-dim', pref.dim);
      btn.classList.toggle('on', pref.dim);
      btn.setAttribute('aria-pressed',String(pref.dim));
      return;
    }
    if (cmd === 'mus-play') { togglePutarMusik(infoMusikSekarang()?.id); setTimeout(perbaruiInPlace, 40); return; }
    if (cmd === 'mus-prev') { prevLaguMusik(); setTimeout(perbaruiInPlace, 80); return; }
    if (cmd === 'mus-next') { nextLaguMusik(); setTimeout(perbaruiInPlace, 80); return; }
    if (cmd === 'fok-play') { toggleMulaiFokus(); perbaruiInPlace(); return; }
    if (cmd === 'fok-preset') {
      const m = Number(btn.dataset.menit);
      if (m) {
        aturPresetFokus(m);
        const w = bg.querySelector('#bh-sb-ftarget-wadah');
        if (w) w.innerHTML = renderPanelTargetFokus();
        perbaruiInPlace();
      }
      return;
    }
    if (cmd === 'fok-mode') {
      toggleModeFokus();
      const w = bg.querySelector('#bh-sb-ftarget-wadah');
      if (w) w.innerHTML = renderPanelTargetFokus();
      perbaruiInPlace();
      return;
    }
    if (cmd === 'fok-reset') {
      resetFokus();
      perbaruiInPlace();
      return;
    }
    if (cmd === 'fok-tuntas') {
      if (idxFokusAktif < 0) return;
      const res = toggleSlotFokus(idxFokusAktif);
      if (res) {
        segarkanFokusDOM(null, { paksa: true });
        if (res.item.selesai) {
          toast(res.progres.tuntasSemua ? tr('Semua fokus hari ini tuntas!') : tr('Fokus ditandai selesai!'));
        }
        onFokusBerubah?.(res);
        const w = bg.querySelector('#bh-sb-ftarget-wadah');
        if (w) w.innerHTML = renderPanelTargetFokus();
      }
      return;
    }
    if (cmd === 'fok-ganti') {
      const slot = ambilSlotFokus();
      const isiIdx = [0, 1, 2].filter(i => !!slot[i]);
      if (isiIdx.length > 1) {
        const pos = isiIdx.indexOf(idxFokusAktif);
        idxFokusAktif = isiIdx[(pos + 1) % isiIdx.length];
        const w = bg.querySelector('#bh-sb-ftarget-wadah');
        if (w) w.innerHTML = renderPanelTargetFokus();
      }
      return;
    }
    if (cmd === 'amb-pilih') {
      const suara = btn.dataset.suara;
      if (suara) {
        await toggleAmbienceJenis(suara);
        perbaruiInPlace();
      }
      return;
    }
    if (cmd === 'amb-toggle') {
      await toggleAmbienceJenis(ambienceKeadaan().suara);
      perbaruiInPlace();
    }
  });

  function mundur() {
    if (layar.tutup()) return true;
    if (galeri.hasAttribute('open')) kembali();
    else tutupStandBy();
    return true;
  }
  bg.lepasKembali = daftarkanPenanganKembali(mundur);
  onKeyGlobal = e => {
    resetIdle();
    if (e.key==='/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='k')) {
      e.preventDefault(); e.stopImmediatePropagation(); return;
    }
    if (e.key === 'Escape' && overlayEl === bg) {
      e.preventDefault();
      mundur();
    }
  };
  document.addEventListener('keydown', onKeyGlobal,true);

  document.body.appendChild(bg);
  window.addEventListener("bh-privat-widget-ubah", tutupStandBy);
  bg.showModal?.();
  bg.querySelector('[data-sb=tutup]').focus({preventScroll:true});
  resetIdle();
  bg.daya.atur(pref.daya);

  // Pastikan gambar Hero kustom termuat bila belum ada src
  if (!tanpaFoto && tema.atas.adaMedia && (!imgHeroAktif || imgHeroAktif === WALLPAPER_BAWAAN)) {
    muatUrlMediaBeranda('atas').then(url => {
      if (url && overlayEl === bg) {
        const img = bg.querySelector('#bh-sb-img');
        if (img) img.src = url;
      }
    });
  }

  lepasDetak = ikutiDetak(perbaruiInPlace);
}
