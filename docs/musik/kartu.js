/* Kartu musik "Living Aura" di Beranda:
   - Adaptive Cover Glow (--mk-hue diambil dari rona dominan sampul lagu)
   - Mini Visualizer 4-bar GPU-only (scaleY) saat sedang diputar
   - Garis progres tipis di tepi bawah kartu + waktu berjalan
   - Kontrol lengkap 1-ketuk: Prev · Play/Pause · Next langsung dari Beranda
   - Pembaruan in-place saat ganti lagu (tanpa reload seluruh Beranda -> bebas lag/kedip) */

import { toast } from '../core/toast.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';
import { ambilSet } from './set.js?v=20261216024527';
import { ambilBarisLrc } from './layar-lirik.js?v=20261216024527';
import { lirikAktif } from './lirik.js?v=20261216024527';
import { klampOffsetLirik } from './logika.js?v=20261216024527';
import * as T from './tidur.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import * as M from './mesin.js?v=20261216024527';
import * as S from './simpan.js?v=20261216024527';
import { formatWaktu, laguTerakhir, hueDariId } from './logika.js?v=20261216024527';
import { ikon } from './ikon.js?v=20261216024527';
import { pustakaPerangkatTersedia } from './perangkat.js?v=20261216024527';
import { warnaAtmosferSampul, segarSampul } from './sampul-dom.js?v=20261216024527';

/* Lagu yang ditampilkan: yang sedang aktif di mesin, yang terakhir diputar, atau yang terakhir diimpor. */
function laguKartu() {
  const k = M.keadaan();
  if (k.id) {
    const aktif = S.laguById(k.id);
    if (aktif) return aktif;
  }
  const id = S.terakhirId();
  if (id) {
    const t = S.laguById(id);
    if (t) return t;
  }
  return laguTerakhir(S.daftarLagu());
}

function posisiDurasi(x) {
  const k = M.keadaan();
  const loaded = k.id === x.id;
  const posisi = loaded ? k.posisi : (S.aturLagu(x.id).posisi || 0);
  return { loaded, k, posisi, durasi: (loaded && k.durasi) || x.durasi || 0 };
}

function persen(posisi, durasi) {
  return durasi > 0 ? Math.min(100, (posisi / durasi) * 100) : 0;
}

export async function sinkronAuraKartuMusik(kartuEl = null) {
  const kartu = kartuEl || document.querySelector('.mk[data-mk-id]');
  if (!kartu) return;
  const id = kartu.dataset.mkId;
  if (!id) return;
  kartu.style.setProperty('--mk-hue', String(hueDariId(id)));
  const info = await warnaAtmosferSampul(id);
  if (info && kartu.isConnected && kartu.dataset.mkId === id) {
    kartu.style.setProperty('--mk-hue', String(info.hue));
  }
}

export function kartuMusikHtml() {
  const x = laguKartu();
  if (!x) {
    return `<section class="bh-kartu mk mk-kosong" aria-label="${tr('Musik')}">
      <button type="button" class="mk-buka" data-bh="musik-buka">
        <span class="mk-art mk-art-kosong" aria-hidden="true">${ikon('nota')}</span>
        <span class="mk-info">
          <span class="mk-label">${tr('Musik')}</span>
          <span class="mk-judul">${tr('Belum ada lagu')}</span>
          <span class="mk-sub">${tr(pustakaPerangkatTersedia() ? 'Lagu di penyimpanan akan dimuat otomatis saat Musik dibuka' : 'Ketuk untuk impor lagu dari perangkat')}</span>
        </span>
      </button>
    </section>`;
  }
  const { k, posisi, durasi, loaded } = posisiDurasi(x);
  const putar = loaded && k.status === 'putar';
  const pct = persen(posisi, durasi).toFixed(2);
  const hue = hueDariId(x.id);
  const bisaGanti = S.daftarLagu().length > 1;

  return `<section class="bh-kartu mk mk-aura${putar ? ' mk-main' : ''}" aria-label="${tr('Musik')}" data-mk-id="${esc(x.id)}" style="--mk-hue:${hue}">
    <button type="button" class="mk-buka" data-bh="musik-buka" aria-label="${tr('Buka layar Musik')}">
      <span class="mk-art" data-sampul-id="${esc(x.id)}" aria-hidden="true"></span>
      <span class="mk-info">
        <span class="mk-head-row">
          <span class="mk-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <span class="mk-label" data-mk="status">${putar ? tr('Sedang diputar') : tr('Terakhir diputar')}</span>
        </span>
        <span class="mk-judul" data-mk="judul">${esc(x.nama)}</span>
        <span class="mk-waktu"><span data-mk="pos">${formatWaktu(posisi)}</span><span class="mk-sep">·</span><span data-mk="dur">${formatWaktu(durasi)}</span></span>
      </span>
    </button>
    <div class="mk-kontrol">
      ${bisaGanti ? `<button type="button" class="mk-nav" data-bh="musik-prev" aria-label="${tr('Lagu sebelumnya')}" title="${tr('Lagu sebelumnya')}">${ikon('prev')}</button>` : ''}
      <button type="button" class="mk-putar" data-bh="musik-putar" data-mk="putar"
        aria-label="${putar ? tr('Jeda') : tr('Putar')}">${ikon(putar ? 'pause' : 'play')}</button>
      ${bisaGanti ? `<button type="button" class="mk-nav" data-bh="musik-next" aria-label="${tr('Lagu berikutnya')}" title="${tr('Lagu berikutnya')}">${ikon('next')}</button>` : ''}
    </div>
    <details class="mk-panel">
      <summary>${tr('Kontrol pemutar')}</summary>
      <input type="range" min="0" step="0.1" disabled aria-label="${tr('Geser posisi lagu')}">
      <small data-mk="petunjuk">${tr('Putar lagu untuk menggeser posisi.')}</small>
      <div class="mk-aksi">
        <button type="button" data-mk-aksi="favorit">${tr('Favorit')}</button>
        <button type="button" data-mk-aksi="antrean">${ikon('antrean')}${tr('Antrean')}</button>
      </div>
      <details class="mk-tidur"><summary>${tr('Sleep timer cepat')} <span></span></summary>
        <div class="mk-aksi">
          ${[15,30,45,60].map(m => `<button type="button" data-mk-aksi="timer" data-menit="${m}">${m} ${tr('mnt')}</button>`).join('')}
          <button type="button" data-mk-aksi="akhir">${tr('Akhir lagu')}</button>
          <button type="button" data-mk-aksi="batal">${tr('Batalkan')}</button>
        </div>
      </details>
      <details class="mk-lirik"><summary>${tr('Lirik')}</summary><p tabindex="0"></p></details>
    </details>
    <span class="mk-edge" aria-hidden="true"><span class="mk-edge-isi" data-mk="bar" style="width:${pct}%"></span></span>
  </section>`;
}

/* Segarkan isi kartu musik di Beranda secara in-place (termasuk saat ganti lagu) tanpa render ulang Beranda. */
export function segarkanKartuMusik({ gantiLagu = false } = {}) {
  const kartu = document.querySelector('.mk[data-mk-id]');
  if (!kartu) return;
  const x = gantiLagu ? laguKartu() : (S.laguById(kartu.dataset.mkId) || laguKartu());
  if (!x) return;

  const laguBerubah = kartu.dataset.mkId !== x.id;
  if (laguBerubah) {
    kartu.dataset.mkId = x.id;
    const art = kartu.querySelector('.mk-art');
    if (art) {
      art.dataset.sampulId = x.id;
      segarSampul(kartu);
    }
    sinkronAuraKartuMusik(kartu);
  }

  const { k, posisi, durasi, loaded } = posisiDurasi(x);
  const pct = `${persen(posisi, durasi).toFixed(2)}%`;
  const bar = kartu.querySelector('[data-mk="bar"]');
  if (bar && bar.style.width !== pct) bar.style.width = pct;
  const judul = kartu.querySelector('[data-mk="judul"]');
  if (judul && judul.textContent !== x.nama) judul.textContent = x.nama;
  const pos = kartu.querySelector('[data-mk="pos"]');
  const posTeks = formatWaktu(posisi);
  if (pos && pos.textContent !== posTeks) pos.textContent = posTeks;
  const dur = kartu.querySelector('[data-mk="dur"]');
  const durTeks = formatWaktu(durasi);
  if (dur && dur.textContent !== durTeks) dur.textContent = durTeks;

  const panel = kartu.querySelector('.mk-panel');
  if (panel?.open) sinkronPanel(panel, x, k, posisi);
  const sedang = loaded && k.status === 'putar';
  kartu.classList.toggle('mk-main', sedang);
  const stEl = kartu.querySelector('[data-mk="status"]');
  const status = sedang ? tr('Sedang diputar') : tr('Terakhir diputar');
  if (stEl && stEl.textContent !== status) stEl.textContent = status;
  const tombol = kartu.querySelector('[data-mk="putar"]');
  if (tombol && tombol.getAttribute('aria-label') !== (sedang ? tr('Jeda') : tr('Putar'))) {
    tombol.innerHTML = ikon(sedang ? 'pause' : 'play');
    tombol.setAttribute('aria-label', sedang ? tr('Jeda') : tr('Putar'));
  }
}

function sinkronPanel(panel, x, k, posisi) {
  const slider = panel.querySelector('input');
  const siap = k.id === x.id && k.durasi > 0 && k.status !== 'memuat';
  if (slider.disabled === siap) slider.disabled = !siap;
  const petunjuk = panel.querySelector('small');
  if (petunjuk.hidden !== siap) petunjuk.hidden = siap;
  if (!slider.dataset.geser) {
    const maks = String(siap ? k.durasi : 1);
    if (slider.max !== maks) slider.max = maks;
    slider.value = siap ? posisi : 0;
    const waktu = formatWaktu(posisi);
    if (slider.getAttribute('aria-valuetext') !== waktu) slider.setAttribute('aria-valuetext', waktu);
  }
  const fav = panel.querySelector('[data-mk-aksi=favorit]');
  if (fav.getAttribute('aria-pressed') !== String(!!x.favorit)) fav.setAttribute('aria-pressed', String(!!x.favorit));
  const info = T.tidurInfo();
  const tanda = info.aktif ? info.mode + info.akhir : 'mati';
  if (panel.dataset.timer !== tanda) {
    panel.dataset.timer = tanda;
    panel.querySelector('.mk-tidur span').textContent = !info.aktif ? '' : info.mode === 'waktu'
      ? tr('Berhenti pukul {jam}', {jam:new Date(info.akhir).toTimeString().slice(0,5)})
      : tr(info.mode === 'lagu' ? 'Akhir lagu' : 'Akhir daftar');
    panel.querySelector('[data-mk-aksi=batal]').disabled = !info.aktif;
  }
  const lirik = panel.querySelector('.mk-lirik');
  if (!lirik.open) return;
  const baris = ambilBarisLrc(x.id, x.lirikLrc);
  const aktif = lirikAktif(baris, posisi + klampOffsetLirik(x.lirikOffset));
  const teks = baris.length ? (aktif?.teks || tr('Lirik akan muncul saat diputar.'))
    : x.lirikLrc || tr('Tambahkan lirik di layar Musik.');
  const p = lirik.querySelector('p');
  if (p.textContent !== teks) { p.textContent = teks; p.scrollTop = 0; }
}

let panelTerpasang = false;
export function pasangPanelKartu() {
  if (panelTerpasang) return;
  panelTerpasang = true;
  const segar = () => {
    if (document.querySelector('.mk-panel[open]')) segarkanKartuMusik();
  };
  T.dengarTidur(segar);
  document.addEventListener('toggle', e => {
    if (e.target.closest?.('.mk-panel')) segar();
  }, true);
  document.addEventListener('click', e => {
    const btn = e.target.closest?.('.mk-panel [data-mk-aksi]');
    if (!btn) return;
    const x = S.laguById(btn.closest('.mk').dataset.mkId);
    if (!x) return;
    switch (btn.dataset.mkAksi) {
      case 'favorit':
        if (!S.simpanFavoritKartu(x.id)) toast(tr('Pengaturan gagal disimpan'));
        segar();
        break;
      case 'antrean': go('musik-antrean'); break;
      case 'timer': T.mulaiTidur({mode:'waktu',menit:Number(btn.dataset.menit),fadeDetik:ambilSet().tidurFadeDetik}); break;
      case 'akhir': T.mulaiTidur({mode:'lagu'}); break;
      case 'batal': T.batalTidur(); break;
    }
  });
  // Jangan biarkan tick mesin menggeser jempol, atau seek mengenai lagu berikutnya.
  for (const jenis of ['pointerdown','pointerup','input','change','pointercancel','focusout']) {
    document.addEventListener(jenis, e => {
      const el = e.target;
      if (!el.matches?.('.mk-panel input')) return;
      if (jenis === 'pointerup') {
        setTimeout(() => { if (el.dataset.geser) { delete el.dataset.geser; segar(); } }, 0);
        return;
      }
      if (jenis === 'input' || jenis === 'pointerdown') {
        el.dataset.geser ||= el.closest('.mk').dataset.mkId;
        el.setAttribute('aria-valuetext', formatWaktu(Number(el.value)));
        return;
      }
      const id = el.dataset.geser;
      delete el.dataset.geser;
      if (jenis === 'change' && id && id === M.keadaan().id) M.seek(Number(el.value));
      segar();
    });
  }
}
